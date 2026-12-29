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
  Sparkles,
  Sun,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { isNavItemActive, NAV_GROUPS, NAV_ITEMS } from '../../lib/constants';
import { useAuthStore } from '../../store/auth.store';
import { useUiStore } from '../../store/ui.store';
import { usePermission } from '../../hooks/usePermission';
import { Avatar } from '../ui/Avatar';
import { UniversalSearchModal } from './UniversalSearch';
import { LanguageToggle, useLanguage } from '../../i18n/LanguageContext';

export function TopBar() {
  const user = useAuthStore((s) => s.user);
  const { hasRole } = usePermission();
  const { isBn, t, tn } = useLanguage();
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
      <header className="shrink-0 z-30 border-b border-slate-200/80 dark:border-[rgba(148,163,184,0.14)] bg-white/90 dark:bg-[#090D12]/95 backdrop-blur-xl no-print transition-colors">
        <div className="flex items-center justify-between gap-3 px-4 md:px-6 lg:px-7 h-14 md:h-16">
          {/* Left: Breadcrumbs & Status Indicator */}
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="md:hidden flex items-center gap-2 text-sm font-bold tracking-tight text-[#0B1220] dark:text-[#F1F5F9] whitespace-nowrap"
            >
              <span className="h-7 w-7 rounded-lg bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                <HeartPulse className="h-4 w-4" />
              </span>
              <span>{isBn ? 'এভারকেয়ার এইচএমএস' : 'Evercare HMS'}</span>
            </button>

            <nav aria-label={isBn ? 'ব্রেডক্রাম্ব' : 'Breadcrumb'} className="hidden md:flex items-center gap-1.5 text-xs lg:text-[13px] min-w-0">
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label={isBn ? 'কমান্ড ড্যাশবোর্ড' : 'Command Dashboard'}
                title={isBn ? 'হাসপাতাল কমান্ড ড্যাশবোর্ড' : 'Hospital Command Dashboard'}
                className="inline-flex items-center justify-center h-7 w-7 rounded-lg text-slate-500 dark:text-[#8492A6] hover:text-[#0B1220] dark:hover:text-[#F1F5F9] hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
              >
                <Home className="h-3.5 w-3.5" />
              </button>
              {activeBreadcrumb.group !== activeBreadcrumb.page && (
                <>
                  <ChevronRight className="h-3 w-3 text-slate-300 dark:text-slate-600 shrink-0" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => navigate(activeBreadcrumb.groupHome)}
                    className="text-slate-500 dark:text-[#94A3B8] hover:text-[#0B1220] dark:hover:text-[#F1F5F9] font-medium truncate max-w-[170px] transition-colors"
                  >
                    {t(activeBreadcrumb.group)}
                  </button>
                </>
              )}
              <ChevronRight className="h-3 w-3 text-slate-300 dark:text-slate-600 shrink-0" aria-hidden="true" />
              <span className="font-semibold text-[#0B1220] dark:text-[#F1F5F9] truncate max-w-[230px]">
                {t(activeBreadcrumb.page)}
              </span>
            </nav>

            {occupancyRate !== null && (
              <div className="hidden 2xl:flex items-center gap-1.5 pl-3 ml-2 border-l border-slate-200 dark:border-slate-700/60 text-xs text-slate-500 dark:text-[#94A3B8] font-medium tabular-nums">
                <span>{isBn ? 'শয্যা দখল' : 'Bed occupancy'}</span>
                <span className="font-semibold text-[#0B1220] dark:text-[#F1F5F9]">{tn(occupancyRate)}%</span>
              </div>
            )}
          </div>

          {/* Center: Universal Command Search Bar */}
          <div className="hidden md:flex items-center gap-2 w-full max-w-sm lg:max-w-md mx-2 rounded-xl bg-slate-100/80 dark:bg-[#111822] border border-slate-200/80 dark:border-[rgba(148,163,184,0.14)] hover:border-slate-300 dark:hover:border-slate-600/70 focus-within:border-[#3B82F6] focus-within:ring-2 focus-within:ring-[#3B82F6]/20 px-3 h-9 transition-all">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-[#8492A6]" />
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
              placeholder={isBn ? 'রোগী, এমআরএন, চিকিৎসক, শয্যা বা টেস্ট খুঁজুন…' : 'Search patients, MRN, doctors, beds, tests…'}
              aria-label={isBn ? 'সার্বজনীন ক্লিনিক্যাল অনুসন্ধান' : 'Universal clinical search'}
              className="flex-1 min-w-0 bg-transparent text-xs sm:text-[13px] text-[#0B1220] dark:text-[#F1F5F9] placeholder:text-slate-400 dark:placeholder:text-[#8492A6] outline-none cursor-text"
            />
            <kbd className="inline-flex items-center rounded bg-white dark:bg-[#161F2C] border border-slate-200 dark:border-slate-700/70 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500 dark:text-[#94A3B8] whitespace-nowrap shrink-0">
              {isMac ? '⌘K' : 'Ctrl K'}
            </kbd>
          </div>

          {/* Right: Hospital Command Center Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {emergencyCount > 0 && (
              <button
                type="button"
                onClick={() => navigate('/emergency')}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/25 hover:bg-rose-500/18 transition-colors shrink-0"
                title={isBn ? `${tn(emergencyCount)} টি সক্রিয় জরুরি কেস` : `${emergencyCount} active ER trauma cases`}
              >
                <Siren className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                <span className="tabular-nums">{isBn ? `জরুরি (${tn(emergencyCount)})` : `ER (${emergencyCount})`}</span>
              </button>
            )}

            {/* Mobile search trigger */}
            <button
              type="button"
              onClick={() => openUniversalSearch('')}
              aria-label={isBn ? 'অনুসন্ধান' : 'Search'}
              className="md:hidden h-8 w-8 rounded-xl flex items-center justify-center text-slate-500 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Compact Docked AI Assistant Trigger */}
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('evercare-ai-toggle'))}
              aria-label={isBn ? 'এভারকেয়ার এআই সহকারী খুলুন' : 'Open Evercare AI Assistant'}
              title={isBn ? 'এভারকেয়ার এআই সহকারী (Ctrl+/)' : 'Evercare AI Assistant (Ctrl+/)'}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl border border-slate-200/80 dark:border-[rgba(148,163,184,0.16)] bg-slate-50 dark:bg-[#111822] text-xs font-semibold text-slate-700 dark:text-[#E2E8F0] hover:border-[#3B82F6]/60 hover:text-[#2563EB] dark:hover:text-[#38BDF8] transition-colors shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#38BDF8]" />
              <span className="hidden lg:inline">{isBn ? 'এআই' : 'AI'}</span>
            </button>

            {/* Notifications */}
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              aria-label={isBn ? `বিজ্ঞপ্তি (${tn(unreadCount)} টি অপঠিত)` : `Notifications (${unreadCount} unread)`}
              title={unreadCount > 0 ? (isBn ? `বিজ্ঞপ্তি (${tn(unreadCount)} টি অপঠিত)` : `Notifications (${unreadCount} unread)`) : (isBn ? 'বিজ্ঞপ্তি' : 'Notifications')}
              className="relative h-8 w-8 rounded-xl flex items-center justify-center text-slate-500 dark:text-[#94A3B8] hover:text-[#0B1220] dark:hover:text-[#F1F5F9] hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold tabular-nums flex items-center justify-center ring-2 ring-white dark:ring-[#090D12]">
                  {unreadCount > 9 ? (isBn ? '৯+' : '9+') : tn(unreadCount)}
                </span>
              )}
            </button>

            {/* Language Switcher (EN / বাংলা) */}
            <LanguageToggle className="hidden sm:inline-flex mr-0.5" />

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? (isBn ? 'লাইট থিমে যান' : 'Switch to light theme') : (isBn ? 'ডার্ক থিমে যান' : 'Switch to dark theme')}
              title={darkMode ? (isBn ? 'লাইট মোড' : 'Switch to light mode') : (isBn ? 'ডার্ক মোড' : 'Switch to dark mode')}
              className="h-8 w-8 rounded-xl flex items-center justify-center text-slate-500 dark:text-[#94A3B8] hover:text-[#0B1220] dark:hover:text-[#F1F5F9] hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-600" />}
            </button>

            {/* Admin Settings Shortcut */}
            {hasRole('ADMIN', 'SUPER_ADMIN') && (
              <button
                type="button"
                onClick={() => navigate('/settings')}
                aria-label={isBn ? 'সিস্টেম সেটিংস' : 'System Settings & Governance'}
                title={isBn ? 'সিস্টেম সেটিংস' : 'System Settings & Governance'}
                className="hidden sm:flex h-8 w-8 rounded-xl items-center justify-center text-slate-500 dark:text-[#94A3B8] hover:text-[#0B1220] dark:hover:text-[#F1F5F9] hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
              >
                <Settings className="h-4 w-4" />
              </button>
            )}

            <span className="hidden sm:block h-4 w-px bg-slate-200 dark:bg-slate-700/60 mx-1" aria-hidden="true" />

            {/* Executive User Card */}
            <button
              type="button"
              onClick={() => navigate('/profile')}
              aria-label={isBn ? 'প্রোফাইল খুলুন' : 'Open clinical profile'}
              title={`${fullName} (${t(primaryRole)})`}
              className="flex items-center gap-2 rounded-xl p-1 pr-2 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            >
              <Avatar
                src={user?.avatarUrl}
                name={fullName}
                size="xs"
                shape="rounded"
                className="!h-7 !w-7 !rounded-lg ring-1 ring-slate-200 dark:ring-slate-700/60"
              />
              <div className="hidden xl:block text-left leading-tight">
                <span className="block text-xs font-semibold text-[#0B1220] dark:text-[#F1F5F9] max-w-[120px] truncate">
                  {fullName}
                </span>
                <span className="block text-[10px] font-medium text-slate-500 dark:text-[#8492A6] max-w-[120px] truncate">
                  {t(primaryRole)}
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
            className="w-full h-9 flex items-center gap-2 rounded-xl bg-slate-100/80 dark:bg-[#111822] border border-slate-200 dark:border-[rgba(148,163,184,0.14)] px-3 text-left text-xs text-slate-500 dark:text-[#8492A6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{isBn ? 'রোগী, চিকিৎসক বা মডিউল খুঁজুন…' : 'Search patients, doctors, modules…'}</span>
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
