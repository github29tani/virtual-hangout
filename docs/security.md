# Security notes

- **Passwords**: Argon2id hashes; never returned by the API.
- **Sessions**: JWT access (15 min) + rotating refresh (30 days) in HttpOnly, Secure-in-prod cookies. Socket auth re-validates the user on every connection.
- **Authorization**: enforced server-side — room membership/role checks in services (`roomService.can`, `isMember`), `requireAdmin` on `/admin/*`, ownership checks on message delete and queue removal.
- **Input**: Zod validation on all REST bodies/params/query; chat content is stripped of control characters and rendered as text (React escapes HTML — stored XSS is not possible through chat).
- **Rate limiting**: chat socket messages are rate-limited per user; auth endpoints use the same middleware.
- **Secrets**: TURN credentials and JWT secrets stay server-side; `/webrtc/config` exposes only ICE server URLs (credentials only when a TURN server is configured — treat TURN creds as semi-public like any WebRTC deployment).
- **Privacy**: private-room member lists require membership; user profiles respect visibility settings; reports notify moderators without exposing reporter identity to the reported user.
- **CORS**: explicit origin allowlist (`CLIENT_URL`); credentials enabled.
- **Headers**: Helmet enabled (CSP disabled for the Vite build; tighten for production).
