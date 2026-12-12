import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Users, ShieldBan, Flag, ScrollText, BarChart3, Search } from 'lucide-react';
import {
  adminStats, adminListUsers, adminUpdateUserStatus, adminListRooms, adminCloseRoom,
  adminListReports, adminUpdateReport, adminAuditLogs,
} from '../services/api.ts';
import { useAuthStore } from '../stores/authStore.ts';
import { useToast } from '../components/layout/Toast.tsx';
import type { AdminStats, AdminUser, AdminReport, AuditLog, Room } from '../types/api.ts';

type Tab = 'overview' | 'users' | 'rooms' | 'reports' | 'audit';
const TABS: Array<{ id: Tab; label: string; icon: React.ReactNode; path: string }> = [
  { id: 'overview', label: 'Overview', icon: <BarChart3 size={15} />, path: '/admin' },
  { id: 'users', label: 'Users', icon: <Users size={15} />, path: '/admin/users' },
  { id: 'rooms', label: 'Rooms', icon: <ShieldBan size={15} />, path: '/admin/rooms' },
  { id: 'reports', label: 'Reports', icon: <Flag size={15} />, path: '/admin/reports' },
  { id: 'audit', label: 'Audit log', icon: <ScrollText size={15} />, path: '/admin/audit' },
];

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-card bg-card border border-white/5 p-5">
      <p className="text-2xl font-bold text-primary">{value}</p>
      <p className="text-sm text-text-muted mt-1">{label}</p>
    </div>
  );
}

export function Admin() {
  const { user } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const tab = (TABS.find((t) => location.pathname.startsWith(t.path) && t.path !== '/admin')?.id ?? 'overview') as Tab;

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<{ items: AdminUser[]; total: number } | null>(null);
  const [rooms, setRooms] = useState<{ items: Array<Room & { host?: { username: string } }>; total: number } | null>(null);
  const [reports, setReports] = useState<{ items: AdminReport[]; total: number } | null>(null);
  const [audit, setAudit] = useState<{ items: AuditLog[]; total: number } | null>(null);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('PENDING');

  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    adminStats().then(setStats).catch(() => {});
  }, [user?.role]);

  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    if (tab === 'users') adminListUsers({ q: q || undefined }).then(setUsers).catch(() => {});
    if (tab === 'rooms') adminListRooms({ q: q || undefined }).then(setRooms).catch(() => {});
    if (tab === 'reports') adminListReports({ status: statusFilter || undefined }).then(setReports).catch(() => {});
    if (tab === 'audit') adminAuditLogs().then(setAudit).catch(() => {});
  }, [tab, q, statusFilter, user?.role]);

  if (user && user.role !== 'ADMIN') {
    return <div className="max-w-2xl mx-auto px-4 py-16 text-center text-error">Admin access required.</div>;
  }

  const setUserStatus = async (userId: string, status: string) => {
    const reason = status !== 'ACTIVE' ? window.prompt(`Reason for ${status.toLowerCase()}:`) ?? '' : '';
    try {
      await adminUpdateUserStatus(userId, status, reason);
      toast(`User ${status.toLowerCase()}`, 'success');
      adminListUsers({ q: q || undefined }).then(setUsers);
      adminStats().then(setStats);
    } catch (e: any) { toast(e.message ?? 'Failed', 'error'); }
  };

  const closeRoom = async (roomId: string) => {
    const reason = window.prompt('Reason for closing this room:') ?? '';
    try {
      await adminCloseRoom(roomId, reason);
      toast('Room closed', 'success');
      adminListRooms({ q: q || undefined }).then(setRooms);
      adminStats().then(setStats);
    } catch (e: any) { toast(e.message ?? 'Failed', 'error'); }
  };

  const reviewReport = async (id: string, status: string) => {
    const notes = window.prompt('Notes (optional):') ?? undefined;
    try {
      await adminUpdateReport(id, status, notes);
      toast('Report updated', 'success');
      adminListReports({ status: statusFilter || undefined }).then(setReports);
      adminStats().then(setStats);
    } catch (e: any) { toast(e.message ?? 'Failed', 'error'); }
  };

  const inputCls = 'bg-bg-secondary rounded-lg px-3 py-2 text-sm outline-none border border-white/10 focus:border-primary/50';

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Admin</h1>

      <div className="flex gap-1 border-b border-white/10 mb-6 overflow-x-auto">
        {TABS.map((t) => (
          <Link
            key={t.id}
            to={t.path}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px whitespace-nowrap ${tab === t.id ? 'border-primary text-primary' : 'border-transparent text-text-muted hover:text-text-main'}`}
          >
            {t.icon} {t.label}
          </Link>
        ))}
      </div>

      {tab === 'overview' && stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard label="Total users" value={stats.users} />
          <StatCard label="Active users" value={stats.activeUsers} />
          <StatCard label="Total rooms" value={stats.rooms} />
          <StatCard label="Active rooms" value={stats.activeRooms} />
          <StatCard label="Chat messages" value={stats.messages} />
          <StatCard label="Pending reports" value={stats.pendingReports} />
          <StatCard label="Suspended users" value={stats.suspended} />
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1 max-w-sm">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search users..." className={`w-full pl-9 ${inputCls}`} />
            </div>
          </div>
          <div className="rounded-card bg-card border border-white/5 overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-text-muted border-b border-white/10">
                <th className="px-4 py-3">User</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3"></th>
              </tr></thead>
              <tbody>
                {users?.items.map((u) => (
                  <tr key={u.id} className="border-b border-white/5 last:border-0">
                    <td className="px-4 py-3">
                      <p className="font-medium">{u.displayName}</p>
                      <p className="text-xs text-text-muted">@{u.username} · {u.email}</p>
                    </td>
                    <td className="px-4 py-3">{u.role}</td>
                    <td className="px-4 py-3"><span className={u.status === 'ACTIVE' ? 'text-success' : 'text-error'}>{u.status}</span></td>
                    <td className="px-4 py-3 text-text-muted">{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      {u.status === 'ACTIVE' ? (
                        <button onClick={() => setUserStatus(u.id, 'SUSPENDED')} className="text-xs text-warning hover:underline">Suspend</button>
                      ) : (
                        <button onClick={() => setUserStatus(u.id, 'ACTIVE')} className="text-xs text-success hover:underline">Reactivate</button>
                      )}
                      {u.status !== 'BANNED' && (
                        <button onClick={() => setUserStatus(u.id, 'BANNED')} className="ml-3 text-xs text-error hover:underline">Ban</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users && users.items.length === 0 && <p className="p-6 text-sm text-text-muted text-center">No users found.</p>}
          </div>
        </div>
      )}

      {tab === 'rooms' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search rooms..." className={`flex-1 max-w-sm ${inputCls}`} />
          </div>
          <div className="rounded-card bg-card border border-white/5 overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-text-muted border-b border-white/10">
                <th className="px-4 py-3">Room</th><th className="px-4 py-3">Host</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Status</th><th className="px-4 py-3"></th>
              </tr></thead>
              <tbody>
                {rooms?.items.map((r) => (
                  <tr key={r.id} className="border-b border-white/5 last:border-0">
                    <td className="px-4 py-3">
                      <Link to={`/rooms/${r.id}`} className="font-medium text-primary hover:underline">{r.name}</Link>
                    </td>
                    <td className="px-4 py-3">{r.host?.username ?? '—'}</td>
                    <td className="px-4 py-3">{r.type}</td>
                    <td className="px-4 py-3"><span className={r.status === 'ACTIVE' ? 'text-success' : 'text-text-muted'}>{r.status}</span></td>
                    <td className="px-4 py-3">
                      {r.status !== 'CLOSED' && (
                        <button onClick={() => closeRoom(r.id)} className="text-xs text-error hover:underline">Force close</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rooms && rooms.items.length === 0 && <p className="p-6 text-sm text-text-muted text-center">No rooms found.</p>}
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputCls}>
              <option value="PENDING">Pending</option>
              <option value="REVIEWED">Reviewed</option>
              <option value="RESOLVED">Resolved</option>
              <option value="DISMISSED">Dismissed</option>
              <option value="">All</option>
            </select>
          </div>
          <div className="space-y-3">
            {reports?.items.map((r) => (
              <div key={r.id} className="rounded-card bg-card border border-white/5 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{r.reason}</p>
                    {r.description && <p className="text-sm text-text-muted mt-1">{r.description}</p>}
                    <p className="text-xs text-text-muted mt-2">
                      by {r.reporter?.displayName ?? 'unknown'} · {new Date(r.createdAt).toLocaleString()} ·
                      {r.reportedUser && <> reported <span className="text-error">@{r.reportedUser.username}</span></>}
                    </p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${r.status === 'PENDING' ? 'bg-warning/10 text-warning' : 'bg-white/10 text-text-muted'}`}>{r.status}</span>
                </div>
                {r.status === 'PENDING' && (
                  <div className="flex gap-2 mt-3">
                    <button onClick={() => reviewReport(r.id, 'RESOLVED')} className="text-xs bg-success/10 text-success border border-success/30 rounded-lg px-3 py-1.5">Resolve</button>
                    <button onClick={() => reviewReport(r.id, 'DISMISSED')} className="text-xs bg-white/5 text-text-muted border border-white/10 rounded-lg px-3 py-1.5">Dismiss</button>
                  </div>
                )}
              </div>
            ))}
            {reports && reports.items.length === 0 && <p className="text-sm text-text-muted text-center py-8">No reports.</p>}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="rounded-card bg-card border border-white/5 overflow-hidden">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-text-muted border-b border-white/10">
              <th className="px-4 py-3">Action</th><th className="px-4 py-3">Moderator</th><th className="px-4 py-3">Target</th><th className="px-4 py-3">Reason</th><th className="px-4 py-3">When</th>
            </tr></thead>
            <tbody>
              {audit?.items.map((l) => (
                <tr key={l.id} className="border-b border-white/5 last:border-0">
                  <td className="px-4 py-3 font-mono text-xs">{l.action}</td>
                  <td className="px-4 py-3">{l.moderator?.username ?? '—'}</td>
                  <td className="px-4 py-3 text-xs text-text-muted">{l.targetId ?? '—'}</td>
                  <td className="px-4 py-3 text-text-muted text-xs">{l.reason ?? '—'}</td>
                  <td className="px-4 py-3 text-text-muted text-xs">{new Date(l.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {audit && audit.items.length === 0 && <p className="p-6 text-sm text-text-muted text-center">No audit entries.</p>}
        </div>
      )}
      {void navigate}
    </div>
  );
}
