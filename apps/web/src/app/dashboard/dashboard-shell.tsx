"use client";

import type { UserAccess } from "@auctionreport/api/permissions";
import { Button } from "@auctionreport/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@auctionreport/ui/components/dialog";
import { cn } from "@auctionreport/ui/lib/utils";
import {
  Building2,
  Database,
  FileText,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Ticket,
  Users,
  X,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Logo } from "@/components/logo";
import { NotificationsBell } from "@/components/notifications-bell";
import { authClient } from "@/lib/auth-client";

const SIDEBAR_COLLAPSE_KEY = "auctionreport.sidebar-collapsed";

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
    { href: "/dashboard/manage-data", label: "Manage Data", icon: Database },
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
  collapsed = false,
  onNavigate,
}: {
  access: UserAccess;
  pathname: string;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const links = getNavLinks(access);

  return (
    <nav
      aria-label="Dashboard"
      className={cn("flex-1 overflow-y-auto", collapsed ? "p-2" : "p-3")}
    >
      {collapsed ? null : (
        <p className="px-3 pt-2 pb-2 text-body-xxs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
          Workspace
        </p>
      )}
      <div className="space-y-1">
        {links.map(({ href, label, icon: Icon }) => {
          const active = isActivePath(pathname, href);

          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              aria-label={collapsed ? label : undefined}
              title={collapsed ? label : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-lg text-sm font-medium transition-colors",
                collapsed ? "justify-center px-2 py-2.5" : "px-3 py-2",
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
              {collapsed ? <span className="sr-only">{label}</span> : label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function SidebarFooter({
  access,
  user,
  collapsed = false,
  onSignOut,
}: {
  access: UserAccess;
  user: DashboardUser;
  collapsed?: boolean;
  onSignOut: () => void;
}) {
  const granted = Object.entries(access.permissions)
    .filter(([, allowed]) => allowed)
    .map(([key]) => key);

  return (
    <div className={cn("shrink-0 border-t border-border", collapsed ? "p-2" : "p-3")}>
      <div
        className={cn(
          "rounded-xl bg-secondary/70",
          collapsed ? "flex justify-center p-2" : "p-3",
        )}
      >
        <div
          className={cn("flex items-center", collapsed ? "justify-center" : "gap-2.5")}
        >
          <span
            title={user.name ?? user.email ?? "Signed in"}
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-body-xxs font-semibold text-primary-foreground"
          >
            {initialsFor(user.name, user.email)}
          </span>
          {collapsed ? null : (
            <div className="min-w-0">
              <p className="truncate text-body-s font-semibold text-foreground">
                {user.name || "Signed in"}
              </p>
              <p className="truncate text-body-xs text-muted-foreground">{user.email}</p>
            </div>
          )}
        </div>

        {collapsed ? null : (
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
        )}
      </div>

      <div
        className={cn(
          "mt-2 flex gap-1",
          collapsed ? "flex-col items-center" : "items-center",
        )}
      >
        <NotificationsBell />
        <Button
          type="button"
          variant="ghost"
          size={collapsed ? "icon" : "default"}
          className={cn(
            "h-8",
            collapsed ? null : "flex-1 justify-start gap-2 text-muted-foreground",
          )}
          aria-label="Sign out"
          title="Sign out"
          onClick={onSignOut}
        >
          <LogOut aria-hidden="true" className="size-4" />
          {collapsed ? null : "Sign out"}
        </Button>
      </div>

      {collapsed ? null : (
        <p className="px-1 pt-3 text-body-xxs leading-relaxed text-muted-foreground">
          Permissions are managed by an administrator.
        </p>
      )}
    </div>
  );
}

function SignOutDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleSignOut() {
    setIsSigningOut(true);

    try {
      await authClient.signOut();
      onOpenChange(false);
      router.push("/");
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Sign out?</DialogTitle>
        <DialogDescription>
          You will be returned to the home page and need to sign in again to access
          the dashboard.
        </DialogDescription>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSigningOut}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="gap-2"
            onClick={() => void handleSignOut()}
            disabled={isSigningOut}
          >
            <LogOut aria-hidden="true" className="size-4" />
            {isSigningOut ? "Signing out..." : "Sign out"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Full-height dashboard shell. Desktop gets a collapsible sidebar; small
 * screens get a slide-over drawer with the same navigation and footer actions.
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
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isSignOutOpen, setIsSignOutOpen] = useState(false);

  useEffect(() => {
    setIsCollapsed(window.localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1");
  }, []);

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

  function toggleCollapsed() {
    setIsCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem(SIDEBAR_COLLAPSE_KEY, next ? "1" : "0");
      return next;
    });
  }

  return (
    <div className="flex flex-1 items-start">
      <aside
        className={cn(
          "sticky top-0 hidden h-svh shrink-0 flex-col border-r border-border bg-card transition-[width] duration-200 lg:flex",
          isCollapsed ? "w-[4.5rem]" : "w-64",
        )}
      >
        <div
          className={cn(
            "flex h-16 shrink-0 items-center border-b border-border",
            isCollapsed ? "flex-col justify-center gap-1 px-1" : "justify-between px-4",
          )}
        >
          <Link
            href="/"
            aria-label="Auction Report home"
            className="flex items-center transition-opacity hover:opacity-80"
          >
            <Logo className={isCollapsed ? "h-4" : "h-6"} />
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={toggleCollapsed}
          >
            {isCollapsed ? (
              <PanelLeftOpen aria-hidden="true" className="size-4" />
            ) : (
              <PanelLeftClose aria-hidden="true" className="size-4" />
            )}
          </Button>
        </div>

        <SidebarNav access={access} pathname={pathname} collapsed={isCollapsed} />
        <SidebarFooter
          access={access}
          user={user}
          collapsed={isCollapsed}
          onSignOut={() => setIsSignOutOpen(true)}
        />
      </aside>

      <div className="flex min-h-svh min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-30 flex items-center px-4 py-3 lg:hidden">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Open navigation"
            onClick={() => setIsOpen(true)}
          >
            <Menu aria-hidden="true" className="size-4" />
          </Button>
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

            <SidebarNav
              access={access}
              pathname={pathname}
              onNavigate={() => setIsOpen(false)}
            />
            <SidebarFooter
              access={access}
              user={user}
              onSignOut={() => {
                setIsOpen(false);
                setIsSignOutOpen(true);
              }}
            />
          </div>
        </div>
      ) : null}

      <SignOutDialog open={isSignOutOpen} onOpenChange={setIsSignOutOpen} />
    </div>
  );
}
