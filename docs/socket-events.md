# Socket.IO events

Connect to the server origin with `auth.token` (access JWT) or the `vh_access` cookie. `socket.data.userId` is set server-side; clients never send identity.

## Rooms

| Event | Direction | Payload → Result |
|---|---|---|
| `room:join` | C→S | `{roomId, password?}` → ack `{ok, data:{roomId}}`; emits `room:state` to joiner, `room:member-joined` to room |
| `room:leave` | C→S | `{roomId}` → ack; emits `room:member-left`, `room:state` |
| `room:get-state` | C→S | `{roomId}` → ack with state (member only) |
| `room:lock` | C→S | `{roomId, locked}` (host) → `room:state`, `room:locked` |
| `room:close` | C→S | `{roomId}` (host) → `room:closed` |
| `room:state` | S→C | `{roomId,name,type,visibility,status,hostId,maxParticipants,members[]}` |
| `room:member-joined` / `room:member-left` | S→C | `{roomId, user|userId}` |
| `room:host-reassigned` | S→C | `{roomId, newHostId}` |
| `room:locked` / `room:closed` | S→C | `{roomId, locked?}` |
| `webrtc:peer-left` | S→C | `{roomId, userId}` |

## Playback

`playback:request-state {roomId}` → ack + `playback:state` · `playback:play|pause|seek|source-changed` `{roomId, ...}` (permission-checked) → `playback:state`, `playback:source-changed` · `playback:ended` `{roomId}` → server advances queue → `playback:state`, `playback:queue-updated`.

## Chat

`chat:message {roomId, content, ...}` → ack + `chat:message-created` · `chat:message-deleted {roomId, messageId}` · `chat:reaction {roomId, messageId, emoji}` · `chat:typing {roomId, isTyping}`.

## WebRTC / media

`webrtc:offer|answer|ice-candidate {roomId, toUserId, offer|answer|candidate}` — relayed as `{fromUserId, toUserId, payload}` to the room; receivers must filter `toUserId`. `media:microphone-updated {roomId, muted}` / `media:camera-updated {roomId, enabled}` → same events with `{userId, ...}`. `screen:start|stop {roomId}` → `screen:presenter-changed {userId|null}`.

## Games

`game:join {roomId, gameType}` · `game:leave {roomId, sessionId}` · `game:start {roomId, sessionId}` (host) · `game:move {roomId, sessionId, move}` · `game:restart` (host) → `game:state` (viewer-safe; drawing word only to drawer via `game:drawer-word`) and `game:finished {session, winner}`.

## Activities

`activity:random-pick {roomId}` → `activity:random-picked {roomId, userId, pickedBy}` · `karaoke:join {roomId, title}` → `karaoke:queue {roomId, queue}` · `karaoke:next {roomId}` → `karaoke:now-playing {roomId, current, queue}` · `karaoke:leave-queue {roomId, index?}` → `karaoke:queue`.

## Social

`notification:new {type,title,body,link,relatedId}` (targeted) · `dm:message {conversationId, message}` (targeted) · `friend:request {id, from}` / `friend:accepted {friendshipId, userId}` (targeted) · `user:presence {userId, online}` (broadcast).
