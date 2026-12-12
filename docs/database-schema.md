# Database schema

SQLite via Prisma (`apps/server/prisma/schema.prisma`). All models use cuid() primary keys unless noted.

## Identity & profiles

- **User** — username (unique), email (unique), passwordHash (Argon2id), displayName, avatar, role (`USER|MODERATOR|ADMIN`), status (`ACTIVE|SUSPENDED|BANNED`), lastSeenAt.
- **UserProfile** — bio, status message, visibility (`PUBLIC|FRIENDS|PRIVATE`).
- **UserSettings** — theme (`dark|light`), privacy, notificationPreferences (JSON string).
- **Session** — refresh-token sessions (rotating).
- **PasswordReset** — reset tokens.

## Rooms

- **Room** — name, description, type (`WATCH_PARTY|MUSIC|HANGOUT|GAMING|SCREEN_SHARE`), visibility (`PUBLIC|PRIVATE`), passwordHash, hostId, maxParticipants, status (`ACTIVE|LOCKED|CLOSED`).
- **RoomMember** — roomId+userId unique, role (`HOST|MODERATOR|MEMBER`), status (`ACTIVE|REMOVED|LEFT`), mutedUntil (moderator mute), joinedAt/leftAt/kickedAt.
- **RoomSettings** — per-room toggles: enableChat/Voice/Video/ScreenShare/Reactions/Games/Music, allowParticipantPlaybackControl, allowGuests, requireHostApproval, language.
- **RoomInvitation** — code, expiresAt, maxUses, uses.
- **RoomBan** — roomId+userId unique, reason, createdBy.

## Playback, queue & chat

- **PlaybackState** — one row per room: mediaUrl/mediaType/mediaTitle, currentTime, isPlaying, volume, playbackRate, updatedAt.
- **QueueItem** — roomId, media fields, position, votes, addedBy.
- **Message** — room chat: senderId, content (sanitized plain text), type (`TEXT|SYSTEM|REACTION|ANNOUNCEMENT|LINK`), replyToId, reactions (MessageReaction), deletedAt.
- **Poll / PollOption / PollVote** — room polls; one vote per user per poll (enforced in service transaction).

## Social

- **Friendship** — requesterId/receiverId, status (`PENDING|ACCEPTED|REJECTED|CANCELLED`).
- **UserBlock** — blockerId+blockedId unique.
- **Conversation / ConversationMember / DirectMessage** — DM threads; DirectMessage.readAt drives unread counts.
- **Notification** — userId, type, title, body, link, relatedId, readAt.

## Safety & games

- **UserReport** — reporterId, reportedUserId / reportedRoomId / reportedMessageId, reason, description, status, notes, reviewedBy/At.
- **ModerationLog** — moderatorId, action, targetId, targetType (`user|room|message`), reason.
- **GameSession / GamePlayer** — gameType, status (`WAITING|ACTIVE|FINISHED`), JSON state, per-player score.

## Migrations

`npx prisma migrate deploy` (or `npm run db:migrate`). Dev DB: `apps/server/prisma/dev.db`; tests create `prisma/test.db` fresh per suite via `src/tests/setup.ts`.
