# Deployment

## Build

```bash
npm run build   # tsc server + vite build → apps/web/dist
```

## Run (single process)

```bash
cd apps/server && npm start   # or node dist/index.js
```

The Express server serves `apps/web/dist` statically and falls back to `index.html` for SPA routes, so one port (`PORT`, default 4000) is enough. Socket.IO attaches to the same HTTP server.

## Production checklist

- Set `NODE_ENV=production`, real `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET`, `CLIENT_URL` to the public origin.
- Put the app behind HTTPS (required for getUserMedia/getDisplayMedia).
- Set `DATABASE_URL` to a durable SQLite path on a mounted volume, or migrate to Postgres by swapping the Prisma provider and datasource.
- Configure `TURN_URL`/`TURN_USERNAME`/`TURN_CREDENTIAL` for reliable WebRTC across NATs.
- Run `npm run db:migrate` on deploy; `npm run db:seed` once for the admin.
- For horizontal scaling, Socket.IO needs a Redis adapter (not included) — run a single instance or add `@socket.io/redis-adapter`.
