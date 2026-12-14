"use client";

import {
  TICKET_PRIORITIES,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  type TicketListItem,
  type TicketPriority,
} from "@auctionreport/api/tickets";
import { Badge } from "@auctionreport/ui/components/badge";
import { Button } from "@auctionreport/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@auctionreport/ui/components/dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@auctionreport/ui/components/empty";
import { Input } from "@auctionreport/ui/components/input";
import { Label } from "@auctionreport/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@auctionreport/ui/components/select";
import { Skeleton } from "@auctionreport/ui/components/skeleton";
import { Textarea } from "@auctionreport/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Inbox,
  LoaderCircle,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";

import { useTRPC } from "@/utils/trpc";

const ALL_STATUSES = "all";

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatDateTime(value: string) {
  return dateTimeFormatter.format(new Date(value));
}

function priorityVariant(priority: TicketPriority) {
  if (priority === "high") {
    return "destructive" as const;
  }

  if (priority === "medium") {
    return "default" as const;
  }

  return "secondary" as const;
}

function CreateTicketDialog({
  isSubmitting,
  onClose,
  onSubmit,
}: {
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (values: {
    title: string;
    description: string;
    priority: TicketPriority;
    category?: string;
  }) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TicketPriority>("medium");
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string | null>(null);

  const titleId = useId();
  const descriptionId = useId();
  const priorityId = useId();
  const categoryId = useId();

  function handleSubmit() {
    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();

    if (!trimmedTitle) {
      setError("Enter a title.");
      return;
    }

    if (!trimmedDescription) {
      setError("Describe the issue.");
      return;
    }

    onSubmit({
      title: trimmedTitle,
      description: trimmedDescription,
      priority,
      category: category.trim() || undefined,
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isSubmitting) {
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogTitle>New ticket</DialogTitle>
        <DialogDescription>
          Describe the problem and an admin will review it. You will be notified here when
          it is marked fixed.
        </DialogDescription>

        <form
          className="mt-4 grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            handleSubmit();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor={titleId}>Title</Label>
            <Input
              id={titleId}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setError(null);
              }}
              placeholder="e.g. Cannot import my CSV"
              maxLength={140}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor={descriptionId}>Description</Label>
            <Textarea
              id={descriptionId}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                setError(null);
              }}
              placeholder="What happened, and what did you expect?"
              maxLength={4000}
              rows={5}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={priorityId}>Priority</Label>
              <Select
                value={priority}
                onValueChange={(value) => {
                  if (value === "low" || value === "medium" || value === "high") {
                    setPriority(value);
                  }
                }}
                disabled={isSubmitting}
              >
                <SelectTrigger id={priorityId} className="w-full">
                  <SelectValue>
                    {(value) =>
                      TICKET_PRIORITY_LABELS[value as TicketPriority] ?? "Medium"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {TICKET_PRIORITIES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {TICKET_PRIORITY_LABELS[item]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor={categoryId}>Category (optional)</Label>
              <Input
                id={categoryId}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                placeholder="e.g. Import, Access, Billing"
                maxLength={60}
                disabled={isSubmitting}
              />
            </div>
          </div>

          {error ? (
            <p
              role="alert"
              className="flex items-center gap-2 text-body-s text-destructive"
            >
              <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" className="gap-2" disabled={isSubmitting}>
              {isSubmitting ? (
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Plus aria-hidden="true" className="size-4" />
              )}
              {isSubmitting ? "Submitting..." : "Submit ticket"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ResolveTicketDialog({
  ticket,
  isResolving,
  onClose,
  onConfirm,
}: {
  ticket: TicketListItem;
  isResolving: boolean;
  onClose: () => void;
  onConfirm: (resolutionNote?: string) => void;
}) {
  const [note, setNote] = useState("");
  const noteId = useId();

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isResolving) {
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogTitle>Mark ticket as fixed</DialogTitle>
        <DialogDescription>
          This resolves{" "}
          <span className="font-semibold text-foreground">{ticket.title}</span> and
          notifies {ticket.createdByName ?? "the user"} who raised it.
        </DialogDescription>

        <div className="mt-4 space-y-2">
          <Label htmlFor={noteId}>Resolution note (optional)</Label>
          <Textarea
            id={noteId}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="What was done to fix it?"
            maxLength={1000}
            rows={4}
            disabled={isResolving}
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isResolving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="gap-2"
            onClick={() => onConfirm(note.trim() || undefined)}
            disabled={isResolving}
          >
            {isResolving ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Check aria-hidden="true" className="size-4" />
            )}
            {isResolving ? "Marking fixed..." : "Mark as fixed"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TicketCard({
  ticket,
  isAdmin,
  onResolve,
}: {
  ticket: TicketListItem;
  isAdmin: boolean;
  onResolve: (ticket: TicketListItem) => void;
}) {
  return (
    <li className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-body-m font-semibold text-foreground">{ticket.title}</h3>
            <Badge variant={ticket.status === "fixed" ? "success" : "secondary"}>
              {TICKET_STATUS_LABELS[ticket.status]}
            </Badge>
            <Badge variant={priorityVariant(ticket.priority)}>
              {TICKET_PRIORITY_LABELS[ticket.priority]}
            </Badge>
            {ticket.category ? (
              <Badge variant="outline">{ticket.category}</Badge>
            ) : null}
          </div>
          <p className="mt-1.5 whitespace-pre-wrap text-body-s text-muted-foreground">
            {ticket.description}
          </p>
        </div>

        {isAdmin && ticket.status === "open" ? (
          <Button
            type="button"
            size="sm"
            className="h-8 gap-2"
            onClick={() => onResolve(ticket)}
          >
            <CheckCircle2 aria-hidden="true" className="size-4" />
            Mark fixed
          </Button>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-body-xxs text-muted-foreground">
        {isAdmin ? (
          <span className="inline-flex items-center gap-1">
            <ShieldCheck aria-hidden="true" className="size-3" />
            {ticket.createdByName ?? "Unknown user"}
            {ticket.createdByEmail ? ` · ${ticket.createdByEmail}` : ""}
          </span>
        ) : null}
        <span>Raised {formatDateTime(ticket.createdAt)}</span>
        {ticket.resolvedAt ? (
          <span>Fixed {formatDateTime(ticket.resolvedAt)}</span>
        ) : null}
      </div>

      {ticket.resolutionNote ? (
        <p className="mt-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-body-s text-emerald-800">
          <span className="font-semibold">Resolution:</span> {ticket.resolutionNote}
        </p>
      ) : null}
    </li>
  );
}

function TicketsSkeleton() {
  return (
    <ul className="space-y-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <li key={index} className="rounded-xl border border-border bg-card p-4">
          <Skeleton className="h-5 w-56" />
          <Skeleton className="mt-2 h-4 w-full max-w-lg" />
          <Skeleton className="mt-3 h-3 w-40" />
        </li>
      ))}
    </ul>
  );
}

export function TicketsManager({ isAdmin }: { isAdmin: boolean }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>(ALL_STATUSES);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [resolveTarget, setResolveTarget] = useState<TicketListItem | null>(null);

  const statusFilterId = useId();

  const listQuery = useQuery({
    ...trpc.tickets.list.queryOptions(
      statusFilter === ALL_STATUSES
        ? undefined
        : { status: statusFilter === "fixed" ? "fixed" : "open" },
    ),
  });

  const tickets = listQuery.data ?? [];

  function invalidateTickets() {
    void queryClient.invalidateQueries({ queryKey: trpc.tickets.list.pathKey() });
  }

  const create = useMutation(
    trpc.tickets.create.mutationOptions({
      onSuccess: () => {
        toast.success("Ticket submitted");
        setIsCreateOpen(false);
        invalidateTickets();
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const resolve = useMutation(
    trpc.tickets.resolve.mutationOptions({
      onSuccess: () => {
        toast.success("Ticket marked as fixed");
        setResolveTarget(null);
        invalidateTickets();
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-title-xs font-semibold text-foreground">
            {isAdmin ? "All tickets" : "Your tickets"}
          </h2>
          <p className="mt-1 text-body-s text-muted-foreground">
            {isAdmin
              ? "Tickets raised across every account. Marking one fixed notifies its owner."
              : "Tickets you raised and their current status."}
          </p>
        </div>

        <div className="grid w-full gap-2 sm:flex sm:flex-wrap sm:items-end lg:w-auto">
          <div className="w-full sm:w-40">
            <Label htmlFor={statusFilterId} className="mb-1.5">
              Status
            </Label>
            <Select
              value={statusFilter}
              onValueChange={(value) =>
                setStatusFilter(typeof value === "string" ? value : ALL_STATUSES)
              }
            >
              <SelectTrigger id={statusFilterId} className="h-9 w-full">
                <SelectValue>
                  {(value) =>
                    value === ALL_STATUSES || typeof value !== "string"
                      ? "All statuses"
                      : (TICKET_STATUS_LABELS[value as "open" | "fixed"] ?? "All statuses")
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_STATUSES}>All statuses</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="fixed">Fixed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            type="button"
            className="h-9 w-full gap-2 sm:w-auto"
            onClick={() => setIsCreateOpen(true)}
          >
            <Plus aria-hidden="true" className="size-4" />
            New ticket
          </Button>
        </div>
      </div>

      <p className="text-body-xs text-muted-foreground">
        {listQuery.isPending
          ? "Loading tickets..."
          : `${tickets.length} ${tickets.length === 1 ? "ticket" : "tickets"}`}
      </p>

      {listQuery.isPending ? (
        <TicketsSkeleton />
      ) : listQuery.isError ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-border px-6 py-12 text-center">
          <span className="flex size-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <AlertTriangle aria-hidden="true" className="size-5" />
          </span>
          <p className="mt-3 text-body-m font-semibold text-foreground">
            Unable to load tickets
          </p>
          <p className="mt-1 max-w-sm text-body-s text-muted-foreground">
            {listQuery.error.message}
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-4 h-8"
            onClick={() => listQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : tickets.length === 0 ? (
        <Empty className="rounded-xl border border-dashed border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Inbox aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No tickets yet</EmptyTitle>
            <EmptyDescription>
              {isAdmin
                ? "No tickets have been raised yet."
                : "Raise a ticket when something needs attention."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              className="h-9 gap-2"
              onClick={() => setIsCreateOpen(true)}
            >
              <Plus aria-hidden="true" className="size-4" />
              New ticket
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <ul className="space-y-3">
          {tickets.map((ticket) => (
            <TicketCard
              key={ticket.id}
              ticket={ticket}
              isAdmin={isAdmin}
              onResolve={setResolveTarget}
            />
          ))}
        </ul>
      )}

      {isCreateOpen ? (
        <CreateTicketDialog
          isSubmitting={create.isPending}
          onClose={() => setIsCreateOpen(false)}
          onSubmit={(values) => create.mutate(values)}
        />
      ) : null}

      {resolveTarget ? (
        <ResolveTicketDialog
          ticket={resolveTarget}
          isResolving={resolve.isPending}
          onClose={() => setResolveTarget(null)}
          onConfirm={(resolutionNote) =>
            resolve.mutate({ id: resolveTarget.id, resolutionNote })
          }
        />
      ) : null}
    </div>
  );
}
