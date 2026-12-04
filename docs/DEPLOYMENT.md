# Free deployment on Render

One Render free Web Service runs both the Next.js app and the monitoring worker (`scripts/start-combined.mjs`).
PostgreSQL and Redis come from free external services.

## 1. Database (Neon)
1. Create a project at neon.tech.
2. Copy the connection string (it ends with `?sslmode=require`). This is `DATABASE_URL`.

## 2. Redis (Upstash or Render Key Value)
1. Create a free Redis database at upstash.com, or a free Key Value instance on Render.
2. Copy the connection URL. This is `REDIS_URL`. Upstash URLs start with `rediss://`, which works as-is.

## 3. Web service (Render)
1. Render dashboard: New + > Blueprint, choose this repository.
2. Fill the variables marked as secrets:
   - `DATABASE_URL`, `REDIS_URL`
   - `ENCRYPTION_KEY` (generate with `openssl rand -base64 32`, keep it safe)
   - `APP_URL` (use a placeholder first, then update it to the real URL after the first deploy)
3. Apply. The build runs `npm ci`, generates the Prisma client, applies migrations, and builds the app.

## 4. Keep it awake (optional)
Free web services sleep after about 15 minutes without traffic, which pauses monitoring too.
Create a free UptimeRobot HTTP monitor on the Render URL with a 5-minute interval.

## Notes
- Free instances have limited memory. Keep `WORKER_CONCURRENCY` at 2 or lower.
- Local-only URLs (`localhost`, private IPs) are blocked by design (SSRF protection). Test with public APIs.
