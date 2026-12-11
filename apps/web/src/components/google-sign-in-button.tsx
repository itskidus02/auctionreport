"use client";

import { Button } from "@auctionreport/ui/components/button";
import { cn } from "@auctionreport/ui/lib/utils";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";

const GENERIC_ERROR = "Unable to sign in with Google. Please try again.";

function GoogleGlyph() {
  return (
    <svg aria-hidden="true" className="size-3.5" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z"
      />
    </svg>
  );
}

type GoogleSignInButtonProps = {
  callbackURL?: string;
  errorCallbackURL?: string;
  label?: string;
  className?: string;
};

/**
 * Starts the Google OAuth flow. Used on the landing page CTA and sign-in page.
 * The server-side Better Auth config validates callbackURL against the trusted
 * origin, so this cannot be used to redirect off-site.
 */
export function GoogleSignInButton({
  callbackURL = "/dashboard",
  errorCallbackURL = "/login",
  label = "Continue with Google",
  className,
}: GoogleSignInButtonProps) {
  const [isPending, setIsPending] = useState(false);

  async function handleSignIn() {
    setIsPending(true);

    try {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL,
        errorCallbackURL,
      });

      if (error) {
        toast.error(GENERIC_ERROR);
        setIsPending(false);
      }
    } catch {
      toast.error(GENERIC_ERROR);
      setIsPending(false);
    }
  }

  return (
    <Button
      type="button"
      onClick={handleSignIn}
      disabled={isPending}
      aria-busy={isPending}
      className={cn(
        "h-11 w-full gap-3 rounded-lg px-5 text-sm font-semibold shadow-sm",
        className,
      )}
    >
      {isPending ? (
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
      ) : (
        <span className="flex size-5 items-center justify-center rounded-full bg-white">
          <GoogleGlyph />
        </span>
      )}
      {isPending ? "Redirecting to Google..." : label}
    </Button>
  );
}
