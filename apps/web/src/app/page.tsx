import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { getServerSession } from "@/lib/session";

export default async function Home() {
  const session = await getServerSession();

  // Authenticated users always continue to the dashboard.
  if (session?.user) {
    redirect("/dashboard");
  }

  return (
    <main className="flex-1">
      <section className="relative isolate overflow-hidden border-border">
        <div className="mx-auto grid w-full max-w-6xl gap-14 px-4 py-16 sm:px-6 lg:items-center lg:py-24">
          <div className="mx-auto max-w-xl text-center">

            <h1 className="mt-6 text-balance text-title-l font-bold tracking-[-0.03em] text-foreground sm:text-title-xl xl:text-title-xxl">
              Auction reports, <span className="text-primary">without the busywork.</span>
            </h1>

            <p className="mt-6 text-body-l text-muted-foreground sm:text-body-xl">
              Bring every auction, lot, and report into one clear workspace. Sign in with
              Google and pick up where you left off.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-center">
              <div className="w-full sm:max-w-xs">
                <GoogleSignInButton label="Sign in with Google" callbackURL="/dashboard" />
              </div>
            </div>

            <p className="mt-4 flex items-center justify-center gap-2 text-body-s text-muted-foreground">
              <ShieldCheck aria-hidden="true" className="size-4 text-primary" />
              Only verified Google accounts are accepted.
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}
