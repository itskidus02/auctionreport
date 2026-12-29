import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "@/services";

/**
 * Authoritative server-side session lookup. Use this in Server Components,
 * layouts, route handlers, and server actions. Never rely on client-side UI.
 */
export async function getServerSession() {
  const auth = await getAuth();
  return auth.api.getSession({
    headers: await headers(),
  });
}

/**
 * Page guard: redirects unauthenticated users to /login. For APIs, return a
 * 401 response instead of redirecting.
 */
export async function requireServerSession() {
  const session = await getServerSession();

  if (!session?.user) {
    redirect("/login");
  }

  return session;
}
