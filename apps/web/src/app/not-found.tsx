import { buttonVariants } from "@auctionreport/ui/components/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-20">
      <div className="w-full max-w-md text-center">
        <div className="mb-8 flex justify-center">
          <Logo className="h-9" />
        </div>

        <p className="text-eyebrow-m font-semibold uppercase tracking-[0.16em] text-primary">404</p>
        <h1 className="mt-2 text-title-m font-semibold tracking-tight text-foreground">
          This page is not on the block.
        </h1>
        <p className="mt-3 text-body-m text-muted-foreground">
          The page you are looking for may have moved, or it never existed.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/" className={buttonVariants({ size: "lg" })}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to home
          </Link>
          <Link href="/dashboard" className={buttonVariants({ variant: "outline", size: "lg" })}>
            Open dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
