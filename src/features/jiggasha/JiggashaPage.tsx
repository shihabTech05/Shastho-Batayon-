import { useEffect, useMemo, useRef, useState } from 'react';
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
import { jiggashaAdapter } from '../../lib/mockServices';
import type { ChatConversation, ChatLifecycleState, ChatMessage } from '../../types';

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
    openCallModal,
    showToast,
  } = useApp();

  const [input, setInput] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const activeConv = useMemo<ChatConversation | null>(() => {
    if (!activeConversationId) return null;
    return conversations.find((c) => c.id === activeConversationId) || null;
  }, [activeConversationId, conversations]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeConv?.messages.length]);

  const lifecycleLabel = (state: ChatLifecycleState): string => {
    const map: Record<ChatLifecycleState, { bn: string; en: string }> = {
      new: { bn: 'নতুন আলোচনা', en: 'New conversation' },
      ai_responding: { bn: 'এআই উত্তর প্রস্তুত করছে...', en: 'AI responding...' },
      human_requested: { bn: 'প্রতিনিধির সহায়তা চাওয়া হয়েছে', en: 'Human help requested' },
      queued: { bn: 'প্রতিনিধির অপেক্ষায় (সারিবদ্ধ)', en: 'Queued for representative' },
      assigned: { bn: 'প্রতিনিধি যুক্ত হয়েছেন', en: 'Representative assigned' },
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
          'আমার রিপোর্টের জটিল প্রশ্ন আছে',
        ]
      : [
          'When should I go to hospital for fever?',
          'Where can children get routine vaccines?',
          'Where are free government medicines?',
          'I have chest pain and breathing trouble',
          'I need help with a specific policy question',
        ];

  const ensureConversation = (firstQuestion: string): ChatConversation => {
    if (activeConv && activeConv.lifecycle !== 'closed') return activeConv;
    const now = new Date().toISOString();
    const conv: ChatConversation = {
      id: `chat-${Date.now()}`,
      title: firstQuestion.slice(0, 38),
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

  const sendMessage = (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text) return;
    if (isOffline) {
      showToast(
        language === 'bn'
          ? 'অফলাইনে নতুন বার্তা পাঠানো যাবে না — পুরোনো আলোচনা দেখা যাবে'
          : 'Cannot send new messages while offline — saved history stays readable',
        'warning'
      );
      return;
    }

    const conv = ensureConversation(text);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toISOString(),
    };

    setInput('');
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

    window.setTimeout(() => {
      const reply = jiggashaAdapter.generateReply(text, language);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conv.id
            ? {
                ...c,
                lifecycle: 'response_received',
                updatedAt: reply.message.timestamp,
                messages: [...c.messages, reply.message],
              }
            : c
        )
      );
    }, 450);
  };

  const startEscalation = (forceFail = false) => {
    if (isOffline) {
      showToast(
        language === 'bn' ? 'অফলাইনে প্রতিনিধির সাথে যুক্ত হওয়া যাবে না' : 'Offline — human transfer requires internet',
        'warning'
      );
      return;
    }
    const conv = ensureConversation(
      language === 'bn' ? 'প্রতিনিধির সহায়তা প্রয়োজন' : 'Request human support'
    );
    setConsentOpen(false);
    const sysReq: ChatMessage = {
      id: `sys-${Date.now()}`,
      sender: 'system',
      text:
        language === 'bn'
          ? 'আপনার অনুমতিসহ পূর্ববর্তী প্রশ্নটি একজন প্রতিনিধির কাছে পাঠানো হচ্ছে (নমুনা হ্যান্ডঅফ)...'
          : 'Transferring conversation context with your consent (simulated handoff)...',
      timestamp: new Date().toISOString(),
    };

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

    window.setTimeout(() => {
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
                          ? 'প্রতিনিধির কাছে স্থানান্তর সম্পন্ন হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন অথবা সরাসরি ১৬২৬৩ নম্বরে কল করুন।'
                          : 'Transfer could not be completed. Please retry or call 16263 directly.',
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
        prev.map((c) =>
          c.id === conv.id ? { ...c, lifecycle: 'assigned' } : c
        )
      );

      window.setTimeout(() => {
        const question = conv.lastQuestion || conv.title;
        const humanMsg = jiggashaAdapter.generateSimulatedHumanReply(question, language);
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
    }, 650);
  };

  const handleCloseConversation = () => {
    if (!activeConv) return;
    setConversations((prev) =>
      prev.map((c) => (c.id === activeConv.id ? { ...c, lifecycle: 'closed' } : c))
    );
    showToast(
      language === 'bn' ? 'আলোচনা সমাপ্ত হিসেবে চিহ্নিত হয়েছে' : 'Conversation closed',
      'info'
    );
  };

  const handleNewChat = () => {
    setActiveConversationId(null);
    setInput('');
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

      {/* Active Lifecycle Strip (quiet status line — CHAT-03) */}
      {activeConv && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE6E3] bg-white px-3.5 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#075C4A]">
            {activeConv.lifecycle === 'queued' || activeConv.lifecycle === 'ai_responding' ? (
              <Clock className="h-3.5 w-3.5" />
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
                    ? 'স্বাস্থ্যসেবা ও তথ্য জানতে প্রশ্ন করুন'
                    : 'Ask about health services and guidance'}
                </h2>
                <p className="mt-0.5 text-sm text-[#4A635E]">
                  {language === 'bn'
                    ? 'উত্তর নিশ্চিত না হলে আপনার অনুমতিসহ প্রতিনিধির কাছে পাঠানো হবে। এটি রোগ নির্ণয় বা চিকিৎসার বিকল্প নয়।'
                    : 'If AI cannot answer reliably, we can escalate to a representative with your consent. Not a substitute for clinical diagnosis.'}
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
                    disabled={isOffline}
                    onClick={() => sendMessage(prompt)}
                    className="min-h-[42px] rounded-xl border border-[#DCE6E3] bg-[#F6F8F7] px-3.5 py-2 text-left text-sm font-medium text-[#102A26] hover:border-[#087F65]/60 hover:bg-[#E6F4F0] disabled:opacity-50 cursor-pointer"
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
                      ? 'সরাসরি প্রতিনিধির সহায়তা চান?'
                      : 'Prefer a representative directly?'}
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
                              ? 'প্রতিনিধি'
                              : 'Representative'
                            : 'Jiggasha AI'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-normal">{formatTime(msg.timestamp, language)}</span>
                      </div>
                    )}
                    <p>{msg.text}</p>

                    {msg.isEmergency && (
                      <div className="mt-3">
                        <Button variant="danger" size="sm" onClick={openCallModal}>
                          <Phone className="h-4 w-4" />
                          <span>{t('call16263', language)}</span>
                        </Button>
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
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Composer — always visible above bottom nav on mobile */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="sticky bottom-[66px] z-20 rounded-2xl border border-[#DCE6E3] bg-white p-2.5 shadow-sm md:static"
      >
        {isOffline ? (
          <div className="flex items-center justify-between gap-2 px-2 py-1.5 text-xs text-amber-950">
            <span className="inline-flex items-center gap-1.5">
              <WifiOff className="h-4 w-4 text-amber-700" />
              {language === 'bn'
                ? 'অফলাইনে নতুন প্রশ্ন পাঠানো যায় না — জরুরি প্রয়োজনে ১৬২৬৩ কল করুন।'
                : 'Offline — new chat requires internet. Call 16263 for urgent help.'}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('jiggashaPlaceholder', language)}
              aria-label={t('jiggashaPlaceholder', language)}
              className="min-h-[48px] flex-1 rounded-xl border border-[#CBD9D5] bg-[#F6F8F7] px-3.5 text-[15px] text-[#102A26] placeholder:text-[#6B827D] focus:border-[#087F65] focus:bg-white"
            />
            <Button type="submit" disabled={!input.trim()} aria-label={t('send', language)}>
              <Send className="h-4.5 w-4.5" />
              <span className="hidden sm:inline">{t('send', language)}</span>
            </Button>
          </div>
        )}
      </form>

      <p className="text-xs text-[#4A635E]">
        {user
          ? language === 'bn'
            ? 'নিবন্ধিত ব্যবহারকারী হিসেবে আপনার আলোচনা এই ব্রাউজারে সংরক্ষিত থাকে (নমুনা)।'
            : 'Saved locally in your account conversation history (simulated).'
          : language === 'bn'
          ? 'অতিথি আলোচনা কেবল এই সেশনে থাকবে।'
          : 'Guest chats remain available during the active session.'}
      </p>

      {/* Consent Handoff Modal (CHAT-02) */}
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
                ? 'আপনার অনুমতিতে এই আলোচনার সাম্প্রতিক প্রশ্নটি একজন প্রতিনিধির কাছে পাঠানো হবে — আপনাকে আবার টাইপ করতে হবে না।'
                : 'With your consent, your recent question context will be shared with a representative so you do not need to retype it.'}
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
                ? 'ডেমো: স্থানান্তর ব্যর্থতা ও পুনরায় চেষ্টা অবস্থা পরীক্ষা করুন'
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
              <button
                key={conv.id}
                type="button"
                onClick={() => {
                  setActiveConversationId(conv.id);
                  setHistoryOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left cursor-pointer ${
                  conv.id === activeConversationId
                    ? 'border-[#087F65] bg-[#E6F4F0]/60'
                    : 'border-[#DCE6E3] bg-white hover:bg-[#F6F8F7]'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#102A26] truncate">{conv.title}</div>
                  <div className="text-xs text-[#4A635E]">
                    {lifecycleLabel(conv.lifecycle)}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#087F65]" />
              </button>
            ))}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
