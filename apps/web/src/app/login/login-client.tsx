"use client";

import { AlertCircle, ArrowLeft, Check, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { GoogleSignInButton } from "@/components/google-sign-in-button";

const GENERIC_ERROR = "Unable to sign in with Google. Please try again.";

const ERROR_MESSAGES: Record<string, string> = {
  oauth: "Google sign-in was cancelled or could not be completed. Please try again.",
  access_denied: "Google sign-in was cancelled. Please try again.",
  email_not_verified:
    "Your Google account email is not verified. Verify it with Google, then sign in again.",
};

export default function LoginClient({
  nextPath,
  error,
}: {
  nextPath: string;
  error?: string;
}) {
  const errorMessage = error ? (ERROR_MESSAGES[error] ?? GENERIC_ERROR) : null;

  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden bg-background px-4 py-12 sm:px-8">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-0 size-[30rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/5 blur-3xl" />
      </div>

      <div className="w-full max-w-sm">
        <div className="mb-8">
          <p className="text-eyebrow-m font-semibold uppercase tracking-[0.16em] text-primary">
            Welcome
          </p>
          <h1 className="mt-2 text-title-s font-semibold tracking-tight text-foreground">
            Sign in to Auction Report
          </h1>
          <p className="mt-2 text-body-m text-muted-foreground">
            Use your Google account to continue to your dashboard.
          </p>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-destructive/25 bg-destructive/5 p-3 text-body-s text-destructive"
          >
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <GoogleSignInButton callbackURL={nextPath} />

        <div className="my-6 flex items-center gap-3">
          <span aria-hidden="true" className="h-px flex-1 bg-border" />
          <span className="text-body-xs font-medium text-muted-foreground">Secure sign-in</span>
          <span aria-hidden="true" className="h-px flex-1 bg-border" />
        </div>

        <div className="space-y-3 rounded-xl border border-border bg-secondary/60 p-4">
          <p className="flex items-start gap-2.5 text-body-s text-muted-foreground">
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            Only verified Google accounts are accepted.
          </p>
          <p className="flex items-start gap-2.5 text-body-s text-muted-foreground">
            <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            We never see or store your Google password.
          </p>
        </div>

        <p className="mt-6 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-body-s font-medium text-foreground transition-colors hover:text-primary"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            Back to home
          </Link>
        </p>

        <p className="mt-6 text-center text-body-xs leading-relaxed text-muted-foreground">
          By continuing, you agree to the Terms of Service and Privacy Policy.
        </p>
      </div>
    </main>
  );
}
