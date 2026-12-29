export type AiEngineType = 'knowledge' | 'webllm' | 'custom';
export type AiLanguage = 'auto' | 'en' | 'bn';
export type AiBadgeTone = 'emerald' | 'amber' | 'sky' | 'rose' | 'neutral';

export interface AiSettings {
  engine: AiEngineType;
  language: AiLanguage;
  persistConversations: boolean;
  autoSpeak: boolean;
  enableTts: boolean;
  enableStt: boolean;
  customApiUrl?: string;
  customApiKey?: string;
  customModelName?: string;
}

export interface AiAction {
  label: string;
  actionType: 'navigate' | 'prompt' | 'copy';
  target: string;
}

export interface AiMetricItem {
  label: string;
  value: string;
  sub?: string;
  tone?: AiBadgeTone;
}

export interface AiBookingSlot {
  doctorId: string;
  doctorName: string;
  specialty: string;
  isoDateTime: string;
  label: string;
  consultationFee?: number;
}

export interface AiCardItem {
  title: string;
  subtitle?: string;
  badge?: {
    label: string;
    tone: AiBadgeTone;
  };
  meta?: string;
  chips?: Array<{
    label: string;
    tone?: AiBadgeTone;
  }>;
  slots?: AiBookingSlot[];
}

export type AiStructuredBlock =
  | {
      type: 'metrics';
      items: AiMetricItem[];
    }
  | {
      type: 'list';
      title?: string;
      items: AiCardItem[];
    };

export interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  engineUsed?: string;
  dataSource?: 'live' | 'offline';
  syncedAt?: string | null;
  suggestedActions?: AiAction[];
  blocks?: AiStructuredBlock[];
  tablesRead?: string[];
  responseLang?: 'en' | 'bn';
  contextRoute?: string;
  error?: boolean;
}

export interface AiConversation {
  id: string;
  title: string;
  messages: AiMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface AiQueryResult {
  content: string;
  engineUsed: string;
  dataSource?: 'live' | 'offline';
  syncedAt?: string | null;
  suggestedActions?: AiAction[];
  blocks?: AiStructuredBlock[];
  tablesRead?: string[];
  responseLang?: 'en' | 'bn';
  error?: boolean;
}

export interface AgentContextInfo {
  moduleName: string;
  routePath: string;
  isAuthorized: boolean;
  quickPrompts: string[];
}
