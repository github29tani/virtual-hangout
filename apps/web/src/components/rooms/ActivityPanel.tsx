import { useEffect, useState } from 'react';
import { Dices, Mic2, ListMusic, X } from 'lucide-react';
import { getSocket } from '../../services/socket.ts';
import { useAuthStore } from '../../stores/authStore.ts';

interface Props {
  roomId: string;
  members: Array<{ userId: string; user: { displayName: string } }>;
}

export function ActivityPanel({ roomId, members }: Props) {
  const { user } = useAuthStore();
  const [picked, setPicked] = useState<{ userId: string; pickedBy: string } | null>(null);
  const [karaokeQueue, setKaraokeQueue] = useState<string[]>([]);
  const [nowPlaying, setNowPlaying] = useState<string | null>(null);
  const [songInput, setSongInput] = useState('');
  const [spinning, setSpinning] = useState(false);

  const nameOf = (id: string) => members.find((m) => m.userId === id)?.user.displayName ?? 'Someone';

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onPicked = (d: { roomId: string; userId: string; pickedBy: string }) => {
      if (d.roomId === roomId) setPicked(d);
    };
    const onQueue = (d: { roomId: string; queue: string[] }) => {
      if (d.roomId === roomId) setKaraokeQueue(d.queue);
    };
    const onNowPlaying = (d: { roomId: string; current: string | null; queue: string[] }) => {
      if (d.roomId === roomId) { setNowPlaying(d.current); setKaraokeQueue(d.queue); }
    };
    socket.on('activity:random-picked', onPicked);
    socket.on('karaoke:queue', onQueue);
    socket.on('karaoke:now-playing', onNowPlaying);
    return () => {
      socket.off('activity:random-picked', onPicked);
      socket.off('karaoke:queue', onQueue);
      socket.off('karaoke:now-playing', onNowPlaying);
    };
  }, [roomId]);

  const randomPick = () => {
    setSpinning(true);
    setPicked(null);
    getSocket()?.emit('activity:random-pick', { roomId }, () => setTimeout(() => setSpinning(false), 600));
  };

  const addSong = () => {
    const title = songInput.trim();
    if (!title) return;
    getSocket()?.emit('karaoke:join', { roomId, title }, () => setSongInput(''));
  };

  const nextSong = () => getSocket()?.emit('karaoke:next', { roomId });
  const removeSong = (index?: number) => getSocket()?.emit('karaoke:leave-queue', { roomId, index });

  return (
    <div className="p-3 space-y-5 overflow-y-auto h-full">
      {/* Random picker */}
      <section>
        <p className="text-xs text-text-muted font-medium uppercase tracking-wider mb-2 flex items-center gap-1">
          <Dices size={13} /> Random picker
        </p>
        <button
          onClick={randomPick}
          disabled={spinning || members.length === 0}
          className="w-full bg-primary/10 border border-primary/30 text-primary rounded-xl py-2.5 text-sm font-medium hover:bg-primary/20 disabled:opacity-50 transition-colors"
        >
          {spinning ? 'Picking…' : 'Pick a random participant'}
        </button>
        {picked && (
          <div className="mt-2 bg-bg-secondary rounded-xl p-3 text-center">
            <p className="text-xs text-text-muted">{picked.userId === user?.id ? 'You got picked!' : `${nameOf(picked.userId)} got picked!`}</p>
            <p className="font-semibold text-primary mt-0.5">{nameOf(picked.userId)}</p>
          </div>
        )}
      </section>

      {/* Karaoke */}
      <section>
        <p className="text-xs text-text-muted font-medium uppercase tracking-wider mb-2 flex items-center gap-1">
          <Mic2 size={13} /> Karaoke queue
        </p>
        {nowPlaying && (
          <div className="bg-primary/10 border border-primary/30 rounded-xl p-3 mb-2">
            <p className="text-xs text-text-muted">Now playing</p>
            <p className="text-sm font-medium text-primary truncate">{nowPlaying}</p>
            <button onClick={nextSong} className="text-xs text-text-muted hover:text-text-main mt-1">
              Next →
            </button>
          </div>
        )}
        <div className="flex gap-2 mb-2">
          <input
            value={songInput}
            onChange={(e) => setSongInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addSong()}
            placeholder="Add a song title..."
            maxLength={200}
            className="flex-1 bg-bg-secondary rounded-lg px-3 py-1.5 text-sm outline-none border border-white/10 focus:border-primary/50"
          />
          <button onClick={addSong} className="bg-primary text-white px-3 rounded-lg text-sm font-medium">Add</button>
        </div>
        <div className="space-y-1">
          {karaokeQueue.length === 0 && <p className="text-xs text-text-muted">Queue is empty</p>}
          {karaokeQueue.map((entry, i) => {
            const mine = entry.endsWith(` — ${user?.id}`);
            return (
              <div key={i} className="flex items-center gap-2 bg-bg-secondary rounded-lg px-3 py-1.5 text-sm">
                <ListMusic size={13} className="text-text-muted flex-shrink-0" />
                <span className="flex-1 truncate">{entry.replace(/ — [^—]+$/, '')}</span>
                {mine && (
                  <button onClick={() => removeSong(i)} className="text-text-muted hover:text-error" title="Remove">
                    <X size={13} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
