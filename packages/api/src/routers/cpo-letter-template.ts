import {
  CPO_LETTER_TEMPLATE_KEY,
  DEFAULT_CPO_LETTER_TEMPLATE,
  cpoLetterTemplateSchema,
  normalizeCpoLetterTemplate,
  type CpoLetterTemplate,
} from "../cpo-letter-template";
import { permissionProcedure, router } from "../index";
import { LETTER_TEMPLATES_COLLECTION } from "../letter-template";

type CpoLetterTemplateDocument = {
  key: string;
  template: CpoLetterTemplate;
  updatedBy: string;
  updatedAt: Date;
};

export const cpoLetterTemplateRouter = router({
  get: permissionProcedure("read").query(
    async ({
      ctx,
    }): Promise<{ template: CpoLetterTemplate; updatedAt: string | null }> => {
      const document = await ctx.db
        .collection<CpoLetterTemplateDocument>(LETTER_TEMPLATES_COLLECTION)
        .findOne({ key: CPO_LETTER_TEMPLATE_KEY });

      return {
        template: normalizeCpoLetterTemplate(document?.template),
        updatedAt: document?.updatedAt.toISOString() ?? null,
      };
    },
  ),

  save: permissionProcedure("update")
    .input(cpoLetterTemplateSchema)
    .mutation(async ({ ctx, input }) => {
      const template: CpoLetterTemplate = normalizeCpoLetterTemplate(input);
      const updatedAt = new Date();

      await ctx.db
        .collection<CpoLetterTemplateDocument>(LETTER_TEMPLATES_COLLECTION)
        .updateOne(
          { key: CPO_LETTER_TEMPLATE_KEY },
          {
            $set: {
              key: CPO_LETTER_TEMPLATE_KEY,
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

    await ctx.db
      .collection<CpoLetterTemplateDocument>(LETTER_TEMPLATES_COLLECTION)
      .updateOne(
        { key: CPO_LETTER_TEMPLATE_KEY },
        {
          $set: {
            key: CPO_LETTER_TEMPLATE_KEY,
            template: DEFAULT_CPO_LETTER_TEMPLATE,
            updatedBy: ctx.session.user.id,
            updatedAt,
          },
        },
        { upsert: true },
      );

    return {
      template: DEFAULT_CPO_LETTER_TEMPLATE,
      updatedAt: updatedAt.toISOString(),
    };
  }),
});
