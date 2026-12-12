import { useState, useEffect } from 'react';
import { Plus, Trash2, ThumbsUp } from 'lucide-react';
import { getSocket } from '../../services/socket.ts';
import { apiUrl } from '../../services/api.ts';

interface QueueItem {
  id: string;
  title: string;
  mediaUrl: string;
  mediaType: string;
  thumbnail: string | null;
  votes: number;
  position: number;
  addedByUser?: { displayName: string };
}

interface Props { roomId: string; canControl: boolean; }

export function QueuePanel({ roomId, canControl }: Props) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchQueue = () =>
    fetch(apiUrl(`/rooms/${roomId}/queue`), { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => { if (d.success) setQueue(d.data); });

  useEffect(() => { fetchQueue(); }, [roomId]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const handler = () => fetchQueue();
    socket.on('playback:queue-updated', handler);
    return () => { socket.off('playback:queue-updated', handler); };
  }, [roomId]);

  const addItem = async () => {
    const url = urlInput.trim();
    if (!url || loading) return;
    setLoading(true);
    const type = url.match(/youtube|youtu\.be/) ? 'VIDEO' : url.match(/\.(mp4|webm)/) ? 'VIDEO' : 'LINK';
    await fetch(apiUrl(`/rooms/${roomId}/queue`), {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mediaUrl: url, mediaType: type, title: titleInput || url }),
    });
    setUrlInput(''); setTitleInput('');
    setLoading(false);
    fetchQueue();
    getSocket()?.emit('playback:queue-updated', { roomId });
  };

  const removeItem = async (itemId: string) => {
    await fetch(apiUrl(`/rooms/${roomId}/queue/${itemId}`), { method: 'DELETE', credentials: 'include' });
    fetchQueue();
  };

  const voteItem = async (itemId: string) => {
    await fetch(apiUrl(`/rooms/${roomId}/queue/${itemId}/vote`), { method: 'POST', credentials: 'include' });
    fetchQueue();
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
        {queue.length === 0 ? (
          <div className="text-center text-text-muted text-sm mt-8">
            Queue is empty. Add videos below.
          </div>
        ) : (
          queue.map((item, i) => (
            <div key={item.id} className="flex items-center gap-2 bg-bg-secondary rounded-lg p-2 group">
              <span className="text-xs text-text-muted w-5 text-center">{i + 1}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-text-main truncate">{item.title}</p>
                <p className="text-xs text-text-muted truncate">{item.addedByUser?.displayName}</p>
              </div>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => voteItem(item.id)} className="flex items-center gap-0.5 text-xs text-text-muted hover:text-primary">
                  <ThumbsUp size={12} /> {item.votes}
                </button>
                {canControl && (
                  <>
                    <button onClick={() => removeItem(item.id)} className="text-text-muted hover:text-error">
                      <Trash2 size={13} />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add to queue */}
      <div className="border-t border-white/10 p-3 space-y-2">
        <input
          value={titleInput}
          onChange={(e) => setTitleInput(e.target.value)}
          placeholder="Title (optional)"
          className="w-full bg-bg-secondary rounded-lg px-3 py-1.5 text-sm text-text-main placeholder-text-muted outline-none border border-white/10 focus:border-primary/50"
        />
        <div className="flex gap-2">
          <input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addItem()}
            placeholder="YouTube or .mp4 URL"
            className="flex-1 bg-bg-secondary rounded-lg px-3 py-1.5 text-sm text-text-main placeholder-text-muted outline-none border border-white/10 focus:border-primary/50"
          />
          <button
            onClick={addItem}
            disabled={!urlInput.trim() || loading}
            className="bg-primary text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-primary/80 disabled:opacity-40 transition-colors"
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
