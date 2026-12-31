import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  AlertTriangle,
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
import {
  BottomSheet,
  Button,
  EmptyState,
  PageHeader,
} from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { formatTime, pickText, t } from '../../lib/i18n';
import {
  geminiJiggashaClient,
  getJiggashaErrorMessage,
  type JiggashaClientErrorCode,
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
    showToast,
  } = useApp();

  const [input, setInput] = useState(() => readSavedDraft(user?.id || null));
  const [historyOpen, setHistoryOpen] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [aiConsentGiven, setAiConsentGiven] = useState(false);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [isSending, setIsSending] = useState(false);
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
        setConversations((prev) =>
          prev.map((c) =>
            c.id === pending.convId
              ? {
                  ...c,
                  lifecycle: pending.prevLifecycle,
                  messages: c.messages.filter((m) => m.id !== pending.userMsgId && !m.pending),
                }
              : c
          )
        );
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

  // Persist current draft per owner so navigating away and returning preserves typed text
  useEffect(() => {
    writeSavedDraft(activeOwnerRef.current, input);
  }, [input]);

  // Recover any stranded ai_responding / queued / assigned conversations on mount (e.g. after reload)
  useEffect(() => {
    const normalized = normalizeStrandedConversations(conversations);
    if (normalized.changed) {
      setConversations(normalized.conversations);
      if (normalized.recoveredDraft && !input.trim()) {
        setInput(normalized.recoveredDraft);
        writeSavedDraft(activeOwnerRef.current, normalized.recoveredDraft);
      }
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
      // Do NOT rollback into the newly switched account's conversation list
      cancelPendingAsync({ rollbackTurn: false });
      setLastError(null);
      setUrgentSafetyPrompt(null);
      activeOwnerRef.current = curr;
      setInput(readSavedDraft(curr));
    }
  }, [user?.id]);

  const lifecycleLabel = (state: ChatLifecycleState): string => {
    const map: Record<ChatLifecycleState, { bn: string; en: string }> = {
      new: { bn: 'নতুন আলোচনা', en: 'New conversation' },
      ai_responding: { bn: 'Gemini উত্তর প্রস্তুত করছে...', en: 'Gemini responding...' },
      human_requested: { bn: 'প্রতিনিধির সহায়তা চাওয়া হয়েছে (সিমুলেটেড)', en: 'Human help requested (simulated)' },
      queued: { bn: 'প্রতিনিধির অপেক্ষায় (সিমুলেটেড কিউ)', en: 'Queued for representative (simulated)' },
      assigned: { bn: 'প্রতিনিধি যুক্ত হয়েছেন (সিমুলেটেড)', en: 'Representative assigned (simulated)' },
      response_received: { bn: 'উত্তর পাওয়া গেছে', en: 'Response received' },
      failed_transfer: { bn: 'স্থানান্তর ব্যর্থ — আবার চেষ্টা করুন', en: 'Transfer failed — retry available' },
      closed: { bn: 'আলোচনা সমাপ্ত', en: 'Closed' },
    };
    return map[state][language];
  };

  const quickPrompts =
    language === 'bn'
      ? [
          'জ্বর হলে কখন হাসপাতালে যাব?',
          'শিশুর টিকা কোথায় পাওয়া যায়?',
          'বিনামূল্যে ওষুধ কোথায় পাওয়া যায়?',
          'বুক ব্যথা ও শ্বাসকষ্ট হচ্ছে',
        ]
      : [
          'When should I go to hospital for fever?',
          'Where can children get routine vaccines?',
          'Where are free government medicines?',
          'I have chest pain and breathing trouble',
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

    // CHAT-04: Pre-network urgent red-flag protection — never wait for Gemini/network
    if (detectUrgentHealthSignal(text)) {
      setUrgentSafetyPrompt(text);
    }

    if (!aiConsentGiven) {
      setLastError(null);
      showToast(
        language === 'bn'
          ? 'পাঠানোর আগে AI সেবায় প্রশ্ন পাঠানোর সম্মতি টিক দিন।'
          : 'Please tick the consent box before sending your question to Gemini.',
        'warning'
      );
      return;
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
      consent: true,
      signal: controller.signal,
    });

    if (epoch !== sessionEpochRef.current || activeOwnerRef.current !== ownerAtStart) {
      return; // stale response or switched account discarded cleanly
    }
    abortRef.current = null;
    pendingTurnRef.current = null;
    setIsSending(false);

    if (!result.ok) {
      // Restore draft so user never loses their typed question; never invent fake AI output!
      setInput(text);
      writeSavedDraft(ownerAtStart, text);
      setLastError({ code: result.code, draft: text });
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conv.id
            ? {
                ...c,
                lifecycle: prevLifecycle,
                messages: c.messages.filter((m) => m.id !== userMsg.id && !m.pending),
              }
            : c
        )
      );
      return;
    }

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
    // Abort any pre-existing in-flight AI request or timers before starting human handoff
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
          ? 'আপনার অনুমতিসহ পূর্ববর্তী প্রশ্নটি একজন নমুনা প্রতিনিধির কাছে পাঠানো হচ্ছে (সিমুলেটেড হ্যান্ডঅফ — আসল কল সেন্টার সংযোগ নয়)।'
          : 'Transferring context with your consent (simulated demonstration handoff — not a live call-centre operator).',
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
                          ? 'প্রতিনিধির কাছে স্থানান্তর সম্পন্ন হয়নি (সিমুলেটেড)। আবার চেষ্টা করুন অথবা সরাসরি ১৬২৬৩ নম্বরে কল করুন।'
                          : 'Transfer could not be completed (simulated). Please retry or call 16263 directly.',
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
      language === 'bn' ? 'আলোচনা সমাপ্ত হিসেবে চিহ্নিত হয়েছে' : 'Conversation closed',
      'info'
    );
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      setActiveConversationId(null);
    }
    showToast(
      language === 'bn' ? 'আলোচনাটি মুছে ফেলা হয়েছে' : 'Conversation deleted',
      'info'
    );
  };

  const handleNewChat = () => {
    cancelPendingAsync({ rollbackTurn: true });
    setActiveConversationId(null);
    setInput('');
    setLastError(null);
    setUrgentSafetyPrompt(null);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('jiggashaTitle', language)}
        subtitle={t('jiggashaSubtitle', language)}
        action={
          <div className="flex items-center gap-2">
            {user && (
              <Button variant="secondary" size="sm" onClick={() => setHistoryOpen(true)}>
                <History className="h-4 w-4" />
                <span className="hidden sm:inline">{t('chatHistory', language)}</span>
              </Button>
            )}
            <Button variant="soft" size="sm" onClick={handleNewChat}>
              <MessageSquarePlus className="h-4 w-4" />
              <span>{t('newChat', language)}</span>
            </Button>
          </div>
        }
      />

      {/* Pre-network / Offline / Failure Urgent Care Safety Banner (CHAT-04) */}
      {showUrgentBanner && (
        <div
          role="alert"
          data-testid="jiggasha-urgent-alert"
          className="rounded-2xl border-2 border-red-400 bg-red-50 p-4 text-red-950 shadow-sm space-y-3"
        >
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DC2626] text-white">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div className="space-y-1">
              <h2 className="text-sm font-extrabold text-red-900">
                {language === 'bn'
                  ? 'জরুরি সতর্কতা: চ্যাটের উত্তরের জন্য অপেক্ষা করবেন না'
                  : 'Urgent Safety Notice: Do not wait for chat'}
              </h2>
              <p className="text-sm leading-relaxed text-red-950">
                {language === 'bn'
                  ? 'বুক ব্যথা, শ্বাসকষ্ট, অজ্ঞান হওয়া, অতিরিক্ত রক্তক্ষরণ, খিঁচুনি বা গুরুতর দুর্ঘটনার মতো জরুরি লক্ষণ থাকলে অবিলম্বে নিকটস্থ সরকারি হাসপাতালের জরুরি বিভাগে যান অথবা সরাসরি ১৬২৬৩ (স্বাস্থ্য বাতায়ন) নম্বরে কল করুন। মনে রাখবেন, ১৬২৬৩ চিকিৎসক পরামর্শ ও অ্যাম্বুলেন্স তথ্য দেয় — সরাসরি অ্যাম্বুলেন্স প্রেরণ করে না।'
                  : 'If you or someone nearby has chest pain, breathing trouble, unconsciousness, heavy bleeding, seizures, or a serious accident, go immediately to the nearest government hospital emergency department or dial 16263. Note: 16263 provides 24/7 doctor advice and ambulance information; it does not automatically dispatch ambulances.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="tel:16263"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#DC2626] px-4 text-sm font-bold text-white hover:bg-[#B91C1C]"
            >
              <Phone className="h-4 w-4" />
              <span>{t('call16263', language)}</span>
            </a>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openSearchWith('hospital')}
            >
              <span>{language === 'bn' ? 'সরকারি হাসপাতাল খুঁজুন' : 'Find Govt Hospital'}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openSearchWith('ambulance')}
            >
              <span>{language === 'bn' ? 'অ্যাম্বুলেন্স তথ্য' : 'Ambulance Info'}</span>
            </Button>
          </div>
        </div>
      )}

      {/* Active Lifecycle Strip (CHAT-03) */}
      {activeConv && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE6E3] bg-white px-3.5 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#075C4A]">
            {activeConv.lifecycle === 'queued' || activeConv.lifecycle === 'ai_responding' ? (
              <Clock className="h-3.5 w-3.5 animate-pulse" />
            ) : activeConv.lifecycle === 'failed_transfer' ? (
              <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
            ) : activeConv.lifecycle === 'assigned' ? (
              <UserCheck className="h-3.5 w-3.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            <span>{lifecycleLabel(activeConv.lifecycle)}</span>
          </span>
          <div className="flex items-center gap-3">
            {activeConv.lifecycle === 'failed_transfer' && (
              <button
                type="button"
                onClick={() => startEscalation(false)}
                className="inline-flex items-center gap-1 font-bold text-[#075C4A] underline cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t('retry', language)}
              </button>
            )}
            {activeConv.lifecycle !== 'closed' && (
              <button
                type="button"
                onClick={handleCloseConversation}
                className="font-semibold text-[#4A635E] hover:text-[#102A26] cursor-pointer"
              >
                {language === 'bn' ? 'সমাপ্ত করুন' : 'End chat'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Messages Area */}
      <div className="min-h-[300px] rounded-2xl border border-[#DCE6E3] bg-white p-4 sm:p-5 space-y-4">
        {!activeConv || activeConv.messages.length === 0 ? (
          <div className="space-y-5 py-2">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-teal-200 bg-teal-50 text-[#087F65]">
                <Bot className="h-6 w-6" />
              </span>
              <div>
                <h2 className="text-base font-bold text-[#102A26]">
                  {language === 'bn'
                    ? 'স্বাস্থ্যসেবা ও সাধারণ তথ্য জানতে প্রশ্ন করুন'
                    : 'Ask about health services and general guidance'}
                </h2>
                <p className="mt-0.5 text-sm text-[#4A635E]">
                  {language === 'bn'
                    ? 'এটি Gemini AI দ্বারা চালিত সাধারণ তথ্য সহায়তা। রোগ নির্ণয়, ওষুধের মাত্রা বা রিপোর্ট বিশ্লেষণ এখানে করা হয় না।'
                    : 'Powered by Gemini for general health guidance and service navigation. Not for diagnosis, dosage, or lab interpretation.'}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#4A635E]">
                {language === 'bn' ? 'দ্রুত নমুনা প্রশ্ন:' : 'Try a quick question:'}
              </div>
              <div className="flex flex-wrap gap-2">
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
                      if (!aiConsentGiven) {
                        setInput(prompt);
                        showToast(
                          language === 'bn'
                            ? 'প্রশ্নটি বক্সে রাখা হয়েছে — পাঠাতে সম্মতি টিক দিন'
                            : 'Question added — tick consent to send to Gemini',
                          'info'
                        );
                        return;
                      }
                      void sendMessage(prompt);
                    }}
                    className="min-h-[44px] rounded-xl border border-[#DCE6E3] bg-[#F6F8F7] px-3.5 py-2 text-left text-sm font-medium text-[#102A26] hover:border-[#087F65]/60 hover:bg-[#E6F4F0] disabled:opacity-50 cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>

            {!isOffline && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE6E3] bg-[#F8FBFA] p-3 text-xs text-[#4A635E]">
                <span className="inline-flex items-center gap-1.5">
                  <Headphones className="h-4 w-4 text-[#087F65]" />
                  <span>
                    {language === 'bn'
                      ? 'প্রতিনিধি সহায়তা (সিমুলেটেড) চান?'
                      : 'Want representative help (simulated)?'}
                  </span>
                </span>
                <Button variant="soft" size="sm" onClick={() => setConsentOpen(true)}>
                  {t('talkToHuman', language)}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            {activeConv.messages.map((msg) => {
              if (msg.sender === 'system') {
                return (
                  <div
                    key={msg.id}
                    className="mx-auto max-w-md rounded-xl bg-[#F1F5F3] px-3.5 py-2 text-center text-xs text-[#4A635E]"
                  >
                    {msg.text}
                  </div>
                );
              }

              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
                      isUser
                        ? 'bg-[#087F65] text-white rounded-br-sm'
                        : msg.isEmergency
                        ? 'border border-red-300 bg-red-50 text-red-950 rounded-bl-sm'
                        : msg.sender === 'human'
                        ? 'border border-blue-200 bg-blue-50 text-blue-950 rounded-bl-sm'
                        : 'border border-[#DCE6E3] bg-[#F6F8F7] text-[#102A26] rounded-bl-sm'
                    }`}
                  >
                    {!isUser && (
                      <div className="mb-1 flex items-center gap-1.5 text-xs font-bold opacity-85">
                        {msg.sender === 'human' ? (
                          <Headphones className="h-3.5 w-3.5 text-blue-700" />
                        ) : msg.isEmergency ? (
                          <AlertTriangle className="h-3.5 w-3.5 text-red-700" />
                        ) : (
                          <Bot className="h-3.5 w-3.5 text-[#087F65]" />
                        )}
                        <span>
                          {msg.sourceLabel
                            ? pickText(msg.sourceLabel, language)
                            : msg.sender === 'human'
                            ? language === 'bn'
                              ? 'প্রতিনিধি (সিমুলেটেড)'
                              : 'Representative (Simulated)'
                            : 'Gemini Jiggasha'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-normal">{formatTime(msg.timestamp, language)}</span>
                      </div>
                    )}
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                    {msg.isEmergency && (
                      <div className="mt-3">
                        <a
                          href="tel:16263"
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#DC2626] px-4 text-sm font-bold text-white hover:bg-[#B91C1C]"
                        >
                          <Phone className="h-4 w-4" />
                          <span>{t('call16263', language)}</span>
                        </a>
                      </div>
                    )}

                    {msg.sourceLink && (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (msg.sourceLink!.route === 'search') {
                              openSearchWith(msg.sourceLink!.searchCategory || 'all');
                            } else {
                              navigateTab('feed');
                            }
                          }}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-white px-3 text-xs font-bold text-[#075C4A] border border-[#CBD9D5] hover:bg-[#E6F4F0] cursor-pointer"
                        >
                          <span>{pickText(msg.sourceLink.label, language)}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    {msg.canEscalate && !isOffline && activeConv.lifecycle !== 'queued' && (
                      <button
                        type="button"
                        onClick={() => setConsentOpen(true)}
                        className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[#075C4A] underline underline-offset-2 cursor-pointer"
                      >
                        <Headphones className="h-3.5 w-3.5" />
                        <span>{t('talkToHuman', language)}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {isSending && (
              <div className="flex items-center gap-2 text-xs font-medium text-[#4A635E]">
                <Clock className="h-4 w-4 animate-spin text-[#087F65]" />
                <span>
                  {language === 'bn'
                    ? 'Gemini থেকে উত্তর আনা হচ্ছে...'
                    : 'Waiting for Gemini response...'}
                </span>
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Honest sanitized Gemini error box — never fakes AI output */}
      {lastError && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950 space-y-2.5"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-700" />
            <p>{getJiggashaErrorMessage(lastError.code, language)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {lastError.draft && !isOffline && (
              <Button size="sm" variant="secondary" onClick={() => void sendMessage(lastError.draft)}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t('retry', language)}</span>
              </Button>
            )}
            {!isOffline && (
              <Button size="sm" variant="soft" onClick={() => setConsentOpen(true)}>
                <Headphones className="h-3.5 w-3.5" />
                <span>{t('talkToHuman', language)}</span>
              </Button>
            )}
            <a
              href="tel:16263"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#DC2626] px-3 text-xs font-bold text-white"
            >
              <Phone className="h-3.5 w-3.5" />
              <span>{t('call16263', language)}</span>
            </a>
          </div>
        </div>
      )}

      {/* Composer + Consent Notice */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="sticky bottom-[66px] z-20 min-w-0 max-w-full rounded-2xl border border-[#DCE6E3] bg-white p-3 shadow-sm md:static space-y-2.5"
      >
        {isOffline ? (
          <div className="flex items-center justify-between gap-2 px-1 py-1 text-xs text-amber-950">
            <span className="inline-flex items-center gap-1.5">
              <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
              {language === 'bn'
                ? 'অফলাইনে নতুন প্রশ্ন পাঠানো যায় না — জরুরি প্রয়োজনে ১৬২৬৩ কল করুন।'
                : 'Offline — new chat requires internet. Call 16263 for urgent help.'}
            </span>
          </div>
        ) : (
          <>
            <label className="flex items-start gap-2 text-xs text-[#4A635E] cursor-pointer">
              <input
                type="checkbox"
                checked={aiConsentGiven}
                onChange={(e) => setAiConsentGiven(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#087F65]"
              />
              <span className="min-w-0 break-words">
                {language === 'bn'
                  ? 'আমার লেখা প্রশ্নটি Gemini AI সেবায় পাঠাতে সম্মতি দিচ্ছি। ব্যক্তিগত নাম, ফোন, NID বা রিপোর্ট লিখবেন না।'
                  : 'I consent to sending my question to the Gemini AI service. Do not enter name, phone, NID, or private reports.'}
              </span>
            </label>
            <div className="flex min-w-0 w-full items-center gap-2">
              <input
                type="text"
                size={1}
                value={input}
                maxLength={800}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t('jiggashaPlaceholder', language)}
                aria-label={t('jiggashaPlaceholder', language)}
                className="min-h-[48px] min-w-0 w-full flex-1 rounded-xl border border-[#CBD9D5] bg-[#F6F8F7] px-3 text-[15px] text-[#102A26] placeholder:text-[#6B827D] focus:border-[#087F65] focus:bg-white"
              />
              {isSending ? (
                <Button
                  key="jiggasha-cancel"
                  type="button"
                  variant="danger"
                  onClick={handleStopSending}
                  aria-label={t('cancel', language)}
                  className="shrink-0 whitespace-nowrap px-3 sm:px-4"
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
                  className="shrink-0 whitespace-nowrap px-3 sm:px-4"
                >
                  <Send className="h-4.5 w-4.5 shrink-0" />
                  <span>{t('send', language)}</span>
                </Button>
              )}
            </div>
          </>
        )}
      </form>

      <p className="text-xs text-[#4A635E]">
        {user
          ? language === 'bn'
            ? 'নিবন্ধিত অ্যাকাউন্টের আলোচনা এই ব্রাউজারে কেবল আপনার অ্যাকাউন্টের অধীনে সংরক্ষিত থাকে। প্রতিনিধি হ্যান্ডঅফ অংশটি সিমুলেটেড।'
            : 'Saved locally under your account only. Human operator handoff is simulated for demonstration.'
          : language === 'bn'
          ? 'অতিথি আলোচনা কেবল এই সেশনে থাকবে এবং লগআউট/রিফ্রেশে সংরক্ষিত হয় না।'
          : 'Guest chats remain in active session memory only.'}
      </p>

      {/* Consent Handoff Sheet (CHAT-02) */}
      <BottomSheet
        open={consentOpen}
        onClose={() => setConsentOpen(false)}
        title={t('talkToHuman', language)}
      >
        <div className="space-y-4 text-sm">
          <div className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50 p-3.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#087F65]" />
            <p className="text-[#102A26]">
              {language === 'bn'
                ? 'আপনার অনুমতিতে সাম্প্রতিক প্রশ্নটি একজন প্রতিনিধির কাছে পাঠানোর ডেমো দেখানো হবে (আসল কল সেন্টার সংযোগ নয়)।'
                : 'With your consent, your recent question context is passed to a simulated demonstration representative (not a live operator).'}
            </p>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[#4A635E] cursor-pointer">
            <input
              type="checkbox"
              checked={simulateFailure}
              onChange={(e) => setSimulateFailure(e.target.checked)}
              className="h-4 w-4 accent-[#087F65]"
            />
            <span>
              {language === 'bn'
                ? 'ডেমো: স্থানান্তর ব্যর্থতা ও পুনরায় চেষ্টা পরীক্ষা করুন'
                : 'Demo: simulate transfer failure & retry state'}
            </span>
          </label>

          <div className="flex gap-2">
            <Button variant="secondary" fullWidth onClick={() => setConsentOpen(false)}>
              {t('cancel', language)}
            </Button>
            <Button fullWidth onClick={() => startEscalation(false)}>
              {language === 'bn' ? 'অনুমতি দিয়ে পাঠান' : 'Consent & transfer'}
            </Button>
          </div>
        </div>
      </BottomSheet>

      {/* Registered User Conversation History Sheet (CHAT-05) */}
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
                : 'Conversations will appear here after you start chatting.'
            }
          />
        ) : (
          <div className="space-y-2">
            {conversations.map((conv) => (
              <div
                key={conv.id}
                className={`flex items-center gap-2 rounded-xl border p-3 ${
                  conv.id === activeConversationId
                    ? 'border-[#087F65] bg-[#E6F4F0]/60'
                    : 'border-[#DCE6E3] bg-white'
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
                    <div className="font-bold text-sm text-[#102A26] truncate">{conv.title}</div>
                    <div className="text-xs text-[#4A635E]">
                      {lifecycleLabel(conv.lifecycle)}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#087F65]" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteConversation(conv.id)}
                  aria-label={t('delete', language)}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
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
