import { TRPCError } from "@trpc/server";
import { ObjectId } from "mongodb";
import { z } from "zod";

import { adminProcedure, protectedProcedure, router } from "../index";
import {
  NOTIFICATIONS_COLLECTION,
  TICKETS_COLLECTION,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketListItem,
  type TicketPriority,
  type TicketStatus,
} from "../tickets";

type TicketDocument = {
  _id: ObjectId;
  title: string;
  description: string;
  priority: TicketPriority;
  category: string | null;
  status: TicketStatus;
  createdBy: string;
  createdByName: string | null;
  createdByEmail: string | null;
  resolutionNote: string | null;
  resolvedBy: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const createInput = z.object({
  title: z.string().trim().min(1, "Title is required").max(140),
  description: z.string().trim().min(1, "Description is required").max(4000),
  priority: z.enum(TICKET_PRIORITIES).default("medium"),
  category: z.string().trim().max(60).optional(),
});

const resolveInput = z.object({
  id: z.string().min(1),
  resolutionNote: z.string().trim().max(1000).optional(),
});

function toObjectId(value: string) {
  if (!ObjectId.isValid(value)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Ticket is invalid" });
  }

  return new ObjectId(value);
}

export const ticketsRouter = router({
  /**
   * Admins see every ticket; everyone else only sees the tickets they raised.
   */
  list: protectedProcedure
    .input(z.object({ status: z.enum(TICKET_STATUSES).optional() }).optional())
    .query(async ({ ctx, input }): Promise<TicketListItem[]> => {
      const filter: Record<string, unknown> = ctx.access?.isAdmin
        ? {}
        : { createdBy: ctx.session.user.id };

      if (input?.status) {
        filter.status = input.status;
      }

      const documents = await ctx.db
        .collection<TicketDocument>(TICKETS_COLLECTION)
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .toArray();

      return documents.map((document) => ({
        id: String(document._id),
        title: document.title,
        description: document.description,
        priority: document.priority ?? "medium",
        category: document.category ?? null,
        status: document.status ?? "open",
        createdBy: document.createdBy,
        createdByName: document.createdByName ?? null,
        createdByEmail: document.createdByEmail ?? null,
        resolutionNote: document.resolutionNote ?? null,
        resolvedAt: document.resolvedAt ? document.resolvedAt.toISOString() : null,
        createdAt: document.createdAt.toISOString(),
      }));
    }),

  create: protectedProcedure.input(createInput).mutation(async ({ ctx, input }) => {
    const now = new Date();
    const result = await ctx.db.collection(TICKETS_COLLECTION).insertOne({
      title: input.title,
      description: input.description,
      priority: input.priority,
      category: input.category ? input.category : null,
      status: "open",
      createdBy: ctx.session.user.id,
      createdByName: ctx.session.user.name ?? null,
      createdByEmail: ctx.session.user.email ?? null,
      resolutionNote: null,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    return { id: String(result.insertedId) };
  }),

  /**
   * Admin-only resolution. Marks the ticket fixed and drops an in-app
   * notification for the person who raised it.
   */
  resolve: adminProcedure
    .input(resolveInput)
    .mutation(async ({ ctx, input }) => {
      const ticketId = toObjectId(input.id);
      const ticket = await ctx.db
        .collection<TicketDocument>(TICKETS_COLLECTION)
        .findOne({ _id: ticketId });

      if (!ticket) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Ticket not found" });
      }

      if (ticket.status === "fixed") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Ticket is already marked as fixed",
        });
      }

      const now = new Date();
      const resolutionNote = input.resolutionNote ? input.resolutionNote : null;

      await ctx.db.collection(TICKETS_COLLECTION).updateOne(
        { _id: ticketId },
        {
          $set: {
            status: "fixed",
            resolutionNote,
            resolvedBy: ctx.session.user.id,
            resolvedAt: now,
            updatedAt: now,
          },
        },
      );

      await ctx.db.collection(NOTIFICATIONS_COLLECTION).insertOne({
        userId: ticket.createdBy,
        type: "ticket_fixed",
        title: "Ticket resolved",
        message: resolutionNote
          ? `Your ticket "${ticket.title}" was marked as fixed: ${resolutionNote}`
          : `Your ticket "${ticket.title}" was marked as fixed.`,
        ticketId: String(ticketId),
        readAt: null,
        createdAt: now,
      });

      return { ok: true };
    }),
});
