import React, { useEffect, useState } from 'react';
import { Bot, Sparkles } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { AiChatWindow } from './AiChatWindow';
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
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const [settings, setSettings] = useState<AiSettings>(() => loadSettings());
  const [conversations, setConversations] = useState<AiConversation[]>(() => {
    const loaded = loadConversations();
    if (loaded.length > 0) return loaded;
    return [createNewConversation('Live Hospital Assistant')];
  });
  const [activeConversationId, setActiveConversationId] = useState<string>(
    () => conversations[0]?.id || 'initial_conv',
  );

  const userRoles = user?.roles || ['ADMIN'];

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ||
    conversations[0] ||
    createNewConversation('Live Hospital Assistant');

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

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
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

  return (
    <>
      {!isOpen && (
        <aside
          aria-label="Evercare AI Assistant"
          className="fixed bottom-20 md:bottom-6 right-5 z-50 flex items-center group select-none"
        >
          <button
            type="button"
            onClick={() => {
              setIsOpen(true);
              setIsMinimized(false);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#161616] dark:bg-[#2997FF] text-white shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all focus:outline-hidden focus:ring-2 focus:ring-[#2997FF] focus:ring-offset-2 border border-white/15 font-medium"
            aria-label="Open Evercare AI Assistant"
            title="Evercare AI Assistant (Ctrl+/)"
          >
            <div className="relative flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#161616] dark:ring-[#2997FF]" />
            </div>
            <span className="text-xs font-semibold tracking-wide">Evercare AI</span>
            <span className="hidden lg:inline text-[10px] px-1.5 py-0.5 rounded bg-white/20 font-mono text-white/95">
              Ctrl+/
            </span>
          </button>
        </aside>
      )}

      {isOpen && isMinimized && (
        <aside
          aria-label="Evercare AI Assistant Minimized"
          className="fixed bottom-20 md:bottom-6 right-5 z-50 flex items-center select-none"
        >
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-white/95 dark:bg-[#141720]/95 backdrop-blur-xl border border-black/[0.1] dark:border-white/[0.12] shadow-2xl text-[#171714] dark:text-[#F5F5F7] text-xs font-semibold hover:bg-[#f2f2f0] dark:hover:bg-[#1C212E] transition-all"
            aria-label="Restore Evercare AI window"
          >
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            <Bot className="w-4 h-4 text-[#2997FF]" />
            <span>Evercare AI</span>
          </button>
        </aside>
      )}

      {isOpen && !isMinimized && (
        <div
          role="dialog"
          aria-label="Evercare AI Assistant Chat"
          className={`fixed inset-0 md:inset-auto md:bottom-6 md:right-6 ${
            isExpanded ? 'md:w-[660px] md:h-[740px]' : 'md:w-[440px] md:h-[640px]'
          } md:max-h-[86vh] md:max-w-[92vw] z-50 flex flex-col rounded-none md:rounded-2xl shadow-2xl border-0 md:border md:border-black/[0.1] dark:md:border-white/[0.12] overflow-hidden transition-[width,height] duration-200`}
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
          />
        </div>
      )}
    </>
  );
};
