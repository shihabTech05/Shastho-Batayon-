import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  Headphones,
  History,
  MessageSquarePlus,
  Phone,
  RefreshCw,
  Send,
  ShieldCheck,
  Square,
  Trash2,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import { JiggashaWelcomeIllustration } from '../../components/ui/Illustrations';
import {
  BottomSheet,
  Button,
  EmptyState,
} from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { formatTime, pickText, t } from '../../lib/i18n';
import {
  geminiJiggashaClient,
  getJiggashaErrorMessage,
  probeJiggashaAvailability,
  type JiggashaClientErrorCode,
  type JiggashaProviderStatus,
} from '../../lib/jiggashaClient';
import { detectUrgentHealthSignal, normalizeStrandedConversations } from '../../lib/domainLogic';
import { jiggashaSimulationAdapter } from '../../lib/mockServices';
import type { ChatConversation, ChatLifecycleState, ChatMessage } from '../../types';

function draftStorageKey(ownerId: string | null): string {
  return `sb_jiggasha_draft_${(ownerId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

function readSavedDraft(ownerId: string | null): string {
  try {
    return window.sessionStorage.getItem(draftStorageKey(ownerId)) || '';
  } catch {
    return '';
  }
}

function writeSavedDraft(ownerId: string | null, value: string): void {
  try {
    const key = draftStorageKey(ownerId);
    if (value) {
      window.sessionStorage.setItem(key, value);
    } else {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

export function JiggashaPage() {
  const {
    language,
    user,
    isOffline,
    conversations,
    setConversations,
    activeConversationId,
    setActiveConversationId,
    openSearchWith,
    navigateTab,
    goBack,
    showToast,
  } = useApp();

  const [input, setInput] = useState(() => readSavedDraft(user?.id || null));
  const [historyOpen, setHistoryOpen] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [providerStatus, setProviderStatus] = useState<JiggashaProviderStatus>(
    isOffline ? 'offline' : 'checking'
  );
  const [lastError, setLastError] = useState<{ code: JiggashaClientErrorCode; draft: string } | null>(null);
  const [urgentSafetyPrompt, setUrgentSafetyPrompt] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const timerRefs = useRef<number[]>([]);
  const sessionEpochRef = useRef(0);
  const activeOwnerRef = useRef<string | null>(user?.id || null);
  const pendingTurnRef = useRef<{
    convId: string;
    userMsgId: string;
    draft: string;
    prevLifecycle: ChatLifecycleState;
    ownerId: string | null;
  } | null>(null);

  const activeConv = useMemo<ChatConversation | null>(() => {
    if (!activeConversationId) return null;
    return conversations.find((c) => c.id === activeConversationId) || null;
  }, [activeConversationId, conversations]);

  const showUrgentBanner = useMemo(() => {
    return Boolean(
      urgentSafetyPrompt ||
        detectUrgentHealthSignal(input) ||
        (lastError?.draft ? detectUrgentHealthSignal(lastError.draft) : false)
    );
  }, [urgentSafetyPrompt, input, lastError?.draft]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeConv?.messages.length, isSending]);

  const cancelPendingAsync = (opts?: { restoreDraft?: boolean; rollbackTurn?: boolean; persistDraftOnUnmount?: boolean }) => {
    sessionEpochRef.current += 1;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    timerRefs.current.forEach((id) => window.clearTimeout(id));
    timerRefs.current = [];
    setIsSending(false);

    const pending = pendingTurnRef.current;
    pendingTurnRef.current = null;
    if (pending) {
      if (opts?.rollbackTurn !== false && pending.ownerId === activeOwnerRef.current) {
        let emptiedActive = false;
        setConversations((prev) =>
          prev.flatMap((c) => {
            if (c.id !== pending.convId) return [c];
            const remaining = c.messages.filter((m) => m.id !== pending.userMsgId && !m.pending);
            if (remaining.length === 0) {
              emptiedActive = true;
              return [];
            }
            return [{ ...c, lifecycle: pending.prevLifecycle, messages: remaining }];
          })
        );
        if (emptiedActive && activeConversationId === pending.convId) {
          setActiveConversationId(null);
        }
      }
      if (opts?.persistDraftOnUnmount) {
        writeSavedDraft(pending.ownerId, pending.draft);
      }
      if (opts?.restoreDraft) {
        setInput(pending.draft);
        writeSavedDraft(pending.ownerId, pending.draft);
      }
    }
  };

  // Persist current draft per owner (never wipe out an active in-flight pending draft!)
  useEffect(() => {
    if (pendingTurnRef.current && !input) return;
    writeSavedDraft(activeOwnerRef.current, input);
  }, [input]);

  // Recover any stranded ai_responding / queued / assigned conversations on mount (e.g. after reload)
  useEffect(() => {
    const normalized = normalizeStrandedConversations(conversations);
    if (normalized.changed) {
      setConversations(normalized.conversations);
      if (
        activeConversationId &&
        !normalized.conversations.some((c) => c.id === activeConversationId)
      ) {
        setActiveConversationId(null);
      }
      if (normalized.recoveredDraft && !input.trim()) {
        setInput(normalized.recoveredDraft);
        writeSavedDraft(activeOwnerRef.current, normalized.recoveredDraft);
      }
    } else if (!input.trim()) {
      const saved = readSavedDraft(activeOwnerRef.current);
      if (saved) setInput(saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Abort pending requests/timers AND roll back uncommitted turns on unmount (route-away)
  useEffect(() => {
    return () => {
      cancelPendingAsync({ rollbackTurn: true, restoreDraft: false, persistDraftOnUnmount: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Abort pending async work if signed-in account changes or signs out
  useEffect(() => {
    const curr = user?.id || null;
    if (activeOwnerRef.current !== curr) {
      cancelPendingAsync({ rollbackTurn: false });
      setLastError(null);
      setUrgentSafetyPrompt(null);
      activeOwnerRef.current = curr;
      setInput(readSavedDraft(curr));
    }
  }, [user?.id]);

  // Probe actual backend Gemini configuration on mount & when returning online (CHAT-01)
  useEffect(() => {
    if (isOffline) {
      setProviderStatus('offline');
      return;
    }
    const controller = new AbortController();
    setProviderStatus('checking');
    probeJiggashaAvailability(controller.signal).then((status) => {
      if (!controller.signal.aborted && status !== 'checking') {
        setProviderStatus(status);
      }
    });
    return () => controller.abort();
  }, [isOffline]);

  const providerStatusLabel = (): string => {
    const map: Record<JiggashaProviderStatus, { bn: string; en: string }> = {
      offline: { bn: 'অফলাইন', en: 'Offline' },
      checking: { bn: 'AI অবস্থা যাচাই হচ্ছে...', en: 'Checking AI status...' },
      gemini_ready: { bn: 'অনলাইন · জিজ্ঞাসা AI (Gemini)', en: 'Online · Jiggasha AI (Gemini)' },
      unconfigured: { bn: 'Gemini অনুপলব্ধ · প্রতিনিধি সহায়তা', en: 'Gemini unavailable · Human help ready' },
      static_guide: { bn: 'সেবা নির্দেশিকা · লাইভ AI নয়', en: 'Service guide · Not live AI' },
    };
    return map[isOffline ? 'offline' : providerStatus][language];
  };

  const lifecycleLabel = (state: ChatLifecycleState): string => {
    if (state === 'new') return providerStatusLabel();
    const map: Record<Exclude<ChatLifecycleState, 'new'>, { bn: string; en: string }> = {
      ai_responding: { bn: 'উত্তর প্রস্তুত হচ্ছে...', en: 'Typing...' },
      human_requested: { bn: 'প্রতিনিধি চাওয়া হয়েছে', en: 'Human requested' },
      queued: { bn: 'অপেক্ষমাণ', en: 'In queue' },
      assigned: { bn: 'প্রতিনিধি যুক্ত', en: 'Agent joined' },
      response_received: { bn: 'উত্তর পাওয়া গেছে', en: 'Active chat' },
      failed_transfer: { bn: 'স্থানান্তর ব্যর্থ', en: 'Transfer failed' },
      closed: { bn: 'আলোচনা সমাপ্ত', en: 'Closed' },
    };
    return map[state][language];
  };

  const quickPrompts =
    language === 'bn'
      ? [
          'জ্বর হলে কখন হাসপাতালে যাব?',
          'শিশুর টিকা কোথায় পাব?',
          'বিনামূল্যে ওষুধ কোথায় পাওয়া যায়?',
          'বুক ব্যথা ও শ্বাসকষ্ট হচ্ছে',
        ]
      : [
          'When to visit hospital for fever?',
          'Where to get child vaccines?',
          'Where are free govt medicines?',
          'Chest pain & breathing trouble',
        ];

  const ensureConversation = (firstQuestion: string): ChatConversation => {
    if (activeConv && activeConv.lifecycle !== 'closed') return activeConv;
    const now = new Date().toISOString();
    const conv: ChatConversation = {
      id: `chat-${Date.now()}`,
      title: firstQuestion.slice(0, 40),
      lifecycle: 'new',
      messages: [],
      createdAt: now,
      updatedAt: now,
      consentToShareContext: false,
      isGuest: !user,
      lastQuestion: firstQuestion,
    };
    setConversations((prev) => [conv, ...prev]);
    setActiveConversationId(conv.id);
    return conv;
  };

  const sendMessage = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || isSending) return;

    if (detectUrgentHealthSignal(text)) {
      setUrgentSafetyPrompt(text);
    }

    if (isOffline) {
      setLastError({ code: 'OFFLINE', draft: text });
      return;
    }

    setLastError(null);
    const conv = ensureConversation(text);
    const prevLifecycle: ChatLifecycleState =
      conv.messages.length > 0 && conv.lifecycle !== 'ai_responding' ? conv.lifecycle : 'new';
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toISOString(),
      pending: true,
    };

    const existingTurns = conv.messages
      .filter((m) => (m.sender === 'user' || m.sender === 'ai') && typeof m.text === 'string' && m.text.trim().length > 0)
      .slice(-9)
      .map((m) => ({
        role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
        text: m.text.slice(0, 800),
      }));
    const turns = [...existingTurns, { role: 'user' as const, text: text.slice(0, 800) }];

    const ownerAtStart = activeOwnerRef.current;
    pendingTurnRef.current = {
      convId: conv.id,
      userMsgId: userMsg.id,
      draft: text,
      prevLifecycle,
      ownerId: ownerAtStart,
    };

    // CHAT-03 / UI-05: Save draft synchronously before clearing composer so a reload mid-request recovers text
    writeSavedDraft(ownerAtStart, text);
    setInput('');
    setIsSending(true);
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conv.id
          ? {
              ...c,
              lifecycle: 'ai_responding',
              lastQuestion: text,
              updatedAt: userMsg.timestamp,
              messages: [...c.messages, userMsg],
            }
          : c
      )
    );

    const epoch = ++sessionEpochRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    const result = await geminiJiggashaClient.send(turns, language, {
      signal: controller.signal,
    });

    if (epoch !== sessionEpochRef.current || activeOwnerRef.current !== ownerAtStart) {
      return;
    }
    abortRef.current = null;
    pendingTurnRef.current = null;
    setIsSending(false);

    if (!result.ok) {
      if (
        result.code === 'MISSING_KEY' ||
        result.code === 'AUTH_ERROR' ||
        result.code === 'MODEL_NOT_FOUND'
      ) {
        setProviderStatus('unconfigured');
      }
      setInput(text);
      writeSavedDraft(ownerAtStart, text);
      setLastError({ code: result.code, draft: text });
      let emptiedActive = false;
      setConversations((prev) =>
        prev.flatMap((c) => {
          if (c.id !== conv.id) return [c];
          const remaining = c.messages.filter((m) => m.id !== userMsg.id && !m.pending);
          if (remaining.length === 0) {
            emptiedActive = true;
            return [];
          }
          return [{ ...c, lifecycle: prevLifecycle, messages: remaining }];
        })
      );
      if (emptiedActive && activeConversationId === conv.id) {
        setActiveConversationId(null);
      }
      return;
    }

    setProviderStatus(result.model === 'shastho-batayon-guide' ? 'static_guide' : 'gemini_ready');
    writeSavedDraft(ownerAtStart, '');
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conv.id
          ? {
              ...c,
              lifecycle: 'response_received',
              updatedAt: result.message.timestamp,
              messages: [
                ...c.messages.map((m) => (m.id === userMsg.id ? { ...m, pending: false } : m)),
                result.message,
              ],
            }
          : c
      )
    );
  };

  const handleStopSending = (e?: MouseEvent<HTMLButtonElement>) => {
    e?.preventDefault();
    e?.stopPropagation();
    const draftRestore = pendingTurnRef.current?.draft || lastError?.draft || activeConv?.lastQuestion || '';
    cancelPendingAsync({ restoreDraft: true, rollbackTurn: true });
    setLastError({ code: 'ABORTED', draft: draftRestore });
  };

  const startEscalation = (forceFail = false) => {
    if (isOffline) {
      showToast(
        language === 'bn' ? 'অফলাইনে প্রতিনিধির সাথে যুক্ত হওয়া যাবে না' : 'Offline — human transfer requires internet',
        'warning'
      );
      return;
    }
    if (isSending || abortRef.current || timerRefs.current.length > 0) {
      cancelPendingAsync({ restoreDraft: false, rollbackTurn: true });
    }
    const conv = ensureConversation(
      activeConv?.lastQuestion ||
        lastError?.draft ||
        (language === 'bn' ? 'প্রতিনিধির সহায়তা প্রয়োজন' : 'Request human support')
    );
    setConsentOpen(false);
    setLastError(null);
    const sysReq: ChatMessage = {
      id: `sys-${Date.now()}`,
      sender: 'system',
      text:
        language === 'bn'
          ? 'আপনার অনুমতিসহ পূর্ববর্তী প্রশ্নটি স্বাস্থ্য প্রতিনিধির কাছে পাঠানো হচ্ছে।'
          : 'Transferring context with your consent to a health representative.',
      timestamp: new Date().toISOString(),
    };

    const epoch = sessionEpochRef.current;
    const ownerAtStart = activeOwnerRef.current;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conv.id
          ? {
              ...c,
              lifecycle: 'queued',
              consentToShareContext: true,
              messages: [...c.messages, sysReq],
            }
          : c
      )
    );

    const t1 = window.setTimeout(() => {
      if (epoch !== sessionEpochRef.current || activeOwnerRef.current !== ownerAtStart) return;
      if (forceFail || simulateFailure) {
        setSimulateFailure(false);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conv.id
              ? {
                  ...c,
                  lifecycle: 'failed_transfer',
                  messages: [
                    ...c.messages,
                    {
                      id: `fail-${Date.now()}`,
                      sender: 'system',
                      text:
                        language === 'bn'
                          ? 'স্থানান্তর সম্পন্ন হয়নি (সিমুলেটেড)। আবার চেষ্টা করুন বা ১৬২৬৩ কল করুন।'
                          : 'Transfer failed (simulated). Retry or call 16263.',
                      timestamp: new Date().toISOString(),
                    },
                  ],
                }
              : c
          )
        );
        return;
      }

      setConversations((prev) =>
        prev.map((c) => (c.id === conv.id ? { ...c, lifecycle: 'assigned' } : c))
      );

      const t2 = window.setTimeout(() => {
        if (epoch !== sessionEpochRef.current || activeOwnerRef.current !== ownerAtStart) return;
        const question = conv.lastQuestion || conv.title;
        const humanMsg = jiggashaSimulationAdapter.generateSimulatedHumanReply(question, language);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conv.id
              ? {
                  ...c,
                  lifecycle: 'response_received',
                  updatedAt: humanMsg.timestamp,
                  messages: [...c.messages, humanMsg],
                }
              : c
          )
        );
      }, 650);
      timerRefs.current.push(t2);
    }, 650);
    timerRefs.current.push(t1);
  };

  const handleCloseConversation = () => {
    if (!activeConv) return;
    cancelPendingAsync({ rollbackTurn: true });
    setConversations((prev) =>
      prev.map((c) => (c.id === activeConv.id ? { ...c, lifecycle: 'closed' } : c))
    );
    showToast(
      language === 'bn' ? 'আলোচনা সমাপ্ত' : 'Conversation closed',
      'info'
    );
  };

  const handleDeleteConversation = (id: string) => {
    if (activeConversationId === id) {
      cancelPendingAsync({ rollbackTurn: false });
      setLastError(null);
      setActiveConversationId(null);
    }
    setConversations((prev) => prev.filter((c) => c.id !== id));
    showToast(
      language === 'bn' ? 'আলোচনা মুছে ফেলা হয়েছে' : 'Conversation deleted',
      'info'
    );
  };

  const handleNewChat = () => {
    cancelPendingAsync({ rollbackTurn: true });
    setActiveConversationId(null);
    setInput('');
    writeSavedDraft(activeOwnerRef.current, '');
    setLastError(null);
    setUrgentSafetyPrompt(null);
  };

  const handleChatBack = () => {
    goBack();
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[#F5F7FB] md:h-[calc(100dvh-104px)] md:overflow-hidden md:rounded-3xl md:border md:border-[#E0DDE3] md:shadow-sm">
      {/* Lean Native Chat Top Bar: ← Jiggasha (no top-right call/info/chat clutter) */}
      <header className="flex shrink-0 items-center justify-between gap-2.5 border-b border-[#E0DDE3] bg-white px-4 pb-3 pt-header-safe sm:px-5 md:py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={handleChatBack}
            aria-label={language === 'bn' ? 'পেছনে যান' : 'Back'}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] hover:text-[#064E7B] cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={2.2} />
          </button>

          <span className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#064E7B] text-white">
            <Bot className="h-4.5 w-4.5" />
            <span
              aria-hidden="true"
              className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white ${
                isOffline
                  ? 'bg-[#D0BEA3]'
                  : providerStatus === 'gemini_ready'
                  ? 'bg-[#6DB89C]'
                  : providerStatus === 'checking'
                  ? 'bg-[#C7D2DE]'
                  : 'bg-[#E5A94C]'
              }`}
            />
          </span>

          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-bold leading-tight text-[#1F1F1F]">
              {t('jiggashaTitle', language)}
            </h1>
            <p
              data-testid="jiggasha-provider-status"
              className={`truncate text-[11px] font-medium leading-tight ${
                !isOffline && (providerStatus === 'unconfigured' || providerStatus === 'static_guide')
                  ? 'text-[#7A561A]'
                  : 'text-[#064E7B]'
              }`}
            >
              {activeConv ? lifecycleLabel(activeConv.lifecycle) : providerStatusLabel()}
            </p>
          </div>
        </div>
      </header>

      {/* Scrollable Message Thread */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5 space-y-3">
        {/* Urgent Red-Flag Safety Card (CHAT-04) */}
        {showUrgentBanner && (
          <div
            role="alert"
            data-testid="jiggasha-urgent-alert"
            className="rounded-2xl border border-[#E8C2B9] bg-[#F8EAE6] p-3.5 text-[#5C1A17] shadow-sm space-y-2.5"
          >
            <div className="flex items-start gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#B43232] text-white">
                <AlertTriangle className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0 space-y-0.5">
                <h2 className="text-sm font-bold text-[#7A201B]">
                  {language === 'bn'
                    ? 'জরুরি লক্ষণ: চ্যাটের জন্য অপেক্ষা করবেন না'
                    : 'Urgent care: do not wait for chat'}
                </h2>
                <p className="text-xs leading-relaxed text-[#5C1A17]">
                  {language === 'bn'
                    ? 'বুক ব্যথা, শ্বাসকষ্ট, অজ্ঞান হওয়া বা অতিরিক্ত রক্তক্ষরণে এখনই নিকটস্থ সরকারি হাসপাতালে যান বা ১৬২৬৩ কল করুন।'
                    : 'For chest pain, breathing trouble, fainting, or heavy bleeding, go to the nearest hospital or dial 16263 now.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href="tel:16263"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B43232] px-3.5 text-xs font-bold text-white"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>{t('call16263', language)}</span>
              </a>
              <Button size="sm" variant="secondary" onClick={() => openSearchWith('hospital')} className="min-h-[38px] text-xs">
                {language === 'bn' ? 'হাসপাতাল' : 'Hospitals'}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => openSearchWith('ambulance')} className="min-h-[38px] text-xs">
                {language === 'bn' ? 'অ্যাম্বুলেন্স' : 'Ambulance'}
              </Button>
            </div>
          </div>
        )}

        {/* Active Conversation Status Row */}
        {activeConv && activeConv.messages.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/90 px-3 py-1.5 text-[11px] text-[#52555A] ring-1 ring-[#E0DDE3]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#064E7B]">
              {activeConv.lifecycle === 'queued' || activeConv.lifecycle === 'ai_responding' ? (
                <Clock className="h-3.5 w-3.5 animate-pulse" />
              ) : activeConv.lifecycle === 'failed_transfer' ? (
                <AlertTriangle className="h-3.5 w-3.5 text-[#B43232]" />
              ) : activeConv.lifecycle === 'assigned' ? (
                <UserCheck className="h-3.5 w-3.5" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>{lifecycleLabel(activeConv.lifecycle)}</span>
            </span>
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              {activeConv.lifecycle === 'failed_transfer' && (
                <button
                  type="button"
                  onClick={() => startEscalation(false)}
                  className="inline-flex items-center gap-1 font-bold text-[#064E7B] underline cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  {t('retry', language)}
                </button>
              )}
              {!isOffline &&
                activeConv.lifecycle !== 'queued' &&
                activeConv.lifecycle !== 'assigned' &&
                activeConv.lifecycle !== 'human_requested' && (
                  <button
                    type="button"
                    onClick={() => setConsentOpen(true)}
                    className="inline-flex items-center gap-1 font-semibold text-[#064E7B] hover:text-[#043B5E] underline cursor-pointer"
                  >
                    <Headphones className="h-3 w-3" />
                    <span>{t('talkToHuman', language)}</span>
                  </button>
                )}
              {user && conversations.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  className="inline-flex items-center gap-1 font-semibold text-[#52555A] hover:text-[#1F1F1F] cursor-pointer"
                >
                  <History className="h-3 w-3" />
                  <span>{t('chatHistory', language)}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex items-center gap-1 font-semibold text-[#064E7B] hover:text-[#043B5E] cursor-pointer"
              >
                <MessageSquarePlus className="h-3 w-3" />
                <span>{t('newChat', language)}</span>
              </button>
              {activeConv.lifecycle !== 'closed' && (
                <button
                  type="button"
                  onClick={handleCloseConversation}
                  className="font-semibold hover:text-[#1F1F1F] cursor-pointer"
                >
                  {language === 'bn' ? 'সমাপ্ত' : 'End'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Lean Empty Welcome View */}
        {!activeConv || activeConv.messages.length === 0 ? (
          <div className="mx-auto flex max-w-md flex-col items-center py-3 text-center space-y-3">
            <JiggashaWelcomeIllustration className="h-22 w-26" />
            <div className="space-y-0.5">
              <h2 className="text-base font-bold text-[#1F1F1F] sm:text-lg">
                {language === 'bn' ? 'স্বাস্থ্য বিষয়ে প্রশ্ন করুন' : 'Ask anything about health services'}
              </h2>
              <p className="text-xs leading-relaxed text-[#52555A]">
                {language === 'bn'
                  ? 'সাধারণ তথ্য ও সেবার খোঁজে সহায়তা করি। রোগ নির্ণয় বা ওষুধের মাত্রা দিই না।'
                  : 'General guidance & service routing only — not diagnosis or prescriptions.'}
              </p>
            </div>

            <div className="grid w-full grid-cols-1 gap-1.5 pt-0.5 sm:grid-cols-2">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isSending}
                  onClick={() => {
                    if (detectUrgentHealthSignal(prompt)) {
                      setUrgentSafetyPrompt(prompt);
                    }
                    if (isOffline) {
                      setInput(prompt);
                      setLastError({ code: 'OFFLINE', draft: prompt });
                      return;
                    }
                    void sendMessage(prompt);
                  }}
                  className="min-h-[42px] rounded-2xl bg-white px-3.5 py-2 text-left text-[13px] font-medium text-[#1F1F1F] shadow-[0_1px_2px_rgba(31,31,31,0.04)] ring-1 ring-[#E0DDE3] transition-colors hover:bg-[#F4EAE5] hover:ring-[#D5BEB2] cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
              {!isOffline && (
                <button
                  type="button"
                  onClick={() => setConsentOpen(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-semibold text-[#064E7B] ring-1 ring-[#DDD8DF] hover:bg-[#E4EFF7] cursor-pointer"
                >
                  <Headphones className="h-3.5 w-3.5" />
                  <span>{t('talkToHuman', language)}</span>
                </button>
              )}
              {user && conversations.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-semibold text-[#52555A] ring-1 ring-[#DDD8DF] hover:bg-[#F4EAE5] cursor-pointer"
                >
                  <History className="h-3.5 w-3.5" />
                  <span>{t('chatHistory', language)}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {activeConv.messages.map((msg) => {
              if (msg.sender === 'system') {
                return (
                  <div
                    key={msg.id}
                    className="mx-auto max-w-sm rounded-full bg-[#ECE8E3] px-3.5 py-1.5 text-center text-[11px] font-medium text-[#52555A]"
                  >
                    {msg.text}
                  </div>
                );
              }

              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <span
                      aria-hidden="true"
                      className={`mb-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                        msg.sender === 'human'
                          ? 'bg-[#E4ECF7] text-[#274978]'
                          : msg.isEmergency
                          ? 'bg-[#F8EAE6] text-[#B43232]'
                          : 'bg-[#064E7B] text-white'
                      }`}
                    >
                      {msg.sender === 'human' ? (
                        <Headphones className="h-3.5 w-3.5" />
                      ) : msg.isEmergency ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <Bot className="h-3.5 w-3.5" />
                      )}
                    </span>
                  )}

                  <div
                    className={`max-w-[84%] sm:max-w-[74%] rounded-2xl px-3.5 py-2.5 text-[14.5px] leading-relaxed shadow-[0_1px_2px_rgba(31,31,31,0.05)] ${
                      isUser
                        ? 'rounded-br-sm bg-[#064E7B] text-white'
                        : msg.isEmergency
                        ? 'rounded-bl-sm border border-[#E8C2B9] bg-[#F8EAE6] text-[#5C1A17]'
                        : msg.sender === 'human'
                        ? 'rounded-bl-sm border border-[#C4D2E8] bg-[#E4ECF7] text-[#1F1F1F]'
                        : 'rounded-bl-sm bg-white text-[#1F1F1F] ring-1 ring-[#E0DDE3]'
                    }`}
                  >
                    {!isUser && (
                      <div className="mb-0.5 text-[11px] font-bold text-[#064E7B]">
                        {msg.sourceLabel
                          ? pickText(msg.sourceLabel, language)
                          : msg.sender === 'human'
                          ? language === 'bn'
                            ? 'প্রতিনিধি (সিমুলেটেড)'
                            : 'Representative (Simulated)'
                          : 'Jiggasha AI'}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                    {msg.isEmergency && (
                      <a
                        href="tel:16263"
                        className="mt-2 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B43232] px-3.5 text-xs font-bold text-white"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span>{t('call16263', language)}</span>
                      </a>
                    )}

                    {msg.sourceLink && (
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (msg.sourceLink!.route === 'search') {
                              openSearchWith(msg.sourceLink!.searchCategory || 'all');
                            } else {
                              navigateTab('feed');
                            }
                          }}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#E4EFF7] px-2.5 text-xs font-bold text-[#064E7B] hover:bg-[#D4E6DF] cursor-pointer"
                        >
                          <span>{pickText(msg.sourceLink.label, language)}</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    <div className={`mt-1 flex items-center justify-between gap-2 text-[10px] ${isUser ? 'text-white/80' : 'text-[#52555A]'}`}>
                      <span>{formatTime(msg.timestamp, language)}</span>
                      {msg.canEscalate && !isOffline && activeConv.lifecycle !== 'queued' && (
                        <button
                          type="button"
                          onClick={() => setConsentOpen(true)}
                          className="inline-flex items-center gap-1 font-bold text-[#064E7B] underline cursor-pointer"
                        >
                          <Headphones className="h-3 w-3" />
                          <span>{t('talkToHuman', language)}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-end gap-2">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#064E7B] text-white">
                  <Bot className="h-3.5 w-3.5" />
                </span>
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm bg-white px-4 py-2.5 text-xs font-medium text-[#52555A] ring-1 ring-[#E0DDE3]">
                  <Clock className="h-3.5 w-3.5 animate-spin text-[#064E7B]" />
                  <span>{language === 'bn' ? 'উত্তর আসছে...' : 'Thinking...'}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Honest Error Strip */}
        {lastError && (
          <div
            role="alert"
            className="rounded-2xl border border-[#E5D2AE] bg-[#F6EBD4] p-3 text-xs text-[#5E4111] space-y-2"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#7A561A]" />
              <p>{getJiggashaErrorMessage(lastError.code, language)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {lastError.draft && !isOffline && (
                <Button size="sm" variant="secondary" onClick={() => void sendMessage(lastError.draft)} className="min-h-[36px] text-xs">
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{t('retry', language)}</span>
                </Button>
              )}
              {!isOffline && (
                <Button size="sm" variant="soft" onClick={() => setConsentOpen(true)} className="min-h-[36px] text-xs">
                  <Headphones className="h-3.5 w-3.5" />
                  <span>{t('talkToHuman', language)}</span>
                </Button>
              )}
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Edge-to-Edge Bottom Footer Chat Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="w-full shrink-0 rounded-none border-t border-[#E0DDE3] bg-white px-3 pt-2.5 pb-safe sm:px-4"
      >
        {isOffline ? (
          <div className="flex items-center justify-between gap-2 py-2 text-xs text-[#5E4111]">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <WifiOff className="h-4 w-4 shrink-0 text-[#7A561A]" />
              <span className="truncate">
                {language === 'bn'
                  ? 'অফলাইনে নতুন প্রশ্ন পাঠানো যায় না'
                  : 'Offline — chat needs internet'}
              </span>
            </span>
            <a
              href="tel:16263"
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full bg-[#B43232] px-3 text-xs font-bold text-white"
            >
              <Phone className="h-3.5 w-3.5" />
              <span>{language === 'bn' ? '১৬২৬৩' : '16263'}</span>
            </a>
          </div>
        ) : (
          <div className="flex w-full min-w-0 items-center gap-2">
            <input
              type="text"
              size={1}
              value={input}
              maxLength={800}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('jiggashaPlaceholder', language)}
              aria-label={t('jiggashaPlaceholder', language)}
              className="min-h-[46px] min-w-0 flex-1 rounded-full border border-[#DDD8DF] bg-[#F5F7FB] px-4 text-[14.5px] text-[#1F1F1F] placeholder:text-[#6B6F76] focus:border-[#064E7B] focus:bg-white outline-none"
            />
            {isSending ? (
              <Button
                key="jiggasha-cancel"
                type="button"
                variant="danger"
                onClick={handleStopSending}
                aria-label={t('cancel', language)}
                className="min-h-[46px] shrink-0 rounded-full whitespace-nowrap px-3.5"
              >
                <Square className="h-4 w-4 shrink-0" />
                <span>{t('cancel', language)}</span>
              </Button>
            ) : (
              <Button
                key="jiggasha-submit"
                type="submit"
                disabled={!input.trim()}
                aria-label={t('send', language)}
                className="min-h-[46px] shrink-0 rounded-full whitespace-nowrap px-3.5"
              >
                <Send className="h-4 w-4 shrink-0" />
                <span className="hidden min-[360px]:inline">{t('send', language)}</span>
              </Button>
            )}
          </div>
        )}
      </form>

      {/* Consent Handoff Bottom Sheet */}
      <BottomSheet
        open={consentOpen}
        onClose={() => setConsentOpen(false)}
        title={t('talkToHuman', language)}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth onClick={() => setConsentOpen(false)}>
              {t('cancel', language)}
            </Button>
            <Button fullWidth onClick={() => startEscalation(false)}>
              {language === 'bn' ? 'অনুমতি দিয়ে পাঠান' : 'Consent & transfer'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4 text-sm">
          <div className="flex items-start gap-3 rounded-2xl border border-[#C1CFBF] bg-[#E6ECE5] p-3.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#064E7B]" />
            <p className="text-[#1F1F1F]">
              {language === 'bn'
                ? 'আপনার অনুমতিতে সাম্প্রতিক প্রশ্নটি ১৬২৬৩ স্বাস্থ্য প্রতিনিধির কাছে পাঠানো হবে।'
                : 'Your recent question will be shared with a 16263 health representative with your consent.'}
            </p>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[#52555A] cursor-pointer">
            <input
              type="checkbox"
              checked={simulateFailure}
              onChange={(e) => setSimulateFailure(e.target.checked)}
              className="h-4 w-4 accent-[#064E7B]"
            />
            <span>
              {language === 'bn'
                ? 'ডেমো: স্থানান্তর ব্যর্থতা পরীক্ষা করুন'
                : 'Demo: simulate transfer failure & retry'}
            </span>
          </label>
        </div>
      </BottomSheet>

      {/* History Bottom Sheet */}
      <BottomSheet
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title={t('chatHistory', language)}
      >
        {conversations.length === 0 ? (
          <EmptyState
            title={language === 'bn' ? 'কোনো পূর্ববর্তী আলোচনা নেই' : 'No saved conversations'}
            description={
              language === 'bn'
                ? 'নতুন প্রশ্ন করলে এখানে সংরক্ষিত হবে।'
                : 'Your chats will appear here.'
            }
          />
        ) : (
          <div className="space-y-2">
            {conversations.map((conv) => (
              <div
                key={conv.id}
                className={`flex items-center gap-2 rounded-2xl border p-3 ${
                  conv.id === activeConversationId
                    ? 'border-[#064E7B] bg-[#E4EFF7]/70'
                    : 'border-[#E0DDE3] bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    cancelPendingAsync();
                    setActiveConversationId(conv.id);
                    setHistoryOpen(false);
                  }}
                  className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-[#1F1F1F]">{conv.title}</div>
                    <div className="text-xs text-[#52555A]">{lifecycleLabel(conv.lifecycle)}</div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#064E7B]" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteConversation(conv.id)}
                  aria-label={t('delete', language)}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#9B2C27] hover:bg-[#F8EAE6] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
