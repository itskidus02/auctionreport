import { protectedProcedure, publicProcedure, router } from "../index";
import { productOwnersRouter } from "./product-owners";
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
});
export type AppRouter = typeof appRouter;
