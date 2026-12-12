import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Video, Music, Users, Gamepad2, Monitor, Search, Plus, Lock, Globe, TrendingUp, Clock } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { listRooms } from '../services/api.ts';
import { EmptyState } from '../components/layout/EmptyState.tsx';
import { Skeleton } from '../components/layout/Skeleton.tsx';
import type { Room } from '../types/api.ts';

const CATEGORIES = [
  { value: '', label: 'All', icon: <TrendingUp size={15} /> },
  { value: 'WATCH_PARTY', label: 'Watch Parties', icon: <Video size={15} /> },
  { value: 'MUSIC', label: 'Music', icon: <Music size={15} /> },
  { value: 'GAMING', label: 'Gaming', icon: <Gamepad2 size={15} /> },
  { value: 'HANGOUT', label: 'Hangouts', icon: <Users size={15} /> },
  { value: 'SCREEN_SHARE', label: 'Study / Share', icon: <Monitor size={15} /> },
];

const ROOM_TYPE_ICONS: Record<Room['type'], React.ReactNode> = {
  WATCH_PARTY: <Video size={14} />,
  MUSIC: <Music size={14} />,
  HANGOUT: <Users size={14} />,
  GAMING: <Gamepad2 size={14} />,
  SCREEN_SHARE: <Monitor size={14} />,
};

const ROOM_TYPE_COLORS: Record<Room['type'], string> = {
  WATCH_PARTY: 'text-secondary',
  MUSIC: 'text-highlight',
  HANGOUT: 'text-primary',
  GAMING: 'text-success',
  SCREEN_SHARE: 'text-text-muted',
};

function RoomCard({ room }: { room: Room }) {
  return (
    <Link
      to={`/rooms/${room.id}`}
      className="group flex flex-col rounded-card bg-card border border-white/5 p-4 hover:border-primary/30 hover:bg-primary/5 transition-all"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="font-semibold text-sm leading-snug line-clamp-2 group-hover:text-primary transition-colors">
          {room.name}
        </h3>
        <span className={`flex-shrink-0 ${ROOM_TYPE_COLORS[room.type]}`}>
          {ROOM_TYPE_ICONS[room.type]}
        </span>
      </div>

      {/* Description */}
      {room.description && (
        <p className="text-xs text-text-muted mb-3 line-clamp-2 leading-relaxed">{room.description}</p>
      )}

      {/* Meta */}
      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
        {room.host && (
          <span>
            by{' '}
            <span className="text-text-main font-medium">{room.host.displayName}</span>
          </span>
        )}
        <span className="flex items-center gap-1">
          <Users size={11} />
          {room.participantCount ?? 0}/{room.maxParticipants}
        </span>
        {room.hasPassword ? (
          <span className="flex items-center gap-1 text-warning">
            <Lock size={11} />
            Password
          </span>
        ) : (
          <span className="flex items-center gap-1 text-success">
            <Globe size={11} />
            Open
          </span>
        )}
        {room.status === 'LOCKED' && (
          <span className="rounded bg-warning/10 text-warning px-1.5 py-0.5">Locked</span>
        )}
      </div>
    </Link>
  );
}

export function Discover() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') ?? '');
  const selectedType = searchParams.get('type') ?? '';

  const { data, isLoading, isError } = useQuery({
    queryKey: ['rooms', selectedType, search],
    queryFn: () =>
      listRooms({
        type: selectedType || undefined,
        search: search || undefined,
      }),
    staleTime: 30_000,
  });

  function setType(type: string) {
    setSearchParams((p) => {
      if (type) p.set('type', type);
      else p.delete('type');
      return p;
    });
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Discover Rooms</h1>
          <p className="text-sm text-text-muted mt-1">Find public rooms to join</p>
        </div>
        <Link
          to="/rooms/create"
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-soft transition-colors"
        >
          <Plus size={16} />
          Create Room
        </Link>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search rooms…"
          className="w-full rounded-lg border border-white/10 bg-bg-secondary pl-9 pr-4 py-2.5 text-sm text-text-main placeholder-text-muted focus:outline-none focus:border-primary"
        />
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map(({ value, label, icon }) => (
          <button
            key={value}
            onClick={() => setType(value)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-all ${
              selectedType === value
                ? 'border-primary bg-primary/10 text-primary font-medium'
                : 'border-white/10 bg-bg-secondary text-text-muted hover:border-white/20 hover:text-text-main'
            }`}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>

      {/* Trending / Recently created labels */}
      <div className="flex items-center gap-2 text-xs text-text-muted">
        <TrendingUp size={13} />
        <span>Sorted by most recent</span>
        <Clock size={13} className="ml-2" />
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Skeleton key={n} className="h-28 rounded-card" />
          ))}
        </div>
      ) : isError ? (
        <div className="text-center py-16 text-error text-sm">Failed to load rooms. Please try again.</div>
      ) : !data?.rooms.length ? (
        <EmptyState
          icon={<Search size={28} />}
          title="No rooms found"
          description={
            search || selectedType
              ? 'Try different filters or search terms'
              : 'Be the first to create a public room!'
          }
          action={
            <Link
              to="/rooms/create"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-soft transition-colors"
            >
              Create Room
            </Link>
          }
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.rooms.map((room) => (
            <RoomCard key={room.id} room={room} />
          ))}
        </div>
      )}
    </div>
  );
}
