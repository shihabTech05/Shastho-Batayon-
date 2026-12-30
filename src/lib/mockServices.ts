import { DEMO_OTP, DEMO_REGISTERED_ACCOUNTS, PRIOR_CALLER_FIXTURES } from '../data/fixtures';
import type { ChatMessage, Language, SearchCategory, UserProfile } from '../types';
import { normalizeBdMobile, normalizeOtp } from './validation';

/**
 * Deterministic mock repository adapters — designed so real backends can replace them
 * later without changing UI components.
 */

export const authAdapter = {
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
  'chest pain', 'heart attack', 'can\'t breathe', 'not breathing', 'bleeding heavily',
  'unconscious', 'stroke', 'convulsion', 'seizure', 'accident', 'poison',
  'বুক ব্যথা', 'শ্বাসকষ্ট', 'অজ্ঞান', 'রক্তপাত', 'খিঁচুনি', 'দুর্ঘটনা', 'বিষ', 'হার্ট অ্যাটাক',
];

export const jiggashaAdapter = {
  generateReply(input: string, lang: Language): AiReplyResult {
    const q = input.toLowerCase();
    const now = new Date().toISOString();

    const makeMsg = (
      text: string,
      opts?: {
        source?: { bn: string; en: string };
        link?: { label: { bn: string; en: string }; route: 'search' | 'feed'; searchCategory?: SearchCategory };
        isEmergency?: boolean;
        canEscalate?: boolean;
      }
    ): ChatMessage => ({
      id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'ai',
      text,
      timestamp: now,
      sourceLabel: opts?.source,
      sourceLink: opts?.link,
      isEmergency: opts?.isEmergency,
      canEscalate: opts?.canEscalate,
    });

    if (EMERGENCY_TERMS.some((term) => q.includes(term))) {
      return {
        isEmergency: true,
        suggestEscalate: true,
        message: makeMsg(
          lang === 'bn'
            ? 'সতর্কতা: আপনার বর্ণিত লক্ষণগুলো জরুরি হতে পারে। চ্যাটের উত্তরের অপেক্ষা না করে দ্রুত ১৬২৬৩ নম্বরে কল করুন অথবা নিকটতম সরকারি হাসপাতালের জরুরি বিভাগে যান।'
            : 'Urgent notice: The symptoms you mentioned may require immediate medical care. Do not wait in chat — call 16263 or go to the nearest government hospital emergency department.',
          {
            source: { bn: 'জরুরি নিরাপত্তা নির্দেশিকা', en: 'Emergency Safety Rule' },
            link: { label: { bn: 'অ্যাম্বুলেন্স ও হাসপাতাল দেখুন', en: 'View ambulances & hospitals' }, route: 'search', searchCategory: 'ambulance' },
            isEmergency: true,
            canEscalate: true,
          }
        ),
      };
    }

    if (q.includes('vaccine') || q.includes('টিকা') || q.includes('epi') || q.includes('হাম') || q.includes('measles')) {
      return {
        isEmergency: false,
        suggestEscalate: false,
        message: makeMsg(
          lang === 'bn'
            ? 'শিশু ও প্রাপ্তবয়স্কদের নির্ধারিত সরকারি টিকাদান নিকটস্থ ইপিআই কেন্দ্র বা উপজেলা স্বাস্থ্য কমপ্লেক্সে দেওয়া হয়। টিকা কার্ড সঙ্গে রাখুন। আপনার এলাকায় চলমান টিকাদান নোটিশ স্বাস্থ্য বার্তায় দেখতে পারেন। (নমুনা তথ্য)'
            : 'Scheduled public immunizations are provided at local EPI centres and Upazila Health Complexes. Bring your vaccination card and check Health Feed for local notices. (Sample guidance.)',
          {
            source: { bn: 'ইপিআই নমুনা নির্দেশিকা', en: 'EPI Sample Guide' },
            link: { label: { bn: 'টিকাদান ঘোষণা দেখুন', en: 'View vaccination notices' }, route: 'feed' },
            canEscalate: true,
          }
        ),
      };
    }

    if (q.includes('fever') || q.includes('dengue') || q.includes('জ্বর') || q.includes('ডেঙ্গু')) {
      return {
        isEmergency: false,
        suggestEscalate: false,
        message: makeMsg(
          lang === 'bn'
            ? 'টানা জ্বর হলে প্রচুর পানি ও তরল খাবার নিন এবং বিশ্রামে থাকুন। দুই দিনের বেশি জ্বর থাকলে বা তীব্র মাথাব্যথা/দুর্বলতা হলে সরকারি হাসপাতালে পরীক্ষা করান। আমি রোগ নির্ণয় করতে পারি না — নিকটস্থ হাসপাতাল বা ডাক্তার খুঁজে দিই? (নমুনা তথ্য)'
            : 'For fever, rest and drink plenty of safe fluids. If fever lasts over two days or comes with severe headache or weakness, visit a government hospital for evaluation. I cannot diagnose conditions. (Sample guidance.)',
          {
            source: { bn: 'স্বাস্থ্য অধিদপ্তর নির্দেশিকা (নমুনা)', en: 'DGHS Sample Guidance' },
            link: { label: { bn: 'জ্বরের জন্য ডাক্তার খুঁজুন', en: 'Find doctors for fever' }, route: 'search', searchCategory: 'doctor' },
            canEscalate: true,
          }
        ),
      };
    }

    if (q.includes('medicine') || q.includes('pharmacy') || q.includes('ওষুধ') || q.includes('বিনামূল্যে') || q.includes('ors')) {
      return {
        isEmergency: false,
        suggestEscalate: false,
        message: makeMsg(
          lang === 'bn'
            ? 'সরকারি অনুমোদিত ফ্রি ওষুধ কেন্দ্র ও কমিউনিটি ক্লিনিক থেকে তালিকাভুক্ত প্রাথমিক ওষুধ বিনামূল্যে পাওয়া যায় (মজুদ সাপেক্ষে)। অনুসন্ধান ট্যাবে গিয়ে কাছাকাছি কেন্দ্র দেখুন।'
            : 'Essential listed medicines are available free at government-sanctioned medicine centres and community clinics (subject to stock). Use the Search tab to locate centres near you.',
          {
            source: { bn: 'সরকারি ওষুধ কেন্দ্র নির্দেশিকা (নমুনা)', en: 'Govt Medicine Centre Guide (Sample)' },
            link: { label: { bn: 'ফ্রি ওষুধ কেন্দ্র খুঁজুন', en: 'Find free medicine centres' }, route: 'search', searchCategory: 'pharmacy' },
            canEscalate: true,
          }
        ),
      };
    }

    // Uncertain / low-confidence path -> trigger human escalation cleanly! (CHAT-02)
    return {
      isEmergency: false,
      suggestEscalate: true,
      message: makeMsg(
        lang === 'bn'
          ? 'এই প্রশ্নটির নির্ভরযোগ্য উত্তর আমার অনুমোদিত তথ্যভান্ডারে নেই। আপনার অনুমতি থাকলে আপনার প্রশ্নসহ আমাদের একজন প্রতিনিধির কাছে পাঠিয়ে দিতে পারি — আপনাকে আবার লিখতে হবে না।'
          : 'I do not have a reliable approved answer for this specific question. With your consent, I can transfer this conversation to a representative so you do not have to retype it.',
        {
          source: { bn: 'এআই সীমাবদ্ধতা ও সহায়তা নীতি', en: 'AI Boundary & Escalation Policy' },
          canEscalate: true,
        }
      ),
    };
  },

  generateSimulatedHumanReply(question: string, lang: Language): ChatMessage {
    return {
      id: `human-${Date.now()}`,
      sender: 'human',
      text:
        lang === 'bn'
          ? `আসসালামু আলাইকুম, আমি স্বাস্থ্য বাতায়নের নমুনা প্রতিনিধি। আপনার প্রশ্ন (“${question.slice(0, 60)}${question.length > 60 ? '...' : ''}”) দেখেছি। বিস্তারিত পরামর্শ ও সরকারি সেবার সঠিক সময়ের জন্য সরাসরি ১৬২৬৩ নম্বরে কল করতে পারেন অথবা নিকটস্থ উপজেলা স্বাস্থ্য কমপ্লেক্সে যোগাযোগ করুন। (এটি একটি সিমুলেটেড প্রতিনিধি উত্তর।)`
          : `Hello, I am a simulated Shastho Batayon representative. I reviewed your question (“${question.slice(0, 60)}${question.length > 60 ? '...' : ''}”). For personalized guidance and live clinic timings, please call 16263 directly or visit your nearest Upazila Health Complex. (Simulated response.)`,
      timestamp: new Date().toISOString(),
      sourceLabel: { bn: 'প্রতিনিধি (সিমুলেটেড)', en: 'Representative (Simulated)' },
    };
  },
};

export function generateOpaqueSessionId(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `sb_qr_${Date.now().toString(36).toUpperCase()}_${rand}`;
}

export function generateSixDigitCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}
