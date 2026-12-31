import type { ChatMessage, Language, SearchCategory } from '../types';

export type JiggashaClientErrorCode =
  | 'OFFLINE'
  | 'ABORTED'
  | 'INVALID_REQUEST'
  | 'RATE_LIMITED'
  | 'MISSING_KEY'
  | 'AUTH_ERROR'
  | 'MODEL_NOT_FOUND'
  | 'QUOTA_EXCEEDED'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'SAFETY_REFUSAL'
  | 'MALFORMED_REPLY'
  | 'UPSTREAM_ERROR';

export interface JiggashaClientTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface JiggashaClientResult {
  ok: true;
  message: ChatMessage;
  suggestEscalate: boolean;
  isEmergency: boolean;
  model: string;
}

export interface JiggashaClientError {
  ok: false;
  code: JiggashaClientErrorCode;
}

export type JiggashaClientResponse = JiggashaClientResult | JiggashaClientError;

export interface JiggashaChatAdapter {
  send(
    turns: JiggashaClientTurn[],
    language: Language,
    options: { consent: boolean; signal?: AbortSignal }
  ): Promise<JiggashaClientResponse>;
}

const MAX_SEND_TURNS = 10;
const MAX_SEND_CHARS = 800;

export const geminiJiggashaClient: JiggashaChatAdapter = {
  async send(turns, language, options) {
    if (!options.consent) {
      return { ok: false, code: 'INVALID_REQUEST' };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { ok: false, code: 'OFFLINE' };
    }

    const sanitizedTurns = turns
      .slice(-MAX_SEND_TURNS)
      .map((t) => ({ role: t.role, text: t.text.trim().slice(0, MAX_SEND_CHARS) }))
      .filter((t) => t.text.length > 0);

    if (sanitizedTurns.length === 0 || sanitizedTurns[sanitizedTurns.length - 1].role !== 'user') {
      return { ok: false, code: 'INVALID_REQUEST' };
    }

    try {
      const response = await fetch('/api/jiggasha', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          consent: true,
          messages: sanitizedTurns,
        }),
        signal: options.signal,
      });

      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        code?: JiggashaClientErrorCode;
        model?: string;
        reply?: {
          answer: string;
          needsHuman: boolean;
          urgency: 'normal' | 'urgent';
          suggestedRoute: 'feed' | 'search' | null;
          suggestedSearchCategory: SearchCategory | null;
          sourceLabel: string;
        };
      } | null;

      if (!response.ok || !data || !data.ok) {
        return { ok: false, code: data?.code || 'UPSTREAM_ERROR' };
      }
      if (!data.reply || typeof data.reply.answer !== 'string' || data.reply.answer.trim().length === 0) {
        return { ok: false, code: 'MALFORMED_REPLY' };
      }

      const { reply } = data;
      const isEmergency = reply.urgency === 'urgent';
      const sourceLink =
        reply.suggestedRoute === 'search'
          ? {
              label:
                reply.suggestedSearchCategory === 'ambulance'
                  ? { bn: 'অ্যাম্বুলেন্স ও হাসপাতাল দেখুন', en: 'View ambulances & hospitals' }
                  : reply.suggestedSearchCategory === 'doctor'
                  ? { bn: 'সংশ্লিষ্ট ডাক্তার খুঁজুন', en: 'Find relevant doctors' }
                  : reply.suggestedSearchCategory === 'pharmacy'
                  ? { bn: 'ফ্রি ওষুধ কেন্দ্র খুঁজুন', en: 'Find free medicine centres' }
                  : { bn: 'সরকারি হাসপাতাল খুঁজুন', en: 'Find government hospitals' },
              route: 'search' as const,
              searchCategory: reply.suggestedSearchCategory || 'hospital',
            }
          : reply.suggestedRoute === 'feed'
          ? {
              label: { bn: 'স্বাস্থ্য বার্তা ও টিকা নোটিশ দেখুন', en: 'View Health Feed & notices' },
              route: 'feed' as const,
            }
          : undefined;

      const message: ChatMessage = {
        id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'ai',
        text: reply.answer,
        timestamp: new Date().toISOString(),
        sourceLabel: { bn: reply.sourceLabel, en: reply.sourceLabel },
        sourceLink,
        isEmergency,
        canEscalate: reply.needsHuman || isEmergency,
      };

      return {
        ok: true,
        message,
        suggestEscalate: reply.needsHuman || isEmergency,
        isEmergency,
        model: data.model || 'gemini',
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { ok: false, code: 'ABORTED' };
      }
      return { ok: false, code: 'NETWORK_ERROR' };
    }
  },
};

export function getJiggashaErrorMessage(
  code: JiggashaClientErrorCode,
  lang: Language
): string {
  const messages: Record<JiggashaClientErrorCode, { bn: string; en: string }> = {
    OFFLINE: {
      bn: 'ইন্টারনেট সংযোগ নেই। অফলাইনে নতুন AI উত্তর পাওয়া যাবে না — সংরক্ষিত আলোচনা দেখতে পারবেন অথবা ১৬২৬৩ নম্বরে কল করতে পারেন।',
      en: 'You are offline. New AI replies are unavailable without internet — you can read saved history or call 16263.',
    },
    ABORTED: {
      bn: 'অনুরোধটি বাতিল করা হয়েছে। আপনার খসড়া নিচে রাখা আছে।',
      en: 'Request cancelled. Your draft is kept below.',
    },
    INVALID_REQUEST: {
      bn: 'বার্তাটি পাঠানো যায়নি। অনুগ্রহ করে সম্মতি দিয়ে সংক্ষিপ্ত প্রশ্ন লিখুন।',
      en: 'Could not send message. Please confirm consent and enter a short question.',
    },
    RATE_LIMITED: {
      bn: 'অনেকগুলো অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে এক মিনিট অপেক্ষা করে আবার চেষ্টা করুন।',
      en: 'Too many requests right now. Please wait a minute and try again.',
    },
    MISSING_KEY: {
      bn: 'সার্ভারে Gemini চ্যাট কী সেট করা হয়নি। এখন সরাসরি প্রতিনিধি সহায়তা (সিমুলেটেড) বা ১৬২৬৩ ব্যবহার করুন।',
      en: 'Gemini chat key is not configured on the server yet. You can request simulated human help or call 16263.',
    },
    AUTH_ERROR: {
      bn: 'AI সেবায় অনুমোদন পাওয়া যায়নি। অনুগ্রহ করে প্রতিনিধি সহায়তা বা ১৬২৬৩ ব্যবহার করুন।',
      en: 'AI service authorization failed. Please try human help (simulated) or call 16263.',
    },
    MODEL_NOT_FOUND: {
      bn: 'নির্ধারিত AI মডেলটি এখন পাওয়া যাচ্ছে না। অনুগ্রহ করে প্রতিনিধি সহায়তা বা ১৬২৬৩ ব্যবহার করুন।',
      en: 'The configured AI model is currently unavailable. Please try human help (simulated) or call 16263.',
    },
    QUOTA_EXCEEDED: {
      bn: 'AI সেবার ব্যবহারের সীমা পূর্ণ হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন অথবা ১৬২৬৩ নম্বরে কল করুন।',
      en: 'AI service quota is currently reached. Please try again later or call 16263.',
    },
    TIMEOUT: {
      bn: 'AI উত্তর আসতে বেশি সময় লাগছে। আবার চেষ্টা করুন অথবা প্রতিনিধি সহায়তার অনুরোধ করুন।',
      en: 'AI response timed out. Please retry or request human help.',
    },
    NETWORK_ERROR: {
      bn: 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি। আপনার প্রশ্নটি খসড়া হিসেবে রাখা হয়েছে।',
      en: 'Could not reach the chat server. Your question has been restored to the box.',
    },
    SAFETY_REFUSAL: {
      bn: 'এই প্রশ্নটির উত্তর AI দিয়ে দেওয়া যাচ্ছে না। অনুগ্রহ করে প্রতিনিধি সহায়তা নিন বা ১৬২৬৩ নম্বরে কল করুন।',
      en: 'This question could not be answered by AI. Please request human help or call 16263.',
    },
    MALFORMED_REPLY: {
      bn: 'অসম্পূর্ণ উত্তর এসেছে। অনুগ্রহ করে আবার চেষ্টা করুন অথবা প্রতিনিধি সহায়তা নিন।',
      en: 'Received an incomplete reply from AI. Please retry or request human help.',
    },
    UPSTREAM_ERROR: {
      bn: 'AI সেবায় সাময়িক সমস্যা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন বা ১৬২৬৩ নম্বরে কল করুন।',
      en: 'The AI service encountered a temporary error. Please retry shortly or call 16263.',
    },
  };
  return messages[code][lang] || messages[code].en;
}
