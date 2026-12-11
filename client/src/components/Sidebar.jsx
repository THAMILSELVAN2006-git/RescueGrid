import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  AlertOctagon,
  Ambulance,
  Building2,
  Users,
  Package,
  GitMerge,
  BarChart3,
  UserCog,
  ScrollText,
  Bell,
  UserCircle,
  PlusCircle,
  ShieldAlert,
  X,
} from 'lucide-react';
import { ROLES } from '../utils/constants';

const ROLE_NAV_ITEMS = {
  [ROLES.ADMIN]: [
    { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/admin/emergencies', label: 'Emergency Requests', icon: AlertOctagon },
    { to: '/admin/assignments', label: 'Assignments', icon: GitMerge },
    { to: '/admin/ambulances', label: 'Ambulances', icon: Ambulance },
    { to: '/admin/hospitals', label: 'Hospitals', icon: Building2 },
    { to: '/admin/volunteers', label: 'Volunteers', icon: Users },
    { to: '/admin/resources', label: 'Resources', icon: Package },
    { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/admin/users', label: 'User Management', icon: UserCog },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
  ],
  [ROLES.CITIZEN]: [
    { to: '/citizen/requests', label: 'My Requests', icon: AlertOctagon },
    { to: '/citizen/report', label: 'Report Emergency', icon: PlusCircle },
  ],
  [ROLES.AMBULANCE]: [
    { to: '/ambulance/dashboard', label: 'Unit Dashboard', icon: Ambulance },
  ],
  [ROLES.HOSPITAL]: [
    { to: '/hospital/dashboard', label: 'Hospital Dashboard', icon: Building2 },
  ],
  [ROLES.VOLUNTEER]: [
    { to: '/volunteer/dashboard', label: 'Volunteer Tasks', icon: Users },
  ],
  [ROLES.RESOURCE_MANAGER]: [
    { to: '/resource/dashboard', label: 'Inventory & Dispatch', icon: Package },
  ],
};

export default function Sidebar({ role, open, onClose }) {
  const roleItems = ROLE_NAV_ITEMS[role] || [];
  const commonItems = [
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/profile', label: 'Profile', icon: UserCircle },
  ];

  const navContent = (
    <div className="flex flex-col h-full bg-navy-900 text-slate-300 w-64 select-none">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-navy-800">
        <NavLink to="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-brand-600 text-white flex items-center justify-center shadow">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-white leading-tight">
              RescueGrid
            </p>
            <p className="text-[11px] text-slate-400">
              {role === ROLES.ADMIN ? 'Command Center' : 'Coordination Portal'}
            </p>
          </div>
        </NavLink>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
          className="lg:hidden text-slate-400 hover:text-white p-1"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Links */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {roleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}

        <div className="pt-3 mt-3 border-t border-navy-800 space-y-1">
          {commonItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Bottom Prototype Disclaimer */}
      <div className="p-3 border-t border-navy-800">
        <div className="rounded-lg bg-navy-800/80 border border-navy-700 p-2.5 text-[11px] leading-relaxed text-slate-400">
          Simulation Demo Only. Not an official 112 emergency dispatch service.
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop static sidebar */}
      <aside className="hidden lg:block shrink-0">{navContent}</aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-navy-950/60"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-50 h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}
