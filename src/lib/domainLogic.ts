import type {
  ChatConversation,
  DeliveryData,
  DirectoryItem,
  ExtractedField,
  FamilyDependent,
  FamilyInvitation,
  FeedItem,
  Language,
  LocalizedText,
  LocationSelection,
  MedicalReport,
  ModuleId,
  ModuleState,
  PregnancyData,
  ReminderSetting,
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
): {
  weeks: number;
  extraDays: number;
  elapsedDays: number;
  daysRemaining: number;
  weeksRemaining: number;
  trimester: 1 | 2 | 3;
  percentComplete: number;
} | null {
  if (!isValidRealDateIso(eddIso)) return null;
  const diffDays = diffDaysIso(localTodayIso(now), eddIso);
  if (diffDays === null) return null;
  const elapsedDays = Math.max(0, Math.min(280, 280 - diffDays));
  const weeks = Math.floor(elapsedDays / 7);
  const extraDays = elapsedDays % 7;
  const trimester: 1 | 2 | 3 = weeks < 13 ? 1 : weeks < 27 ? 2 : 3;
  const daysRemaining = Math.max(0, diffDays);
  const weeksRemaining = Math.max(0, Math.ceil(daysRemaining / 7));
  const percentComplete = Math.round((elapsedDays / 280) * 100);
  return {
    weeks,
    extraDays,
    elapsedDays,
    daysRemaining,
    weeksRemaining,
    trimester,
    percentComplete,
  };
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
 * OFF-03: Stable deduplication & revision key for a sync queue item.
 * - Independent record operations (vaccine entries, period logs, appointments, measurements,
 *   family members, invitations, reports) keep distinct keys via their record ID.
 * - Append-only actions without an explicit record ID fall back to item.id so two distinct
 *   pending adds never overwrite each other under the same owner/person/module.
 * - Module- or field-level replacement edits coalesce to the latest pending change.
 */
export function getSyncDedupKey(item: SyncQueueItem): string {
  const base = `${item.ownerId || ''}::${item.personId || ''}::${item.entityType}::${item.entityId}`;
  const payload = item.localPayload;
  const action = typeof payload?.action === 'string' ? payload.action : '';
  const recordId =
    payload?.measurementId ??
    payload?.appointmentId ??
    payload?.entryId ??
    payload?.logId ??
    payload?.childId ??
    payload?.reportId ??
    payload?.dependentId ??
    payload?.invitationId ??
    payload?.recordId;

  if (recordId !== undefined && recordId !== null && String(recordId).trim() !== '') {
    return `${base}::rec:${String(recordId).trim()}`;
  }

  if (
    action === 'dependent_vaccine_add' ||
    action === 'vaccine_add' ||
    action === 'vaccine_edit' ||
    action === 'vaccine_toggle' ||
    action === 'vaccine_delete' ||
    action === 'pregnancy_appointment_add' ||
    action === 'child_measurement_add' ||
    action === 'child_profile_add' ||
    action === 'dependent_add' ||
    action === 'invite_send' ||
    action.endsWith('_add')
  ) {
    return `${base}::op:${item.id}`;
  }

  if (action === 'reminder_update') {
    return `${base}::action:reminder_update`;
  }
  if (action === 'toggle_module' || action === 'reorder_modules' || action === 'history_cleared') {
    return `${base}::action:${action}`;
  }

  if (item.fieldKey && item.fieldKey !== 'other') {
    return `${base}::field:${item.fieldKey}`;
  }

  if (action) {
    return `${base}::action:${action}`;
  }

  return `${base}::field:default`;
}

/**
 * OFF-03: Canonical revision-key helper (single source of truth shared by queueSyncChange,
 * resolveConflict, and conflict simulation).
 */
export function getSyncRevisionKey(item: SyncQueueItem): string {
  return getSyncDedupKey(item);
}

/**
 * Legacy pre-Checkpoint-3 revision key format retained ONLY for safe read/migration compatibility.
 */
export function getLegacySyncRevisionKey(item: SyncQueueItem): string {
  return `${item.entityType}:${item.entityId}:${item.personId || ''}`;
}

function isMultiRecordModuleEntity(item: SyncQueueItem): boolean {
  if (item.entityType !== 'module') return false;
  const payload = item.localPayload;
  return Boolean(
    payload?.measurementId ??
      payload?.appointmentId ??
      payload?.entryId ??
      payload?.logId ??
      payload?.childId ??
      payload?.recordId
  );
}

/**
 * OFF-03: Reads the highest saved revision for an item across its canonical key and
 * (when unambiguous) legacy key so saved revisions never reset to 0 after migration.
 */
export function readSyncRevisionForItem(
  revisions: Record<string, number> | undefined,
  item: SyncQueueItem
): number {
  if (!revisions) return 0;
  const canonicalKey = getSyncRevisionKey(item);
  const canonicalRev = revisions[canonicalKey] || 0;
  // Never conflate sibling record entries under MOD-01/MOD-06 with a shared legacy module key
  if (isMultiRecordModuleEntity(item)) {
    return canonicalRev;
  }
  const legacyKey = getLegacySyncRevisionKey(item);
  const legacyRev = revisions[legacyKey] || 0;
  return Math.max(canonicalRev, legacyRev);
}

/**
 * OFF-03: Migrates legacy revision keys (`entityType:entityId:personId`) into canonical keys
 * without resetting revisions or conflating independent sibling records.
 */
export function migrateLegacySyncRevisions(
  revisions: Record<string, number> | undefined,
  queue: SyncQueueItem[]
): Record<string, number> {
  const next: Record<string, number> = { ...(revisions || {}) };
  for (const item of queue) {
    const legacyKey = getLegacySyncRevisionKey(item);
    const legacyRev = next[legacyKey];
    if (!legacyRev || isMultiRecordModuleEntity(item)) continue;
    const canonicalKey = getSyncRevisionKey(item);
    if ((next[canonicalKey] || 0) < legacyRev) {
      next[canonicalKey] = legacyRev;
    }
  }
  // Migrate unambiguous 1:1 profile legacy keys (`profile:<id>:<personId>`) to address field key
  // while keeping legacy keys untouched for safe fallback of other profile fields.
  for (const [key, value] of Object.entries(revisions || {})) {
    if (key.includes('::') || typeof value !== 'number' || value <= 0) continue;
    const parts = key.split(':');
    if (parts.length === 3 && parts[0] === 'profile' && parts[1]) {
      const entityId = parts[1];
      const personId = parts[2];
      const canonicalProfileKey = `${entityId}::${personId}::profile::${entityId}::field:address`;
      if ((next[canonicalProfileKey] || 0) < value) {
        next[canonicalProfileKey] = value;
      }
    }
  }
  return next;
}

const PURE_REPLACEMENT_ACTIONS = new Set([
  'reminder_update',
  'toggle_module',
  'reorder_modules',
  'history_cleared',
]);

const SYNC_META_KEYS = new Set(['operations', 'initialAction', 'latestAction', 'clearedFields']);

function collectExplicitClears(payload: Record<string, unknown>): Set<string> {
  const cleared = new Set<string>();
  if (Array.isArray(payload.clearedFields)) {
    for (const k of payload.clearedFields) {
      if (typeof k === 'string' && k && !SYNC_META_KEYS.has(k)) {
        cleared.add(k);
      }
    }
  }
  for (const key of Object.keys(payload)) {
    if (SYNC_META_KEYS.has(key)) continue;
    const val = payload[key];
    if (val === null || val === undefined) {
      cleared.add(key);
    }
  }
  // Defense-in-depth: a vaccine toggle back to upcoming/missed without a concrete completedDate
  // explicitly clears completedDate even if undefined was stripped by JSON serialization.
  const action = typeof payload.action === 'string' ? payload.action : '';
  const status = typeof payload.status === 'string' ? payload.status : '';
  const hasConcreteCompletedDate =
    typeof payload.completedDate === 'string' && payload.completedDate.trim().length > 0;
  if (
    (action === 'vaccine_toggle' || action === 'dependent_vaccine_toggle') &&
    (status === 'upcoming' || status === 'missed') &&
    !hasConcreteCompletedDate
  ) {
    cleared.add('completedDate');
  }
  return cleared;
}

function normalizeSyncPayloadForStorage(payload: Record<string, unknown>): Record<string, unknown> {
  const cleared = collectExplicitClears(payload);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (SYNC_META_KEYS.has(k)) continue;
    if (cleared.has(k)) {
      out[k] = null;
    } else if (v !== undefined) {
      out[k] = v;
    }
  }
  for (const k of cleared) {
    out[k] = null;
  }
  if (cleared.size > 0) {
    out.clearedFields = Array.from(cleared).sort();
  }
  return out;
}

function extractSyncOperationRecord(item: SyncQueueItem): Record<string, unknown> {
  const payload = item.localPayload || {};
  const normalized = normalizeSyncPayloadForStorage(payload);
  return {
    id: item.id,
    revision: item.revision,
    baseRevision: item.baseRevision,
    createdAt: item.createdAt,
    fieldKey: item.fieldKey,
    ...normalized,
  };
}

/**
 * OFF-03: Hydrate a persisted sync payload onto a visible record shape,
 * converting durable explicit clears (clearedFields / null) into omitted/undefined fields.
 */
export function hydrateSyncRecordState(
  baseRecord: Record<string, unknown> | undefined,
  payload: Record<string, unknown> | undefined
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...(baseRecord || {}) };
  if (!payload) return result;
  const cleared = collectExplicitClears(payload);
  for (const [k, v] of Object.entries(payload)) {
    if (SYNC_META_KEYS.has(k)) continue;
    if (cleared.has(k) || v === null || v === undefined) {
      delete result[k];
    } else {
      result[k] = v;
    }
  }
  for (const k of cleared) {
    delete result[k];
  }
  return result;
}

/**
 * OFF-03: Compose two pending mutations that share the same canonical dedup key.
 * - Preserves creation fields across add -> edit -> toggle sequences.
 * - Durably represents explicit field clears (null + clearedFields) across JSON round-trips.
 * - Preserves both edited fields when editing different fields on the same record.
 * - Preserves durable delete semantics and ordered operation history on add -> delete.
 * - Coalesces true replacements (e.g. same profile field or module toggle) cleanly.
 */
export function composeSameRecordPendingSync(
  prev: SyncQueueItem,
  next: SyncQueueItem
): SyncQueueItem {
  const baseRevision = prev.baseRevision ?? next.baseRevision;
  const revision =
    prev.revision !== undefined || next.revision !== undefined
      ? Math.max(next.revision ?? 0, (prev.revision ?? 0) + (next.revision !== undefined ? 0 : 1))
      : undefined;

  const prevPayload = prev.localPayload;
  const nextPayload = next.localPayload;
  if (!prevPayload || !nextPayload) {
    return {
      ...next,
      baseRevision,
      revision,
    };
  }

  const prevAction = typeof prevPayload.action === 'string' ? prevPayload.action : '';
  const nextAction = typeof nextPayload.action === 'string' ? nextPayload.action : '';
  const isPureReplacement =
    PURE_REPLACEMENT_ACTIONS.has(nextAction) ||
    (prev.entityType === 'profile' &&
      next.entityType === 'profile' &&
      prev.fieldKey === next.fieldKey &&
      !prevAction &&
      !nextAction);

  if (isPureReplacement) {
    return {
      ...next,
      baseRevision,
      revision,
    };
  }

  const initialAction =
    typeof prevPayload.initialAction === 'string'
      ? prevPayload.initialAction
      : prevAction || nextAction;
  const latestAction = nextAction || prevAction;

  const prevOps = Array.isArray(prevPayload.operations)
    ? (prevPayload.operations as Record<string, unknown>[])
    : [extractSyncOperationRecord(prev)];
  const nextOps = [...prevOps, extractSyncOperationRecord(next)];

  const prevCleared = collectExplicitClears(prevPayload);
  const nextCleared = collectExplicitClears(nextPayload);
  const activeCleared = new Set<string>(prevCleared);

  const mergedFields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(prevPayload)) {
    if (SYNC_META_KEYS.has(k)) continue;
    if (prevCleared.has(k)) {
      mergedFields[k] = null;
    } else if (v !== undefined) {
      mergedFields[k] = v;
    }
  }
  for (const [k, v] of Object.entries(nextPayload)) {
    if (SYNC_META_KEYS.has(k)) continue;
    if (nextCleared.has(k)) {
      mergedFields[k] = null;
      activeCleared.add(k);
    } else if (v !== undefined) {
      mergedFields[k] = v;
      activeCleared.delete(k);
    }
  }
  for (const k of nextCleared) {
    mergedFields[k] = null;
    activeCleared.add(k);
  }
  if (activeCleared.size > 0) {
    mergedFields.clearedFields = Array.from(activeCleared).sort();
  }

  mergedFields.initialAction = initialAction;
  mergedFields.latestAction = latestAction;
  mergedFields.operations = nextOps;

  if (latestAction.endsWith('_delete')) {
    mergedFields.action = latestAction;
    mergedFields.deleted = true;
  } else if (initialAction.endsWith('_add')) {
    // Keep creation action + all creation fields intact while applying latest edits/status/clears
    mergedFields.action = initialAction;
    mergedFields.deleted = false;
  } else if (latestAction) {
    mergedFields.action = latestAction;
  }

  return {
    ...next,
    baseRevision,
    revision,
    localPayload: mergedFields,
  };
}

/**
 * OFF-03: Deduplicate and safely compose pending sync queue items by getSyncDedupKey(item),
 * without clobbering independent records, creation fields, or syncing/conflict items.
 */
export function enqueueDeduplicatedSync(
  queue: SyncQueueItem[],
  item: SyncQueueItem
): SyncQueueItem[] {
  const normalizedItem: SyncQueueItem =
    item.localPayload &&
    (collectExplicitClears(item.localPayload).size > 0 ||
      item.localPayload.action === 'vaccine_toggle' ||
      item.localPayload.action === 'dependent_vaccine_toggle')
      ? {
          ...item,
          localPayload: normalizeSyncPayloadForStorage(item.localPayload),
        }
      : item;
  const itemKey = getSyncDedupKey(normalizedItem);
  const existingPending = queue.find(
    (q) => q.status === 'pending' && getSyncDedupKey(q) === itemKey
  );
  const composed = existingPending
    ? composeSameRecordPendingSync(existingPending, normalizedItem)
    : normalizedItem;
  const filtered = queue.filter(
    (q) => !(q.status === 'pending' && getSyncDedupKey(q) === itemKey)
  );
  return [composed, ...filtered];
}

/**
 * OFF-02: Recover sync queue items stranded in 'syncing' after an interrupted reload or crash.
 */
export function normalizeStrandedSyncQueue(queue: SyncQueueItem[]): SyncQueueItem[] {
  return queue.map((item) =>
    item.status === 'syncing' ? { ...item, status: 'pending' as const } : item
  );
}

/**
 * CHAT-04: Bilingual pre-network & offline/failure red-flag urgent health signal detector.
 * Ensures immediate emergency care guidance is NEVER delayed by chat consent, offline state, or API errors.
 */
const URGENT_HEALTH_PATTERNS: RegExp[] = [
  /\b(chest\s*pain|heart\s*attack|cardiac\s*arrest)\b/i,
  /\b(breathing\s*(trouble|difficulty|problem)|cannot\s*breathe|can't\s*breathe|shortness\s*of\s*breath|choking|suffocating)\b/i,
  /\b(unconscious|fainted|not\s*waking|unresponsive|coma)\b/i,
  /\b(heavy\s*bleeding|severe\s*bleeding|uncontrolled\s*bleeding|vomiting\s*blood|coughing\s*blood)\b/i,
  /\b(stroke|face\s*droop|slurred\s*speech|paralysis|seizure|convulsion|fits)\b/i,
  /\b(poison|poisoning|overdose|snake\s*bite|snakebite|severe\s*burn|major\s*accident|road\s*accident)\b/i,
  /\b(pregnancy\s*bleeding|labor\s*emergency|eclampsia|water\s*broke\s*bleeding)\b/i,
  /\b(suicide|kill\s*myself|self\s*harm)\b/i,
  /বুক\s*ব্যথা|বুকে\s*ব্যথা|হার্ট\s*অ্যাটাক|শ্বাসকষ্ট|শ্বাস\s*নিতে\s*কষ্ট|দম\s*বন্ধ|অজ্ঞান|বেহুঁশ|অতিরিক্ত\s*রক্তক্ষরণ|প্রচুর\s*রক্তপাত|রক্ত\s*বমি|খিঁচুনি|স্ট্রোক|মুখ\s*বেঁকে|বিষপান|বিষক্রিয়া|সাপের\s*কামড়|সাপে\s*কাটা|মারাত্মক\s*দুর্ঘটনা|গর্ভকালীন\s*রক্তক্ষরণ|আত্মহত্যা/,
];

export function detectUrgentHealthSignal(text: string): boolean {
  const normalized = text.trim();
  if (!normalized) return false;
  return URGENT_HEALTH_PATTERNS.some((pattern) => pattern.test(normalized));
}

/**
 * CHAT-03: Recover conversations stranded in in-flight states ('ai_responding', 'queued', 'assigned')
 * after a reload or abrupt unmount, stripping uncommitted pending user turns and returning any recovered draft.
 */
export function normalizeStrandedConversations(conversations: ChatConversation[]): {
  conversations: ChatConversation[];
  changed: boolean;
  recoveredDraft: string;
} {
  let changed = false;
  let recoveredDraft = '';
  const next = conversations.flatMap((conv) => {
    const hasPendingMsg = conv.messages.some((m) => m.pending);
    const isStrandedBusy =
      conv.lifecycle === 'ai_responding' ||
      conv.lifecycle === 'queued' ||
      conv.lifecycle === 'assigned';
    if (!hasPendingMsg && !isStrandedBusy) return [conv];

    changed = true;
    const pendingUser = [...conv.messages].reverse().find((m) => m.pending && m.sender === 'user');
    if (pendingUser && !recoveredDraft) {
      recoveredDraft = pendingUser.text;
    }
    const cleanedMessages = conv.messages.filter((m) => !m.pending);
    if (cleanedMessages.length === 0) {
      return [];
    }
    const nextLifecycle =
      conv.lifecycle === 'queued' || conv.lifecycle === 'assigned'
        ? ('failed_transfer' as const)
        : ('response_received' as const);
    return [
      {
        ...conv,
        lifecycle: nextLifecycle,
        messages: cleanedMessages,
      },
    ];
  });
  return { conversations: next, changed, recoveredDraft };
}

/**
 * NOT-02: Person-scoped reminder selector.
 * Never allows a dependent to inherit self's global MOD-01 reminder state.
 */
export function getPersonReminderSetting(
  moduleState: ModuleState,
  moduleId: ModuleId,
  personId: string,
  language: Language
): ReminderSetting {
  const key = `${moduleId}:${personId}`;
  const stored = moduleState.personReminders?.[key];
  if (stored) return stored;
  if (personId === 'self') {
    return moduleState.reminders[moduleId];
  }
  return {
    enabled: false,
    frequency: 'event',
    discreet: true,
    language,
    dismissedIds: [],
  };
}

/**
 * FAM-03: Strict recipient-authorized family summary selector.
 * - view_basic: basic profile/status summary ONLY (NEVER vaccineUpcoming, remindersActive, or latestReportTitle)
 * - view_reminders: Vaccines & reminders (vaccineUpcoming + remindersActive)
 * - view_reports: Medical reports (latestReportTitle)
 * Returns null for any non-accepted status.
 */
export function getAuthorizedSharedSummary(
  inv: FamilyInvitation
): {
  basicNote?: { bn: string; en: string };
  vaccineUpcoming?: string;
  latestReportTitle?: string;
  remindersActive?: number;
} | null {
  if (inv.status !== 'accepted' || !inv.sharedSummary) return null;
  const result: {
    basicNote?: { bn: string; en: string };
    vaccineUpcoming?: string;
    latestReportTitle?: string;
    remindersActive?: number;
  } = {};
  let hasAny = false;
  if (inv.scopes.includes('view_basic')) {
    const hasReminders = inv.scopes.includes('view_reminders');
    const hasReports = inv.scopes.includes('view_reports');
    const defaultNote =
      hasReminders && hasReports
        ? {
            bn: 'মৌলিক স্বাস্থ্য পরিচিতি শেয়ার করার অনুমতি দেওয়া হয়েছে।',
            en: 'Basic health profile sharing authorized.',
          }
        : hasReminders
        ? {
            bn: 'মৌলিক স্বাস্থ্য পরিচিতি শেয়ার করার অনুমতি দেওয়া হয়েছে (চিকিৎসা প্রতিবেদন অন্তর্ভুক্ত নয়)।',
            en: 'Basic health profile sharing authorized (medical reports excluded).',
          }
        : hasReports
        ? {
            bn: 'মৌলিক স্বাস্থ্য পরিচিতি শেয়ার করার অনুমতি দেওয়া হয়েছে (টিকা ও রিমাইন্ডার অন্তর্ভুক্ত নয়)।',
            en: 'Basic health profile sharing authorized (vaccines and reminders excluded).',
          }
        : {
            bn: 'মৌলিক স্বাস্থ্য পরিচিতি শেয়ার করার অনুমতি দেওয়া হয়েছে (টিকা বা প্রতিবেদন অন্তর্ভুক্ত নয়)।',
            en: 'Basic health profile sharing authorized (vaccines and medical reports excluded).',
          };
    result.basicNote = inv.sharedSummary.basicNote || defaultNote;
    hasAny = true;
  }
  if (inv.scopes.includes('view_reports') && inv.sharedSummary.latestReportTitle) {
    result.latestReportTitle = inv.sharedSummary.latestReportTitle;
    hasAny = true;
  }
  if (inv.scopes.includes('view_reminders')) {
    if (inv.sharedSummary.vaccineUpcoming) {
      result.vaccineUpcoming = inv.sharedSummary.vaccineUpcoming;
      hasAny = true;
    }
    if (inv.sharedSummary.remindersActive !== undefined) {
      result.remindersActive = inv.sharedSummary.remindersActive;
      hasAny = true;
    }
  }
  return hasAny ? result : null;
}

/**
 * LANG-01/02/03: Stable localized display formatters for persisted report/family labels.
 * Translates controlled fixture strings cleanly across BN/EN while preserving user-entered free text verbatim.
 */
export function formatLocalizedAuthorizedNote(note: string, language: Language): string {
  const raw = note.trim();
  const key = raw.toLowerCase();
  if (
    key === 'অভিভাবক হিসেবে পরিচালিত প্রোফাইল (নমুনা)' ||
    key === 'অভিভাবক কর্তৃক পরিচালিত প্রোফাইল (নমুনা)' ||
    key === 'caregiver-managed profile (sample)' ||
    key === 'caregiver-managed dependent profile (sample)' ||
    key === 'managed by account owner as caregiver (sample)'
  ) {
    return language === 'bn'
      ? 'অভিভাবক কর্তৃক পরিচালিত প্রোফাইল (নমুনা)'
      : 'Caregiver-managed dependent profile (sample)';
  }
  if (
    key === 'অভিভাবক / আইনি দায়িত্বপ্রাপ্ত (নমুনা)' ||
    key === 'parent / legal guardian (sample)'
  ) {
    return language === 'bn'
      ? 'অভিভাবক / আইনি দায়িত্বপ্রাপ্ত (নমুনা)'
      : 'Parent / legal guardian (sample)';
  }
  return raw;
}

export function formatLocalizedSharedSummaryText(text: string, language: Language): string {
  const raw = text.trim();
  const key = raw.toLowerCase();
  const table: Record<string, { bn: string; en: string }> = {
    'টিটি / ফ্লু চেক (নমুনা)': {
      bn: 'টিটি / ফ্লু চেক (নমুনা)',
      en: 'TT / Flu Check (Sample)',
    },
    'tt / flu check (sample)': {
      bn: 'টিটি / ফ্লু চেক (নমুনা)',
      en: 'TT / Flu Check (Sample)',
    },
    'রক্তের শর্করা প্রতিবেদন (নমুনা)': {
      bn: 'রক্তের শর্করা প্রতিবেদন (নমুনা)',
      en: 'Blood Glucose Report (Sample)',
    },
    'blood glucose report (sample)': {
      bn: 'রক্তের শর্করা প্রতিবেদন (নমুনা)',
      en: 'Blood Glucose Report (Sample)',
    },
    'পরবর্তী টিকা: জানু ২০২৭ (নমুনা)': {
      bn: 'পরবর্তী টিকা: জানু ২০২৭ (নমুনা)',
      en: 'Next vaccine: Jan 2027 (sample)',
    },
    'next vaccine: jan 2027 (sample)': {
      bn: 'পরবর্তী টিকা: জানু ২০২৭ (নমুনা)',
      en: 'Next vaccine: Jan 2027 (sample)',
    },
    'সাধারণ চেকআপ রিপোর্ট (নমুনা)': {
      bn: 'সাধারণ চেকআপ রিপোর্ট (নমুনা)',
      en: 'General checkup report (sample)',
    },
    'general checkup report (sample)': {
      bn: 'সাধারণ চেকআপ রিপোর্ট (নমুনা)',
      en: 'General checkup report (sample)',
    },
    'রক্তের নমুনা প্রতিবেদন': {
      bn: 'রক্তের নমুনা প্রতিবেদন',
      en: 'Sample blood report',
    },
    'sample blood report': {
      bn: 'রক্তের নমুনা প্রতিবেদন',
      en: 'Sample blood report',
    },
  };
  return table[key]?.[language] || raw;
}

export function formatLocalizedDocumentType(docType: string, language: Language): string {
  const key = docType.trim().toLowerCase();
  const table: Record<string, { bn: string; en: string }> = {
    'cbc blood report': { bn: 'সিবিসি রক্ত পরীক্ষা (নমুনা)', en: 'CBC Blood Report' },
    'complete blood count (cbc)': { bn: 'সিবিসি রক্ত পরীক্ষা (নমুনা)', en: 'Complete Blood Count (CBC)' },
    'blood glucose report': { bn: 'রক্তে শর্করা পরীক্ষা (নমুনা)', en: 'Blood Glucose Report' },
    'blood glucose & hba1c report': { bn: 'রক্তে শর্করা ও HbA1c পরীক্ষা (নমুনা)', en: 'Blood Glucose & HbA1c Report' },
    'lipid profile': { bn: 'লিপিড প্রোফাইল / কোলেস্টেরল (নমুনা)', en: 'Lipid Profile' },
    'thyroid & iron panel': { bn: 'থাইরয়েড ও আয়রন প্যানেল (নমুনা)', en: 'Thyroid & Iron Panel' },
    'prescription / visit note': { bn: 'প্রেসক্রিপশন / ভিজিট নোট (নমুনা)', en: 'Prescription / Visit Note' },
    'pediatric checkup note': { bn: 'শিশু স্বাস্থ্য পরীক্ষা নোট (নমুনা)', en: 'Pediatric Checkup Note' },
    'uploaded document (needs review)': { bn: 'আপলোডকৃত নথি (পর্যালোচনা প্রয়োজন)', en: 'Uploaded Document (Needs Review)' },
    'uploaded document': { bn: 'আপলোডকৃত নথি', en: 'Uploaded Document' },
    'pending upload (offline)': { bn: 'অপেক্ষমাণ আপলোড (অফলাইন)', en: 'Pending upload (offline)' },
    'medical report': { bn: 'চিকিৎসা প্রতিবেদন', en: 'Medical Report' },
  };
  return table[key]?.[language] || docType;
}

export function formatLocalizedProvider(provider: string, language: Language): string {
  const raw = provider.trim();
  const key = raw.toLowerCase();
  if (key.includes('নমুনা সরকারি ল্যাবরেটরি') || key.includes('sample govt laboratory')) {
    return language === 'bn' ? 'নমুনা সরকারি ল্যাবরেটরি' : 'Sample Govt Laboratory';
  }
  if (key.includes('সরকারি ল্যাবরেটরি') || key.includes('govt laboratory')) {
    return language === 'bn' ? 'সরকারি ল্যাবরেটরি (নমুনা)' : 'Govt Laboratory (Sample)';
  }
  if (key.includes('সাভার স্বাস্থ্য কমপ্লেক্স ল্যাব') || key.includes('savar health complex lab')) {
    return language === 'bn' ? 'সাভার স্বাস্থ্য কমপ্লেক্স ল্যাব (নমুনা)' : 'Savar Health Complex Lab (Sample)';
  }
  if (key.includes('ডায়াবেটিস কেয়ার ইউনিট') || key.includes('diabetes care unit')) {
    return language === 'bn' ? 'ডায়াবেটিস কেয়ার ইউনিট (নমুনা)' : 'Diabetes Care Unit (Sample)';
  }
  if (key.includes('কার্ডিয়াক ও মেটাবলিক ল্যাব') || key.includes('cardiac & metabolic lab')) {
    return language === 'bn' ? 'কার্ডিয়াক ও মেটাবলিক ল্যাব (নমুনা)' : 'Cardiac & Metabolic Lab (Sample)';
  }
  if (key.includes('হরমোন ও ডায়াগনস্টিক ল্যাব') || key.includes('hormone & diagnostic lab')) {
    return language === 'bn' ? 'হরমোন ও ডায়াগনস্টিক ল্যাব (নমুনা)' : 'Hormone & Diagnostic Lab (Sample)';
  }
  if (key.includes('শিশু বহির্বিভাগ') || key.includes('pediatric opd')) {
    return language === 'bn' ? 'শিশু বহির্বিভাগ (নমুনা)' : 'Pediatric OPD (Sample)';
  }
  if (key.includes('নমুনা ডায়াগনস্টিক ইউনিট') || key.includes('sample diagnostic unit')) {
    return language === 'bn' ? 'নমুনা ডায়াগনস্টিক ইউনিট' : 'Sample Diagnostic Unit';
  }
  if (key.includes('উপজেলা স্বাস্থ্য কমপ্লেক্স বহির্বিভাগ') || key.includes('upazila health complex opd')) {
    return language === 'bn' ? 'উপজেলা স্বাস্থ্য কমপ্লেক্স বহির্বিভাগ (নমুনা)' : 'Upazila Health Complex OPD (Sample)';
  }
  if (key.includes('অজানা উৎস') || key.includes('unknown source')) {
    return language === 'bn' ? 'অজানা উৎস' : 'Unknown source';
  }
  if (key.includes('অফলাইনে সংরক্ষিত') || key.includes('saved offline')) {
    return language === 'bn' ? 'অফলাইনে সংরক্ষিত' : 'Saved offline';
  }
  return raw;
}

export function formatLocalizedRelationship(relationship: string, language: Language): string {
  const key = relationship.trim().toLowerCase();
  const map: Record<string, { bn: string; en: string }> = {
    self: { bn: 'নিজে', en: 'Self' },
    child: { bn: 'সন্তান', en: 'Child' },
    parent: { bn: 'মা / বাবা', en: 'Parent' },
    mother: { bn: 'মা', en: 'Mother' },
    father: { bn: 'বাবা', en: 'Father' },
    spouse: { bn: 'স্বামী / স্ত্রী', en: 'Spouse' },
    guardian: { bn: 'অভিভাবক', en: 'Guardian' },
    other: { bn: 'অন্যান্য নির্ভরশীল', en: 'Other dependent' },
  };
  return map[key]?.[language] || relationship;
}

/**
 * OFF-03: Pure conflict reconciliation engine.
 * Applies the chosen local/remote value for supported profile & module fields,
 * and returns { applied: false } for unsupported conflicts so they are NEVER silently dropped.
 */
export function applyConflictResolution(
  conflict: SyncQueueItem,
  choice: 'keep_local' | 'accept_remote',
  state: { user: UserProfile | null; moduleState: ModuleState }
):
  | { applied: true; userPatch?: Partial<UserProfile>; moduleState?: ModuleState; appliedValue: string }
  | { applied: false; reason: 'unsupported' | 'missing_value' | 'no_user' } {
  const chosenValue = (choice === 'keep_local' ? conflict.localValue : conflict.remoteValue)?.trim();
  const chosenPayload = choice === 'keep_local' ? conflict.localPayload : conflict.remotePayload;
  if (!chosenValue && !chosenPayload) {
    return { applied: false, reason: 'missing_value' };
  }

  if (conflict.entityType === 'profile') {
    if (!state.user) return { applied: false, reason: 'no_user' };
    if (conflict.fieldKey === 'address') {
      const val = String(chosenPayload?.address ?? chosenValue ?? '').trim();
      if (!val) return { applied: false, reason: 'missing_value' };
      return { applied: true, userPatch: { address: val }, appliedValue: val };
    }
    if (conflict.fieldKey === 'name') {
      const val = String(chosenPayload?.name ?? chosenValue ?? '').trim();
      if (!val) return { applied: false, reason: 'missing_value' };
      return { applied: true, userPatch: { name: val }, appliedValue: val };
    }
    if (conflict.fieldKey === 'bloodGroup') {
      const val = String(chosenPayload?.bloodGroup ?? chosenValue ?? '').trim();
      return { applied: true, userPatch: { bloodGroup: val || undefined }, appliedValue: val };
    }
    return { applied: false, reason: 'unsupported' };
  }

  if (conflict.entityType === 'module') {
    if (conflict.fieldKey === 'pregnancy.edd') {
      const val = String(chosenPayload?.edd ?? chosenValue ?? '').trim();
      if (!isValidRealDateIso(val)) return { applied: false, reason: 'missing_value' };
      return {
        applied: true,
        moduleState: {
          ...state.moduleState,
          pregnancy: { ...state.moduleState.pregnancy, edd: val },
        },
        appliedValue: val,
      };
    }
    if (conflict.fieldKey === 'delivery.edd') {
      const val = String(chosenPayload?.edd ?? chosenValue ?? '').trim();
      if (!isValidRealDateIso(val)) return { applied: false, reason: 'missing_value' };
      return {
        applied: true,
        moduleState: {
          ...state.moduleState,
          delivery: { ...state.moduleState.delivery, edd: val },
        },
        appliedValue: val,
      };
    }
    if (conflict.fieldKey === 'delivery.preferredFacility') {
      const val = String(chosenPayload?.preferredFacility ?? chosenValue ?? '').trim();
      if (!val) return { applied: false, reason: 'missing_value' };
      return {
        applied: true,
        moduleState: {
          ...state.moduleState,
          delivery: { ...state.moduleState.delivery, preferredFacility: val },
        },
        appliedValue: val,
      };
    }
    if (conflict.fieldKey === 'period.cycleLength') {
      const raw = Number(chosenPayload?.cycleLength ?? chosenValue);
      if (!Number.isFinite(raw) || raw < 15 || raw > 60) {
        return { applied: false, reason: 'missing_value' };
      }
      return {
        applied: true,
        moduleState: {
          ...state.moduleState,
          period: { ...state.moduleState.period, cycleLength: Math.round(raw) },
        },
        appliedValue: String(Math.round(raw)),
      };
    }
    return { applied: false, reason: 'unsupported' };
  }

  return { applied: false, reason: 'unsupported' };
}

/**
 * DASH-05: Remove all sync queue items owned by or targeting a specific personId
 * (including entityType='module', entityId='MOD-01', personId=depId).
 */
export function removeSyncQueueItemsForPerson(
  queue: SyncQueueItem[],
  personId: string
): SyncQueueItem[] {
  return queue.filter((q) => q.personId !== personId && q.entityId !== personId);
}

/**
 * OFF-02 & UX-03: Count unique logical sync operations that succeeded so a single
 * queued report + report metadata row is counted once instead of twice.
 */
export function countUniqueSucceededSyncOps(
  pendingItems: SyncQueueItem[],
  succeededReportIds: Iterable<string>,
  failedEntityIds: Set<string>
): number {
  const keys = new Set<string>();
  for (const rid of succeededReportIds) {
    if (!failedEntityIds.has(rid)) {
      keys.add(`report:${rid}`);
    }
  }
  for (const q of pendingItems) {
    if (q.status === 'conflict') continue;
    if (failedEntityIds.has(q.entityId)) continue;
    if (q.entityType === 'report') {
      keys.add(`report:${q.entityId}`);
    } else {
      keys.add(`queue:${q.id}`);
    }
  }
  return keys.size;
}

/**
 * REC-06 / SHARE-04: Pure helper to remove a deleted report from metadata, sync queue,
 * and revoke active share sessions referencing that report or full history for that person.
 */
export function revokeShareSessionsForDeletedReport(
  sessions: ShareSession[],
  reportId: string,
  personId: string,
  nowIso = new Date().toISOString()
): ShareSession[] {
  return sessions.map((s) => {
    const referencesReport =
      s.reportIds.includes(reportId) ||
      (s.scope === 'full_history' && s.personId === personId);
    if (s.status === 'active' && referencesReport) {
      return {
        ...s,
        status: 'revoked' as const,
        reportIds: s.reportIds.filter((rid) => rid !== reportId),
        audit: [
          ...s.audit,
          {
            id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            sessionId: s.id,
            timestamp: nowIso,
            action: 'revoked' as const,
            detail: {
              bn: 'সংশ্লিষ্ট চিকিৎসা প্রতিবেদন মুছে ফেলায় শেয়ার সেশন স্বয়ংক্রিয়ভাবে বাতিল হয়েছে',
              en: 'Share session automatically revoked after a shared report was deleted',
            },
          },
        ],
      };
    }
    return {
      ...s,
      reportIds: s.reportIds.filter((rid) => rid !== reportId),
    };
  });
}

export function reconcileDeletedReportInSnapshot<
  T extends {
    reports?: { id: string }[];
    syncQueue?: { entityId: string; localPayload?: Record<string, unknown> }[];
    shareSessions?: ShareSession[];
  }
>(snapshot: T, reportId: string, personId: string, nowIso = new Date().toISOString()): T {
  return {
    ...snapshot,
    reports: Array.isArray(snapshot.reports)
      ? snapshot.reports.filter((r) => r.id !== reportId)
      : snapshot.reports,
    syncQueue: Array.isArray(snapshot.syncQueue)
      ? snapshot.syncQueue.filter(
          (q) => q.entityId !== reportId && q.localPayload?.reportId !== reportId
        )
      : snapshot.syncQueue,
    shareSessions: Array.isArray(snapshot.shareSessions)
      ? revokeShareSessionsForDeletedReport(snapshot.shareSessions, reportId, personId, nowIso)
      : snapshot.shareSessions,
  };
}

export type CyclePhase = 'menstrual' | 'follicular' | 'ovulation' | 'luteal';

export interface CycleWeekDay {
  iso: string;
  dayNum: number;
  weekdayIndex: number; // 0 = Sun .. 6 = Sat
  cycleDay: number | null;
  isToday: boolean;
  isPeriod: boolean;
  isFertile: boolean;
  isPredictedNext: boolean;
}

export interface CycleRingDot {
  day: number;
  phase: CyclePhase;
  isCurrentDay: boolean;
  isOvulationDay: boolean;
  isPredictedNext: boolean;
}

export interface CycleVisualSummary {
  cycleDay: number;
  cycleLength: number;
  periodLength: number;
  daysUntilNext: number;
  nextPeriodDate: string | null;
  ovulationDay: number;
  fertileStartDay: number;
  fertileEndDay: number;
  daysUntilOvulation: number;
  hasReliableEstimate: boolean;
  isFutureStart: boolean;
  phase: CyclePhase;
  phaseLabel: LocalizedText;
  phaseShortLabel: LocalizedText;
  phaseDescription: LocalizedText;
  phaseTips: LocalizedText[];
  pregnancyChanceLabel: LocalizedText;
  weekStrip: CycleWeekDay[];
  ringDots: CycleRingDot[];
}

export function getCycleVisualSummary(
  lastPeriodStart: string,
  cycleLengthRaw: number,
  periodLengthRaw: number,
  todayIso: string = localTodayIso()
): CycleVisualSummary {
  const cycleLength = Math.max(20, Math.min(45, Math.round(Number(cycleLengthRaw) || 28)));
  const periodLength = Math.max(2, Math.min(10, Math.round(Number(periodLengthRaw) || 5)));

  const hasStart = isValidRealDateIso(lastPeriodStart);
  const effectiveToday = isValidRealDateIso(todayIso) ? todayIso : localTodayIso();
  const rawDiff = hasStart ? (diffDaysIso(lastPeriodStart, effectiveToday) ?? 0) : 0;
  const isFutureStart = hasStart && rawDiff < 0;
  const hasReliableEstimate = hasStart && rawDiff >= 0;

  // Normalize only non-negative diffs so future start dates never wrap backward into fake fertile/luteal phases
  const zeroBased = hasReliableEstimate ? rawDiff % cycleLength : 0;
  const cycleDay = hasReliableEstimate ? zeroBased + 1 : 1;

  const ovulationDay = Math.max(periodLength + 2, Math.min(cycleLength - 8, cycleLength - 14));
  const fertileStartDay = Math.max(periodLength + 1, ovulationDay - 4);
  const fertileEndDay = Math.min(cycleLength - 1, ovulationDay + 1);

  const daysUntilNext = hasReliableEstimate
    ? cycleDay === 1 && rawDiff >= cycleLength
      ? 0
      : cycleLength - cycleDay + 1
    : cycleLength;
  // Use exact daysUntilNext so daysUntilNext === 0 resolves to effectiveToday (never jumps +cycleLength days ahead)
  const nextPeriodDate = hasReliableEstimate
    ? addDaysIso(effectiveToday, daysUntilNext)
    : null;

  const daysUntilOvulation = hasReliableEstimate
    ? cycleDay <= ovulationDay
      ? ovulationDay - cycleDay
      : cycleLength - cycleDay + ovulationDay
    : 0;

  const phaseForDay = (day: number): CyclePhase => {
    if (day <= periodLength) return 'menstrual';
    if (day >= fertileStartDay && day <= fertileEndDay) return 'ovulation';
    if (day < fertileStartDay) return 'follicular';
    return 'luteal';
  };

  const phase = phaseForDay(cycleDay);

  const phaseMeta: Record<
    CyclePhase,
    {
      label: LocalizedText;
      shortLabel: LocalizedText;
      desc: LocalizedText;
      chance: LocalizedText;
      tips: LocalizedText[];
    }
  > = {
    menstrual: {
      label: { bn: 'মাসিক / রজঃস্রাব ধাপ', en: 'Menstrual Phase' },
      shortLabel: { bn: 'পিরিয়ড', en: 'Period' },
      desc: {
        bn: 'এই সময়ে শরীর বিশ্রাম ও পর্যাপ্ত তরল চায়। হালকা গরম সেঁক ও পুষ্টিকর খাবার স্বস্তি দিতে পারে।',
        en: 'Your body benefits from gentle rest, fluids, and warmth during bleeding days.',
      },
      chance: { bn: 'তুলনামূলক কম (আনুমানিক)', en: 'Lower estimate (not contraception)' },
      tips: [
        { bn: 'আয়রনসমৃদ্ধ খাবার (পালংশাক, ডাল, খেজুর) ও পর্যাপ্ত পানি খান।', en: 'Include iron-rich foods (lentils, greens, dates) and stay hydrated.' },
        { bn: 'পরিষ্কার স্যানিটারি প্যাড/কাপড় প্রতি ৪–৬ ঘণ্টায় পরিবর্তন করুন।', en: 'Change sanitary protection regularly every 4–6 hours for hygiene.' },
        { bn: 'তীব্র ব্যথা বা অস্বাভাবিক বেশি রক্তপাত হলে চিকিৎসকের পরামর্শ নিন।', en: 'Consult a doctor if cramps are severe or bleeding is unusually heavy.' },
      ],
    },
    follicular: {
      label: { bn: 'ফলিকুলার ধাপ (পুনর্গঠন)', en: 'Follicular Phase' },
      shortLabel: { bn: 'পুনর্গঠন', en: 'Follicular' },
      desc: {
        bn: 'পিরিয়ড শেষে শক্তি ধীরে ধীরে বাড়ে। হালকা হাঁটা ও সুষম খাবার এই সময়ে খুব উপকারী।',
        en: 'Energy typically rises after bleeding ends; balanced meals and light walks feel supportive.',
      },
      chance: { bn: 'আনুমানিক কম–মাঝারি (গর্ভনিরোধক নয়)', en: 'Estimated low–moderate (not contraception)' },
      tips: [
        { bn: 'প্রতিদিন সকালের নাস্তায় প্রোটিন ও মৌসুমি ফল রাখুন।', en: 'Add protein and seasonal fruits to daily meals for steady energy.' },
        { bn: 'নিয়মিত ২০–৩০ মিনিট হালকা হাঁটা বা স্ট্রেচিং করুন।', en: 'Aim for 20–30 minutes of comfortable walking or stretching.' },
        { bn: 'যথেষ্ট ঘুম (৭–৮ ঘণ্টা) হরমোনের ভারসাম্যে সাহায্য করে।', en: 'Aim for 7–8 hours of sleep to support steady cycle rhythms.' },
      ],
    },
    ovulation: {
      label: { bn: 'ডিম্বস্ফোটন ও উর্বর সময়', en: 'Fertile / Ovulation Window' },
      shortLabel: { bn: 'উর্বর সময়', en: 'Fertile' },
      desc: {
        bn: 'চক্রের আনুমানিক উর্বর ধাপ। মনে রাখবেন — এটি কেবল হিসাবভিত্তিক ধারণা, গর্ভনিরোধক নয়।',
        en: 'Estimated fertile window based on average length — not a medical guarantee or contraception.',
      },
      chance: { bn: 'তুলনামূলক বেশি (আনুমানিক)', en: 'Higher (estimate only)' },
      tips: [
        { bn: 'পর্যাপ্ত পানি পান করুন ও তাজা শাকসবজি খান।', en: 'Drink plenty of water and enjoy fresh vegetables.' },
        { bn: 'শরীরের সামান্য পরিবর্তন (তাপমাত্রা বা হালকা টান) নোট করে রাখুন।', en: 'Log mild body changes, mood shifts, or notes for future visits.' },
        { bn: 'পরিবার পরিকল্পনা বা স্বাস্থ্য জিজ্ঞাসায় চিকিৎসক বা ১৬২৬৩-এর পরামর্শ নিন।', en: 'For family planning advice, consult a clinician or call 16263.' },
      ],
    },
    luteal: {
      label: { bn: 'লুটিয়াল ধাপ (পিরিয়ড পূর্ববর্তী)', en: 'Luteal Phase' },
      shortLabel: { bn: 'লুটিয়াল', en: 'Luteal' },
      desc: {
        bn: 'পরবর্তী পিরিয়ডের আগে হালকা ক্লান্তি, মেজাজের ওঠানামা বা পেট ফাঁপা হতে পারে।',
        en: 'Mild fatigue, bloating, or mood shifts can occur in the days leading up to a period.',
      },
      chance: { bn: 'তুলনামূলক কম (গর্ভনিরোধক নয়)', en: 'Lower estimate (not contraception)' },
      tips: [
        { bn: 'অতিরিক্ত লবণ, ভাজাপোড়া ও ক্যাফেইন কিছুটা কমানো আরামদায়ক হতে পারে।', en: 'Reducing excess salt, fried foods, and caffeine can ease bloating.' },
        { bn: 'মন খারাপ বা অস্থির লাগলে পর্যাপ্ত বিশ্রাম ও হালকা শ্বাস-প্রশ্বাস নিন।', en: 'Prioritize rest and calm breathing if mood feels low or anxious.' },
        { bn: 'সম্ভাব্য তারিখের জন্য প্রয়োজনীয় স্বাস্থ্য সামগ্রী হাতের কাছে রাখুন।', en: 'Keep menstrual hygiene supplies handy as the estimated date nears.' },
      ],
    },
  };

  const currentMeta = phaseMeta[phase];

  const weekStrip: CycleWeekDay[] = [];
  for (let offset = -3; offset <= 3; offset++) {
    const iso = addDaysIso(effectiveToday, offset) || effectiveToday;
    const [yy, mm, dd] = iso.split('-').map(Number);
    const weekdayIndex = new Date(yy, mm - 1, dd).getDay();
    const dDiff = hasReliableEstimate ? diffDaysIso(lastPeriodStart, iso) : null;
    const dCycleDay = dDiff !== null && dDiff >= 0 ? (dDiff % cycleLength) + 1 : null;
    const dPhase = dCycleDay ? phaseForDay(dCycleDay) : null;
    weekStrip.push({
      iso,
      dayNum: dd,
      weekdayIndex,
      cycleDay: dCycleDay,
      isToday: offset === 0,
      isPeriod: dPhase === 'menstrual',
      isFertile: dPhase === 'ovulation',
      isPredictedNext: dCycleDay === 1 && dDiff !== null && dDiff > 0,
    });
  }

  const ringDots: CycleRingDot[] = [];
  for (let day = 1; day <= cycleLength; day++) {
    ringDots.push({
      day,
      phase: phaseForDay(day),
      isCurrentDay: hasReliableEstimate && day === cycleDay,
      isOvulationDay: hasReliableEstimate && day === ovulationDay,
      isPredictedNext: day === cycleLength,
    });
  }

  return {
    cycleDay,
    cycleLength,
    periodLength,
    daysUntilNext,
    nextPeriodDate,
    ovulationDay,
    fertileStartDay,
    fertileEndDay,
    daysUntilOvulation,
    hasReliableEstimate,
    isFutureStart,
    phase,
    phaseLabel: currentMeta.label,
    phaseShortLabel: currentMeta.shortLabel,
    phaseDescription: currentMeta.desc,
    phaseTips: currentMeta.tips,
    pregnancyChanceLabel: currentMeta.chance,
    weekStrip,
    ringDots,
  };
}

/**
 * Computes completed age in whole years from a validated ISO DOB date string
 * relative to a validated ISO reference date (defaults to local today).
 * Returns null if DOB is missing, invalid, or in the future.
 */
export function getCompletedAgeYearsFromDob(
  dob?: string,
  todayIso: string = localTodayIso()
): number | null {
  const cleanDob = (dob || '').trim();
  const cleanToday = (todayIso || '').trim();
  if (!isValidRealDateIso(cleanDob) || !isValidRealDateIso(cleanToday)) return null;
  if (cleanDob > cleanToday) return null;

  const [by, bm, bd] = cleanDob.split('-').map(Number);
  const [ty, tm, td] = cleanToday.split('-').map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

/**
 * Identifies explicit adult family relationships where missing DOB may still be
 * handled conservatively as an adult fixture (e.g. spouse/parent). Generic labels
 * such as 'dependent', 'relative', or 'other' are NOT treated as explicit adults.
 */
export function isExplicitAdultRelationship(relationship?: string): boolean {
  const norm = (relationship || '').trim().toLowerCase();
  if (!norm) return false;
  return (
    norm === 'spouse' ||
    norm === 'wife' ||
    norm === 'husband' ||
    norm === 'parent' ||
    norm === 'mother' ||
    norm === 'father' ||
    norm === 'grandparent' ||
    norm === 'জীবনসঙ্গী' ||
    norm === 'স্ত্রী' ||
    norm === 'স্বামী' ||
    norm === 'মা' ||
    norm === 'বাবা' ||
    norm === 'দাদা' ||
    norm === 'দাদি' ||
    norm === 'নানা' ||
    norm === 'নানি'
  );
}

/**
 * Identifies child/minor dependent relationships for default child care setup.
 * Note: eligibility for reproductive modules must also check validated DOB age so
 * generic 'dependent' labels never expose toddlers and adult daughters aged 18+
 * are not misclassified as minors solely by relationship.
 */
export function isChildDependentRelationship(relationship?: string): boolean {
  const norm = (relationship || '').trim().toLowerCase();
  if (!norm) return false;
  return (
    norm === 'child' ||
    norm === 'son' ||
    norm === 'daughter' ||
    norm === 'baby' ||
    norm === 'infant' ||
    norm === 'শিশু' ||
    norm === 'সন্তান' ||
    norm === 'ছেলে' ||
    norm === 'মেয়ে'
  );
}

/**
 * Shared caregiver eligibility and consent rule enforced across Family, Dashboard,
 * module switchers, reminders, deep links, and sharing.
 * Fails closed for missing, invalid, or future DOBs and applies a consistent
 * age gate independent of relationship labels (e.g. 'dependent', 'spouse',
 * 'child', 'relative'). Adult daughters (DOB age >= 18) and consented adult
 * female spouses remain eligible; minors and ambiguous records are excluded.
 */
export function isDependentEligibleForModule(
  dep: FamilyDependent,
  moduleId: ModuleId,
  todayIso: string = localTodayIso()
): boolean {
  const hasAuthorization = Boolean((dep.authorizedNote || '').trim());
  if (!hasAuthorization) return false;

  const rawDob = (dep.dob || '').trim();
  const ageYears = getCompletedAgeYearsFromDob(rawDob, todayIso);

  if (moduleId === 'MOD-02' || moduleId === 'MOD-04' || moduleId === 'MOD-05') {
    if (dep.sex !== 'female') return false;
    // Fail closed for missing, invalid, or future DOBs regardless of relationship label.
    if (ageYears === null) return false;
    // Apply a consistent prototype adult gate independent of relationship labels
    // (never bypasses minors labeled 'dependent'; never blocks consented adult daughters 18+).
    return ageYears >= 18;
  }

  if (moduleId === 'MOD-06') {
    // Reject invalid/future DOBs explicitly.
    if (rawDob && ageYears === null) return false;
    if (ageYears !== null) return ageYears < 18;
    // Missing DOB: fail closed unless explicitly marked as a child relationship.
    return isChildDependentRelationship(dep.relationship);
  }

  return true;
}

export function getEligibleCaregiverDependents(
  dependents: FamilyDependent[],
  moduleId: ModuleId,
  todayIso: string = localTodayIso()
): FamilyDependent[] {
  return dependents.filter((d) => isDependentEligibleForModule(d, moduleId, todayIso));
}

export function canTrackModuleForPerson(
  userSex: UserProfile['sex'],
  moduleId: ModuleId,
  personId: string,
  dependents: FamilyDependent[],
  todayIso: string = localTodayIso()
): boolean {
  if (personId === 'self') {
    return isModuleApplicableForUser(moduleId, userSex);
  }
  const eligible = getEligibleCaregiverDependents(dependents, moduleId, todayIso);
  return eligible.some((d) => d.id === personId);
}

export function createEmptyPeriodData(): ModuleState['period'] {
  return {
    lastPeriodStart: '',
    cycleLength: 28,
    periodLength: 5,
    logs: [],
  };
}

export function createEmptyPregnancyData(): PregnancyData {
  return {
    edd: '',
    isClinicianConfirmed: false,
    notes: '',
    appointments: [],
  };
}

export function createEmptyDeliveryData(): DeliveryData {
  return {
    edd: '',
    preferredFacility: '',
    emergencyContact: '16263',
    reusedFromPregnancy: false,
    checklist: [
      { id: 'dc-1', label: { bn: 'প্রয়োজনীয় মেডিকেল রিপোর্ট ও আইডি কার্ড', en: 'Medical reports and ID card' }, done: false },
      { id: 'dc-2', label: { bn: 'মা ও নবজাতকের পরিষ্কার কাপড়', en: 'Clean clothes for mother and baby' }, done: false },
      { id: 'dc-3', label: { bn: 'জরুরি অ্যাম্বুলেন্স ও ১৬২৬৩ নম্বর সংরক্ষণ', en: 'Save ambulance and 16263 numbers' }, done: false },
    ],
  };
}

export function getPeriodDataForPerson(moduleState: ModuleState, personId: string): ModuleState['period'] {
  if (personId === 'self') return moduleState.period;
  return moduleState.periodByPerson?.[personId] || createEmptyPeriodData();
}

export function getPregnancyDataForPerson(moduleState: ModuleState, personId: string): PregnancyData {
  if (personId === 'self') return moduleState.pregnancy;
  return moduleState.pregnancyByPerson?.[personId] || createEmptyPregnancyData();
}

export function getDeliveryDataForPerson(moduleState: ModuleState, personId: string): DeliveryData {
  if (personId === 'self') return moduleState.delivery;
  return moduleState.deliveryByPerson?.[personId] || createEmptyDeliveryData();
}

export interface ModuleHistoryClearTarget {
  moduleId: ModuleId;
  personId: string; // 'self' or a dependent id
  selfUserId?: string;
}

/**
 * DASH-05: Pure scoped history deletion lifecycle across modules and dependents.
 * Preserves unrelated people and modules while cleaning records, reminders, sync queue items, and QR shares.
 */
export function clearModuleHistoryInState(
  state: {
    moduleState: ModuleState;
    dependents: FamilyDependent[];
    invitations: FamilyInvitation[];
    reports: MedicalReport[];
    shareSessions: ShareSession[];
    syncQueue: SyncQueueItem[];
    entityRevisions: Record<string, number>;
  },
  target: ModuleHistoryClearTarget,
  nowIso = new Date().toISOString()
): {
  moduleState: ModuleState;
  dependents: FamilyDependent[];
  invitations: FamilyInvitation[];
  reports: MedicalReport[];
  removedReportIds: { id: string; personId: string }[];
  shareSessions: ShareSession[];
  syncQueue: SyncQueueItem[];
  entityRevisions: Record<string, number>;
} {
  const { moduleId, personId } = target;
  let nextMs: ModuleState = {
    ...state.moduleState,
    setupDone: { ...state.moduleState.setupDone },
    reminders: { ...state.moduleState.reminders },
    personReminders: { ...(state.moduleState.personReminders || {}) },
  };
  let nextDependents = [...state.dependents];
  let nextInvitations = [...state.invitations];
  let nextReports = [...state.reports];
  let removedReportIds: { id: string; personId: string }[] = [];
  let nextShares = [...state.shareSessions];
  let nextQueue = [...state.syncQueue];
  const nextRevisions = { ...state.entityRevisions };

  const clearPersonReminder = (mId: ModuleId, pId: string) => {
    const key = `${mId}:${pId}`;
    if (nextMs.personReminders && key in nextMs.personReminders) {
      const copy = { ...nextMs.personReminders };
      delete copy[key];
      nextMs.personReminders = copy;
    }
    if (pId === 'self') {
      nextMs.reminders = {
        ...nextMs.reminders,
        [mId]: {
          ...nextMs.reminders[mId],
          enabled: false,
          dismissedIds: [],
        },
      };
    }
  };

  const purgeModulePersonQueue = (mId: ModuleId, pId: string, fieldPrefixes: string[] = []) => {
    nextQueue = nextQueue.filter((q) => {
      const qPerson = q.personId || 'self';
      const matchesPerson = qPerson === pId || (pId === 'self' && q.personId === target.selfUserId);
      if (!matchesPerson) return true;
      if (q.entityId === mId) return false;
      if (q.fieldKey && fieldPrefixes.some((pref) => q.fieldKey!.startsWith(pref))) return false;
      return true;
    });
    const revPrefix = `module:${mId}:${pId}:`;
    for (const key of Object.keys(nextRevisions)) {
      if (key === `module:${mId}:${pId}` || key.startsWith(revPrefix)) {
        delete nextRevisions[key];
      }
    }
  };

  const revokeSharesForClearedPerson = (pId: string, removedIds: Set<string>) => {
    nextShares = nextShares.map((s) => {
      const referencesTarget = s.personId === pId || s.reportIds.some((rid) => removedIds.has(rid));
      const remainingReportIds = s.reportIds.filter((rid) => !removedIds.has(rid));
      if (s.status === 'active' && referencesTarget) {
        return {
          ...s,
          status: 'revoked' as const,
          reportIds: remainingReportIds,
          audit: [
            ...s.audit,
            {
              id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              sessionId: s.id,
              timestamp: nowIso,
              action: 'revoked' as const,
              detail: {
                bn: 'সংশ্লিষ্ট মডিউল বা সদস্যের ইতিহাস মুছে ফেলায় শেয়ার সেশন বাতিল হয়েছে',
                en: 'Share session revoked after clearing associated person/module history',
              },
            },
          ],
        };
      }
      return {
        ...s,
        reportIds: remainingReportIds,
      };
    });
  };

  if (moduleId === 'MOD-01') {
    nextMs.vaccination = {
      ...nextMs.vaccination,
      dob: personId === 'self' ? '' : nextMs.vaccination.dob,
      entries: nextMs.vaccination.entries.filter((e) => {
        const ePerson = e.personId || 'self';
        if (personId === 'self') {
          return ePerson !== 'self' && (!target.selfUserId || ePerson !== target.selfUserId);
        }
        return ePerson !== personId;
      }),
    };
    if (personId === 'self') nextMs.setupDone['MOD-01'] = false;
    clearPersonReminder('MOD-01', personId);
    purgeModulePersonQueue('MOD-01', personId, ['vaccine']);
  } else if (moduleId === 'MOD-02') {
    if (personId === 'self') {
      nextMs.period = createEmptyPeriodData();
      nextMs.setupDone['MOD-02'] = false;
    } else if (nextMs.periodByPerson) {
      const copy = { ...nextMs.periodByPerson };
      delete copy[personId];
      nextMs.periodByPerson = copy;
    }
    clearPersonReminder('MOD-02', personId);
    purgeModulePersonQueue('MOD-02', personId, ['period.']);
  } else if (moduleId === 'MOD-03') {
    nextMs.tips = {
      interests: [],
      ageGroup: state.moduleState.tips.ageGroup || 'adult',
      paused: false,
      readTipIds: [],
    };
    nextMs.setupDone['MOD-03'] = false;
    clearPersonReminder('MOD-03', 'self');
    purgeModulePersonQueue('MOD-03', 'self');
  } else if (moduleId === 'MOD-04') {
    if (personId === 'self') {
      nextMs.pregnancy = createEmptyPregnancyData();
      nextMs.setupDone['MOD-04'] = false;
    } else if (nextMs.pregnancyByPerson) {
      const copy = { ...nextMs.pregnancyByPerson };
      delete copy[personId];
      nextMs.pregnancyByPerson = copy;
    }
    clearPersonReminder('MOD-04', personId);
    purgeModulePersonQueue('MOD-04', personId, ['pregnancy.']);
  } else if (moduleId === 'MOD-05') {
    if (personId === 'self') {
      nextMs.delivery = createEmptyDeliveryData();
      nextMs.setupDone['MOD-05'] = false;
    } else if (nextMs.deliveryByPerson) {
      const copy = { ...nextMs.deliveryByPerson };
      delete copy[personId];
      nextMs.deliveryByPerson = copy;
    }
    clearPersonReminder('MOD-05', personId);
    purgeModulePersonQueue('MOD-05', personId, ['delivery.']);
  } else if (moduleId === 'MOD-06') {
    if (personId === 'self') {
      nextMs.child = { selectedChildId: '', profiles: [] };
      nextMs.setupDone['MOD-06'] = false;
      clearPersonReminder('MOD-06', 'self');
      nextQueue = nextQueue.filter(
        (q) => q.entityId !== 'MOD-06' && !String(q.localPayload?.action || '').startsWith('child_')
      );
    } else {
      const remaining = nextMs.child.profiles.filter((c) => c.linkedDependentId !== personId);
      nextMs.child = {
        profiles: remaining,
        selectedChildId: remaining.some((c) => c.id === nextMs.child.selectedChildId)
          ? nextMs.child.selectedChildId
          : remaining[0]?.id || '',
      };
      clearPersonReminder('MOD-06', personId);
      nextQueue = nextQueue.filter(
        (q) =>
          !(
            (q.entityId === 'MOD-06' || String(q.localPayload?.action || '').startsWith('child_')) &&
            q.personId === personId
          )
      );
    }
  } else if (moduleId === 'MOD-07') {
    const depIdsToRemove =
      personId === 'self'
        ? new Set(state.dependents.map((d) => d.id))
        : new Set([personId]);

    nextDependents = state.dependents.filter((d) => !depIdsToRemove.has(d.id));
    if (personId === 'self') {
      nextInvitations = [];
      nextMs.setupDone['MOD-07'] = false;
      clearPersonReminder('MOD-07', 'self');
    }

    // Remove linked child profiles, dependent vaccination, period, pregnancy, delivery, and personReminders
    const remainingChildren = nextMs.child.profiles.filter(
      (c) => !c.linkedDependentId || !depIdsToRemove.has(c.linkedDependentId)
    );
    nextMs.child = {
      profiles: remainingChildren,
      selectedChildId: remainingChildren.some((c) => c.id === nextMs.child.selectedChildId)
        ? nextMs.child.selectedChildId
        : remainingChildren[0]?.id || '',
    };
    nextMs.vaccination = {
      ...nextMs.vaccination,
      targetPersonId:
        nextMs.vaccination.targetPersonId && depIdsToRemove.has(nextMs.vaccination.targetPersonId)
          ? 'self'
          : nextMs.vaccination.targetPersonId,
      entries: nextMs.vaccination.entries.filter((e) => !depIdsToRemove.has(e.personId || 'self')),
    };

    const nextPeriodByPerson = { ...(nextMs.periodByPerson || {}) };
    const nextPregByPerson = { ...(nextMs.pregnancyByPerson || {}) };
    const nextDelivByPerson = { ...(nextMs.deliveryByPerson || {}) };
    for (const depId of depIdsToRemove) {
      delete nextPeriodByPerson[depId];
      delete nextPregByPerson[depId];
      delete nextDelivByPerson[depId];
      (['MOD-01', 'MOD-02', 'MOD-03', 'MOD-04', 'MOD-05', 'MOD-06', 'MOD-07'] as ModuleId[]).forEach(
        (mId) => clearPersonReminder(mId, depId)
      );
      nextQueue = removeSyncQueueItemsForPerson(nextQueue, depId);
    }
    nextMs.periodByPerson = nextPeriodByPerson;
    nextMs.pregnancyByPerson = nextPregByPerson;
    nextMs.deliveryByPerson = nextDelivByPerson;

    if (personId === 'self') {
      nextQueue = nextQueue.filter(
        (q) => q.entityId !== 'MOD-07' && q.entityType !== 'family'
      );
    }

    // Remove dependent reports and revoke shares referencing those dependents or reports
    const toRemoveReports = state.reports.filter((r) => depIdsToRemove.has(r.personId));
    removedReportIds = toRemoveReports.map((r) => ({ id: r.id, personId: r.personId }));
    const removedSet = new Set(removedReportIds.map((r) => r.id));
    nextReports = state.reports.filter((r) => !removedSet.has(r.id));
    nextQueue = nextQueue.filter(
      (q) => !removedSet.has(q.entityId) && !removedSet.has(String(q.localPayload?.reportId || ''))
    );
    for (const depId of depIdsToRemove) {
      revokeSharesForClearedPerson(depId, removedSet);
    }
  }

  return {
    moduleState: nextMs,
    dependents: nextDependents,
    invitations: nextInvitations,
    reports: nextReports,
    removedReportIds,
    shareSessions: nextShares,
    syncQueue: nextQueue,
    entityRevisions: nextRevisions,
  };
}

/**
 * Pure summary for Daily Health Tips so UI never claims all general topics are
 * "active" when the user has selected 0 topics.
 */
export function getDailyTipsSummary(
  interests: string[],
  matchingTipCount: number
): {
  selectedTopicCount: number;
  showingGeneralFallback: boolean;
  availableTipCount: number;
} {
  const selectedTopicCount = interests.length;
  return {
    selectedTopicCount,
    showingGeneralFallback: selectedTopicCount === 0,
    availableTipCount: matchingTipCount,
  };
}

export function normalizeReadTipIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const clean = item.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

export function markTipReadInList(raw: unknown, tipId: string): string[] {
  const clean = typeof tipId === 'string' ? tipId.trim() : '';
  const current = normalizeReadTipIds(raw);
  if (!clean || current.includes(clean)) return current;
  return [...current, clean];
}

export type AtomicBlobReadOutcome<TBlob> =
  | TBlob
  | null
  | { status: 'found'; blob: TBlob }
  | { status: 'missing' }
  | { status: 'error'; error?: unknown };

export interface AtomicBlobDeleteResult {
  ok: boolean;
  aborted: boolean;
  restoredKeys: string[];
  unrecoverableDeletedKeys: string[];
  failedKey: string | null;
  readFailedKey?: string | null;
  progressWriteFailedKey?: string | null;
}

/**
 * Atomically deletes a list of original report blobs with pre-delete snapshot
 * backup and rollback compensation. Distinguishes truly missing blobs from
 * unreadable/throwing reads — if ANY read throws or returns `{ status: 'error' }`
 * during Phase 1, it aborts BEFORE any destructive delete occurs.
 * If `onAfterBlobDeleted` throws or returns `false`, treats it as a durable
 * journal failure, immediately compensates (restores deleted blobs), and returns `ok: false`.
 */
export async function deleteBlobsAtomicallyWithCompensation<TBlob>(
  keys: string[],
  adapters: {
    readBlob: (key: string) => Promise<AtomicBlobReadOutcome<TBlob>>;
    deleteBlob: (key: string) => Promise<boolean>;
    restoreBlob: (key: string, blob: TBlob) => Promise<boolean>;
    shouldAbort: () => boolean;
    onBeforeFirstDelete?: () => boolean;
    onAfterBlobDeleted?: (deletedKey: string, allDeletedKeys: string[]) => boolean | void;
  }
): Promise<AtomicBlobDeleteResult> {
  if (keys.length === 0) {
    return {
      ok: true,
      aborted: false,
      restoredKeys: [],
      unrecoverableDeletedKeys: [],
      failedKey: null,
      readFailedKey: null,
      progressWriteFailedKey: null,
    };
  }

  // Phase 1: Snapshot existing originals before any destructive delete.
  // Never interpret a read exception or error status as "missing".
  const backups = new Map<string, TBlob | null>();
  for (const key of keys) {
    if (adapters.shouldAbort()) {
      return {
        ok: false,
        aborted: true,
        restoredKeys: [],
        unrecoverableDeletedKeys: [],
        failedKey: null,
        readFailedKey: null,
        progressWriteFailedKey: null,
      };
    }
    try {
      const outcome = await adapters.readBlob(key);
      if (
        outcome !== null &&
        typeof outcome === 'object' &&
        'status' in outcome &&
        (outcome.status === 'found' || outcome.status === 'missing' || outcome.status === 'error')
      ) {
        if (outcome.status === 'error') {
          return {
            ok: false,
            aborted: false,
            restoredKeys: [],
            unrecoverableDeletedKeys: [],
            failedKey: key,
            readFailedKey: key,
            progressWriteFailedKey: null,
          };
        }
        backups.set(key, outcome.status === 'found' ? outcome.blob : null);
      } else {
        backups.set(key, outcome as TBlob | null);
      }
    } catch {
      return {
        ok: false,
        aborted: false,
        restoredKeys: [],
        unrecoverableDeletedKeys: [],
        failedKey: key,
        readFailedKey: key,
        progressWriteFailedKey: null,
      };
    }
  }

  const deletedKeys: string[] = [];
  const compensate = async (): Promise<{ restoredKeys: string[]; unrecoverableDeletedKeys: string[] }> => {
    const restoredKeys: string[] = [];
    const unrecoverableDeletedKeys: string[] = [];
    for (const delKey of deletedKeys) {
      const snap = backups.get(delKey);
      if (snap === null || snap === undefined) {
        // Confirmed missing prior to deletion — nothing to restore.
        continue;
      }
      try {
        const restored = await adapters.restoreBlob(delKey, snap);
        if (restored) {
          restoredKeys.push(delKey);
        } else {
          unrecoverableDeletedKeys.push(delKey);
        }
      } catch {
        unrecoverableDeletedKeys.push(delKey);
      }
    }
    return { restoredKeys, unrecoverableDeletedKeys };
  };

  // Phase 2: Transition to committing before any destructive delete occurs.
  if (adapters.onBeforeFirstDelete) {
    let canProceed = false;
    try {
      canProceed = adapters.onBeforeFirstDelete();
    } catch {
      canProceed = false;
    }
    if (!canProceed) {
      return {
        ok: false,
        aborted: true,
        restoredKeys: [],
        unrecoverableDeletedKeys: [],
        failedKey: null,
        readFailedKey: null,
        progressWriteFailedKey: null,
      };
    }
  }

  // Delete sequentially with immediate rollback on delete failure, progress-write failure, or abort.
  for (const key of keys) {
    if (adapters.shouldAbort()) {
      const comp = await compensate();
      return {
        ok: false,
        aborted: true,
        restoredKeys: comp.restoredKeys,
        unrecoverableDeletedKeys: comp.unrecoverableDeletedKeys,
        failedKey: null,
        readFailedKey: null,
        progressWriteFailedKey: null,
      };
    }

    let ok = false;
    try {
      ok = await adapters.deleteBlob(key);
    } catch {
      ok = false;
    }

    if (ok) {
      deletedKeys.push(key);
      if (adapters.onAfterBlobDeleted) {
        let progressOk = true;
        try {
          const res = adapters.onAfterBlobDeleted(key, [...deletedKeys]);
          if (res === false) progressOk = false;
        } catch {
          progressOk = false;
        }
        if (!progressOk) {
          const comp = await compensate();
          return {
            ok: false,
            aborted: false,
            restoredKeys: comp.restoredKeys,
            unrecoverableDeletedKeys: comp.unrecoverableDeletedKeys,
            failedKey: key,
            readFailedKey: null,
            progressWriteFailedKey: key,
          };
        }
      }
    }

    if (!ok) {
      const comp = await compensate();
      return {
        ok: false,
        aborted: adapters.shouldAbort(),
        restoredKeys: comp.restoredKeys,
        unrecoverableDeletedKeys: comp.unrecoverableDeletedKeys,
        failedKey: key,
        readFailedKey: null,
        progressWriteFailedKey: null,
      };
    }

    if (adapters.shouldAbort()) {
      const comp = await compensate();
      return {
        ok: false,
        aborted: true,
        restoredKeys: comp.restoredKeys,
        unrecoverableDeletedKeys: comp.unrecoverableDeletedKeys,
        failedKey: null,
        readFailedKey: null,
        progressWriteFailedKey: null,
      };
    }
  }

  return {
    ok: true,
    aborted: false,
    restoredKeys: [],
    unrecoverableDeletedKeys: [],
    failedKey: null,
    readFailedKey: null,
    progressWriteFailedKey: null,
  };
}

export type PendingModuleDeletePhase = 'prepared' | 'committing' | 'committed';

export interface PendingModuleDeleteSnapshot {
  removedDependentIds: string[];
  removedInvitationIds: string[];
  removedChildProfileIds: string[];
  removedVaccinationEntryIds: string[];
  clearedSelfVaccinationDob?: boolean;
  resetSelfVaccinationTarget?: boolean;
  clearedPeriodSelf?: boolean;
  removedPeriodPersonIds: string[];
  clearedTips?: boolean;
  clearedPregnancySelf?: boolean;
  removedPregnancyPersonIds: string[];
  clearedDeliverySelf?: boolean;
  removedDeliveryPersonIds: string[];
  clearedChildSelf?: boolean;
  removedPersonReminderKeys: string[];
  clearedSelfReminderModuleIds: ModuleId[];
  clearedSetupDoneModuleIds: ModuleId[];
  removedSyncQueueIds: string[];
  removedEntityRevisionKeys: string[];
  revokedShareSessionIds: string[];
  removedReportIds: { id: string; personId: string }[];
}

export interface PendingModuleDeleteJournal {
  id: string;
  phase: PendingModuleDeletePhase;
  moduleId: ModuleId;
  personId: string;
  selfUserId: string;
  reportIds: { id: string; personId: string }[];
  blobKeys: string[];
  deletedBlobKeys: string[];
  unrecoverableBlobKeys?: string[];
  commitSnapshot?: PendingModuleDeleteSnapshot;
  createdAt: string;
}

export interface ModuleHistoryStateSlice {
  moduleState: ModuleState;
  dependents: FamilyDependent[];
  invitations: FamilyInvitation[];
  reports: MedicalReport[];
  shareSessions: ShareSession[];
  syncQueue: SyncQueueItem[];
  entityRevisions: Record<string, number>;
}

export interface ReconcileJournalResult {
  nextState: ModuleHistoryStateSlice;
  action: 'noop_clear_marker' | 'apply_committed_and_clear' | 'retain_interrupted_marker';
  applied: boolean;
}

/**
 * Computes the EXACT immutable delta of entity IDs/keys affected by a confirmed
 * module history deletion so crash replay NEVER recomputes a broad clear against
 * newer state added after confirmation.
 */
export function buildPendingModuleDeleteSnapshot(
  before: ModuleHistoryStateSlice,
  after: ReturnType<typeof clearModuleHistoryInState>,
  target: ModuleHistoryClearTarget
): PendingModuleDeleteSnapshot {
  const afterDepIds = new Set(after.dependents.map((d) => d.id));
  const afterInvIds = new Set(after.invitations.map((i) => i.id));
  const afterChildIds = new Set(after.moduleState.child.profiles.map((c) => c.id));
  const afterVacIds = new Set(after.moduleState.vaccination.entries.map((v) => v.id));
  const afterQueueIds = new Set(after.syncQueue.map((q) => q.id));
  const afterRevKeys = new Set(Object.keys(after.entityRevisions));
  const afterPersonRem = after.moduleState.personReminders || {};
  const beforePersonRem = before.moduleState.personReminders || {};
  const afterShareMap = new Map(after.shareSessions.map((s) => [s.id, s]));

  const removedPeriodPersonIds = Object.keys(before.moduleState.periodByPerson || {}).filter(
    (k) => !(k in (after.moduleState.periodByPerson || {}))
  );
  const removedPregnancyPersonIds = Object.keys(before.moduleState.pregnancyByPerson || {}).filter(
    (k) => !(k in (after.moduleState.pregnancyByPerson || {}))
  );
  const removedDeliveryPersonIds = Object.keys(before.moduleState.deliveryByPerson || {}).filter(
    (k) => !(k in (after.moduleState.deliveryByPerson || {}))
  );
  const removedPersonReminderKeys = Object.keys(beforePersonRem).filter((k) => !(k in afterPersonRem));
  const clearedSelfReminderModuleIds = (Object.keys(before.moduleState.reminders) as ModuleId[]).filter(
    (mId) =>
      before.moduleState.reminders[mId]?.enabled !== after.moduleState.reminders[mId]?.enabled &&
      after.moduleState.reminders[mId]?.enabled === false
  );
  const clearedSetupDoneModuleIds = (Object.keys(before.moduleState.setupDone) as ModuleId[]).filter(
    (mId) => Boolean(before.moduleState.setupDone[mId]) && after.moduleState.setupDone[mId] === false
  );
  const revokedShareSessionIds = before.shareSessions
    .filter((s) => s.status === 'active' && afterShareMap.get(s.id)?.status === 'revoked')
    .map((s) => s.id);

  return {
    removedDependentIds: before.dependents.filter((d) => !afterDepIds.has(d.id)).map((d) => d.id),
    removedInvitationIds: before.invitations.filter((i) => !afterInvIds.has(i.id)).map((i) => i.id),
    removedChildProfileIds: before.moduleState.child.profiles
      .filter((c) => !afterChildIds.has(c.id))
      .map((c) => c.id),
    removedVaccinationEntryIds: before.moduleState.vaccination.entries
      .filter((v) => !afterVacIds.has(v.id))
      .map((v) => v.id),
    clearedSelfVaccinationDob:
      target.moduleId === 'MOD-01' &&
      target.personId === 'self' &&
      Boolean(before.moduleState.vaccination.dob) &&
      !after.moduleState.vaccination.dob,
    resetSelfVaccinationTarget:
      target.moduleId === 'MOD-07' &&
      before.moduleState.vaccination.targetPersonId !== 'self' &&
      after.moduleState.vaccination.targetPersonId === 'self',
    clearedPeriodSelf: target.moduleId === 'MOD-02' && target.personId === 'self',
    removedPeriodPersonIds,
    clearedTips: target.moduleId === 'MOD-03',
    clearedPregnancySelf: target.moduleId === 'MOD-04' && target.personId === 'self',
    removedPregnancyPersonIds,
    clearedDeliverySelf: target.moduleId === 'MOD-05' && target.personId === 'self',
    removedDeliveryPersonIds,
    clearedChildSelf: target.moduleId === 'MOD-06' && target.personId === 'self',
    removedPersonReminderKeys,
    clearedSelfReminderModuleIds,
    clearedSetupDoneModuleIds,
    removedSyncQueueIds: before.syncQueue.filter((q) => !afterQueueIds.has(q.id)).map((q) => q.id),
    removedEntityRevisionKeys: Object.keys(before.entityRevisions).filter((k) => !afterRevKeys.has(k)),
    revokedShareSessionIds,
    removedReportIds: after.removedReportIds,
  };
}

/**
 * DASH-05 / REC-06 / OFF-04: Pure crash-recovery reconciler for staged module deletions.
 * - `prepared`: NEVER clears metadata or dependents (no original bytes were deleted). Clears marker.
 * - `committing`: NEVER blanket-replays module deletion. Only removes exact confirmed
 *   `unrecoverableBlobKeys` (or async-verified `verifiedAbsentBlobKeys`) report pointers;
 *   preserves all other reports/dependents and retains marker until verified complete.
 * - `committed`: Replays ONLY the exact immutable `commitSnapshot` IDs/revisions captured
 *   at confirmation time (never broad `clearModuleHistoryInState` against newer state!).
 *   If a legacy committed journal lacks `commitSnapshot`, removes ONLY `journal.reportIds`
 *   and revokes active shares referencing those exact report IDs.
 */
export function reconcilePendingModuleDeletionJournal(
  currentState: ModuleHistoryStateSlice,
  journal: PendingModuleDeleteJournal | null | undefined,
  nowIso = new Date().toISOString(),
  verifiedAbsentBlobKeys?: string[]
): ReconcileJournalResult {
  if (!journal || !journal.moduleId) {
    return { nextState: currentState, action: 'noop_clear_marker', applied: false };
  }

  // Legacy markers written without a phase are treated conservatively as prepared (do NOT wipe).
  const phase = journal.phase || 'prepared';

  if (phase === 'prepared') {
    return { nextState: currentState, action: 'noop_clear_marker', applied: false };
  }

  if (phase === 'committing') {
    const absentSet = new Set([
      ...(journal.unrecoverableBlobKeys || []),
      ...(verifiedAbsentBlobKeys || []),
    ]);
    if (absentSet.size === 0) {
      return {
        nextState: currentState,
        action: 'retain_interrupted_marker',
        applied: false,
      };
    }
    const targetReportIds = new Map<string, string>();
    (journal.reportIds || []).forEach((r) => targetReportIds.set(r.id, r.personId));
    let reports = currentState.reports;
    let syncQueue = currentState.syncQueue;
    let shareSessions = currentState.shareSessions;
    let changed = false;
    for (let i = 0; i < journal.blobKeys.length; i++) {
      const bk = journal.blobKeys[i];
      if (!absentSet.has(bk)) continue;
      const meta = journal.reportIds[i];
      if (!meta || !targetReportIds.has(meta.id)) continue;
      const rec = reconcileDeletedReportInSnapshot(
        { reports, syncQueue, shareSessions },
        meta.id,
        meta.personId,
        nowIso
      );
      if (
        rec.reports.length !== reports.length ||
        rec.syncQueue.length !== syncQueue.length ||
        rec.shareSessions.some((s, idx) => s.status !== shareSessions[idx]?.status)
      ) {
        changed = true;
      }
      reports = rec.reports;
      syncQueue = rec.syncQueue;
      shareSessions = rec.shareSessions;
    }
    return {
      nextState: {
        ...currentState,
        reports,
        syncQueue,
        shareSessions,
      },
      action: 'retain_interrupted_marker',
      applied: changed,
    };
  }

  // phase === 'committed'
  const snap = journal.commitSnapshot;
  const committedReportIds = new Set(
    (snap?.removedReportIds ?? journal.reportIds ?? []).map((r) => r.id)
  );

  if (!snap) {
    // Legacy committed journal without immutable commitSnapshot:
    // ONLY remove exact committed report IDs (and, for a single-dependent MOD-07 target,
    // ONLY that single confirmed dependent ID — never wiping newer or unrelated members).
    let reports = currentState.reports;
    let syncQueue = currentState.syncQueue;
    let shareSessions = currentState.shareSessions;
    for (const meta of journal.reportIds || []) {
      const rec = reconcileDeletedReportInSnapshot(
        { reports, syncQueue, shareSessions },
        meta.id,
        meta.personId,
        nowIso
      );
      reports = rec.reports;
      syncQueue = rec.syncQueue;
      shareSessions = rec.shareSessions;
    }

    let dependents = currentState.dependents;
    let moduleState = currentState.moduleState;
    if (journal.moduleId === 'MOD-07' && journal.personId && journal.personId !== 'self') {
      const targetDepId = journal.personId;
      dependents = dependents.filter((d) => d.id !== targetDepId);
      const remainingChildren = moduleState.child.profiles.filter(
        (c) => c.linkedDependentId !== targetDepId
      );
      const nextPeriodByPerson = { ...(moduleState.periodByPerson || {}) };
      const nextPregnancyByPerson = { ...(moduleState.pregnancyByPerson || {}) };
      const nextDeliveryByPerson = { ...(moduleState.deliveryByPerson || {}) };
      delete nextPeriodByPerson[targetDepId];
      delete nextPregnancyByPerson[targetDepId];
      delete nextDeliveryByPerson[targetDepId];
      const nextPersonReminders = { ...(moduleState.personReminders || {}) };
      (['MOD-01', 'MOD-02', 'MOD-03', 'MOD-04', 'MOD-05', 'MOD-06', 'MOD-07'] as ModuleId[]).forEach(
        (mId) => {
          delete nextPersonReminders[`${mId}:${targetDepId}`];
        }
      );
      moduleState = {
        ...moduleState,
        personReminders: nextPersonReminders,
        periodByPerson: nextPeriodByPerson,
        pregnancyByPerson: nextPregnancyByPerson,
        deliveryByPerson: nextDeliveryByPerson,
        vaccination: {
          ...moduleState.vaccination,
          targetPersonId:
            moduleState.vaccination.targetPersonId === targetDepId
              ? 'self'
              : moduleState.vaccination.targetPersonId,
          entries: moduleState.vaccination.entries.filter((e) => (e.personId || 'self') !== targetDepId),
        },
        child: {
          profiles: remainingChildren,
          selectedChildId: remainingChildren.some((c) => c.id === moduleState.child.selectedChildId)
            ? moduleState.child.selectedChildId
            : remainingChildren[0]?.id || '',
        },
      };
      const removedReportSet = new Set((journal.reportIds || []).map((r) => r.id));
      syncQueue = removeSyncQueueItemsForPerson(syncQueue, targetDepId).filter(
        (q) => !removedReportSet.has(q.entityId) && !removedReportSet.has(String(q.localPayload?.reportId || ''))
      );
      shareSessions = shareSessions.map((s) => {
        const remainingReportIds = s.reportIds.filter((rid) => !removedReportSet.has(rid));
        if (s.status === 'active' && (s.personId === targetDepId || s.reportIds.some((rid) => removedReportSet.has(rid)))) {
          return {
            ...s,
            status: 'revoked' as const,
            reportIds: remainingReportIds,
            audit: [
              ...s.audit,
              {
                id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                sessionId: s.id,
                timestamp: nowIso,
                action: 'revoked' as const,
                detail: {
                  bn: 'সংশ্লিষ্ট মডিউল বা সদস্যের ইতিহাস মুছে ফেলায় শেয়ার সেশন বাতিল হয়েছে',
                  en: 'Share session revoked after clearing associated person/module history',
                },
              },
            ],
          };
        }
        return remainingReportIds.length !== s.reportIds.length ? { ...s, reportIds: remainingReportIds } : s;
      });
    }

    return {
      nextState: {
        ...currentState,
        moduleState,
        dependents,
        reports,
        syncQueue,
        shareSessions,
      },
      action: 'apply_committed_and_clear',
      applied: true,
    };
  }

  const removedDepIds = new Set(snap.removedDependentIds);
  const removedInvIds = new Set(snap.removedInvitationIds);
  const removedChildIds = new Set(snap.removedChildProfileIds);
  const removedVacIds = new Set(snap.removedVaccinationEntryIds);
  const removedQueueIds = new Set(snap.removedSyncQueueIds);
  const revokedShareIds = new Set(snap.revokedShareSessionIds);

  const nextDependents = currentState.dependents.filter((d) => !removedDepIds.has(d.id));
  const nextInvitations = currentState.invitations.filter((i) => !removedInvIds.has(i.id));
  const nextReports = currentState.reports.filter((r) => !committedReportIds.has(r.id));
  const nextQueue = currentState.syncQueue.filter(
    (q) =>
      !removedQueueIds.has(q.id) &&
      !committedReportIds.has(q.entityId) &&
      !committedReportIds.has(String(q.localPayload?.reportId || ''))
  );
  const nextRevisions = { ...currentState.entityRevisions };
  for (const revKey of snap.removedEntityRevisionKeys) {
    delete nextRevisions[revKey];
  }

  const nextPersonReminders = { ...(currentState.moduleState.personReminders || {}) };
  for (const rk of snap.removedPersonReminderKeys) {
    delete nextPersonReminders[rk];
  }

  const nextReminders = { ...currentState.moduleState.reminders };
  for (const mId of snap.clearedSelfReminderModuleIds) {
    if (nextReminders[mId]) {
      nextReminders[mId] = { ...nextReminders[mId], enabled: false, dismissedIds: [] };
    }
  }

  const nextSetupDone = { ...currentState.moduleState.setupDone };
  for (const mId of snap.clearedSetupDoneModuleIds) {
    nextSetupDone[mId] = false;
  }

  const nextPeriodByPerson = { ...(currentState.moduleState.periodByPerson || {}) };
  for (const pid of snap.removedPeriodPersonIds) delete nextPeriodByPerson[pid];
  const nextPregnancyByPerson = { ...(currentState.moduleState.pregnancyByPerson || {}) };
  for (const pid of snap.removedPregnancyPersonIds) delete nextPregnancyByPerson[pid];
  const nextDeliveryByPerson = { ...(currentState.moduleState.deliveryByPerson || {}) };
  for (const pid of snap.removedDeliveryPersonIds) delete nextDeliveryByPerson[pid];

  const remainingChildren = snap.clearedChildSelf
    ? currentState.moduleState.child.profiles.filter((c) => !removedChildIds.has(c.id))
    : currentState.moduleState.child.profiles.filter((c) => !removedChildIds.has(c.id));

  const nextMs: ModuleState = {
    ...currentState.moduleState,
    setupDone: nextSetupDone,
    reminders: nextReminders,
    personReminders: nextPersonReminders,
    vaccination: {
      ...currentState.moduleState.vaccination,
      dob: snap.clearedSelfVaccinationDob ? '' : currentState.moduleState.vaccination.dob,
      targetPersonId:
        snap.resetSelfVaccinationTarget &&
        removedDepIds.has(currentState.moduleState.vaccination.targetPersonId)
          ? 'self'
          : currentState.moduleState.vaccination.targetPersonId,
      entries: currentState.moduleState.vaccination.entries.filter((e) => !removedVacIds.has(e.id)),
    },
    period: snap.clearedPeriodSelf ? createEmptyPeriodData() : currentState.moduleState.period,
    periodByPerson: nextPeriodByPerson,
    tips: snap.clearedTips
      ? {
          interests: [],
          ageGroup: currentState.moduleState.tips.ageGroup || 'adult',
          paused: false,
          readTipIds: [],
        }
      : currentState.moduleState.tips,
    pregnancy: snap.clearedPregnancySelf
      ? createEmptyPregnancyData()
      : currentState.moduleState.pregnancy,
    pregnancyByPerson: nextPregnancyByPerson,
    delivery: snap.clearedDeliverySelf
      ? createEmptyDeliveryData()
      : currentState.moduleState.delivery,
    deliveryByPerson: nextDeliveryByPerson,
    child: {
      profiles: remainingChildren,
      selectedChildId: remainingChildren.some(
        (c) => c.id === currentState.moduleState.child.selectedChildId
      )
        ? currentState.moduleState.child.selectedChildId
        : remainingChildren[0]?.id || '',
    },
  };

  const nextShares = currentState.shareSessions.map((s) => {
    const remainingReportIds = s.reportIds.filter((rid) => !committedReportIds.has(rid));
    const shouldRevoke =
      s.status === 'active' &&
      (revokedShareIds.has(s.id) || s.reportIds.some((rid) => committedReportIds.has(rid)));
    if (shouldRevoke) {
      return {
        ...s,
        status: 'revoked' as const,
        reportIds: remainingReportIds,
        audit: [
          ...s.audit,
          {
            id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            sessionId: s.id,
            timestamp: nowIso,
            action: 'revoked' as const,
            detail: {
              bn: 'সংশ্লিষ্ট মডিউল বা সদস্যের ইতিহাস মুছে ফেলায় শেয়ার সেশন বাতিল হয়েছে',
              en: 'Share session revoked after clearing associated person/module history',
            },
          },
        ],
      };
    }
    return remainingReportIds.length !== s.reportIds.length
      ? { ...s, reportIds: remainingReportIds }
      : s;
  });

  return {
    nextState: {
      moduleState: nextMs,
      dependents: nextDependents,
      invitations: nextInvitations,
      reports: nextReports,
      shareSessions: nextShares,
      syncQueue: nextQueue,
      entityRevisions: nextRevisions,
    },
    action: 'apply_committed_and_clear',
    applied: true,
  };
}
