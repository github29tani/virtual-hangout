import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Settings } from 'lucide-react';
import { getRoom, updateRoom, deleteRoom } from '../services/api.ts';
import { useAuthStore } from '../stores/authStore.ts';
import { Skeleton } from '../components/layout/Skeleton.tsx';
import type { Room } from '../types/api.ts';

export function RoomSettings() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);

  const [form, setForm] = useState({
    name: '',
    description: '',
    visibility: 'PUBLIC' as Room['visibility'],
    maxParticipants: 10,
    chatEnabled: true,
    gamesEnabled: true,
    musicEnabled: true,
    screenShareEnabled: true,
    language: 'en',
    password: '',
  });

  useEffect(() => {
    if (!roomId) return;
    getRoom(roomId)
      .then(({ room: r }) => {
        if (r.hostId !== user?.id) {
          navigate(`/rooms/${roomId}`);
          return;
        }
        setRoom(r);
        setForm({
          name: r.name,
          description: r.description ?? '',
          visibility: r.visibility,
          maxParticipants: r.maxParticipants,
          chatEnabled: r.chatEnabled,
          gamesEnabled: r.gamesEnabled,
          musicEnabled: r.musicEnabled,
          screenShareEnabled: r.screenShareEnabled,
          language: r.language,
          password: '',
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load room'))
      .finally(() => setLoading(false));
  }, [roomId, user?.id]);

  function update<K extends keyof typeof form>(key: K, val: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!roomId) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = await updateRoom(roomId, {
        name: form.name,
        description: form.description || undefined,
        visibility: form.visibility,
        maxParticipants: form.maxParticipants,
        chatEnabled: form.chatEnabled,
        gamesEnabled: form.gamesEnabled,
        musicEnabled: form.musicEnabled,
        screenShareEnabled: form.screenShareEnabled,
        language: form.language,
        password: form.password || undefined,
      });
      setRoom(updated.room);
      setSuccess('Settings saved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  }

  async function handleClose() {
    if (!roomId) return;
    try {
      await deleteRoom(roomId);
      navigate('/discover');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to close room');
    }
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-4">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (!room) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8 text-center">
        <p className="text-error">{error ?? 'Room not found'}</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <button
        onClick={() => navigate(`/rooms/${roomId}`)}
        className="flex items-center gap-1 text-sm text-text-muted hover:text-text-main mb-6 transition-colors"
      >
        <ArrowLeft size={16} />
        Back to Room
      </button>

      <div className="flex items-center gap-2 mb-6">
        <Settings size={20} className="text-primary" />
        <h1 className="text-2xl font-bold">Room Settings</h1>
      </div>

      {error && (
        <div className="rounded-lg bg-error/10 border border-error/30 text-error px-4 py-3 mb-4 text-sm">{error}</div>
      )}
      {success && (
        <div className="rounded-lg bg-success/10 border border-success/30 text-success px-4 py-3 mb-4 text-sm">{success}</div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        <div>
          <label className="block text-sm font-medium mb-1">Room Name *</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => update('name', e.target.value)}
            maxLength={80}
            className="w-full rounded-lg border border-white/10 bg-bg-secondary px-3 py-2 text-sm text-text-main placeholder-text-muted focus:outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Description</label>
          <textarea
            value={form.description}
            onChange={(e) => update('description', e.target.value)}
            maxLength={500}
            rows={3}
            className="w-full rounded-lg border border-white/10 bg-bg-secondary px-3 py-2 text-sm text-text-main placeholder-text-muted focus:outline-none focus:border-primary resize-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Visibility</label>
          <div className="flex gap-3">
            {(['PUBLIC', 'PRIVATE'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => update('visibility', v)}
                className={`rounded-lg border px-4 py-2 text-sm transition-all ${
                  form.visibility === v
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-white/10 bg-bg-secondary text-text-muted hover:border-white/20'
                }`}
              >
                {v === 'PUBLIC' ? 'Public' : 'Private'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            Max Participants: {form.maxParticipants}
          </label>
          <input
            type="range"
            min={2}
            max={100}
            value={form.maxParticipants}
            onChange={(e) => update('maxParticipants', parseInt(e.target.value, 10))}
            className="w-full accent-primary"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Change Password</label>
          <input
            type="password"
            value={form.password}
            onChange={(e) => update('password', e.target.value)}
            placeholder="Leave blank to keep existing"
            className="w-full rounded-lg border border-white/10 bg-bg-secondary px-3 py-2 text-sm text-text-main placeholder-text-muted focus:outline-none focus:border-primary"
          />
        </div>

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

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-white hover:bg-primary-soft transition-colors disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save Settings'}
        </button>
      </form>

      {/* Danger zone */}
      <div className="mt-10 border border-error/20 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-error mb-2">Danger Zone</h2>
        <p className="text-xs text-text-muted mb-3">
          Closing this room will remove all participants and cannot be undone.
        </p>
        {confirmClose ? (
          <div className="flex gap-3">
            <button
              onClick={() => void handleClose()}
              className="rounded-lg bg-error px-4 py-2 text-sm font-semibold text-white hover:bg-error/80 transition-colors"
            >
              Yes, close room
            </button>
            <button
              onClick={() => setConfirmClose(false)}
              className="rounded-lg border border-white/10 px-4 py-2 text-sm text-text-muted hover:border-white/20 transition-colors"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirmClose(true)}
            className="rounded-lg border border-error/30 px-4 py-2 text-sm text-error hover:bg-error/10 transition-colors"
          >
            Close Room
          </button>
        )}
      </div>
    </div>
  );
}
