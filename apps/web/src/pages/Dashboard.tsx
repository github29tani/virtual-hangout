import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Users, Video, Music, Gamepad2, LogIn, Crown, Shield } from 'lucide-react';
import { useAuthStore } from '../stores/authStore.ts';
import { getMyRooms, getFriends } from '../services/api.ts';
import type { MyRoom, FriendEntry, RoomType } from '../types/api.ts';

const TYPE_ICONS: Record<RoomType, React.ReactNode> = {
  WATCH_PARTY: <Video size={15} />,
  MUSIC: <Music size={15} />,
  HANGOUT: <Users size={15} />,
  GAMING: <Gamepad2 size={15} />,
  SCREEN_SHARE: <Video size={15} />,
};

export function Dashboard() {
  const { user } = useAuthStore();
  const [rooms, setRooms] = useState<MyRoom[]>([]);
  const [friends, setFriends] = useState<FriendEntry[]>([]);

  useEffect(() => {
    getMyRooms().then((r) => setRooms(r.rooms.slice(0, 6))).catch(() => {});
    getFriends().then(setFriends).catch(() => {});
  }, []);

  if (!user) return null;

  const quickActions = [
    { label: 'Create Watch Party', icon: <Video size={18} />, to: '/rooms/create?type=WATCH_PARTY' },
    { label: 'Create Music Room', icon: <Music size={18} />, to: '/rooms/create?type=MUSIC' },
    { label: 'Create Hangout', icon: <Users size={18} />, to: '/rooms/create?type=HANGOUT' },
    { label: 'Join With Room Code', icon: <LogIn size={18} />, to: '/rooms' },
    { label: 'Browse Games', icon: <Gamepad2 size={18} />, to: '/discover?type=GAMING' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-10">
      {/* Welcome */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            Welcome back, {user.displayName}
          </h1>
          <p className="text-text-muted text-sm mt-1">What are you hanging out to today?</p>
        </div>
        <Link
          to="/rooms/create"
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/80 transition-colors"
        >
          <Plus size={16} />
          Create Room
        </Link>
      </div>

      {/* Quick actions */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Quick actions</h2>
        <div className="flex flex-wrap gap-3">
          {quickActions.map(({ label, icon, to }) => (
            <Link
              key={label}
              to={to}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-card px-4 py-3 text-sm font-medium hover:border-primary/40 hover:bg-primary/5 transition-all"
            >
              <span className="text-primary">{icon}</span>
              {label}
            </Link>
          ))}
        </div>
      </section>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Active rooms */}
        <section className="rounded-card bg-card border border-white/5 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Your active rooms</h2>
            <Link to="/rooms" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          {rooms.length === 0 ? (
            <p className="text-sm text-text-muted">No active rooms — <Link to="/discover" className="text-primary hover:underline">discover one</Link>!</p>
          ) : (
            <div className="space-y-2">
              {rooms.map((r) => (
                <Link key={r.id} to={`/rooms/${r.id}`} className="flex items-center gap-3 rounded-lg p-2 hover:bg-bg-secondary transition-colors">
                  <span className="text-primary">{TYPE_ICONS[r.type]}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{r.name}</p>
                    <p className="text-xs text-text-muted">{r.memberCount}/{r.maxParticipants} members</p>
                  </div>
                  {r.myRole === 'HOST' && <Crown size={13} className="text-yellow-400" />}
                  {r.myRole === 'MODERATOR' && <Shield size={13} className="text-primary" />}
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Friends */}
        <section className="rounded-card bg-card border border-white/5 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Friends</h2>
            <Link to="/friends" className="text-xs text-primary hover:underline">Manage</Link>
          </div>
          {friends.length === 0 ? (
            <p className="text-sm text-text-muted">No friends yet — <Link to="/friends" className="text-primary hover:underline">find people</Link>!</p>
          ) : (
            <div className="space-y-2">
              {friends.slice(0, 6).map((f) => (
                <Link key={f.id} to={`/profile/${f.friend.username}`} className="flex items-center gap-3 rounded-lg p-2 hover:bg-bg-secondary transition-colors">
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-semibold text-primary overflow-hidden">
                    {f.friend.avatar ? <img src={f.friend.avatar} alt="" className="w-full h-full object-cover" /> : f.friend.displayName[0]?.toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{f.friend.displayName}</p>
                    <p className="text-xs text-text-muted">@{f.friend.username}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="rounded-card bg-card border border-white/5 p-5">
        <h2 className="font-semibold mb-4">Discover active rooms</h2>
        <Link
          to="/discover"
          className="rounded-lg border border-white/10 px-4 py-2 text-sm text-text-muted hover:text-text-main hover:border-white/20 transition-colors inline-block"
        >
          Browse all rooms →
        </Link>
      </section>
    </div>
  );
}
