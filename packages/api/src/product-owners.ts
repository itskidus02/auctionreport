/**
 * Shared Product Owner constants and types. This module is safe to import from
 * client components: it contains no database or environment access.
 */
export const PRODUCT_OWNER_COLLECTION = "productOwner";

/** Logos must be strictly smaller than 1 MB. */
export const MAX_LOGO_BYTES = 1024 * 1024;
export const MAX_LOGO_LABEL = "1 MB";

/** Base64 inflates the payload by roughly a third. */
export const MAX_LOGO_BASE64_LENGTH = Math.ceil(MAX_LOGO_BYTES / 3) * 4 + 4;

export const ALLOWED_LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export type AllowedLogoType = (typeof ALLOWED_LOGO_TYPES)[number];
export const ALLOWED_LOGO_TYPES_LABEL = "PNG, JPG, or WebP";

export const LOGO_SIZE_ERROR =
  "Logo must be under 1 MB. Choose a smaller image.";
export const LOGO_TYPE_ERROR = `Logo must be a ${ALLOWED_LOGO_TYPES_LABEL} image.`;

export function isLogoWithinLimit(size: number) {
  return size > 0 && size < MAX_LOGO_BYTES;
}

export function isAllowedLogoType(type: string): type is AllowedLogoType {
  return (ALLOWED_LOGO_TYPES as readonly string[]).includes(type);
}

export type ProductOwnerListItem = {
  id: string;
  name: string;
  amharicName: string | null;
  logoUrl: string | null;
  logoSize: number | null;
  projectManagerId: string | null;
  createdAt: string;
};
