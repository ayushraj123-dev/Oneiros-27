# Oneiros 2027 Monorepo

Official Oneiros 2027 platform (Desert Festival theme) structured as an **npm workspaces + Turborepo** monorepo with separate frontend and backend apps.

## Workspace Layout

```text
oneiros-27/
├── apps/
│   ├── web/              # Next.js (App Router, Tailwind v4) — Vercel
│   └── api/              # NestJS + Fastify adapter + Redis + Postgres — DO VPS Docker
├── packages/
│   ├── shared/           # Zod schemas, TS types, enums, fee calculators, constants
│   ├── db/               # Drizzle ORM schema & Postgres pool helper
│   └── config/           # Shared tsconfig base files
├── docs/                 # Feature overview PDF
└── docker-compose.yml    # Local Postgres 16 + Redis 7 + Mailpit (SMTP)
```

## Quick Start (Local)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Start Postgres, Redis & Mailpit:**
   ```bash
   docker compose up -d
   ```
   - Mailpit Web UI (local OTP email capture): `http://localhost:8025`
3. **Configure env files:**
   ```bash
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env.local
   ```
4. **Push database schema (once Postgres is running):**
   ```bash
   npm run db:push
   ```
5. **Run web, API, and worker in dev mode:**
   ```bash
   npm run dev
   npm run dev:worker   # in a second terminal for BullMQ processors
   ```
   - Web: `http://localhost:3000`
   - API: `http://localhost:4000/v1`
   - Health checks: `GET /v1/health/live` and `GET /v1/health/ready`

## Useful Commands

- `npm run build` — build all packages and apps via Turborepo
- `npm run build:web` — build `apps/web` and its workspace dependencies
- `npm run build:api` — build `apps/api` and its workspace dependencies
- `npm run lint` — lint every workspace
- `npm run typecheck` — typecheck every workspace
- `npm run dev:worker` — run the background BullMQ worker in watch mode
- `npm run db:generate` / `npm run db:migrate` / `npm run db:seed` / `npm run db:studio` — Drizzle tools
- `npm run db:preflight:payments --workspace=@oneiros/db` — read-only preflight for duplicate `registrations.payment_id` values before applying migration `0002`

For the full registration lifecycle, `PaymentsModule` contract, Supabase TLS/RLS setup, and migration workflow, see [docs/registration-lifecycle.md](docs/registration-lifecycle.md).

## Deployment Notes

### Frontend (`apps/web`) on Vercel
- Import the repo into Vercel and set **Root Directory** to `apps/web`.
- Set **Ignored Build Step** to `npx turbo-ignore` to skip frontend builds on backend-only changes.
- Configure `NEXT_PUBLIC_API_URL=https://api.yourdomain.com/v1`.

### Backend (`apps/api`) on DigitalOcean (2× VPS + LB + Self-Hosted Redis + Managed Postgres)
- Build with `apps/api/Dockerfile` (uses `turbo prune @oneiros/api --docker` so `apps/web` is excluded):
  ```bash
  docker build -f apps/api/Dockerfile -t oneiros-api .
  ```
- **Self-hosted Redis across 2 droplets:** Run a **single shared Redis instance** (on Droplet 1 or a small dedicated droplet)—do **not** run isolated per-droplet Redis instances or sessions, rate limits, and cache invalidation will drift between VPS 1 and VPS 2.
  - Bind Redis to `127.0.0.1 <PRIVATE_VPC_IP>`, enable `requirepass`, and restrict port `6379` via DO Cloud Firewall to only your VPC droplets (never expose `6379` publicly).
  - Point both droplets' `REDIS_URL` to `redis://:<password>@<PRIVATE_VPC_IP>:6379`.
  - Keep `appendonly yes` and `maxmemory-policy noeviction` if running BullMQ queues on the same Redis instance.
- Point the DigitalOcean Load Balancer health check to `GET /v1/health/ready` (or `/v1/health/live` for liveness).
- Use the **PgBouncer pooled URL** for `DATABASE_URL` and the direct Postgres URL for `DATABASE_DIRECT_URL` (migrations only).
- Store public assets (banners, rulebooks) in the **Cloudflare R2 public bucket** (`R2_PUBLIC_BUCKET`, served via `R2_PUBLIC_URL`), and sensitive files (ID docs, payment screenshots) in the **Cloudflare R2 private bucket** (`R2_PRIVATE_BUCKET`) using presigned URLs (never local VPS disk).
- Run the **background worker** from the same built image by overriding the container command:
  ```bash
  docker run --env-file apps/api/.env oneiros-api node apps/api/dist/worker.js
  ```
- Send production OTP/transactional emails via **AWS SES** (`AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `SES_FROM_EMAIL`), and use **Mailpit** (`SMTP_HOST=localhost`, `SMTP_PORT=1025`) in local dev.
- Update `apps/api` rolling one VPS at a time for zero-downtime deploys.
