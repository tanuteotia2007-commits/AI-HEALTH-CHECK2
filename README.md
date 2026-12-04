# API Behavior Observatory

A full-stack platform for registering, monitoring, and analyzing APIs. This repository currently contains **Phase 1**: project setup, database configuration, and authentication.

## Live demo

Live demo: _add your Render URL here after deploying_

## Status

| Phase | Scope | Status |
|---|---|---|
| 1 | Monorepo, Prisma schema, auth, protected routes, design system | Done |
| 2 | Endpoint management, encrypted headers, ownership checks | Done |
| 3 | Redis, BullMQ scheduling, real HTTP checks, retries, SSRF protection, retention | Done (needs live Redis and PostgreSQL test) |
| 4 | Dashboard metrics, endpoint analytics (p95/p99, uptime, error rate, status codes, charts), health score | Done |
| 5 | Alerts, incidents with timeline, latency anomaly detection (z-score) | Done |
| 6 | Dependency graph (React Flow), CSV and PDF reports | Done |
| 7 | Unit tests for core logic, CI test step | Partly done (see limitations) |
| 8 | Render blueprint, deployment docs, GitHub Actions | Blueprint and docs done; deployment itself is a manual step |

### Known limitations
- Analytics and Settings pages are not built yet (sidebar entries are disabled).
- Notification settings (per-user minimum severity, email delivery) are not implemented. Alerts appear in-app only.
- Rate limiting on login and manual tests is not implemented.
- Integration tests against a live PostgreSQL and Redis are not included. The unit tests cover SSRF rules, stats, health score, status rules, anomaly detection and encryption.
- Reports are generated on download (GET /api/reports). No stored report records.

## Stack

- Web: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Zod
- Database: PostgreSQL with Prisma ORM
- Auth: bcrypt password hashing, database-backed sessions
- Worker: Node.js process (BullMQ integration in Phase 3)

## Repository structure

```
apps/web        Next.js frontend and API route handlers
apps/worker     Background monitoring worker (skeleton in Phase 1)
packages/shared Shared schemas, constants, and types
prisma          Schema and migrations
docs            Architecture notes
.github/workflows CI pipeline
```

## Local setup

Requirements: Node.js 20.9+, npm 10+, PostgreSQL 14+.

1. Install dependencies from the repository root:
   ```bash
   npm install
   ```
2. Create your environment files. Prisma reads `.env` from the root, and Next.js reads `apps/web/.env.local`:
   ```bash
   cp .env.example .env
   cp .env.example apps/web/.env.local
   ```
   Set `DATABASE_URL` to your local PostgreSQL instance and `ENCRYPTION_KEY` to the output of `openssl rand -base64 32`.
3. Generate the Prisma client and apply migrations:
   ```bash
   npm run db:generate
   npm run db:migrate:deploy
   ```
   During development you can use `npm run db:migrate:dev` to create new migrations.
4. Start the web app:
   ```bash
   npm run dev:web
   ```
   Open http://localhost:3000.
5. Optional, in another terminal, start the worker skeleton:
   ```bash
   npm run dev:worker
   ```

## Scripts

| Command | Purpose |
|---|---|
| `npm run build` | Production build of the web app |
| `npm run lint` | ESLint (Next.js rules) |
| `npm run typecheck` | TypeScript check for all workspaces |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:migrate:deploy` | Apply committed migrations (use in deploy) |
| `npm run db:studio` | Open Prisma Studio |

## Deployment

See `docs/DEPLOYMENT.md` for the Render Blueprint (`render.yaml`) steps.

## Deployment notes

- Run `npm run db:migrate:deploy` as a separate, controlled step before starting the web service. The web app and worker never run migrations on startup.
- Never commit `.env` files. Only `.env.example` belongs in Git.

## Security notes (Phase 1)

- Passwords are hashed with bcrypt (cost 12). Plain-text passwords are never stored or logged.
- Session tokens are random, stored only as SHA-256 hashes, and sent as httpOnly cookies.
- Auth errors do not reveal whether an email is registered.
