import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Video, Music, Users, Gamepad2, Monitor, Lock, Globe, ArrowLeft } from 'lucide-react';
import { createRoom } from '../services/api.ts';
import type { Room } from '../types/api.ts';

const ROOM_TYPES: Array<{ value: Room['type']; label: string; icon: React.ReactNode; desc: string }> = [
  { value: 'WATCH_PARTY', label: 'Watch Party', icon: <Video size={20} />, desc: 'Watch videos together in sync' },
  { value: 'MUSIC', label: 'Music Room', icon: <Music size={20} />, desc: 'Listen to music together' },
  { value: 'HANGOUT', label: 'Hangout', icon: <Users size={20} />, desc: 'Casual social room' },
  { value: 'GAMING', label: 'Gaming', icon: <Gamepad2 size={20} />, desc: 'Play multiplayer games' },
  { value: 'SCREEN_SHARE', label: 'Screen Share', icon: <Monitor size={20} />, desc: 'Share your screen' },
];

export function CreateRoom() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    description: '',
    type: 'HANGOUT' as Room['type'],
    visibility: 'PUBLIC' as Room['visibility'],
    password: '',
    maxParticipants: 10,
    chatEnabled: true,
    gamesEnabled: true,
    musicEnabled: true,
    screenShareEnabled: true,
    language: 'en',
  });

  function update<K extends keyof typeof form>(key: K, val: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Room name is required');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const payload = {
        ...form,
        password: form.visibility === 'PRIVATE' && form.password ? form.password : undefined,
        description: form.description || undefined,
      };
      const { room } = await createRoom(payload);
      navigate(`/rooms/${room.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create room');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-sm text-text-muted hover:text-text-main mb-6 transition-colors"
      >
        <ArrowLeft size={16} />
        Back
      </button>

      <h1 className="text-2xl font-bold mb-6">Create a Room</h1>

      {error && (
        <div className="rounded-lg bg-error/10 border border-error/30 text-error px-4 py-3 mb-6 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {step === 1 && (
          <>
            {/* Room type */}
            <div>
              <label className="block text-sm font-medium mb-3">Room Type</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {ROOM_TYPES.map(({ value, label, icon, desc }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => update('type', value)}
                    className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all ${
                      form.type === value
                        ? 'border-primary bg-primary/10 text-text-main'
                        : 'border-white/10 bg-card hover:border-primary/40'
                    }`}
                  >
                    <span className={form.type === value ? 'text-primary' : 'text-text-muted'}>{icon}</span>
                    <span className="text-sm font-medium">{label}</span>
                    <span className="text-xs text-text-muted leading-tight">{desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Room name */}
            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="room-name">
                Room Name <span className="text-error">*</span>
              </label>
              <input
                id="room-name"
                type="text"
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                maxLength={80}
                placeholder="e.g. Friday Movie Night"
                className="w-full rounded-lg border border-white/10 bg-bg-secondary px-3 py-2 text-sm text-text-main placeholder-text-muted focus:outline-none focus:border-primary"
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="room-desc">
                Description <span className="text-text-muted text-xs">(optional)</span>
              </label>
              <textarea
                id="room-desc"
                value={form.description}
                onChange={(e) => update('description', e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Tell people what this room is about…"
                className="w-full rounded-lg border border-white/10 bg-bg-secondary px-3 py-2 text-sm text-text-main placeholder-text-muted focus:outline-none focus:border-primary resize-none"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                if (!form.name.trim()) { setError('Room name is required'); return; }
                setError(null);
                setStep(2);
              }}
              className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-white hover:bg-primary-soft transition-colors"
            >
              Next: Settings →
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <div className="rounded-xl bg-card border border-white/5 p-4 mb-2">
              <span className="text-sm text-text-muted">Creating: </span>
              <span className="font-semibold">{form.name}</span>
              <span className="text-sm text-primary ml-2">
                {ROOM_TYPES.find((t) => t.value === form.type)?.label}
              </span>
            </div>

            {/* Visibility */}
            <div>
              <label className="block text-sm font-medium mb-2">Visibility</label>
              <div className="flex gap-3">
                {(['PUBLIC', 'PRIVATE'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => update('visibility', v)}
                    className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm transition-all ${
                      form.visibility === v
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-white/10 bg-bg-secondary text-text-muted hover:border-white/20'
                    }`}
                  >
                    {v === 'PUBLIC' ? <Globe size={15} /> : <Lock size={15} />}
                    {v === 'PUBLIC' ? 'Public' : 'Private'}
                  </button>
                ))}
              </div>
              <p className="text-xs text-text-muted mt-1">
                {form.visibility === 'PUBLIC'
                  ? 'Anyone can discover and join this room'
                  : 'Only invited users can join'}
              </p>
            </div>

            {/* Password (optional for public, optional for private) */}
            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="room-pw">
                Password <span className="text-text-muted text-xs">(optional)</span>
              </label>
              <input
                id="room-pw"
                type="password"
                value={form.password}
                onChange={(e) => update('password', e.target.value)}
                placeholder="Leave blank for no password"
                className="w-full rounded-lg border border-white/10 bg-bg-secondary px-3 py-2 text-sm text-text-main placeholder-text-muted focus:outline-none focus:border-primary"
              />
            </div>

            {/* Max participants */}
            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="room-max">
                Max Participants: {form.maxParticipants}
              </label>
              <input
                id="room-max"
                type="range"
                min={2}
                max={100}
                value={form.maxParticipants}
                onChange={(e) => update('maxParticipants', parseInt(e.target.value, 10))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-xs text-text-muted mt-1">
                <span>2</span>
                <span>100</span>
              </div>
            </div>

            {/* Feature toggles */}
            <div>
              <label className="block text-sm font-medium mb-2">Features</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { key: 'chatEnabled' as const, label: 'Chat' },
                  { key: 'gamesEnabled' as const, label: 'Games' },
                  { key: 'musicEnabled' as const, label: 'Music' },
                  { key: 'screenShareEnabled' as const, label: 'Screen Share' },
                ].map(({ key, label }) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 cursor-pointer rounded-lg border border-white/10 bg-bg-secondary px-3 py-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={form[key]}
                      onChange={(e) => update(key, e.target.checked)}
                      className="accent-primary"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            {/* Language */}
            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="room-lang">
                Language
              </label>
              <select
                id="room-lang"
                value={form.language}
                onChange={(e) => update('language', e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-bg-secondary px-3 py-2 text-sm text-text-main focus:outline-none focus:border-primary"
              >
                {[
                  ['en', 'English'],
                  ['es', 'Spanish'],
                  ['fr', 'French'],
                  ['de', 'German'],
                  ['ja', 'Japanese'],
                  ['pt', 'Portuguese'],
                  ['ko', 'Korean'],
                  ['zh', 'Chinese'],
                ].map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex-1 rounded-lg border border-white/10 bg-bg-secondary py-2.5 text-sm font-medium text-text-muted hover:border-white/20 transition-colors"
              >
                ← Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-white hover:bg-primary-soft transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Creating…' : 'Create Room'}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
