import { TRPCError } from "@trpc/server";
import type { Database } from "@auctionreport/db";
import { Binary, ObjectId } from "mongodb";
import { z } from "zod";

import { permissionProcedure, router } from "../index";
import {
  ALLOWED_LOGO_TYPES,
  isAllowedLogoType,
  isLogoWithinLimit,
  LOGO_SIZE_ERROR,
  LOGO_TYPE_ERROR,
  MAX_LOGO_BASE64_LENGTH,
  PRODUCT_OWNER_COLLECTION,
  type AllowedLogoType,
  type ProductOwnerListItem,
} from "../product-owners";
import { PROJECT_MANAGERS_COLLECTION } from "../project-managers";

type ProductOwnerListRecord = {
  _id: ObjectId;
  name: string;
  amharicName?: string | null;
  projectManagerId?: ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
  logo?: {
    contentType?: string;
    size?: number;
  } | null;
};

type ProductOwnerLogo = {
  data: Binary;
  contentType: AllowedLogoType;
  size: number;
};

type ProductOwnerDocument = {
  name: string;
  amharicName: string | null;
  logo: ProductOwnerLogo;
  projectManagerId?: ObjectId | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

const logoInput = z.object({
  base64: z
    .string()
    .min(1, "Logo image is required")
    .max(MAX_LOGO_BASE64_LENGTH, LOGO_SIZE_ERROR)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, "Logo must be a valid image"),
  contentType: z.enum(ALLOWED_LOGO_TYPES),
});

const nameInput = z
  .string()
  .trim()
  .min(1, "Company name is required")
  .max(120, "Company name must be 120 characters or fewer");

const amharicNameInput = z
  .string()
  .trim()
  .max(120, "Amharic names must be 120 characters or fewer")
  .nullish();

const createInput = z.object({
  name: nameInput,
  amharicName: amharicNameInput,
  logo: logoInput,
  projectManagerId: z.string().nullish(),
});

function toObjectId(value: string, label: string) {
  if (!ObjectId.isValid(value)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `${label} is invalid`,
    });
  }

  return new ObjectId(value);
}

/** Resolves an optional project manager id, verifying it exists. */
async function resolveProjectManager(
  db: Database,
  value: string | null | undefined,
) {
  if (!value) {
    return null;
  }

  const projectManagerId = toObjectId(value, "Project manager");
  const manager = await db
    .collection(PROJECT_MANAGERS_COLLECTION)
    .findOne({ _id: projectManagerId }, { projection: { _id: 1 } });

  if (!manager) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Project manager not found",
    });
  }

  return projectManagerId;
}

/**
 * The declared MIME type must match the actual bytes. This prevents uploading
 * arbitrary content and serving it back with an image content type.
 */
function hasExpectedImageSignature(buffer: Buffer, type: AllowedLogoType) {
  if (type === "image/png") {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }

  if (type === "image/jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (type === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP"
    );
  }

  return false;
}

/** Validates and converts a base64 logo upload into a MongoDB-stored logo. */
function parseLogo(input: z.infer<typeof logoInput>): ProductOwnerLogo {
  const data = Buffer.from(input.base64, "base64");

  if (!isAllowedLogoType(input.contentType)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: LOGO_TYPE_ERROR });
  }

  if (!isLogoWithinLimit(data.byteLength)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: LOGO_SIZE_ERROR });
  }

  if (!hasExpectedImageSignature(data, input.contentType)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: LOGO_TYPE_ERROR });
  }

  return {
    data: new Binary(data),
    contentType: input.contentType,
    size: data.byteLength,
  };
}

export const productOwnersRouter = router({
  /**
   * Returns company metadata only. Image bytes stay in MongoDB and are served
   * from /api/product-owners/[id]/logo so the list payload stays small.
   */
  list: permissionProcedure("read").query(async ({ ctx }): Promise<ProductOwnerListItem[]> => {
    const documents = await ctx.db
      .collection<ProductOwnerListRecord>(PRODUCT_OWNER_COLLECTION)
      .find(
        {},
        {
          projection: {
            name: 1,
            amharicName: 1,
            createdAt: 1,
            updatedAt: 1,
            projectManagerId: 1,
            "logo.contentType": 1,
            "logo.size": 1,
          },
        },
      )
      .sort({ createdAt: -1, _id: -1 })
      .toArray();

    return documents.map((document) => {
      const id = String(document._id);
      const version = (document.updatedAt ?? document.createdAt).getTime();

      return {
        id,
        name: document.name,
        amharicName: document.amharicName?.trim() || null,
        logoUrl: document.logo?.contentType
          ? `/api/product-owners/${id}/logo?v=${version}`
          : null,
        logoSize: typeof document.logo?.size === "number" ? document.logo.size : null,
        projectManagerId: document.projectManagerId
          ? String(document.projectManagerId)
          : null,
        createdAt: document.createdAt.toISOString(),
      };
    });
  }),

  create: permissionProcedure("create")
    .input(createInput)
    .mutation(async ({ ctx, input }) => {
      // Re-validate everything on the server. The browser check is only a
      // convenience for the person choosing the file.
      const logo = parseLogo(input.logo);
      const now = new Date();
      const projectManagerId = await resolveProjectManager(
        ctx.db,
        input.projectManagerId,
      );
      const document: ProductOwnerDocument = {
        name: input.name.trim(),
        amharicName: input.amharicName?.trim() || null,
        logo,
        projectManagerId,
        createdBy: ctx.session.user.id,
        createdAt: now,
        updatedAt: now,
      };

      const result = await ctx.db
        .collection<ProductOwnerDocument>(PRODUCT_OWNER_COLLECTION)
        .insertOne(document);

      return { id: String(result.insertedId) };
    }),

  /** Edit an existing product owner's name, Amharic names, logo, or manager. */
  update: permissionProcedure("update")
    .input(
      z.object({
        id: z.string().min(1),
        name: nameInput,
        amharicName: amharicNameInput,
        logo: logoInput.nullish(),
        projectManagerId: z.string().nullish(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const ownerId = toObjectId(input.id, "Product owner");
      const owner = await ctx.db
        .collection(PRODUCT_OWNER_COLLECTION)
        .findOne({ _id: ownerId }, { projection: { _id: 1 } });

      if (!owner) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Product owner not found" });
      }

      const set: Record<string, unknown> = {
        name: input.name.trim(),
        amharicName: input.amharicName?.trim() || null,
        updatedAt: new Date(),
      };

      if (input.logo) {
        set.logo = parseLogo(input.logo);
      }

      if (input.projectManagerId !== undefined) {
        set.projectManagerId = await resolveProjectManager(
          ctx.db,
          input.projectManagerId,
        );
      }

      await ctx.db.collection(PRODUCT_OWNER_COLLECTION).updateOne(
        { _id: ownerId },
        { $set: set },
      );

      return { ok: true };
    }),

  /** Reassign (or unassign) the project manager of an existing owner. */
  assignProjectManager: permissionProcedure("update")
    .input(
      z.object({
        id: z.string().min(1),
        projectManagerId: z.string().nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const ownerId = toObjectId(input.id, "Product owner");
      const owner = await ctx.db
        .collection(PRODUCT_OWNER_COLLECTION)
        .findOne({ _id: ownerId }, { projection: { _id: 1 } });

      if (!owner) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Product owner not found" });
      }

      const projectManagerId = await resolveProjectManager(
        ctx.db,
        input.projectManagerId,
      );

      await ctx.db.collection(PRODUCT_OWNER_COLLECTION).updateOne(
        { _id: ownerId },
        { $set: { projectManagerId, updatedAt: new Date() } },
      );

      return { ok: true };
    }),
});
