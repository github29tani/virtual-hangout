import { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, MicOff, Video, VideoOff, Monitor, MonitorOff, AlertCircle } from 'lucide-react';
import { getSocket } from '../../services/socket.ts';
import { getIceServers } from '../../services/api.ts';
import { useAuthStore } from '../../stores/authStore.ts';

interface Peer {
  userId: string;
  stream?: MediaStream;
  connection: RTCPeerConnection;
}

interface Props {
  roomId: string;
  members: Array<{ userId: string; user: { displayName: string; avatar: string | null } }>;
}

const FALLBACK_ICE: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

export function MediaControls({ roomId, members }: Props) {
  const { user } = useAuthStore();
  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [permError, setPermError] = useState<string | null>(null);
  const [peerStreams, setPeerStreams] = useState<Record<string, MediaStream>>({});
  const [selfStream, setSelfStream] = useState<MediaStream | null>(null);
  const localStream = useRef<MediaStream | null>(null);
  const screenStream = useRef<MediaStream | null>(null);
  const peers = useRef<Map<string, Peer>>(new Map());
  const iceServers = useRef<RTCIceServer[]>(FALLBACK_ICE);

  useEffect(() => {
    getIceServers()
      .then((cfg) => { if (cfg?.iceServers?.length) iceServers.current = cfg.iceServers; })
      .catch(() => {});
  }, []);

  const getOrCreatePeer = useCallback((remoteUserId: string): RTCPeerConnection => {
    const existing = peers.current.get(remoteUserId);
    if (existing) return existing.connection;

    const pc = new RTCPeerConnection({ iceServers: iceServers.current });
    const peer: Peer = { userId: remoteUserId, connection: pc };
    peers.current.set(remoteUserId, peer);

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        getSocket()?.emit('webrtc:ice-candidate', { roomId, toUserId: remoteUserId, candidate: e.candidate });
      }
    };

    pc.ontrack = (e) => {
      if (!peer.stream) peer.stream = new MediaStream();
      peer.stream.addTrack(e.track);
      setPeerStreams((prev) => ({ ...prev, [remoteUserId]: peer.stream! }));
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        peer.stream?.getTracks().forEach((t) => t.stop());
        peers.current.delete(remoteUserId);
        setPeerStreams((prev) => { const n = { ...prev }; delete n[remoteUserId]; return n; });
      }
    };

    return pc;
  }, [roomId]);

  // Push all local tracks (mic/cam/screen) into a peer and (re)negotiate.
  const negotiateWith = useCallback(async (remoteUserId: string) => {
    const pc = getOrCreatePeer(remoteUserId);
    const streams = [localStream.current, screenStream.current].filter(Boolean) as MediaStream[];
    for (const stream of streams) {
      for (const track of stream.getTracks()) {
        const already = pc.getSenders().some((s) => s.track === track);
        if (!already) pc.addTrack(track, stream);
      }
    }
    // Replace stale senders for tracks that were removed (cam/screen off)
    for (const sender of pc.getSenders()) {
      const track = sender.track;
      if (track && !streams.some((s) => s.getTracks().includes(track))) {
        await sender.replaceTrack(null);
      }
    }
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    getSocket()?.emit('webrtc:offer', { roomId, toUserId: remoteUserId, offer });
  }, [roomId, getOrCreatePeer]);

  // Offer/renegotiate with every other member (idempotent — new tracks are
  // pushed inside negotiateWith, so repeat calls are safe).
  const offerToAll = useCallback(async () => {
    for (const m of members) {
      if (m.userId === user?.id) continue;
      try { await negotiateWith(m.userId); } catch { /* peer may be mid-negotiation */ }
    }
  }, [members, user?.id, negotiateWith]);

  // When the member list changes and we already have media, offer to newcomers.
  useEffect(() => {
    const hasMedia = !!(localStream.current || screenStream.current);
    if (!hasMedia) return;
    void offerToAll();
  }, [members, offerToAll]);

  // Socket signaling
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const addressedToMe = (toUserId?: string) => !toUserId || toUserId === user?.id;
    // Impolite peer ignores rollback-needing offers to avoid glare.
    const amIPolite = (fromUserId: string) => (user?.id ?? '') < fromUserId;

    const onOffer = async ({ fromUserId, toUserId, payload }: { fromUserId: string; toUserId?: string; payload: RTCSessionDescriptionInit }) => {
      if (!addressedToMe(toUserId)) return;
      const pc = getOrCreatePeer(fromUserId);
      if (pc.signalingState === 'have-local-offer') {
        if (!amIPolite(fromUserId)) return; // impolite: ignore
        await pc.setLocalDescription({ type: 'rollback' });
      }
      await pc.setRemoteDescription(payload);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('webrtc:answer', { roomId, toUserId: fromUserId, answer });
    };

    const onAnswer = async ({ fromUserId, toUserId, payload }: { fromUserId: string; toUserId?: string; payload: RTCSessionDescriptionInit }) => {
      if (!addressedToMe(toUserId)) return;
      const pc = peers.current.get(fromUserId)?.connection;
      if (pc && pc.signalingState === 'have-local-offer') {
        await pc.setRemoteDescription(payload);
      }
    };

    const onIce = async ({ fromUserId, toUserId, payload }: { fromUserId: string; toUserId?: string; payload: RTCIceCandidateInit }) => {
      if (!addressedToMe(toUserId)) return;
      const pc = peers.current.get(fromUserId)?.connection;
      if (pc) {
        try { await pc.addIceCandidate(payload); } catch { /* candidate arrived early */ }
      }
    };

    const onPeerLeft = ({ userId: leftId }: { userId: string }) => {
      const peer = peers.current.get(leftId);
      if (peer) {
        peer.connection.close();
        peer.stream?.getTracks().forEach((t) => t.stop());
        peers.current.delete(leftId);
        setPeerStreams((prev) => { const n = { ...prev }; delete n[leftId]; return n; });
      }
    };

    socket.on('webrtc:offer', onOffer);
    socket.on('webrtc:answer', onAnswer);
    socket.on('webrtc:ice-candidate', onIce);
    socket.on('webrtc:peer-left', onPeerLeft);

    return () => {
      socket.off('webrtc:offer', onOffer);
      socket.off('webrtc:answer', onAnswer);
      socket.off('webrtc:ice-candidate', onIce);
      socket.off('webrtc:peer-left', onPeerLeft);
    };
  }, [roomId, user?.id, getOrCreatePeer]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      localStream.current?.getTracks().forEach((t) => t.stop());
      screenStream.current?.getTracks().forEach((t) => t.stop());
      peers.current.forEach((p) => { p.connection.close(); p.stream?.getTracks().forEach((t) => t.stop()); });
      peers.current.clear();
      setPeerStreams({});
      setSelfStream(null);
    };
  }, []);

  const toggleMic = async () => {
    setPermError(null);
    try {
      if (micOn) {
        localStream.current?.getAudioTracks().forEach((t) => { t.enabled = false; });
        setMicOn(false);
        getSocket()?.emit('media:microphone-updated', { roomId, muted: true });
      } else {
        if (!localStream.current) {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          localStream.current = stream;
        } else {
          localStream.current.getAudioTracks().forEach((t) => { t.enabled = true; });
        }
        setSelfStream(localStream.current);
        setMicOn(true);
        getSocket()?.emit('media:microphone-updated', { roomId, muted: false });
        await offerToAll();
      }
    } catch (e: any) {
      if (e.name === 'NotAllowedError') setPermError('Microphone permission denied');
      else setPermError(e.message);
    }
  };

  const toggleCam = async () => {
    setPermError(null);
    try {
      if (camOn) {
        localStream.current?.getVideoTracks().forEach((t) => t.stop());
        localStream.current?.removeTrack(localStream.current.getVideoTracks()[0]);
        setCamOn(false);
        setSelfStream(localStream.current);
        getSocket()?.emit('media:camera-updated', { roomId, enabled: false });
        await offerToAll();
      } else {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (!localStream.current) localStream.current = new MediaStream();
        stream.getVideoTracks().forEach((t) => localStream.current!.addTrack(t));
        setSelfStream(localStream.current);
        setCamOn(true);
        getSocket()?.emit('media:camera-updated', { roomId, enabled: true });
        await offerToAll();
      }
    } catch (e: any) {
      if (e.name === 'NotAllowedError') setPermError('Camera permission denied');
      else setPermError(e.message);
    }
  };

  const toggleScreen = async () => {
    setPermError(null);
    try {
      if (screenOn) {
        screenStream.current?.getTracks().forEach((t) => t.stop());
        screenStream.current = null;
        setScreenOn(false);
        getSocket()?.emit('screen:stop', { roomId });
        await offerToAll();
      } else {
        const stream = await (navigator.mediaDevices as any).getDisplayMedia({ video: true });
        screenStream.current = stream;
        stream.getVideoTracks()[0].onended = () => {
          screenStream.current = null;
          setScreenOn(false);
          getSocket()?.emit('screen:stop', { roomId });
          void offerToAll();
        };
        setScreenOn(true);
        getSocket()?.emit('screen:start', { roomId });
        await offerToAll();
      }
    } catch (e: any) {
      if (e.name === 'NotAllowedError') setPermError('Screen share permission denied');
      else setPermError(e.message);
    }
  };

  const peerEntries = Object.entries(peerStreams);
  const showSelf = camOn && !!selfStream?.getVideoTracks().length;

  return (
    <div className="flex items-center gap-1">
      {permError && (
        <div className="flex items-center gap-1 text-xs text-error mr-2">
          <AlertCircle size={12} />
          <span>{permError}</span>
        </div>
      )}

      {/* Self + peer video tiles */}
      {(showSelf || peerEntries.length > 0) && (
        <div className="fixed top-14 right-4 z-40 flex gap-2">
          {peerEntries.map(([pid, stream]) => (
            <video
              key={pid}
              autoPlay
              playsInline
              ref={(el) => { if (el && el.srcObject !== stream) el.srcObject = stream; }}
              className="w-40 aspect-video rounded-lg bg-black object-cover border border-white/10"
            />
          ))}
          {showSelf && (
            <video
              autoPlay
              playsInline
              muted
              ref={(el) => { if (el && el.srcObject !== selfStream) el.srcObject = selfStream; }}
              className="w-40 aspect-video rounded-lg bg-black object-cover border border-primary/40"
            />
          )}
        </div>
      )}

      <button
        onClick={toggleMic}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-all ${
          micOn
            ? 'bg-primary/10 border-primary/40 text-primary hover:bg-primary/20'
            : 'bg-bg-secondary border-white/10 text-text-muted hover:border-white/20 hover:text-text-main'
        }`}
        title={micOn ? 'Mute microphone' : 'Unmute microphone'}
      >
        {micOn ? <Mic size={15} /> : <MicOff size={15} />}
        <span className="hidden sm:inline">{micOn ? 'Mute' : 'Mic'}</span>
      </button>

      <button
        onClick={toggleCam}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-all ${
          camOn
            ? 'bg-primary/10 border-primary/40 text-primary hover:bg-primary/20'
            : 'bg-bg-secondary border-white/10 text-text-muted hover:border-white/20 hover:text-text-main'
        }`}
        title={camOn ? 'Turn off camera' : 'Turn on camera'}
      >
        {camOn ? <Video size={15} /> : <VideoOff size={15} />}
        <span className="hidden sm:inline">{camOn ? 'Cam Off' : 'Camera'}</span>
      </button>

      <button
        onClick={toggleScreen}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-all ${
          screenOn
            ? 'bg-accent-secondary/10 border-accent-secondary/40 text-accent-secondary hover:bg-accent-secondary/20'
            : 'bg-bg-secondary border-white/10 text-text-muted hover:border-white/20 hover:text-text-main'
        }`}
        title={screenOn ? 'Stop sharing' : 'Share screen'}
      >
        {screenOn ? <MonitorOff size={15} /> : <Monitor size={15} />}
        <span className="hidden sm:inline">{screenOn ? 'Stop Share' : 'Share'}</span>
      </button>
    </div>
  );
}
