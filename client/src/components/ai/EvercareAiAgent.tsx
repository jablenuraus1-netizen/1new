import React, { useEffect, useState } from 'react';
import { Bot, Sparkles } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { AiChatWindow } from './AiChatWindow';
import { AiConversation, AiSettings } from './aiTypes';

export function createNewConversation(title = 'New Conversation'): AiConversation {
  return {
    id: `conv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    title,
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export function loadSettings(): AiSettings {
  try {
    const raw = localStorage.getItem('evercare_ai_settings_v1');
    if (raw) return JSON.parse(raw);
  } catch {}
  return {
    engine: 'knowledge',
    language: 'auto',
    persistConversations: true,
    autoSpeak: false,
    enableTts: true,
    enableStt: true,
  };
}

export function saveSettings(settings: AiSettings) {
  try {
    localStorage.setItem('evercare_ai_settings_v1', JSON.stringify(settings));
  } catch {}
}

export function saveConversation(conv: AiConversation, persist: boolean) {
  if (!persist) return;
  try {
    const raw = localStorage.getItem('evercare_ai_convs_v1');
    let list: AiConversation[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex((c) => c.id === conv.id);
    if (idx >= 0) list[idx] = conv;
    else list = [conv, ...list];
    localStorage.setItem('evercare_ai_convs_v1', JSON.stringify(list.slice(0, 20)));
  } catch {}
}

export function loadConversations(): AiConversation[] {
  try {
    const raw = localStorage.getItem('evercare_ai_convs_v1');
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
}

export const EvercareAiAgent: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  const [settings] = useState<AiSettings>(() => loadSettings());
  const [conversations, setConversations] = useState<AiConversation[]>(() => {
    const loaded = loadConversations();
    if (loaded.length > 0) return loaded;
    return [createNewConversation('Hospital Guidance')];
  });
  const [activeConversationId, setActiveConversationId] = useState<string>(() => {
    return conversations[0]?.id || 'initial_conv';
  });

  const userRoles = user?.roles || ['ADMIN'];

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ||
    conversations[0] ||
    createNewConversation('Hospital Guidance');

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
  };

  return (
    <>
      {!isOpen && (
        <aside
          aria-label="Evercare AI Assistant"
          className="fixed bottom-20 md:bottom-6 right-5 z-50 flex items-center group select-none"
        >
          <button
            onClick={() => {
              setIsOpen(true);
              setIsMinimized(false);
            }}
            className="flex items-center gap-2 px-4 py-3 rounded-full bg-[#2997FF] text-white shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all focus:outline-hidden focus:ring-2 focus:ring-[#2997FF] focus:ring-offset-2 border border-white/20 font-medium"
            aria-label="Open Evercare AI Assistant"
            title="Evercare AI Assistant (Ctrl+/)"
          >
            <div className="relative flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white animate-pulse" />
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#2997FF]" />
            </div>
            <span className="text-xs font-semibold tracking-wide">Evercare AI</span>
            <span className="hidden lg:inline text-[10px] px-1.5 py-0.5 rounded bg-white/20 font-mono text-white/90">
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
            onClick={() => setIsMinimized(false)}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-white/90 dark:bg-[#12141B]/90 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.1] shadow-2xl text-foreground text-xs font-medium hover:bg-muted/50 transition-all"
            aria-label="Restore Evercare AI window"
          >
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <Bot className="w-4 h-4 text-[#2997FF]" />
            <span>Evercare AI (Active)</span>
          </button>
        </aside>
      )}

      {isOpen && !isMinimized && (
        <div
          role="dialog"
          aria-label="Evercare AI Assistant Chat"
          className="fixed inset-0 md:inset-auto md:bottom-6 md:right-6 md:w-[440px] md:h-[640px] md:max-h-[85vh] z-50 flex flex-col rounded-none md:rounded-2xl shadow-2xl border-0 md:border md:border-white/[0.1] overflow-hidden backdrop-blur-3xl animate-in fade-in zoom-in-95 duration-200"
        >
          <AiChatWindow
            isOpen={isOpen}
            onClose={() => setIsOpen(false)}
            onMinimize={() => setIsMinimized(true)}
            onOpenSettings={() => {}}
            onOpenHistory={() => {}}
            settings={settings}
            activeConversation={activeConversation}
            onUpdateConversation={handleUpdateConversation}
            userRoles={userRoles}
          />
        </div>
      )}
    </>
  );
};
