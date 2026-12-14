import { TRPCError } from "@trpc/server";
import { ObjectId } from "mongodb";
import { z } from "zod";

import { protectedProcedure, router } from "../index";
import {
  NOTIFICATIONS_COLLECTION,
  type NotificationItem,
} from "../tickets";

type NotificationDocument = {
  _id: ObjectId;
  userId: string;
  type: string;
  title: string;
  message: string;
  ticketId: string | null;
  readAt: Date | null;
  createdAt: Date;
};

function toObjectId(value: string) {
  if (!ObjectId.isValid(value)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Notification is invalid" });
  }

  return new ObjectId(value);
}

export const notificationsRouter = router({
  list: protectedProcedure.query(
    async ({ ctx }): Promise<{ items: NotificationItem[]; unreadCount: number }> => {
      const collection = ctx.db.collection<NotificationDocument>(
        NOTIFICATIONS_COLLECTION,
      );
      const [documents, unreadCount] = await Promise.all([
        collection
          .find({ userId: ctx.session.user.id })
          .sort({ createdAt: -1, _id: -1 })
          .limit(30)
          .toArray(),
        collection.countDocuments({
          userId: ctx.session.user.id,
          readAt: null,
        }),
      ]);

      return {
        unreadCount,
        items: documents.map((document) => ({
          id: String(document._id),
          type: document.type,
          title: document.title,
          message: document.message,
          ticketId: document.ticketId ?? null,
          readAt: document.readAt ? document.readAt.toISOString() : null,
          createdAt: document.createdAt.toISOString(),
        })),
      };
    },
  ),

  markRead: protectedProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const result = await ctx.db.collection(NOTIFICATIONS_COLLECTION).updateOne(
        { _id: toObjectId(input.id), userId: ctx.session.user.id },
        { $set: { readAt: new Date() } },
      );

      if (result.matchedCount === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Notification not found" });
      }

      return { ok: true };
    }),

  markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db.collection(NOTIFICATIONS_COLLECTION).updateMany(
      { userId: ctx.session.user.id, readAt: null },
      { $set: { readAt: new Date() } },
    );

    return { ok: true };
  }),
});
