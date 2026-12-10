import type { Database } from "@auctionreport/db";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";

export type AuthConfig = {
  NODE_ENV: "development" | "production" | "test";
  BETTER_AUTH_URL: string;
  BETTER_AUTH_SECRET: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
};

const REQUIRED_AUTH_ENV_KEYS = [
  "BETTER_AUTH_URL",
  "BETTER_AUTH_SECRET",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
] as const;

/**
 * Fail fast if auth is misconfigured. Runs before the database connection is
 * opened so a bad deployment never starts serving traffic with weak auth.
 */
export function validateAuthConfig(env: AuthConfig): { origin: string } {
  const missing = REQUIRED_AUTH_ENV_KEYS.filter((key) => {
    const value = env[key];
    return typeof value !== "string" || value.trim().length === 0;
  });

  if (missing.length > 0) {
    throw new Error(
      `Missing required auth environment variable(s): ${missing.join(", ")}. See apps/web/.env.example.`,
    );
  }

  let url: URL;
  try {
    url = new URL(env.BETTER_AUTH_URL);
  } catch {
    throw new Error("BETTER_AUTH_URL must be a valid absolute URL.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("BETTER_AUTH_URL must use http:// or https://.");
  }

  if (url.pathname !== "/" || url.search.length > 0 || url.hash.length > 0) {
    throw new Error(
      "BETTER_AUTH_URL must be an origin only, for example https://example.com.",
    );
  }

  if (env.NODE_ENV === "production" && url.protocol !== "https:") {
    // `next build` runs with NODE_ENV=production even when building locally
    // against a development URL. Enforce HTTPS at runtime only.
    const isProductionBuild = process.env.NEXT_PHASE === "phase-production-build";

    if (!isProductionBuild) {
      throw new Error("BETTER_AUTH_URL must use https:// in production.");
    }
  }

  if (env.BETTER_AUTH_SECRET.trim().length < 32) {
    throw new Error("BETTER_AUTH_SECRET must be at least 32 characters long.");
  }

  return { origin: url.origin };
}

export function createAuth(env: AuthConfig, database: Database) {
  const { origin } = validateAuthConfig(env);
  const isProduction = env.NODE_ENV === "production";

  return betterAuth({
    appName: "Auction Report",
    baseURL: origin,
    secret: env.BETTER_AUTH_SECRET,
    database: mongodbAdapter(database),

    // Only the configured application origin may be used for callbackURL and
    // redirectTo values. Better Auth validates these against trustedOrigins.
    trustedOrigins: [origin],

    // Google-only auth: password auth is disabled to reduce the attack surface.
    emailAndPassword: {
      enabled: false,
    },

    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        prompt: "select_account",
        // Better Auth will not issue a session for an unverified Google email.
        requireEmailVerification: true,
        mapProfileToUser: (profile) => {
          // Do not provision or link anything unless Google explicitly says the
          // email is verified. This is enforced before the user is created.
          if (profile.email_verified !== true) {
            throw new APIError("FORBIDDEN", {
              code: "EMAIL_NOT_VERIFIED",
              message: "Google account email is not verified.",
            });
          }

          return {
            name: profile.name || profile.email.split("@")[0] || "Auction Report user",
            image: profile.picture,
            emailVerified: true,
          };
        },
      },
    },

    account: {
      // Encrypt provider access/refresh/id tokens at rest.
      encryptOAuthTokens: true,
      accountLinking: {
        enabled: true,
        // Only a verified Google identity may be implicitly linked to an
        // existing local user. Never link accounts with different emails.
        trustedProviders: ["google"],
        allowDifferentEmails: false,
        allowUnlinkingAll: false,
      },
    },

    // Defense in depth: no user row may be created with an unverified email.
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (user.emailVerified !== true) {
              throw new APIError("FORBIDDEN", {
                code: "EMAIL_NOT_VERIFIED",
                message: "Only verified email addresses may create accounts.",
              });
            }
          },
        },
      },
    },

    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },

    // Better Auth's rate limiter. Database storage keeps limits effective
    // across serverless instances instead of only per process.
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      storage: "database",
      customRules: {
        "/sign-in/social": { window: 60, max: 10 },
        "/callback/google": { window: 60, max: 10 },
        "/sign-out": { window: 60, max: 20 },
      },
    },

    advanced: {
      cookiePrefix: "auctionreport",
      // Production cookies are Secure, HttpOnly, SameSite=Lax. Better Auth also
      // adds the __Secure- prefix when secure cookies are enabled.
      useSecureCookies: isProduction,
      defaultCookieAttributes: {
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax",
        path: "/",
      },
      crossSubDomainCookies: {
        enabled: false,
      },
      // Explicitly keep origin/CSRF protections enabled.
      disableCSRFCheck: false,
      disableOriginCheck: false,
    },

    // Must remain the last plugin so cookies set by auth are forwarded through
    // Next.js route handlers correctly.
    plugins: [nextCookies()],
  });
}

export type Session = ReturnType<typeof createAuth>["$Infer"]["Session"];
