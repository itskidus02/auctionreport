import { TRPCError } from "@trpc/server";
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

type ProductOwnerListRecord = {
  _id: ObjectId;
  name: string;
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
  logo: ProductOwnerLogo;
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

const createInput = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Company name is required")
    .max(120, "Company name must be 120 characters or fewer"),
  logo: logoInput,
});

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
            createdAt: 1,
            updatedAt: 1,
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
        logoUrl: document.logo?.contentType
          ? `/api/product-owners/${id}/logo?v=${version}`
          : null,
        logoSize: typeof document.logo?.size === "number" ? document.logo.size : null,
        createdAt: document.createdAt.toISOString(),
      };
    });
  }),

  create: permissionProcedure("create")
    .input(createInput)
    .mutation(async ({ ctx, input }) => {
      // Re-validate everything on the server. The browser check is only a
      // convenience for the person choosing the file.
      const data = Buffer.from(input.logo.base64, "base64");

      if (!isAllowedLogoType(input.logo.contentType)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: LOGO_TYPE_ERROR });
      }

      if (!isLogoWithinLimit(data.byteLength)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: LOGO_SIZE_ERROR });
      }

      if (!hasExpectedImageSignature(data, input.logo.contentType)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: LOGO_TYPE_ERROR });
      }

      const now = new Date();
      const document: ProductOwnerDocument = {
        name: input.name.trim(),
        logo: {
          data: new Binary(data),
          contentType: input.logo.contentType,
          size: data.byteLength,
        },
        createdBy: ctx.session.user.id,
        createdAt: now,
        updatedAt: now,
      };

      const result = await ctx.db
        .collection<ProductOwnerDocument>(PRODUCT_OWNER_COLLECTION)
        .insertOne(document);

      return { id: String(result.insertedId) };
    }),
});
