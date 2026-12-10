import { NextResponse } from "next/server";

import { getServerSession } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Example protected API route. Returns 401 for unauthenticated callers and
 * only exposes minimal user fields (never tokens or session internals).
 */
export async function GET() {
  const session = await getServerSession();

  if (!session?.user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      {
        status: 401,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  return NextResponse.json(
    {
      user: {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
      },
    },
    {
      headers: { "Cache-Control": "no-store" },
    },
  );
}
