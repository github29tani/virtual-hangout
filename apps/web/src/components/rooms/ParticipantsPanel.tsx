import { useState } from 'react';
import { Crown, Shield, UserX, Ban, Mic, ShieldCheck, ShieldOff, Flag } from 'lucide-react';
import { moderateMember, updateMemberRole, transferHost, createReport } from '../../services/api.ts';
import { useToast } from '../layout/Toast.tsx';
import type { RoomMember, MemberRole } from '../../types/api.ts';

interface Props {
  roomId: string;
  members: RoomMember[];
  hostId: string;
  myRole: MemberRole | null;
  myUserId: string | undefined;
  isHost: boolean;
  isMod: boolean;
  onChanged?: () => void;
}

export function ParticipantsPanel({ roomId, members, hostId, myRole, myUserId, isHost, isMod, onChanged }: Props) {
  const { toast } = useToast();
  const [menuFor, setMenuFor] = useState<string | null>(null);

  const canModerate = isHost || isMod;

  const act = async (userId: string, action: 'REMOVE' | 'BAN' | 'MUTE' | 'UNMUTE', reason?: string) => {
    try {
      await moderateMember(roomId, userId, action, reason);
      toast(`Member ${action.toLowerCase()}d`, 'success');
      setMenuFor(null);
      onChanged?.();
    } catch (e: any) {
      toast(e.message ?? 'Moderation failed', 'error');
    }
  };

  const setRole = async (userId: string, role: MemberRole) => {
    try {
      await updateMemberRole(roomId, userId, role);
      toast('Role updated', 'success');
      setMenuFor(null);
      onChanged?.();
    } catch (e: any) {
      toast(e.message ?? 'Failed to update role', 'error');
    }
  };

  const transfer = async (userId: string) => {
    try {
      await transferHost(roomId, userId);
      toast('Host transferred', 'success');
      setMenuFor(null);
      onChanged?.();
    } catch (e: any) {
      toast(e.message ?? 'Transfer failed', 'error');
    }
  };

  const report = async (userId: string) => {
    const reason = window.prompt('Reason for reporting this user:');
    if (!reason) return;
    try {
      await createReport({ reportedUserId: userId, reportedRoomId: roomId, reason });
      toast('Report submitted', 'success');
      setMenuFor(null);
    } catch (e: any) {
      toast(e.message ?? 'Report failed', 'error');
    }
  };

  return (
    <div className="p-3 space-y-2 overflow-y-auto h-full">
      {members.map((m) => {
        const isSelf = m.userId === myUserId;
        const isTargetHost = m.userId === hostId;
        const open = menuFor === m.userId;
        return (
          <div key={m.userId} className="relative">
            <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-bg-card transition-colors">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-semibold text-primary overflow-hidden flex-shrink-0">
                {m.user.avatar ? <img src={m.user.avatar} alt="" className="w-full h-full object-cover" /> : m.user.displayName.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate flex items-center gap-1">
                  {m.user.displayName}
                </p>
                <p className="text-xs text-text-muted">@{m.user.username}</p>
              </div>
              {isTargetHost && <Crown size={14} className="text-yellow-400 flex-shrink-0" />}
              {m.role === 'MODERATOR' && !isTargetHost && <Shield size={14} className="text-primary flex-shrink-0" />}
              {!isSelf && (
                <button
                  onClick={() => setMenuFor(open ? null : m.userId)}
                  className="text-text-muted hover:text-text-main px-1"
                  title="Actions"
                >
                  ⋯
                </button>
              )}
            </div>

            {open && !isSelf && (
              <div className="absolute right-2 top-10 z-10 w-44 bg-bg-card border border-white/10 rounded-xl shadow-xl py-1 text-sm">
                {canModerate && !isTargetHost && (
                  <>
                    <button onClick={() => act(m.userId, 'MUTE')} className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 text-left">
                      <Mic size={13} /> Mute
                    </button>
                    <button onClick={() => act(m.userId, 'UNMUTE')} className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 text-left">
                      <Mic size={13} /> Unmute
                    </button>
                    <button onClick={() => act(m.userId, 'REMOVE')} className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 text-left text-warning">
                      <UserX size={13} /> Remove
                    </button>
                    <button onClick={() => { const r = window.prompt('Ban reason (optional):'); void act(m.userId, 'BAN', r ?? undefined); }} className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 text-left text-error">
                      <Ban size={13} /> Ban
                    </button>
                    <div className="border-t border-white/10 my-1" />
                    {m.role !== 'MODERATOR' ? (
                      <button onClick={() => setRole(m.userId, 'MODERATOR')} className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 text-left">
                        <ShieldCheck size={13} /> Make moderator
                      </button>
                    ) : (
                      <button onClick={() => setRole(m.userId, 'MEMBER')} className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 text-left">
                        <ShieldOff size={13} /> Remove moderator
                      </button>
                    )}
                  </>
                )}
                {isHost && !isTargetHost && (
                  <button onClick={() => transfer(m.userId)} className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 text-left">
                    <Crown size={13} /> Transfer host
                  </button>
                )}
                <button onClick={() => report(m.userId)} className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 text-left text-error">
                  <Flag size={13} /> Report
                </button>
                <button onClick={() => setMenuFor(null)} className="w-full text-center text-xs text-text-muted py-1">Close</button>
              </div>
            )}
          </div>
        );
      })}
      {void myRole}
    </div>
  );
}
