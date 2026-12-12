import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMySettings, updateMySettings, deleteAccount, logout } from '../services/api.ts';
import { useAuthStore } from '../stores/authStore.ts';
import { useToast } from '../components/layout/Toast.tsx';

const inputCls = 'w-full bg-bg-secondary rounded-lg px-3 py-2 text-sm outline-none border border-white/10 focus:border-primary/50';

export function Settings() {
  const navigate = useNavigate();
  const { user, setUser } = useAuthStore();
  const { toast } = useToast();
  const [theme, setTheme] = useState('dark');
  const [privacy, setPrivacy] = useState('PUBLIC');
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getMySettings().then((res) => {
      setTheme(res.settings.theme ?? 'dark');
      setPrivacy(res.settings.privacy ?? 'PUBLIC');
      setPrefs(res.settings.notificationPreferences ?? {});
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyTheme = (t: string) => {
    setTheme(t);
    document.documentElement.classList.toggle('light', t === 'light');
  };

  const save = async () => {
    setSaving(true);
    try {
      await updateMySettings({ theme, privacy, notificationPreferences: prefs });
      if (user?.settings) setUser({ ...user, settings: { ...user.settings, theme, privacy, notificationPreferences: prefs } });
      toast('Settings saved', 'success');
    } catch (e: any) {
      toast(e.message ?? 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const removeAccount = async () => {
    if (!window.confirm('Delete your account permanently? This cannot be undone.')) return;
    await deleteAccount();
    await logout().catch(() => {});
    navigate('/');
  };

  const NOTIF_KEYS = [
    ['friendRequests', 'Friend requests'],
    ['friendAccepted', 'Friend accepted'],
    ['directMessages', 'Direct messages'],
    ['roomInvites', 'Room invitations'],
    ['mentions', 'Mentions in chat'],
  ];

  return (
    <div className="max-w-xl mx-auto px-4 py-10 space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      <div className="rounded-card bg-card border border-white/5 p-6 space-y-4">
        <h2 className="font-semibold">Appearance</h2>
        <div className="flex gap-2">
          {['dark', 'light'].map((t) => (
            <button
              key={t}
              onClick={() => applyTheme(t)}
              className={`px-4 py-2 rounded-lg text-sm border capitalize ${theme === t ? 'border-primary bg-primary/10 text-primary' : 'border-white/10 text-text-muted'}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-card bg-card border border-white/5 p-6 space-y-4">
        <h2 className="font-semibold">Privacy</h2>
        <select value={privacy} onChange={(e) => setPrivacy(e.target.value)} className={inputCls}>
          <option value="PUBLIC">Public profile</option>
          <option value="FRIENDS">Friends only</option>
          <option value="PRIVATE">Private</option>
        </select>
      </div>

      <div className="rounded-card bg-card border border-white/5 p-6 space-y-3">
        <h2 className="font-semibold">Notifications</h2>
        {NOTIF_KEYS.map(([key, label]) => (
          <label key={key} className="flex items-center justify-between text-sm">
            <span>{label}</span>
            <input
              type="checkbox"
              checked={prefs[key] !== false}
              onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
              className="accent-primary w-4 h-4"
            />
          </label>
        ))}
      </div>

      <button onClick={save} disabled={saving} className="bg-primary text-white px-5 py-2 rounded-lg text-sm font-medium disabled:opacity-40">
        {saving ? 'Saving…' : 'Save settings'}
      </button>

      <div className="rounded-card bg-card border border-error/20 p-6">
        <h2 className="font-semibold text-error mb-2">Danger zone</h2>
        <button onClick={removeAccount} className="text-sm text-error border border-error/30 rounded-lg px-4 py-2 hover:bg-error/10">
          Delete account
        </button>
      </div>
    </div>
  );
}
