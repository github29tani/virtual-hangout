# PRODUCT REQUIREMENTS DOCUMENT (PRD)
# VIRTUAL HANGOUT — SOCIAL WATCH PARTY & REAL-TIME ENTERTAINMENT PLATFORM

**Document Version:** 2.0
**Product Type:** Full-stack, real-time social entertainment web application
**Development Approach:** Complete end-to-end implementation in one build
**Reference Products:** Rave, Kosmi
**Target Platform:** Responsive desktop and mobile web
**Primary Goal:** Build a fully integrated virtual entertainment platform where people can watch videos, listen to music, communicate, play games, share screens, and socialize together in synchronized virtual rooms.

---

# 1. MASTER INSTRUCTION

Build the complete application described in this PRD in the repository root at /Users/tanishakumari/game (currently an empty initialized git repo).

This is a complete-product implementation request.

**Do not divide the product into MVP, Phase 1, Phase 2, or future-development placeholders. Do not stop after generating the folder structure, landing page, or basic prototype.**

Implement all specified modules and connect them end-to-end:

- Complete frontend.
- Complete backend.
- Database and migrations.
- Authentication and authorization.
- Real-time communication.
- Room creation and management.
- Synchronized watch parties.
- Music listening rooms.
- Text, voice, and video communication.
- Screen sharing.
- Multiplayer games.
- Social features.
- Notifications.
- Moderation and administration.
- Settings and privacy controls.
- Responsive user interfaces.
- Error handling, loading states, and empty states.
- Automated tests.
- Documentation and local setup instructions.

### Mandatory development rules

1. Inspect the existing repository before making changes.
2. Preserve useful existing code and functionality.
3. Do not overwrite working files unnecessarily.
4. Build real functionality rather than static UI mockups.
5. Connect every interactive button, form, menu, and control to its actual functionality.
6. Never use fake success messages for operations that have not been completed.
7. Do not use hardcoded mock data as the permanent source of application data.
8. Use environment variables for secrets and configuration.
9. Validate all user input on the server.
10. Implement authorization checks on every protected backend operation.
11. Provide useful error messages and recovery behavior.
12. Do not leave core features as TODO comments or nonfunctional placeholders.
13. Run the application, resolve build errors, and test the implemented functionality.
14. If an external service requires credentials, implement its integration interface, configuration, and a clearly labeled unavailable state until credentials are supplied. Do not pretend it is connected.
15. Keep the architecture lightweight enough to develop locally on an Apple Silicon Mac with 8 GB RAM.

**Definition of completion:** A user should be able to register, sign in, create a room, invite friends, watch supported content together, communicate, use room activities, manage participants, and leave the room without manually editing the database or code.

---

# 2. PRODUCT OVERVIEW

## 2.1 Product vision

Create an online social entertainment platform that makes distance irrelevant.

Users should feel as though they are sitting together in the same virtual room, even when they are physically in different locations.

The platform combines:
- Watch-party experiences.
- Shared music listening.
- Virtual hangout rooms.
- Voice and video calls.
- Screen sharing.
- Multiplayer browser games.
- Social networking.
- Group activities.
- Community discovery.

## 2.2 Core concept

Every user has a personal account and can create or join virtual rooms.

Inside a room, participants can:
- Watch supported videos together.
- Synchronize playback.
- Build a shared queue.
- Listen to music.
- Talk through voice chat.
- Turn on cameras.
- Share screens.
- Send messages.
- React with emojis.
- Play multiplayer games.
- Participate in polls.
- Share links.
- Invite friends.
- Manage room settings.

The room is the central experience of the entire application.

## 2.3 Product objectives

- Deliver a smooth, attractive, real-time social experience.
- Support private gatherings and public entertainment rooms.
- Make synchronization reliable across participants.
- Keep room creation and joining simple.
- Support desktop and mobile browsers.
- Provide privacy, security, and moderation controls.
- Minimize unnecessary infrastructure and paid API dependencies.

---

# 3. TECHNOLOGY STACK

Use the following stack unless an existing working implementation requires a compatible alternative.

## Frontend

- React
- Vite
- TypeScript
- Tailwind CSS
- React Router
- Lucide React
- Zustand for shared client state
- TanStack Query for server state
- Socket.IO Client
- WebRTC browser APIs
- HTML5 Video
- YouTube IFrame Player API where permitted

## Backend

- Node.js
- Express
- TypeScript
- Socket.IO
- REST APIs
- WebRTC signaling service
- Zod validation
- JWT-based authentication with secure refresh-token handling

## Database

- SQLite for lightweight local development.
- Prisma ORM.
- Database migrations.
- Design schema so PostgreSQL can replace SQLite without redesigning the application.

## Real-time services

- Socket.IO for room events, chat, presence, playback synchronization, game events, and signaling.
- WebRTC for peer-to-peer audio/video and screen sharing.
- STUN/TURN configuration through environment variables.
- Use a TURN provider or self-hosted TURN server for reliable production connectivity.

## Testing

- Vitest
- React Testing Library
- Supertest
- Playwright

## Development tools

- Git
- ESLint
- Prettier
- npm scripts

## Infrastructure

Local development must not require paid APIs.

Do not require Docker, Kubernetes, or a local Redis installation to run the application.

For production, support:
- HTTPS.
- PostgreSQL.
- Redis adapter for Socket.IO when horizontal scaling is needed.
- TURN infrastructure.
- Object storage if uploads are enabled.
- Rate limiting and monitoring.

---

# 4. APPLICATION ARCHITECTURE

Organize the project into clear frontend and backend modules.

Recommended structure:

```text
virtual-hangout/
│
├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   ├── pages/
│   │   │   ├── components/
│   │   │   │   ├── layout/
│   │   │   │   ├── navigation/
│   │   │   │   ├── rooms/
│   │   │   │   ├── video/
│   │   │   │   ├── music/
│   │   │   │   ├── chat/
│   │   │   │   ├── calls/
│   │   │   │   ├── games/
│   │   │   │   ├── social/
│   │   │   │   ├── notifications/
│   │   │   │   └── settings/
│   │   │   ├── hooks/
│   │   │   ├── services/
│   │   │   ├── stores/
│   │   │   ├── context/
│   │   │   ├── types/
│   │   │   └── utils/
│   │   └── public/
│   │
│   └── server/
│       ├── src/
│       │   ├── config/
│       │   ├── routes/
│       │   ├── controllers/
│       │   ├── services/
│       │   ├── middleware/
│       │   ├── database/
│       │   ├── socket/
│       │   ├── signaling/
│       │   ├── validators/
│       │   ├── utils/
│       │   └── index.ts
│       └── prisma/
│           └── schema.prisma/
│
├── docs/
├── .env.example
├── README.md
└── package.json
```

Maintain equivalent separation of concerns.

---

# 5. BRANDING AND DESIGN SYSTEM

Create an original premium social entertainment brand.

Do not copy Rave or Kosmi logos, proprietary assets, or exact interface designs.

## Visual direction

- Modern.
- Dark.
- Cinematic.
- Immersive.
- Premium.
- Playful.
- Social.

## Color palette

| Element | Color |
|---|---|
| Main background | #080B14 |
| Secondary background | #101625 |
| Cards | #151D30 |
| Primary accent | #7C5CFF |
| Secondary accent | #00D4FF |
| Highlight | #FF4FA3 |
| Main text | #F8FAFC |
| Muted text | #94A3B8 |
| Success | #22C55E |
| Error | #EF4444 |

## UI requirements

- Dark theme by default.
- Responsive layouts.
- Smooth transitions.
- Subtle gradients.
- Rounded cards.
- Clear visual hierarchy.
- Consistent iconography.
- Attractive empty states.
- Skeleton loading states.
- Toast notifications.
- Accessible color contrast.
- Keyboard navigation.
- Reduced-motion support.

Use a consistent spacing and typography system.

Avoid excessive gradients, unnecessary animations, and cluttered dashboards.

---

# 6. PUBLIC WEBSITE

## 6.1 Landing page

Build a complete public-facing landing page.

### Navigation

- Brand logo.
- Home.
- Discover.
- Features.
- How It Works.
- About.
- Sign In.
- Create Account.
- Create Room.

### Hero section

Headline:

**Your People. Your Room. Your Moment.**

Supporting text:

Watch, listen, play, and hang out together — wherever everyone is.

Primary buttons:
- Create a Room.
- Explore Rooms.

Include an attractive visual preview of a virtual room with video content and participant avatars.

### Features section

Show:
- Watch Together.
- Listen Together.
- Voice & Video.
- Screen Sharing.
- Multiplayer Games.
- Real-Time Chat.
- Private Rooms.
- Social Discovery.

### How it works

1. Create or join a room.
2. Invite friends.
3. Choose an activity.
4. Enjoy together.

### Additional sections

- Featured public rooms.
- Popular activities.
- Product benefits.
- Frequently asked questions.
- Footer with policies and support links.

Landing page content must be original and editable.

---

# 7. AUTHENTICATION

Implement a complete authentication system.

### Registration

Fields:
- Full name.
- Username.
- Email.
- Password.
- Confirm password.
- Terms acceptance.

Requirements:
- Unique username.
- Unique email.
- Password strength validation.
- Secure password hashing.
- Email normalization.
- Duplicate account prevention.

### Login

Support:
- Email or username.
- Password.
- Remember session.
- Logout.
- Session expiration.
- Refresh-token handling.

### Account recovery

- Forgot password.
- Password reset flow.
- Secure reset tokens.
- Token expiration.
- Change password while logged in.

Email delivery must be configured through environment variables. If no email provider is configured locally, clearly explain the development-mode recovery process without claiming an email was sent.

### Authorization

Roles:
- USER.
- MODERATOR.
- ADMIN.

Enforce permissions on the backend.

---

# 8. USER PROFILES

Each registered user must have a profile.

Fields:
- Display name.
- Unique username.
- Profile picture.
- Bio.
- Status.
- Account creation date.
- Online status.
- Activity visibility.
- Favorite activities.

Features:
- View profile.
- Edit profile.
- Upload/change avatar.
- Change display name.
- Update bio.
- Change password.
- Privacy settings.
- Block users.
- View mutual friends where permitted.

Do not expose email addresses or sensitive account information publicly.

---

# 9. USER DASHBOARD

Create an attractive dashboard after login.

### Dashboard components

- Welcome message.
- Quick Create Room button.
- Join Room button.
- Friends online.
- Recent rooms.
- Active rooms.
- Recommended public rooms.
- Recent activity.
- Notifications.
- Pending friend requests.

### Quick actions

- Create Watch Party.
- Create Music Room.
- Create Hangout.
- Join With Room Code.
- Invite Friends.

All dashboard information must come from real application data.

---

# 10. VIRTUAL ROOM SYSTEM

This is the most important module.

## 10.1 Room creation

Allow users to create different room types:

1. Watch Party.
2. Music Room.
3. General Hangout.
4. Gaming Room.
5. Screen Sharing Room.

### Room settings

- Room name.
- Description.
- Room type.
- Cover image or generated visual.
- Public/private visibility.
- Password protection.
- Maximum participants.
- Allow guests.
- Require host approval.
- Enable chat.
- Enable voice.
- Enable video.
- Enable screen sharing.
- Enable reactions.
- Enable games.
- Allow participant playback control.
- Room language.

### Room visibility

**Public**
- Listed in room discovery.
- Users can request to join or join directly according to room settings.

**Private**
- Not listed publicly.
- Join through invitation or access code.

**Restricted**
- Password or host approval required.

## 10.2 Room joining

Users can join through:
- Room discovery.
- Room invitation.
- Unique room URL.
- Room ID/code.
- Password-protected access.

Validate permissions and capacity before joining.

## 10.3 Room layout

Create an immersive room interface.

Main sections:

**Top navigation**
- Room title.
- Room privacy indicator.
- Participant count.
- Invite button.
- Room settings.
- Leave room.

**Main stage**
- Shared video player, music visualization, game, or screen-share view.

**Participant area**
- Participant avatars.
- Speaking indicators.
- Mic status.
- Camera status.
- Host/moderator indicators.

**Side panel**
- Chat.
- Participants.
- Queue.
- Activities.
- Room information.

**Bottom toolbar**
- Microphone.
- Camera.
- Screen share.
- Reactions.
- Chat.
- Activities.
- Settings.
- Leave room.

Allow users to collapse panels and switch between room layouts.

## 10.4 Room lifecycle

Implement:
- Room creation.
- Room joining.
- Participant presence.
- Host assignment.
- Host transfer.
- Participant removal.
- Room locking.
- Room unlocking.
- Room closure.
- Reconnection handling.
- Empty-room cleanup.
- Room state recovery.

If a host disconnects, handle host reassignment according to a deterministic rule.

---

# 11. SYNCHRONIZED WATCH PARTY

Implement a complete shared video-watching system.

## 11.1 Supported sources

Start with sources that have permitted embedding or playback access:

- YouTube through its official embed/player interface.
- Publicly accessible direct video URLs.
- User-owned or appropriately licensed video files when upload support is enabled.

Do not bypass DRM, authentication, subscription restrictions, or provider playback limitations.

Do not claim support for Netflix, Prime Video, Disney+, or other protected subscription services without an authorized integration that actually permits the requested functionality.

## 11.2 Video player

Features:
- Play.
- Pause.
- Seek.
- Volume.
- Mute.
- Fullscreen.
- Playback progress.
- Current playback time.
- Video duration where available.
- Source title.
- Error and unavailable-source states.

## 11.3 Synchronization

The host or authorized controller manages playback.

Synchronize:
- Play/pause state.
- Playback position.
- Current media.
- Playback rate where supported.
- Queue updates.

Use Socket.IO events and server-authoritative state.

When a participant joins:
1. Request current room playback state.
2. Receive active media and position.
3. Load the source.
4. Align playback where supported.
5. Continue synchronized participation.

Handle:
- Network latency.
- Delayed player readiness.
- Participant reconnection.
- Host disconnection.
- Source errors.
- Unsupported playback APIs.

Implement drift correction without repeatedly forcing unnecessary seeks.

## 11.4 Shared queue

Allow participants with permission to:
- Add a video.
- Remove an item.
- Reorder items.
- View upcoming items.
- Skip to the next item.
- Vote for the next item.

Queue state must persist in the database.

---

# 12. MUSIC LISTENING ROOM

Build a dedicated music experience.

Features:
- Music source URL or supported embedded source.
- Shared playlist.
- Play/pause.
- Next/previous.
- Volume controls.
- Track title.
- Artist information when available.
- Album artwork when available.
- Queue management.
- Song voting.
- Reactions.
- Listening status.

Synchronize playback where the source allows programmatic control.

Do not download or redistribute copyrighted music without authorization.

If the source does not expose synchronized playback controls, explain the limitation and provide a supported alternative.

---

# 13. REAL-TIME CHAT

Implement persistent room chat.

### Features

- Text messages.
- Emoji.
- Reactions.
- Reply to messages.
- Message timestamps.
- User avatars.
- Message history.
- System messages.
- User mentions.
- Delete own message.
- Moderator message deletion.
- Chat enable/disable.
- Basic spam protection.

### Message types

- TEXT.
- SYSTEM.
- REACTION.
- ANNOUNCEMENT.
- LINK.

### Security

- Validate all message payloads.
- Enforce room membership.
- Sanitize rendered content.
- Apply rate limits.
- Prevent impersonation.
- Never trust the sender ID supplied by the client.

Persist chat messages and retrieve paginated history.

---

# 14. VOICE COMMUNICATION

Implement real-time voice chat using WebRTC.

Features:
- Join voice.
- Leave voice.
- Mute/unmute microphone.
- Speaking indicators.
- Microphone selection.
- Audio device selection where browser support permits.
- Connection status.
- Reconnection.
- Permission-denied states.

Use Socket.IO for signaling and WebRTC for media transport.

Implement mesh peer connections for small rooms and design a replaceable architecture for an SFU service as room sizes grow.

Do not send audio streams through ordinary Socket.IO messages.

---

# 15. VIDEO COMMUNICATION

Implement camera-based communication.

Features:
- Enable/disable camera.
- Camera selection.
- Participant video tiles.
- Active speaker indicator.
- Video layout switching.
- Camera permission handling.
- Connection state.
- Reconnection.

Allow:
- Grid view.
- Speaker-focused view.
- Minimized video panel.

Handle users without cameras gracefully.

---

# 16. SCREEN SHARING

Implement browser screen sharing through `getDisplayMedia`.

Features:
- Share entire screen.
- Share application window where supported.
- Share browser tab where supported.
- Stop sharing.
- Screen-share participant indicator.
- Shared-screen display.
- Host/moderator permission controls.
- Presenter change.

Handle browser permission rejection and stream termination.

Do not attempt hidden or unauthorized screen capture.

---

# 17. SHARED BROWSER AND LINK SHARING

Create a shared browsing experience without pretending that an ordinary iframe is a universal remote browser.

Features:
- Share a website URL.
- Display supported embeddable sites.
- Synchronize the shared URL.
- Share links in chat.
- Open links externally.
- Display unsupported embedding warnings.

For sites that prohibit embedding or require authentication, show an informative fallback.

If implementing a synchronized shared browsing view, synchronize navigation state only for supported pages and do not expose users' private browser sessions or cookies.

---

# 18. MULTIPLAYER GAMES

Create a games section accessible inside rooms.

Implement at least these games:

1. Tic-Tac-Toe.
2. Connect Four.
3. Rock Paper Scissors.
4. Word Guessing.
5. Trivia Quiz.
6. Drawing and Guessing.

Each game must have:
- Game lobby.
- Player list.
- Start game.
- Turn management.
- Game state.
- Score.
- Winner detection.
- Restart.
- Leave game.

### Multiplayer architecture

- Game state is authoritative on the server.
- Validate turns.
- Prevent invalid moves.
- Synchronize events.
- Handle player disconnects.
- Persist scores where appropriate.

Use Socket.IO for real-time game updates.

Build games as independent modules so additional games can be added later.

---

# 19. KARAOKE AND GROUP ACTIVITIES

Create an activity section.

### Karaoke

- Supported karaoke video links.
- Shared playback.
- Song queue.
- Participants can request songs.
- Voting.
- Singer assignment.
- Lyrics only from authorized sources or user-provided content.

Do not implement unauthorized extraction of lyrics or music.

### Group activities

- Polls.
- Voting.
- Emoji reactions.
- Random participant selection.
- Trivia sessions.
- Group prompts.
- Room events.

---

# 20. SOCIAL NETWORKING

Implement social features.

## Friends

- Send friend request.
- Accept request.
- Reject request.
- Cancel request.
- Remove friend.
- View friends.
- Online status.
- Invite friend to room.

## Direct messages

- One-to-one text conversations.
- Conversation history.
- Message timestamps.
- Unread count.
- Read status.
- Block user.
- Report user.

## User discovery

- Search by username.
- Search by display name.
- View public profiles.
- Suggested users.
- Mutual friends where permitted.

Respect profile visibility and blocking rules.

---

# 21. ROOM DISCOVERY

Create a public discovery page.

Categories:
- Watch Parties.
- Music.
- Gaming.
- Hangouts.
- Study Rooms.
- Trending.
- Recently Created.

Room cards must show:
- Room name.
- Room type.
- Host.
- Participant count.
- Public/private status.
- Description.
- Join action.

Filters:
- Room type.
- Language.
- Available capacity.
- Activity.

Search rooms by name and description.

Only show discoverable public rooms.

---

# 22. NOTIFICATION SYSTEM

Implement notifications for:
- Friend requests.
- Accepted friend requests.
- Room invitations.
- Direct messages.
- Mentions.
- Room activity.
- Moderator actions.

Features:
- Notification list.
- Read/unread state.
- Mark as read.
- Mark all as read.
- Delete notification.
- Notification preferences.

Use real notification records, not hardcoded UI data.

---

# 23. INVITATION SYSTEM

Each room should have a shareable invitation.

Features:
- Unique invitation URL.
- Room access code.
- Copy invitation link.
- Invite friends.
- Optional expiry.
- Optional maximum uses.
- Revoke invitation.

Validate the invitation server-side.

Do not reveal private room information to unauthorized users.

---

# 24. MODERATION AND SAFETY

## Room moderation

Host and authorized moderators can:
- Mute participants where technically supported.
- Remove participants.
- Ban participants from a room.
- Lock room.
- Disable chat.
- Disable activities.
- Remove messages.
- Assign moderator permissions.

## User safety

Users can:
- Block another user.
- Report user.
- Report room.
- Report message.
- Leave room.
- Control privacy.

## Global moderation

Admin can:
- Review reports.
- Suspend accounts.
- Ban accounts.
- Review reported content.
- Manage users.
- Manage rooms.
- View moderation history.

Store moderation actions in an audit log.

Never allow a normal user to perform administrative operations by modifying frontend requests.

---

# 25. USER SETTINGS

Create a complete settings area.

### Account settings

- Change name.
- Change username subject to uniqueness.
- Change email with verification.
- Change password.
- Delete account.

### Privacy settings

- Online visibility.
- Profile visibility.
- Friend-request permissions.
- Direct-message permissions.
- Activity visibility.

### Audio/video settings

- Microphone.
- Camera.
- Speaker.
- Device test.
- Audio permissions.

### Appearance

- Dark theme.
- Light theme.
- System theme.
- Interface preferences.

### Notifications

- Friend requests.
- Room invitations.
- Messages.
- Mentions.
- Activity alerts.

Persist settings.

---

# 26. ADMIN DASHBOARD

Create a protected administration panel.

### Dashboard metrics

- Total registered users.
- Active users.
- Active rooms.
- Total rooms.
- Total messages.
- Pending reports.
- Suspended accounts.

### User management

- Search users.
- View user details.
- Suspend account.
- Restore account.
- Ban account.
- View account status.

### Room management

- Search rooms.
- View room information.
- Close abusive rooms.
- Review room reports.

### Moderation management

- Review reports.
- Update report status.
- Record moderation action.
- View audit logs.

Admin APIs must verify role and authorization on the server.

---

# 27. DATABASE DESIGN

Create normalized database models and migrations.

Implement at least these entities:

| Entity | Important fields |
|---|---|
| User | id, username, email, passwordHash, displayName, avatar, role, status, createdAt |
| UserProfile | userId, bio, status, visibility |
| UserSettings | userId, theme, privacy, notificationPreferences |
| Session | id, userId, refreshTokenHash, expiresAt |
| Room | id, name, description, type, visibility, hostId, maxParticipants, status |
| RoomMember | id, roomId, userId, role, joinedAt, status |
| RoomInvitation | id, roomId, code, createdBy, expiresAt, maxUses |
| RoomBan | id, roomId, userId, reason, createdBy |
| PlaybackState | id, roomId, mediaUrl, mediaType, currentTime, isPlaying, updatedAt |
| QueueItem | id, roomId, mediaUrl, title, position, addedBy |
| Message | id, senderId, roomId, recipientId, content, type, createdAt |
| MessageReaction | id, messageId, userId, emoji |
| Friendship | id, requesterId, receiverId, status |
| Conversation | id, createdAt |
| ConversationMember | id, conversationId, userId |
| DirectMessage | id, conversationId, senderId, content, createdAt, readAt |
| Notification | id, userId, type, title, body, readAt |
| GameSession | id, roomId, gameType, status, state |
| GamePlayer | id, gameSessionId, userId, score |
| Poll | id, roomId, question, status, createdBy |
| PollOption | id, pollId, text |
| PollVote | id, pollOptionId, userId |
| UserBlock | id, blockerId, blockedId |
| UserReport | id, reporterId, reportedUserId, reason, status |
| ModerationLog | id, moderatorId, action, targetId, reason, createdAt |

Add:
- Foreign keys.
- Unique constraints.
- Indexes.
- Appropriate deletion rules.
- Timestamps.
- Database migrations.

Use transactions for operations that update multiple related records.

---

# 28. BACKEND API REQUIREMENTS

Create versioned REST APIs under `/api/v1`.

## Authentication

```text
POST   /api/v1/auth/register
POST   /api/v1/auth/login
POST   /api/v1/auth/logout
POST   /api/v1/auth/refresh
POST   /api/v1/auth/forgot-password
POST   /api/v1/auth/reset-password
GET    /api/v1/auth/me
```

## Users

```text
GET    /api/v1/users/:username
PATCH  /api/v1/users/me
GET    /api/v1/users/search
GET    /api/v1/users/me/settings
PATCH  /api/v1/users/me/settings
DELETE /api/v1/users/me
```

## Rooms

```text
POST   /api/v1/rooms
GET    /api/v1/rooms
GET    /api/v1/rooms/:roomId
PATCH  /api/v1/rooms/:roomId
DELETE /api/v1/rooms/:roomId
POST   /api/v1/rooms/:roomId/join
POST   /api/v1/rooms/:roomId/leave
GET    /api/v1/rooms/:roomId/members
POST   /api/v1/rooms/:roomId/invitations
```

## Chat

```text
GET    /api/v1/rooms/:roomId/messages
POST   /api/v1/rooms/:roomId/messages
DELETE /api/v1/messages/:messageId
```

## Queue and playback

```text
GET    /api/v1/rooms/:roomId/playback
PATCH  /api/v1/rooms/:roomId/playback
GET    /api/v1/rooms/:roomId/queue
POST   /api/v1/rooms/:roomId/queue
PATCH  /api/v1/rooms/:roomId/queue/:itemId
DELETE /api/v1/rooms/:roomId/queue/:itemId
```

## Friends

```text
GET    /api/v1/friends
POST   /api/v1/friends/requests
PATCH  /api/v1/friends/requests/:requestId
DELETE /api/v1/friends/:userId
```

## Notifications

```text
GET    /api/v1/notifications
PATCH  /api/v1/notifications/:id/read
POST   /api/v1/notifications/read-all
```

## Moderation

```text
POST   /api/v1/reports
GET    /api/v1/admin/reports
PATCH  /api/v1/admin/reports/:reportId
GET    /api/v1/admin/users
PATCH  /api/v1/admin/users/:userId/status
```

Implement consistent API responses, validation, authentication middleware, authorization middleware, pagination, and error handling.

---

# 29. REAL-TIME SOCKET EVENTS

Implement a documented Socket.IO event system.

## Room events

```text
room:join
room:leave
room:state
room:member-joined
room:member-left
room:member-updated
room:locked
room:closed
```

## Chat events

```text
chat:message
chat:message-created
chat:message-deleted
chat:reaction
chat:typing
```

## Playback events

```text
playback:request-state
playback:state
playback:play
playback:pause
playback:seek
playback:source-changed
playback:queue-updated
```

## Voice/video signaling

```text
webrtc:offer
webrtc:answer
webrtc:ice-candidate
webrtc:peer-left
media:microphone-updated
media:camera-updated
```

## Screen-sharing events

```text
screen:start
screen:stop
screen:presenter-changed
```

## Games

```text
game:join
game:start
game:move
game:state
game:finished
game:restart
```

## Social events

```text
friend:request
friend:accepted
notification:new
user:presence
```

For every event:
- Validate payload.
- Authenticate the socket.
- Check room membership.
- Check permissions.
- Prevent unauthorized broadcasts.
- Avoid trusting client-supplied user IDs.
- Use acknowledgements for important operations.
- Handle reconnects and duplicate submissions.

Document event payloads in the technical documentation.

---

# 30. SECURITY REQUIREMENTS

Implement:

- Password hashing using Argon2id or an appropriate secure alternative.
- Secure session handling.
- Refresh-token rotation and revocation.
- HTTPS in production.
- CORS allowlist.
- CSRF protection where cookie-based authentication requires it.
- Input validation.
- SQL injection prevention through ORM parameterization.
- XSS prevention.
- Rate limiting.
- Secure HTTP headers.
- Upload validation.
- File size limits.
- Authorization checks.
- Room membership verification.
- Account deletion.
- Privacy controls.
- Audit logs.
- Environment variable protection.

Never expose:
- Password hashes.
- Refresh tokens.
- Private room passwords.
- Internal secrets.
- Other users' private data.

Do not store sensitive browser cookies or capture private browser sessions for shared browsing.

---

# 31. PERFORMANCE AND RELIABILITY

The application must:

- Load efficiently on ordinary laptops.
- Avoid unnecessary rerenders.
- Clean up WebRTC tracks and Socket.IO listeners.
- Handle disconnected sockets.
- Recover room state after reconnecting.
- Paginate chat history.
- Lazy-load nonessential pages.
- Use database indexes.
- Avoid loading all rooms or messages at once.
- Handle multiple participants.
- Display connection quality and status.
- Handle unavailable media sources.
- Avoid memory leaks.

For small local deployments, use a lightweight peer-to-peer WebRTC configuration. For larger production rooms, support an SFU architecture rather than attempting unlimited mesh connections.

---

# 32. RESPONSIVE DESIGN

Support:
- Desktop.
- Laptop.
- Tablet.
- Mobile browsers.

### Desktop

Use a spacious three-area room layout with a large main stage.

### Tablet

Allow collapsible side panels and flexible participant layout.

### Mobile

Use:
- Compact top navigation.
- Main activity stage.
- Bottom action toolbar.
- Slide-out chat.
- Slide-out participants.
- Responsive media controls.

Ensure buttons remain accessible and the room is usable without horizontal scrolling.

---

# 33. REQUIRED APPLICATION PAGES

Implement all of the following:

```text
/
/discover
/features
/about
/login
/register
/forgot-password
/reset-password

/dashboard
/profile/:username
/profile/edit
/friends
/messages
/notifications
/settings

/rooms
/rooms/create
/rooms/:roomId
/rooms/:roomId/settings
/rooms/:roomId/participants
/rooms/:roomId/games

/admin
/admin/users
/admin/rooms
/admin/reports
/admin/audit-logs

/terms
/privacy
/community-guidelines
```

Protect authenticated routes and admin-only routes.

---

# 34. COMPLETE USER JOURNEYS

Implement and test these complete workflows.

## Journey A: New user

1. Open landing page.
2. Register.
3. Sign in.
4. Complete profile.
5. Open dashboard.
6. Discover rooms.
7. Send friend request.
8. Join a room.

## Journey B: Create a watch party

1. Sign in.
2. Select Create Room.
3. Enter room details.
4. Select Watch Party.
5. Set privacy.
6. Create room.
7. Add a supported video.
8. Invite friends.
9. Start playback.
10. Synchronize participants.
11. Chat and react.
12. Manage queue.
13. End the session.

## Journey C: Join a private room

1. Receive invitation.
2. Open invitation URL.
3. Authenticate if required.
4. Enter password or request approval.
5. Join room.
6. Receive current room state.
7. Participate.

## Journey D: Music room

1. Create music room.
2. Add supported music source.
3. Invite friends.
4. Build shared queue.
5. Synchronize supported playback.
6. React and vote.
7. Leave room.

## Journey E: Voice and video

1. Join a room.
2. Grant microphone permission.
3. Connect to voice.
4. Enable camera.
5. View other participants.
6. Mute/unmute.
7. Stop camera.
8. Disconnect.

## Journey F: Screen sharing

1. Join a room.
2. Select Share Screen.
3. Grant browser permission.
4. Display shared content.
5. Stop sharing.
6. Confirm all participants see the updated state.

## Journey G: Multiplayer game

1. Open room activities.
2. Select a game.
3. Join game lobby.
4. Invite participants.
5. Start game.
6. Play synchronized turns.
7. Display result.
8. Restart or exit.

## Journey H: Moderation

1. Host creates a room.
2. Host assigns moderator.
3. Participant violates room rules.
4. Moderator removes or mutes participant where supported.
5. Action is logged.
6. Participant cannot bypass restrictions through direct API or socket requests.

---

# 35. TESTING REQUIREMENTS

Write and execute tests for:

### Authentication
- Successful registration.
- Duplicate registration.
- Incorrect password.
- Session refresh.
- Logout.
- Protected routes.

### Rooms
- Room creation.
- Room joining.
- Private room access.
- Room capacity.
- Unauthorized room access.
- Host permissions.

### Chat
- Message creation.
- Message persistence.
- Message deletion.
- Rate limiting.
- Unauthorized message attempts.

### Playback
- Playback state synchronization.
- Host controls.
- Unauthorized playback attempts.
- Reconnection.
- Queue updates.

### Social
- Friend request.
- Accept/reject.
- Block user.
- Notification creation.

### Games
- Valid moves.
- Invalid moves.
- Turn synchronization.
- Winner detection.

### WebRTC
- Signaling flow.
- Connection errors.
- Permission denied.
- Track cleanup.

### UI
- Responsive layouts.
- Navigation.
- Forms.
- Empty states.
- Loading states.
- Error states.

Run the production build and resolve all critical errors before completion.

---

# 36. ENVIRONMENT CONFIGURATION

Provide a complete `.env.example`.

Include variables for:

```env
NODE_ENV=development
PORT=4000
CLIENT_URL=http://localhost:5173

DATABASE_URL=file:./dev.db

JWT_ACCESS_SECRET=replace_with_secure_random_secret
JWT_REFRESH_SECRET=replace_with_secure_random_secret

TURN_URL=
TURN_USERNAME=
TURN_CREDENTIAL=

EMAIL_HOST=
EMAIL_PORT=
EMAIL_USER=
EMAIL_PASSWORD=
EMAIL_FROM=

UPLOAD_MAX_SIZE=
UPLOAD_STORAGE_PATH=
```

Use secure generated secrets in actual environments.

Do not commit real secrets.

---

# 37. LOCAL DEVELOPMENT REQUIREMENTS

The project must run locally with a simple setup.

Provide:
- Dependency installation instructions.
- Database migration command.
- Development start command.
- Build command.
- Test command.
- Environment setup.
- Troubleshooting instructions.

Use npm scripts and, where practical, a root-level development command to start frontend and backend together.

Do not require a paid service for basic local testing.

---

# 38. DOCUMENTATION

Generate:

1. README.md.
2. Architecture documentation.
3. Database schema documentation.
4. API documentation.
5. Socket event documentation.
6. Environment setup guide.
7. Local installation guide.
8. Testing guide.
9. Deployment guide.
10. Security notes.
11. External service configuration guide.

Clearly document all integrations that require credentials or infrastructure.

---

# 39. ACCEPTANCE CRITERIA

The product is considered complete only when:

- [ ] Registration and login work.
- [ ] User profiles work.
- [ ] Dashboard uses real data.
- [ ] Users can create rooms.
- [ ] Users can join public and private rooms.
- [ ] Room permissions work.
- [ ] Participant presence works.
- [ ] Watch-party player works for supported sources.
- [ ] Playback state synchronizes.
- [ ] Shared queue works.
- [ ] Room chat works and persists.
- [ ] Voice communication works where browser and network conditions permit.
- [ ] Video communication works where browser and network conditions permit.
- [ ] Screen sharing works where browser support permits.
- [ ] Music room works for supported sources.
- [ ] Multiplayer games work.
- [ ] Friend requests work.
- [ ] Direct messages work.
- [ ] Notifications work.
- [ ] Room invitations work.
- [ ] Moderation works.
- [ ] Admin panel works.
- [ ] Settings persist.
- [ ] Responsive layouts work.
- [ ] Authorization is enforced on the backend.
- [ ] Database migrations work.
- [ ] Tests pass.
- [ ] Production build succeeds.
- [ ] Documentation is complete.

If an external dependency prevents an integration from operating, implement the complete local integration boundary, error handling, configuration, and truthful status display. Clearly identify that dependency in the completion report.

---

# 40. FINAL EXECUTION INSTRUCTIONS

Now implement the complete application in the repository.

Follow these instructions:

1. First inspect the existing files, dependencies, and project structure.
2. Identify what is already implemented and reuse it.
3. Create or update the architecture as required.
4. Implement all database models and migrations.
5. Implement all backend APIs.
6. Implement authentication and authorization.
7. Implement Socket.IO events and real-time services.
8. Implement the frontend pages and components.
9. Connect every frontend feature to the backend.
10. Implement WebRTC signaling and media controls.
11. Implement the games and social systems.
12. Implement moderation and admin functionality.
13. Implement responsive layouts.
14. Add validation and error handling.
15. Add tests and documentation.
16. Install dependencies.
17. Run migrations.
18. Run frontend and backend.
19. Run tests and production builds.
20. Fix all errors you encounter.

**Do not stop after planning. Do not return only a list of files or suggested code. Actually create and modify the files in the workspace.**

If the task is too large for one uninterrupted tool execution, continue working through the repository until every requirement has been implemented or a genuine external limitation has been reached. Do not silently omit features.

At the end, provide a completion report containing:

- Features implemented.
- Features tested.
- Build and test results.
- Local run commands.
- URLs for frontend and backend.
- Required environment variables.
- Integrations requiring external credentials.
- Any remaining genuine limitations.

**Final goal:** Deliver one cohesive, functional, full-stack virtual social entertainment platform—not a landing-page prototype or a disconnected collection of demos.
