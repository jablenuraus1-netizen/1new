import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Check,
  Compass,
  Copy,
  CornerDownLeft,
  History,
  Mic,
  MicOff,
  Minimize2,
  RefreshCw,
  Send,
  Settings,
  Sparkles,
  StopCircle,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { processAiQuery } from './aiEngine';
import { AiMarkdown } from './AiMarkdown';
import { getCurrentRouteContext } from './aiNavigationAgent';
import { generateId, saveConversation } from './aiStorage';
import {
  AgentContextInfo,
  AiAction,
  AiConversation,
  AiMessage,
  AiSettings,
} from './aiTypes';
import { isSttSupported, isTtsSupported, speakText, stopSpeaking, VoiceRecognitionService } from './aiVoice';

interface AiChatWindowProps {
  isOpen: boolean;
  onClose: () => void;
  onMinimize: () => void;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
  settings: AiSettings;
  activeConversation: AiConversation;
  onUpdateConversation: (updated: AiConversation) => void;
  userRoles: string[];
}

export const AiChatWindow: React.FC<AiChatWindowProps> = ({
  isOpen,
  onClose,
  onMinimize,
  onOpenSettings,
  onOpenHistory,
  settings,
  activeConversation,
  onUpdateConversation,
  userRoles,
}) => {
  const navigate = useNavigate();
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const voiceServiceRef = useRef<VoiceRecognitionService | null>(null);

  const routeContext: AgentContextInfo = getCurrentRouteContext(window.location.pathname, userRoles);

  // Auto-scroll chat to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [activeConversation.messages, isProcessing]);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen]);

  // Initialize voice recognition
  useEffect(() => {
    if (isSttSupported()) {
      voiceServiceRef.current = new VoiceRecognitionService(
        (transcript, isFinal) => {
          setInputText((prev) => (isFinal ? transcript : transcript));
          if (isFinal) {
            setIsListening(false);
          }
        },
        (err) => {
          setVoiceError(err);
          setIsListening(false);
          setTimeout(() => setVoiceError(null), 4000);
        },
        (listening) => {
          setIsListening(listening);
        },
      );
    }

    return () => {
      stopSpeaking();
      voiceServiceRef.current?.stop();
    };
  }, []);

  if (!isOpen) return null;

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputText).trim();
    if (!query || isProcessing) return;

    setInputText('');
    stopSpeaking();
    setSpeakingMessageId(null);

    const userMessage: AiMessage = {
      id: generateId(),
      role: 'user',
      content: query,
      timestamp: Date.now(),
      contextRoute: window.location.pathname,
    };

    const newMessages = [...activeConversation.messages, userMessage];
    const updatedConversation: AiConversation = {
      ...activeConversation,
      title:
        activeConversation.messages.length === 0
          ? query.length > 30
            ? query.substring(0, 30) + '...'
            : query
          : activeConversation.title,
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
        currentRoute: window.location.pathname,
        userRoles,
        settings,
      });

      const assistantMessage: AiMessage = {
        id: generateId(),
        role: 'assistant',
        content: result.content,
        timestamp: Date.now(),
        engineUsed: result.engineUsed,
        suggestedActions: result.suggestedActions,
        error: result.error,
      };

      const finalMessages = [...newMessages, assistantMessage];
      const finalConversation: AiConversation = {
        ...updatedConversation,
        messages: finalMessages,
        updatedAt: Date.now(),
      };

      onUpdateConversation(finalConversation);
      saveConversation(finalConversation, settings.persistConversations);

      // Auto-speak if enabled
      if (settings.autoSpeak && settings.enableTts) {
        handleSpeak(assistantMessage.id, assistantMessage.content);
      }
    } catch (err: any) {
      const errorMessage: AiMessage = {
        id: generateId(),
        role: 'assistant',
        content: `An error occurred: ${err.message || 'Unknown processing error'}. Please try again.`,
        timestamp: Date.now(),
        engineUsed: 'knowledge',
      };
      const finalConversation: AiConversation = {
        ...updatedConversation,
        messages: [...newMessages, errorMessage],
        updatedAt: Date.now(),
      };
      onUpdateConversation(finalConversation);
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
    navigator.clipboard.writeText(text);
    setCopiedMessageId(id);
    setTimeout(() => setCopiedMessageId(null), 2000);
  };

  const handleSpeak = (id: string, text: string) => {
    if (speakingMessageId === id) {
      stopSpeaking();
      setSpeakingMessageId(null);
    } else {
      setSpeakingMessageId(id);
      speakText(
        text,
        settings.language,
        () => setSpeakingMessageId(null),
        () => setSpeakingMessageId(null),
      );
    }
  };

  const handleToggleVoice = () => {
    if (!voiceServiceRef.current) return;
    if (isListening) {
      voiceServiceRef.current.stop();
    } else {
      setVoiceError(null);
      const lang = settings.language === 'bn' ? 'bn' : 'en';
      voiceServiceRef.current.start(lang);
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

  const engineLabel =
    settings.engine === 'webllm'
      ? 'Local WebGPU AI'
      : settings.engine === 'custom'
      ? 'Custom API'
      : 'HMS Knowledge Base';

  return (
    <div className="flex flex-col h-full bg-card text-card-foreground overflow-hidden select-text relative">
      {/* Top Header */}
      <div className="px-3.5 py-2.5 border-b border-border flex items-center justify-between bg-muted/40 backdrop-blur-xs shrink-0 select-none">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative">
            <div className="w-7 h-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shadow-xs">
              <Bot className="w-4 h-4" />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-card" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-xs sm:text-sm text-foreground truncate">
                Evercare AI Assistant
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-primary/10 text-primary font-medium truncate max-w-[120px]">
                {engineLabel}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground truncate">
              <Compass className="w-3 h-3 shrink-0" />
              <span className="truncate">{routeContext.moduleName}</span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onOpenHistory}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            title="Chat History"
          >
            <History className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenSettings}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            title="AI Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            onClick={onMinimize}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            title="Minimize"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Welcome Empty State */}
        {activeConversation.messages.length === 0 && (
          <div className="py-4 space-y-4">
            <div className="text-center space-y-1.5 px-4">
              <div className="w-10 h-10 rounded-full bg-primary/10 text-primary mx-auto flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <h4 className="font-semibold text-sm text-foreground">Welcome to Evercare Clinical AI</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Hospital operating system assistant. Ask about workflows, patient registration,
                bed allocations, HR letters, billing, or tell me where to navigate.
              </p>
            </div>

            {/* Contextual Route Prompt Chips */}
            {routeContext.quickPrompts && routeContext.quickPrompts.length > 0 && (
              <div className="space-y-1.5 pt-2">
                <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-1">
                  Suggested for {routeContext.moduleName}
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {routeContext.quickPrompts.map((prompt, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSendMessage(prompt)}
                      className="text-left p-2 rounded-lg border border-border bg-card hover:bg-muted/40 transition-colors text-xs text-foreground flex items-center justify-between group"
                    >
                      <span className="truncate pr-2">{prompt}</span>
                      <ArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Conversation Stream */}
        {activeConversation.messages.map((message) => {
          const isUser = message.role === 'user';
          const isSpeaking = speakingMessageId === message.id;

          return (
            <div
              key={message.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-1`}
            >
              <div
                className={`max-w-[88%] rounded-xl p-3 text-xs sm:text-sm leading-relaxed shadow-2xs ${
                  isUser
                    ? 'bg-primary text-primary-foreground rounded-tr-xs'
                    : 'bg-muted/40 border border-border text-foreground rounded-tl-xs'
                }`}
              >
                {isUser ? (
                  <div className="whitespace-pre-wrap">{message.content}</div>
                ) : (
                  <AiMarkdown content={message.content} />
                )}

                {/* Suggested Action Buttons */}
                {!isUser && message.suggestedActions && message.suggestedActions.length > 0 && (
                  <div className="mt-3 pt-2 border-t border-border/50 flex flex-wrap gap-1.5">
                    {message.suggestedActions.map((action, aIdx) => (
                      <button
                        key={aIdx}
                        onClick={() => handleActionClick(action)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary text-primary-foreground font-medium text-[11px] hover:bg-primary/90 transition-colors shadow-2xs active:scale-95"
                      >
                        <Compass className="w-3 h-3" />
                        <span>{action.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Message Footer Actions */}
              <div
                className={`flex items-center gap-1 px-1 text-[10px] text-muted-foreground ${
                  isUser ? 'justify-end' : 'justify-start'
                }`}
              >
                <span>{new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>

                {!isUser && (
                  <>
                    <span className="mx-0.5">·</span>
                    <button
                      onClick={() => handleCopy(message.id, message.content)}
                      className="p-1 hover:text-foreground transition-colors"
                      title="Copy response"
                    >
                      {copiedMessageId === message.id ? (
                        <Check className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>

                    {settings.enableTts && isTtsSupported() && (
                      <button
                        onClick={() => handleSpeak(message.id, message.content)}
                        className={`p-1 transition-colors ${
                          isSpeaking ? 'text-primary font-semibold' : 'hover:text-foreground'
                        }`}
                        title={isSpeaking ? 'Stop speaking' : 'Read aloud'}
                      >
                        {isSpeaking ? (
                          <VolumeX className="w-3 h-3 text-primary animate-pulse" />
                        ) : (
                          <Volume2 className="w-3 h-3" />
                        )}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}

        {/* Typing indicator */}
        {isProcessing && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-muted/40 border border-border w-24 text-muted-foreground animate-pulse">
            <Bot className="w-3.5 h-3.5 text-primary" />
            <div className="flex gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" />
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:0.2s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:0.4s]" />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Voice Error Notice */}
      {voiceError && (
        <div className="mx-3 mb-1 px-2.5 py-1 rounded bg-destructive/10 text-destructive text-[11px] truncate flex items-center justify-between">
          <span>{voiceError}</span>
          <button onClick={() => setVoiceError(null)}>
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Input Bar */}
      <div className="p-3 border-t border-border bg-muted/20 shrink-0">
        <div className="flex items-end gap-1.5 bg-background rounded-xl border border-border focus-within:ring-1 focus-within:ring-primary p-1.5 transition-all shadow-2xs">
          <textarea
            ref={inputRef}
            rows={1}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isListening ? 'Listening... Speak in English or বাংলা' : 'Ask Evercare AI (e.g. "Take me to appointments" or "নতুন রোগী")...'}
            className="flex-1 bg-transparent border-0 resize-none text-xs sm:text-sm text-foreground focus:outline-hidden px-2 py-1 max-h-24 min-h-[34px]"
          />

          {/* Voice Input Button */}
          {settings.enableStt && isSttSupported() && (
            <button
              onClick={handleToggleVoice}
              disabled={isProcessing}
              className={`p-2 rounded-lg transition-colors shrink-0 ${
                isListening
                  ? 'bg-destructive text-destructive-foreground animate-pulse'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              }`}
              title={isListening ? 'Stop listening' : 'Speak into microphone'}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}

          {/* Send Button */}
          <button
            onClick={() => handleSendMessage()}
            disabled={!inputText.trim() || isProcessing}
            className="p-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all shrink-0 active:scale-95 shadow-2xs"
            title="Send message (Enter)"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>

        {/* Safety Disclaimer Footer */}
        <div className="mt-1.5 px-1 flex items-center justify-between text-[10px] text-muted-foreground select-none">
          <span>Operational assistant · Does not provide medical advice</span>
          <span className="hidden sm:inline font-mono">Press Ctrl+/ to toggle</span>
        </div>
      </div>
    </div>
  );
};
