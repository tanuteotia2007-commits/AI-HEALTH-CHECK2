# Architecture (Phase 1)

## Layout
- `apps/web`: Next.js App Router (UI + Route Handlers). Never runs monitoring work in a request.
- `apps/worker`: separate Node process for background monitoring. Phase 1 is a lifecycle skeleton only.
- `packages/shared`: Zod schemas, cookie/TTL constants and API error types used by web and worker.
- `prisma/`: schema and SQL migrations. Migrations run through `prisma migrate deploy` as a controlled deploy step, never from app startup.

## Authentication decisions
- Passwords are hashed with bcrypt (cost 12) via `bcryptjs`, a pure-JavaScript build that avoids native compilation problems on some hosts.
- Sessions are database-backed. The browser receives a random 32-byte token in an httpOnly, SameSite=Lax cookie. Only the SHA-256 hash of the token is stored, so a database leak does not expose live sessions.
- Sessions expire after 7 days and are deleted on logout.
- `middleware.ts` performs a cheap cookie-presence check for `/dashboard`. The real validation happens in server components via `getCurrentUser()`, because middleware runs on the Edge runtime and cannot query Prisma.
- Login returns the same error for unknown email and wrong password, to avoid account enumeration.

## Error contract
All API errors use `{ "error": { "code", "message", "fieldErrors"? } }` with proper HTTP status codes.

## Not yet implemented (later phases)
Endpoints, monitoring jobs, analytics, alerts, incidents, dependencies, reports, SSRF protection, rate limiting.

## Endpoint management (Phase 2)
- Every endpoint query filters by `userId`. Requests for another user's endpoint return 404, which avoids revealing that the record exists.
- Header values are encrypted with AES-256-GCM using `ENCRYPTION_KEY`. Only header names are stored in plain text and returned by the API.
- The key must be stored outside Git (Render environment variables in deployment). Rotating it requires re-encrypting stored headers, which is not automated yet.

## Monitoring engine (Phase 3)
- The worker keeps one BullMQ job scheduler per active endpoint, keyed by endpoint id. Reconciliation runs at startup and every RECONCILE_INTERVAL_SECONDS, so schedules recover after restarts, follow interval changes, and are removed when endpoints are paused, disabled or deleted.
- Each check goes through `runHttpCheck` in `packages/core`. Every hop validates the target: http/https only, no credentials, no localhost or private, link-local, CGNAT or metadata addresses. The connection is pinned to the validated IP, which defeats DNS rebinding. Redirects are re-validated on every hop.
- Retries happen within one job and only for transient outcomes. Only the final outcome is recorded, with an `attempts` count, so retries do not inflate uptime.
- Outcomes: SUCCESS, HTTP_ERROR, CONNECTION_ERROR, TIMEOUT, BLOCKED. Monitoring infrastructure errors (for example, a decryption failure) throw as job failures and are never written as endpoint downtime.
- Each evaluation runs in one transaction behind a per-endpoint Postgres advisory lock, so status, incidents and alerts stay consistent when several workers run.

## Analytics, alerts and incidents (Phases 4 and 5)
- Metrics are computed from stored `HealthCheck` rows. Empty data produces nulls, never invented values.
- Health score needs at least 10 checks. Otherwise it is withheld.
- Anomaly detection uses the last 100 successful checks as a baseline, requires at least 30 samples, and flags z-scores of 3 or more.
- An incident covers one continuous outage: it opens on DEGRADED or DOWN, escalates, and closes on HEALTHY. Open alerts of the same type are never duplicated.
- Retention: `RETENTION_DAYS` (default 30). The worker prunes old checks hourly in batches of 5000.
