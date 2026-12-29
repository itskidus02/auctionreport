import { Binary, ObjectId } from "mongodb";
import type { NextRequest } from "next/server";

import { getServerSession } from "@/lib/session";
import { getDb } from "@/services";

export const dynamic = "force-dynamic";

type LogoRecord = {
  _id: ObjectId;
  logo?: {
    data?: Binary | Uint8Array;
    contentType?: string;
    size?: number;
  } | null;
};

function toBuffer(value: unknown): Buffer | null {
  if (value instanceof Binary) {
    return Buffer.from(value.buffer);
  }

  if (value instanceof Uint8Array) {
    return Buffer.from(value);
  }

  if (Buffer.isBuffer(value)) {
    return Buffer.from(value);
  }

  return null;
}

/**
 * Streams a Product Owner logo from MongoDB. The list endpoint only returns
 * metadata, so image bytes are fetched on demand and cached by the browser.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession();

  if (!session?.user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await params;

  if (!ObjectId.isValid(id)) {
    return new Response("Not found", { status: 404 });
  }

  const db = await getDb();
  const document = await db.collection<LogoRecord>("productOwner").findOne(
    { _id: new ObjectId(id) },
    {
      projection: {
        "logo.data": 1,
        "logo.contentType": 1,
        "logo.size": 1,
      },
    },
  );

  const buffer = toBuffer(document?.logo?.data);
  const contentType = document?.logo?.contentType;

  if (!buffer || buffer.byteLength === 0 || !contentType) {
    return new Response("Not found", { status: 404 });
  }

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(buffer.byteLength),
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
