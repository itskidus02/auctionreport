import { permissionProcedure, router } from "../index";
import {
  DEFAULT_LETTER_TEMPLATE,
  LETTER_TEMPLATE_KEY,
  LETTER_TEMPLATES_COLLECTION,
  letterTemplateSchema,
  normalizeLetterTemplate,
  type LetterTemplate,
} from "../letter-template";

type LetterTemplateDocument = {
  key: string;
  template: LetterTemplate;
  updatedBy: string;
  updatedAt: Date;
};

export const letterTemplateRouter = router({
  get: permissionProcedure("read").query(
    async ({ ctx }): Promise<{ template: LetterTemplate; updatedAt: string | null }> => {
      const document = await ctx.db
        .collection<LetterTemplateDocument>(LETTER_TEMPLATES_COLLECTION)
        .findOne({ key: LETTER_TEMPLATE_KEY });

      return {
        template: normalizeLetterTemplate(document?.template),
        updatedAt: document?.updatedAt.toISOString() ?? null,
      };
    },
  ),

  save: permissionProcedure("update")
    .input(letterTemplateSchema)
    .mutation(async ({ ctx, input }) => {
      const template: LetterTemplate = normalizeLetterTemplate(input);
      const updatedAt = new Date();

      await ctx.db.collection<LetterTemplateDocument>(LETTER_TEMPLATES_COLLECTION).updateOne(
        { key: LETTER_TEMPLATE_KEY },
        {
          $set: {
            key: LETTER_TEMPLATE_KEY,
            template,
            updatedBy: ctx.session.user.id,
            updatedAt,
          },
        },
        { upsert: true },
      );

      return { template, updatedAt: updatedAt.toISOString() };
    }),

  reset: permissionProcedure("update").mutation(async ({ ctx }) => {
    const updatedAt = new Date();

    await ctx.db.collection<LetterTemplateDocument>(LETTER_TEMPLATES_COLLECTION).updateOne(
      { key: LETTER_TEMPLATE_KEY },
      {
        $set: {
          key: LETTER_TEMPLATE_KEY,
          template: DEFAULT_LETTER_TEMPLATE,
          updatedBy: ctx.session.user.id,
          updatedAt,
        },
      },
      { upsert: true },
    );

    return { template: DEFAULT_LETTER_TEMPLATE, updatedAt: updatedAt.toISOString() };
  }),
});
