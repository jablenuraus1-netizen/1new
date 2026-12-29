import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  CalendarPlus,
  Check,
  CloudOff,
  Compass,
  Copy,
  Database,
  Download,
  History,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import { EASE } from '../../motion';
import { useLanguage } from '../../i18n/LanguageContext';
import { processAiQuery } from './aiEngine';
import { AiMarkdown } from './AiMarkdown';
import { getCurrentRouteContext } from './aiNavigationAgent';
import {
  AiOfflineStatus,
  clearAiOfflineSnapshot,
  downloadCompleteDatasetCsv,
  getCachedSnapshotSync,
  syncAiDatabaseSnapshot,
} from './aiOfflineStore';
import { createNewConversation, generateId, saveConversation } from './aiStorage';
import {
  AgentContextInfo,
  AiAction,
  AiBadgeTone,
  AiBookingSlot,
  AiConversation,
  AiMessage,
  AiSettings,
} from './aiTypes';
import { isSttSupported, isTtsSupported, speakText, stopSpeaking, VoiceRecognitionService } from './aiVoice';

interface PatientLookupRow {
  id: string;
  patientCode: string;
  firstName: string;
  lastName: string;
  phone?: string;
}

interface AiChatWindowProps {
  isOpen: boolean;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onClose: () => void;
  onMinimize: () => void;
  settings: AiSettings;
  onUpdateSettings: (next: AiSettings) => void;
  conversations: AiConversation[];
  activeConversation: AiConversation;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onClearHistory: () => void;
  onUpdateConversation: (updated: AiConversation) => void;
  userRoles: string[];
  offlineStatus: AiOfflineStatus;
}

const BADGE_CLASSES: Record<AiBadgeTone, string> = {
  emerald:
    'bg-emerald-500/12 text-emerald-700 border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25',
  amber:
    'bg-amber-500/14 text-amber-800 border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25',
  sky: 'bg-sky-500/12 text-sky-700 border-sky-500/20 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25',
  rose: 'bg-rose-500/12 text-rose-700 border-rose-500/20 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25',
  neutral:
    'bg-black/[0.06] text-[#4A4D57] border-black/[0.08] dark:bg-white/[0.08] dark:text-[#A7A9B1] dark:border-white/[0.1]',
};

const METRIC_VALUE_CLASSES: Record<AiBadgeTone, string> = {
  emerald: 'text-emerald-700 dark:text-emerald-300',
  amber: 'text-amber-700 dark:text-amber-300',
  sky: 'text-sky-700 dark:text-sky-300',
  rose: 'text-rose-600 dark:text-rose-400',
  neutral: 'text-[#171714] dark:text-[#F5F5F7]',
};

function formatSyncAge(iso: string | null, isBn: boolean): string {
  if (!iso) return isBn ? 'এখনো সিঙ্ক হয়নি' : 'Not synced yet';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return isBn ? 'এইমাত্র' : 'Just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return isBn ? `${min} মিনিট আগে` : `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return isBn ? `${hr} ঘণ্টা আগে` : `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return isBn ? `${day} দিন আগে` : `${day}d ago`;
}

export const AiChatWindow: React.FC<AiChatWindowProps> = ({
  isOpen,
  isExpanded,
  onToggleExpand,
  onClose,
  onMinimize,
  settings,
  onUpdateSettings,
  conversations,
  activeConversation,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onClearHistory,
  onUpdateConversation,
  userRoles,
  offlineStatus,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { lang } = useLanguage();

  const effectiveUiLang: 'en' | 'bn' =
    settings.language === 'bn' ? 'bn' : settings.language === 'en' ? 'en' : lang === 'bn' ? 'bn' : 'en';
  const isBn = effectiveUiLang === 'bn';

  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<'chat' | 'history' | 'settings'>('chat');
  const [historyQuery, setHistoryQuery] = useState('');
  const [csvDownloading, setCsvDownloading] = useState(false);

  // Inline quick-book modal state
  const [bookingSlot, setBookingSlot] = useState<AiBookingSlot | null>(null);
  const [patientSearch, setPatientSearch] = useState('');
  const [patientOptions, setPatientOptions] = useState<PatientLookupRow[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [visitType, setVisitType] = useState<'CONSULTATION' | 'FOLLOW_UP'>('CONSULTATION');
  const [bookingReason, setBookingReason] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const voiceServiceRef = useRef<VoiceRecognitionService | null>(null);

  const routeContext: AgentContextInfo = getCurrentRouteContext(location.pathname, userRoles, effectiveUiLang);

  // Auto-resize textarea cleanly (42px min, 112px max)
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 42), 112);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > 112 ? 'auto' : 'hidden';
  }, [inputText, activePanel]);

  useEffect(() => {
    if (activePanel === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeConversation.messages, isProcessing, activePanel]);

  useEffect(() => {
    if (isOpen && activePanel === 'chat' && !bookingSlot) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen, activePanel, bookingSlot]);

  useEffect(() => {
    if (!bookingSlot) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setBookingSlot(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bookingSlot]);

  // Voice STT setup
  useEffect(() => {
    if (isSttSupported()) {
      voiceServiceRef.current = new VoiceRecognitionService(
        (transcript, isFinal) => {
          setInputText(transcript);
          if (isFinal) {
            setIsListening(false);
            setVoiceError(null);
          }
        },
        (err) => {
          setVoiceError(err);
          setIsListening(false);
        },
        (listening) => setIsListening(listening),
      );
    }
    return () => {
      voiceServiceRef.current?.stop();
      stopSpeaking();
    };
  }, []);

  // Load patient lookup options (online API or offline cached snapshot!)
  useEffect(() => {
    if (!bookingSlot) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const q = patientSearch.trim().toLowerCase();
      const applyFallback = () => {
        const snap = getCachedSnapshotSync();
        const raw = snap?.patients ?? [];
        const filtered = q
          ? raw.filter((p: any) => `${p.firstName} ${p.lastName} ${p.patientCode} ${p.phone || ''}`.toLowerCase().includes(q))
          : raw;
        if (!cancelled) {
          setPatientOptions(filtered.slice(0, 25));
          setSelectedPatientId((prev) => prev || filtered[0]?.id || '');
        }
      };

      if (!navigator.onLine) {
        applyFallback();
        return;
      }
      try {
        const data = await apiFetch<any>(q ? `/patients?search=${encodeURIComponent(q)}&limit=25` : '/patients?limit=25');
        const list: PatientLookupRow[] = Array.isArray(data) ? data : data?.items ?? data?.patients ?? [];
        if (!cancelled) {
          setPatientOptions(list);
          setSelectedPatientId((prev) => prev || list[0]?.id || '');
        }
      } catch {
        applyFallback();
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [bookingSlot, patientSearch]);

  const filteredConversations = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q)),
    );
  }, [conversations, historyQuery]);

  const handleSendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? inputText).trim();
    if (!text || isProcessing) return;

    setActivePanel('chat');
    setInputText('');
    setIsProcessing(true);

    const userMsg: AiMessage = {
      id: generateId('u'),
      role: 'user',
      content: text,
      timestamp: Date.now(),
      contextRoute: location.pathname,
    };

    const nextTitle =
      activeConversation.messages.length === 0 ? text.slice(0, 38) + (text.length > 38 ? '…' : '') : activeConversation.title;

    const convWithUser: AiConversation = {
      ...activeConversation,
      title: nextTitle,
      messages: [...activeConversation.messages, userMsg],
      updatedAt: Date.now(),
    };
    onUpdateConversation(convWithUser);
    saveConversation(convWithUser, settings.persistConversations);

    try {
      const result = await processAiQuery({
        query: text,
        conversationHistory: convWithUser.messages,
        currentRoute: location.pathname,
        userRoles,
        settings,
      });

      const botMsg: AiMessage = {
        id: generateId('a'),
        role: 'assistant',
        content: result.content,
        timestamp: Date.now(),
        engineUsed: result.engineUsed,
        dataSource: result.dataSource,
        syncedAt: result.syncedAt,
        suggestedActions: result.suggestedActions,
        blocks: result.blocks,
        tablesRead: result.tablesRead,
        responseLang: result.responseLang,
        error: result.error,
      };

      const updated: AiConversation = {
        ...convWithUser,
        messages: [...convWithUser.messages, botMsg],
        updatedAt: Date.now(),
      };
      onUpdateConversation(updated);
      saveConversation(updated, settings.persistConversations);

      if (settings.autoSpeak && settings.enableTts && isTtsSupported()) {
        const plain = result.content.replace(/[*`]/g, '');
        setSpeakingMessageId(botMsg.id);
        speakText(plain, result.responseLang || effectiveUiLang, () => setSpeakingMessageId(null), () => setSpeakingMessageId(null));
      }
    } catch (err: any) {
      const errMsg: AiMessage = {
        id: generateId('err'),
        role: 'assistant',
        content: isBn
          ? `দুঃখিত, প্রশ্নটি প্রক্রিয়া করতে সমস্যা হয়েছে: ${err?.message || 'অজানা ত্রুটি'}`
          : `Sorry, unable to process that query: ${err?.message || 'Unexpected error'}`,
        timestamp: Date.now(),
        error: true,
        dataSource: 'offline',
      };
      const updated: AiConversation = {
        ...convWithUser,
        messages: [...convWithUser.messages, errMsg],
        updatedAt: Date.now(),
      };
      onUpdateConversation(updated);
      saveConversation(updated, settings.persistConversations);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAction = (action: AiAction) => {
    if (action.actionType === 'navigate') {
      navigate(action.target);
      toast.success(isBn ? `${action.label}-এ যাচ্ছি` : `Opened ${action.label}`);
    } else if (action.actionType === 'prompt') {
      void handleSendMessage(action.target);
    } else if (action.actionType === 'copy') {
      navigator.clipboard?.writeText(action.target);
      toast.success(isBn ? 'কপি হয়েছে' : 'Copied to clipboard');
    }
  };

  const handleCopyMessage = (msg: AiMessage) => {
    navigator.clipboard?.writeText(msg.content.replace(/\*\*/g, ''));
    setCopiedMessageId(msg.id);
    toast.success(isBn ? 'উত্তর কপি হয়েছে' : 'Reply copied');
    setTimeout(() => setCopiedMessageId(null), 1500);
  };

  const handleToggleSpeak = (msg: AiMessage) => {
    if (speakingMessageId === msg.id) {
      stopSpeaking();
      setSpeakingMessageId(null);
      return;
    }
    const plain = msg.content.replace(/[*`]/g, '');
    setSpeakingMessageId(msg.id);
    speakText(plain, msg.responseLang || effectiveUiLang, () => setSpeakingMessageId(null), () => setSpeakingMessageId(null));
  };

  const handleRetryLast = (msgIndex: number) => {
    const prevUser = [...activeConversation.messages.slice(0, msgIndex)].reverse().find((m) => m.role === 'user');
    if (prevUser) void handleSendMessage(prevUser.content);
  };

  const handleToggleMic = () => {
    if (!settings.enableStt || !isSttSupported()) {
      toast.error(isBn ? 'এই ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়' : 'Voice input is not supported in this browser');
      return;
    }
    if (isListening) {
      voiceServiceRef.current?.stop();
      setIsListening(false);
    } else {
      setVoiceError(null);
      voiceServiceRef.current?.start(effectiveUiLang);
    }
  };

  const handleManualSync = async () => {
    if (!navigator.onLine) {
      toast.warning(isBn ? 'আপনি এখন অফলাইনে আছেন — সংরক্ষিত ডাটাবেস ব্যবহার হচ্ছে।' : 'Currently offline — using cached hospital database.');
      return;
    }
    const snap = await syncAiDatabaseSnapshot(true);
    if (snap) {
      toast.success(
        isBn
          ? `সম্পূর্ণ ডাটাবেস সিঙ্ক হয়েছে (${snap.meta.totalRecords} রেকর্ড)`
          : `Database synced (${snap.meta.totalRecords.toLocaleString()} records across ${snap.meta.tablesIndexed} tables)`,
      );
    } else {
      toast.error(isBn ? 'সিঙ্ক করতে ব্যর্থ হয়েছে' : 'Database sync failed');
    }
  };

  const handleDownloadCsv = async () => {
    setCsvDownloading(true);
    try {
      const mode = await downloadCompleteDatasetCsv();
      toast.success(
        mode === 'live'
          ? isBn ? 'সম্পূর্ণ CSV ডাউনলোড হয়েছে (লাইভ DB)' : 'Complete AI Knowledge CSV downloaded (Live DB)'
          : isBn ? 'সম্পূর্ণ CSV ডাউনলোড হয়েছে (অফলাইন স্ন্যাপশট)' : 'Complete AI Knowledge CSV downloaded (Offline Snapshot)',
      );
    } catch (err: any) {
      toast.error(err?.message || (isBn ? 'CSV ডাউনলোড করা যায়নি' : 'Could not export CSV'));
    } finally {
      setCsvDownloading(false);
    }
  };

  const handleClearCache = async () => {
    await clearAiOfflineSnapshot();
    toast.success(isBn ? 'অফলাইন ক্যাশ মুছে ফেলা হয়েছে' : 'Offline database cache cleared');
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingSlot || !selectedPatientId) return;
    if (!navigator.onLine) {
      toast.error(isBn ? 'অ্যাপয়েন্টমেন্ট বুক করতে ইন্টারনেট সংযোগ প্রয়োজন।' : 'Internet connection required to save a new appointment.');
      return;
    }
    setBookingSubmitting(true);
    try {
      await apiFetch('/appointments', {
        method: 'POST',
        body: JSON.stringify({
          patientId: selectedPatientId,
          doctorId: bookingSlot.doctorId,
          scheduledAt: bookingSlot.isoDateTime,
          visitType,
          reason: bookingReason.trim() || 'AI Quick Booking',
          durationMin: 30,
        }),
      });
      toast.success(
        isBn
          ? `${bookingSlot.doctorName}-এর সাথে ${bookingSlot.label} বুক হয়েছে`
          : `Booked ${bookingSlot.doctorName} at ${bookingSlot.label}`,
      );
      setBookingSlot(null);
      setBookingReason('');
      void syncAiDatabaseSnapshot(true);
    } catch (err: any) {
      toast.error(err?.message || (isBn ? 'বুকিং ব্যর্থ হয়েছে' : 'Booking failed'));
    } finally {
      setBookingSubmitting(false);
    }
  };

  const starterCategories = isBn
    ? [
        { title: 'বেড ও ইমার্জেন্সি', prompts: ['কোন ওয়ার্ডে কত বেড খালি?', 'ICU বেড অবস্থা', 'ইমার্জেন্সি অবস্থা'] },
        { title: 'ডাক্তার ও OPD', prompts: ['আজকে কোন ডাক্তার আছেন?', 'কালকে কোন ডাক্তার বসবেন?', 'ভর্তি রোগীর তালিকা'] },
        { title: 'ফার্মেসি ও বিল', prompts: ['কম স্টকের ওষুধ দেখাও', 'বকেয়া বিল দেখান', 'ল্যাব পেন্ডিং অর্ডার'] },
        { title: 'বিশেষায়িত ও অপারেশন', prompts: ['ব্লাড ব্যাংক মজুদ', 'আজকের ওটি শিডিউল', 'অপারেশন ও কোয়ালিটি অবস্থা'] },
      ]
    : [
        { title: 'Beds & Emergency', prompts: ['Free beds by ward', 'ICU bed availability', 'ER status & acuity'] },
        { title: 'Doctors & Patients', prompts: ['Doctors available today', 'Doctors tomorrow', 'Show admitted patients'] },
        { title: 'Pharmacy & Billing', prompts: ['Low stock medicines', 'Unpaid bills & dues', 'Pending lab orders'] },
        { title: 'Specialty & Ops', prompts: ['Blood bank stock', 'Today OT schedule', 'Operations & quality summary'] },
      ];

  const isOffline = !offlineStatus.isOnline;

  return (
    <div
      data-no-translate="true"
      className="flex flex-col h-full w-full bg-[#F8F8FA] dark:bg-[#0E1117] text-[#171714] dark:text-[#F5F5F7] relative overflow-hidden"
    >
      {/* HEADER */}
      <div className="shrink-0 px-3.5 py-2.5 bg-white dark:bg-[#131720] border-b border-black/[0.07] dark:border-white/[0.08] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#2997FF]/12 text-[#2997FF] flex items-center justify-center shrink-0">
            <Bot className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="text-[13px] font-semibold tracking-tight truncate">
                {isBn ? 'এভারকেয়ার AI সহায়ক' : 'Evercare AI'}
              </h3>
              <span
                title={formatSyncAge(offlineStatus.lastSyncedAt, isBn)}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold border whitespace-nowrap ${
                  offlineStatus.isSyncing
                    ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/20'
                    : isOffline
                      ? 'bg-amber-500/14 text-amber-800 dark:text-amber-300 border-amber-500/25'
                      : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    offlineStatus.isSyncing
                      ? 'bg-sky-500 animate-pulse'
                      : isOffline
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                  }`}
                />
                {offlineStatus.isSyncing
                  ? isBn ? 'সিঙ্ক হচ্ছে' : 'Syncing'
                  : isOffline
                    ? isBn ? 'অফলাইন' : 'Offline'
                    : isBn ? 'লাইভ DB' : 'Live DB'}
              </span>
            </div>
            <p className="text-[10.5px] text-[#6a6a62] dark:text-[#9CA3AF] truncate tabular-nums">
              {offlineStatus.hasSnapshot
                ? isBn
                  ? `${offlineStatus.totalRecords} রেকর্ড · ${offlineStatus.tablesIndexed} টেবিল অফলাইন রেডি`
                  : `${offlineStatus.totalRecords.toLocaleString()} records · ${offlineStatus.tablesIndexed} tables offline-ready`
                : routeContext.moduleName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={handleManualSync}
            disabled={offlineStatus.isSyncing}
            title={isBn ? 'ডাটাবেস সিঙ্ক করুন' : 'Sync full database'}
            aria-label="Sync full database"
            className="p-1.5 rounded-lg text-[#6a6a62] dark:text-[#9CA3AF] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] hover:text-[#171714] dark:hover:text-white transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${offlineStatus.isSyncing ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onNewConversation}
            title={isBn ? 'নতুন চ্যাট' : 'New chat'}
            aria-label="New chat"
            className="p-1.5 rounded-lg text-[#6a6a62] dark:text-[#9CA3AF] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] hover:text-[#171714] dark:hover:text-white transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActivePanel((p) => (p === 'history' ? 'chat' : 'history'))}
            title={isBn ? 'ইতিহাস' : 'History'}
            aria-label="Chat history"
            className={`p-1.5 rounded-lg transition-colors ${
              activePanel === 'history'
                ? 'bg-[#2997FF]/12 text-[#2997FF]'
                : 'text-[#6a6a62] dark:text-[#9CA3AF] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setActivePanel((p) => (p === 'settings' ? 'chat' : 'settings'))}
            title={isBn ? 'সেটিংস ও অফলাইন DB' : 'Settings & Offline DB'}
            aria-label="Settings"
            className={`p-1.5 rounded-lg transition-colors ${
              activePanel === 'settings'
                ? 'bg-[#2997FF]/12 text-[#2997FF]'
                : 'text-[#6a6a62] dark:text-[#9CA3AF] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleExpand}
            title={isExpanded ? 'Compact' : 'Expand'}
            aria-label={isExpanded ? 'Compact window' : 'Expand window'}
            className="hidden md:flex p-1.5 rounded-lg text-[#6a6a62] dark:text-[#9CA3AF] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onMinimize}
            title={isBn ? 'মিনিমাইজ' : 'Minimize'}
            aria-label="Minimize"
            className="p-1.5 rounded-lg text-[#6a6a62] dark:text-[#9CA3AF] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title={isBn ? 'বন্ধ করুন' : 'Close'}
            aria-label="Close assistant"
            className="p-1.5 rounded-lg text-[#6a6a62] dark:text-[#9CA3AF] hover:bg-rose-500/12 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* PANEL BODY WITH SMOOTH SWITCH */}
      <AnimatePresence mode="wait" initial={false}>
        {/* HISTORY PANEL */}
        {activePanel === 'history' && (
          <motion.div
            key="panel-history"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.18, ease: EASE } }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12, ease: EASE } }}
            className="flex-1 overflow-y-auto ai-scroll px-3.5 py-3 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <History className="w-4 h-4 text-[#2997FF]" />
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6a6a62] dark:text-[#9CA3AF]">
                  {isBn ? 'সংরক্ষিত চ্যাট' : 'Saved Sessions'} ({conversations.length})
                </h4>
              </div>
              {conversations.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:underline"
                >
                  {isBn ? 'সব মুছুন' : 'Clear all'}
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6a6a62] dark:text-[#9CA3AF] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder={isBn ? 'চ্যাট খুঁজুন…' : 'Search conversations…'}
                className="w-full h-8 pl-8 pr-3 rounded-lg text-xs bg-white dark:bg-[#161922] border border-black/[0.08] dark:border-white/[0.09] focus:outline-hidden focus:ring-1 focus:ring-[#2997FF]"
              />
            </div>

            <div className="space-y-1.5">
              {filteredConversations.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#6a6a62] dark:text-[#9CA3AF]">
                  {isBn ? 'কোনো মিল পাওয়া যায়নি' : 'No matching conversations'}
                </p>
              ) : (
                filteredConversations.map((conv) => {
                  const active = conv.id === activeConversation.id;
                  return (
                    <div
                      key={conv.id}
                      className={`group flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-colors ${
                        active
                          ? 'bg-[#2997FF]/10 border-[#2997FF]/30'
                          : 'bg-white dark:bg-[#161922] border-black/[0.07] dark:border-white/[0.07] hover:bg-black/[0.025] dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectConversation(conv.id);
                          setActivePanel('chat');
                        }}
                        className="flex-1 min-w-0 text-left"
                      >
                        <div className="text-xs font-semibold truncate">{conv.title}</div>
                        <div className="text-[10.5px] text-[#6a6a62] dark:text-[#9CA3AF] mt-0.5 tabular-nums">
                          {conv.messages.length} {isBn ? 'মেসেজ' : 'msgs'} ·{' '}
                          {new Date(conv.updatedAt).toLocaleDateString()}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteConversation(conv.id)}
                        aria-label="Delete conversation"
                        className="p-1.5 rounded-lg text-[#6a6a62] dark:text-[#9CA3AF] hover:bg-rose-500/12 hover:text-rose-600 dark:hover:text-rose-400 opacity-70 group-hover:opacity-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}

        {/* SETTINGS & OFFLINE DATABASE PANEL */}
        {activePanel === 'settings' && (
          <motion.div
            key="panel-settings"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.18, ease: EASE } }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12, ease: EASE } }}
            className="flex-1 overflow-y-auto ai-scroll px-3.5 py-3 space-y-3"
          >
            {/* Offline Knowledge Base Card */}
            <div className="rounded-xl bg-white dark:bg-[#161922] border border-black/[0.08] dark:border-white/[0.08] p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${isOffline ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300' : 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300'}`}>
                    {isOffline ? <CloudOff className="w-4 h-4" /> : <Database className="w-4 h-4" />}
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold">
                      {isBn ? 'অফলাইন নলেজ ডাটাবেস' : 'Offline Knowledge Base'}
                    </h4>
                    <p className="text-[10.5px] text-[#6a6a62] dark:text-[#9CA3AF]">
                      {isBn ? `শেষ সিঙ্ক: ${formatSyncAge(offlineStatus.lastSyncedAt, isBn)}` : `Last sync: ${formatSyncAge(offlineStatus.lastSyncedAt, isBn)}`}
                    </p>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${offlineStatus.hasSnapshot ? BADGE_CLASSES.emerald : BADGE_CLASSES.amber}`}>
                  {offlineStatus.hasSnapshot ? (isBn ? 'প্রস্তুত' : 'Ready') : (isBn ? 'খালি' : 'Empty')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-[#f4f4f6] dark:bg-[#1C202B] px-2.5 py-2">
                  <div className="text-[10px] text-[#6a6a62] dark:text-[#9CA3AF]">
                    {isBn ? 'ইনডেক্সকৃত রেকর্ড' : 'Records Cached'}
                  </div>
                  <div className="text-sm font-bold tabular-nums mt-0.5">
                    {offlineStatus.totalRecords.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-[#f4f4f6] dark:bg-[#1C202B] px-2.5 py-2">
                  <div className="text-[10px] text-[#6a6a62] dark:text-[#9CA3AF]">
                    {isBn ? 'ডাটাবেস টেবিল' : 'Tables Covered'}
                  </div>
                  <div className="text-sm font-bold tabular-nums mt-0.5">
                    {offlineStatus.tablesIndexed}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={offlineStatus.isSyncing}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#16181D] dark:bg-[#2997FF] text-white text-[11.5px] font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${offlineStatus.isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isBn ? 'এখন সিঙ্ক করুন' : 'Sync Now'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  disabled={csvDownloading}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#2997FF]/12 text-[#1A73E8] dark:text-[#66B2FF] border border-[#2997FF]/25 text-[11.5px] font-semibold hover:bg-[#2997FF]/20 disabled:opacity-50 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isBn ? 'CSV ডাউনলোড' : 'Export CSV'}</span>
                </button>
              </div>

              {offlineStatus.hasSnapshot && (
                <button
                  type="button"
                  onClick={handleClearCache}
                  className="w-full text-[11px] font-medium text-[#6a6a62] dark:text-[#9CA3AF] hover:text-rose-600 dark:hover:text-rose-400 transition-colors pt-0.5"
                >
                  {isBn ? 'লোকাল অফলাইন ক্যাশ মুছে ফেলুন' : 'Clear local offline cache'}
                </button>
              )}
            </div>

            {/* Language Preference */}
            <div className="rounded-xl bg-white dark:bg-[#161922] border border-black/[0.08] dark:border-white/[0.08] p-3 space-y-2">
              <div className="text-xs font-semibold">{isBn ? 'উত্তরের ভাষা' : 'Response Language'}</div>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'auto', label: 'Auto' },
                  { id: 'en', label: 'English' },
                  { id: 'bn', label: 'বাংলা' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, language: opt.id })}
                    className={`py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      settings.language === opt.id
                        ? 'bg-[#2997FF] text-white border-[#2997FF]'
                        : 'bg-[#f4f4f6] dark:bg-[#1C202B] border-transparent text-[#4A4D57] dark:text-[#A7A9B1] hover:border-black/10 dark:hover:border-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Animated Toggle Switches */}
            <div className="space-y-1.5">
              {[
                {
                  key: 'persistConversations' as const,
                  label: isBn ? 'চ্যাট ইতিহাস সংরক্ষণ করুন' : 'Save conversation history',
                  desc: isBn ? 'ব্রাউজারে পূর্ববর্তী প্রশ্ন ও উত্তর রাখে' : 'Keep sessions locally in your browser',
                },
                {
                  key: 'enableStt' as const,
                  label: isBn ? 'ভয়েস ইনপুট (মাইক্রোফোন)' : 'Voice input (microphone)',
                  desc: isBn ? 'ইংরেজি বা বাংলায় কথা বলে প্রশ্ন করুন' : 'Dictate queries in English or Bangla',
                },
                {
                  key: 'enableTts' as const,
                  label: isBn ? 'উত্তর পড়ে শোনানো (TTS)' : 'Read responses aloud',
                  desc: isBn ? 'প্রতিটি উত্তরে স্পিকার বাটন দেখায়' : 'Show speaker button on assistant replies',
                },
                {
                  key: 'autoSpeak' as const,
                  label: isBn ? 'স্বয়ংক্রিয় ভয়েস উত্তর' : 'Auto-speak answers',
                  desc: isBn ? 'নতুন উত্তর এলে স্বয়ংক্রিয়ভাবে পড়ে শোনায়' : 'Automatically read new replies aloud',
                },
              ].map((item) => {
                const enabled = Boolean(settings[item.key]);
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => onUpdateSettings({ ...settings, [item.key]: !enabled })}
                    className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-[#161922] border border-black/[0.07] dark:border-white/[0.07] text-left hover:border-black/[0.14] dark:hover:border-white/[0.14] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium">{item.label}</div>
                      <div className="text-[11px] text-[#6a6a62] dark:text-[#9CA3AF] mt-0.5">{item.desc}</div>
                    </div>
                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                        enabled ? 'bg-[#2997FF]' : 'bg-black/15 dark:bg-white/15'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transform transition-transform mt-0.5 ${
                          enabled ? 'translate-x-4.5' : 'translate-x-0.5'
                        }`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* CHAT STREAM */}
        {activePanel === 'chat' && (
          <motion.div
            key="panel-chat"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.16, ease: EASE } }}
            exit={{ opacity: 0, transition: { duration: 0.1, ease: EASE } }}
            className="flex-1 overflow-y-auto ai-scroll px-3.5 py-3.5 space-y-3.5"
          >
            {isOffline && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-800 dark:text-amber-300 text-[11.5px]">
                <CloudOff className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {offlineStatus.hasSnapshot
                    ? isBn
                      ? `অফলাইন মোড চালু — সংরক্ষিত ${offlineStatus.totalRecords} রেকর্ড থেকে উত্তর দেওয়া হচ্ছে।`
                      : `Offline mode active — answering from ${offlineStatus.totalRecords.toLocaleString()} cached records.`
                    : isBn
                      ? 'অফলাইন। প্রথমবার সিঙ্ক করতে ইন্টারনেটে সংযুক্ত হন।'
                      : 'Offline. Connect once to cache the full hospital database.'}
                </span>
              </div>
            )}

            {activeConversation.messages.length === 0 && (
              <div className="py-1.5 space-y-3.5">
                <div className="rounded-2xl bg-white dark:bg-[#161922] border border-black/[0.075] dark:border-white/[0.08] p-4 text-center space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-[#2997FF]/12 text-[#2997FF] mx-auto flex items-center justify-center">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <h4 className="font-semibold text-sm">
                    {isBn ? 'এভারকেয়ার অফলাইন ও লাইভ AI' : 'Evercare Offline-First Clinical AI'}
                  </h4>
                  <p className="text-xs text-[#6a6a62] dark:text-[#A7A9B1] leading-relaxed">
                    {isBn
                      ? 'সম্পূর্ণ হাসপাতালের ডাটাবেস থেকে ইংরেজি, বাংলা বা বাংলিশে উত্তর পান — ইন্টারনেট ছাড়াই কাজ করে।'
                      : 'Query beds, doctors, patients, ER, labs, pharmacy, billing, blood bank, and operations — online or completely offline.'}
                  </p>
                  {offlineStatus.hasSnapshot && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-[10.5px] font-medium tabular-nums">
                      <Database className="w-3 h-3" />
                      {offlineStatus.totalRecords.toLocaleString()} {isBn ? 'রেকর্ড ইনডেক্সকৃত' : 'records'} · {offlineStatus.tablesIndexed} {isBn ? 'টেবিল' : 'tables'}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5">
                  {starterCategories.map((cat) => (
                    <div key={cat.title} className="space-y-1.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6a6a62] dark:text-[#9CA3AF] px-0.5">
                        {cat.title}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {cat.prompts.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => void handleSendMessage(prompt)}
                            className="text-left px-2.5 py-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.09] bg-white dark:bg-[#161922] hover:border-[#2997FF]/40 hover:bg-[#2997FF]/[0.04] transition-colors text-[11.5px] font-medium text-[#171714] dark:text-[#E5E7EB]"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeConversation.messages.map((message, mIndex) => {
              const isUser = message.role === 'user';
              const isSpeaking = speakingMessageId === message.id;

              if (isUser) {
                return (
                  <motion.div
                    key={message.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: EASE } }}
                    className="flex flex-col items-end space-y-1"
                  >
                    <div className="max-w-[85%] rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-[13px] leading-relaxed bg-[#16181D] text-white dark:bg-[#2997FF] whitespace-pre-wrap break-words">
                      {message.content}
                    </div>
                    <div className="px-1 text-[10px] text-[#6a6a62] dark:text-[#8E93A0] tabular-nums">
                      {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </motion.div>
                );
              }

              return (
                <motion.div
                  key={message.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE } }}
                  className="flex flex-col items-start space-y-1"
                >
                  <div className="w-full max-w-[97%] rounded-2xl rounded-tl-sm bg-white dark:bg-[#161922] border border-black/[0.08] dark:border-white/[0.09] px-3.5 py-3 space-y-2.5">
                    <AiMarkdown content={message.content} />

                    {/* Structured Data Blocks */}
                    {message.blocks &&
                      message.blocks.map((block, bIdx) => {
                        if (block.type === 'metrics') {
                          const cols =
                            block.items.length >= 4
                              ? 'grid-cols-2 sm:grid-cols-4'
                              : block.items.length === 2
                                ? 'grid-cols-2'
                                : 'grid-cols-3';
                          return (
                            <div key={bIdx} className={`grid ${cols} gap-1.5 pt-0.5 hms-ai-response-grid`}>
                              {block.items.map((m, mIdx) => (
                                <div
                                  key={mIdx}
                                  className="rounded-xl bg-[#f4f4f6] dark:bg-[#1C202B] border border-black/[0.05] dark:border-white/[0.06] px-2.5 py-2 min-w-0"
                                >
                                  <div className="text-[10px] font-medium text-[#6a6a62] dark:text-[#9CA3AF] truncate">
                                    {m.label}
                                  </div>
                                  <div
                                    className={`text-[13px] font-bold tabular-nums mt-0.5 truncate ${
                                      METRIC_VALUE_CLASSES[m.tone ?? 'neutral']
                                    }`}
                                  >
                                    {m.value}
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        }

                        if (block.type === 'list') {
                          return (
                            <div key={bIdx} className="space-y-1.5 pt-0.5">
                              {block.title && (
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6a6a62] dark:text-[#9CA3AF]">
                                  {block.title}
                                </div>
                              )}
                              <div className="grid grid-cols-1 gap-1.5 max-h-[260px] overflow-y-auto ai-scroll pr-0.5">
                                {block.items.map((item, iIdx) => (
                                  <div
                                    key={iIdx}
                                    className="rounded-xl bg-[#f6f6f8] dark:bg-[#1B1F2A] border border-black/[0.055] dark:border-white/[0.06] px-3 py-2 space-y-1"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <span className="text-[12.5px] font-semibold leading-snug">{item.title}</span>
                                      {item.badge && (
                                        <span
                                          className={`shrink-0 px-1.5 py-0.5 rounded-md text-[10px] font-semibold border whitespace-nowrap ${
                                            BADGE_CLASSES[item.badge.tone]
                                          }`}
                                        >
                                          {item.badge.label}
                                        </span>
                                      )}
                                    </div>
                                    {item.subtitle && (
                                      <p className="text-[11.5px] text-[#4A4D57] dark:text-[#B8BCC6] leading-snug">
                                        {item.subtitle}
                                      </p>
                                    )}
                                    {item.meta && (
                                      <p className="text-[10.5px] text-[#6a6a62] dark:text-[#8E93A0] tabular-nums">
                                        {item.meta}
                                      </p>
                                    )}
                                    {item.slots && item.slots.length > 0 && (
                                      <div className="flex flex-wrap gap-1.5 pt-1">
                                        {item.slots.map((slot) => (
                                          <button
                                            key={slot.isoDateTime}
                                            type="button"
                                            onClick={() => {
                                              setBookingSlot(slot);
                                              setPatientSearch('');
                                            }}
                                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#2997FF]/10 text-[#1A73E8] dark:text-[#66B2FF] border border-[#2997FF]/25 hover:bg-[#2997FF]/18 text-[10.5px] font-semibold tabular-nums transition-colors"
                                          >
                                            <CalendarPlus className="w-3 h-3" />
                                            <span>{slot.label}</span>
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        }
                        return null;
                      })}

                    {/* Suggested Actions */}
                    {message.suggestedActions && message.suggestedActions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {message.suggestedActions.map((act, aIdx) => (
                          <button
                            key={aIdx}
                            type="button"
                            onClick={() => handleAction(act)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] hover:bg-[#2997FF]/12 hover:text-[#2997FF] border border-black/[0.06] dark:border-white/[0.08] text-[11px] font-medium transition-colors"
                          >
                            <span>{act.label}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Message Footer Meta & Controls */}
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-black/[0.05] dark:border-white/[0.06]">
                      <div className="flex items-center gap-1.5 text-[10px] text-[#6a6a62] dark:text-[#8E93A0] min-w-0">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-medium ${
                            message.dataSource === 'offline'
                              ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300'
                              : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {message.dataSource === 'offline'
                            ? isBn ? 'অফলাইন স্ন্যাপশট' : 'Offline Cache'
                            : isBn ? 'সিঙ্কড DB' : 'Synced DB'}
                        </span>
                        <span className="truncate tabular-nums">
                          {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(message)}
                          title={isBn ? 'কপি' : 'Copy'}
                          className="p-1 rounded-md text-[#6a6a62] dark:text-[#9CA3AF] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
                        >
                          {copiedMessageId === message.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        {settings.enableTts && isTtsSupported() && (
                          <button
                            type="button"
                            onClick={() => handleToggleSpeak(message)}
                            title={isSpeaking ? 'Stop' : 'Speak'}
                            className="p-1 rounded-md text-[#6a6a62] dark:text-[#9CA3AF] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
                          >
                            {isSpeaking ? <VolumeX className="w-3.5 h-3.5 text-[#2997FF]" /> : <Volume2 className="w-3.5 h-3.5" />}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRetryLast(mIndex)}
                          title={isBn ? 'পুনরায় জিজ্ঞাসা করুন' : 'Regenerate'}
                          className="p-1 rounded-md text-[#6a6a62] dark:text-[#9CA3AF] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}

            {isProcessing && (
              <div className="flex items-center gap-2 px-3.5 py-2.5 w-fit rounded-2xl rounded-tl-sm bg-white dark:bg-[#161922] border border-black/[0.08] dark:border-white/[0.09] text-xs text-[#6a6a62] dark:text-[#A7A9B1]">
                <span className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2997FF] animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2997FF] animate-bounce [animation-delay:-0.1s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2997FF] animate-bounce" />
                </span>
                <span>{isBn ? 'ডাটাবেস অনুসন্ধান হচ্ছে…' : 'Querying database…'}</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* INPUT COMPOSER */}
      {activePanel === 'chat' && (
        <div className="shrink-0 px-3 pt-2 pb-2.5 bg-white dark:bg-[#131720] border-t border-black/[0.07] dark:border-white/[0.08] space-y-1.5">
          {voiceError && (
            <p className="text-[11px] text-rose-600 dark:text-rose-400 px-1">{voiceError}</p>
          )}
          <div className="flex items-end gap-1.5 rounded-xl bg-[#f4f4f6] dark:bg-[#1B202C] border border-black/[0.08] dark:border-white/[0.09] focus-within:border-[#2997FF] focus-within:ring-2 focus-within:ring-[#2997FF]/20 px-2.5 py-1.5 transition-all">
            <textarea
              ref={inputRef}
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendMessage();
                }
              }}
              placeholder={
                isBn
                  ? 'বেড, ডাক্তার, রোগী, ওষুধ বা বিল সম্পর্কে লিখুন…'
                  : 'Ask about beds, doctors, patients, pharmacy, billing…'
              }
              className="flex-1 min-w-0 bg-transparent text-[13px] leading-snug text-[#171714] dark:text-[#F5F5F7] placeholder:text-[#7E828E] dark:placeholder:text-[#7E8494] resize-none outline-none py-1.5"
            />
            {settings.enableStt && isSttSupported() && (
              <button
                type="button"
                onClick={handleToggleMic}
                title={isListening ? 'Stop listening' : 'Voice input'}
                aria-label="Voice input"
                className={`p-2 rounded-lg shrink-0 transition-colors ${
                  isListening
                    ? 'bg-rose-500 text-white'
                    : 'text-[#6a6a62] dark:text-[#9CA3AF] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleSendMessage()}
              disabled={!inputText.trim() || isProcessing}
              aria-label="Send message"
              className="p-2 rounded-lg shrink-0 bg-[#16181D] dark:bg-[#2997FF] text-white disabled:opacity-35 hover:opacity-90 transition-opacity"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 px-1 text-[10.5px] text-[#6a6a62] dark:text-[#8E93A0]">
            <span className="inline-flex items-center gap-1 truncate">
              <Compass className="w-3 h-3 shrink-0" />
              <span className="truncate">{routeContext.moduleName}</span>
            </span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-white/[0.07] whitespace-nowrap shrink-0">
              Ctrl+/
            </span>
          </div>
        </div>
      )}

      {/* INLINE QUICK-BOOK APPOINTMENT MODAL */}
      <AnimatePresence>
        {bookingSlot && (
          <motion.div
            key="quick-book"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.16 } }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            className="absolute inset-0 z-20 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
          >
            <motion.form
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.2, ease: EASE } }}
              exit={{ opacity: 0, y: 10, scale: 0.98, transition: { duration: 0.14, ease: EASE } }}
              onSubmit={handleConfirmBooking}
              className="w-full rounded-2xl bg-white dark:bg-[#161922] border border-black/[0.1] dark:border-white/[0.12] p-4 space-y-3 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold">
                    {isBn ? 'দ্রুত অ্যাপয়েন্টমেন্ট বুকিং' : 'Book Appointment'}
                  </h4>
                  <p className="text-xs text-[#6a6a62] dark:text-[#9CA3AF] mt-0.5">
                    {bookingSlot.doctorName} · {bookingSlot.specialty} ·{' '}
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {bookingSlot.label}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBookingSlot(null)}
                  aria-label="Close booking modal"
                  className="p-1 rounded-lg text-[#6a6a62] hover:text-[#171714] dark:text-[#9CA3AF] dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isOffline && (
                <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/12 border border-amber-500/25 text-amber-800 dark:text-amber-300 text-[11px]">
                  {isBn
                    ? 'অফলাইন অবস্থায় রোগী খোঁজা যাবে, কিন্তু নতুন বুকিং সংরক্ষণ করতে ইন্টারনেট লাগবে।'
                    : 'You can search cached patients offline, but saving a booking requires reconnection.'}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-[11px] font-medium text-[#4A4D57] dark:text-[#B8BCC6]">
                  {isBn ? 'রোগী খুঁজুন এবং নির্বাচন করুন' : 'Find & Select Patient'}
                </label>
                <input
                  type="text"
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder={isBn ? 'নাম, MRN বা ফোন...' : 'Search patient name, MRN, or phone...'}
                  className="w-full px-3 py-2 rounded-lg text-xs bg-[#f2f2f0] dark:bg-[#1D212D] border border-black/[0.08] dark:border-white/[0.09] focus:outline-hidden focus:ring-1 focus:ring-[#2997FF]"
                />
                <select
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg text-xs bg-[#f2f2f0] dark:bg-[#1D212D] border border-black/[0.08] dark:border-white/[0.09] focus:outline-hidden focus:ring-1 focus:ring-[#2997FF]"
                >
                  {patientOptions.length === 0 ? (
                    <option value="">{isBn ? 'কোনো রোগী পাওয়া যায়নি' : 'No matching patients'}</option>
                  ) : (
                    patientOptions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.firstName} {p.lastName} ({p.patientCode})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#4A4D57] dark:text-[#B8BCC6]">
                    {isBn ? 'ভিজিটের ধরন' : 'Visit Type'}
                  </label>
                  <select
                    value={visitType}
                    onChange={(e) => setVisitType(e.target.value as 'CONSULTATION' | 'FOLLOW_UP')}
                    className="w-full px-2.5 py-2 rounded-lg text-xs bg-[#f2f2f0] dark:bg-[#1D212D] border border-black/[0.08] dark:border-white/[0.09]"
                  >
                    <option value="CONSULTATION">{isBn ? 'নতুন কনসাল্টেশন' : 'Consultation'}</option>
                    <option value="FOLLOW_UP">{isBn ? 'ফলো-আপ' : 'Follow-Up'}</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#4A4D57] dark:text-[#B8BCC6]">
                    {isBn ? 'কারণ (ঐচ্ছিক)' : 'Reason (optional)'}
                  </label>
                  <input
                    type="text"
                    value={bookingReason}
                    onChange={(e) => setBookingReason(e.target.value)}
                    placeholder={isBn ? 'যেমন: চেস্ট পেইন' : 'e.g. Chest pain'}
                    className="w-full px-2.5 py-2 rounded-lg text-xs bg-[#f2f2f0] dark:bg-[#1D212D] border border-black/[0.08] dark:border-white/[0.09]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setBookingSlot(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#4A4D57] dark:text-[#A7A9B1] hover:bg-black/[0.05] dark:hover:bg-white/[0.06]"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={!selectedPatientId || bookingSubmitting || isOffline}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#16181D] dark:bg-[#2997FF] text-white disabled:opacity-40 hover:opacity-90"
                >
                  {bookingSubmitting
                    ? isBn ? 'বুক হচ্ছে…' : 'Booking…'
                    : isBn ? 'নিশ্চিত করুন' : 'Confirm Booking'}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
