# Google OAuth with Better Auth + MongoDB Atlas

This project uses Better Auth with the official MongoDB adapter and Google OAuth.
Email/password auth is intentionally disabled. Only Google accounts whose
`email_verified` claim is `true` can create or link an account.

## 1. Prerequisites

- Node.js 20+ (this repo uses Node 26)
- A MongoDB Atlas database and a least-privilege database user
- A Google Cloud project with an OAuth consent screen configured

## 2. Environment variables

Copy `apps/web/.env.example` to `apps/web/.env` and fill in real values. Never
commit `.env`.

```bash
cp apps/web/.env.example apps/web/.env
```

Required variables:

| Variable | Required | Notes |
| --- | --- | --- |
| `NODE_ENV` | Yes | `development` or `production` |
| `BETTER_AUTH_SECRET` | Yes | At least 32 chars. Rotate per environment. |
| `BETTER_AUTH_URL` | Yes | Origin only, e.g. `http://localhost:3001` or `https://app.example.com` |
| `GOOGLE_CLIENT_ID` | Yes | From Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | Yes | From Google Cloud Console |
| `DATABASE_URL` | Yes | MongoDB Atlas connection string |
| `ADMIN_EMAILS` | No | Comma-separated Google emails that always have admin access. Used to bootstrap the first administrator. |

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

The app validates these values at startup and throws a clear error if a
variable is missing, `BETTER_AUTH_URL` is not a bare origin, the secret is too
short, or production uses plain HTTP.

### Permissions

Access uses standard CRUD permissions: **Create**, **Read**, **Update**, and
**Delete**. Each user gets an `Is Admin` toggle and independent CRUD settings,
managed from **Dashboard → Users** by an existing administrator.

- Admins automatically receive all four permissions.
- Non-admins only receive the CRUD permissions explicitly assigned to them.
- New accounts start with no permissions and see only
  `Contact developer For permissions` until an admin grants access.
- Settings are stored in the `userPermission` collection keyed by the user id.
  Better Auth's own `user` collection is not modified.
- Every read and mutation is re-checked on the server. The sidebar and page
  guards are a convenience layer, not the security boundary.

To create the first administrator, set `ADMIN_EMAILS` to that Google account's
email (comma-separate multiple addresses) and sign in with Google. Environment
admins cannot be demoted from the Users screen, and administrators cannot remove
their own admin access.

## 3. Google Cloud Console checklist

1. Open **APIs & Services → OAuth consent screen**.
2. Configure an external or internal consent screen.
3. Add scopes: `openid`, `email`, `profile`.
4. Add test users if the app is still in testing mode.
5. Open **APIs & Services → Credentials → Create credentials → OAuth client ID**.
6. Choose **Web application**.
7. Add **Authorized JavaScript origins**:
   - Dev: `http://localhost:3001`
   - Prod: `https://your-domain.com`
8. Add **Authorized redirect URIs**:
   - Dev: `http://localhost:3001/api/auth/callback/google`
   - Prod: `https://your-domain.com/api/auth/callback/google`
9. Copy the client ID and client secret into `apps/web/.env`.

The callback URL is derived by Better Auth from `BETTER_AUTH_URL`; it is not
hardcoded in the application.

## 4. MongoDB Atlas checklist

1. Create a cluster and a database named `auctionreport`.
2. Create a dedicated database user. Grant only **`readWrite` on the
   `auctionreport` database**, not `atlasAdmin` or cluster-wide roles.
3. Add the deployment IP addresses to **Network Access**. Avoid `0.0.0.0/0`
   unless the deployment requires it and you accept the risk.
4. Use a `mongodb+srv://` connection string with TLS enabled (the default).
5. Store the connection string only in the environment, never in source.
6. Keep `retryWrites=true` and a reasonable `w=majority` write concern.

The Mongo adapter creates the auth collections lazily:
`user`, `session`, `account`, `verification`, and `rateLimit` (rate limiting is
stored in the database so limits work across serverless instances).

## 5. Architecture

| File | Responsibility |
| --- | --- |
| `packages/db/src/index.ts` | Validates `DATABASE_URL`, caches one Mongo connection pool across hot reloads/serverless invocations |
| `packages/auth/src/index.ts` | Fail-fast auth env validation, Google provider, verified-email gate, account linking rules, cookies, rate limits, OAuth token encryption |
| `apps/web/src/services.ts` | Validates auth config, creates the cached DB connection, initializes Better Auth |
| `apps/web/src/app/api/auth/[...all]/route.ts` | Next.js auth route handler |
| `apps/web/src/lib/session.ts` | Authoritative server-side session helpers |
| `apps/web/src/lib/safe-redirect.ts` | Prevents open redirects for post-login navigation |
| `apps/web/src/proxy.ts` | Optimistic cookie-presence guard for `/dashboard` (not an authorization boundary) |
| `apps/web/src/app/login/page.tsx` | Server page that redirects authenticated users and validates `?next=` |
| `apps/web/src/app/login/login-client.tsx` | Google sign-in button with generic error messages |
| `apps/web/src/app/dashboard/page.tsx` | Authoritative protected page |
| `apps/web/src/app/api/me/route.ts` | Example protected API returning `401` when unauthenticated |
| `packages/api/src/index.ts` | Existing tRPC `protectedProcedure` guard |

## 6. Security controls in place

- **Fail fast:** missing/weak auth env values abort startup before DB traffic.
- **Secrets:** only read from environment; `.env` is git-ignored; `.env.example`
  contains placeholders only.
- **Cookies:** `HttpOnly`, `SameSite=Lax`, `Secure` in production, `__Secure-`
  prefix in production, custom `auctionreport` cookie prefix, no cross-subdomain
  cookies.
- **CSRF/origin checks:** Better Auth origin and CSRF checks remain enabled.
  `trustedOrigins` is pinned to the exact `BETTER_AUTH_URL` origin, so
  `callbackURL`, `redirectTo`, and error URLs cannot point off-site.
- **Open redirects:** the app also validates `?next=` with a same-origin,
  absolute-path-only helper before redirecting.
- **Verified email only:** Google profile mapping throws for
  `email_verified !== true`, the Google provider sets
  `requireEmailVerification: true`, and a `user.create.before` hook rejects any
  unverified user row.
- **Safe account linking:** only Google is trusted, different-email linking is
  disabled, unlinking all accounts is disabled, and Better Auth requires the
  local email to already be verified before implicit linking.
- **OAuth token encryption:** provider access/refresh/ID tokens are encrypted at
  rest with `encryptOAuthTokens: true`.
- **Rate limiting:** global plus tighter limits on `/sign-in/social`,
  `/callback/google`, and `/sign-out`. Stored in MongoDB for cross-instance
  enforcement.
- **Server-side authorization:** dashboard page and tRPC procedures always
  verify the session on the server. The proxy is only a fast UX redirect.
- **No PII/stack traces in client errors:** the login UI maps known error codes
  to generic messages and never renders raw provider/DB errors.
- **Token hygiene:** `/api/me` returns only `id`, `name`, `email`, and `image`,
  with `Cache-Control: no-store`.

## 7. Verification checklist

Run type checks:

```bash
npm run check-types
```

Start the app:

```bash
npm run dev:web
```

### Auth route is reachable

```bash
curl -i http://localhost:3001/api/auth/ok
```

### Unauthenticated protected API returns 401

```bash
curl -i http://localhost:3001/api/me
# HTTP/1.1 401 Unauthorized
# {"error":"Unauthorized"}
```

### Unauthenticated dashboard redirects

```bash
curl -i http://localhost:3001/dashboard
# 307/302 redirect to /login?next=%2Fdashboard
```

### Open-redirect attempt is rejected

Sign in with `?next=` set to an external URL:

```text
http://localhost:3001/login?next=https://evil.example
```

The server must fall back to `/dashboard`, and Better Auth must reject any
off-origin `callbackURL` with an error instead of redirecting.

### Invalid/missing OAuth state

Start a sign-in, then alter or delete the OAuth state cookie before completing
the Google callback. Better Auth should reject the callback instead of creating
a session.

### Unverified Google email

Use a Google test account whose email is not verified. The callback must fail,
no `user`/`account` rows should be created, and the login page must show the
generic verified-email message.

### Account collision

Create a local user with the same email but `emailVerified: false`, then sign in
with Google. Better Auth must refuse implicit linking. If the local email is
already verified, linking is allowed only because Google is a trusted provider
and the email matches exactly.

### Session revocation

1. Sign in and open the dashboard.
2. Sign out. The dashboard must redirect to `/login`.
3. Optionally delete the session in Mongo and reload:

```js
// mongosh
use auctionreport
db.session.deleteMany({ userId: ObjectId("<user-id>") })
```

The next request must be unauthenticated immediately (session cookie cache is
not enabled).

### Production cookie flags

After a production HTTPS sign-in, inspect `Set-Cookie`. The session cookie must
include:

```text
HttpOnly; Secure; SameSite=Lax; Path=/
```

and its name should start with `__Secure-auctionreport.` in production.

### Rate limiting

Send more than 10 requests to `/api/auth/sign-in/social` within a minute:

```bash
for i in {1..15}; do curl -s -o /dev/null -w "%{http_code}\n" -X POST \
  http://localhost:3001/api/auth/sign-in/social \
  -H "Content-Type: application/json" \
  -d '{"provider":"google"}'; done
```

Expected: eventually `429 Too Many Requests`. In production, ensure the proxy
sets a trustworthy client IP header (`x-forwarded-for` by default) so limits are
per-client.

### Index verification

The Mongo adapter creates the required indexes lazily. Verify in `mongosh`:

```js
use auctionreport

db.user.getIndexes()
// email_1 must have unique: true

db.session.getIndexes()
// token_1 must have unique: true
// userId_1 should exist

db.account.getIndexes()
// userId_1 should exist
// A composite { providerId: 1, accountId: 1 } unique index is recommended

db.verification.getIndexes()
// identifier_1 should exist

db.rateLimit.getIndexes()
// key_1 must have unique: true
```

If duplicates already exist in `user.email` or `session.token`, index creation
will fail. Clean the duplicates before deploying.

## 8. Deployment notes

- Serve production over HTTPS; `BETTER_AUTH_URL` must be `https://...`.
- Set all env vars in the hosting provider, not in the repo.
- On serverless platforms, keep the cached Mongo client; the adapter creates
  indexes lazily and the connection pool is reused per process.
- If you use multiple app origins (apex + `www`), add each exact origin to
  `trustedOrigins` in `packages/auth/src/index.ts` and to Google's authorized
  origins. Do not use wildcards for auth callbacks.
- Rotate `BETTER_AUTH_SECRET`, the Google client secret, and the Atlas DB
  password if exposure is suspected. Rotating the auth secret invalidates
  existing sessions.
