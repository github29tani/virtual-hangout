import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, Users, Video, Music, Gamepad2, Monitor, Crown, Shield } from 'lucide-react';
import { joinByCode, getMyRooms } from '../services/api.ts';
import { useToast } from '../components/layout/Toast.tsx';
import type { MyRoom, RoomType } from '../types/api.ts';

const TYPE_ICONS: Record<RoomType, React.ReactNode> = {
  WATCH_PARTY: <Video size={15} />,
  MUSIC: <Music size={15} />,
  HANGOUT: <Users size={15} />,
  GAMING: <Gamepad2 size={15} />,
  SCREEN_SHARE: <Monitor size={15} />,
};

export function Rooms() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [joining, setJoining] = useState(false);
  const [myRooms, setMyRooms] = useState<MyRoom[]>([]);

  useEffect(() => {
    getMyRooms().then((r) => setMyRooms(r.rooms)).catch(() => {});
  }, []);

  const join = async () => {
    if (!code.trim()) return;
    setJoining(true);
    try {
      const res = await joinByCode(code.trim(), password || undefined);
      navigate(`/rooms/${res.room.id}`);
    } catch (e: any) {
      toast(e.message ?? 'Failed to join room', 'error');
      setJoining(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-10">
      <section>
        <h1 className="text-2xl font-bold mb-2">Join a room</h1>
        <p className="text-sm text-text-muted mb-4">Enter an invite code or room code to join.</p>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && join()}
            placeholder="Invite or room code"
            className="flex-1 bg-bg-secondary rounded-xl px-4 py-2.5 text-sm outline-none border border-white/10 focus:border-primary/50"
          />
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && join()}
            placeholder="Password (if required)"
            type="password"
            className="sm:w-48 bg-bg-secondary rounded-xl px-4 py-2.5 text-sm outline-none border border-white/10 focus:border-primary/50"
          />
          <button
            onClick={join}
            disabled={joining || !code.trim()}
            className="flex items-center justify-center gap-2 bg-primary text-white px-5 py-2.5 rounded-xl text-sm font-medium disabled:opacity-40"
          >
            <LogIn size={15} /> {joining ? 'Joining…' : 'Join'}
          </button>
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Your active rooms</h2>
          <Link to="/rooms/create" className="text-sm text-primary hover:underline">Create new →</Link>
        </div>
        {myRooms.length === 0 ? (
          <p className="text-sm text-text-muted">You're not in any active rooms. <Link to="/discover" className="text-primary hover:underline">Discover rooms</Link></p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {myRooms.map((r) => (
              <Link
                key={r.id}
                to={`/rooms/${r.id}`}
                className="flex items-center gap-3 bg-card border border-white/5 rounded-xl p-4 hover:border-primary/40 transition-colors"
              >
                <span className="text-primary">{TYPE_ICONS[r.type]}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{r.name}</p>
                  <p className="text-xs text-text-muted">{r.memberCount}/{r.maxParticipants} members · {r.myRole === 'HOST' ? 'Host' : r.myRole === 'MODERATOR' ? 'Moderator' : 'Member'}</p>
                </div>
                {r.myRole === 'HOST' && <Crown size={14} className="text-yellow-400" />}
                {r.myRole === 'MODERATOR' && <Shield size={14} className="text-primary" />}
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
