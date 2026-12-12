# Local installation

Prereqs: Node.js 20+, npm 10+.

```bash
npm install                 # installs both workspaces
git clone <repo> && cd game # if not already in the repo
cp .env.example .env        # fill secrets
npm run db:migrate          # prisma migrate deploy (creates dev.db)
npm run db:seed             # optional admin user
npm run dev                 # backend :4000 + Vite :5173
```

Open http://localhost:5173. The backend also serves the built SPA in production (`apps/web/dist` is picked up automatically when present).

Windows note: SQLite path in `DATABASE_URL` uses forward slashes (`file:./dev.db`).
