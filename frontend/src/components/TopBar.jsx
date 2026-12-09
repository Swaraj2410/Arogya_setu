import { useLocale } from '../state/LocaleContext';
import LocalizedText from './LocalizedText';
import React from 'react';
import { Bell, LogOut, Menu } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import Brand from './Brand';
import LanguageSelector from './LanguageSelector';
import ProfileAvatar from './ProfileAvatar';
import { useAuth } from '../state/AuthContext';

const HOME_PATHS = ['/patient', '/doctor', '/admin'];

/**
 * Page bar: the page title (the page's single h1), a greeting on role home pages only, and account actions.
 * The unread count is fetched once by DashboardLayout and passed in, so the sidebar and this bar share one request.
 */
export default function TopBar({ title, subtitle, unread = 0, onOpenMenu, menuOpen = false }) {
  const { translate } = useLocale();
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const isHome = HOME_PATHS.includes(pathname);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <header className="sticky top-0 z-30 -mx-3 border-b border-line bg-paper/90 px-3 py-3 backdrop-blur supports-[backdrop-filter]:bg-paper/75 sm:-mx-5 sm:px-5 lg:mx-0 lg:px-0">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link to={user?.role ? `/${user.role}` : '/'} className="shrink-0 lg:hidden" aria-label={translate('Arogya Rural home')}>
            <Brand compact />
          </Link>
          <div className="min-w-0">
            {isHome && (
              <p className="truncate text-xs font-semibold text-brand-700">
                <LocalizedText text={greeting} />, {user?.name?.split(' ')[0] || 'there'}
              </p>
            )}
            <h1 className="truncate text-base font-semibold text-slate-950 sm:text-lg"><LocalizedText text={title} /></h1>
            {subtitle && <p className="hidden truncate text-sm text-slate-500 md:block"><LocalizedText text={subtitle} /></p>}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden sm:block">
            <LanguageSelector compact />
          </div>
          <Link
            to="/notifications"
            title={translate('Notifications')}
            aria-label={translate('Notifications')}
            className="relative flex h-10 w-10 items-center justify-center rounded-md border border-line bg-white text-slate-700 hover:border-line-strong hover:text-slate-950"
          >
            <Bell size={18} aria-hidden="true" />
            {unread > 0 && (
              <span className="absolute -right-1.5 -top-1.5 min-w-[1.25rem] rounded-full bg-earth-600 px-1 text-center text-[0.7rem] font-semibold leading-5 text-white ring-2 ring-paper">
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </Link>
          <Link to="/profile" className="hidden items-center gap-2 rounded-md border border-line bg-white py-1 pl-1 pr-3 hover:border-line-strong sm:flex">
            <ProfileAvatar name={user?.name} role={user?.role} size="sm" />
            <span className="max-w-28 truncate text-sm font-semibold text-slate-800">{user?.name}</span>
          </Link>
          <button
            type="button"
            onClick={logout}
            title={translate('Logout')}
            aria-label={translate('Logout')}
            className="hidden h-10 w-10 items-center justify-center rounded-md bg-slate-900 text-white hover:bg-slate-800 sm:flex"
          >
            <LogOut size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={translate('Open navigation')}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={onOpenMenu}
            className="flex h-11 w-11 items-center justify-center rounded-md border border-line bg-white text-slate-700 lg:hidden"
          >
            <Menu size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
