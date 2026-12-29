import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Sparkles, WifiOff } from 'lucide-react';
import { EASE } from '../../motion';
import { useAuthStore } from '../../store/auth.store';
import { AiChatWindow } from './AiChatWindow';
import {
  AiOfflineStatus,
  getAiOfflineStatus,
  loadCachedSnapshot,
  subscribeAiOfflineStatus,
  syncAiDatabaseSnapshot,
} from './aiOfflineStore';
import {
  clearAllConversations,
  createNewConversation,
  deleteConversationById,
  loadConversations,
  loadSettings,
  saveConversation,
  saveSettings,
} from './aiStorage';
import { AiConversation, AiSettings } from './aiTypes';

export const EvercareAiAgent: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [offlineStatus, setOfflineStatus] = useState<AiOfflineStatus>(() => getAiOfflineStatus());

  const [settings, setSettings] = useState<AiSettings>(() => loadSettings());
  const [conversations, setConversations] = useState<AiConversation[]>(() => {
    const loaded = loadConversations();
    if (loaded.length > 0) return loaded;
    return [createNewConversation('Hospital Assistant')];
  });
  const [activeConversationId, setActiveConversationId] = useState<string>(
    () => conversations[0]?.id || 'initial_conv',
  );

  const userRoles = user?.roles || ['ADMIN'];

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ||
    conversations[0] ||
    createNewConversation('Hospital Assistant');

  // Subscribe to online/offline & sync status
  useEffect(() => {
    return subscribeAiOfflineStatus(setOfflineStatus);
  }, []);

  // Warm local IndexedDB snapshot immediately & sync in background after initial paint
  useEffect(() => {
    void loadCachedSnapshot();
    if (!accessToken) return;
    const timer = window.setTimeout(() => {
      void syncAiDatabaseSnapshot(false);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [accessToken]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
        setIsMinimized(false);
      } else if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    const handleCustomToggle = () => {
      setIsOpen((prev) => !prev);
      setIsMinimized(false);
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    window.addEventListener('evercare-ai-toggle', handleCustomToggle);
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown);
      window.removeEventListener('evercare-ai-toggle', handleCustomToggle);
    };
  }, [isOpen]);

  const handleUpdateConversation = (updated: AiConversation) => {
    setConversations((prev) => {
      const idx = prev.findIndex((c) => c.id === updated.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = updated;
        return next;
      }
      return [updated, ...prev];
    });
    setActiveConversationId(updated.id);
  };

  const handleNewConversation = () => {
    const fresh = createNewConversation('New Session');
    setConversations((prev) => [fresh, ...prev]);
    setActiveConversationId(fresh.id);
    saveConversation(fresh, settings.persistConversations);
  };

  const handleDeleteConversation = (id: string) => {
    const remaining = deleteConversationById(id);
    if (remaining.length === 0) {
      const fresh = createNewConversation('New Session');
      setConversations([fresh]);
      setActiveConversationId(fresh.id);
    } else {
      setConversations(remaining);
      if (activeConversationId === id) {
        setActiveConversationId(remaining[0].id);
      }
    }
  };

  const handleClearHistory = () => {
    clearAllConversations();
    const fresh = createNewConversation('New Session');
    setConversations([fresh]);
    setActiveConversationId(fresh.id);
  };

  const handleUpdateSettings = (next: AiSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const dotColor = offlineStatus.isSyncing
    ? 'bg-sky-400 animate-pulse'
    : offlineStatus.isOnline
      ? 'bg-emerald-400'
      : 'bg-amber-400';

  const statusTitle = !offlineStatus.isOnline
    ? offlineStatus.hasSnapshot
      ? `Evercare AI · Offline Ready (${offlineStatus.totalRecords.toLocaleString()} records cached)`
      : 'Evercare AI · Offline (no cache yet)'
    : offlineStatus.isSyncing
      ? 'Evercare AI · Syncing hospital database…'
      : `Evercare AI · Ready (Ctrl+/)`;

  return (
    <>
      <AnimatePresence>
        {!isOpen && (
          <motion.aside
            key="ai-launcher"
            aria-label="Evercare AI Assistant"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.22, ease: EASE } }}
            exit={{ opacity: 0, y: 10, scale: 0.95, transition: { duration: 0.16, ease: EASE } }}
            className="fixed bottom-20 md:bottom-4 right-4 z-40 flex items-center select-none"
          >
            <button
              type="button"
              onClick={() => {
                setIsOpen(true);
                setIsMinimized(false);
              }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#111822] text-[#F1F5F9] shadow-lg hover:bg-[#161F2C] active:scale-95 transition-all focus:outline-hidden focus:ring-2 focus:ring-[#3B82F6] border border-[rgba(148,163,184,0.2)] font-medium"
              aria-label="Open Evercare AI Assistant"
              title={statusTitle}
            >
              <div className="relative flex items-center justify-center">
                {offlineStatus.isOnline ? (
                  <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                )}
                <span className={`absolute -top-1 -right-1 w-2 h-2 rounded-full ${dotColor} ring-2 ring-[#111822]`} />
              </div>
              <span className="text-xs font-semibold tracking-wide">Evercare AI</span>
              {!offlineStatus.isOnline && offlineStatus.hasSnapshot && (
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200">
                  Offline
                </span>
              )}
              <span className="hidden lg:inline text-[10px] px-1.5 py-0.5 rounded bg-white/[0.08] font-mono text-[#CBD5E1]">
                Ctrl+/
              </span>
            </button>
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && isMinimized && (
          <motion.aside
            key="ai-minimized"
            aria-label="Evercare AI Assistant Minimized"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.2, ease: EASE } }}
            exit={{ opacity: 0, y: 8, scale: 0.95, transition: { duration: 0.15, ease: EASE } }}
            className="fixed bottom-20 md:bottom-6 right-5 z-50 flex items-center select-none"
          >
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-white dark:bg-[#141720] border border-black/[0.1] dark:border-white/[0.12] shadow-lg text-[#171714] dark:text-[#F5F5F7] text-xs font-semibold hover:bg-[#f2f2f0] dark:hover:bg-[#1C212E] transition-colors"
              aria-label="Restore Evercare AI window"
            >
              <span className={`w-2 h-2 rounded-full ${dotColor}`} />
              <Bot className="w-4 h-4 text-[#2997FF]" />
              <span>Evercare AI</span>
            </button>
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && !isMinimized && (
          <motion.div
            key="ai-dialog"
            role="dialog"
            aria-label="Evercare AI Assistant Chat"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.22, ease: EASE } }}
            exit={{ opacity: 0, y: 12, scale: 0.97, transition: { duration: 0.16, ease: EASE } }}
            className={`fixed inset-0 md:inset-auto md:bottom-6 md:right-6 ${
              isExpanded ? 'md:w-[680px] md:h-[740px]' : 'md:w-[448px] md:h-[650px]'
            } md:max-h-[86dvh] md:max-w-[92vw] z-50 flex flex-col rounded-none md:rounded-2xl shadow-2xl border-0 md:border md:border-black/[0.1] dark:md:border-white/[0.12] overflow-hidden transition-[width,height] duration-200`}
          >
            <AiChatWindow
              isOpen={isOpen}
              isExpanded={isExpanded}
              onToggleExpand={() => setIsExpanded((v) => !v)}
              onClose={() => setIsOpen(false)}
              onMinimize={() => setIsMinimized(true)}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              conversations={conversations}
              activeConversation={activeConversation}
              onSelectConversation={setActiveConversationId}
              onNewConversation={handleNewConversation}
              onDeleteConversation={handleDeleteConversation}
              onClearHistory={handleClearHistory}
              onUpdateConversation={handleUpdateConversation}
              userRoles={userRoles}
              offlineStatus={offlineStatus}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
