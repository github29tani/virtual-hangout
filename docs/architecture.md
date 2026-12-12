# Architecture

Virtual Hangout is a real-time social platform: synchronized watch parties, music rooms, group voice/video/screen-share, persistent chat, multiplayer games, friends/DMs, notifications, moderation and an admin panel.

## Topology

```
Browser (React SPA)  ──HTTP/REST──▶  Express API (/api/v1)
        │                              │
        └──────Socket.IO───────────────▶ Socket.IO server
                                              │
                                        Prisma ORM
                                              │
                                        SQLite (file)
```

- **Frontend** (`apps/web`): React 18 + Vite + TypeScript, Tailwind CSS (CSS-variable theme, dark/light), React Router, Zustand stores (`authStore`, `roomStore`), TanStack Query, Socket.IO client.
- **Backend** (`apps/server`): Express + TypeScript. Layered: `routes → controllers → services → prisma`. Socket.IO modules mirror the same layering (`socket/*` handlers call services).
- **Database**: SQLite via Prisma. Migrations in `apps/server/prisma/migrations`.

## Request flow (REST)

1. `routes/*.ts` mount validators (`middleware/validate.ts`, Zod) and controllers.
2. Controllers call services; services enforce permissions via `roomService` (`isMember`, `can`, `getMembership`).
3. Responses use the `{ success, data }` envelope (`utils/apiResponse.ts`); errors flow to `errorHandler`.
4. Socket.IO instance is attached to `app` (`app.set('io', io)` in `index.ts`) so REST handlers can emit room events via `(req as any).io`.

## Real-time architecture

- Auth: Socket.IO middleware verifies the `vh_access` cookie / auth token and loads the user; `socket.data.userId` is the only trusted identity.
- Rooms: clients join a Socket.IO room named by `roomId` (`room:join`); server emits `room:state` snapshots (members, host, settings).
- Playback: `PlaybackState` row is server-authoritative. `playbackService.getState` projects `currentTime + elapsed * rate` while playing so late joiners sync correctly.
- Chat: persisted `Message` rows; live fan-out via `chat:*` socket events; rate-limited per user.
- WebRTC: pure signaling relay (`webrtc:offer/answer/ice-candidate`) scoped to the Socket.IO room with membership checks; mesh peer connections live in `MediaControls.tsx`. ICE config (incl. TURN) is served by `GET /api/v1/webrtc/config`.
- Games: `gameEngine` persists `GameSession`/`GamePlayer` rows; state is a JSON document mutated by validated moves; trivia/word answers are masked before broadcast.
- Social: REST for friends/DMs/notifications; live pushes via `notification:new`, `dm:message`, `friend:request`, `friend:accepted`, `user:presence`.
- Activities: random-participant picker and karaoke queue are in-memory per room (`socket/activities.ts`).

## Key design decisions

- **RoomSettings row is authoritative** for room feature toggles; legacy rooms fall back to description-meta decoding, then permissive defaults (`getEffectiveSettings`).
- **One vote per user per poll / queue item** (poll votes persisted; queue votes tracked in-memory per process).
- **Moderation is logged** to `ModerationLog` for room actions and admin actions alike.
- **Secrets never reach clients**: TURN credentials and password hashes stay server-side; JWTs are HttpOnly cookies.
