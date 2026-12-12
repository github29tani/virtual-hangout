# API reference

Base URL: `/api/v1`. All responses use `{ success: true, data }` or `{ success: false, error: { code, message } }`. Auth is via HttpOnly `vh_access` / `vh_refresh` cookies (JWT). Admin-only routes return 403 for non-admins.

## Auth (`/auth`)

| Method | Path | Description |
|---|---|---|
| POST | `/auth/register` | Register (fullName, username, email, password, confirmPassword, acceptTerms) |
| POST | `/auth/login` | Login (identifier = email or username, password) |
| POST | `/auth/logout` | Clear session |
| POST | `/auth/refresh` | Rotate refresh token |
| POST | `/auth/forgot-password` | Request reset (devMode returns token) |
| POST | `/auth/reset-password` | Reset with token |
| GET | `/auth/me` | Current user |

## Users (`/users`)

| Method | Path | Description |
|---|---|---|
| GET | `/users/search?q=` | Search users (auth) |
| GET | `/users/:username` | Public profile |
| PATCH | `/users/me` | Update displayName/avatar/bio/status/visibility |
| DELETE | `/users/me` | Delete account |
| GET/PATCH | `/users/me/settings` | Theme, privacy, notification prefs |
| GET | `/users/me/profile` | Full own profile incl. settings |
| GET | `/users/me/rooms` | Rooms the caller is an active member of |

## Rooms (`/rooms`)

| Method | Path | Description |
|---|---|---|
| POST | `/rooms` | Create room (name, type, visibility, password?, feature toggles) |
| GET | `/rooms` | List public rooms (filters: type, search, language, page) |
| GET | `/rooms/:roomId` | Room detail + effective settings |
| PATCH | `/rooms/:roomId` | Update room (host) |
| DELETE | `/rooms/:roomId` | Close room (host) |
| PATCH | `/rooms/:roomId/lock` | Lock/unlock (host) `{locked}` |
| POST | `/rooms/:roomId/join` | Join `{password?}` |
| POST | `/rooms/:roomId/leave` | Leave |
| GET | `/rooms/:roomId/members` | Member list (private rooms: members only) |
| PATCH | `/rooms/:roomId/members/:userId` | Set role `{role}` (host) |
| POST | `/rooms/:roomId/members/:userId/moderate` | `{action: REMOVE\|BAN\|MUTE\|UNMUTE, reason?}` |
| POST | `/rooms/:roomId/transfer-host` | `{userId}` (host) |
| POST | `/rooms/:roomId/invitations` | Create invite `{expiresInHours?, maxUses?}` |
| GET | `/rooms/invite/:code` | Resolve invite |
| DELETE | `/rooms/invitations/:invitationId` | Revoke |
| POST | `/rooms/join-by-code` | `{code, password?}` |

## Playback (`/rooms/:roomId/playback`)

- `GET` — current PlaybackState (position projected while playing).
- `PATCH` — update mediaUrl/mediaType/mediaTitle/currentTime/isPlaying/volume/playbackRate. Host only unless `allowParticipantPlaybackControl`.

## Queue (`/rooms/:roomId/queue`)

- `GET` list · `POST` add `{mediaUrl, mediaType, title, thumbnail?, duration?}` · `DELETE /:itemId` (host or owner) · `PATCH /:itemId` reorder `{position}` (host) · `POST /:itemId/vote` (toggle, one vote per user).

## Chat (`/rooms/:roomId/messages`, `/messages`)

- `GET /rooms/:roomId/messages?limit&before` — paginated history (members only).
- `POST /rooms/:roomId/messages` — `{content, type?, replyToId?}` (chat must be enabled; muted members rejected for media playback only).
- `DELETE /messages/:messageId` — own message or moderator.

## Polls (`/rooms/:roomId/polls`)

- `GET /polls/active` — latest OPEN poll (or latest closed).
- `POST /polls` — `{question, options[2..8]}`.
- `POST /polls/:pollId/vote` — `{optionId}` (one vote per user; re-vote replaces).
- `POST /polls/:pollId/close` — host/moderator.

## Social (mounted at `/`)

| Method | Path | Description |
|---|---|---|
| GET | `/friends` | Accepted friends |
| GET | `/friends/requests` | Pending incoming requests |
| POST | `/friends/requests` | `{receiverId}` |
| PATCH | `/friends/requests/:requestId` | `{accept}` |
| POST | `/friends/requests/:requestId/cancel` | Cancel own pending request |
| DELETE | `/friends/:userId` | Remove friend |
| POST | `/users/:userId/block` · DELETE same | Block / unblock |
| GET | `/users/me/blocks` | Block list |
| GET | `/conversations` | DM threads with unreadCount |
| POST | `/conversations` | `{userId}` get-or-create (blocked → 400) |
| GET | `/conversations/:id/messages?limit&before` | DM history (member only) |
| POST | `/conversations/:id/messages` | `{content}` |
| POST | `/conversations/:id/read` | Mark incoming messages read |
| GET | `/notifications` · PATCH `/:id/read` · POST `/read-all` · DELETE `/:id` | Notifications |
| POST | `/reports` | `{reportedUserId?, reportedRoomId?, reportedMessageId?, reason, description?}` |

## Admin (`/admin`, ADMIN role only)

`GET /stats` · `GET /users?q&page` · `PATCH /users/:userId/status {status,reason?}` · `GET /rooms?q&page` · `PATCH /rooms/:roomId/close {reason?}` · `GET /reports?status&page` · `PATCH /reports/:reportId {status,notes?}` · `GET /audit-logs?page`.

## Misc

- `GET /health` — liveness.
- `GET /webrtc/config` — ICE servers (STUN + optional TURN from env).
