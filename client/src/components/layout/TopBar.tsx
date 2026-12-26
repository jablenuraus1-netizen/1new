import React, { useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, ChevronRight, Home, Moon, Search, Settings, Sun } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { isNavItemActive, NAV_GROUPS, NAV_ITEMS } from '../../lib/constants';
import { useAuthStore } from '../../store/auth.store';
import { useUiStore } from '../../store/ui.store';
import { usePermission } from '../../hooks/usePermission';
import { Avatar } from '../ui/Avatar';
import { UniversalSearchModal } from './UniversalSearch';

export function TopBar() {
  const user = useAuthStore((s) => s.user);
  const { hasRole } = usePermission();
  const {
    darkMode,
    toggleDarkMode,
    universalSearchOpen,
    universalSearchSeed,
    openUniversalSearch,
    closeUniversalSearch,
  } = useUiStore();
  const navigate = useNavigate();
  const location = useLocation();

  const desktopSearchTriggerRef = useRef<HTMLInputElement | null>(null);
  const mobileSearchTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (universalSearchOpen) closeUniversalSearch();
        else openUniversalSearch('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [universalSearchOpen, openUniversalSearch, closeUniversalSearch]);

  const { data: notifData } = useQuery<any>({
    queryKey: ['system-notifications'],
    queryFn: () => apiFetch('/system/notifications'),
    staleTime: 30_000,
  });

  const unreadCount: number = useMemo(() => {
    if (typeof notifData?.summary?.unread === 'number') return notifData.summary.unread;
    if (typeof notifData?.summary?.unreadCount === 'number') return notifData.summary.unreadCount;
    const list: any[] = notifData?.notifications ?? [];
    return list.filter((n) => !n.isRead && !n.readAt).length;
  }, [notifData]);

  const activeBreadcrumb = useMemo(() => {
    const item =
      NAV_ITEMS.find((i) => isNavItemActive(i.to, location.pathname, location.search)) ??
      NAV_ITEMS.find((i) => i.to.split('?')[0] === location.pathname);
    if (!item) {
      return { group: 'Workspace', page: 'Overview', groupHome: '/' };
    }
    const group = NAV_GROUPS.find((g) => g.id === item.groupId);
    const groupItems = NAV_ITEMS.filter((i) => i.groupId === item.groupId);
    return {
      group: group?.label ?? item.group ?? 'Workspace',
      page: item.label,
      groupHome: groupItems[0]?.to ?? '/',
    };
  }, [location.pathname, location.search]);

  const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform);
  const fullName = `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || 'Super User';
  const primaryRole = user?.roles?.[0]?.replace(/_/g, ' ') ?? 'Staff';

  return (
    <>
      <header className="shrink-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-sm no-print">
        <div className="flex items-center justify-between gap-4 px-4 md:px-6 lg:px-7 h-14 md:h-16">
          {/* Left: Contextual Breadcrumb (Desktop) / Wordmark (Mobile) */}
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="md:hidden text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap"
            >
              Evercare HMS
            </button>
            <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1.5 text-sm min-w-0">
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label="Command Dashboard"
                title="Home"
                className="inline-flex items-center justify-center h-6 w-6 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Home className="h-3.5 w-3.5" />
              </button>
              <ChevronRight className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600 hidden lg:inline shrink-0" aria-hidden="true" />
              <button
                type="button"
                onClick={() => navigate(activeBreadcrumb.groupHome)}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 truncate max-w-[170px] hidden lg:inline transition-colors"
              >
                {activeBreadcrumb.group}
              </button>
              <ChevronRight className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600 shrink-0" aria-hidden="true" />
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[230px]">
                {activeBreadcrumb.page}
              </span>
            </nav>
          </div>

          {/* Center: Universal Search Bar (Desktop/Tablet) */}
          <div className="hidden md:flex items-center gap-2 w-full max-w-md mx-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-500/20 px-3 h-9 transition-all">
            <Search className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
            <input
              ref={desktopSearchTriggerRef}
              type="text"
              value=""
              onClick={() => openUniversalSearch('')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  openUniversalSearch('');
                }
              }}
              onChange={(e) => {
                const val = e.target.value;
                if (val) openUniversalSearch(val);
              }}
              placeholder="Search patients, doctors, modules…"
              aria-label="Universal search"
              className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none cursor-text"
            />
            <kbd className="inline-flex items-center rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              {isMac ? '⌘K' : 'Ctrl K'}
            </kbd>
          </div>

          {/* Right: Clean Functional Utility Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openUniversalSearch('')}
              aria-label="Search"
              className="md:hidden h-9 w-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/notifications')}
              aria-label={`Notifications (${unreadCount} unread)`}
              title={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
              className="relative h-9 w-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-semibold tabular-nums flex items-center justify-center ring-2 ring-white dark:ring-[#111827]">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              title={darkMode ? 'Light mode' : 'Dark mode'}
              className="h-9 w-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {hasRole('ADMIN', 'SUPER_ADMIN') && (
              <button
                type="button"
                onClick={() => navigate('/settings')}
                aria-label="Settings"
                title="Settings"
                className="hidden sm:flex h-9 w-9 rounded-lg items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
              >
                <Settings className="h-4 w-4" />
              </button>
            )}

            <span className="hidden sm:block h-5 w-px bg-slate-200 dark:bg-slate-700 mx-1" aria-hidden="true" />

            <button
              type="button"
              onClick={() => navigate('/profile')}
              aria-label="Open profile"
              title={`${fullName} (${primaryRole})`}
              className="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <Avatar
                src={user?.avatarUrl}
                name={fullName}
                size="xs"
                shape="rounded"
                className="!h-7 !w-7 !rounded-md"
              />
              <div className="hidden xl:block text-left leading-tight">
                <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100 max-w-[130px] truncate">
                  {fullName}
                </span>
                <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 max-w-[130px] truncate">
                  {primaryRole}
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden px-4 pb-2.5">
          <button
            ref={mobileSearchTriggerRef}
            type="button"
            onClick={() => openUniversalSearch('')}
            className="w-full h-10 flex items-center gap-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 text-left text-sm text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="truncate">Search patients, doctors, modules…</span>
          </button>
        </div>
      </header>

      <UniversalSearchModal
        open={universalSearchOpen}
        initialQuery={universalSearchSeed}
        onClose={closeUniversalSearch}
        restoreFocusRef={desktopSearchTriggerRef}
      />
    </>
  );
}
