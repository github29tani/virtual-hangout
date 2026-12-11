import { Link } from 'react-router-dom';
import { Plus, Users, Video, Music, Gamepad2, LogIn } from 'lucide-react';
import { useAuthStore } from '../stores/authStore.ts';

export function Dashboard() {
  const { user } = useAuthStore();

  if (!user) return null;

  const quickActions = [
    { label: 'Create Watch Party', icon: <Video size={18} />, to: '/rooms/create?type=WATCH_PARTY' },
    { label: 'Create Music Room', icon: <Music size={18} />, to: '/rooms/create?type=MUSIC' },
    { label: 'Create Hangout', icon: <Users size={18} />, to: '/rooms/create?type=HANGOUT' },
    { label: 'Join With Room Code', icon: <LogIn size={18} />, to: '/rooms' },
    { label: 'Browse Games', icon: <Gamepad2 size={18} />, to: '/rooms?type=GAMING' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-10">
      {/* Welcome */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            Welcome back, {user.displayName} 👋
          </h1>
          <p className="text-text-muted text-sm mt-1">What are you hanging out to today?</p>
        </div>
        <Link
          to="/rooms/create"
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-soft transition-colors"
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

      {/* Placeholder sections — will populate with real data in FEAT-002/006 */}
      <div className="grid md:grid-cols-2 gap-6">
        <section className="rounded-card bg-card border border-white/5 p-5">
          <h2 className="font-semibold mb-4">Recent rooms</h2>
          <p className="text-sm text-text-muted">Rooms you&apos;ve visited will appear here.</p>
        </section>
        <section className="rounded-card bg-card border border-white/5 p-5">
          <h2 className="font-semibold mb-4">Friends online</h2>
          <p className="text-sm text-text-muted">Your online friends will appear here.</p>
        </section>
      </div>

      <section className="rounded-card bg-card border border-white/5 p-5">
        <h2 className="font-semibold mb-4">Discover active rooms</h2>
        <div className="flex gap-3">
          <Link
            to="/discover"
            className="rounded-lg border border-white/10 px-4 py-2 text-sm text-text-muted hover:text-text-main hover:border-white/20 transition-colors"
          >
            Browse all rooms →
          </Link>
        </div>
      </section>
    </div>
  );
}
