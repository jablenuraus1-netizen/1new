import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  HeartPulse,
  LogOut,
  Search,
  Star,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE } from '../../motion';
import { isNavItemActive, NAV_GROUPS, NAV_ITEMS, NavGroupId, NavItem } from '../../lib/constants';
import { getNavIcon } from '../../lib/navIcons';
import { useAuthStore } from '../../store/auth.store';
import { useFavoritesStore } from '../../store/favorites.store';
import { useUiStore } from '../../store/ui.store';
import { usePermission } from '../../hooks/usePermission';
import { useLanguage } from '../../i18n/LanguageContext';
import { Avatar } from '../ui/Avatar';

const COLLAPSE_STORAGE_KEY = 'evercare_sidebar_collapsed_v2';

function readInitialCollapsed(): { collapsed: boolean; manual: boolean } {
  try {
    const saved = localStorage.getItem(COLLAPSE_STORAGE_KEY);
    if (saved === '1') return { collapsed: true, manual: true };
    if (saved === '0') return { collapsed: false, manual: true };
  } catch {
    // ignore
  }
  const isTablet = typeof window !== 'undefined' && window.innerWidth >= 768 && window.innerWidth < 1280;
  return { collapsed: isTablet, manual: false };
}

export function SidebarRail() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { hasRole } = usePermission();
  const { pinned, togglePin } = useFavoritesStore();
  const openUniversalSearch = useUiStore((s) => s.openUniversalSearch);
  const { isBn, t, tn } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const initial = useMemo(() => readInitialCollapsed(), []);
  const [collapsed, setCollapsed] = useState<boolean>(initial.collapsed);
  const [manualOverride, setManualOverride] = useState<boolean>(initial.manual);
  const [expandedGroupId, setExpandedGroupId] = useState<NavGroupId | null>('overview');
  const [quickFilter, setQuickFilter] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [collapsedFlyoutGroup, setCollapsedFlyoutGroup] = useState<NavGroupId | null>(null);
  const [hoveredCollapsedGroup, setHoveredCollapsedGroup] = useState<{
    id: NavGroupId;
    label: string;
    top: number;
    left: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);
  const collapsedBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (manualOverride) return;
    const onResize = () => {
      const isTablet = window.innerWidth >= 768 && window.innerWidth < 1280;
      setCollapsed(isTablet);
      setCollapsedFlyoutGroup(null);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [manualOverride]);

  const visibleItemsByGroup = useMemo(() => {
    const map = new Map<NavGroupId, NavItem[]>();
    for (const group of NAV_GROUPS) map.set(group.id, []);
    for (const item of NAV_ITEMS) {
      if (item.roles && !hasRole(...item.roles)) continue;
      map.get(item.groupId)?.push(item);
    }
    for (const [gId, list] of map.entries()) {
      const sorted = [...list].sort((a, b) => {
        const aPin = pinned.includes(a.to) ? 1 : 0;
        const bPin = pinned.includes(b.to) ? 1 : 0;
        if (aPin !== bPin) return bPin - aPin;
        return (b.important ? 1 : 0) - (a.important ? 1 : 0);
      });
      map.set(gId, sorted);
    }
    return map;
  }, [hasRole, pinned]);

  const visibleGroups = useMemo(
    () => NAV_GROUPS.filter((g) => (visibleItemsByGroup.get(g.id)?.length ?? 0) > 0),
    [visibleItemsByGroup],
  );

  const activeItem = useMemo(
    () =>
      NAV_ITEMS.find(
        (item) =>
          isNavItemActive(item.to, location.pathname, location.search) &&
          (!item.roles || hasRole(...item.roles)),
      ),
    [location.pathname, location.search, hasRole],
  );

  const activeGroupId: NavGroupId = activeItem?.groupId ?? visibleGroups[0]?.id ?? 'overview';

  useEffect(() => {
    setExpandedGroupId(activeGroupId);
    setGroupFilter('');
    setCollapsedFlyoutGroup(null);
    const t = window.setTimeout(() => {
      const nav = navRef.current;
      const item = activeItemRef.current;
      if (!nav || !item) return;
      const navRect = nav.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      if (itemRect.top < navRect.top) {
        nav.scrollTo({ top: nav.scrollTop + (itemRect.top - navRect.top) - 12, behavior: 'smooth' });
      } else if (itemRect.bottom > navRect.bottom) {
        nav.scrollTo({ top: nav.scrollTop + (itemRect.bottom - navRect.bottom) + 12, behavior: 'smooth' });
      }
    }, 60);
    return () => window.clearTimeout(t);
  }, [activeGroupId, location.pathname]);

  useEffect(() => {
    if (!collapsedFlyoutGroup) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setCollapsedFlyoutGroup(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCollapsedFlyoutGroup(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [collapsedFlyoutGroup]);

  const toggleCollapsed = () => {
    setManualOverride(true);
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      setCollapsedFlyoutGroup(null);
      setHoveredCollapsedGroup(null);
      return next;
    });
  };

  const handleGroupClick = (groupId: NavGroupId) => {
    if (collapsed) {
      setCollapsedFlyoutGroup((curr) => (curr === groupId ? null : groupId));
      setGroupFilter('');
      return;
    }
    setGroupFilter('');
    setExpandedGroupId((curr) => (curr === groupId ? null : groupId));
  };

  const selectRoute = (to: string) => {
    navigate(to);
    setCollapsedFlyoutGroup(null);
  };

  const handleLogout = () => {
    logout();
    toast.success('Signed out');
    navigate('/login');
  };

  const showCollapsedTooltip = (groupId: NavGroupId, label: string) => {
    if (!collapsed || collapsedFlyoutGroup) return;
    const rect = collapsedBtnRefs.current[groupId]?.getBoundingClientRect();
    if (!rect) return;
    setHoveredCollapsedGroup({
      id: groupId,
      label,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    });
  };

  const filterItems = (items: NavItem[], q: string) => {
    const query = q.trim().toLowerCase();
    if (!query) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(query) ||
        i.description.toLowerCase().includes(query) ||
        (i.subGroup ?? '').toLowerCase().includes(query) ||
        i.to.toLowerCase().includes(query),
    );
  };

  const groupItemsWithSubgroups = (items: NavItem[]) => {
    if (!items.some((i) => Boolean(i.subGroup))) return null;
    const map = new Map<string, NavItem[]>();
    for (const item of items) {
      const key = item.subGroup || 'Modules';
      const arr = map.get(key) ?? [];
      arr.push(item);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  };

  const collapsedFlyoutMeta = collapsedFlyoutGroup
    ? visibleGroups.find((g) => g.id === collapsedFlyoutGroup) ?? null
    : null;
  const collapsedFlyoutItems = collapsedFlyoutGroup
    ? filterItems(visibleItemsByGroup.get(collapsedFlyoutGroup) ?? [], groupFilter)
    : [];

  return (
    <div ref={containerRef} className="hidden md:flex shrink-0 z-40 relative h-full min-h-0">
      <aside
        aria-label={isBn ? 'প্রধান নেভিগেশন' : 'Primary navigation'}
        className={`${
          collapsed ? 'w-[68px]' : 'w-[272px]'
        } h-full bg-[#0D131C] text-[#CBD5E1] border-r border-[rgba(148,163,184,0.14)] flex flex-col overflow-hidden transition-[width] duration-200 ease-out`}
      >
        {/* Brand Header */}
        <div
          className={`h-16 border-b border-[rgba(148,163,184,0.14)] flex items-center shrink-0 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => navigate('/')}
            title={isBn ? 'এভারকেয়ার হাসপাতাল ব্যবস্থাপনা সিস্টেম' : 'Evercare Hospital Management System'}
            className="flex items-center gap-2.5 min-w-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-xl group"
          >
            <span className="h-8 w-8 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <HeartPulse className="h-4.5 w-4.5" />
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block text-[14px] font-bold tracking-tight text-[#F1F5F9] group-hover:text-[#60A5FA] transition-colors truncate leading-snug">
                  {isBn ? 'এভারকেয়ার এইচএমএস' : 'Evercare HMS'}
                </span>
                <span className="block text-[11px] font-medium text-[#8492A6] truncate leading-snug">
                  {isBn ? 'ক্লিনিক্যাল অপারেটিং সিস্টেম' : 'Clinical Operating System'}
                </span>
              </div>
            )}
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={isBn ? 'সাইডবার ছোট করুন' : 'Collapse sidebar'}
              title={isBn ? 'সাইডবার ছোট করুন' : 'Collapse sidebar'}
              className="h-7 w-7 rounded-lg flex items-center justify-center text-[#8492A6] hover:text-[#F1F5F9] hover:bg-white/[0.06] transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Filter Input / Expand Control */}
        <div className={`py-3 shrink-0 ${collapsed ? 'px-2 flex flex-col items-center gap-2' : 'px-3'}`}>
          {!collapsed ? (
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[#8492A6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={quickFilter}
                onChange={(e) => setQuickFilter(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && quickFilter) {
                    e.stopPropagation();
                    setQuickFilter('');
                  }
                }}
                placeholder={isBn ? 'মডিউল খুঁজুন…' : 'Filter modules…'}
                aria-label={isBn ? 'সাইডবার মডিউল খুঁজুন' : 'Filter sidebar modules'}
                className="w-full h-9 rounded-xl bg-[#111822] border border-[rgba(148,163,184,0.14)] pl-8 pr-7 text-xs text-[#F1F5F9] placeholder:text-[#8492A6] outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20 transition"
              />
              {quickFilter && (
                <button
                  type="button"
                  onClick={() => setQuickFilter('')}
                  aria-label="Clear filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-5 w-5 rounded flex items-center justify-center text-[#7E828E] hover:text-[#F5F5F7]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="h-9 w-9 rounded-xl flex items-center justify-center text-[#7E828E] hover:text-[#F5F5F7] hover:bg-white/[0.06] transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => openUniversalSearch('')}
                aria-label="Search"
                title="Search (Ctrl+K)"
                className="h-9 w-9 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[#A7A9B1] hover:border-[#2997FF] hover:text-[#2997FF] transition-colors"
              >
                <Search className="h-4 w-4" />
              </button>
            </>
          )}
        </div>

        {/* Scrollable Navigation Groups */}
        <nav
          ref={navRef}
          aria-label="Hospital modules"
          className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden hms-nav-scroll overscroll-contain pb-4 ${
            collapsed ? 'px-2 space-y-1.5 flex flex-col items-center' : 'px-3 space-y-1'
          }`}
        >
          {visibleGroups.map((group) => {
            const GroupIcon = getNavIcon(group.icon);
            const rawItems = visibleItemsByGroup.get(group.id) ?? [];
            const globalMatches = quickFilter.trim() ? filterItems(rawItems, quickFilter) : rawItems;
            if (!collapsed && quickFilter.trim() && globalMatches.length === 0) return null;

            const isActiveGroup = activeGroupId === group.id;
            const isExpanded = !collapsed && (Boolean(quickFilter.trim()) || expandedGroupId === group.id);
            const isCollapsedActive = collapsed && (collapsedFlyoutGroup === group.id || isActiveGroup);
            const filteredItems = isExpanded
              ? quickFilter.trim()
                ? globalMatches
                : filterItems(rawItems, groupFilter)
              : [];
            const subGrouped = isExpanded ? groupItemsWithSubgroups(filteredItems) : null;

            if (collapsed) {
              return (
                <button
                  key={group.id}
                  ref={(el) => {
                    collapsedBtnRefs.current[group.id] = el;
                  }}
                  type="button"
                  onClick={() => handleGroupClick(group.id)}
                  onMouseEnter={() => showCollapsedTooltip(group.id, group.label)}
                  onMouseLeave={() => setHoveredCollapsedGroup((c) => (c?.id === group.id ? null : c))}
                  onFocus={() => showCollapsedTooltip(group.id, group.label)}
                  onBlur={() => setHoveredCollapsedGroup((c) => (c?.id === group.id ? null : c))}
                  aria-label={group.label}
                  aria-expanded={collapsedFlyoutGroup === group.id}
                  className={`relative h-10 w-10 rounded-xl flex items-center justify-center shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] ${
                    isCollapsedActive
                      ? 'text-white'
                      : 'text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#F1F5F9]'
                  }`}
                >
                  {isCollapsedActive && (
                    <motion.span
                      layoutId="sidebar-collapsed-active-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-xl bg-[#2563EB]"
                    />
                  )}
                  <GroupIcon className="relative z-10 h-[18px] w-[18px]" />
                </button>
              );
            }

            return (
              <div key={group.id} className="w-full">
                <button
                  type="button"
                  onClick={() => handleGroupClick(group.id)}
                  aria-expanded={isExpanded}
                  title={t(group.description)}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] ${
                    isExpanded
                      ? 'bg-[#161F2C] text-[#F1F5F9] font-semibold'
                      : isActiveGroup
                        ? 'bg-[#2563EB]/12 text-[#60A5FA] font-semibold'
                        : 'text-[#CBD5E1] hover:bg-white/[0.05] hover:text-[#F1F5F9] font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0 flex-1">
                    <GroupIcon
                      className={`h-4 w-4 shrink-0 ${
                        isExpanded || isActiveGroup ? 'text-[#38BDF8]' : 'text-[#8492A6]'
                      }`}
                    />
                    <span className="text-[13px] leading-[1.35] line-clamp-2">{t(group.label)}</span>
                  </span>

                  <span className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-medium tabular-nums text-[#8492A6]">
                      {tn(rawItems.length)}
                    </span>
                    <motion.span
                      animate={{ rotate: isExpanded ? 180 : 0 }}
                      transition={{ duration: 0.3, ease: EASE }}
                      className="inline-flex items-center justify-center"
                    >
                      <ChevronDown className="h-3.5 w-3.5 text-[#8492A6]" />
                    </motion.span>
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      key="submenu"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1, transition: { duration: 0.3, ease: EASE } }}
                      exit={{ height: 0, opacity: 0, transition: { duration: 0.25, ease: EASE } }}
                      style={{ overflow: 'hidden' }}
                    >
                      <div className="mt-1 mb-2 ml-3 pl-2.5 space-y-0.5 border-l border-white/[0.08]">
                    {rawItems.length > 8 && (
                      <div className="mb-1.5 pr-1">
                        <div className="relative">
                          <Search className="h-3 w-3 text-[#7E828E] absolute left-2.5 top-2" />
                          <input
                            type="text"
                            value={groupFilter}
                            onChange={(e) => setGroupFilter(e.target.value)}
                            placeholder={`Filter ${group.label.split(' ')[0]}…`}
                            className="w-full h-7 rounded-lg bg-white/[0.04] border border-white/[0.08] pl-7 pr-2.5 text-[11px] text-[#F5F5F7] placeholder:text-[#A7A9B1]/50 outline-none focus:border-[#2997FF]"
                          />
                        </div>
                      </div>
                    )}

                    {filteredItems.length === 0 ? (
                      <p className="py-1.5 px-2 text-xs text-[#7E828E]">No matching modules.</p>
                    ) : subGrouped ? (
                      subGrouped.map(([subTitle, subItems]) => (
                        <div key={subTitle} className="pt-2 first:pt-0.5 space-y-0.5">
                          <p className="text-[11px] font-medium text-[#7E828E] px-2 pb-0.5">
                            {subTitle}
                          </p>
                          {subItems.map((item) => {
                            const isCurrent = isNavItemActive(item.to, location.pathname, location.search);
                            const isPin = pinned.includes(item.to);
                            const ItemIcon = getNavIcon(item.icon);
                            return (
                              <div
                                key={item.to}
                                className={`relative group flex items-center justify-between rounded-xl transition-colors ${
                                  isCurrent
                                    ? 'text-white'
                                    : 'text-[#D8DCE5]/80 hover:bg-white/[0.06] hover:text-[#F5F5F7]'
                                }`}
                              >
                                  {isCurrent && (
                                  <motion.span
                                    layoutId="active-pill"
                                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                                    className="absolute inset-0 rounded-xl bg-[#2563EB]"
                                  />
                                )}
                                <button
                                  ref={isCurrent ? activeItemRef : undefined}
                                  type="button"
                                  onClick={() => selectRoute(item.to)}
                                  title={t(item.description)}
                                  className="relative z-10 flex-1 min-w-0 flex items-center gap-2 py-2 pl-2.5 pr-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-xl"
                                >
                                  <ItemIcon
                                    className={`h-3.5 w-3.5 shrink-0 ${
                                      isCurrent ? 'text-white' : 'text-[#8492A6] group-hover:text-[#CBD5E1]'
                                    }`}
                                  />
                                  <span className={`text-[12.5px] leading-[1.35] line-clamp-2 ${isCurrent ? 'font-semibold' : 'font-medium'}`}>
                                    {t(item.label)}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    togglePin(item.to);
                                  }}
                                  title={isPin ? (isBn ? 'আনপিন করুন' : 'Unpin') : (isBn ? 'পিন করুন' : 'Pin')}
                                  aria-label={isPin ? `Unpin ${item.label}` : `Pin ${item.label}`}
                                  className={`relative z-10 h-6 w-6 mr-1 rounded flex items-center justify-center shrink-0 transition-opacity ${
                                    isPin
                                      ? isCurrent
                                        ? 'opacity-100 text-amber-200'
                                        : 'opacity-100 text-amber-400'
                                      : isCurrent
                                        ? 'opacity-0 group-hover:opacity-100 text-white/75 hover:text-white'
                                        : 'opacity-0 group-hover:opacity-100 text-[#8492A6] hover:text-[#CBD5E1]'
                                  }`}
                                >
                                  <Star className={`h-3 w-3 ${isPin ? 'fill-current' : ''}`} />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      ))
                    ) : (
                      filteredItems.map((item) => {
                        const isCurrent = isNavItemActive(item.to, location.pathname, location.search);
                        const isPin = pinned.includes(item.to);
                        const ItemIcon = getNavIcon(item.icon);
                        return (
                          <div
                            key={item.to}
                            className={`relative group flex items-center justify-between rounded-xl transition-colors ${
                              isCurrent
                                ? 'text-white'
                                : 'text-[#CBD5E1] hover:bg-white/[0.06] hover:text-[#F1F5F9]'
                            }`}
                          >
                            {isCurrent && (
                              <motion.span
                                layoutId="active-pill"
                                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                                className="absolute inset-0 rounded-xl bg-[#2563EB]"
                              />
                            )}
                            <button
                              ref={isCurrent ? activeItemRef : undefined}
                              type="button"
                              onClick={() => selectRoute(item.to)}
                              title={t(item.description)}
                              className="relative z-10 flex-1 min-w-0 flex items-center gap-2 py-2 pl-2.5 pr-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-xl"
                            >
                              <ItemIcon
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  isCurrent ? 'text-white' : 'text-[#8492A6] group-hover:text-[#CBD5E1]'
                                }`}
                              />
                              <span className={`text-[12.5px] leading-[1.35] line-clamp-2 ${isCurrent ? 'font-semibold' : 'font-medium'}`}>
                                {t(item.label)}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                togglePin(item.to);
                              }}
                              title={isPin ? (isBn ? 'আনপিন করুন' : 'Unpin') : (isBn ? 'পিন করুন' : 'Pin')}
                              aria-label={isPin ? `Unpin ${item.label}` : `Pin ${item.label}`}
                              className={`relative z-10 h-6 w-6 mr-1 rounded flex items-center justify-center shrink-0 transition-opacity ${
                                isPin
                                  ? isCurrent
                                    ? 'opacity-100 text-amber-200'
                                    : 'opacity-100 text-amber-400'
                                  : isCurrent
                                    ? 'opacity-0 group-hover:opacity-100 text-white/75 hover:text-white'
                                    : 'opacity-0 group-hover:opacity-100 text-[#8492A6] hover:text-[#CBD5E1]'
                              }`}
                            >
                              <Star className={`h-3 w-3 ${isPin ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                        );
                      })
                    )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}

          {!collapsed &&
            quickFilter.trim() &&
            visibleGroups.every((g) => filterItems(visibleItemsByGroup.get(g.id) ?? [], quickFilter).length === 0) && (
              <div className="px-3 py-6 text-center space-y-1.5">
                <p className="text-xs font-medium text-slate-400">
                  No modules match &ldquo;{quickFilter.trim()}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => openUniversalSearch(quickFilter.trim())}
                  className="text-xs font-semibold text-[#60A5FA] hover:underline"
                >
                  Search records instead
                </button>
              </div>
            )}
        </nav>

        {/* Bottom User Profile & Sign Out */}
        {collapsed ? (
          <div className="p-2.5 border-t border-[rgba(148,163,184,0.14)] flex flex-col items-center gap-1.5 shrink-0 bg-[#0D131C]">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              title={`${user?.firstName ?? 'Super'} ${user?.lastName ?? 'User'}`}
              aria-label={isBn ? 'প্রোফাইল' : 'Profile'}
              className="rounded-xl hover:ring-2 hover:ring-[#3B82F6] transition"
            >
              <Avatar
                src={user?.avatarUrl}
                name={`${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || 'Super User'}
                size="sm"
                shape="rounded"
              />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title={isBn ? 'সাইন আউট' : 'Sign out'}
              aria-label={isBn ? 'সাইন আউট' : 'Sign out'}
              className="h-9 w-9 rounded-xl flex items-center justify-center text-[#8492A6] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="p-3 shrink-0 border-t border-[rgba(148,163,184,0.14)] bg-[#0D131C] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90 transition-opacity"
            >
              <Avatar
                src={user?.avatarUrl}
                name={`${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || 'Super User'}
                size="sm"
                shape="rounded"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F1F5F9] truncate">
                  {user?.firstName ?? 'Super'} {user?.lastName ?? 'User'}
                </p>
                <p className="text-[11px] text-[#8492A6] truncate">
                  {isBn ? 'অ্যাকাউন্ট ও নিরাপত্তা' : 'Account & Security'}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title={isBn ? 'সাইন আউট' : 'Sign out'}
              aria-label={isBn ? 'সাইন আউট' : 'Sign out'}
              className="h-8 w-8 rounded-xl flex items-center justify-center text-[#8492A6] hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>

      {/* Collapsed Tooltip */}
      {collapsed && !collapsedFlyoutGroup && hoveredCollapsedGroup && (
        <div
          role="tooltip"
          style={{ top: `${hoveredCollapsedGroup.top}px`, left: `${hoveredCollapsedGroup.left}px` }}
          className="pointer-events-none fixed -translate-y-1/2 z-50 whitespace-nowrap rounded-lg bg-[#090F20] border border-slate-700 text-white px-2.5 py-1.5 text-xs font-medium shadow-xl"
        >
          {hoveredCollapsedGroup.label}
        </div>
      )}

      {/* Collapsed Flyout Drawer */}
      <AnimatePresence>
        {collapsed && collapsedFlyoutGroup && collapsedFlyoutMeta && (
          <motion.div
            key={collapsedFlyoutGroup}
            role="menu"
            aria-label={collapsedFlyoutMeta.label}
            initial={{ opacity: 0, x: -10, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1, transition: { duration: 0.2, ease: EASE } }}
            exit={{ opacity: 0, x: -8, scale: 0.98, transition: { duration: 0.16, ease: EASE } }}
            className="fixed top-2 bottom-2 left-[76px] z-50 w-[272px] rounded-2xl bg-[#12141B]/95 text-[#F5F5F7] border border-white/[0.1] shadow-2xl flex flex-col overflow-hidden backdrop-blur-2xl"
          >
          <div className="px-4 py-3 border-b border-white/[0.08] flex items-start justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#F5F5F7] leading-snug">{collapsedFlyoutMeta.label}</p>
              <p className="text-xs text-[#A7A9B1] line-clamp-2 mt-0.5">
                {collapsedFlyoutMeta.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCollapsedFlyoutGroup(null)}
              aria-label="Close menu"
              className="h-7 w-7 rounded-lg flex items-center justify-center text-[#7E828E] hover:bg-white/[0.08] hover:text-[#F5F5F7] shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {(visibleItemsByGroup.get(collapsedFlyoutGroup)?.length ?? 0) > 6 && (
            <div className="px-3 pt-3 pb-1 shrink-0">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[#7E828E] absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={groupFilter}
                  onChange={(e) => setGroupFilter(e.target.value)}
                  placeholder="Filter modules…"
                  className="w-full h-8 rounded-xl bg-white/[0.04] border border-white/[0.08] pl-8 pr-3 text-xs text-[#F5F5F7] placeholder:text-[#A7A9B1]/50 outline-none focus:border-[#2997FF]"
                />
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto hms-nav-scroll overscroll-contain p-2 space-y-0.5">
            {collapsedFlyoutItems.map((item) => {
              const Icon = getNavIcon(item.icon);
              const isCurrent = isNavItemActive(item.to, location.pathname, location.search);
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => selectRoute(item.to)}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                    isCurrent
                      ? 'bg-[#2563EB] text-white'
                      : 'hover:bg-white/[0.06] text-[#CBD5E1]'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${isCurrent ? 'text-white' : 'text-[#8492A6]'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 min-w-0">
                      {pinned.includes(item.to) && (
                        <Star className={`h-3 w-3 shrink-0 fill-current ${isCurrent ? 'text-amber-200' : 'text-amber-400'}`} />
                      )}
                      <p className="text-xs font-semibold leading-snug truncate">{t(item.label)}</p>
                    </div>
                    <p className={`text-[11px] truncate ${isCurrent ? 'text-blue-100' : 'text-[#8492A6]'}`}>
                      {t(item.description)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
