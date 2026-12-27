import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  CalendarPlus,
  Check,
  Compass,
  Copy,
  History,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Minus,
  Plus,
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
import { useLanguage } from '../../i18n/LanguageContext';
import { processAiQuery } from './aiEngine';
import { AiMarkdown } from './AiMarkdown';
import { getCurrentRouteContext } from './aiNavigationAgent';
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

const AI_TONE_TO_NEON: Record<AiBadgeTone, string> = {
  emerald: 'neon-tone-emerald',
  amber: 'neon-tone-amber',
  sky: 'neon-tone-cyan',
  rose: 'neon-tone-rose',
  neutral: 'neon-tone-violet',
};

const CYCLIC_NEON = [
  'neon-tone-emerald',
  'neon-tone-cyan',
  'neon-tone-rose',
  'neon-tone-amber',
  'neon-tone-violet',
] as const;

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

  // Auto-resize textarea cleanly (44px min, 120px max, zero scrollbar arrows unless >120px)
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 44), 120);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > 120 ? 'auto' : 'hidden';
  }, [inputText, activePanel]);

  useEffect(() => {
    if (activePanel === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeConversation.messages, isProcessing, activePanel]);

  useEffect(() => {
    if (isOpen && activePanel === 'chat' && !bookingSlot) {
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen, activePanel, bookingSlot]);

  useEffect(() => {
    if (isSttSupported()) {
      voiceServiceRef.current = new VoiceRecognitionService(
        (transcript, isFinal) => {
          setInputText(transcript);
          if (isFinal) setIsListening(false);
        },
        (err) => {
          setVoiceError(err);
          setIsListening(false);
          setTimeout(() => setVoiceError(null), 4000);
        },
        (listening) => setIsListening(listening),
      );
    }

    return () => {
      stopSpeaking();
      voiceServiceRef.current?.stop();
    };
  }, []);

  // Load patient list when quick-book opens
  useEffect(() => {
    if (!bookingSlot) return;
    let active = true;
    const url = patientSearch.trim()
      ? `/patients?search=${encodeURIComponent(patientSearch.trim())}&limit=20`
      : '/patients?limit=25';
    apiFetch<{ items: PatientLookupRow[] }>(url)
      .then((res) => {
        if (!active) return;
        const rows = res?.items ?? [];
        setPatientOptions(rows);
        if (rows.length > 0 && !rows.some((r) => r.id === selectedPatientId)) {
          setSelectedPatientId(rows[0].id);
        }
      })
      .catch(() => {
        if (active) setPatientOptions([]);
      });
    return () => {
      active = false;
    };
  }, [bookingSlot, patientSearch]);

  if (!isOpen) return null;

  const handleSpeak = (id: string, text: string, responseLang?: 'en' | 'bn') => {
    if (speakingMessageId === id) {
      stopSpeaking();
      setSpeakingMessageId(null);
    } else {
      setSpeakingMessageId(id);
      speakText(
        text.replace(/\*\*/g, ''),
        responseLang ?? effectiveUiLang,
        () => setSpeakingMessageId(null),
        () => setSpeakingMessageId(null),
      );
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend ?? inputText).trim();
    if (!query || isProcessing) return;

    setActivePanel('chat');
    setInputText('');
    stopSpeaking();
    setSpeakingMessageId(null);

    const userMessage: AiMessage = {
      id: generateId('usr'),
      role: 'user',
      content: query,
      timestamp: Date.now(),
      contextRoute: location.pathname,
    };

    const baseConv = activeConversation.id ? activeConversation : createNewConversation('Hospital Command');
    const newMessages = [...baseConv.messages, userMessage];
    const updatedConversation: AiConversation = {
      ...baseConv,
      title: baseConv.messages.length === 0 ? (query.length > 34 ? `${query.slice(0, 34)}...` : query) : baseConv.title,
      messages: newMessages,
      updatedAt: Date.now(),
    };

    onUpdateConversation(updatedConversation);
    saveConversation(updatedConversation, settings.persistConversations);
    setIsProcessing(true);

    try {
      const result = await processAiQuery({
        query,
        conversationHistory: newMessages,
        currentRoute: location.pathname,
        userRoles,
        settings,
      });

      const assistantMessage: AiMessage = {
        id: generateId('ai'),
        role: 'assistant',
        content: result.content,
        timestamp: Date.now(),
        engineUsed: result.engineUsed,
        suggestedActions: result.suggestedActions,
        blocks: result.blocks,
        tablesRead: result.tablesRead,
        responseLang: result.responseLang,
        error: result.error,
      };

      const finalConversation: AiConversation = {
        ...updatedConversation,
        messages: [...newMessages, assistantMessage],
        updatedAt: Date.now(),
      };

      onUpdateConversation(finalConversation);
      saveConversation(finalConversation, settings.persistConversations);

      if (settings.autoSpeak && settings.enableTts) {
        handleSpeak(assistantMessage.id, assistantMessage.content, result.responseLang);
      }
    } catch (err: any) {
      const errorMessage: AiMessage = {
        id: generateId('err'),
        role: 'assistant',
        content: isBn
          ? `তথ্য প্রক্রিয়া করতে সমস্যা হয়েছে: ${err?.message || 'অজানা ত্রুটি'}। অনুগ্রহ করে আবার চেষ্টা করুন।`
          : `Unable to complete live query: ${err?.message || 'Unknown error'}. Please try again.`,
        timestamp: Date.now(),
        engineUsed: 'live-db',
        error: true,
      };
      onUpdateConversation({
        ...updatedConversation,
        messages: [...newMessages, errorMessage],
        updatedAt: Date.now(),
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text.replace(/\*\*/g, ''));
    setCopiedMessageId(id);
    setTimeout(() => setCopiedMessageId(null), 1800);
  };

  const handleToggleVoice = () => {
    if (!voiceServiceRef.current) return;
    if (isListening) {
      voiceServiceRef.current.stop();
    } else {
      setVoiceError(null);
      voiceServiceRef.current.start(effectiveUiLang);
    }
  };

  const handleActionClick = (action: AiAction) => {
    if (action.actionType === 'navigate') {
      navigate(action.target);
    } else if (action.actionType === 'prompt') {
      handleSendMessage(action.target);
    } else if (action.actionType === 'copy') {
      navigator.clipboard.writeText(action.target);
    }
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingSlot || !selectedPatientId || bookingSubmitting) return;
    setBookingSubmitting(true);
    try {
      const created = await apiFetch<{ queueNumber?: number; patient?: { firstName: string; lastName: string; patientCode: string } }>(
        '/appointments',
        {
          method: 'POST',
          body: JSON.stringify({
            patientId: selectedPatientId,
            doctorId: bookingSlot.doctorId,
            scheduledAt: bookingSlot.isoDateTime,
            durationMin: 30,
            visitType,
            reason: bookingReason.trim() || 'OPD Consultation',
          }),
        },
      );

      const pat = patientOptions.find((p) => p.id === selectedPatientId);
      const patLabel = created.patient
        ? `${created.patient.firstName} ${created.patient.lastName} (${created.patient.patientCode})`
        : pat
          ? `${pat.firstName} ${pat.lastName} (${pat.patientCode})`
          : 'Patient';

      const confirmMsg: AiMessage = {
        id: generateId('ai'),
        role: 'assistant',
        content: isBn
          ? `**অ্যাপয়েন্টমেন্ট নিশ্চিত হয়েছে!** ${patLabel}-এর জন্য **${bookingSlot.doctorName}**-এর সাথে **${bookingSlot.label}** স্লট বুক করা হয়েছে (টোকেন #${created.queueNumber ?? '—'})।`
          : `**Appointment Confirmed!** Booked **${bookingSlot.doctorName}** at **${bookingSlot.label}** for ${patLabel} (Queue #${created.queueNumber ?? '—'}).`,
        timestamp: Date.now(),
        engineUsed: 'live-db',
        tablesRead: ['appointments'],
        suggestedActions: [
          { label: isBn ? 'অ্যাপয়েন্টমেন্ট দেখুন' : 'View Appointments', actionType: 'navigate', target: '/appointments' },
        ],
      };

      const updated: AiConversation = {
        ...activeConversation,
        messages: [...activeConversation.messages, confirmMsg],
        updatedAt: Date.now(),
      };
      onUpdateConversation(updated);
      saveConversation(updated, settings.persistConversations);
      toast.success(isBn ? 'অ্যাপয়েন্টমেন্ট বুক করা হয়েছে' : 'Appointment booked');
      setBookingSlot(null);
      setBookingReason('');
      setPatientSearch('');
    } catch (err: any) {
      toast.error(err?.message || (isBn ? 'অ্যাপয়েন্টমেন্ট বুক করা যায়নি' : 'Failed to book appointment'));
    } finally {
      setBookingSubmitting(false);
    }
  };

  const quickPrompts = routeContext.quickPrompts;

  return (
    <div
      data-no-translate="true"
      className="flex flex-col h-full min-w-0 bg-[#fbfbfa] dark:bg-[#101218] text-[#171714] dark:text-[#F5F5F7] overflow-hidden select-text relative hms-chat-layout"
    >
      {/* Top Header (Clean 2-line lockup, zero truncation overflow) */}
      <div className="px-3.5 py-2.5 border-b border-black/[0.075] dark:border-white/[0.08] flex items-center justify-between gap-2 bg-[#f2f2f0]/95 dark:bg-[#141720]/95 backdrop-blur-md shrink-0 select-none">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative shrink-0">
            <div className="w-8 h-8 rounded-xl bg-[#161616] dark:bg-[#2997FF] text-white flex items-center justify-center shadow-xs">
              <Bot className="w-4 h-4" />
            </div>
            <span
              className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-[#f2f2f0] dark:ring-[#141720]"
              title="Connected to live HMS database"
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-[13.5px] leading-tight text-[#171714] dark:text-[#F5F5F7] whitespace-nowrap">
                Evercare AI
              </span>
            </div>
            <div className="flex items-center gap-1 text-[11px] leading-tight text-[#6a6a62] dark:text-[#9CA3AF] truncate mt-0.5">
              <Compass className="w-3 h-3 shrink-0 text-[#2997FF]" />
              <span className="truncate">Live DB · {routeContext.moduleName}</span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              onNewConversation();
              setActivePanel('chat');
            }}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6a6a62] dark:text-[#9CA3AF] hover:text-[#171714] dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
            title={isBn ? 'নতুন চ্যাট' : 'New chat'}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setActivePanel((p) => (p === 'history' ? 'chat' : 'history'))}
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
              activePanel === 'history'
                ? 'bg-[#161616] text-white dark:bg-[#2997FF] dark:text-white'
                : 'text-[#6a6a62] dark:text-[#9CA3AF] hover:text-[#171714] dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
            }`}
            title={isBn ? 'চ্যাট ইতিহাস' : 'History'}
          >
            <History className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setActivePanel((p) => (p === 'settings' ? 'chat' : 'settings'))}
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
              activePanel === 'settings'
                ? 'bg-[#161616] text-white dark:bg-[#2997FF] dark:text-white'
                : 'text-[#6a6a62] dark:text-[#9CA3AF] hover:text-[#171714] dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
            }`}
            title={isBn ? 'সেটিংস' : 'Settings'}
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleExpand}
            className="hidden md:flex w-7 h-7 rounded-lg items-center justify-center text-[#6a6a62] dark:text-[#9CA3AF] hover:text-[#171714] dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
            title={isExpanded ? 'Compact width' : 'Expand width'}
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onMinimize}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6a6a62] dark:text-[#9CA3AF] hover:text-[#171714] dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
            title={isBn ? 'মিনিমাইজ' : 'Minimize'}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6a6a62] dark:text-[#9CA3AF] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
            title={isBn ? 'বন্ধ করুন' : 'Close'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* HISTORY VIEW */}
      {activePanel === 'history' && (
        <div className="flex-1 overflow-y-auto ai-scroll p-3.5 space-y-2.5">
          <div className="flex items-center justify-between pb-1">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6a6a62] dark:text-[#9CA3AF]">
              {isBn ? 'সংরক্ষিত কথোপকথন' : 'Conversation History'}
            </h4>
            <div className="flex items-center gap-2">
              {conversations.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:underline"
                >
                  {isBn ? 'সব মুছুন' : 'Clear all'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setActivePanel('chat')}
                className="text-[11px] font-medium text-[#2997FF] hover:underline"
              >
                {isBn ? 'ফিরে যান' : 'Back'}
              </button>
            </div>
          </div>

          {conversations.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#6a6a62] dark:text-[#9CA3AF]">
              {isBn ? 'এখনও কোনো চ্যাট সংরক্ষিত নেই।' : 'No saved conversations yet.'}
            </div>
          ) : (
            <div className="space-y-1.5">
              {conversations.map((conv) => {
                const isActive = conv.id === activeConversation.id;
                return (
                  <div
                    key={conv.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border neon-panel neon-sheen ${
                      isActive
                        ? 'neon-tone-cyan bg-[#161616]/5 dark:bg-[#2997FF]/12'
                        : 'neon-tone-violet bg-white/90 dark:bg-[#161922]/90'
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
                      <div className="text-[12.5px] font-medium truncate text-[#171714] dark:text-[#F5F5F7]">
                        {conv.title}
                      </div>
                      <div className="text-[10.5px] text-[#6a6a62] dark:text-[#9CA3AF] mt-0.5 tabular-nums">
                        {conv.messages.length} {isBn ? 'বার্তা' : 'msgs'} ·{' '}
                        {new Date(conv.updatedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteConversation(conv.id)}
                      className="p-1.5 rounded-lg text-[#6a6a62] dark:text-[#9CA3AF] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10"
                      title={isBn ? 'মুছুন' : 'Delete'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SETTINGS VIEW */}
      {activePanel === 'settings' && (
        <div className="flex-1 overflow-y-auto ai-scroll p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6a6a62] dark:text-[#9CA3AF]">
              {isBn ? 'AI অ্যাসিস্ট্যান্ট সেটিংস' : 'Assistant Preferences'}
            </h4>
            <button
              type="button"
              onClick={() => setActivePanel('chat')}
              className="text-[11px] font-medium text-[#2997FF] hover:underline"
            >
              {isBn ? 'সম্পন্ন' : 'Done'}
            </button>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#33332e] dark:text-[#D8DCE5]">
              {isBn ? 'উত্তরের ভাষা' : 'Response Language'}
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#f2f2f0] dark:bg-[#171B26] border border-black/[0.06] dark:border-white/[0.06]">
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'en', label: 'English' },
                  { id: 'bn', label: 'বাংলা' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, language: opt.id })}
                  className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    settings.language === opt.id
                      ? 'bg-[#161616] text-white dark:bg-[#2997FF] dark:text-white shadow-2xs'
                      : 'text-[#6a6a62] dark:text-[#9CA3AF] hover:text-[#171714] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {[
              {
                key: 'persistConversations' as const,
                label: isBn ? 'চ্যাট ইতিহাস সংরক্ষণ করুন' : 'Save conversation history',
                desc: isBn ? 'ব্রাউজারে পূর্ববর্তী প্রশ্ন ও উত্তর সংরক্ষণ করে' : 'Keeps recent sessions locally in your browser',
              },
              {
                key: 'enableStt' as const,
                label: isBn ? 'ভয়েস ইনপুট (মাইক্রোফোন)' : 'Voice input (microphone)',
                desc: isBn ? 'ইংরেজি বা বাংলায় কথা বলে প্রশ্ন করুন' : 'Dictate queries in English or Bangla',
              },
              {
                key: 'enableTts' as const,
                label: isBn ? 'উত্তর পড়ে শোনানো (TTS)' : 'Read responses aloud',
                desc: isBn ? 'প্রতিটি উত্তরে স্পিকার বাটন দেখায়' : 'Show speaker playback control on assistant cards',
              },
              {
                key: 'autoSpeak' as const,
                label: isBn ? 'স্বয়ংক্রিয় ভয়েস উত্তর' : 'Auto-speak answers',
                desc: isBn ? 'নতুন উত্তর এলে সাথে সাথে পড়ে শোনায়' : 'Automatically read new replies aloud',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-start justify-between gap-3 p-3 rounded-xl bg-white/90 dark:bg-[#161922]/90 border neon-panel-static neon-tone-cyan cursor-pointer"
              >
                <div>
                  <div className="text-xs font-medium text-[#171714] dark:text-[#F5F5F7]">{item.label}</div>
                  <div className="text-[11px] text-[#6a6a62] dark:text-[#9CA3AF] mt-0.5">{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(settings[item.key])}
                  onChange={(e) => onUpdateSettings({ ...settings, [item.key]: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded accent-[#161616] dark:accent-[#2997FF]"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {/* CHAT STREAM */}
      {activePanel === 'chat' && (
        <div className="flex-1 overflow-y-auto ai-scroll px-3.5 py-3.5 space-y-3.5">
          {activeConversation.messages.length === 0 && (
            <div className="py-3 space-y-4">
              <div className="rounded-2xl bg-white/90 dark:bg-[#161922]/90 border p-4 text-center space-y-2 neon-panel-static neon-tone-cyan neon-sheen">
                <div className="w-10 h-10 rounded-xl mx-auto flex items-center justify-center neon-kpi-icon">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h4 className="font-semibold text-sm text-[#171714] dark:text-[#F5F5F7]">
                  {isBn ? 'এভারকেয়ার লাইভ ক্লিনিক্যাল AI' : 'Evercare Live Clinical AI'}
                </h4>
                <p className="text-xs text-[#6a6a62] dark:text-[#A7A9B1] leading-relaxed">
                  {isBn
                    ? 'ইংরেজি, বাংলা বা বাংলিশে প্রশ্ন করুন — খালি বেড, ডাক্তারের খালি স্লট, ইমার্জেন্সি কিউ, ফার্মেসি স্টক ও বকেয়া বিল লাইভ ডাটাবেস থেকে তাৎক্ষণিক উত্তর পাবেন।'
                    : 'Ask in English, বাংলা, or Banglish. Answers compute directly from live HMS beds, doctor schedules, ER triage, pharmacy stock, and billing records.'}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10.5px] font-semibold text-[#6a6a62] dark:text-[#9CA3AF] uppercase tracking-wider px-1">
                  {isBn ? `${routeContext.moduleName}-এর জন্য প্রস্তাবিত` : `Live Queries · ${routeContext.moduleName}`}
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {quickPrompts.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSendMessage(prompt)}
                      className={`text-left px-3 py-2.5 rounded-xl border bg-white/90 dark:bg-[#161922]/90 text-xs font-medium text-[#171714] dark:text-[#E5E7EB] flex items-center justify-between group neon-panel neon-sheen ${CYCLIC_NEON[idx % CYCLIC_NEON.length]}`}
                    >
                      <span className="truncate pr-2">{prompt}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#6a6a62] dark:text-[#9CA3AF] group-hover:text-[#2997FF] transition-colors shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeConversation.messages.map((message) => {
            const isUser = message.role === 'user';
            const isSpeaking = speakingMessageId === message.id;

            if (isUser) {
              return (
                <div key={message.id} className="flex flex-col items-end space-y-1">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-[13px] leading-relaxed bg-[#161616] text-white dark:bg-[#2997FF] dark:text-white shadow-xs whitespace-pre-wrap break-words">
                    {message.content}
                  </div>
                  <div className="px-1 text-[10px] text-[#6a6a62] dark:text-[#8E93A0] tabular-nums">
                    {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              );
            }

            return (
              <div key={message.id} className="flex flex-col items-start space-y-1.5">
                <div className="w-full max-w-[96%] rounded-2xl rounded-tl-sm bg-white/95 dark:bg-[#161922]/92 border px-3.5 py-3 space-y-2.5 neon-panel-static neon-tone-cyan neon-sheen">
                  <AiMarkdown content={message.content} />

                  {/* Structured Live Data Blocks */}
                  {message.blocks &&
                    message.blocks.map((block, bIdx) => {
                      if (block.type === 'metrics') {
                        const cols = block.items.length >= 4 ? 'grid-cols-2 sm:grid-cols-4' : block.items.length === 2 ? 'grid-cols-2' : 'grid-cols-3';
                        return (
                          <div key={bIdx} className={`grid ${cols} gap-1.5 pt-0.5 hms-ai-response-grid`}>
                            {block.items.map((m, mIdx) => {
                              const metricToneClass =
                                m.tone && m.tone !== 'neutral'
                                  ? AI_TONE_TO_NEON[m.tone]
                                  : CYCLIC_NEON[mIdx % CYCLIC_NEON.length];
                              return (
                                <div
                                  key={mIdx}
                                  data-neon-fixed="true"
                                  className={`neon-kpi neon-sheen ${metricToneClass} rounded-xl bg-[#f2f2f0]/90 dark:bg-[#1C202B]/90 border px-2.5 py-2 min-w-0`}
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
                              );
                            })}
                          </div>
                        );
                      }

                      if (block.type === 'list') {
                        return (
                          <div key={bIdx} className="space-y-1.5 pt-0.5">
                            {block.title && (
                              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6a6a62] dark:text-[#9CA3AF]">
                                {block.title}
                              </div>
                            )}
                            <div className="grid grid-cols-1 gap-2 hms-ai-response-grid">
                              {block.items.map((item, iIdx) => {
                                const cardNeonClass = item.badge
                                  ? AI_TONE_TO_NEON[item.badge.tone]
                                  : CYCLIC_NEON[iIdx % CYCLIC_NEON.length];
                                return (
                                  <div
                                    key={iIdx}
                                    className={`rounded-xl bg-[#f6f6f4]/90 dark:bg-[#1B1F2A]/90 border px-3 py-2.5 space-y-1 neon-panel neon-sheen ${cardNeonClass}`}
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <span className="text-[12.5px] font-semibold text-[#171714] dark:text-[#F5F5F7] leading-snug">
                                        {item.title}
                                      </span>
                                      {item.badge && (
                                        <span
                                          className={`shrink-0 px-2 py-0.5 rounded-md border text-[10.5px] font-semibold tabular-nums whitespace-nowrap ${
                                            BADGE_CLASSES[item.badge.tone]
                                          }`}
                                        >
                                          {item.badge.label}
                                        </span>
                                      )}
                                    </div>
                                    {item.subtitle && (
                                      <div className="text-[11.5px] text-[#4A4D57] dark:text-[#C4C8D4] leading-snug">
                                        {item.subtitle}
                                      </div>
                                    )}
                                    {item.meta && (
                                      <div className="text-[11px] text-[#6a6a62] dark:text-[#9CA3AF] tabular-nums">
                                        {item.meta}
                                      </div>
                                    )}
                                    {item.slots && item.slots.length > 0 && (
                                      <div className="flex flex-wrap gap-1.5 pt-1">
                                        {item.slots.map((slot, sIdx) => (
                                          <button
                                            key={sIdx}
                                            type="button"
                                            onClick={() => setBookingSlot(slot)}
                                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold tabular-nums bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 border border-emerald-500/25 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-500 dark:hover:text-white transition-colors"
                                            title={`Book ${slot.doctorName} at ${slot.label}`}
                                          >
                                            <CalendarPlus className="w-3 h-3" />
                                            <span>{slot.label}</span>
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      }

                      return null;
                    })}

                  {/* Subtle Secondary Action Link(s) */}
                  {message.suggestedActions && message.suggestedActions.length > 0 && (
                    <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.07] flex flex-wrap gap-1.5">
                      {message.suggestedActions.map((action, aIdx) => (
                        <button
                          key={aIdx}
                          type="button"
                          onClick={() => handleActionClick(action)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f2f2f0] dark:bg-[#222736] text-[#171714] dark:text-[#E5E7EB] border border-black/[0.08] dark:border-white/[0.09] hover:bg-[#e7e7e2] dark:hover:bg-[#2B3245] font-medium text-[11.5px] transition-colors active:scale-95"
                        >
                          <Compass className="w-3 h-3 text-[#2997FF]" />
                          <span>{action.label}</span>
                          <ArrowRight className="w-3 h-3 opacity-60" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Message Footer Metadata: Timestamp + Read: [tables] + Copy + TTS */}
                <div className="flex flex-wrap items-center gap-1.5 px-1 text-[10px] text-[#6a6a62] dark:text-[#8E93A0]">
                  <span className="tabular-nums">
                    {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>

                  {message.tablesRead && message.tablesRead.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-white/[0.07] font-mono text-[9.5px] text-[#4A4D57] dark:text-[#A7A9B1]">
                      Read: {message.tablesRead.join(', ')}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleCopy(message.id, message.content)}
                    className="p-1 rounded hover:text-[#171714] dark:hover:text-white transition-colors"
                    title={isBn ? 'কপি করুন' : 'Copy response'}
                  >
                    {copiedMessageId === message.id ? (
                      <Check className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>

                  {settings.enableTts && isTtsSupported() && (
                    <button
                      type="button"
                      onClick={() => handleSpeak(message.id, message.content, message.responseLang)}
                      className={`p-1 rounded transition-colors ${
                        isSpeaking ? 'text-[#2997FF]' : 'hover:text-[#171714] dark:hover:text-white'
                      }`}
                      title={isSpeaking ? 'Stop speaking' : 'Read aloud'}
                    >
                      {isSpeaking ? (
                        <VolumeX className="w-3 h-3 animate-pulse" />
                      ) : (
                        <Volume2 className="w-3 h-3" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {isProcessing && (
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/90 dark:bg-[#161922]/90 border neon-panel-static neon-tone-cyan text-xs text-[#6a6a62] dark:text-[#A7A9B1]">
              <Bot className="w-3.5 h-3.5 text-[#2997FF]" />
              <span>{isBn ? 'লাইভ ডাটাবেস দেখা হচ্ছে…' : 'Querying live HMS…'}</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      )}

      {/* Voice Error Notice */}
      {voiceError && (
        <div className="mx-3 mb-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/12 border border-rose-500/20 text-rose-600 dark:text-rose-300 text-[11px] flex items-center justify-between gap-2">
          <span className="truncate">{voiceError}</span>
          <button type="button" onClick={() => setVoiceError(null)}>
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Quick Prompts Bar + Composer */}
      {activePanel === 'chat' && (
        <div className="px-3 pt-2 pb-2.5 border-t border-black/[0.075] dark:border-white/[0.08] bg-[#f2f2f0]/95 dark:bg-[#141720]/95 shrink-0 space-y-2">
          {/* Quick-prompt pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto ai-scroll pb-0.5">
            {quickPrompts.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendMessage(p)}
                disabled={isProcessing}
                className="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white dark:bg-[#1B1F2A] text-[#33332e] dark:text-[#D8DCE5] border border-black/[0.08] dark:border-white/[0.08] hover:border-[#2997FF]/45 hover:text-[#2997FF] transition-colors whitespace-nowrap"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Input Box */}
          <div className="flex items-center gap-1.5 bg-white dark:bg-[#1A1E29] rounded-xl border border-black/[0.1] dark:border-white/[0.1] focus-within:ring-2 focus-within:ring-[#2997FF]/35 focus-within:border-[#2997FF]/50 px-2 py-1 transition-all shadow-2xs">
            <textarea
              ref={inputRef}
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isListening
                  ? isBn
                    ? 'শুনছি... কথা বলুন'
                    : 'Listening… speak now'
                  : isBn
                    ? 'বেড, ডাক্তার, ইমার্জেন্সি বা বিল জিজ্ঞেস করুন...'
                    : 'Ask about beds, doctors, ER, bills...'
              }
              className="flex-1 bg-transparent border-0 resize-none text-[13px] leading-[1.45] text-[#171714] dark:text-[#F5F5F7] placeholder:text-[#7E828E] dark:placeholder:text-[#7E8594] focus:outline-hidden px-1.5 py-2.5 min-h-[44px] max-h-[120px] overflow-hidden"
            />

            {settings.enableStt && isSttSupported() && (
              <button
                type="button"
                onClick={handleToggleVoice}
                disabled={isProcessing}
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                  isListening
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'text-[#6a6a62] dark:text-[#9CA3AF] hover:text-[#171714] dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
                }`}
                title={isListening ? 'Stop listening' : 'Voice input'}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSendMessage()}
              disabled={!inputText.trim() || isProcessing}
              className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#161616] dark:bg-[#2997FF] text-white hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed transition-all shrink-0 active:scale-95"
              title="Send (Enter)"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Aligned Safety Footer */}
          <div className="px-1 flex items-center justify-between gap-2 text-[10.5px] text-[#6a6a62] dark:text-[#8E93A0] select-none">
            <span className="truncate whitespace-nowrap">
              {isBn ? 'অপারেশনাল অ্যাসিস্ট্যান্ট · চিকিৎসা পরামর্শ নয়' : 'Operational assistant · Not medical advice'}
            </span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-white/[0.07] whitespace-nowrap shrink-0">
              Ctrl+/
            </span>
          </div>
        </div>
      )}

      {/* INLINE QUICK-BOOK APPOINTMENT MODAL */}
      {bookingSlot && (
        <div className="absolute inset-0 z-20 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3">
          <form
            onSubmit={handleConfirmBooking}
            className="w-full rounded-2xl bg-white/95 dark:bg-[#161922]/95 border p-4 space-y-3 shadow-2xl neon-panel-static neon-tone-emerald"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-[#171714] dark:text-[#F5F5F7]">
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
                className="p-1 rounded-lg text-[#6a6a62] hover:text-[#171714] dark:text-[#9CA3AF] dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#4A4D57] dark:text-[#B8BCC6]">
                {isBn ? 'রোগী খুঁজুন এবং নির্বাচন করুন' : 'Find & Select Patient'}
              </label>
              <input
                type="text"
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
                placeholder={isBn ? 'নাম, MRN বা ফোন...' : 'Search patient name, MRN, or phone...'}
                className="w-full px-3 py-2 rounded-lg text-xs bg-[#f2f2f0] dark:bg-[#1D212D] border border-black/[0.08] dark:border-white/[0.09] text-[#171714] dark:text-white focus:outline-hidden focus:ring-1 focus:ring-[#2997FF]"
              />
              <select
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg text-xs bg-[#f2f2f0] dark:bg-[#1D212D] border border-black/[0.08] dark:border-white/[0.09] text-[#171714] dark:text-white focus:outline-hidden focus:ring-1 focus:ring-[#2997FF]"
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
                  className="w-full px-2.5 py-2 rounded-lg text-xs bg-[#f2f2f0] dark:bg-[#1D212D] border border-black/[0.08] dark:border-white/[0.09] text-[#171714] dark:text-white"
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
                  className="w-full px-2.5 py-2 rounded-lg text-xs bg-[#f2f2f0] dark:bg-[#1D212D] border border-black/[0.08] dark:border-white/[0.09] text-[#171714] dark:text-white"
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
                disabled={!selectedPatientId || bookingSubmitting}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#161616] dark:bg-[#2997FF] text-white disabled:opacity-40 hover:opacity-90"
              >
                {bookingSubmitting
                  ? isBn
                    ? 'বুক হচ্ছে…'
                    : 'Booking…'
                  : isBn
                    ? 'অ্যাপয়েন্টমেন্ট নিশ্চিত করুন'
                    : 'Confirm Booking'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
