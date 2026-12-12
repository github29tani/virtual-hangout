import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Crown, Shield, Users, Share2, Settings, LogOut,
  Lock, Globe, Video, Music, Gamepad2, Monitor,
  MessageSquare, X, Copy, Check, ListVideo,
  BarChart3, Dices,
} from 'lucide-react';
import { getRoom, getRoomMembers, leaveRoom, createInvitation, apiUrl } from '../services/api.ts';
import { useAuthStore } from '../stores/authStore.ts';
import { useRoomStore } from '../stores/roomStore.ts';
import {
  connectSocket, getSocket,
  socketJoinRoom, socketLeaveRoom,
  onRoomState, onRoomMemberJoined, onRoomMemberLeft,
  onRoomClosed, onRoomHostReassigned,
} from '../services/socket.ts';
import { Skeleton } from '../components/layout/Skeleton.tsx';
import { ChatPanel } from '../components/chat/ChatPanel.tsx';
import { VideoPlayer } from '../components/video/VideoPlayer.tsx';
import { QueuePanel } from '../components/rooms/QueuePanel.tsx';
import { GamePanel } from '../components/games/GamePanel.tsx';
import { MediaControls } from '../components/calls/MediaControls.tsx';
import { PollPanel } from '../components/rooms/PollPanel.tsx';
import { ActivityPanel } from '../components/rooms/ActivityPanel.tsx';
import { ParticipantsPanel } from '../components/rooms/ParticipantsPanel.tsx';
import type { Room, RoomMember } from '../types/api.ts';

type PanelTab = 'chat' | 'participants' | 'queue' | 'games' | 'polls' | 'activities' | 'info';

const ROOM_TYPE_ICONS: Record<Room['type'], React.ReactNode> = {
  WATCH_PARTY: <Video size={14} />,
  MUSIC: <Music size={14} />,
  HANGOUT: <Users size={14} />,
  GAMING: <Gamepad2 size={14} />,
  SCREEN_SHARE: <Monitor size={14} />,
};

function MemberAvatar({ member, isHost }: { member: RoomMember; isHost: boolean }) {
  const initials = member.user.displayName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative">
        <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-sm font-semibold text-primary overflow-hidden">
          {member.user.avatar ? (
            <img src={member.user.avatar} alt={member.user.displayName} className="w-full h-full object-cover" />
          ) : initials}
        </div>
        {isHost && <span className="absolute -top-1 -right-1 text-yellow-400"><Crown size={12} /></span>}
        {!isHost && member.role === 'MODERATOR' && <span className="absolute -top-1 -right-1 text-primary"><Shield size={12} /></span>}
      </div>
      <span className="text-xs text-text-muted max-w-[48px] truncate">{member.user.displayName}</span>
    </div>
  );
}

export default function RoomPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { setCurrentRoom, setRoomState, setMembers, addMember, removeMember, updateHostId, members, currentRoom } = useRoomStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PanelTab>('chat');
  const [panelOpen, setPanelOpen] = useState(() => window.innerWidth >= 640);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [playbackState, setPlaybackState] = useState<any>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isHost = currentRoom?.hostId === user?.id;
  const myMember = members.find((m) => m.userId === user?.id);
  const myRole = myMember?.role ?? null;
  const isMod = isHost || myRole === 'MODERATOR';
  const canControlPlayback = isHost || myRole === 'MODERATOR' || (currentRoom as any)?.allowParticipantPlaybackControl === true;

  // Load room, join socket
  useEffect(() => {
    if (!user || !roomId) return;
    let mounted = true;

    async function init() {
      try {
        const { room } = await getRoom(roomId!);
        if (!mounted) return;
        setCurrentRoom(room);

        connectSocket();
        const result = await socketJoinRoom(roomId!, undefined);
        if (!mounted) return;
        if (!result.ok) { setError(result.error); return; }

        const { members: m } = await getRoomMembers(roomId!);
        if (!mounted) return;
        setRoomState({
          roomId: roomId!,
          name: room.name,
          type: room.type,
          visibility: room.visibility,
          status: room.status,
          hostId: room.hostId,
          maxParticipants: room.maxParticipants,
          members: m,
        });

        // Fetch playback state
        const pbRes = await fetch(apiUrl(`/rooms/${roomId}/playback`), { credentials: 'include' });
        const pbData = await pbRes.json();
        if (mounted && pbData.success) setPlaybackState(pbData.data);

      } catch (err) {
        if (mounted) setError(err instanceof Error ? err.message : 'Failed to load room');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void init();

    const unsubs = [
      onRoomState((state) => { if (mounted) setRoomState(state); }),
      onRoomMemberJoined(({ user: u }) => { if (mounted) addMember(u); }),
      onRoomMemberLeft(({ userId }) => { if (mounted) removeMember(userId); }),
      onRoomClosed(() => { if (mounted) navigate('/discover'); }),
      onRoomHostReassigned(({ newHostId }) => { if (mounted) updateHostId(newHostId); }),
    ];

    // Cancel any pending unmount-leave (StrictMode remounts effects in dev).
    if (leaveTimer.current) { clearTimeout(leaveTimer.current); leaveTimer.current = null; }

    // Re-join the room channel after a socket reconnect — the server marks
    // memberships LEFT on disconnect, and joinRoom reactivates them.
    const socket = getSocket();
    const rejoin = () => { void socketJoinRoom(roomId!).catch(() => {}); };
    socket.on('connect', rejoin);

    return () => {
      mounted = false;
      unsubs.forEach((u) => u());
      socket.off('connect', rejoin);
      // Debounce the leave: React StrictMode runs cleanup+setup back-to-back
      // in dev, and an immediate leave would close a solo room server-side.
      leaveTimer.current = setTimeout(() => {
        leaveTimer.current = null;
        socketLeaveRoom(roomId!).catch(() => {});
      }, 500);
    };
  }, [roomId, user]);

  const handleLeave = async () => {
    try {
      await leaveRoom(roomId!);
      await socketLeaveRoom(roomId!);
    } finally {
      navigate('/dashboard');
    }
  };

  const handleInvite = async () => {
    setShowInvite(true);
    if (!inviteCode) {
      const res = await createInvitation(roomId!, {});
      setInviteCode(res.invitation?.code ?? '');
    }
  };

  const copyInvite = () => {
    const url = `${window.location.origin}/join/${inviteCode}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const TABS: Array<{ id: PanelTab; label: string; icon: React.ReactNode }> = [
    { id: 'chat', label: 'Chat', icon: <MessageSquare size={15} /> },
    { id: 'participants', label: 'People', icon: <Users size={15} /> },
    { id: 'queue', label: 'Queue', icon: <ListVideo size={15} /> },
    { id: 'games', label: 'Games', icon: <Gamepad2 size={15} /> },
    { id: 'polls', label: 'Polls', icon: <BarChart3 size={15} /> },
    { id: 'activities', label: 'Activities', icon: <Dices size={15} /> },
    { id: 'info', label: 'Info', icon: <Globe size={15} /> },
  ];

  if (loading) {
    return (
      <div className="flex flex-col h-[calc(100vh-56px)]">
        <div className="border-b border-white/10 bg-bg-secondary px-4 py-3">
          <Skeleton className="h-5 w-48" />
        </div>
        <div className="flex-1 flex items-center justify-center">
          <Skeleton className="h-24 w-96" />
        </div>
      </div>
    );
  }

  if (error || !currentRoom) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-56px)] gap-4">
        <p className="text-error">{error ?? 'Room not found'}</p>
        <button onClick={() => navigate('/discover')} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">
          Browse Rooms
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-56px)] overflow-hidden">
      {/* Top nav */}
      <div className="flex-shrink-0 flex items-center justify-between gap-3 border-b border-white/10 bg-bg-secondary px-4 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-primary">{ROOM_TYPE_ICONS[currentRoom.type]}</span>
          <h1 className="font-semibold truncate">{currentRoom.name}</h1>
          <span className="hidden sm:flex items-center gap-1 text-xs text-text-muted">
            {currentRoom.visibility === 'PRIVATE' ? <Lock size={11} /> : <Globe size={11} />}
            {currentRoom.visibility}
          </span>
          <span className="hidden sm:flex items-center gap-1 text-xs text-text-muted">
            <Users size={11} /> {members.length}/{currentRoom.maxParticipants}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Media controls */}
          <MediaControls roomId={roomId!} members={members} />

          <button
            onClick={handleInvite}
            className="hidden md:flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-sm text-text-muted hover:border-white/20 hover:text-text-main transition-colors"
          >
            <Share2 size={14} /> Invite
          </button>

          {isHost && (
            <button
              onClick={() => navigate(`/rooms/${roomId}/settings`)}
              className="rounded-lg border border-white/10 px-2 py-1.5 text-text-muted hover:text-text-main transition-colors"
            >
              <Settings size={15} />
            </button>
          )}

          <button
            onClick={handleLeave}
            className="flex items-center gap-1.5 rounded-lg bg-error/10 border border-error/20 px-3 py-1.5 text-sm text-error hover:bg-error/20 transition-colors"
          >
            <LogOut size={14} />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Main stage */}
        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          {/* Stage content */}
          <div className="flex-1 overflow-hidden">
            {(currentRoom.type === 'WATCH_PARTY' || currentRoom.type === 'MUSIC' || currentRoom.type === 'SCREEN_SHARE') ? (
              <VideoPlayer
                roomId={roomId!}
                isHost={isHost}
                canControl={canControlPlayback}
                initialState={playbackState}
              />
            ) : currentRoom.type === 'GAMING' ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center text-text-muted">
                  <Gamepad2 size={40} className="mx-auto mb-3 opacity-30" />
                  <p>Open the Games tab →</p>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="text-center text-text-muted">
                  <Users size={40} className="mx-auto mb-3 opacity-30" />
                  <p className="font-medium text-text-main">Hangout Room</p>
                  <p className="text-sm mt-1">Chat and hang out with everyone</p>
                </div>
              </div>
            )}
          </div>

          {/* Participant strip */}
          {members.length > 0 && (
            <div className="flex-shrink-0 border-t border-white/10 px-4 py-3 overflow-x-auto bg-bg-secondary/50">
              <div className="flex gap-3">
                {members.map((m) => (
                  <MemberAvatar key={m.userId} member={m} isHost={m.userId === currentRoom.hostId} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Side panel — overlay drawer on mobile, sidebar on sm+ */}
        {panelOpen && (
          <>
            <div
              className="fixed inset-0 bg-black/50 z-20 sm:hidden"
              onClick={() => setPanelOpen(false)}
            />
            <div className="absolute inset-y-0 right-0 z-30 flex w-[85vw] max-w-sm flex-shrink-0 flex-col border-l border-white/10 bg-bg-secondary shadow-2xl sm:static sm:z-auto sm:w-80 sm:max-w-none sm:shadow-none">
            {/* Panel tabs */}
            <div className="flex-shrink-0 flex border-b border-white/10 overflow-x-auto">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 flex flex-col items-center gap-0.5 py-2 px-1 text-xs font-medium transition-colors min-w-[52px] ${
                    activeTab === tab.id
                      ? 'text-primary border-b-2 border-primary'
                      : 'text-text-muted hover:text-text-main'
                  }`}
                >
                  {tab.icon}
                  <span className="hidden sm:block">{tab.label}</span>
                </button>
              ))}
              <button
                onClick={() => setPanelOpen(false)}
                className="px-2 text-text-muted hover:text-text-main"
              >
                <X size={15} />
              </button>
            </div>

            {/* Panel content */}
            <div className="flex-1 overflow-hidden min-h-0">
              {activeTab === 'chat' && <ChatPanel roomId={roomId!} />}
              {activeTab === 'participants' && (
                <ParticipantsPanel
                  roomId={roomId!}
                  members={members}
                  hostId={currentRoom.hostId}
                  myRole={myRole}
                  myUserId={user?.id}
                  isHost={isHost}
                  isMod={isMod}
                  onChanged={() => { void getRoomMembers(roomId!).then((r) => setMembers(r.members)).catch(() => {}); }}
                />
              )}
              {activeTab === 'queue' && (
                <QueuePanel roomId={roomId!} canControl={canControlPlayback} />
              )}
              {activeTab === 'games' && (
                <GamePanel roomId={roomId!} isHost={isHost} />
              )}
              {activeTab === 'polls' && (
                <PollPanel roomId={roomId!} isHostOrMod={isMod} />
              )}
              {activeTab === 'activities' && (
                <ActivityPanel roomId={roomId!} members={members} />
              )}
              {activeTab === 'info' && (
                <div className="p-4 space-y-3 overflow-y-auto h-full">
                  <div>
                    <p className="text-xs text-text-muted uppercase tracking-wider mb-1">Room</p>
                    <p className="font-medium">{currentRoom.name}</p>
                    {currentRoom.description && <p className="text-sm text-text-muted mt-1">{currentRoom.description}</p>}
                  </div>
                  <div>
                    <p className="text-xs text-text-muted uppercase tracking-wider mb-1">Type</p>
                    <p className="text-sm">{currentRoom.type.replace('_', ' ')}</p>
                  </div>
                  <div>
                    <p className="text-xs text-text-muted uppercase tracking-wider mb-1">Visibility</p>
                    <p className="text-sm">{currentRoom.visibility}</p>
                  </div>
                  <div>
                    <p className="text-xs text-text-muted uppercase tracking-wider mb-1">Capacity</p>
                    <p className="text-sm">{members.length} / {currentRoom.maxParticipants}</p>
                  </div>
                  <button onClick={handleInvite} className="w-full flex items-center justify-center gap-2 bg-primary/10 border border-primary/30 text-primary rounded-xl py-2 text-sm font-medium hover:bg-primary/20 transition-colors">
                    <Share2 size={14} /> Invite People
                  </button>
                </div>
              )}
            </div>
          </div>
          </>
        )}

        {/* Panel toggle (when closed) */}
        {!panelOpen && (
          <button
            onClick={() => setPanelOpen(true)}
            className="flex-shrink-0 w-8 border-l border-white/10 flex items-center justify-center hover:bg-white/5 transition-colors"
          >
            <MessageSquare size={16} className="text-text-muted" />
          </button>
        )}
      </div>

      {/* Invite modal */}
      {showInvite && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-bg-card border border-white/10 rounded-2xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Invite to Room</h3>
              <button onClick={() => setShowInvite(false)}><X size={18} className="text-text-muted" /></button>
            </div>
            <p className="text-sm text-text-muted mb-3">Share this link with friends:</p>
            <div className="flex gap-2">
              <input
                readOnly
                value={inviteCode ? `${window.location.origin}/join/${inviteCode}` : 'Generating...'}
                className="flex-1 bg-bg-secondary rounded-lg px-3 py-2 text-sm text-text-muted border border-white/10 outline-none"
              />
              <button
                onClick={copyInvite}
                className="flex items-center gap-1.5 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/80 transition-colors"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
