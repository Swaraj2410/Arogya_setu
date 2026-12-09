import { useLocale } from '../state/LocaleContext';
import React, { useEffect, useState } from 'react';
import clsx from 'clsx';
import { NavLink, useLocation } from 'react-router-dom';
import { LogOut, MoreHorizontal } from 'lucide-react';
import api from '../api/client';
import Sidebar, { groupNav, navConfig, NavItem } from '../components/Sidebar';
import TopBar from '../components/TopBar';
import Sheet from '../components/Sheet';
import LanguageSelector from '../components/LanguageSelector';
import LocalizedText from '../components/LocalizedText';
import { useAuth } from '../state/AuthContext';

// One unread-count request for the whole shell (same endpoint and refresh triggers as before).
function useUnreadCount(userId) {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = () => api.get('/notifications/unread-count').then((r) => { if (active) setUnread(r.data.unread); }).catch(() => {});
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('arogya:notifications', refresh);
    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
      window.removeEventListener('arogya:notifications', refresh);
    };
  }, [userId]);
  return unread;
}

export default function DashboardLayout({ role, title, subtitle, children }) {
  const { translate } = useLocale();
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const unread = useUnreadCount(user?.id);
  const [moreOpen, setMoreOpen] = useState(false);
  const items = navConfig[role] || navConfig.patient;
  const primary = items.filter((item) => item.primary).slice(0, 4);
  const moreActive = !primary.some((item) => item.to === pathname);

  useEffect(() => { setMoreOpen(false); }, [pathname]);

  return (
    <div className="app-surface min-h-screen text-slate-950">
      <div className="flex">
        <Sidebar role={role} unread={unread} />
        <main className="min-w-0 flex-1 px-3 pb-24 sm:px-5 lg:px-8 lg:pb-10">
          <div className="mx-auto max-w-[1180px]">
            <TopBar title={title} subtitle={subtitle} unread={unread} onOpenMenu={() => setMoreOpen(true)} menuOpen={moreOpen} />
            <div className="page-enter mt-5 space-y-5">{children}</div>
          </div>
        </main>
      </div>

      <nav aria-label={translate('Primary')} className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-2 pt-1.5 backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          {primary.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end
                className={({ isActive }) =>
                  clsx(
                    'flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-md px-1 text-[11px] font-semibold leading-tight',
                    isActive ? 'text-brand-800' : 'text-slate-500'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={clsx('flex h-7 w-12 items-center justify-center rounded-full', isActive && 'bg-brand-100')}>
                      <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <span className="max-w-full truncate"><LocalizedText text={item.label} /></span>
                  </>
                )}
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            aria-controls="mobile-navigation"
            className={clsx('relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-md px-1 text-[11px] font-semibold leading-tight', moreActive ? 'text-brand-800' : 'text-slate-500')}
          >
            <span className={clsx('flex h-7 w-12 items-center justify-center rounded-full', moreActive && 'bg-brand-100')}>
              <MoreHorizontal size={19} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <LocalizedText text="More" />
            {unread > 0 && <span className="absolute right-3 top-1 h-2 w-2 rounded-full bg-earth-600" aria-hidden="true" />}
          </button>
        </div>
      </nav>

      <Sheet id="mobile-navigation" open={moreOpen} onClose={() => setMoreOpen(false)} title="Menu">
        <nav aria-label={translate('All destinations')} className="space-y-4 pb-4">
          {groupNav(items).map(([group, groupItems]) => (
            <div key={group}>
              <p className="mb-1 px-3 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-slate-400"><LocalizedText text={group} /></p>
              <div className="grid gap-0.5">
                {groupItems.map((item) => <NavItem key={item.to} item={item} unread={unread} onNavigate={() => setMoreOpen(false)} />)}
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between gap-3 rounded-lg bg-paper-sunken p-3">
            <LanguageSelector />
            <button type="button" onClick={logout} className="flex h-11 items-center gap-2 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white">
              <LogOut size={16} aria-hidden="true" /> <LocalizedText text="Logout" />
            </button>
          </div>
        </nav>
      </Sheet>
    </div>
  );
}
