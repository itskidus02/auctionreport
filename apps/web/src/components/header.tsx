"use client";

import { cn } from "@auctionreport/ui/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Logo } from "./logo";
import UserMenu from "./user-menu";

const links = [
  { href: "/", label: "Home" },
  { href: "/dashboard", label: "Dashboard" },
] as const;

export default function Header() {
  const pathname = usePathname();

  // The sign-in page is intentionally chrome-free, and the dashboard has its
  // own full-height sidebar layout with no top header.
  if (
    pathname === "/login" ||
    pathname.startsWith("/dashboard") ||
    pathname === "/print-letter"
  ) {
    return null;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-8">
          <Link
            href="/"
            aria-label="Auction Report home"
            className="flex shrink-0 items-center transition-opacity hover:opacity-80"
          >
            <Logo className="h-7" />
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
            {links.map(({ href, label }) => {
              const isActive =
                pathname === href || (href === "/dashboard" && pathname.startsWith("/dashboard/"));

              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "text-primary"
                      : "text-foreground/70 hover:text-primary",
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
