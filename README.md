# Virtual Hangout

Social watch party & real-time entertainment platform. Watch videos, listen to music, chat, call, share screens and play games together in synchronized virtual rooms.

## Stack

- **Frontend** (`apps/web`): React + Vite + TypeScript, Tailwind CSS, React Router, Zustand, TanStack Query, Socket.IO client.
- **Backend** (`apps/server`): Node + Express + TypeScript, Socket.IO, Zod validation, Prisma + SQLite, JWT auth (Argon2id hashes, rotating refresh sessions).

## Local setup

```bash
npm install
cp .env.example .env        # then fill in real secrets
npm run db:migrate           # apply Prisma migrations
npm run db:seed              # optional: create the ADMIN user from env
npm run dev                  # server on :4000, web on :5173
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Run backend (PORT 4000) and Vite dev server (5173) together |
| `npm run build` | Type-check + build both workspaces |
| `npm run test` | Run all Vitest suites (server: Supertest, web: RTL) |
| `npm run db:migrate` | `prisma migrate deploy` |
| `npm run lint` | Lint workspaces |
| `npm run test:e2e` | Optional Playwright smoke (needs `npx playwright install` + dev servers) |

## Documentation

- `docs/PRD.md` — full product specification
- `docs/architecture.md` — system architecture
- `docs/database-schema.md` — Prisma schema walkthrough
- `docs/api.md` — REST API reference
- `docs/socket-events.md` — Socket.IO event catalog
- `docs/environment.md` — environment variables
- `docs/installation.md` — detailed local install
- `docs/testing.md` — test suite guide
- `docs/deployment.md` — production deployment
- `docs/security.md` — security notes
- `docs/external-services.md` — integrations & credentials

## Troubleshooting

- **Port in use**: change `PORT` (server) or Vite's port in `apps/web/vite.config.ts`.
- **DB issues**: `rm apps/server/prisma/dev.db*` then `npm run db:migrate`.
- **Password reset without email**: set `NODE_ENV=development`; the reset token is returned in the API response (`devMode`).
- **WebRTC fails behind NAT**: configure `TURN_URL`/`TURN_USERNAME`/`TURN_CREDENTIAL` (see `docs/external-services.md`).
