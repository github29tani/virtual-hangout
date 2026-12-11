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

See `docs/PRD.md` for the full product specification.
