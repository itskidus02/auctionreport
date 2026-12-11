import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";

import { safeRedirectPath } from "@/lib/safe-redirect";
import { getServerSession } from "@/lib/session";

import LoginClient from "./login-client";

export const metadata: Metadata = {
  title: "Sign in",
};

type LoginSearchParams = {
  next?: string | string[];
  error?: string | string[];
};

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<LoginSearchParams>;
}) {
  const params = await searchParams;
  const nextPath = safeRedirectPath(firstValue(params.next));
  const error = firstValue(params.error);

  const session = await getServerSession();
  if (session?.user) {
    redirect(nextPath as Route);
  }

  return <LoginClient nextPath={nextPath} error={error} />;
}
