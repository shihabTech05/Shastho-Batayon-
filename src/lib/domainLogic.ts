import type {
  DirectoryItem,
  ExtractedField,
  FeedItem,
  LocationSelection,
  ModuleId,
  SearchCategory,
  ShareSession,
  SyncQueueItem,
  UserProfile,
} from '../types';
import { addDaysIso, diffDaysIso, isValidRealDateIso, localTodayIso } from './dates';

/**
 * Compute simulated distance in km on the 0–1000 schematic coordinate space.
 * Explicitly labeled as synthetic/simulated in the UI.
 */
export function computeSchematicDistanceKm(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): number {
  const dx = toX - fromX;
  const dy = toY - fromY;
  // ~0.48 km per schematic unit across Bangladesh's ~480km span
  return Math.max(0.4, Math.round(Math.hypot(dx, dy) * 0.48 * 10) / 10);
}

// Bilingual disease / symptom / service synonyms for unified search (SRCH-02)
const SEARCH_SYNONYM_GROUPS: string[][] = [
  ['fever', 'dengue', 'জ্বর', 'ডেঙ্গু', 'jor', 'medicine', 'মেডিসিন'],
  ['child', 'baby', 'kid', 'শিশু', 'বাচ্চা', 'shishu', 'pediatric', 'পেডিয়াট্রিক', 'হাম', 'measles'],
  ['pregnancy', 'pregnant', 'গর্ভ', 'প্রসূতি', 'মা', 'মাতৃ', 'gynae', 'obstetric', 'delivery'],
  ['heart', 'chest', 'হৃদ', 'হার্ট', 'বুক', 'cardio', 'কার্ডিও'],
  ['vaccine', 'vaccination', 'টিকা', 'টীকাদান', 'epi', 'ইপিআই', 'হাম', 'পোলিও'],
  ['pharmacy', 'medicine', 'drug', 'ওষুধ', 'ঔষধ', 'ফ্রি ওষুধ', 'বিনামূল্যে', 'কমিউনিটি ক্লিনিক', 'oshudh'],
  ['ambulance', 'emergency', 'অ্যাম্বুলেন্স', 'এম্বুলেন্স', 'জরুরি', 'accident', 'দুর্ঘটনা'],
  ['hospital', 'clinic', 'হাসপাতাল', 'ক্লিনিক', 'মেডিকেল', 'স্বাস্থ্য কমপ্লেক্স', 'hospital'],
  ['doctor', 'physician', 'ডাক্তার', 'চিকিৎসক', 'বিশেষজ্ঞ', 'daktar'],
];

function expandQueryTokens(rawQuery: string): string[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  const rawTokens = q.split(/\s+/).filter(Boolean);
  return rawTokens;
}

function editDistanceAtMost(a: string, b: string, maxDist: number): boolean {
  if (Math.abs(a.length - b.length) > maxDist) return false;
  if (a === b) return true;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    let minRow = curr[0];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < minRow) minRow = curr[j];
    }
    if (minRow > maxDist) return false;
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length] <= maxDist;
}

function tokenMatchesHaystack(token: string, haystack: string, words: string[]): boolean {
  if (haystack.includes(token)) return true;

  // Synonym expansion
  for (const group of SEARCH_SYNONYM_GROUPS) {
    if (group.some((term) => term.toLowerCase() === token || (token.length >= 4 && term.toLowerCase().includes(token)))) {
      if (group.some((syn) => haystack.includes(syn.toLowerCase()))) return true;
    }
  }

  // Gentle typo tolerance for ASCII/Bangla tokens of length >= 4
  if (token.length >= 4) {
    const allowed = token.length >= 7 ? 2 : 1;
    return words.some((w) => w.length >= 4 && editDistanceAtMost(token, w, allowed));
  }
  return false;
}

/**
 * Filter & sort directory records across all 4 categories and bilingual free-text.
 */
export function filterDirectoryItems(
  items: DirectoryItem[],
  opts: {
    category: SearchCategory | 'all';
    query: string;
    location: LocationSelection;
    sortNearestFrom?: { x: number; y: number } | null;
  }
): (DirectoryItem & { simulatedDistanceKm?: number })[] {
  const tokens = expandQueryTokens(opts.query);

  const list = items.filter((item) => {
    if (opts.category !== 'all' && item.category !== opts.category) return false;
    if (opts.location.divisionId && item.divisionId !== opts.location.divisionId) return false;
    if (opts.location.districtId && item.districtId !== opts.location.districtId) return false;
    if (opts.location.upazilaId && item.upazilaId !== opts.location.upazilaId) return false;
    if (tokens.length === 0) return true;

    const haystack = [
      item.name.bn,
      item.name.en,
      item.facilityType.bn,
      item.facilityType.en,
      item.address.bn,
      item.address.en,
      item.specialty?.bn || '',
      item.specialty?.en || '',
      item.hospitalName?.bn || '',
      item.hospitalName?.en || '',
      item.freeMedicineNote?.bn || '',
      item.freeMedicineNote?.en || '',
      item.serviceArea?.bn || '',
      item.serviceArea?.en || '',
      ...(item.services?.flatMap((s) => [s.bn, s.en]) || []),
      ...(item.diseaseKeywords || []),
    ]
      .join(' ')
      .toLowerCase();

    const words = haystack.split(/[\s,./()\-–—:;]+/).filter(Boolean);
    return tokens.every((tok) => tokenMatchesHaystack(tok, haystack, words));
  });

  const withDist = list.map((item) => ({
    ...item,
    simulatedDistanceKm: opts.sortNearestFrom
      ? computeSchematicDistanceKm(
          opts.sortNearestFrom.x,
          opts.sortNearestFrom.y,
          item.mapX,
          item.mapY
        )
      : undefined,
  }));

  if (opts.sortNearestFrom) {
    withDist.sort((a, b) => (a.simulatedDistanceKm ?? 9999) - (b.simulatedDistanceKm ?? 9999));
  }

  return withDist;
}

/**
 * SRCH-02: Unified search also returns matching bilingual public Health Feed notices & guides.
 */
export function searchFeedItems(
  items: FeedItem[],
  opts: {
    query: string;
    location: LocationSelection;
    category: SearchCategory | 'all';
  }
): FeedItem[] {
  const tokens = expandQueryTokens(opts.query);
  if (tokens.length === 0) return [];

  return items.filter((item) => {
    // Allow location-matched or national notices
    if (opts.location.divisionId && item.divisionId && item.divisionId !== opts.location.divisionId) {
      return false;
    }
    if (opts.location.districtId && item.districtId && item.districtId !== opts.location.districtId) {
      return false;
    }
    if (opts.location.upazilaId && item.upazilaId && item.upazilaId !== opts.location.upazilaId) {
      return false;
    }
    if (opts.category !== 'all' && item.relatedSearchCategory && item.relatedSearchCategory !== opts.category) {
      return false;
    }
    const haystack = [
      item.title.bn,
      item.title.en,
      item.summary.bn,
      item.summary.en,
      item.body.bn,
      item.body.en,
      item.category,
      item.source.bn,
      item.source.en,
      item.relatedQuery || '',
    ]
      .join(' ')
      .toLowerCase();
    const words = haystack.split(/[\s,./()\-–—:;]+/).filter(Boolean);
    return tokens.every((tok) => tokenMatchesHaystack(tok, haystack, words));
  });
}

/**
 * DASH-04: Male personal users must never see personal Period Tracker (MOD-02).
 */
export function isModuleApplicableForUser(
  moduleId: ModuleId,
  sex: UserProfile['sex']
): boolean {
  if (moduleId === 'MOD-02' && sex === 'male') return false;
  return true;
}

export function getApplicableModuleIds(sex: UserProfile['sex']): ModuleId[] {
  const all: ModuleId[] = [
    'MOD-01',
    'MOD-02',
    'MOD-03',
    'MOD-04',
    'MOD-05',
    'MOD-06',
    'MOD-07',
  ];
  return all.filter((id) => isModuleApplicableForUser(id, sex));
}

/**
 * REC-02: Deterministic extraction for EXPLICITLY VERIFIED sample fixtures only.
 * Never infers fixture identity from arbitrary filenames like "unverified_CBC_scan.jpg".
 */
export function extractReportFixture(
  verifiedSampleKey: 'cbc' | 'sugar' | 'prescription' | undefined
): {
  status: 'confirmed' | 'needs_review';
  documentType: string;
  provider: string;
  extractionSource: 'ai_sample_fixture' | 'none';
  fields: ExtractedField[];
  uncertaintyNote?: { bn: string; en: string };
} {
  if (verifiedSampleKey === 'cbc') {
    return {
      status: 'confirmed',
      documentType: 'CBC Blood Report',
      provider: 'নমুনা সরকারি ল্যাবরেটরি (Sample)',
      extractionSource: 'ai_sample_fixture',
      fields: [
        { id: 'ex-hb', testName: 'Hemoglobin (Hb)', value: '12.1', unit: 'g/dL', referenceRange: '12.0–15.5', comparableKey: 'hemoglobin', numericValue: 12.1 },
        { id: 'ex-wbc', testName: 'WBC Count', value: '6,800', unit: '/cmm', referenceRange: '4,000–11,000', comparableKey: 'wbc', numericValue: 6800 },
        { id: 'ex-plt', testName: 'Platelets', value: '260,000', unit: '/cmm', referenceRange: '150,000–450,000', comparableKey: 'platelets', numericValue: 260000 },
      ],
    };
  }

  if (verifiedSampleKey === 'sugar') {
    return {
      status: 'confirmed',
      documentType: 'Blood Glucose Report',
      provider: 'নমুনা ডায়াগনস্টিক ইউনিট (Sample)',
      extractionSource: 'ai_sample_fixture',
      fields: [
        { id: 'ex-fbs', testName: 'Fasting Blood Sugar', value: '5.4', unit: 'mmol/L', referenceRange: '3.9–5.6', comparableKey: 'glucose_fasting', numericValue: 5.4 },
        { id: 'ex-pp', testName: '2h Post-Meal Glucose', value: '7.1', unit: 'mmol/L', referenceRange: '< 7.8', comparableKey: 'glucose_pp', numericValue: 7.1 },
      ],
    };
  }

  if (verifiedSampleKey === 'prescription') {
    return {
      status: 'confirmed',
      documentType: 'Prescription / Visit Note',
      provider: 'উপজেলা স্বাস্থ্য কমপ্লেক্স বহির্বিভাগ (Sample)',
      extractionSource: 'ai_sample_fixture',
      fields: [
        { id: 'ex-bp', testName: 'Blood Pressure', value: '120/80', unit: 'mmHg', referenceRange: '< 120/80', comparableKey: 'bp_note' },
        { id: 'ex-temp', testName: 'Body Temperature', value: '98.6', unit: '°F', referenceRange: '97.7–99.5', comparableKey: 'temp_f', numericValue: 98.6 },
      ],
    };
  }

  return {
    status: 'needs_review',
    documentType: 'Uploaded Document (Needs Review)',
    provider: 'অজানা উৎস / Unknown source',
    extractionSource: 'none',
    fields: [],
    uncertaintyNote: {
      bn: 'এই ফাইলটি যাচাইকৃত নমুনা নয়, তাই স্বয়ংক্রিয় কোনো ফলাফল তৈরি করা হয়নি। মূল ফাইলটি নিরাপদে সংরক্ষিত আছে — প্রয়োজনে নিজে তথ্য যোগ করুন।',
      en: 'This file is not a verified sample fixture, so no values were fabricated. Your exact original is preserved — you may enter details manually if needed.',
    },
  };
}

export const MAX_SHARE_CODE_ATTEMPTS = 5;

/**
 * SHARE-03/05: Validate opaque QR session & separate citizen-held code with attempt limit.
 */
export function validateShareCodeAttempt(
  session: ShareSession | undefined,
  enteredCode: string,
  now = new Date()
): 'valid' | 'not_found' | 'revoked' | 'expired' | 'locked' | 'wrong_code' | 'malformed' {
  if (!session) return 'not_found';
  if (session.status === 'revoked') return 'revoked';
  if (session.failedAttempts >= MAX_SHARE_CODE_ATTEMPTS) return 'locked';
  if (session.status === 'expired' || new Date(session.expiresAt).getTime() <= now.getTime()) {
    return 'expired';
  }
  const normalized = enteredCode.replace(/[০-৯]/g, (c) => String('০১২৩৪৫৬৭৮৯'.indexOf(c))).trim();
  if (!/^\d{6}$/.test(normalized)) return 'malformed';
  if (normalized !== session.code) return 'wrong_code';
  return 'valid';
}

/**
 * Calculate pregnancy week & trimester from EDD (40 weeks = 280 days), timezone-independent.
 */
export function computePregnancyProgress(
  eddIso: string,
  now = new Date()
): { weeks: number; daysRemaining: number; trimester: 1 | 2 | 3 } | null {
  if (!isValidRealDateIso(eddIso)) return null;
  const diffDays = diffDaysIso(localTodayIso(now), eddIso);
  if (diffDays === null) return null;
  const elapsedDays = Math.max(0, Math.min(280, 280 - diffDays));
  const weeks = Math.floor(elapsedDays / 7);
  const trimester: 1 | 2 | 3 = weeks < 13 ? 1 : weeks < 27 ? 2 : 3;
  return { weeks, daysRemaining: Math.max(0, diffDays), trimester };
}

/**
 * Predict next period start date (estimate only, not diagnosis/contraception).
 * Pure calendar date arithmetic — identical in UTC, Asia/Dhaka, and all timezones.
 */
export function estimateNextPeriodDate(lastStartIso: string, cycleLength: number): string | null {
  if (!isValidRealDateIso(lastStartIso)) return null;
  const len = Math.max(20, Math.min(45, Math.round(cycleLength || 28)));
  return addDaysIso(lastStartIso, len);
}

/**
 * OFF-03: Deduplicate sync queue by ownerId + personId + entityType + entityId
 * keeping latest pending mutation without clobbering syncing/conflict items.
 */
export function enqueueDeduplicatedSync(
  queue: SyncQueueItem[],
  item: SyncQueueItem
): SyncQueueItem[] {
  const filtered = queue.filter(
    (q) =>
      !(
        q.entityType === item.entityType &&
        q.entityId === item.entityId &&
        (q.ownerId || '') === (item.ownerId || '') &&
        (q.personId || '') === (item.personId || '') &&
        q.status === 'pending'
      )
  );
  return [item, ...filtered];
}
