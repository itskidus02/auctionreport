"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Logo } from "./logo";

export default function Footer() {
  const pathname = usePathname();

  // The sign-in page is intentionally chrome-free.
  if (pathname === "/login") {
    return null;
  }

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            aria-label="Auction Report home"
            className="flex items-center transition-opacity hover:opacity-80"
          >
            <Logo className="h-6" />
          </Link>
          <span aria-hidden="true" className="hidden h-5 w-px bg-border sm:block" />
          <p className="text-body-xs text-muted-foreground">Auction reports, without the busywork.</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-body-xs text-muted-foreground">
          <Link href="/" className="transition-colors hover:text-primary">
            Home
          </Link>
          <Link href="/dashboard" className="transition-colors hover:text-primary">
            Dashboard
          </Link>
          <Link href="/login" className="transition-colors hover:text-primary">
            Sign in
          </Link>
          <span aria-hidden="true" className="hidden h-4 w-px bg-border sm:block" />
          <span>© {new Date().getFullYear()} Auction Report</span>
        </div>
      </div>
    </footer>
  );
}
