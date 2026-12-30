import { DEMO_OTP, DEMO_REGISTERED_ACCOUNTS, PRIOR_CALLER_FIXTURES } from '../data/fixtures';
import type { ChatMessage, Language, SearchCategory, UserProfile } from '../types';
import { normalizeBdMobile, normalizeOtp } from './validation';

/**
 * Deterministic mock repository adapters for non-chat prototype services.
 * Jiggasha live AI chat uses src/lib/jiggashaClient.ts -> POST /api/jiggasha.
 */

export const OTP_TTL_MS = 180_000; // 3 minutes demo expiry

export interface OtpChallenge {
  id: string;
  mobile: string;
  code: string;
  createdAt: number;
  expiresAt: number;
  used: boolean;
}

export const authAdapter = {
  createOtpChallenge(
    mobileRaw: string,
    nowMs = Date.now()
  ): { ok: true; challenge: OtpChallenge } | { ok: false; error: 'invalid_mobile' } {
    const mobile = normalizeBdMobile(mobileRaw);
    if (!/^01[3-9]\d{8}$/.test(mobile)) {
      return { ok: false, error: 'invalid_mobile' };
    }
    return {
      ok: true,
      challenge: {
        id: `otp-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
        mobile,
        code: DEMO_OTP,
        createdAt: nowMs,
        expiresAt: nowMs + OTP_TTL_MS,
        used: false,
      },
    };
  },

  verifyOtpChallenge(
    challenge: OtpChallenge | null,
    activeChallengeId: string | null,
    codeRaw: string,
    nowMs = Date.now()
  ): { ok: true } | { ok: false; error: 'no_challenge' | 'superseded' | 'expired' | 'invalid_otp' } {
    if (!challenge || challenge.used) return { ok: false, error: 'no_challenge' };
    if (activeChallengeId && challenge.id !== activeChallengeId) {
      return { ok: false, error: 'superseded' };
    }
    if (nowMs >= challenge.expiresAt) return { ok: false, error: 'expired' };
    const normalized = normalizeOtp(codeRaw);
    if (!/^\d{6}$/.test(normalized) || normalized !== challenge.code) {
      return { ok: false, error: 'invalid_otp' };
    }
    return { ok: true };
  },

  requestOtp(mobileRaw: string): { ok: true; mobile: string; demoOtp: string } | { ok: false; error: string } {
    const mobile = normalizeBdMobile(mobileRaw);
    if (!/^01[3-9]\d{8}$/.test(mobile)) {
      return { ok: false, error: 'invalid_mobile' };
    }
    return { ok: true, mobile, demoOtp: DEMO_OTP };
  },

  verifyOtp(codeRaw: string): { ok: true } | { ok: false; error: 'invalid_otp' } {
    return normalizeOtp(codeRaw) === DEMO_OTP
      ? { ok: true }
      : { ok: false, error: 'invalid_otp' };
  },

  findRegisteredAccount(mobileRaw: string, localUsers: UserProfile[]): UserProfile | null {
    const mobile = normalizeBdMobile(mobileRaw);
    return (
      localUsers.find((u) => u.mobile === mobile) ||
      DEMO_REGISTERED_ACCOUNTS[mobile] ||
      null
    );
  },

  lookupPriorCaller(mobileRaw: string):
    | { status: 'matched'; profile: Partial<UserProfile> }
    | { status: 'ambiguous' }
    | { status: 'no_match' } {
    const mobile = normalizeBdMobile(mobileRaw);
    return PRIOR_CALLER_FIXTURES[mobile] || { status: 'no_match' };
  },
};

export interface AiReplyResult {
  message: ChatMessage;
  suggestEscalate: boolean;
  isEmergency: boolean;
}

const EMERGENCY_TERMS = [
  'chest pain', 'heart attack', "can't breathe", 'not breathing', 'bleeding heavily',
  'unconscious', 'stroke', 'convulsion', 'seizure', 'accident', 'poison',
  'বুক ব্যথা', 'শ্বাসকষ্ট', 'অজ্ঞান', 'রক্তপাত', 'খিঁচুনি', 'দুর্ঘটনা', 'বিষ', 'হার্ট অ্যাটাক',
];

/**
 * Explicit deterministic test/simulation adapter.
 * Production Jiggasha AI messages come from Gemini via /api/jiggasha.
 * Only `generateSimulatedHumanReply` is used for the authorized simulated operator handoff.
 */
export const jiggashaSimulationAdapter = {
  generateSimulatedHumanReply(question: string, lang: Language): ChatMessage {
    return {
      id: `human-${Date.now()}`,
      sender: 'human',
      text:
        lang === 'bn'
          ? `আসসালামু আলাইকুম, আমি স্বাস্থ্য বাতায়নের নমুনা প্রতিনিধি। আপনার প্রশ্ন (“${question.slice(0, 60)}${question.length > 60 ? '...' : ''}”) দেখেছি। বিস্তারিত পরামর্শ ও সরকারি সেবার সঠিক সময়ের জন্য সরাসরি ১৬২৬৩ নম্বরে কল করুন অথবা নিকটস্থ উপজেলা স্বাস্থ্য কমপ্লেক্সে যোগাযোগ করুন। (এটি একটি সিমুলেটেড প্রতিনিধি উত্তর।)`
          : `Hello, I am a simulated Shastho Batayon representative. I reviewed your question (“${question.slice(0, 60)}${question.length > 60 ? '...' : ''}”). For personalized guidance and live clinic timings, please call 16263 directly or visit your nearest Upazila Health Complex. (Simulated demonstration response.)`,
      timestamp: new Date().toISOString(),
      sourceLabel: { bn: 'প্রতিনিধি (সিমুলেটেড)', en: 'Representative (Simulated)' },
    };
  },

  /** Test-only deterministic AI response for offline unit tests (never called by JiggashaPage). */
  generateDeterministicTestReply(input: string, lang: Language): AiReplyResult {
    const q = input.toLowerCase();
    const now = new Date().toISOString();
    const isEmergency = EMERGENCY_TERMS.some((term) => q.includes(term));
    return {
      isEmergency,
      suggestEscalate: isEmergency,
      message: {
        id: `test-ai-${Date.now()}`,
        sender: 'ai',
        text: isEmergency
          ? lang === 'bn'
            ? 'সতর্কতা: দ্রুত ১৬২৬৩ নম্বরে কল করুন।'
            : 'Urgent: Call 16263 immediately.'
          : lang === 'bn'
          ? 'নমুনা উত্তর।'
          : 'Sample test response.',
        timestamp: now,
        sourceLabel: { bn: 'টেস্ট অ্যাডাপ্টার', en: 'Test adapter' },
        sourceLink: isEmergency
          ? {
              label: { bn: 'অ্যাম্বুলেন্স দেখুন', en: 'View ambulances' },
              route: 'search',
              searchCategory: 'ambulance' as SearchCategory,
            }
          : undefined,
        isEmergency,
        canEscalate: isEmergency,
      },
    };
  },
};

export function generateOpaqueSessionId(): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `sb_qr_${Date.now().toString(36).toUpperCase()}_${hex}`;
}

export function generateSixDigitCode(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}
