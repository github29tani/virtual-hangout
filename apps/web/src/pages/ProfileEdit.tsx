import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { updateProfile, getMe } from '../services/api.ts';
import { useAuthStore } from '../stores/authStore.ts';
import { useToast } from '../components/layout/Toast.tsx';

export function ProfileEdit() {
  const navigate = useNavigate();
  const { user, setUser } = useAuthStore();
  const { toast } = useToast();
  const [displayName, setDisplayName] = useState('');
  const [avatar, setAvatar] = useState('');
  const [bio, setBio] = useState('');
  const [status, setStatus] = useState('');
  const [visibility, setVisibility] = useState('PUBLIC');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName ?? '');
      setAvatar(user.avatar ?? '');
      setBio(user.profile?.bio ?? '');
      setStatus(user.profile?.status ?? '');
      setVisibility(user.profile?.visibility ?? 'PUBLIC');
    }
  }, [user]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await updateProfile({
        displayName,
        avatar: avatar || null,
        bio: bio || null,
        status: status || null,
        visibility,
      });
      setUser(res.user);
      toast('Profile updated', 'success');
      navigate(`/profile/${res.user.username}`);
    } catch (e: any) {
      toast(e.message ?? 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const inputCls = 'w-full bg-bg-secondary rounded-lg px-3 py-2 text-sm outline-none border border-white/10 focus:border-primary/50';

  return (
    <div className="max-w-xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold mb-6">Edit profile</h1>
      <div className="rounded-card bg-card border border-white/5 p-6 space-y-4">
        <div>
          <label className="text-xs text-text-muted uppercase tracking-wider">Display name</label>
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={`mt-1 ${inputCls}`} maxLength={50} />
        </div>
        <div>
          <label className="text-xs text-text-muted uppercase tracking-wider">Avatar URL</label>
          <input value={avatar} onChange={(e) => setAvatar(e.target.value)} className={`mt-1 ${inputCls}`} placeholder="https://..." />
        </div>
        <div>
          <label className="text-xs text-text-muted uppercase tracking-wider">Status</label>
          <input value={status} onChange={(e) => setStatus(e.target.value)} className={`mt-1 ${inputCls}`} maxLength={100} placeholder="What's on your mind?" />
        </div>
        <div>
          <label className="text-xs text-text-muted uppercase tracking-wider">Bio</label>
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} className={`mt-1 ${inputCls}`} rows={3} maxLength={500} />
        </div>
        <div>
          <label className="text-xs text-text-muted uppercase tracking-wider">Profile visibility</label>
          <select value={visibility} onChange={(e) => setVisibility(e.target.value)} className={`mt-1 ${inputCls}`}>
            <option value="PUBLIC">Public</option>
            <option value="FRIENDS">Friends only</option>
            <option value="PRIVATE">Private</option>
          </select>
        </div>
        <div className="flex gap-2 pt-2">
          <button onClick={save} disabled={saving || !displayName.trim()} className="bg-primary text-white px-5 py-2 rounded-lg text-sm font-medium disabled:opacity-40">
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <button onClick={() => navigate(-1)} className="border border-white/10 px-5 py-2 rounded-lg text-sm">Cancel</button>
        </div>
      </div>
      {void getMe}
    </div>
  );
}
