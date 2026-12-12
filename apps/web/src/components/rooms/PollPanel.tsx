import { useEffect, useState } from 'react';
import { BarChart3, Plus, X, CheckCircle2 } from 'lucide-react';
import { getActivePoll, createPoll, votePoll, closePoll } from '../../services/api.ts';
import { useAuthStore } from '../../stores/authStore.ts';
import { getSocket } from '../../services/socket.ts';
import type { Poll } from '../../types/api.ts';

interface Props {
  roomId: string;
  isHostOrMod: boolean;
}

export function PollPanel({ roomId, isHostOrMod }: Props) {
  const { user } = useAuthStore();
  const [poll, setPoll] = useState<Poll | null>(null);
  const [creating, setCreating] = useState(false);
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getActivePoll(roomId).then((p) => setPoll(p)).catch(() => {});
    const socket = getSocket();
    if (!socket) return;
    const onUpdate = (d: { roomId: string; poll: Poll }) => { if (d.roomId === roomId) setPoll(d.poll); };
    const onCreated = onUpdate;
    socket.on('poll:updated', onUpdate);
    socket.on('poll:created', onCreated);
    socket.on('poll:closed', onUpdate);
    return () => {
      socket.off('poll:updated', onUpdate);
      socket.off('poll:created', onCreated);
      socket.off('poll:closed', onUpdate);
    };
  }, [roomId]);

  const handleCreate = async () => {
    setError(null);
    try {
      const opts = options.map((o) => o.trim()).filter(Boolean);
      const p = await createPoll(roomId, question.trim(), opts);
      setPoll(p);
      setCreating(false);
      setQuestion('');
      setOptions(['', '']);
    } catch (e: any) {
      setError(e.message ?? 'Failed to create poll');
    }
  };

  const handleVote = async (optionId: string) => {
    if (!poll || poll.status !== 'OPEN') return;
    try {
      setPoll(await votePoll(roomId, poll.id, optionId));
    } catch (e: any) {
      setError(e.message ?? 'Vote failed');
    }
  };

  const handleClose = async () => {
    if (!poll) return;
    try {
      setPoll(await closePoll(roomId, poll.id));
    } catch (e: any) {
      setError(e.message ?? 'Failed to close poll');
    }
  };

  if (creating) {
    return (
      <div className="p-3 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">New Poll</p>
          <button onClick={() => setCreating(false)} className="text-text-muted hover:text-text-main"><X size={16} /></button>
        </div>
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question..."
          maxLength={300}
          className="w-full bg-bg-secondary rounded-lg px-3 py-2 text-sm outline-none border border-white/10 focus:border-primary/50"
        />
        {options.map((opt, i) => (
          <div key={i} className="flex gap-2">
            <input
              value={opt}
              onChange={(e) => setOptions((prev) => prev.map((o, j) => (j === i ? e.target.value : o)))}
              placeholder={`Option ${i + 1}`}
              maxLength={120}
              className="flex-1 bg-bg-secondary rounded-lg px-3 py-2 text-sm outline-none border border-white/10 focus:border-primary/50"
            />
            {options.length > 2 && (
              <button onClick={() => setOptions((prev) => prev.filter((_, j) => j !== i))} className="text-text-muted hover:text-error">
                <X size={14} />
              </button>
            )}
          </div>
        ))}
        {options.length < 8 && (
          <button onClick={() => setOptions((prev) => [...prev, ''])} className="text-xs text-primary hover:underline">
            + Add option
          </button>
        )}
        {error && <p className="text-xs text-error">{error}</p>}
        <button
          onClick={handleCreate}
          disabled={!question.trim() || options.filter((o) => o.trim()).length < 2}
          className="w-full bg-primary text-white rounded-lg py-2 text-sm font-medium disabled:opacity-40"
        >
          Create Poll
        </button>
      </div>
    );
  }

  return (
    <div className="p-3 space-y-3 overflow-y-auto h-full">
      <div className="flex items-center justify-between">
        <p className="text-xs text-text-muted font-medium uppercase tracking-wider flex items-center gap-1">
          <BarChart3 size={13} /> Polls
        </p>
        <button
          onClick={() => setCreating(true)}
          className="flex items-center gap-1 text-xs text-primary hover:underline"
        >
          <Plus size={12} /> New
        </button>
      </div>

      {error && <p className="text-xs text-error">{error}</p>}

      {!poll ? (
        <p className="text-sm text-text-muted text-center py-8">No polls yet. Create one to get opinions!</p>
      ) : (
        <div className="bg-bg-secondary rounded-xl border border-white/10 p-3 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-medium">{poll.question}</p>
            <span className={`text-[10px] px-2 py-0.5 rounded-full ${poll.status === 'OPEN' ? 'bg-success/10 text-success' : 'bg-white/10 text-text-muted'}`}>
              {poll.status === 'OPEN' ? 'Open' : 'Closed'}
            </span>
          </div>

          <div className="space-y-2">
            {poll.options.map((opt) => {
              const pct = poll.totalVotes > 0 ? Math.round((opt.votes / poll.totalVotes) * 100) : 0;
              const mine = poll.myVoteOptionId === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => handleVote(opt.id)}
                  disabled={poll.status !== 'OPEN' || mine}
                  className={`w-full text-left rounded-lg border px-3 py-2 transition-all relative overflow-hidden ${
                    mine ? 'border-primary bg-primary/10' : 'border-white/10 hover:border-primary/40'
                  } disabled:cursor-default`}
                >
                  <div className="absolute inset-y-0 left-0 bg-primary/10" style={{ width: `${pct}%` }} />
                  <div className="relative flex items-center justify-between">
                    <span className="text-sm flex items-center gap-1.5">
                      {mine && <CheckCircle2 size={13} className="text-primary" />}
                      {opt.text}
                    </span>
                    <span className="text-xs text-text-muted">{pct}% ({opt.votes})</span>
                  </div>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-text-muted">{poll.totalVotes} vote{poll.totalVotes === 1 ? '' : 's'} total</p>

          {isHostOrMod && poll.status === 'OPEN' && (
            <button onClick={handleClose} className="text-xs text-error hover:underline">
              Close poll
            </button>
          )}
        </div>
      )}
      {void user}
    </div>
  );
}
