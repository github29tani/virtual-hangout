import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { getNotifications, markNotificationRead, markAllNotificationsRead, deleteNotification } from '../services/api.ts';
import type { AppNotification } from '../types/api.ts';

const TYPE_COLORS: Record<string, string> = {
  FRIEND_REQUEST: 'text-primary',
  FRIEND_ACCEPTED: 'text-success',
  DM: 'text-secondary',
  ROOM: 'text-highlight',
  MODERATION: 'text-warning',
};

export function Notifications() {
  const navigate = useNavigate();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = () => getNotifications().then(setItems).finally(() => setLoading(false));
  useEffect(() => { void refresh(); }, []);

  const open = async (n: AppNotification) => {
    if (!n.readAt) {
      await markNotificationRead(n.id).catch(() => {});
      setItems((prev) => prev.map((x) => x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x));
    }
    if (n.link) navigate(n.link);
  };

  const markAll = async () => {
    await markAllNotificationsRead().catch(() => {});
    setItems((prev) => prev.map((x) => ({ ...x, readAt: x.readAt ?? new Date().toISOString() })));
  };

  const remove = async (id: string) => {
    await deleteNotification(id).catch(() => {});
    setItems((prev) => prev.filter((x) => x.id !== id));
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-2"><Bell size={22} /> Notifications</h1>
        {items.some((n) => !n.readAt) && (
          <button onClick={markAll} className="flex items-center gap-1.5 text-sm text-primary hover:underline">
            <CheckCheck size={14} /> Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div className="animate-pulse space-y-2">{[1,2,3].map(i => <div key={i} className="h-16 bg-card rounded-xl" />)}</div>
      ) : items.length === 0 ? (
        <p className="text-sm text-text-muted text-center py-12">No notifications yet.</p>
      ) : (
        <div className="space-y-2">
          {items.map((n) => (
            <div
              key={n.id}
              onClick={() => open(n)}
              className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${n.readAt ? 'bg-card/50 border-white/5' : 'bg-card border-primary/20'}`}
            >
              <div className={`mt-0.5 ${TYPE_COLORS[n.type] ?? 'text-text-muted'}`}>
                <Bell size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm ${n.readAt ? 'font-normal' : 'font-semibold'}`}>{n.title}</p>
                <p className="text-sm text-text-muted mt-0.5">{n.body}</p>
                <p className="text-xs text-text-muted mt-1">{new Date(n.createdAt).toLocaleString()}</p>
              </div>
              {!n.readAt && <div className="w-2 h-2 rounded-full bg-primary mt-2 flex-shrink-0" />}
              <button
                onClick={(e) => { e.stopPropagation(); void remove(n.id); }}
                className="text-text-muted hover:text-error flex-shrink-0"
                title="Delete"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
