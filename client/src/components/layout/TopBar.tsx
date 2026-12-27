import React, { useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  ChevronRight,
  HeartPulse,
  Home,
  Moon,
  Search,
  Settings,
  Siren,
  Sun,
} from 'lucide-react';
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

  const { data: dashboardData } = useQuery<any>({
    queryKey: ['dashboard-summary'],
    queryFn: () => apiFetch('/dashboard/summary'),
    staleTime: 60_000,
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
      return { group: 'Clinical Operations', page: 'Command Overview', groupHome: '/' };
    }
    const group = NAV_GROUPS.find((g) => g.id === item.groupId);
    const groupItems = NAV_ITEMS.filter((i) => i.groupId === item.groupId);
    return {
      group: group?.label ?? item.group ?? 'Clinical Directorate',
      page: item.label,
      groupHome: groupItems[0]?.to ?? '/',
    };
  }, [location.pathname, location.search]);

  const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform);
  const fullName = `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || 'Clinical Admin';
  const primaryRole = user?.roles?.[0]?.replace(/_/g, ' ') ?? 'Medical Staff';

  const emergencyCount = typeof dashboardData?.kpis?.activeEmergency === 'number' ? dashboardData.kpis.activeEmergency : 0;
  const occupancyRate =
    typeof dashboardData?.kpis?.occupancyRate === 'number' && Number.isFinite(dashboardData.kpis.occupancyRate)
      ? dashboardData.kpis.occupancyRate
      : null;

  return (
    <>
      <header className="shrink-0 z-30 border-b border-black/[0.06] dark:border-white/[0.08] bg-white/80 dark:bg-[#08090D]/85 backdrop-blur-xl no-print transition-colors">
        <div className="flex items-center justify-between gap-3 px-4 md:px-6 lg:px-7 h-14 md:h-16">
          {/* Left: Breadcrumbs & Status Indicator */}
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="md:hidden flex items-center gap-2 text-sm font-bold tracking-tight text-[#08090D] dark:text-[#F5F5F7] whitespace-nowrap"
            >
              <span className="h-7 w-7 rounded-lg bg-[#2997FF] text-white flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(41,151,255,0.35)]">
                <HeartPulse className="h-4 w-4" />
              </span>
              <span>Evercare HMS</span>
            </button>

            <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1.5 text-xs lg:text-[13px] min-w-0">
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label="Command Dashboard"
                title="Hospital Command Dashboard"
                className="inline-flex items-center justify-center h-7 w-7 rounded-lg text-[#7E828E] hover:text-[#08090D] dark:hover:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
              >
                <Home className="h-3.5 w-3.5" />
              </button>
              {activeBreadcrumb.group !== activeBreadcrumb.page && (
                <>
                  <ChevronRight className="h-3 w-3 text-black/20 dark:text-white/20 shrink-0" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => navigate(activeBreadcrumb.groupHome)}
                    className="text-[#7E828E] dark:text-[#A7A9B1] hover:text-[#08090D] dark:hover:text-[#F5F5F7] font-medium truncate max-w-[160px] transition-colors"
                  >
                    {activeBreadcrumb.group}
                  </button>
                </>
              )}
              <ChevronRight className="h-3 w-3 text-black/20 dark:text-white/20 shrink-0" aria-hidden="true" />
              <span className="font-semibold text-[#08090D] dark:text-[#F5F5F7] truncate max-w-[220px]">
                {activeBreadcrumb.page}
              </span>
            </nav>

            {/* Real live census metric (shown only when returned by API) */}
            {occupancyRate !== null && (
              <div className="hidden 2xl:flex items-center gap-1.5 pl-3 ml-2 border-l border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                <span>Bed occupancy</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">{occupancyRate}%</span>
              </div>
            )}
          </div>

          {/* Center: Universal Command Search Bar */}
          <div className="hidden md:flex items-center gap-2 w-full max-w-sm lg:max-w-md mx-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] hover:border-black/[0.12] dark:hover:border-white/[0.15] focus-within:border-[#2997FF] focus-within:ring-2 focus-within:ring-[#2997FF]/25 px-3 h-9 transition-all">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#7E828E] dark:text-[#A7A9B1]" />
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
              placeholder="Search patients, MRN, doctors, beds, tests…"
              aria-label="Universal clinical search"
              className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-[#08090D] dark:text-[#F5F5F7] placeholder:text-[#A7A9B1]/60 outline-none cursor-text"
            />
            <kbd className="inline-flex items-center rounded bg-white dark:bg-white/10 border border-black/[0.08] dark:border-white/[0.1] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#7E828E] dark:text-[#A7A9B1] whitespace-nowrap shrink-0 shadow-xs">
              {isMac ? '⌘K' : 'Ctrl K'}
            </kbd>
          </div>

          {/* Right: Hospital Command Center Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Rapid ER Triage Jump Button if emergency cases active */}
            {emergencyCount > 0 && (
              <button
                type="button"
                onClick={() => navigate('/emergency')}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 hover:bg-red-500/15 transition-colors shrink-0"
                title={`${emergencyCount} active ER trauma cases`}
              >
                <Siren className="h-3.5 w-3.5 text-red-500 shrink-0" />
                <span className="tabular-nums font-mono">ER ({emergencyCount})</span>
              </button>
            )}

            {/* Mobile search trigger */}
            <button
              type="button"
              onClick={() => openUniversalSearch('')}
              aria-label="Search"
              className="md:hidden h-8 w-8 rounded-xl flex items-center justify-center text-[#7E828E] dark:text-[#A7A9B1] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Notifications */}
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              aria-label={`Notifications (${unreadCount} unread)`}
              title={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
              className="relative h-8 w-8 rounded-xl flex items-center justify-center text-[#7E828E] dark:text-[#A7A9B1] hover:text-[#08090D] dark:hover:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2997FF]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#FF375F] text-white text-[10px] font-bold tabular-nums flex items-center justify-center ring-2 ring-white dark:ring-[#08090D]">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="h-8 w-8 rounded-xl flex items-center justify-center text-[#7E828E] dark:text-[#A7A9B1] hover:text-[#08090D] dark:hover:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2997FF]"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-[#4A4D57]" />}
            </button>

            {/* Admin Settings Shortcut */}
            {hasRole('ADMIN', 'SUPER_ADMIN') && (
              <button
                type="button"
                onClick={() => navigate('/settings')}
                aria-label="System Settings & Governance"
                title="System Settings & Governance"
                className="hidden sm:flex h-8 w-8 rounded-xl items-center justify-center text-[#7E828E] dark:text-[#A7A9B1] hover:text-[#08090D] dark:hover:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2997FF]"
              >
                <Settings className="h-4 w-4" />
              </button>
            )}

            <span className="hidden sm:block h-4 w-px bg-black/[0.08] dark:bg-white/[0.08] mx-1" aria-hidden="true" />

            {/* Executive User Card */}
            <button
              type="button"
              onClick={() => navigate('/profile')}
              aria-label="Open clinical profile"
              title={`${fullName} (${primaryRole})`}
              className="flex items-center gap-2 rounded-xl p-1 pr-2 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2997FF]"
            >
              <Avatar
                src={user?.avatarUrl}
                name={fullName}
                size="xs"
                shape="rounded"
                className="!h-7 !w-7 !rounded-lg ring-1 ring-black/[0.08] dark:ring-white/[0.1]"
              />
              <div className="hidden xl:block text-left leading-tight">
                <span className="block text-xs font-semibold text-[#08090D] dark:text-[#F5F5F7] max-w-[120px] truncate">
                  {fullName}
                </span>
                <span className="block text-[10px] font-medium text-[#7E828E] dark:text-[#A7A9B1] max-w-[120px] truncate">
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
            className="w-full h-9 flex items-center gap-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 text-left text-xs text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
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
