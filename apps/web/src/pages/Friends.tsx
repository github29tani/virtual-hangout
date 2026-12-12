import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, UserCheck, UserX, Search, Ban, MessageCircle } from 'lucide-react';
import {
  getFriends, getFriendRequests, sendFriendRequest, respondFriendRequest,
  removeFriend, blockUser, searchUsers, getOrCreateConversation,
} from '../services/api.ts';
import { useToast } from '../components/layout/Toast.tsx';
import type { FriendEntry, FriendRequest, User } from '../types/api.ts';

export function Friends() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    const [f, r] = await Promise.all([getFriends(), getFriendRequests()]);
    setFriends(f);
    setRequests(r);
  };

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const t = setTimeout(() => {
      searchUsers(query).then((r) => setResults(r.users)).catch(() => setResults([]));
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const act = async (fn: () => Promise<unknown>, msg: string) => {
    try { await fn(); await refresh(); toast(msg, 'success'); }
    catch (e: any) { toast(e.message ?? 'Failed', 'error'); }
  };

  const message = async (userId: string) => {
    const conv = await getOrCreateConversation(userId);
    navigate('/messages', { state: { conversationId: conv.id } });
  };

  if (loading) return <div className="max-w-2xl mx-auto px-4 py-16 animate-pulse space-y-3">{[1,2,3].map(i => <div key={i} className="h-16 bg-card rounded-xl" />)}</div>;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-8">
      <h1 className="text-2xl font-bold">Friends</h1>

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search people..."
          className="w-full bg-bg-secondary rounded-xl pl-9 pr-4 py-2.5 text-sm outline-none border border-white/10 focus:border-primary/50"
        />
        {results.length > 0 && (
          <div className="absolute z-10 mt-1 w-full bg-bg-card border border-white/10 rounded-xl shadow-xl divide-y divide-white/5">
            {results.map((u) => (
              <div key={u.id} className="flex items-center gap-3 px-3 py-2">
                <Link to={`/profile/${u.username}`} className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-semibold text-primary">
                    {u.displayName[0]?.toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{u.displayName}</p>
                    <p className="text-xs text-text-muted">@{u.username}</p>
                  </div>
                </Link>
                <button onClick={() => act(() => sendFriendRequest(u.id), 'Request sent')} className="text-primary hover:text-primary-soft" title="Add friend">
                  <UserPlus size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Requests */}
      {requests.length > 0 && (
        <section>
          <h2 className="font-semibold mb-3">Friend requests ({requests.length})</h2>
          <div className="space-y-2">
            {requests.map((r) => (
              <div key={r.id} className="flex items-center gap-3 bg-card border border-white/5 rounded-xl p-3">
                <Link to={`/profile/${r.requester?.username}`} className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center font-semibold text-primary">
                    {r.requester?.displayName[0]?.toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{r.requester?.displayName}</p>
                    <p className="text-xs text-text-muted">@{r.requester?.username}</p>
                  </div>
                </Link>
                <button onClick={() => act(() => respondFriendRequest(r.id, true), 'Accepted')} className="flex items-center gap-1 text-sm text-success hover:underline">
                  <UserCheck size={14} /> Accept
                </button>
                <button onClick={() => act(() => respondFriendRequest(r.id, false), 'Declined')} className="text-sm text-text-muted hover:text-error">
                  Decline
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Friends list */}
      <section>
        <h2 className="font-semibold mb-3">Your friends ({friends.length})</h2>
        {friends.length === 0 ? (
          <p className="text-sm text-text-muted">No friends yet — search for people above!</p>
        ) : (
          <div className="space-y-2">
            {friends.map((f) => (
              <div key={f.id} className="flex items-center gap-3 bg-card border border-white/5 rounded-xl p-3">
                <Link to={`/profile/${f.friend.username}`} className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center font-semibold text-primary overflow-hidden">
                    {f.friend.avatar ? <img src={f.friend.avatar} alt="" className="w-full h-full object-cover" /> : f.friend.displayName[0]?.toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{f.friend.displayName}</p>
                    <p className="text-xs text-text-muted">@{f.friend.username}</p>
                  </div>
                </Link>
                <button onClick={() => message(f.friend.id)} className="text-text-muted hover:text-primary" title="Message"><MessageCircle size={16} /></button>
                <button onClick={() => act(() => removeFriend(f.friend.id), 'Friend removed')} className="text-text-muted hover:text-error" title="Remove friend"><UserX size={16} /></button>
                <button onClick={() => act(() => blockUser(f.friend.id), 'User blocked')} className="text-text-muted hover:text-error" title="Block"><Ban size={16} /></button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
