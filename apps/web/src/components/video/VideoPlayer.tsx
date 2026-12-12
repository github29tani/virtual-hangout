import { useEffect, useRef, useState, useCallback } from 'react';
import { Play, Pause, Volume2, VolumeX, Maximize, SkipForward, AlertCircle, ExternalLink } from 'lucide-react';
import { getSocket } from '../../services/socket.ts';

interface PlaybackState {
  mediaUrl: string | null;
  mediaType: string | null;
  mediaTitle: string | null;
  currentTime: number;
  isPlaying: boolean;
  volume: number;
  playbackRate: number;
}

interface Props {
  roomId: string;
  isHost: boolean;
  canControl: boolean;
  initialState?: PlaybackState | null;
}

function getYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&?/\s]{11})/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

export function VideoPlayer({ roomId, canControl, initialState }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const ytPlayerRef = useRef<any>(null);
  const ytReadyRef = useRef(false);
  const [state, setState] = useState<PlaybackState>({
    mediaUrl: initialState?.mediaUrl ?? null,
    mediaType: initialState?.mediaType ?? null,
    mediaTitle: initialState?.mediaTitle ?? null,
    currentTime: initialState?.currentTime ?? 0,
    isPlaying: initialState?.isPlaying ?? false,
    volume: initialState?.volume ?? 100,
    playbackRate: initialState?.playbackRate ?? 1,
  });
  const [localVolume, setLocalVolume] = useState(100);
  const [muted, setMuted] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const lastServerState = useRef<PlaybackState | null>(initialState ?? null);
  const isSeeking = useRef(false);

  const ytId = state.mediaUrl ? getYouTubeId(state.mediaUrl) : null;
  const isYouTube = !!ytId;
  const isDirect = !isYouTube && !!state.mediaUrl && state.mediaType !== 'LINK';
  const isLink = state.mediaType === 'LINK' && !!state.mediaUrl;

  // Load YouTube IFrame API
  useEffect(() => {
    if (!isYouTube) return;
    if ((window as any).YT) { initYTPlayer(); return; }
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(script);
    (window as any).onYouTubeIframeAPIReady = initYTPlayer;
    return () => { script.remove(); };
  }, [isYouTube, ytId]);

  function initYTPlayer() {
    if (!ytId) return;
    if (ytPlayerRef.current) {
      ytPlayerRef.current.loadVideoById(ytId, state.currentTime);
      return;
    }
    ytPlayerRef.current = new (window as any).YT.Player('yt-player', {
      videoId: ytId,
      playerVars: { autoplay: 0, controls: 0, rel: 0, modestbranding: 1 },
      events: {
        onReady: (e: any) => {
          ytReadyRef.current = true;
          e.target.seekTo(state.currentTime);
          if (state.isPlaying) e.target.playVideo();
        },
        onStateChange: (e: any) => {
          // YT.PlayerState.ENDED = 0
          if (e.data === 0) {
            getSocket()?.emit('playback:ended', { roomId });
          }
        },
      },
    });
  }

  // Sync to server state
  const applyServerState = useCallback((s: PlaybackState) => {
    setState(s);
    lastServerState.current = s;

    if (isYouTube && ytPlayerRef.current && ytReadyRef.current) {
      const drift = Math.abs((ytPlayerRef.current.getCurrentTime?.() ?? 0) - s.currentTime);
      if (drift > 1.5 && !isSeeking.current) ytPlayerRef.current.seekTo(s.currentTime, true);
      if (s.isPlaying) ytPlayerRef.current.playVideo?.();
      else ytPlayerRef.current.pauseVideo?.();
    }

    if (isDirect && videoRef.current) {
      const vid = videoRef.current;
      const drift = Math.abs(vid.currentTime - s.currentTime);
      if (drift > 1.5 && !isSeeking.current) vid.currentTime = s.currentTime;
      if (s.isPlaying && vid.paused) vid.play().catch(() => {});
      else if (!s.isPlaying && !vid.paused) vid.pause();
    }
  }, [isYouTube, isDirect]);

  // Socket events
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    // Request current state when joining
    socket.emit('playback:request-state', { roomId }, (res: any) => {
      if (res?.ok && res.state?.mediaUrl) applyServerState(res.state);
    });

    const onState = (s: PlaybackState) => applyServerState(s);
    const onSourceChanged = (s: PlaybackState) => applyServerState(s);

    socket.on('playback:state', onState);
    socket.on('playback:source-changed', onSourceChanged);

    return () => {
      socket.off('playback:state', onState);
      socket.off('playback:source-changed', onSourceChanged);
    };
  }, [roomId, applyServerState]);

  const emitPlay = () => getSocket()?.emit('playback:play', { roomId });
  const emitPause = () => getSocket()?.emit('playback:pause', { roomId });
  const emitSeek = (t: number) => getSocket()?.emit('playback:seek', { roomId, currentTime: t });

  const handlePlayPause = () => {
    if (!canControl) return;
    if (state.isPlaying) emitPause(); else emitPlay();
  };

  const handleLoadUrl = () => {
    const url = urlInput.trim();
    if (!url) return;
    setError(null);
    const socket = getSocket();
    if (!socket) return;
    const type = getYouTubeId(url) ? 'VIDEO' : url.match(/\.(mp4|webm|ogg|mp3|wav)(\?|$)/i) ? 'VIDEO' : 'LINK';
    socket.emit('playback:source-changed', {
      roomId,
      mediaUrl: url,
      mediaType: type,
      mediaTitle: 'Shared video',
    });
    setUrlInput('');
  };

  const progress = (() => {
    if (isDirect && videoRef.current?.duration) {
      return (videoRef.current.currentTime / videoRef.current.duration) * 100;
    }
    return 0;
  })();

  return (
    <div className="flex flex-col h-full bg-black">
      {/* Player area */}
      <div className="flex-1 flex items-center justify-center relative">
        {!state.mediaUrl ? (
          // Empty state
          <div className="flex flex-col items-center gap-4 text-center p-8">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <Play size={28} className="text-primary ml-1" />
            </div>
            <div>
              <p className="text-text-main font-semibold">No video loaded</p>
              <p className="text-text-muted text-sm mt-1">
                {canControl ? 'Paste a YouTube or direct video URL below to start watching' : 'Waiting for the host to start a video'}
              </p>
            </div>
          </div>
        ) : isYouTube ? (
          <div id="yt-player" className="w-full h-full" />
        ) : isLink ? (
          <>
            <iframe
              src={state.mediaUrl!}
              title={state.mediaTitle ?? 'Shared link'}
              className="w-full h-full border-0"
              sandbox="allow-scripts allow-same-origin allow-presentation"
              allow="autoplay; encrypted-media; picture-in-picture"
            />
            <a
              href={state.mediaUrl!}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute top-3 right-3 z-10 flex items-center gap-1.5 bg-black/70 hover:bg-black/90 text-white text-xs font-medium px-3 py-1.5 rounded-full backdrop-blur transition-colors"
              title="This site may block embedding — open it in a new tab instead"
            >
              <ExternalLink size={12} />
              Open in new tab
            </a>
          </>
        ) : (
          <video
            ref={videoRef}
            src={state.mediaUrl}
            className="w-full h-full object-contain"
            muted={muted}
            onEnded={() => getSocket()?.emit('playback:ended', { roomId })}
            onError={() => setError('Failed to load video. Check the URL.')}
          />
        )}

        {error && (
          <div className="absolute bottom-16 left-4 right-4 bg-error/20 border border-error/40 rounded-lg p-3 flex items-center gap-2 text-sm text-error">
            <AlertCircle size={16} />
            {error}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex-shrink-0 bg-gradient-to-t from-black/90 to-transparent p-3">
        {/* Title */}
        {state.mediaTitle && (
          <p className="text-sm font-medium text-white mb-2 truncate">{state.mediaTitle}</p>
        )}

        {/* Progress bar (direct video only) */}
        {isDirect && videoRef.current?.duration ? (
          <div
            className="w-full h-1 bg-white/20 rounded mb-3 cursor-pointer"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = (e.clientX - rect.left) / rect.width;
              const t = pct * (videoRef.current?.duration ?? 0);
              emitSeek(t);
            }}
          >
            <div className="h-full bg-primary rounded" style={{ width: `${progress}%` }} />
          </div>
        ) : null}

        {/* Buttons */}
        <div className="flex items-center gap-3">
          {canControl && (
            <button onClick={handlePlayPause} className="text-white hover:text-primary transition-colors">
              {state.isPlaying ? <Pause size={20} /> : <Play size={20} />}
            </button>
          )}

          <button onClick={() => setMuted((p) => !p)} className="text-white/70 hover:text-white transition-colors">
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>

          <input
            type="range" min={0} max={100} value={localVolume}
            onChange={(e) => setLocalVolume(Number(e.target.value))}
            className="w-20 accent-primary"
          />

          <div className="flex-1" />

          {canControl && (
            <button onClick={() => getSocket()?.emit('playback:ended', { roomId })} className="text-white/50 hover:text-white transition-colors" title="Skip">
              <SkipForward size={18} />
            </button>
          )}

          <button
            onClick={() => document.fullscreenElement ? document.exitFullscreen() : document.getElementById('yt-player')?.requestFullscreen()}
            className="text-white/70 hover:text-white transition-colors"
          >
            <Maximize size={18} />
          </button>
        </div>

        {/* URL input (host/controller only) */}
        {canControl && (
          <div className="mt-3 flex gap-2">
            <input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLoadUrl()}
              placeholder="YouTube, video/audio URL, or any link to embed..."
              className="flex-1 bg-white/10 text-white placeholder-white/40 rounded-lg px-3 py-1.5 text-sm outline-none border border-white/10 focus:border-primary/50"
            />
            <button
              onClick={handleLoadUrl}
              className="bg-primary text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-primary/80 transition-colors"
            >
              Load
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
