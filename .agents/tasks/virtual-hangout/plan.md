# Implementation Plan — Virtual Hangout (PRD v2.0)

Authoritative spec: `/Users/tanishakumari/game/docs/PRD.md` (read in full by the planner).
Repo state at planning: empty initialized git repo on `main` containing only `docs/PRD.md` and `.agents/`. Everything is greenfield.

Execution mode: work directly in `/Users/tanishakumari/game` on branch `main`. No Docker, no Redis, no paid APIs for local run. Backend on PORT 4000, Vite dev on 5173. Server-side Zod validation + authorization on every protected operation. No fake success states, no TODO placeholders in core features, secrets via env vars, lightweight for Apple Silicon 8 GB RAM.

The work is decomposed into 8 features (FEAT-001..FEAT-008) executed strictly sequentially, followed by a convergence loop, end-to-end verification, and the PRD section-39 completion report. FEAT artifacts live in `.agents/tasks/virtual-hangout/features/`.

## Machine-checkable milestones

All commands run from `/Users/tanishakumari/game` (repo root). `npm install` is a prerequisite of M1.

| # | Milestone | Verification command / observable outcome |
|---|---|---|
| M1 | Monorepo scaffold, Prisma schema + migrations, auth (register/login/refresh/logout/password reset), user profile + settings, frontend shell, landing page, auth pages | `npm run build` exits 0; `npm run test` — auth supertest suite (register, duplicate, bad password, refresh, logout, protected route) passes; `npx prisma migrate deploy` (against a scratch SQLite URL) succeeds; dev servers on :4000 and :5173 serve; a user can register, log in, and see the dashboard skeleton |
| M2 | Rooms core: REST rooms API, membership, invitations, Socket.IO room events + presence, room UI, room discovery page | `npm run test` — rooms tests (create, join public/private, capacity, unauthorized access, host permissions, invitations) pass; joining via room URL and access code works in browser |
| M3 | Watch party + music + chat + queue: playback sync, shared queue, persistent chat, player/chat/queue UI, synchronized link embedding | `npm run test` — playback sync, queue update, chat persistence, rate-limit, and unauthorized-attempt tests pass; two browser sessions see synchronized play/pause/seek of a YouTube video |
| M4 | WebRTC voice/video/screenshare: signaling, mesh peer connections, media tiles, screen-share view | `npm run test` — signaling flow + track-cleanup unit tests pass; `vite build` succeeds; in-browser permission-denied and stop-share states render (live media verified manually on localhost) |
| M5 | Multiplayer games (Tic-Tac-Toe, Connect Four, RPS, Word Guessing, Trivia, Drawing & Guessing) + polls/activities | `npm run test` — game tests (valid move, invalid move, turn sync, winner detection) for each game pass; playing a full Tic-Tac-Toe round between two browser sessions reaches a winner |
| M6 | Social: friends, direct messages, notifications, user search, dashboard with real data | `npm run test` — friend request/accept/reject, block, DM, notification tests pass; dashboard shows only real DB data |
| M7 | Moderation, admin panel, reports, audit log, complete settings (account/privacy/appearance/notifications) | `npm run test` — moderation/authorization tests (non-admin denied admin ops, report flow, suspend) pass; admin panel pages render only for ADMIN role |
| M8 | Full test suite green, production build succeeds, docs complete (README, architecture, API, socket events, env guide, testing, deployment, security), `.env.example` | `npm run build` exits 0; `npm run test` full suite passes; every doc file in PRD §38 exists; e2e gate file written |

## Progress checklist (coder updates after each milestone)

- [x] M1 — scaffold + Prisma + auth + shell (FEAT-001) complete
- [x] M2 — rooms core (FEAT-002) complete
- [x] M3 — playback/chat/queue/music (FEAT-003) complete
- [x] M4 — WebRTC voice/video/screenshare (FEAT-004) complete
- [x] M5 — games + activities (FEAT-005) complete
- [x] M6 — social + notifications + dashboard (FEAT-006) complete
- [x] M7 — moderation + admin + settings (FEAT-007) complete
- [x] M8 — tests + docs (FEAT-008) complete
- [ ] Convergence: integration verified, verdict APPROVED
- [ ] E2E verification run, section-39 completion report written

After completing a milestone, the implementing coder sets the matching checkbox to `[x]`, appends one line under "Milestone log" (date, milestone, FEAT id, commit hash), and updates the FEAT's `status` in its JSON file to `completed`.

## Milestone log

2026-12-11 M1 FEAT-001 6ba15dd9fdfb12ef21bd17f9eeca516f519fe171
2026-12-11 M2 FEAT-002 322b8ff

---

## Milestone detail

Every feature's concrete steps, acceptance criteria, and verification live in `features/FEAT-00N.json`. Summary of each:

### FEAT-001 (M1) — Foundation
npm workspaces monorepo `apps/web` + `apps/server`; Prisma schema covering ALL PRD §27 entities with a single migration; Argon2id hashing; JWT access + rotating refresh tokens in httpOnly cookies; auth REST endpoints (§28 auth block) with Zod validation and rate limiting; error-handling middleware; Vite/React/Tailwind app shell with router, dark theme tokens (§5 palette), toast/loading/empty-state primitives; landing page (§6); register/login/forgot/reset pages; dashboard skeleton. Everything else builds on this.

### FEAT-002 (M2) — Rooms core
Room CRUD + join/leave/members/invitations REST; room lifecycle (create, join, presence, host assignment/transfer, removal, lock, close, reconnection, empty-room cleanup, deterministic host reassignment on host disconnect); Socket.IO server with authenticated sockets, room namespace events (§29 room block) with membership + permission checks; invitation URLs/codes with expiry and max-uses; room UI (top nav, main stage, participants, side panel, toolbar — §10.3) and room creation/discovery pages (§21).

### FEAT-003 (M3) — Playback, chat, music
Server-authoritative PlaybackState (play/pause/seek/source-changed/queue events, drift-corrected sync, join-time state fetch); shared queue with add/remove/reorder/vote, DB-persisted; persistent room chat with history pagination, reactions, replies, mentions, moderation deletion, spam protection; YouTube IFrame player + HTML5 direct-URL player + music-room mode (§11, §12, §13, §17 embed rules). No claims of support for DRM/subscription services — unsupported sources show truthful unavailable states.

### FEAT-004 (M4) — WebRTC media
Socket.IO signaling (webrtc:offer/answer/ice-candidate, peer-left, media:* events); client mesh peer manager with STUN/TURN from env (empty TURN = clearly-labeled degraded state, local candidates work on LAN/localhost); voice join/leave/mute/speaking indicators; camera tiles with grid/speaker/minimized layouts; getDisplayMedia screenshare with presenter state; track/peer cleanup on leave and disconnect (§14, §15, §16).

### FEAT-005 (M5) — Games and activities
Server-authoritative game engine module (GameSession/GamePlayer persisted, game:join/start/move/state/finished/restart events, validated turns, disconnect handling) with 6 games as independent modules: Tic-Tac-Toe, Connect Four, Rock Paper Scissors, Word Guessing, Trivia Quiz, Drawing & Guessing; game lobby UI and in-room game views; polls, voting, random participant selection, karaoke song queue (§18, §19).

### FEAT-006 (M6) — Social
Friend requests (send/accept/reject/cancel/remove, online status, invite-to-room), 1:1 DMs with history/unread/read state and blocks, user search by username/display name, public profiles with privacy rules, notification system (friend events, room invites, DMs, mentions, moderator actions) with read/unread and preferences; dashboard fully wired to real data (§9, §20, §22).

### FEAT-007 (M7) — Moderation, admin, settings
Room moderation (mute/remove/ban, lock, disable chat/activities, message removal, moderator assignment); user safety (block, report user/room/message); global admin (reports review, suspend/ban/restore, user + room management, moderation audit log); protected admin panel pages (§26); full settings area (account, privacy, audio/video, appearance incl. light/system theme, notifications), all persisted (§24, §25).

### FEAT-008 (M8) — Tests and docs
Complete vitest/supertest coverage per PRD §35; Playwright config + smoke e2e covering Journeys A–G where browser-permittable (run command documented; not required in CI); production build clean; all §38 docs written (README, architecture, database schema, API, socket events, env setup, install, testing, deployment, security, external-services guide); `.env.example` complete per §36.

### Post-features
1. Convergence loop (fixer + reviewer, max 2 iterations): iteration 1 fixer runs cross-FEAT integration verification (full build + full test suite + dev-server journey smoke), fixing seams; reviewer writes verdict to `.agents/tasks/virtual-hangout/verdict.json`. Loop stops on `verdict: APPROVED`.
2. Final verify step: end-to-end verification (both dev servers, run Journeys A–H by hand or via Playwright where possible) and write the PRD §39 completion report (checkbox-by-checkbox with build/test results, run commands, URLs, required env vars, credential-dependent integrations, genuine limitations) to `.agents/tasks/virtual-hangout/completion-report.md`, gated by `.agents/tasks/virtual-hangout/e2e-gate.json`.

## Digest

Greenfield repo — no existing source files were read. Files the plan will create (all new, in dependency order):

- `package.json`, `.env.example`, `.gitignore`, `README.md` (root)
- `apps/server/prisma/schema.prisma` + `apps/server/prisma/migrations/*` — all §27 entities, tested by `npx prisma migrate deploy` and every supertest suite
- `apps/server/src/{config,routes,controllers,services,middleware,database,socket,signaling,validators,utils}/index.ts` — tested by `npm run test --workspace apps/server` (vitest + supertest)
- `apps/web/src/{app,pages,components/*,hooks,services,stores,context,types,utils}` — tested by `npm run test --workspace apps/web` (vitest + RTL) and `npm run build`
- Docs under `docs/` per §38 — verified by existence review in M8

Build/test commands (created in FEAT-001, used throughout): `npm run build` (tsc server + vite build web), `npm run test` (vitest both workspaces), `npm run dev` (concurrently server :4000 + web :5173), `npm run db:migrate` (prisma migrate deploy). Nothing passes today (no tests exist yet); M1 establishes the baseline.
2026-12-12 M3-M8 FEAT-003..008 pending-commit
