import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Crown,
  Shield,
  Users,
  Share2,
  Settings,
  LogOut,
  Lock,
  Globe,
  Video,
  Music,
  Gamepad2,
  Monitor,
  MessageSquare,
  X,
  Copy,
  Check,
} from 'lucide-react';
import { getRoom, getRoomMembers, leaveRoom, createInvitation } from '../services/api.ts';
import { useAuthStore } from '../stores/authStore.ts';
import { useRoomStore } from '../stores/roomStore.ts';
import {
  connectSocket,
  socketJoinRoom,
  socketLeaveRoom,
  onRoomState,
  onRoomMemberJoined,
  onRoomMemberLeft,
  onRoomClosed,
  onRoomHostReassigned,
} from '../services/socket.ts';
import { Skeleton } from '../components/layout/Skeleton.tsx';
import type { Room, RoomMember } from '../types/api.ts';

const ROOM_TYPE_ICONS: Record<Room['type'], React.ReactNode> = {
  WATCH_PARTY: <Video size={14} />,
  MUSIC: <Music size={14} />,
  HANGOUT: <Users size={14} />,
  GAMING: <Gamepad2 size={14} />,
  SCREEN_SHARE: <Monitor size={14} />,
};

function MemberAvatar({ member, isHost }: { member: RoomMember; isHost: boolean }) {
  const initials = member.user.displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative">
        <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-sm font-semibold text-primary overflow-hidden">
          {member.user.avatar ? (
            <img src={member.user.avatar} alt={member.user.displayName} className="w-full h-full object-cover" />
          ) : (
            initials
          )}
        </div>
        {isHost && (
          <span className="absolute -top-1 -right-1 text-warning" title="Host">
            <Crown size={12} />
          </span>
        )}
        {!isHost && member.role === 'MODERATOR' && (
          <span className="absolute -top-1 -right-1 text-primary" title="Moderator">
            <Shield size={12} />
          </span>
        )}
      </div>
      <span className="text-xs text-text-muted max-w-[48px] truncate text-center">
        {member.user.displayName}
      </span>
    </div>
  );
}

function InviteDialog({
  roomId,
  onClose,
}: {
  roomId: string;
  onClose: () => void;
}) {
  const [invitation, setInvitation] = useState<{ code: string; url: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const { invitation: inv } = await createInvitation(roomId, { expiresInHours: 24, maxUses: 10 });
      setInvitation({ code: inv.code, url: `${window.location.origin}/join/${inv.code}` });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create invitation');
    } finally {
      setLoading(false);
    }
  }

  async function copyLink() {
    if (!invitation) return;
    await navigator.clipboard.writeText(invitation.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  useEffect(() => { void generate(); }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-2xl bg-bg-secondary border border-white/10 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-lg">Invite People</h2>
          <button onClick={onClose} className="text-text-muted hover:text-text-main transition-colors">
            <X size={20} />
          </button>
        </div>

        {error && (
          <div className="text-sm text-error mb-3">{error}</div>
        )}

        {loading ? (
          <Skeleton className="h-10 w-full rounded-lg" />
        ) : invitation ? (
          <div className="space-y-3">
            <div>
              <label className="text-xs text-text-muted block mb-1">Invite Link (expires in 24 hours)</label>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={invitation.url}
                  className="flex-1 rounded-lg border border-white/10 bg-card px-3 py-2 text-sm text-text-main text-ellipsis overflow-hidden focus:outline-none"
                />
                <button
                  onClick={copyLink}
                  className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary-soft transition-colors"
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
            <div>
              <label className="text-xs text-text-muted block mb-1">Access Code</label>
              <div className="rounded-lg border border-white/10 bg-card px-3 py-2 font-mono text-lg tracking-widest text-center">
                {invitation.code}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

type PanelTab = 'chat' | 'participants' | 'queue' | 'activities' | 'info';

export function RoomPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { currentRoom, members, setCurrentRoom, setRoomState, addMember, removeMember, updateHostId, clearRoom } =
    useRoomStore();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<PanelTab>('participants');
  const [showInvite, setShowInvite] = useState(false);

  const isHost = currentRoom?.hostId === user?.id;

  const handleLeave = useCallback(async () => {
    if (!roomId) return;
    try {
      await socketLeaveRoom(roomId);
      await leaveRoom(roomId);
    } catch {
      // Best-effort
    }
    clearRoom();
    navigate('/discover');
  }, [roomId, clearRoom, navigate]);

  useEffect(() => {
    if (!roomId || !user) return;

    let mounted = true;

    async function init() {
      try {
        // Load room data
        const { room } = await getRoom(roomId!);
        if (!mounted) return;
        setCurrentRoom(room);

        // Join via REST (creates/reactivates membership)
        // Socket join happens after
        connectSocket();

        const result = await socketJoinRoom(roomId!, undefined);
        if (!mounted) return;
        if (!result.ok) {
          setError(result.error);
        }

        // Also fetch REST members as fallback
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
      } catch (err) {
        if (mounted) setError(err instanceof Error ? err.message : 'Failed to load room');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void init();

    // Socket event listeners
    const unsubs = [
      onRoomState((state) => {
        if (!mounted) return;
        setRoomState(state);
      }),
      onRoomMemberJoined(({ user: joinedUser }) => {
        if (!mounted) return;
        addMember(joinedUser);
      }),
      onRoomMemberLeft(({ userId }) => {
        if (!mounted) return;
        removeMember(userId);
      }),
      onRoomClosed(() => {
        if (!mounted) return;
        navigate('/discover');
      }),
      onRoomHostReassigned(({ newHostId }) => {
        if (!mounted) return;
        updateHostId(newHostId);
      }),
    ];

    return () => {
      mounted = false;
      unsubs.forEach((u) => u());
    };
  }, [roomId, user]);

  if (loading) {
    return (
      <div className="flex flex-col h-[calc(100vh-56px)]">
        <div className="border-b border-white/10 bg-bg-secondary px-4 py-3 flex items-center gap-3">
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
        <button
          onClick={() => navigate('/discover')}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white"
        >
          Browse Rooms
        </button>
      </div>
    );
  }

  const TABS: Array<{ id: PanelTab; label: string; icon: React.ReactNode }> = [
    { id: 'chat', label: 'Chat', icon: <MessageSquare size={15} /> },
    { id: 'participants', label: 'People', icon: <Users size={15} /> },
    { id: 'queue', label: 'Queue', icon: <Music size={15} /> },
    { id: 'activities', label: 'Activities', icon: <Gamepad2 size={15} /> },
    { id: 'info', label: 'Info', icon: <Settings size={15} /> },
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-56px)] overflow-hidden">
      {/* Top nav */}
      <div className="flex-shrink-0 flex items-center justify-between gap-3 border-b border-white/10 bg-bg-secondary px-4 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-primary">{ROOM_TYPE_ICONS[currentRoom.type]}</span>
          <h1 className="font-semibold truncate">{currentRoom.name}</h1>
          <span className="hidden sm:flex items-center gap-1 text-xs text-text-muted">
            {currentRoom.visibility === 'PRIVATE' ? (
              <Lock size={11} />
            ) : (
              <Globe size={11} />
            )}
            {currentRoom.visibility === 'PRIVATE' ? 'Private' : 'Public'}
          </span>
          <span className="hidden sm:flex items-center gap-1 text-xs text-text-muted">
            <Users size={11} />
            {members.length}/{currentRoom.maxParticipants}
          </span>
          {currentRoom.status === 'LOCKED' && (
            <span className="rounded bg-warning/10 text-warning text-xs px-1.5 py-0.5">Locked</span>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => setShowInvite(true)}
            className="hidden sm:flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-sm text-text-muted hover:border-white/20 hover:text-text-main transition-colors"
          >
            <Share2 size={14} />
            Invite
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
      <div className="flex-1 flex overflow-hidden">
        {/* Main stage */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Stage placeholder */}
          <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
            <div className="text-primary/30">
              {ROOM_TYPE_ICONS[currentRoom.type]}
            </div>
            <div>
              <p className="text-text-muted text-sm">
                {currentRoom.type === 'WATCH_PARTY' && 'Watch party player will appear here'}
                {currentRoom.type === 'MUSIC' && 'Music player will appear here'}
                {currentRoom.type === 'GAMING' && 'Games will appear here'}
                {currentRoom.type === 'SCREEN_SHARE' && 'Screen share will appear here'}
                {currentRoom.type === 'HANGOUT' && 'Chat and activities will appear below'}
              </p>
              <p className="text-xs text-text-muted/60 mt-1">Coming in a future update</p>
            </div>
          </div>

          {/* Participant avatars strip */}
          {members.length > 0 && (
            <div className="flex-shrink-0 border-t border-white/10 px-4 py-3 overflow-x-auto">
              <div className="flex gap-3">
                {members.map((m) => (
                  <MemberAvatar key={m.userId} member={m} isHost={m.userId === currentRoom.hostId} />
                ))}
              </div>
            </div>
          )}

          {/* Bottom toolbar */}
          <div className="flex-shrink-0 border-t border-white/10 bg-bg-secondary px-4 py-2 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-text-muted">
              <Users size={13} />
              <span>{members.length} participant{members.length !== 1 ? 's' : ''}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowInvite(true)}
                className="sm:hidden rounded-lg border border-white/10 px-2.5 py-1.5 text-text-muted hover:text-text-main transition-colors"
              >
                <Share2 size={14} />
              </button>
              <button
                onClick={() => setPanelOpen((o) => !o)}
                className="rounded-lg border border-white/10 px-2.5 py-1.5 text-text-muted hover:text-text-main transition-colors"
              >
                <MessageSquare size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Side panel */}
        {panelOpen && (
          <div className="w-72 flex-shrink-0 border-l border-white/10 flex flex-col bg-bg-secondary overflow-hidden">
            {/* Panel tabs */}
            <div className="flex-shrink-0 flex border-b border-white/10 overflow-x-auto">
              {TABS.map(({ id, label, icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`flex-1 flex flex-col items-center gap-0.5 py-2 text-xs transition-colors min-w-0 ${
                    activeTab === id
                      ? 'text-primary border-b-2 border-primary'
                      : 'text-text-muted hover:text-text-main'
                  }`}
                >
                  {icon}
                  <span className="text-[10px] truncate">{label}</span>
                </button>
              ))}
            </div>

            {/* Panel content */}
            <div className="flex-1 overflow-y-auto p-3">
              {activeTab === 'participants' && (
                <div className="space-y-1">
                  {members.map((m) => (
                    <div
                      key={m.userId}
                      className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-white/5 transition-colors"
                    >
                      <div className="relative flex-shrink-0">
                        <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-semibold text-primary overflow-hidden">
                          {m.user.avatar ? (
                            <img src={m.user.avatar} alt={m.user.displayName} className="w-full h-full object-cover" />
                          ) : (
                            m.user.displayName.slice(0, 2).toUpperCase()
                          )}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium truncate">{m.user.displayName}</span>
                          {m.userId === currentRoom.hostId && (
                            <Crown size={11} className="text-warning flex-shrink-0" />
                          )}
                          {m.role === 'MODERATOR' && m.userId !== currentRoom.hostId && (
                            <Shield size={11} className="text-primary flex-shrink-0" />
                          )}
                        </div>
                        <span className="text-xs text-text-muted">@{m.user.username}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'chat' && (
                <div className="flex flex-col h-full items-center justify-center gap-2 py-8">
                  <MessageSquare size={24} className="text-text-muted/40" />
                  <p className="text-xs text-text-muted text-center">Chat coming soon</p>
                </div>
              )}

              {activeTab === 'queue' && (
                <div className="flex flex-col h-full items-center justify-center gap-2 py-8">
                  <Music size={24} className="text-text-muted/40" />
                  <p className="text-xs text-text-muted text-center">Queue coming soon</p>
                </div>
              )}

              {activeTab === 'activities' && (
                <div className="flex flex-col h-full items-center justify-center gap-2 py-8">
                  <Gamepad2 size={24} className="text-text-muted/40" />
                  <p className="text-xs text-text-muted text-center">Activities coming soon</p>
                </div>
              )}

              {activeTab === 'info' && (
                <div className="space-y-3 text-sm">
                  <div>
                    <span className="text-text-muted text-xs">Room name</span>
                    <p className="font-medium">{currentRoom.name}</p>
                  </div>
                  {currentRoom.description && (
                    <div>
                      <span className="text-text-muted text-xs">Description</span>
                      <p className="text-sm">{currentRoom.description}</p>
                    </div>
                  )}
                  <div>
                    <span className="text-text-muted text-xs">Type</span>
                    <p className="capitalize">{currentRoom.type.replace('_', ' ').toLowerCase()}</p>
                  </div>
                  <div>
                    <span className="text-text-muted text-xs">Visibility</span>
                    <p className="capitalize">{currentRoom.visibility.toLowerCase()}</p>
                  </div>
                  <div>
                    <span className="text-text-muted text-xs">Language</span>
                    <p>{currentRoom.language}</p>
                  </div>
                  {isHost && (
                    <div className="pt-2 border-t border-white/10">
                      <button
                        onClick={() => navigate(`/rooms/${roomId}/settings`)}
                        className="w-full flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-text-muted hover:border-white/20 hover:text-text-main transition-colors"
                      >
                        <Settings size={14} />
                        Room Settings
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {showInvite && roomId && (
        <InviteDialog roomId={roomId} onClose={() => setShowInvite(false)} />
      )}
    </div>
  );
}
