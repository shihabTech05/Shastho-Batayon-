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

export type JiggashaProviderStatus =
  | 'checking'
  | 'gemini_ready'
  | 'unconfigured'
  | 'static_guide'
  | 'offline';

export async function probeJiggashaAvailability(
  signal?: AbortSignal
): Promise<JiggashaProviderStatus> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'offline';
  }
  try {
    const response = await fetch('./api/health', {
      method: 'GET',
      cache: 'no-store',
      signal,
    });
    const contentType = response.headers.get('content-type') || '';
    if (
      response.status === 404 ||
      response.status === 405 ||
      response.status === 501 ||
      !contentType.includes('application/json')
    ) {
      return 'static_guide';
    }
    if (!response.ok) {
      return 'unconfigured';
    }
    const data = (await response.json().catch(() => null)) as {
      ok?: boolean;
      chatConfigured?: boolean;
    } | null;
    if (data && data.ok && data.chatConfigured === true) {
      return 'gemini_ready';
    }
    return 'unconfigured';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'checking';
    }
    return 'unconfigured';
  }
}

export interface JiggashaChatAdapter {
  send(
    turns: JiggashaClientTurn[],
    language: Language,
    options?: { signal?: AbortSignal }
  ): Promise<JiggashaClientResponse>;
}

const MAX_SEND_TURNS = 10;
const MAX_SEND_CHARS = 800;

interface GuideMatch {
  answer: { bn: string; en: string };
  needsHuman: boolean;
  urgency: 'normal' | 'urgent';
  suggestedRoute: 'feed' | 'search' | null;
  suggestedSearchCategory: SearchCategory | null;
  sourceLabel: { bn: string; en: string };
}

/**
 * Bilingual public-health knowledge responder used transparently when the app
 * is deployed on a static host (e.g. GitHub Pages) without an Express `/api/jiggasha` backend.
 */
function buildStaticHealthGuideReply(question: string, language: Language): JiggashaClientResult {
  const q = question.toLowerCase();

  let match: GuideMatch;

  if (
    /বুক ব্যথা|বুকে ব্যথা|শ্বাসকষ্ট|শ্বাস নিতে|অজ্ঞান|রক্তপাত|স্ট্রোক|খিঁচুনি|বিষ|দুর্ঘটনা|chest pain|breath|shortness of breath|unconscious|bleeding|stroke|seizure|emergency|accident/i.test(
      q
    )
  ) {
    match = {
      answer: {
        bn: 'এটি জরুরি অবস্থার লক্ষণ হতে পারে। চ্যাটে অপেক্ষা না করে অবিলম্বে নিকটস্থ সরকারি হাসপাতালের জরুরি বিভাগে যান অথবা এখনই ১৬২৬৩ নম্বরে কল করুন। প্রয়োজনে অ্যাম্বুলেন্স সহায়তার জন্য নিচের বাটন ব্যবহার করুন।',
        en: 'These may be urgent warning signs. Do not wait in chat — go to the nearest government hospital emergency department immediately or call 16263 right now. You can also check nearby ambulance services below.',
      },
      needsHuman: true,
      urgency: 'urgent',
      suggestedRoute: 'search',
      suggestedSearchCategory: 'ambulance',
      sourceLabel: { bn: 'জরুরি স্বাস্থ্য সতর্কতা', en: 'Emergency safety notice' },
    };
  } else if (/বিনামূল্যে|ওষুধ|ঔষধ|medicine|pharmacy|clinic|কমিউনিটি ক্লিনিক/i.test(q)) {
    match = {
      answer: {
        bn: 'বাংলাদেশের সরকারি উপজেলা স্বাস্থ্য কমপ্লেক্স, জেলা সদর হাসপাতাল এবং কমিউনিটি ক্লিনিকগুলোতে তালিকাভুক্ত প্রয়োজনীয় ওষুধ বিনামূল্যে সরবরাহ করা হয়। নিকটস্থ কেন্দ্রের ঠিকানা জানতে অনুসন্ধান অংশে "ফ্রি ওষুধ" দেখুন অথবা ১৬২৬৩ নম্বরে কল করুন।',
        en: 'Essential listed medicines are provided free of charge at government Upazila Health Complexes, District Sadar Hospitals, and Community Clinics across Bangladesh. Browse "Free Medicine" in Search for nearby centres or call 16263.',
      },
      needsHuman: false,
      urgency: 'normal',
      suggestedRoute: 'search',
      suggestedSearchCategory: 'pharmacy',
      sourceLabel: { bn: 'স্বাস্থ্য বাতায়ন সেবা নির্দেশিকা', en: 'Shastho Batayon service guide' },
    };
  } else if (/টিকা|টীকা|ইপিআই|হাম|রুবেলা|vaccine|vaccination|epi|immunization|bcg|mr/i.test(q)) {
    match = {
      answer: {
        bn: 'শিশু (০–১৫ মাস) ও গর্ভবতী নারীদের নিয়মিত ইপিআই টিকা প্রতিটি সরকারি হাসপাতাল, উপজেলা স্বাস্থ্য কমপ্লেক্স ও কমিউনিটি ক্লিনিক কেন্দ্রে বিনামূল্যে দেওয়া হয়। আসার সময় টিকা কার্ড সঙ্গে রাখুন এবং বর্তমান ক্যাম্পেইন সূচি স্বাস্থ্য বার্তায় দেখুন।',
        en: 'Routine EPI vaccines for children (0–15 months) and pregnant women are available free at every government hospital, Upazila Health Complex, and Community Clinic. Bring your vaccination card and check active schedules in Health Feed.',
      },
      needsHuman: false,
      urgency: 'normal',
      suggestedRoute: 'feed',
      suggestedSearchCategory: null,
      sourceLabel: { bn: 'জাতীয় ইপিআই টিকাদান তথ্য', en: 'National EPI vaccination guide' },
    };
  } else if (/জ্বর|ডেঙ্গু|fever|dengue|প্লাটিলেট|রক্ত পরীক্ষা|মশা/i.test(q)) {
    match = {
      answer: {
        bn: 'একটানা জ্বর বা ডেঙ্গু সন্দেহ হলে অবহেলা না করে নিকটস্থ সরকারি হাসপাতালে গিয়ে দ্রুত রক্ত পরীক্ষা (NS1 / CBC) করান এবং পর্যাপ্ত পানি বা ওরস্যালাইন পান করুন। তীব্র পেটব্যথা, বমি বা দুর্বলতা দেখা দিলে সরাসরি জরুরি বিভাগে যান অথবা ১৬২৬৩ নম্বরে পরামর্শ নিন।',
        en: 'For persistent fever or suspected dengue, visit a nearby government hospital promptly for NS1/CBC blood testing and stay hydrated with water or ORS. Seek urgent care or call 16263 immediately if severe abdominal pain, persistent vomiting, or extreme weakness occurs.',
      },
      needsHuman: true,
      urgency: 'normal',
      suggestedRoute: 'search',
      suggestedSearchCategory: 'hospital',
      sourceLabel: { bn: 'সাধারণ স্বাস্থ্য সতর্কতা', en: 'General public health guidance' },
    };
  } else if (/ডাক্তার|চিকিৎসক|পরামর্শ|বিশেষজ্ঞ|doctor|physician|specialist|অ্যাপয়েন্টমেন্ট/i.test(q)) {
    match = {
      answer: {
        bn: 'সরকারি হাসপাতালের বহির্বিভাগে সাধারণ ও বিশেষজ্ঞ চিকিৎসকের সেবা পাওয়া যায়, এবং ১৬২৬৩ নম্বরে কল করে ২৪ ঘণ্টা চিকিৎসকের প্রাথমিক পরামর্শ নেওয়া যায়। আপনি অনুসন্ধান ট্যাবে বিভাগ অনুযায়ী ডাক্তার ও সময়সূচি দেখতে পারেন।',
        en: 'You can consult general and specialist doctors at government hospital outpatient departments, or call 16263 24/7 for phone guidance from a physician. Use the Search tab to browse doctors by division and specialty.',
      },
      needsHuman: false,
      urgency: 'normal',
      suggestedRoute: 'search',
      suggestedSearchCategory: 'doctor',
      sourceLabel: { bn: 'চিকিৎসক ও টেলিহেলথ সেবা', en: 'Doctor & telehealth guidance' },
    };
  } else if (/অ্যাম্বুলেন্স|ambulance|গাড়ি|গাড়ি|জরুরি নম্বর/i.test(q)) {
    match = {
      answer: {
        bn: 'সরকারি হাসপাতালগুলোর জরুরি অ্যাম্বুলেন্স সেবা ও স্থানীয় যোগাযোগ নম্বর অ্যাপের "অ্যাম্বুলেন্স" বিভাগে পাওয়া যাবে। জরুরি সমন্বয়ের জন্য সরাসরি ১৬২৬৩ নম্বরে কল করতে পারেন।',
        en: 'Government hospital ambulance contacts and regional emergency transport listings are available under the Ambulance category in Search. You can also call 16263 directly for 24/7 assistance.',
      },
      needsHuman: true,
      urgency: 'normal',
      suggestedRoute: 'search',
      suggestedSearchCategory: 'ambulance',
      sourceLabel: { bn: 'জরুরি পরিবহন নির্দেশিকা', en: 'Emergency transport guide' },
    };
  } else if (/গর্ভ|মা|প্রসব|pregnan|maternal|anc|আয়রন/i.test(q)) {
    match = {
      answer: {
        bn: 'গর্ভাবস্থায় অন্তত ৪টি নিয়মিত প্রসব-পূর্ব চেকআপ (ANC) এবং চিকিৎসকের পরামর্শ অনুযায়ী আয়রন-ফলিক অ্যাসিড গ্রহণ খুবই জরুরি। প্রসবজনিত কোনো বিপদ চিহ্ন (রক্তপাত, প্রচণ্ড মাথাব্যথা বা ঝাপসা দেখা) দেখা দিলে দেরি না করে হাসপাতালে যান অথবা ১৬২৬৩ নম্বরে কল করুন।',
        en: 'At least 4 routine antenatal checkups (ANC) and recommended iron-folate supplements are essential during pregnancy. If any danger signs appear (bleeding, severe headache, blurred vision), go to a hospital immediately or call 16263.',
      },
      needsHuman: true,
      urgency: 'normal',
      suggestedRoute: 'search',
      suggestedSearchCategory: 'hospital',
      sourceLabel: { bn: 'মাতৃস্বাস্থ্য নির্দেশিকা', en: 'Maternal health guidance' },
    };
  } else if (/ডায়রিয়া|পানি|হাত ধো|diarrhea|ors|ওরস্যালাইন|water/i.test(q)) {
    match = {
      answer: {
        bn: 'ডায়রিয়া প্রতিরোধে সবসময় ফোটানো বা নিরাপদ পানি পান করুন এবং খাবার ও টয়লেটের পর সাবান দিয়ে অন্তত ২০ সেকেন্ড হাত ধুয়ে নিন। ডায়রিয়া হলে প্রতিবার পাতলা পায়খানার পর খাবার স্যালাইন (ORS) পান করুন; অবস্থা গুরুতর হলে নিকটস্থ সরকারি হাসপাতালে যান।',
        en: 'Prevent diarrhea by drinking boiled or safe water and washing hands with soap for 20 seconds before meals and after toilet use. Take Oral Rehydration Solution (ORS) after loose stools, and visit a government hospital promptly if dehydration worsens.',
      },
      needsHuman: false,
      urgency: 'normal',
      suggestedRoute: 'feed',
      suggestedSearchCategory: null,
      sourceLabel: { bn: 'নিরাপদ পানি ও হাইজিন নির্দেশিকা', en: 'Safe water & hygiene guidance' },
    };
  } else if (/রক্তচাপ|প্রেশার|ডায়াবেটিস|blood pressure|diabetes|sugar|bp/i.test(q)) {
    match = {
      answer: {
        bn: 'উপজেলা স্বাস্থ্য কমপ্লেক্স ও নির্ধারিত কমিউনিটি ক্লিনিকগুলোতে এনসিডি (NCD) কর্নারের মাধ্যমে নিয়মিত রক্তচাপ ও ব্লাড সুগার পরীক্ষা করা হয়। সঠিক মূল্যায়ন ও চিকিৎসা পরামর্শের জন্য নিকটস্থ সরকারি হাসপাতালে যোগাযোগ করুন বা ১৬২৬৩-এ কল করুন।',
        en: 'Routine blood pressure and blood glucose screening are available at NCD Corners in government Upazila Health Complexes and designated Community Clinics. Visit a nearby facility or call 16263 for medical guidance.',
      },
      needsHuman: false,
      urgency: 'normal',
      suggestedRoute: 'search',
      suggestedSearchCategory: 'hospital',
      sourceLabel: { bn: 'এনসিডি ও স্ক্রিনিং তথ্য', en: 'NCD & screening guidance' },
    };
  } else {
    match = {
      answer: {
        bn: 'স্বাস্থ্য বাতায়নের মাধ্যমে আপনি সরকারি হাসপাতাল, চিকিৎসক, ফ্রি ওষুধ কেন্দ্র, অ্যাম্বুলেন্স এবং ইপিআই টিকার তথ্য সহজেই খুঁজে পেতে পারেন। ব্যক্তিগত উপসর্গ, ওষুধ বা সরাসরি চিকিৎসকের পরামর্শের জন্য ২৪ ঘণ্টা ১৬২৬৩ নম্বরে কল করুন অথবা নিচের প্রতিনিধি সহায়তায় যুক্ত হন।',
        en: 'Through Shastho Batayon, you can locate government hospitals, doctors, free medicine centres, ambulances, and EPI vaccination schedules. For personal symptoms or physician consultation, call 16263 anytime (24/7) or request representative help below.',
      },
      needsHuman: true,
      urgency: 'normal',
      suggestedRoute: 'search',
      suggestedSearchCategory: 'hospital',
      sourceLabel: { bn: 'স্বাস্থ্য বাতায়ন ১৬২৬৩ নির্দেশিকা', en: 'Shastho Batayon 16263 guide' },
    };
  }

  const isEmergency = match.urgency === 'urgent';
  const sourceLink =
    match.suggestedRoute === 'search'
      ? {
          label:
            match.suggestedSearchCategory === 'ambulance'
              ? { bn: 'অ্যাম্বুলেন্স ও হাসপাতাল দেখুন', en: 'View ambulances & hospitals' }
              : match.suggestedSearchCategory === 'doctor'
              ? { bn: 'সংশ্লিষ্ট ডাক্তার খুঁজুন', en: 'Find relevant doctors' }
              : match.suggestedSearchCategory === 'pharmacy'
              ? { bn: 'ফ্রি ওষুধ কেন্দ্র খুঁজুন', en: 'Find free medicine centres' }
              : { bn: 'সরকারি হাসপাতাল খুঁজুন', en: 'Find government hospitals' },
          route: 'search' as const,
          searchCategory: match.suggestedSearchCategory || 'hospital',
        }
      : match.suggestedRoute === 'feed'
      ? {
          label: { bn: 'স্বাস্থ্য বার্তা ও টিকা নোটিশ দেখুন', en: 'View Health Feed & notices' },
          route: 'feed' as const,
        }
      : undefined;

  return {
    ok: true,
    message: {
      id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'ai',
      text: match.answer[language],
      timestamp: new Date().toISOString(),
      sourceLabel: {
        bn: `সেবা নির্দেশিকা (স্ট্যাটিক গাইড — লাইভ AI নয়) · ${match.sourceLabel.bn}`,
        en: `Service Guide (Static — not live AI) · ${match.sourceLabel.en}`,
      },
      sourceLink,
      isEmergency,
      canEscalate: match.needsHuman || isEmergency,
    },
    suggestEscalate: match.needsHuman || isEmergency,
    isEmergency,
    model: 'shastho-batayon-guide',
  };
}

export const geminiJiggashaClient: JiggashaChatAdapter = {
  async send(turns, language, options) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: false, code: 'OFFLINE' };
    }

    const sanitizedTurns = turns
      .slice(-MAX_SEND_TURNS)
      .map((t) => ({ role: t.role, text: t.text.trim().slice(0, MAX_SEND_CHARS) }))
      .filter((t) => t.text.length > 0);

    if (sanitizedTurns.length === 0 || sanitizedTurns[sanitizedTurns.length - 1].role !== 'user') {
      return { ok: false, code: 'INVALID_REQUEST' };
    }

    const latestUserQuestion = sanitizedTurns[sanitizedTurns.length - 1].text;

    try {
      const response = await fetch('./api/jiggasha', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          messages: sanitizedTurns,
        }),
        signal: options?.signal,
      });

      const contentType = response.headers.get('content-type') || '';
      const isStaticHostMissingApi =
        response.status === 404 ||
        response.status === 405 ||
        response.status === 501 ||
        (!contentType.includes('application/json') && !response.ok);

      if (isStaticHostMissingApi) {
        return buildStaticHealthGuideReply(latestUserQuestion, language);
      }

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
        sourceLabel: {
          bn: `জিজ্ঞাসা AI (Gemini) · ${reply.sourceLabel}`,
          en: `Jiggasha AI (Gemini) · ${reply.sourceLabel}`,
        },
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
      bn: 'বার্তাটি পাঠানো যায়নি। অনুগ্রহ করে সংক্ষিপ্ত প্রশ্ন লিখুন।',
      en: 'Could not send message. Please enter a short question.',
    },
    RATE_LIMITED: {
      bn: 'অনেকগুলো অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে এক মিনিট অপেক্ষা করে আবার চেষ্টা করুন।',
      en: 'Too many requests right now. Please wait a minute and try again.',
    },
    MISSING_KEY: {
      bn: 'সার্ভারে Gemini চ্যাট কী সেট করা হয়নি। এখন সরাসরি প্রতিনিধি সহায়তা বা ১৬২৬৩ ব্যবহার করুন।',
      en: 'Gemini chat key is not configured on the server yet. You can request human help or call 16263.',
    },
    AUTH_ERROR: {
      bn: 'AI সেবায় অনুমোদন পাওয়া যায়নি। অনুগ্রহ করে প্রতিনিধি সহায়তা বা ১৬২৬৩ ব্যবহার করুন।',
      en: 'AI service authorization failed. Please try human help or call 16263.',
    },
    MODEL_NOT_FOUND: {
      bn: 'নির্ধারিত AI মডেলটি এখন পাওয়া যাচ্ছে না। অনুগ্রহ করে প্রতিনিধি সহায়তা বা ১৬২৬৩ ব্যবহার করুন।',
      en: 'The configured AI model is currently unavailable. Please try human help or call 16263.',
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
