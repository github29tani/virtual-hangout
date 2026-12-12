# External services & integrations

| Service | Needed for | Config | Without it |
|---|---|---|---|
| **TURN/STUN server** | WebRTC voice/video/screenshare across NATs | `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` | Only STUN (`stun.l.google.com`) is used; calls work on open NATs, may fail behind symmetric NAT |
| **SMTP server** | Password-reset emails | `EMAIL_HOST/PORT/USER/PASSWORD/FROM` | Dev mode returns the reset token in the API response (`devMode: true`) — never enable in production |
| **YouTube IFrame API** | Watch-party playback | none (loaded from youtube.com) | YouTube embeds unavailable offline/blocked networks |
| **Direct media URLs** | HTML5 video/music playback | none | Only publicly reachable mp4/webm/ogg/mp3 URLs work; DRM services (Netflix etc.) are NOT supported and show a truthful error |
| **oEmbed-able sites** | LINK media type | none | Non-embeddable sites render in a sandboxed iframe; sites refusing framing show the URL with an "open externally" fallback |

No paid service is required for local development or testing.
