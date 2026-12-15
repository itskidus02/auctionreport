"use client";

import type { NotificationItem } from "@auctionreport/api/tickets";
import { Button } from "@auctionreport/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@auctionreport/ui/components/popover";
import { cn } from "@auctionreport/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { authClient } from "@/lib/auth-client";
import { useTRPC } from "@/utils/trpc";

const relativeFormatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

function relativeTime(value: string) {
  const diffMs = new Date(value).getTime() - Date.now();
  const minutes = Math.round(diffMs / 60_000);

  if (Math.abs(minutes) < 60) {
    return relativeFormatter.format(minutes, "minute");
  }

  const hours = Math.round(minutes / 60);

  if (Math.abs(hours) < 24) {
    return relativeFormatter.format(hours, "hour");
  }

  return relativeFormatter.format(Math.round(hours / 24), "day");
}

function NotificationRow({
  item,
  onOpen,
}: {
  item: NotificationItem;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-secondary",
        item.readAt ? "opacity-70" : null,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "mt-1.5 size-2 shrink-0 rounded-full",
          item.readAt ? "bg-transparent" : "bg-primary",
        )}
      />
      <span className="min-w-0">
        <span className="block text-body-s font-medium text-foreground">
          {item.title}
        </span>
        <span className="mt-0.5 block text-body-xs text-muted-foreground">
          {item.message}
        </span>
        <span className="mt-1 block text-body-xxs text-muted-foreground">
          {relativeTime(item.createdAt)}
        </span>
      </span>
    </button>
  );
}

/**
 * Dashboard notification feed. Polls the notifications endpoint so a ticket
 * resolution from an admin shows up without a page reload.
 */
export function NotificationsBell() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { data: session } = authClient.useSession();

  const notificationsQuery = useQuery({
    ...trpc.notifications.list.queryOptions(),
    enabled: Boolean(session?.user),
    refetchInterval: 30_000,
  });

  function invalidate() {
    void queryClient.invalidateQueries({
      queryKey: trpc.notifications.list.pathKey(),
    });
  }

  const markRead = useMutation(
    trpc.notifications.markRead.mutationOptions({ onSuccess: invalidate }),
  );
  const markAllRead = useMutation(
    trpc.notifications.markAllRead.mutationOptions({ onSuccess: invalidate }),
  );

  if (!session?.user) {
    return null;
  }

  const items = notificationsQuery.data?.items ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative h-9 w-9"
            aria-label={
              unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"
            }
          />
        }
      >
        <Bell aria-hidden="true" className="size-4" />
        {unreadCount > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </PopoverTrigger>

      <PopoverContent side="top" align="start" className="w-80 overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
          <p className="text-body-s font-semibold text-foreground">Notifications</p>
          {unreadCount > 0 ? (
            <span className="text-body-xxs text-muted-foreground">
              {unreadCount} unread
            </span>
          ) : null}
        </div>

        <div className="max-h-80 overflow-y-auto p-1">
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-body-s text-muted-foreground">
              You&apos;re all caught up.
            </p>
          ) : (
            items.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                onOpen={() => {
                  if (!item.readAt) {
                    markRead.mutate({ id: item.id });
                  }
                  setOpen(false);
                  router.push("/dashboard/tickets");
                }}
              />
            ))
          )}
        </div>

        {unreadCount > 0 ? (
          <div className="border-t border-border p-1">
            <button
              type="button"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
              className="flex w-full items-center justify-center gap-2 rounded-lg px-2 py-2 text-body-s text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
            >
              <CheckCheck aria-hidden="true" className="size-4" />
              Mark all as read
            </button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
