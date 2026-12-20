import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  History,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useAppContext } from '../contexts/AppContext';
import { FormattedText } from '../components/app/FormattedText';
import { useVoice } from '../hooks/useVoice';
import { LANGUAGE_OPTIONS } from '../locales';
import { api } from '../services/api';
import type { ChatMessage, ConversationSummary, LanguageCode } from '../types/app';

const ACTIVE_CID_KEY = 'sahayak_active_conversation_id';

function formatTime(iso: string): string {
  try {
    const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso);
    const normalized = hasTz ? iso : `${iso}Z`;
    return new Date(normalized).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function AssistantPage() {
  const { t, language, setLanguage, health, isSaved, toggleSave, refreshSaved } =
    useAppContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [showHistoryMobile, setShowHistoryMobile] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const initialQueryHandledRef = useRef(false);

  const {
    isRecognitionSupported,
    isSynthesisSupported,
    listening,
    speakingId,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  } = useVoice(language);

  const loadConversations = useCallback(async () => {
    try {
      const list = await api.listConversations();
      setConversations(list);
    } catch {
      // ignore if backend not reachable
    }
  }, []);

  const persistActiveCid = useCallback(
    (id: number | null) => {
      setActiveConversationId(id);
      if (id !== null) {
        sessionStorage.setItem(ACTIVE_CID_KEY, String(id));
        setSearchParams({ cid: String(id) }, { replace: true });
      } else {
        sessionStorage.removeItem(ACTIVE_CID_KEY);
        setSearchParams({}, { replace: true });
      }
    },
    [setSearchParams],
  );

  const openConversation = useCallback(
    async (id: number) => {
      setError(null);
      try {
        const detail = await api.getConversation(id);
        persistActiveCid(detail.id);
        setMessages(detail.messages);
        setShowHistoryMobile(false);
      } catch (err) {
        persistActiveCid(null);
        setError(err instanceof Error ? err.message : t.common.errorGeneric);
      }
    },
    [persistActiveCid, t.common.errorGeneric],
  );

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  const sendMessage = useCallback(
    async (textToSend: string, regenerate = false) => {
      const trimmed = textToSend.trim();
      if (!trimmed || streaming) return;

      setError(null);
      setStreaming(true);

      const tempUserId = Date.now();
      const tempAssistantId = tempUserId + 1;
      const nowIso = new Date().toISOString();

      if (!regenerate) {
        setInput('');
        setMessages((prev) => [
          ...prev,
          { id: tempUserId, role: 'user', content: trimmed, created_at: nowIso },
          { id: tempAssistantId, role: 'assistant', content: '', created_at: nowIso },
        ]);
        void api.recordHistory(trimmed, 'assistant').catch(() => {});
      } else {
        setMessages((prev) => {
          const withoutLastAssistant =
            prev[prev.length - 1]?.role === 'assistant' ? prev.slice(0, -1) : prev;
          return [
            ...withoutLastAssistant,
            { id: tempAssistantId, role: 'assistant', content: '', created_at: nowIso },
          ];
        });
      }

      const controller = new AbortController();
      abortRef.current = controller;
      let resolvedConvId = activeConversationId;

      if (resolvedConvId === null) {
        try {
          const title = trimmed.split('\n')[0]?.slice(0, 72) || 'New conversation';
          const created = await api.createConversation({ title, language });
          resolvedConvId = created.id;
          persistActiveCid(created.id);
        } catch (err) {
          const msg = err instanceof Error ? err.message : t.common.errorGeneric;
          setError(msg);
          setMessages((prev) =>
            prev.filter((m) => m.id !== tempUserId && m.id !== tempAssistantId),
          );
          if (!regenerate) setInput(trimmed);
          setStreaming(false);
          abortRef.current = null;
          return;
        }
      }

      await api.streamChat(
        {
          message: trimmed,
          language,
          conversation_id: resolvedConvId,
          regenerate,
        },
        {
          onMeta: (meta) => {
            resolvedConvId = meta.conversation_id;
            persistActiveCid(meta.conversation_id);
            if (meta.sources && meta.sources.length > 0) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAssistantId ? { ...m, sources: meta.sources } : m,
                ),
              );
            }
          },
          onChunk: (delta) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId ? { ...m, content: m.content + delta } : m,
              ),
            );
          },
          onDone: (done) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId
                  ? {
                      ...m,
                      id: done.assistant_message_id,
                      created_at: done.created_at,
                      sources: done.sources ?? m.sources,
                    }
                  : m,
              ),
            );
          },
          onError: (msg) => {
            setError(msg);
            setMessages((prev) =>
              prev.filter((m) => !(m.id === tempAssistantId && m.content === '')),
            );
          },
        },
        controller.signal,
      );

      setStreaming(false);
      abortRef.current = null;
      if (resolvedConvId !== null) {
        void loadConversations();
      }
    },
    [activeConversationId, language, loadConversations, persistActiveCid, streaming, t.common.errorGeneric],
  );

  // Restore active conversation on refresh (?cid or sessionStorage) or handle ?q from Dashboard
  useEffect(() => {
    if (initialQueryHandledRef.current) return;
    initialQueryHandledRef.current = true;

    const initialQ = searchParams.get('q');
    const initialCid = searchParams.get('cid') ?? sessionStorage.getItem(ACTIVE_CID_KEY);

    if (initialQ) {
      persistActiveCid(null);
      void sendMessage(initialQ);
    } else if (initialCid) {
      const cidNum = Number(initialCid);
      if (!Number.isNaN(cidNum) && cidNum >= 1) {
        void openConversation(cidNum);
      } else {
        persistActiveCid(null);
      }
    }
  }, [openConversation, persistActiveCid, searchParams, sendMessage]);

  const handleClearChat = async () => {
    if (streaming) {
      abortRef.current?.abort();
      setStreaming(false);
    }
    stopSpeaking();
    if (activeConversationId !== null) {
      try {
        await api.deleteConversation(activeConversationId);
        await loadConversations();
        void refreshSaved();
      } catch {
        // ignore
      }
    }
    persistActiveCid(null);
    setMessages([]);
    setError(null);
  };

  const handleRegenerate = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    void sendMessage(lastUser.content, true);
  };

  const handleCopy = async (id: number, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const geminiMissing = health && !health.gemini.configured;

  return (
    <div className="flex h-[calc(100dvh-7.5rem)] flex-col gap-4 lg:flex-row">
      {/* Conversations side list */}
      <aside
        className={`${
          showHistoryMobile ? 'block' : 'hidden'
        } w-full shrink-0 rounded-2xl border border-[#262624] bg-[#161615] p-3.5 lg:block lg:w-64`}
      >
        <div className="flex items-center justify-between gap-2 pb-3">
          <span className="font-mono text-xs font-medium uppercase tracking-wider text-[#A8A08A]">
            {t.assistant.history}
          </span>
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              persistActiveCid(null);
              setMessages([]);
              setError(null);
              setShowHistoryMobile(false);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#D9603A]/45 bg-[#D9603A]/16 px-3 py-1.5 font-mono text-xs font-medium text-[#FFD0B8] hover:bg-[#D9603A] hover:text-[#0E0B0A]"
          >
            <Plus className="h-3.5 w-3.5" />
            {t.assistant.newChat}
          </button>
        </div>

        <div className="max-h-56 space-y-1 overflow-y-auto lg:max-h-[calc(100dvh-13rem)]">
          {conversations.length === 0 ? (
            <p className="px-2 py-4 font-mono text-xs text-[#A8A08A]">{t.assistant.noHistory}</p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                  activeConversationId === conv.id
                    ? 'border border-[#D9603A]/40 bg-[#D9603A]/15 font-medium text-[#FFD0B8]'
                    : 'border border-transparent text-[#F4EFE6]/75 hover:bg-white/6'
                }`}
              >
                <button
                  type="button"
                  onClick={() => void openConversation(conv.id)}
                  className="min-w-0 flex-1 cursor-pointer truncate text-left"
                >
                  {conv.title}
                </button>
                <button
                  type="button"
                  aria-label="Delete conversation"
                  onClick={async () => {
                    await api.deleteConversation(conv.id);
                    if (activeConversationId === conv.id) {
                      persistActiveCid(null);
                      setMessages([]);
                    }
                    void loadConversations();
                  }}
                  className="cursor-pointer rounded p-1 text-[#A8A08A] opacity-70 hover:text-[#D9603A] group-hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main chat column */}
      <section className="flex min-w-0 flex-1 flex-col rounded-2xl border border-[#262624] bg-[#161615]">
        {/* Top chat bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262624] px-4 py-3.5 sm:px-6">
          <div>
            <h1
              style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
              className="text-xl font-semibold text-[#F4EFE6]"
            >
              {t.assistant.title}
            </h1>
            <p className="text-xs text-[#C9C3B8]">{t.assistant.subtitle}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHistoryMobile((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/14 px-3 py-1.5 font-mono text-xs font-medium text-[#F4EFE6] hover:border-white/35 lg:hidden"
            >
              <History className="h-3.5 w-3.5" />
              {t.assistant.history}
            </button>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearChat}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/14 px-3 py-1.5 font-mono text-xs font-medium text-[#F4EFE6] hover:border-[#D9603A] hover:text-[#FFD0B8]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t.assistant.clear}
              </button>
            )}
          </div>
        </div>

        {geminiMissing && (
          <div className="mx-4 mt-3 flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/12 p-3 text-xs text-amber-200 sm:mx-6">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div>
              <div className="font-semibold">{t.assistant.missingKeyTitle}</div>
              <p className="mt-0.5 text-amber-200/85">{t.assistant.missingKeyBody}</p>
            </div>
          </div>
        )}

        {/* Messages stream */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
          {messages.length === 0 ? (
            <div className="mx-auto max-w-2xl py-6 text-center">
              <h2
                style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                className="text-2xl font-semibold text-[#F4EFE6]"
              >
                {t.assistant.emptyTitle}
              </h2>
              <p className="mt-2 text-sm text-[#C9C3B8]">
                {t.assistant.emptySubtitle}
              </p>

              <div className="mt-6">
                <div className="font-mono text-xs font-medium uppercase tracking-wider text-[#A8A08A]">
                  {t.assistant.suggestedTitle}
                </div>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  {t.assistant.suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void sendMessage(suggestion)}
                      className="cursor-pointer rounded-full border border-white/14 bg-[#1C1C1B] px-4 py-2 text-left text-xs font-medium text-[#F4EFE6] transition-colors hover:border-[#D9603A] hover:bg-[#D9603A]/15 hover:text-[#FFD0B8]"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const isLastAssistant = !isUser && idx === messages.length - 1;
              const isEmptyStreaming = !isUser && msg.content === '' && streaming;
              const voiceKey = `msg-${msg.id}`;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[80%] ${
                      isUser
                        ? 'bg-[#D9603A] font-medium text-[#0E0B0A]'
                        : 'border border-white/12 bg-[#1C1C1B] text-[#F4EFE6]'
                    }`}
                  >
                    {isEmptyStreaming ? (
                      <span className="inline-flex items-center gap-2 font-mono text-xs text-[#FFD0B8]">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-[#D9603A]" />
                        {t.assistant.thinking}
                      </span>
                    ) : isUser ? (
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    ) : (
                      <FormattedText content={msg.content} />
                    )}

                    {/* Official database sources & AI distinction */}
                    {!isUser && msg.content && msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 border-t border-white/10 pt-2.5">
                        <div className="mb-2">
                          <div className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#A8A08A]">
                            {t.assistant.verifiedSourcesLabel}
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {msg.sources.map((src) => {
                              const isVerified = src.verification_status === 'verified';
                              const badgeLabel = isVerified
                                ? t.assistant.verifiedBadge
                                : src.verification_status === 'needs_revalidation'
                                  ? t.assistant.needsRevalidationBadge
                                  : t.assistant.verifyPortalBadge;
                              return (
                                <a
                                  key={`${src.item_type}-${src.item_id}`}
                                  href={src.official_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-white/14 bg-[#161615] px-2.5 py-1 text-[11px] font-medium text-[#F4EFE6] transition-colors hover:border-[#D9603A]"
                                >
                                  {isVerified ? (
                                    <CheckCircle2 className="h-3 w-3 shrink-0 text-[#A8A08A]" />
                                  ) : (
                                    <ShieldAlert className="h-3 w-3 shrink-0 text-amber-300" />
                                  )}
                                  <span className="truncate">{src.title}</span>
                                  <span
                                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] ${
                                      isVerified
                                        ? 'bg-[#A8A08A]/18 text-[#E5E0D0]'
                                        : 'bg-amber-500/15 text-amber-200'
                                    }`}
                                  >
                                    {badgeLabel} • {t.schemes.lastVerified} {src.last_verified}
                                  </span>
                                  <ExternalLink className="h-3 w-3 shrink-0 text-[#FFD0B8]" />
                                </a>
                              );
                            })}
                          </div>
                        </div>
                        <p className="text-[11px] text-[#A8A08A]">
                          {t.assistant.aiExplanationLabel}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-3 px-1 font-mono text-[11px] text-[#A8A08A]">
                    <span>{formatTime(msg.created_at)}</span>

                    {!isUser && msg.content && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg.id, msg.content)}
                          className="inline-flex cursor-pointer items-center gap-1 hover:text-[#FFD0B8]"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3 w-3" />
                              {t.assistant.copied}
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              {t.assistant.copy}
                            </>
                          )}
                        </button>

                        {isSynthesisSupported && (
                          <button
                            type="button"
                            onClick={() => speakText(voiceKey, msg.content)}
                            className="inline-flex cursor-pointer items-center gap-1 hover:text-[#FFD0B8]"
                          >
                            {speakingId === voiceKey ? (
                              <>
                                <Square className="h-3 w-3" />
                                {t.assistant.stopSpeaking}
                              </>
                            ) : (
                              <>
                                <Volume2 className="h-3 w-3" />
                                {t.assistant.readAloud}
                              </>
                            )}
                          </button>
                        )}

                        {!(isLastAssistant && streaming) && (
                          <button
                            type="button"
                            onClick={() => void toggleSave('assistant_response', msg.id)}
                            aria-pressed={isSaved('assistant_response', msg.id)}
                            className={`inline-flex cursor-pointer items-center gap-1 hover:text-[#FFD0B8] ${
                              isSaved('assistant_response', msg.id)
                                ? 'font-medium text-[#FFD0B8]'
                                : ''
                            }`}
                          >
                            <Bookmark
                              className={`h-3 w-3 ${
                                isSaved('assistant_response', msg.id) ? 'fill-current' : ''
                              }`}
                            />
                            {isSaved('assistant_response', msg.id)
                              ? t.schemes.saved
                              : t.schemes.save}
                          </button>
                        )}

                        {isLastAssistant && !streaming && (
                          <button
                            type="button"
                            onClick={handleRegenerate}
                            className="inline-flex cursor-pointer items-center gap-1 hover:text-[#FFD0B8]"
                          >
                            <RefreshCw className="h-3 w-3" />
                            {t.assistant.regenerate}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {error && (
            <div className="rounded-xl border border-[#D9603A]/45 bg-[#D9603A]/15 px-4 py-3 text-xs text-[#FFD0B8]">
              {error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input footer */}
        <div className="border-t border-[#262624] p-3 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-end gap-2"
          >
            <div className="hidden shrink-0 sm:block">
              <select
                aria-label={t.nav.language}
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="h-[42px] min-w-[96px] whitespace-nowrap rounded-xl border border-white/14 bg-[#111110] px-2.5 py-1.5 font-mono text-xs font-medium text-[#F4EFE6] focus:border-[#D9603A] focus:outline-none"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeLabel}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage(input);
                }
              }}
              placeholder={t.assistant.inputPlaceholder}
              className="max-h-32 min-h-[42px] flex-1 resize-none rounded-xl border border-white/14 bg-[#111110] px-3.5 py-2.5 text-sm text-[#F4EFE6] placeholder-[#A8A08A]/70 focus:border-[#D9603A] focus:outline-none"
            />

            <button
              type="button"
              disabled={!isRecognitionSupported}
              onClick={() => {
                if (listening) stopListening();
                else startListening((tr) => setInput((p) => (p ? `${p} ${tr}` : tr)));
              }}
              aria-label={listening ? t.dashboard.voiceStop : t.dashboard.voiceStart}
              title={
                isRecognitionSupported
                  ? t.dashboard.voiceStart
                  : t.dashboard.voiceUnsupported
              }
              className={`inline-flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-colors ${
                listening
                  ? 'border-[#D9603A] bg-[#D9603A] text-[#0E0B0A]'
                  : 'border-white/14 bg-[#111110] text-[#F4EFE6] hover:border-[#D9603A]'
              } disabled:cursor-not-allowed disabled:opacity-40`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>

            <button
              type="submit"
              disabled={streaming || !input.trim()}
              aria-label={t.dashboard.send}
              className="inline-flex h-[42px] shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#D9603A] px-4 text-sm font-medium text-[#0E0B0A] transition-colors hover:bg-[#FFD0B8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
          {messages.some((m) => m.sources && m.sources.length > 0) && (
            <p className="mt-2 text-center font-mono text-[11px] text-[#A8A08A]">
              {t.assistant.disclaimer}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
