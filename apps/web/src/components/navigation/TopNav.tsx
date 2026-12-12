import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Plus, Video, Bell, Users, MessageCircle, Settings, Shield } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore.ts';
import { useToast } from '../layout/Toast.tsx';

export function TopNav() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleLogout = async () => {
    await logout();
    toast('Logged out successfully', 'success');
    void navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-bg-secondary/80 backdrop-blur-md">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2 font-bold text-xl">
          <Video size={22} className="text-primary" />
          <span className="bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            Virtual Hangout
          </span>
        </Link>

        <div className="hidden sm:flex items-center gap-6 text-sm text-text-muted">
          <Link to="/" className="hover:text-text-main transition-colors">
            Home
          </Link>
          {user && (
            <>
              <Link to="/discover" className="hover:text-text-main transition-colors">Discover</Link>
              <Link to="/rooms" className="hover:text-text-main transition-colors">Rooms</Link>
              <Link to="/friends" className="hover:text-text-main transition-colors">Friends</Link>
              <Link to="/messages" className="hover:text-text-main transition-colors">Messages</Link>
              <Link to="/dashboard" className="hover:text-text-main transition-colors">Dashboard</Link>
            </>
          )}
          <Link to="/features" className="hover:text-text-main transition-colors">
            Features
          </Link>
          <Link to="/about" className="hover:text-text-main transition-colors">
            About
          </Link>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <Link
                to="/rooms/create"
                className="hidden sm:flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-soft transition-colors"
              >
                <Plus size={14} />
                Create Room
              </Link>
              <Link to="/notifications" className="rounded-lg p-2 text-text-muted hover:text-text-main hover:bg-white/5 transition-colors" title="Notifications">
                <Bell size={16} />
              </Link>
              <Link to="/friends" className="sm:hidden rounded-lg p-2 text-text-muted hover:text-text-main" title="Friends">
                <Users size={16} />
              </Link>
              <Link to="/messages" className="sm:hidden rounded-lg p-2 text-text-muted hover:text-text-main" title="Messages">
                <MessageCircle size={16} />
              </Link>
              {user.role === 'ADMIN' && (
                <Link to="/admin" className="rounded-lg p-2 text-text-muted hover:text-text-main hover:bg-white/5 transition-colors" title="Admin">
                  <Shield size={16} />
                </Link>
              )}
              <Link to="/settings" className="rounded-lg p-2 text-text-muted hover:text-text-main hover:bg-white/5 transition-colors" title="Settings">
                <Settings size={16} />
              </Link>
              <Link
                to={`/profile/${user.username}`}
                className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-text-muted hover:text-text-main hover:bg-white/5 transition-colors"
              >
                {user.avatar ? (
                  <img src={user.avatar} alt={user.displayName} className="h-6 w-6 rounded-full" />
                ) : (
                  <div className="h-6 w-6 rounded-full bg-primary flex items-center justify-center text-xs font-bold text-white">
                    {user.displayName[0]?.toUpperCase()}
                  </div>
                )}
                <span className="hidden sm:block">{user.displayName}</span>
              </Link>
              <button
                onClick={() => void handleLogout()}
                className="rounded-lg p-2 text-text-muted hover:text-text-main hover:bg-white/5 transition-colors"
                aria-label="Log out"
              >
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm text-text-muted hover:text-text-main transition-colors px-3 py-1.5">
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-soft transition-colors"
              >
                Create Account
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
