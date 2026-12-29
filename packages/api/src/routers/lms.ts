import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { permissionProcedure, router } from "../index";
import {
  bidLetterExternalId,
  getLmsConfig,
  LmsError,
  listLmsPeople,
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
  subject: z.string().trim().min(1, "Subject is required").max(300),
  assignedPersonId: z.number().int().positive(),
  batchIds: z.array(z.string().trim().min(1).max(64)).min(1).max(500),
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

  registerBidLetter: permissionProcedure("create")
    .input(registerInput)
    .mutation(async ({ input }) => {
      const config = requireConfig();
      try {
        return await registerLmsOutgoingLetter(config, {
          recipient: input.recipient,
          subject: input.subject,
          assignedPersonId: input.assignedPersonId,
          externalId: bidLetterExternalId(input.batchIds),
        });
      } catch (error) {
        throw toTrpcError(error);
      }
    }),
});
