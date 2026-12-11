"use client";

import { Button } from "@auctionreport/ui/components/button";
import { LogOut, ShieldX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Logo } from "@/components/logo";
import { authClient } from "@/lib/auth-client";

/**
 * Shown when a signed-in account has not been granted any permission yet.
 * The message is intentionally explicit so people know who to contact.
 */
export function AccessGate({ email }: { email?: string | null }) {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleSignOut() {
    setIsSigningOut(true);
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <main className="flex flex-1 items-center justify-center bg-secondary/50 px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <Logo className="mx-auto h-8" />

        <span className="mx-auto mt-7 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <ShieldX aria-hidden="true" className="size-6" />
        </span>

        <h1 className="mt-4 text-balance text-title-s font-semibold tracking-tight text-foreground">
          Contact developer For permissions
        </h1>

        <p className="mt-3 text-body-m text-muted-foreground">
          {email ? (
            <>
              You are signed in as <span className="font-medium text-foreground">{email}</span>,
              but no permissions have been assigned to your account yet.
            </>
          ) : (
            "No permissions have been assigned to your account yet."
          )}{" "}
          An administrator needs to grant you access.
        </p>

        <Button
          type="button"
          variant="outline"
          className="mt-6 h-9 gap-2"
          disabled={isSigningOut}
          onClick={handleSignOut}
        >
          <LogOut aria-hidden="true" className="size-4" />
          {isSigningOut ? "Signing out..." : "Sign out"}
        </Button>
      </div>
    </main>
  );
}
