# Testing

```bash
npm run test        # all workspaces (vitest)
npm run build       # typecheck + production build
```

- **Server** (`apps/server/src/tests`): Supertest suites against a real Express app. `setup.ts` creates a fresh `prisma/test.db` per file via `prisma migrate deploy`, sets test JWT secrets and `NODE_ENV=test`.
  - `auth.test.ts`, `users.test.ts`, `rooms.test.ts` — auth, profiles, room lifecycle/invites.
  - `room-features.test.ts` — chat enable/disable, playback permissions, queue vote toggling, polls, moderation (mute/remove + ModerationLog).
  - `social.test.ts` — friend request/accept, blocks, DMs + unread/read, notifications, reports.
  - `games.test.ts` — gameEngine unit tests (TTT win, RPS round limit, trivia host-only advance + answer masking, leave).
- **Web** (`apps/web/src/tests`): Vitest + Testing Library + jsdom; `fetch` is mocked. Covers Landing, Register validation, Notifications page.

Socket.IO handlers are covered indirectly through the services they call; there is no socket integration harness yet.
