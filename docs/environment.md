# Environment setup

Copy `.env.example` to `.env` (repo root or `apps/server/.env`) and fill in:

| Variable | Required | Description |
|---|---|---|
| `PORT` | no (4000) | API + socket server port |
| `CLIENT_URL` | no (`http://localhost:5173`) | Comma-separated allowed CORS origins |
| `DATABASE_URL` | dev default `file:./dev.db` | Prisma datasource (SQLite) |
| `JWT_ACCESS_SECRET` | **yes** (dev/prod) | Access-token signing secret |
| `JWT_REFRESH_SECRET` | **yes** (dev/prod) | Refresh-token signing secret |
| `ADMIN_USERNAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_DISPLAY_NAME` | for seed | Admin user created by `npm run db:seed` |
| `EMAIL_HOST` `EMAIL_PORT` `EMAIL_USER` `EMAIL_PASSWORD` `EMAIL_FROM` | no | SMTP for password-reset emails; without it, dev mode returns the reset token in the API response |
| `UPLOAD_MAX_SIZE` `UPLOAD_STORAGE_PATH` | no | Upload limits / storage dir (avatars) |
| `TURN_URL` `TURN_USERNAME` `TURN_CREDENTIAL` | for NAT traversal | TURN server for WebRTC (see external-services.md) |

Access tokens live 15 min; refresh tokens 30 days, rotated on `/auth/refresh`.

## Frontend (`apps/web/.env`)

| Variable | Description |
|---|---|
| `VITE_SOCKET_URL` | Socket.IO server URL. Dev default in repo: `http://localhost:4000` (bypasses the Vite WS proxy, which drops upgrades). Leave unset in production — sockets use the same origin as the SPA. |
