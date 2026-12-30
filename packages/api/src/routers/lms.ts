import { TRPCError } from "@trpc/server";
import { ObjectId } from "mongodb";
import { z } from "zod";

import { BID_DOCUMENT_BATCHES_COLLECTION } from "../bid-document-batches";
import { FORFEITED_CPOS_COLLECTION } from "../forfeited-cpos";
import { permissionProcedure, router } from "../index";
import {
  attachLmsLetterPdf,
  bidLetterExternalId,
  cpoLetterExternalId,
  decodeLetterPdf,
  getLmsConfig,
  getLmsOptions,
  LmsError,
  listLmsPeople,
  MAX_LETTER_PDF_BYTES,
  registerLmsOutgoingLetter,
} from "../lms";

function toTrpcError(error: unknown): TRPCError {
  if (error instanceof LmsError) {
    return new TRPCError({
      code: error.kind === "rejected" ? "BAD_REQUEST" : "BAD_GATEWAY",
      message: error.message,
    });
  }
  return new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
}

function requireConfig() {
  const config = getLmsConfig();
  if (!config) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "LMS is not connected. Set LMS_API_URL and LMS_API_KEY.",
    });
  }
  return config;
}

const registerInput = z.object({
  recipient: z.string().trim().min(1, "Recipient is required").max(200),
  attentionTo: z.string().trim().max(200).default(""),
  subject: z.string().trim().min(1, "Subject is required").max(300),
  assignedPersonId: z.number().int().positive(),
  // Checked against LMS's own lists by LMS; see lms.options.
  priority: z.string().trim().min(1).max(20),
  letterType: z.string().trim().min(1).max(20),
  batchIds: z.array(z.string().trim().min(1).max(64)).min(1).max(500),
});

const attachInput = z.object({
  letterId: z.number().int().positive(),
  // Base64 grows by a third; leave room for a data: prefix.
  pdfBase64: z
    .string()
    .min(8)
    .max(Math.ceil((MAX_LETTER_PDF_BYTES * 4) / 3) + 100, "The PDF is too large to attach"),
});

const registerCpoInput = z.object({
  recipient: z.string().trim().min(1, "Recipient is required").max(200),
  attentionTo: z.string().trim().max(200).default(""),
  subject: z.string().trim().min(1, "Subject is required").max(300),
  assignedPersonId: z.number().int().positive(),
  priority: z.string().trim().min(1).max(20),
  letterType: z.string().trim().min(1).max(20),
  cpoIds: z.array(z.string().trim().min(1).max(64)).min(1).max(500),
});

export const lmsRouter = router({
  /** Whether the server has LMS settings; never returns the key itself. */
  status: permissionProcedure("read").query(() => ({
    configured: getLmsConfig() !== null,
  })),

  people: permissionProcedure("read").query(async () => {
    const config = requireConfig();
    try {
      return await listLmsPeople(config);
    } catch (error) {
      throw toTrpcError(error);
    }
  }),

  /** Priority and letter type choices, taken from LMS. */
  options: permissionProcedure("read").query(async () => {
    const config = requireConfig();
    try {
      return await getLmsOptions(config);
    } catch (error) {
      throw toTrpcError(error);
    }
  }),

  registerBidLetter: permissionProcedure("create")
    .input(registerInput)
    .mutation(async ({ ctx, input }) => {
      const config = requireConfig();

      // Every new set of batch ids uses up a real LMS number, so only
      // bid-document batches that exist may be registered.
      const uniqueIds = [...new Set(input.batchIds)];
      if (!uniqueIds.every((id) => ObjectId.isValid(id))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Batch is invalid" });
      }
      const found = await ctx.db
        .collection(BID_DOCUMENT_BATCHES_COLLECTION)
        .countDocuments({ _id: { $in: uniqueIds.map((id) => new ObjectId(id)) } });
      if (found !== uniqueIds.length) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "One or more batches were not found",
        });
      }

      try {
        return await registerLmsOutgoingLetter(config, {
          recipient: input.recipient,
          attentionTo: input.attentionTo,
          subject: input.subject,
          assignedPersonId: input.assignedPersonId,
          priority: input.priority,
          letterType: input.letterType,
          externalId: bidLetterExternalId(input.batchIds),
        });
      } catch (error) {
        throw toTrpcError(error);
      }
    }),

  registerCpoLetter: permissionProcedure("create")
    .input(registerCpoInput)
    .mutation(async ({ ctx, input }) => {
      const config = requireConfig();

      // Every new set of CPO ids uses up a real LMS number, so only
      // forfeited CPO records that exist may be registered.
      const uniqueIds = [...new Set(input.cpoIds)];
      if (!uniqueIds.every((id) => ObjectId.isValid(id))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "CPO is invalid" });
      }
      const found = await ctx.db
        .collection(FORFEITED_CPOS_COLLECTION)
        .countDocuments({ _id: { $in: uniqueIds.map((id) => new ObjectId(id)) } });
      if (found !== uniqueIds.length) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "One or more CPOs were not found",
        });
      }

      try {
        return await registerLmsOutgoingLetter(config, {
          recipient: input.recipient,
          attentionTo: input.attentionTo,
          subject: input.subject,
          assignedPersonId: input.assignedPersonId,
          priority: input.priority,
          letterType: input.letterType,
          externalId: cpoLetterExternalId(input.cpoIds),
        });
      } catch (error) {
        throw toTrpcError(error);
      }
    }),

  /**
   * Attaches the letter PDF to the LMS letter. The browser builds the PDF;
   * this server holds the key and forwards it.
   */
  attachBidLetterPdf: permissionProcedure("create")
    .input(attachInput)
    .mutation(async ({ input }) => {
      const config = requireConfig();
      try {
        const pdf = decodeLetterPdf(input.pdfBase64);
        return await attachLmsLetterPdf(config, { letterId: input.letterId, pdf });
      } catch (error) {
        throw toTrpcError(error);
      }
    }),
});
