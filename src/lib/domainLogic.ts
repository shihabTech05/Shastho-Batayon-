import type {
  DirectoryItem,
  ExtractedField,
  LocationSelection,
  ModuleId,
  SearchCategory,
  ShareSession,
  SyncQueueItem,
  UserProfile,
} from '../types';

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
  const q = opts.query.trim().toLowerCase();

  let list = items.filter((item) => {
    if (opts.category !== 'all' && item.category !== opts.category) return false;
    if (opts.location.divisionId && item.divisionId !== opts.location.divisionId) return false;
    if (opts.location.districtId && item.districtId !== opts.location.districtId) return false;
    if (opts.location.upazilaId && item.upazilaId !== opts.location.upazilaId) return false;
    if (!q) return true;

    const haystacks = [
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
      ...(item.services?.flatMap((s) => [s.bn, s.en]) || []),
      ...(item.diseaseKeywords || []),
    ]
      .join(' ')
      .toLowerCase();

    // Direct match or simple space-separated token match
    if (haystacks.includes(q)) return true;
    const tokens = q.split(/\s+/).filter(Boolean);
    return tokens.every((tok) => haystacks.includes(tok));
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
 * REC-02: Deterministic extraction for known sample fixtures only.
 * Unknown uploads retain the exact original and return needs_review with NO fabricated values.
 */
export function extractReportFixture(
  sampleKey: 'cbc' | 'sugar' | 'prescription' | 'unknown' | undefined,
  fileName: string
): {
  status: 'confirmed' | 'needs_review';
  documentType: string;
  provider: string;
  extractionSource: 'ai_sample_fixture' | 'none';
  fields: ExtractedField[];
  uncertaintyNote?: { bn: string; en: string };
} {
  const lower = fileName.toLowerCase();
  const resolvedKey =
    sampleKey ||
    (lower.includes('cbc')
      ? 'cbc'
      : lower.includes('sugar') || lower.includes('glucose')
      ? 'sugar'
      : lower.includes('rx') || lower.includes('prescription')
      ? 'prescription'
      : 'unknown');

  if (resolvedKey === 'cbc') {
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

  if (resolvedKey === 'sugar') {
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

  if (resolvedKey === 'prescription') {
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
      bn: 'এই ফাইলটির জন্য স্বয়ংক্রিয় কোনো তথ্য তৈরি করা হয়নি। মূল ফাইলটি নিরাপদে সংরক্ষিত আছে — প্রয়োজনে নিজে তথ্য যোগ করুন।',
      en: 'No values were fabricated for this file. Your exact original is preserved — you may enter details manually if needed.',
    },
  };
}

/**
 * SHARE-03: Validate opaque QR session & separate citizen-held code.
 */
export function validateShareCodeAttempt(
  session: ShareSession | undefined,
  enteredCode: string,
  now = new Date()
): 'valid' | 'not_found' | 'revoked' | 'expired' | 'wrong_code' {
  if (!session) return 'not_found';
  if (session.status === 'revoked') return 'revoked';
  if (session.status === 'expired' || new Date(session.expiresAt).getTime() <= now.getTime()) {
    return 'expired';
  }
  const normalized = enteredCode.replace(/[০-৯]/g, (c) => String('০১২৩৪৫৬৭৮৯'.indexOf(c))).trim();
  if (normalized !== session.code) return 'wrong_code';
  return 'valid';
}

/**
 * Calculate pregnancy week & trimester from EDD (40 weeks = 280 days).
 */
export function computePregnancyProgress(
  eddIso: string,
  now = new Date()
): { weeks: number; daysRemaining: number; trimester: 1 | 2 | 3 } | null {
  const edd = new Date(`${eddIso}T00:00:00`);
  if (Number.isNaN(edd.getTime())) return null;
  const diffDays = Math.ceil((edd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const elapsedDays = Math.max(0, Math.min(280, 280 - diffDays));
  const weeks = Math.floor(elapsedDays / 7);
  const trimester: 1 | 2 | 3 = weeks < 13 ? 1 : weeks < 27 ? 2 : 3;
  return { weeks, daysRemaining: Math.max(0, diffDays), trimester };
}

/**
 * Predict next period start date (estimate only, not diagnosis/contraception).
 */
export function estimateNextPeriodDate(lastStartIso: string, cycleLength: number): string | null {
  const d = new Date(`${lastStartIso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const len = Math.max(20, Math.min(45, Math.round(cycleLength || 28)));
  d.setDate(d.getDate() + len);
  return d.toISOString().slice(0, 10);
}

/**
 * OFF-03: Deduplicate sync queue by entityType + entityId keeping latest entry.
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
        q.status === 'pending'
      )
  );
  return [item, ...filtered];
}
