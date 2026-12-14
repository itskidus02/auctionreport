"use client";

import type { UserAccess } from "@auctionreport/api/permissions";
import { Button } from "@auctionreport/ui/components/button";
import { cn } from "@auctionreport/ui/lib/utils";
import { Building2, FileText, Menu, ShieldCheck, Ticket, Users, X } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Logo } from "@/components/logo";

type DashboardUser = {
  name?: string | null;
  email?: string | null;
};

type NavLink = {
  href: Route;
  label: string;
  icon: typeof FileText;
};

function initialsFor(name?: string | null, email?: string | null) {
  const source = name?.trim() || email?.split("@")[0] || "A";
  const parts = source.split(/\s+/).filter(Boolean);
  const initials =
    parts.length > 1
      ? `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`
      : source.slice(0, 2);

  return initials.toUpperCase();
}

function getNavLinks(access: UserAccess): NavLink[] {
  const links: NavLink[] = [
    { href: "/dashboard/reports", label: "Reports", icon: FileText },
    { href: "/dashboard/product-owners", label: "Product Owners", icon: Building2 },
    { href: "/dashboard/tickets", label: "Ticketing", icon: Ticket },
  ];

  if (access.isAdmin) {
    links.push({ href: "/dashboard/users", label: "Users", icon: Users });
  }

  return links;
}

function isActivePath(pathname: string, href: Route) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarNav({
  access,
  pathname,
  onNavigate,
}: {
  access: UserAccess;
  pathname: string;
  onNavigate?: () => void;
}) {
  const links = getNavLinks(access);

  return (
    <nav aria-label="Dashboard" className="flex-1 overflow-y-auto p-3">
      <p className="px-3 pt-2 pb-2 text-body-xxs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        Workspace
      </p>
      <div className="space-y-1">
        {links.map(({ href, label, icon: Icon }) => {
          const active = isActivePath(pathname, href);

          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              <Icon
                aria-hidden="true"
                className={cn(
                  "size-4 shrink-0",
                  active ? "text-primary" : "text-muted-foreground group-hover:text-foreground",
                )}
              />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function SidebarFooter({ access, user }: { access: UserAccess; user: DashboardUser }) {
  const granted = Object.entries(access.permissions)
    .filter(([, allowed]) => allowed)
    .map(([key]) => key);

  return (
    <div className="border-t border-border p-3">
      <div className="rounded-xl bg-secondary/70 p-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-body-xxs font-semibold text-primary-foreground">
            {initialsFor(user.name, user.email)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-body-s font-semibold text-foreground">
              {user.name || "Signed in"}
            </p>
            <p className="truncate text-body-xs text-muted-foreground">{user.email}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1">
          {access.isAdmin ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-body-xxs font-semibold tracking-wide text-primary uppercase">
              <ShieldCheck aria-hidden="true" className="size-3" />
              Admin
            </span>
          ) : granted.length > 0 ? (
            granted.map((permission) => (
              <span
                key={permission}
                className="rounded-full bg-background px-2 py-0.5 text-body-xxs font-semibold tracking-wide text-muted-foreground uppercase ring-1 ring-border"
              >
                {permission}
              </span>
            ))
          ) : (
            <span className="text-body-xxs text-muted-foreground">No permissions</span>
          )}
        </div>
      </div>

      <p className="px-1 pt-3 text-body-xxs leading-relaxed text-muted-foreground">
        Permissions are managed by an administrator.
      </p>
    </div>
  );
}

/**
 * Responsive application shell for the dashboard. Desktop gets a sticky sidebar;
 * small screens get a slide-over drawer with the same navigation.
 */
export function DashboardShell({
  access,
  user,
  children,
}: {
  access: UserAccess;
  user: DashboardUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div className="flex flex-1 items-start">
      <aside className="sticky top-16 hidden h-[calc(100svh-4rem)] w-64 shrink-0 flex-col border-r border-border bg-card lg:flex">
        <div className="flex h-16 shrink-0 items-center border-b border-border px-4">
          <Link
            href="/"
            aria-label="Auction Report home"
            className="flex items-center transition-opacity hover:opacity-80"
          >
            <Logo className="h-6" />
          </Link>
        </div>

        <SidebarNav access={access} pathname={pathname} />
        <SidebarFooter access={access} user={user} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col self-stretch">
        <div className="sticky top-16 z-30 flex items-center gap-3 border-b border-border bg-background/90 px-4 py-3 backdrop-blur-md lg:hidden">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Open navigation"
            onClick={() => setIsOpen(true)}
          >
            <Menu aria-hidden="true" className="size-4" />
          </Button>
          <span className="text-sm font-semibold text-foreground">Dashboard</span>
        </div>

        {children}
      </div>

      {isOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-foreground/40 backdrop-blur-[1px]"
            onClick={() => setIsOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Dashboard navigation"
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-border bg-background shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <Link
                href="/"
                aria-label="Auction Report home"
                className="flex items-center"
                onClick={() => setIsOpen(false)}
              >
                <Logo className="h-6" />
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close navigation"
                onClick={() => setIsOpen(false)}
              >
                <X aria-hidden="true" className="size-4" />
              </Button>
            </div>

            <SidebarNav access={access} pathname={pathname} onNavigate={() => setIsOpen(false)} />
            <SidebarFooter access={access} user={user} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
