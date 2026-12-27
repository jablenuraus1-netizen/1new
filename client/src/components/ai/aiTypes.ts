export type AiEngineType = 'knowledge' | 'webllm' | 'custom';
export type AiLanguage = 'auto' | 'en' | 'bn';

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

export interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  engineUsed?: string;
  suggestedActions?: AiAction[];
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
  suggestedActions?: AiAction[];
  error?: boolean;
}

export interface AgentContextInfo {
  moduleName: string;
  routePath: string;
  isAuthorized: boolean;
  quickPrompts: string[];
}
