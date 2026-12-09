import { useLocale } from '../state/LocaleContext';
import LocalizedText from './LocalizedText';
import React from 'react';
import clsx from 'clsx';
import { NavLink } from 'react-router-dom';
import { BarChart3, Bell, Bot, CalendarDays, ClipboardList, FileHeart, Home, LayoutDashboard, LogOut, MapPinned, Phone, Pill, ReceiptText, ScrollText, Search, Stethoscope, UserRound, Users, Wallet } from 'lucide-react';
import Brand from './Brand';
import ProfileAvatar from './ProfileAvatar';
import { useAuth } from '../state/AuthContext';

// `to` values are part of the app's routing contract; `group` and `primary` are presentation only.
// `primary` items (four per role) fill the mobile bottom bar; everything stays reachable from the sidebar and the More sheet.
export const navConfig = {
  patient: [
    { to: '/patient', label: 'Home', icon: Home, group: 'Care', primary: true },
    { to: '/doctors', label: 'Find Doctors', icon: Search, group: 'Care', primary: true },
    { to: '/village-visits', label: 'Village Visits', icon: MapPinned, group: 'Care' },
    { to: '/appointments', label: 'Appointments', icon: CalendarDays, group: 'Care', primary: true },
    { to: '/ai-assistant', label: 'AI Assistant', icon: Bot, group: 'Care' },
    { to: '/communications', label: 'Calls & follow-ups', icon: Phone, group: 'Care' },
    { to: '/records', label: 'Medical Records', icon: FileHeart, group: 'Records', primary: true },
    { to: '/prescriptions', label: 'Prescriptions', icon: Pill, group: 'Records' },
    { to: '/receipts', label: 'Receipts', icon: ReceiptText, group: 'Records' },
    { to: '/notifications', label: 'Notifications', icon: Bell, group: 'Account' },
    { to: '/profile', label: 'Profile', icon: UserRound, group: 'Account' }
  ],
  doctor: [
    { to: '/doctor', label: 'Dashboard', icon: LayoutDashboard, group: 'Practice', primary: true },
    { to: '/doctor/schedule', label: 'Village Schedule', icon: MapPinned, group: 'Practice', primary: true },
    { to: '/appointments', label: 'Appointments', icon: CalendarDays, group: 'Practice', primary: true },
    { to: '/communications', label: 'Calls & follow-ups', icon: Phone, group: 'Practice' },
    { to: '/records', label: 'Patient Records', icon: ClipboardList, group: 'Records', primary: true },
    { to: '/prescriptions', label: 'Prescriptions', icon: Pill, group: 'Records' },
    { to: '/notifications', label: 'Notifications', icon: Bell, group: 'Account' },
    { to: '/profile', label: 'Profile', icon: UserRound, group: 'Account' }
  ],
  admin: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, group: 'Insight', primary: true },
    { to: '/admin/reports', label: 'Reports', icon: BarChart3, group: 'Insight', primary: true },
    { to: '/admin/doctors', label: 'Doctor Verification', icon: Stethoscope, group: 'People', primary: true },
    { to: '/admin/patients', label: 'Patients', icon: Users, group: 'People' },
    { to: '/admin/appointments', label: 'Appointments', icon: CalendarDays, group: 'Operations', primary: true },
    { to: '/admin/schedules', label: 'Village Schedules', icon: MapPinned, group: 'Operations' },
    { to: '/admin/invoices', label: 'Billing', icon: Wallet, group: 'Operations' },
    { to: '/communications', label: 'Calls & follow-ups', icon: Phone, group: 'Operations' },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText, group: 'System' },
    { to: '/notifications', label: 'Notifications', icon: Bell, group: 'System' }
  ]
};

/** Groups a role's items in order of first appearance: [[group, items], ...]. */
export function groupNav(items) {
  const groups = new Map();
  items.forEach((item) => {
    const key = item.group || 'Menu';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  });
  return [...groups.entries()];
}

export function UnreadPill({ count, className }) {
  if (!count) return null;
  return (
    <span className={clsx('ml-auto inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-earth-600 px-1.5 text-[0.7rem] font-semibold leading-none text-white', className)}>
      {count > 99 ? '99+' : count}
      <span className="sr-only"> unread</span>
    </span>
  );
}

export function NavItem({ item, unread, onNavigate }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end
      onClick={onNavigate}
      className={({ isActive }) =>
        clsx(
          'group relative flex min-h-[40px] items-center gap-3 rounded-md px-3 text-sm font-medium',
          isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-paper-sunken hover:text-slate-950'
        )
      }
    >
      {({ isActive }) => (
        <>
          <span
            aria-hidden="true"
            className={clsx('absolute inset-y-2 left-0 w-[3px] rounded-r-full', isActive ? 'bg-brand-600' : 'bg-transparent')}
          />
          <Icon size={18} strokeWidth={1.8} aria-hidden="true" className={isActive ? 'text-brand-700' : 'text-slate-400 group-hover:text-slate-600'} />
          <span className="truncate"><LocalizedText text={item.label} /></span>
          {item.to === '/notifications' && <UnreadPill count={unread} />}
        </>
      )}
    </NavLink>
  );
}

export default function Sidebar({ role, unread = 0 }) {
  const { translate } = useLocale();
  const { user, logout } = useAuth();
  const items = navConfig[role] || navConfig.patient;

  return (
    <aside className="hidden w-64 shrink-0 border-r border-line bg-paper-raised lg:block">
      <div className="sticky top-0 flex h-screen flex-col px-3 py-5">
      <div className="px-2">
        <Brand />
      </div>
      <nav aria-label={translate('Main')} className="mt-7 flex flex-1 flex-col gap-5 overflow-y-auto">
        {groupNav(items).map(([group, groupItems]) => (
          <div key={group}>
            <p className="mb-1.5 px-3 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-slate-400">
              <LocalizedText text={group} />
            </p>
            <div className="flex flex-col gap-0.5">
              {groupItems.map((item) => <NavItem key={item.to} item={item} unread={unread} />)}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-4 rounded-lg bg-paper-sunken p-3">
        <div className="flex items-center gap-3">
          <ProfileAvatar name={user?.name} role={user?.role} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-950">{user?.name || 'Arogya user'}</p>
            <p className="text-xs capitalize text-slate-500"><LocalizedText text={user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : ''} /></p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-md border border-line bg-white text-sm font-semibold text-slate-700 hover:border-line-strong hover:text-slate-950"
        >
          <LogOut size={16} aria-hidden="true" /> <LocalizedText text="Logout" />
        </button>
      </div>
      </div>
    </aside>
  );
}
