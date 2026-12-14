/**
 * Shared Ticketing constants and types. Safe to import from client
 * components: this module contains no database or environment access.
 */
export const TICKETS_COLLECTION = "ticket";
export const NOTIFICATIONS_COLLECTION = "notification";

export const TICKET_STATUSES = ["open", "fixed"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  open: "Open",
  fixed: "Fixed",
};

export const TICKET_PRIORITIES = ["low", "medium", "high"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export type TicketListItem = {
  id: string;
  title: string;
  description: string;
  priority: TicketPriority;
  category: string | null;
  status: TicketStatus;
  createdBy: string;
  createdByName: string | null;
  createdByEmail: string | null;
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
};

export type NotificationItem = {
  id: string;
  type: string;
  title: string;
  message: string;
  ticketId: string | null;
  readAt: string | null;
  createdAt: string;
};
