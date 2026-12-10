"use client";

import { Button } from "@auctionreport/ui/components/button";
import { useState } from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";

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
  const [isPending, setIsPending] = useState(false);
  const errorMessage = error ? (ERROR_MESSAGES[error] ?? GENERIC_ERROR) : null;

  async function handleGoogleSignIn() {
    setIsPending(true);

    try {
      const { error: signInError } = await authClient.signIn.social({
        provider: "google",
        callbackURL: nextPath,
        errorCallbackURL: "/login",
      });

      if (signInError) {
        toast.error(GENERIC_ERROR);
        setIsPending(false);
      }
    } catch {
      toast.error(GENERIC_ERROR);
      setIsPending(false);
    }
  }

  return (
    <div className="mx-auto w-full mt-10 max-w-md p-6">
      <h1 className="mb-2 text-center text-3xl font-bold">Sign in to Auction Report</h1>
      <p className="mb-6 text-center text-sm text-muted-foreground">
        Use your Google account to continue. Only verified Google emails are accepted.
      </p>

      {errorMessage ? (
        <p
          role="alert"
          className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {errorMessage}
        </p>
      ) : null}

      <Button
        type="button"
        className="w-full"
        onClick={handleGoogleSignIn}
        disabled={isPending}
      >
        {isPending ? "Redirecting to Google..." : "Continue with Google"}
      </Button>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        Signing in creates a session cookie protected with HttpOnly, Secure (production),
        and SameSite=Lax.
      </p>
    </div>
  );
}
