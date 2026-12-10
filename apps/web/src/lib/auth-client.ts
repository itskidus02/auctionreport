import { createAuthClient } from "better-auth/react";

/**
 * Relative URLs are used so the client always talks to the current origin.
 * The server's trustedOrigins setting is the authoritative allowlist.
 */
export const authClient = createAuthClient({
  fetchOptions: {
    credentials: "include",
  },
});
