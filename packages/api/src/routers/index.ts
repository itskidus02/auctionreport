import { protectedProcedure, publicProcedure, router } from "../index";
import { batchesRouter } from "./batches";
import { bidDocumentBatchesRouter } from "./bid-document-batches";
import { cpoLetterTemplateRouter } from "./cpo-letter-template";
import { forfeitedCposRouter } from "./forfeited-cpos";
import { letterTemplateRouter } from "./letter-template";
import { lmsRouter } from "./lms";
import { notificationsRouter } from "./notifications";
import { productOwnersRouter } from "./product-owners";
import { projectManagersRouter } from "./project-managers";
import { ticketsRouter } from "./tickets";
import { usersRouter } from "./users";

export const appRouter = router({
  healthCheck: publicProcedure.query(() => {
    return "OK";
  }),
  privateData: protectedProcedure.query(({ ctx }) => {
    return {
      message: "This is private",
      user: ctx.session.user,
    };
  }),
  users: usersRouter,
  productOwners: productOwnersRouter,
  projectManagers: projectManagersRouter,
  batches: batchesRouter,
  bidDocumentBatches: bidDocumentBatchesRouter,
  cpoLetterTemplate: cpoLetterTemplateRouter,
  forfeitedCpos: forfeitedCposRouter,
  letterTemplate: letterTemplateRouter,
  lms: lmsRouter,
  tickets: ticketsRouter,
  notifications: notificationsRouter,
});
export type AppRouter = typeof appRouter;
