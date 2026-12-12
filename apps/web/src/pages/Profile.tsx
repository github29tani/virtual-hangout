import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Calendar, UserPlus, UserMinus, Ban, Flag, MessageCircle } from 'lucide-react';
import { getProfile, getFriends, sendFriendRequest, removeFriend, blockUser, createReport, getOrCreateConversation } from '../services/api.ts';
import { useAuthStore } from '../stores/authStore.ts';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/layout/Toast.tsx';
import type { User } from '../types/api.ts';

export function Profile() {
  const { username } = useParams<{ username: string }>();
  const { user: me } = useAuthStore();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [profile, setProfile] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFriend, setIsFriend] = useState(false);
  const [requestSent, setRequestSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!username) return;
    setLoading(true);
    getProfile(username)
      .then(async ({ user }) => {
        setProfile(user);
        if (me && me.id !== user.id) {
          const friends = await getFriends().catch(() => []);
          setIsFriend(friends.some((f) => f.friend.id === user.id));
        }
      })
      .catch((e) => setError(e.message ?? 'User not found'))
      .finally(() => setLoading(false));
  }, [username, me?.id]);

  if (loading) return <div className="max-w-2xl mx-auto px-4 py-16"><div className="animate-pulse space-y-4"><div className="h-24 w-24 rounded-full bg-card" /><div className="h-6 w-48 bg-card rounded" /><div className="h-4 w-96 bg-card rounded" /></div></div>;
  if (error || !profile) return <div className="max-w-2xl mx-auto px-4 py-16 text-center text-error">{error ?? 'User not found'}</div>;

  const isSelf = me?.id === profile.id;

  const handleFriend = async () => {
    if (isFriend) {
      await removeFriend(profile.id);
      setIsFriend(false);
      toast('Friend removed', 'success');
    } else if (requestSent) {
      toast('Request already sent', 'info');
    } else {
      await sendFriendRequest(profile.id);
      setRequestSent(true);
      toast('Friend request sent', 'success');
    }
  };

  const handleMessage = async () => {
    const conv = await getOrCreateConversation(profile.id);
    navigate('/messages', { state: { conversationId: conv.id } });
  };

  const handleBlock = async () => {
    if (!window.confirm(`Block @${profile.username}? They won't be able to message or friend you.`)) return;
    await blockUser(profile.id);
    toast('User blocked', 'success');
    navigate('/dashboard');
  };

  const handleReport = async () => {
    const reason = window.prompt('Reason for reporting this user:');
    if (!reason) return;
    await createReport({ reportedUserId: profile.id, reason });
    toast('Report submitted', 'success');
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <div className="rounded-card bg-card border border-white/5 p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div className="w-24 h-24 rounded-full bg-primary/20 flex items-center justify-center text-3xl font-bold text-primary overflow-hidden flex-shrink-0">
            {profile.avatar ? <img src={profile.avatar} alt="" className="w-full h-full object-cover" /> : profile.displayName[0]?.toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold">{profile.displayName}</h1>
            <p className="text-text-muted">@{profile.username}</p>
            {profile.profile?.status && <p className="text-sm text-secondary mt-1">{profile.profile.status}</p>}
            {profile.profile?.bio && <p className="text-sm text-text-muted mt-2">{profile.profile.bio}</p>}
            <p className="text-xs text-text-muted mt-3 flex items-center gap-1">
              <Calendar size={12} /> Joined {new Date(profile.createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>

        {!isSelf && (
          <div className="flex flex-wrap gap-2 mt-6">
            <button onClick={handleFriend} className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/80">
              {isFriend ? <><UserMinus size={14} /> Remove friend</> : requestSent ? 'Request sent' : <><UserPlus size={14} /> Add friend</>}
            </button>
            <button onClick={handleMessage} className="flex items-center gap-1.5 rounded-lg border border-white/10 px-4 py-2 text-sm hover:border-white/20">
              <MessageCircle size={14} /> Message
            </button>
            <button onClick={handleReport} className="flex items-center gap-1.5 rounded-lg border border-white/10 px-4 py-2 text-sm text-error hover:border-error/40">
              <Flag size={14} /> Report
            </button>
            <button onClick={handleBlock} className="flex items-center gap-1.5 rounded-lg border border-white/10 px-4 py-2 text-sm text-error hover:border-error/40">
              <Ban size={14} /> Block
            </button>
          </div>
        )}
        {isSelf && (
          <Link to="/profile/edit" className="inline-block mt-6 rounded-lg border border-white/10 px-4 py-2 text-sm hover:border-primary/40">
            Edit profile
          </Link>
        )}
      </div>
    </div>
  );
}
