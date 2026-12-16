import { createCn } from "cn/config";

/**
 * This design system uses custom text-size utilities (text-body-s,
 * text-title-m, ...). The merge engine otherwise treats any text-* class as a
 * text colour and drops the real colour class, e.g. a destructive button's
 * text-destructive-foreground. Registering them as font sizes keeps both.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "body-xxs",
            "body-xs",
            "body-s",
            "body-m",
            "body-l",
            "body-xl",
            "title-xs",
            "title-s",
            "title-m",
            "title-l",
            "title-xl",
            "title-xxl",
            "eyebrow-s",
            "eyebrow-m",
          ],
        },
      ],
    },
  },
});
