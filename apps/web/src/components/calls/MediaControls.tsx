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
  const localStream = useRef<MediaStream | null>(null);
  const screenStream = useRef<MediaStream | null>(null);
  const peers = useRef<Map<string, Peer>>(new Map());
  const localVideoRef = useRef<HTMLVideoElement>(null);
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
    peers.current.set(remoteUserId, { userId: remoteUserId, connection: pc });

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        getSocket()?.emit('webrtc:ice-candidate', { roomId, toUserId: remoteUserId, candidate: e.candidate });
      }
    };

    pc.ontrack = (e) => {
      const peer = peers.current.get(remoteUserId);
      if (peer) {
        peer.stream = e.streams[0];
        // Update video element
        const vid = document.getElementById(`peer-video-${remoteUserId}`) as HTMLVideoElement | null;
        if (vid) vid.srcObject = e.streams[0];
      }
    };

    return pc;
  }, [roomId]);

  // Add local tracks to peer connection
  const addLocalTracksToPeer = useCallback((pc: RTCPeerConnection) => {
    if (localStream.current) {
      localStream.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStream.current!);
      });
    }
  }, []);

  // Socket signaling
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const addressedToMe = (toUserId?: string) => !toUserId || toUserId === user?.id;

    const onOffer = async ({ fromUserId, toUserId, payload }: { fromUserId: string; toUserId?: string; payload: RTCSessionDescriptionInit }) => {
      if (!addressedToMe(toUserId)) return;
      const pc = getOrCreatePeer(fromUserId);
      addLocalTracksToPeer(pc);
      await pc.setRemoteDescription(payload);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('webrtc:answer', { roomId, toUserId: fromUserId, answer });
    };

    const onAnswer = async ({ fromUserId, toUserId, payload }: { fromUserId: string; toUserId?: string; payload: RTCSessionDescriptionInit }) => {
      if (!addressedToMe(toUserId)) return;
      const pc = peers.current.get(fromUserId)?.connection;
      if (pc) await pc.setRemoteDescription(payload);
    };

    const onIce = async ({ fromUserId, toUserId, payload }: { fromUserId: string; toUserId?: string; payload: RTCIceCandidateInit }) => {
      if (!addressedToMe(toUserId)) return;
      const pc = peers.current.get(fromUserId)?.connection;
      if (pc) await pc.addIceCandidate(payload);
    };

    const onPeerLeft = ({ userId: leftId }: { userId: string }) => {
      const peer = peers.current.get(leftId);
      if (peer) { peer.connection.close(); peers.current.delete(leftId); }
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
  }, [roomId, user?.id, getOrCreatePeer, addLocalTracksToPeer]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      localStream.current?.getTracks().forEach((t) => t.stop());
      screenStream.current?.getTracks().forEach((t) => t.stop());
      peers.current.forEach((p) => p.connection.close());
      peers.current.clear();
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
        setMicOn(true);
        getSocket()?.emit('media:microphone-updated', { roomId, muted: false });
        // Initiate offers to all existing peers
        for (const member of members) {
          if (member.userId === user?.id) continue;
          const pc = getOrCreatePeer(member.userId);
          addLocalTracksToPeer(pc);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          getSocket()?.emit('webrtc:offer', { roomId, toUserId: member.userId, offer });
        }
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
        localStream.current?.getVideoTracks().forEach((t) => { t.stop(); });
        setCamOn(false);
        if (localVideoRef.current) localVideoRef.current.srcObject = null;
        getSocket()?.emit('media:camera-updated', { roomId, enabled: false });
      } else {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        stream.getVideoTracks().forEach((t) => localStream.current?.addTrack(t));
        if (!localStream.current) localStream.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = localStream.current;
        setCamOn(true);
        getSocket()?.emit('media:camera-updated', { roomId, enabled: true });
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
      } else {
        const stream = await (navigator.mediaDevices as any).getDisplayMedia({ video: true, audio: true });
        screenStream.current = stream;
        stream.getVideoTracks()[0].onended = () => { setScreenOn(false); getSocket()?.emit('screen:stop', { roomId }); };
        setScreenOn(true);
        getSocket()?.emit('screen:start', { roomId });
      }
    } catch (e: any) {
      if (e.name === 'NotAllowedError') setPermError('Screen share permission denied');
      else setPermError(e.message);
    }
  };

  return (
    <div className="flex items-center gap-1">
      {permError && (
        <div className="flex items-center gap-1 text-xs text-error mr-2">
          <AlertCircle size={12} />
          <span>{permError}</span>
        </div>
      )}

      {/* Hidden local video */}
      <video ref={localVideoRef} autoPlay muted playsInline className="hidden" />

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
