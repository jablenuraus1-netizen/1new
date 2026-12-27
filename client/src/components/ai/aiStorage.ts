import { AiConversation, AiSettings } from './aiTypes';

const SETTINGS_KEY = 'evercare_ai_settings_v1';
const CONVS_KEY = 'evercare_ai_convs_v1';

export function generateId(prefix = 'msg'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
}

export function createNewConversation(title = 'New Conversation'): AiConversation {
  return {
    id: generateId('conv'),
    title,
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export function loadSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        engine: parsed.engine ?? 'knowledge',
        language: parsed.language ?? 'auto',
        persistConversations: parsed.persistConversations ?? true,
        autoSpeak: parsed.autoSpeak ?? false,
        enableTts: parsed.enableTts ?? true,
        enableStt: parsed.enableStt ?? true,
        customApiUrl: parsed.customApiUrl,
        customApiKey: parsed.customApiKey,
        customModelName: parsed.customModelName,
      };
    }
  } catch {
    // ignore storage errors
  }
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
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function loadConversations(): AiConversation[] {
  try {
    const raw = localStorage.getItem(CONVS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function saveConversation(conv: AiConversation, persist: boolean) {
  if (!persist) return;
  try {
    const list = loadConversations();
    const idx = list.findIndex((c) => c.id === conv.id);
    const next = idx >= 0 ? list.map((c, i) => (i === idx ? conv : c)) : [conv, ...list];
    localStorage.setItem(CONVS_KEY, JSON.stringify(next.slice(0, 20)));
  } catch {
    // ignore storage errors
  }
}

export function deleteConversationById(id: string): AiConversation[] {
  try {
    const next = loadConversations().filter((c) => c.id !== id);
    localStorage.setItem(CONVS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export function clearAllConversations() {
  try {
    localStorage.removeItem(CONVS_KEY);
  } catch {
    // ignore
  }
}
