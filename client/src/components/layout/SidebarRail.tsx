import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  HeartPulse,
  LogOut,
  Search,
  Star,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { isNavItemActive, NAV_GROUPS, NAV_ITEMS, NavGroupId, NavItem } from '../../lib/constants';
import { getNavIcon } from '../../lib/navIcons';
import { useAuthStore } from '../../store/auth.store';
import { useFavoritesStore } from '../../store/favorites.store';
import { useUiStore } from '../../store/ui.store';
import { usePermission } from '../../hooks/usePermission';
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
        aria-label="Primary navigation"
        className={`${
          collapsed ? 'w-[68px]' : 'w-[260px]'
        } h-full bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden transition-[width] duration-200 ease-out`}
      >
        {/* Brand Header */}
        <div
          className={`h-16 border-b border-slate-200 dark:border-slate-800 flex items-center shrink-0 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => navigate('/')}
            title="Evercare HMS"
            className="flex items-center gap-2.5 min-w-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-lg"
          >
            <span className="h-8 w-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
              <HeartPulse className="h-4.5 w-4.5" />
            </span>
            {!collapsed && (
              <span className="text-[17px] font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                Evercare HMS
              </span>
            )}
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="h-7 w-7 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Filter Input / Expand Control */}
        <div className={`py-3 shrink-0 ${collapsed ? 'px-2 flex flex-col items-center gap-2' : 'px-3'}`}>
          {!collapsed ? (
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                placeholder="Filter modules…"
                aria-label="Filter sidebar modules"
                className="w-full h-9 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 pl-8.5 pr-7 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 transition"
                style={{ paddingLeft: '2rem' }}
              />
              {quickFilter && (
                <button
                  type="button"
                  onClick={() => setQuickFilter('')}
                  aria-label="Clear filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-5 w-5 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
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
                className="h-9 w-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => openUniversalSearch('')}
                aria-label="Search"
                title="Search (Ctrl+K)"
                className="h-9 w-9 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-teal-500 hover:text-teal-600 transition-colors"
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
          className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden hms-scroll overscroll-contain pb-4 ${
            collapsed ? 'px-2 space-y-1 flex flex-col items-center' : 'px-3 space-y-1'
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
                  className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                    isCollapsedActive
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <GroupIcon className="h-[18px] w-[18px]" />
                </button>
              );
            }

            return (
              <div key={group.id} className="w-full">
                <button
                  type="button"
                  onClick={() => handleGroupClick(group.id)}
                  aria-expanded={isExpanded}
                  title={group.description}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                    isExpanded
                      ? 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 font-semibold'
                      : isActiveGroup
                        ? 'text-teal-700 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/30 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <GroupIcon
                      className={`h-4 w-4 shrink-0 ${
                        isExpanded || isActiveGroup
                          ? 'text-teal-600 dark:text-teal-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    />
                    <span className="text-[13px] truncate">{group.label}</span>
                  </span>

                  <span className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
                      {rawItems.length}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </span>
                </button>

                {isExpanded && (
                  <div className="mt-1 mb-2 ml-3 pl-2.5 space-y-0.5 border-l border-slate-200 dark:border-slate-800">
                    {rawItems.length > 8 && (
                      <div className="mb-1.5 pr-1">
                        <div className="relative">
                          <Search className="h-3 w-3 text-slate-400 absolute left-2.5 top-2" />
                          <input
                            type="text"
                            value={groupFilter}
                            onChange={(e) => setGroupFilter(e.target.value)}
                            placeholder={`Filter ${group.label.split(' ')[0]}…`}
                            className="w-full h-7 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 pl-7 pr-2.5 text-[11px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-teal-500"
                          />
                        </div>
                      </div>
                    )}

                    {filteredItems.length === 0 ? (
                      <p className="py-1.5 px-2 text-xs text-slate-400">No matching modules.</p>
                    ) : subGrouped ? (
                      subGrouped.map(([subTitle, subItems]) => (
                        <div key={subTitle} className="pt-2 first:pt-0.5 space-y-0.5">
                          <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 px-2 pb-0.5">
                            {subTitle}
                          </p>
                          {subItems.map((item) => {
                            const isCurrent = isNavItemActive(item.to, location.pathname, location.search);
                            const isPin = pinned.includes(item.to);
                            const ItemIcon = getNavIcon(item.icon);
                            return (
                              <div
                                key={item.to}
                                className={`group flex items-center justify-between rounded-lg transition-colors ${
                                  isCurrent
                                    ? 'bg-teal-600 text-white'
                                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                                }`}
                              >
                                <button
                                  ref={isCurrent ? activeItemRef : undefined}
                                  type="button"
                                  onClick={() => selectRoute(item.to)}
                                  title={item.description}
                                  className="flex-1 min-w-0 flex items-center gap-2 py-1.5 pl-2 pr-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-lg"
                                >
                                  <ItemIcon className={`h-3.5 w-3.5 shrink-0 ${isCurrent ? 'text-white' : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300'}`} />
                                  <span className={`text-[13px] truncate ${isCurrent ? 'font-semibold' : 'font-medium'}`}>
                                    {item.label}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    togglePin(item.to);
                                  }}
                                  title={isPin ? 'Unpin' : 'Pin'}
                                  aria-label={isPin ? `Unpin ${item.label}` : `Pin ${item.label}`}
                                  className={`h-6 w-6 mr-1 rounded flex items-center justify-center shrink-0 transition-opacity ${
                                    isPin
                                      ? isCurrent
                                        ? 'opacity-100 text-amber-200'
                                        : 'opacity-100 text-amber-500'
                                      : isCurrent
                                        ? 'opacity-0 group-hover:opacity-100 text-white/75 hover:text-white'
                                        : 'opacity-0 group-hover:opacity-100 text-slate-300 hover:text-slate-600 dark:text-slate-600 dark:hover:text-slate-300'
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
                            className={`group flex items-center justify-between rounded-lg transition-colors ${
                              isCurrent
                                ? 'bg-teal-600 text-white'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                            }`}
                          >
                            <button
                              ref={isCurrent ? activeItemRef : undefined}
                              type="button"
                              onClick={() => selectRoute(item.to)}
                              title={item.description}
                              className="flex-1 min-w-0 flex items-center gap-2 py-1.5 pl-2 pr-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-lg"
                            >
                              <ItemIcon className={`h-3.5 w-3.5 shrink-0 ${isCurrent ? 'text-white' : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300'}`} />
                              <span className={`text-[13px] truncate ${isCurrent ? 'font-semibold' : 'font-medium'}`}>
                                {item.label}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                togglePin(item.to);
                              }}
                              title={isPin ? 'Unpin' : 'Pin'}
                              aria-label={isPin ? `Unpin ${item.label}` : `Pin ${item.label}`}
                              className={`h-6 w-6 mr-1 rounded flex items-center justify-center shrink-0 transition-opacity ${
                                isPin
                                  ? isCurrent
                                    ? 'opacity-100 text-amber-200'
                                    : 'opacity-100 text-amber-500'
                                  : isCurrent
                                    ? 'opacity-0 group-hover:opacity-100 text-white/75 hover:text-white'
                                    : 'opacity-0 group-hover:opacity-100 text-slate-300 hover:text-slate-600 dark:text-slate-600 dark:hover:text-slate-300'
                              }`}
                            >
                              <Star className={`h-3 w-3 ${isPin ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {!collapsed &&
            quickFilter.trim() &&
            visibleGroups.every((g) => filterItems(visibleItemsByGroup.get(g.id) ?? [], quickFilter).length === 0) && (
              <div className="px-3 py-6 text-center space-y-1.5">
                <p className="text-xs font-medium text-slate-500">
                  No modules match &ldquo;{quickFilter.trim()}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => openUniversalSearch(quickFilter.trim())}
                  className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                >
                  Search records instead
                </button>
              </div>
            )}
        </nav>

        {/* Bottom User Profile & Sign Out */}
        {collapsed ? (
          <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 flex flex-col items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              title={`${user?.firstName ?? 'Super'} ${user?.lastName ?? 'User'}`}
              aria-label="Profile"
              className="rounded-lg hover:ring-2 hover:ring-teal-500 transition"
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
              title="Sign out"
              aria-label="Sign out"
              className="h-9 w-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="p-3 shrink-0 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85 transition-opacity"
            >
              <Avatar
                src={user?.avatarUrl}
                name={`${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || 'Super User'}
                size="sm"
                shape="rounded"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {user?.firstName ?? 'Super'} {user?.lastName ?? 'User'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Account &amp; Security
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors shrink-0"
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
          className="pointer-events-none fixed -translate-y-1/2 z-50 whitespace-nowrap rounded-lg bg-slate-900 text-white px-2.5 py-1.5 text-xs font-medium shadow-lg"
        >
          {hoveredCollapsedGroup.label}
        </div>
      )}

      {/* Collapsed Flyout Drawer */}
      {collapsed && collapsedFlyoutGroup && collapsedFlyoutMeta && (
        <div
          role="menu"
          aria-label={collapsedFlyoutMeta.label}
          className="fixed top-2 bottom-2 left-[76px] z-50 w-[264px] rounded-xl bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 shadow-xl flex flex-col overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <p className="text-sm font-bold leading-snug">{collapsedFlyoutMeta.label}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                {collapsedFlyoutMeta.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCollapsedFlyoutGroup(null)}
              aria-label="Close menu"
              className="h-7 w-7 rounded-md flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {(visibleItemsByGroup.get(collapsedFlyoutGroup)?.length ?? 0) > 6 && (
            <div className="px-3 pt-3 pb-1 shrink-0">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={groupFilter}
                  onChange={(e) => setGroupFilter(e.target.value)}
                  placeholder="Filter modules…"
                  className="w-full h-8 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 pl-8 pr-3 text-xs outline-none focus:border-teal-500"
                />
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto hms-scroll overscroll-contain p-2 space-y-0.5">
            {collapsedFlyoutItems.map((item) => {
              const Icon = getNavIcon(item.icon);
              const isCurrent = isNavItemActive(item.to, location.pathname, location.search);
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => selectRoute(item.to)}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                    isCurrent
                      ? 'bg-teal-600 text-white'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${isCurrent ? 'text-white' : 'text-slate-400'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 min-w-0">
                      {pinned.includes(item.to) && (
                        <Star className={`h-3 w-3 shrink-0 fill-current ${isCurrent ? 'text-amber-200' : 'text-amber-500'}`} />
                      )}
                      <p className="text-xs font-semibold truncate">{item.label}</p>
                    </div>
                    <p className={`text-[11px] truncate ${isCurrent ? 'text-teal-50' : 'text-slate-500 dark:text-slate-400'}`}>
                      {item.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
