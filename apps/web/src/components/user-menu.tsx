"use client";

import { Button, buttonVariants } from "@auctionreport/ui/components/button";
import { cn } from "@auctionreport/ui/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@auctionreport/ui/components/dropdown-menu";
import { Skeleton } from "@auctionreport/ui/components/skeleton";
import { ChevronDown, LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";

function initialsFor(name?: string | null, email?: string | null) {
  const source = name?.trim() || email?.split("@")[0] || "A";
  const parts = source.split(/\s+/).filter(Boolean);
  const initials =
    parts.length > 1
      ? `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`
      : source.slice(0, 2);

  return initials.toUpperCase();
}

export default function UserMenu() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <Skeleton className="h-9 w-28 rounded-lg" />;
  }

  if (!session) {
    return (
      <Link href="/login" className={cn(buttonVariants(), "h-9 px-4")}>
        Sign In
      </Link>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="outline" className="h-9 gap-2 rounded-lg pr-2.5 pl-1.5" />}
      >
        <span className="flex size-6 items-center justify-center rounded-full bg-primary text-body-xxs font-semibold text-primary-foreground">
          {initialsFor(session.user.name, session.user.email)}
        </span>
        <span className="hidden max-w-32 truncate sm:inline">{session.user.name}</span>
        <ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-60 rounded-xl border border-border bg-popover p-1.5 shadow-lg"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2.5 py-2">
            <span className="block truncate text-body-s font-semibold text-foreground">
              {session.user.name}
            </span>
            <span className="block truncate text-body-xs font-normal text-muted-foreground">
              {session.user.email}
            </span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onClick={async () => {
              await authClient.signOut();
              router.push("/");
              router.refresh();
            }}
          >
            <LogOut aria-hidden="true" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
