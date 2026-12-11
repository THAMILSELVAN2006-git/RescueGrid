import { Link } from 'react-router-dom';
import { Bell, LogOut, Menu, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { ROLE_LABELS } from '../utils/constants';

export default function Topbar({ onOpenMenu, searchQuery = '', onSearchChange = null }) {
  const { user, logout } = useAuth();
  const { connected, unreadCount } = useSocket();

  const todayStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
        >
          <Menu className="w-5 h-5" />
        </button>

        {onSearchChange ? (
          <div className="relative max-w-md w-full hidden sm:block">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search request ID, location, unit..."
              aria-label="Global search"
              className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500"
            />
          </div>
        ) : (
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-slate-700">
              Tamil Nadu Coordination Prototype
            </span>
            <span>•</span>
            <span>Coimbatore Demo</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <span
          title={connected ? 'Live updates connected' : 'Live updates offline'}
          className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-500 px-2.5 py-1 rounded-full bg-slate-100"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              connected ? 'bg-emerald-500' : 'bg-slate-400'
            }`}
          />
          {todayStr}
        </span>

        <Link
          to="/notifications"
          aria-label={`Notifications (${unreadCount} unread)`}
          className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>

        <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 font-bold text-xs flex items-center justify-center">
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div className="leading-tight">
            <p className="text-xs font-semibold text-slate-900 max-w-[140px] truncate">
              {user?.name}
            </p>
            <p className="text-[11px] text-slate-500">
              {ROLE_LABELS[user?.role] || user?.role}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          title="Sign out"
          aria-label="Sign out"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden md:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
