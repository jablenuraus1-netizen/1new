import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  ChevronDown,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  Siren,
  Star,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import { isNavItemActive, NAV_GROUPS, NAV_ITEMS, NavGroupId } from '../../lib/constants';
import { getNavIcon } from '../../lib/navIcons';
import { usePermission } from '../../hooks/usePermission';
import { useFavoritesStore } from '../../store/favorites.store';
import { useUiStore } from '../../store/ui.store';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE } from '../../motion';
import { LanguageToggle } from '../../i18n/LanguageContext';

export function MobileDock() {
  const location = useLocation();
  const navigate = useNavigate();
  const { hasRole } = usePermission();
  const { pinned, togglePin } = useFavoritesStore();
  const { darkMode, toggleDarkMode } = useUiStore();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [expandedGroup, setExpandedGroup] = useState<NavGroupId | null>('overview');

  useEffect(() => {
    setSheetOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheetOpen]);

  const dockItems = [
    { label: 'Overview', to: '/', icon: LayoutDashboard },
    { label: 'Patients', to: '/patients', icon: UserRound },
    { label: 'Visits', to: '/appointments', icon: CalendarCheck },
    { label: 'ER', to: '/emergency', icon: Siren },
  ];

  const accessibleGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return NAV_GROUPS.map((g) => {
      const items = NAV_ITEMS.filter((i) => {
        if (i.groupId !== g.id) return false;
        if (i.roles && !hasRole(...i.roles)) return false;
        if (!q) return true;
        return (
          i.label.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q) ||
          g.label.toLowerCase().includes(q) ||
          (i.subGroup ?? '').toLowerCase().includes(q)
        );
      });
      return { ...g, items };
    }).filter((g) => g.items.length > 0);
  }, [hasRole, search]);

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-3 inset-x-3 z-40 rounded-2xl bg-white/95 dark:bg-[#111822]/95 backdrop-blur-xl border border-slate-200/80 dark:border-[rgba(148,163,184,0.16)] shadow-lg px-3 py-1.5 flex items-center justify-around"
      >
        {dockItems.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <button
              key={item.to}
              type="button"
              onClick={() => navigate(item.to)}
              className={`relative min-h-[44px] min-w-[52px] px-2.5 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-[#2563EB] dark:text-[#38BDF8] font-semibold'
                  : 'text-slate-500 dark:text-[#94A3B8] hover:text-[#0B1220] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-active-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-xl bg-[#2563EB]/10 dark:bg-[#38BDF8]/12"
                />
              )}
              <Icon className="relative z-10 h-5 w-5" />
              <span className="relative z-10 truncate">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-expanded={sheetOpen}
          className={`min-h-[44px] min-w-[52px] px-2.5 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-all ${
            sheetOpen
              ? 'text-[#2563EB] dark:text-[#38BDF8] bg-[#2563EB]/10 font-semibold'
              : 'text-slate-500 dark:text-[#94A3B8] hover:text-[#0B1220] dark:hover:text-[#F1F5F9]'
          }`}
        >
          <Menu className="h-5 w-5" />
          <span>Menu</span>
        </button>
      </nav>

      <AnimatePresence>
        {sheetOpen && (
          <motion.div
            key="mobile-sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.25 } }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/50 backdrop-blur-[2px]"
            onClick={() => setSheetOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Hospital modules menu"
              initial={{ y: '100%' }}
              animate={{ y: 0, transition: { duration: 0.35, ease: EASE } }}
              exit={{ y: '100%', transition: { duration: 0.25, ease: EASE } }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-h-[85dvh] rounded-t-2xl bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 border-t border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-2xl"
            >
            <div className="flex items-center justify-between px-4 py-3.5 bg-[#080E1E] text-white border-b border-slate-800 shrink-0">
              <div>
                <p className="text-base font-bold">Evercare HMS</p>
                <p className="text-xs text-slate-400">Hospital Modules</p>
              </div>
              <div className="flex items-center gap-1.5">
                <LanguageToggle className="!bg-slate-800/90 !border-slate-700 [&_button[aria-pressed=false]]:!text-slate-200" />
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  aria-label="Toggle theme"
                  className="min-h-[44px] min-w-[44px] rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-300 hover:text-white"
                >
                  {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label="Close menu"
                  className="min-h-[44px] min-w-[44px] rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-300 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter modules…"
                  className="w-full min-h-[44px] rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 pl-10 pr-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-teal-500"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto hms-scroll overscroll-contain p-3 space-y-1.5">
              {accessibleGroups.map((group) => {
                const isOpen = Boolean(search.trim()) || expandedGroup === group.id;
                const GroupIcon = getNavIcon(group.icon);
                return (
                  <div
                    key={group.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/40"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedGroup((curr) => (curr === group.id ? null : group.id))}
                      className="w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between text-left text-sm font-semibold text-slate-900 dark:text-slate-100"
                    >
                      <span className="flex items-center gap-2.5">
                        <GroupIcon className="h-4 w-4 text-[#2563EB] dark:text-[#38BDF8]" />
                        <span>{group.label}</span>
                      </span>
                      <motion.span
                        animate={{ rotate: isOpen ? 180 : 0 }}
                        transition={{ duration: 0.3, ease: EASE }}
                        className="inline-flex items-center justify-center"
                      >
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      </motion.span>
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1, transition: { duration: 0.3, ease: EASE } }}
                          exit={{ height: 0, opacity: 0, transition: { duration: 0.2, ease: EASE } }}
                          style={{ overflow: 'hidden' }}
                        >
                          <div className="px-2 pb-2 space-y-0.5">
                        {group.items.map((item) => {
                          const Icon = getNavIcon(item.icon);
                          const active = isNavItemActive(item.to, location.pathname, location.search);
                          const isPin = pinned.includes(item.to);
                          return (
                            <div key={item.to} className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  navigate(item.to);
                                  setSheetOpen(false);
                                }}
                                className={`flex-1 min-w-0 min-h-[44px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors ${
                                  active
                                    ? 'bg-[#2563EB] text-white font-semibold'
                                    : 'text-slate-700 dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                                }`}
                              >
                                <Icon className="h-4 w-4 shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm leading-snug truncate">{item.label}</p>
                                  <p className={`text-[11px] truncate ${active ? 'text-blue-100' : 'text-slate-500 dark:text-[#8492A6]'}`}>
                                    {item.description}
                                  </p>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => togglePin(item.to)}
                                aria-label={isPin ? `Unpin ${item.label}` : `Pin ${item.label}`}
                                className={`min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center ${
                                  isPin ? 'text-amber-500' : 'text-slate-300 dark:text-slate-600'
                                }`}
                              >
                                <Star className={`h-4 w-4 ${isPin ? 'fill-current' : ''}`} />
                              </button>
                            </div>
                          );
                        })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
