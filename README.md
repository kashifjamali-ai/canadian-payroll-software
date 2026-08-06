# WageHub

**WageHub** is a Canadian payroll, HR and workforce management platform by **FigureTax**.

Website (future): https://wagehub.ca  
Current status: **local development only** on Windows (localhost). No cloud deployment. Sprint 1 accepted; Sprint 2 baseline (`794ca4a`) plus correction sequence on branch `sprint-2` — see `docs/sprint2-acceptance.md`.

## Stack

- Next.js (TypeScript) web app — `http://localhost:3000`
- PostgreSQL 16 via Docker Compose — `localhost:5432`
- Prisma ORM
- `next-intl` + shared `@wagehub/i18n` package
- Local auth (sessions, MFA, CSRF, rate limits) — no Auth0/Clerk/cloud email

## Languages

| Layer | MVP |
|---|---|
| User interface | English (`en-CA`), Punjabi Gurmukhi (`pa-Guru-CA`), Simplified Chinese (`zh-Hans-CA`) |
| Official payroll documents | English (`en-CA`) only |
| Calculations / tax rules | Language-independent |

Company names, employee names and user-entered data are never auto-translated.

## Prerequisites

- Node.js 20+
- npm
- Docker Desktop (running)
- Git

## Quick start

```powershell
cd "C:\Users\Acer\OneDrive\Documents\Software Development\Canadian Payroll\canadian-payroll-software"

# Start PostgreSQL
docker compose up -d

# Install dependencies
npm install

# Configure local env for the web app (gitignored)
Copy-Item .env.example apps\web\.env.local
Copy-Item .env.example apps\web\.env

# Validate UI translation keys
npm run i18n:check

# Prisma client + migrations (Prisma reads apps/web/.env)
npm run prisma:generate
cd apps\web
npx prisma migrate deploy
cd ..\..

# Seed fictional demo accounts
node scripts/seed-demo-user.mjs

# Start WageHub
npm run dev
```

Open http://localhost:3000

## Useful commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js on port 3000 |
| `npm run build` | Production build validation |
| `npm run db:up` | Start Postgres container |
| `npm run db:down` | Stop Postgres (keeps data) |
| `npm run db:ps` | Container status |
| `npm run db:reset` | Stop Postgres and delete local volume |
| `npm run i18n:check` | Fail if translation keys mismatch |
| `npm run prisma:migrate` | Apply Prisma migrations |
| `npm run test:sprint2` | Sprint 2 automated acceptance checks |
| Docs | `docs/sprint2-test-matrix.md`, `docs/sprint2-acceptance.md` |

## Authentication & tenancy (Sprint 2)

- Register (Employer / Accountant) with confirm password and 12+ character policy
- Login / logout / email verification / password reset
- Dev Email Viewer at `/en-CA/dev/emails` (development only)
- Profile, Security (change password, MFA, sessions, login activity)
- Employer and accountant organization modes + company onboarding wizard
- Clients, invitations, company switching, RBAC, audit + activity timeline
- CSRF tokens and in-memory rate limits on sensitive auth routes

Fictional demo accounts (local only):

| Role | Email | Password |
|---|---|---|
| Employer admin | `avery.employer@example.test` | `WageHubDemo1!A` |
| Accountant admin | `jordan.accountant@example.test` | `WageHubDemo1!A` |

```powershell
node scripts/seed-demo-user.mjs
npm run test:sprint2
```

## Health check

- Page: http://localhost:3000/en-CA/health (internal/developer; not in customer nav)
- API: http://localhost:3000/api/health  

Secrets (passwords, full connection strings with credentials) are not shown.

## Project layout

```text
apps/web              Next.js WageHub UI
packages/i18n         Shared locales and UI message catalogs
docker-compose.yml    Local PostgreSQL
docs/local-database.md
```

## Branding

- Company: FigureTax  
- Product: WageHub  
- Do not configure production domains in Sprint 1.
