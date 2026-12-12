import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { LogIn, Lock } from 'lucide-react';
import { resolveInviteCode, joinByCode } from '../services/api.ts';
import { joinRoom } from '../services/api.ts';
import { useAuthStore } from '../stores/authStore.ts';
import { Skeleton } from '../components/layout/Skeleton.tsx';
import type { Room } from '../types/api.ts';

/**
 * /join/:code — Resolve an invitation code and join the room.
 * Also handles password prompt if needed.
 */
export function JoinRoom() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [needsPassword, setNeedsPassword] = useState(false);

  useEffect(() => {
    if (!code) return;
    resolveInviteCode(code)
      .then(({ room: r }) => setRoom(r))
      .catch((err) => setError(err instanceof Error ? err.message : 'Invalid invite link'))
      .finally(() => setLoading(false));
  }, [code]);

  async function handleJoin() {
    if (!room || !code) return;
    setJoining(true);
    setError(null);
    try {
      if (code.length > 0) {
        // Join via invitation code
        await joinByCode(code, room.hasPassword ? password : undefined);
      } else {
        await joinRoom(room.id, { password: room.hasPassword ? password : undefined });
      }
      navigate(`/rooms/${room.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to join room';
      if (msg.toLowerCase().includes('password')) {
        setNeedsPassword(true);
      }
      setError(msg);
    } finally {
      setJoining(false);
    }
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <p className="text-text-muted mb-4">Sign in to join this room</p>
        <button
          onClick={() => navigate('/login', { state: { from: `/join/${code}` } })}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white"
        >
          Sign In
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 space-y-4">
        <Skeleton className="h-6 w-48 mx-auto" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    );
  }

  if (!room) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <p className="text-error mb-4">{error ?? 'Invalid invite link'}</p>
        <button onClick={() => navigate('/discover')} className="text-primary text-sm hover:underline">
          Browse Rooms
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="rounded-2xl bg-card border border-white/10 p-6 space-y-5">
        <div className="text-center">
          <h1 className="text-xl font-bold mb-1">You're invited!</h1>
          <p className="text-text-muted text-sm">Join this room to hang out</p>
        </div>

        <div className="rounded-xl bg-bg-secondary border border-white/10 p-4">
          <h2 className="font-semibold">{room.name}</h2>
          {room.description && <p className="text-sm text-text-muted mt-1">{room.description}</p>}
          <div className="flex gap-3 mt-3 text-xs text-text-muted">
            <span className="capitalize">{room.type.replace('_', ' ').toLowerCase()}</span>
            <span>·</span>
            <span>{room.participantCount ?? 0}/{room.maxParticipants} members</span>
          </div>
        </div>

        {error && (
          <div className="text-sm text-error bg-error/10 rounded-lg px-3 py-2">{error}</div>
        )}

        {(room.hasPassword || needsPassword) && (
          <div>
            <label className="block text-sm font-medium mb-1">
              <Lock size={14} className="inline mr-1" />
              Room Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter room password"
              className="w-full rounded-lg border border-white/10 bg-bg-secondary px-3 py-2 text-sm text-text-main placeholder-text-muted focus:outline-none focus:border-primary"
            />
          </div>
        )}

        <button
          onClick={handleJoin}
          disabled={joining}
          className="w-full flex items-center justify-center gap-2 rounded-lg bg-primary py-3 text-sm font-semibold text-white hover:bg-primary-soft transition-colors disabled:opacity-50"
        >
          <LogIn size={16} />
          {joining ? 'Joining…' : 'Join Room'}
        </button>
      </div>
    </div>
  );
}
