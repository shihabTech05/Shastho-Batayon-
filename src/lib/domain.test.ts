import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_SHARE_CODE_ATTEMPTS,
  applyConflictResolution,
  buildPendingModuleDeleteSnapshot,
  canTrackModuleForPerson,
  clearModuleHistoryInState,
  computePregnancyProgress,
  computeSchematicDistanceKm,
  countUniqueSucceededSyncOps,
  deleteBlobsAtomicallyWithCompensation,
  detectUrgentHealthSignal,
  enqueueDeduplicatedSync,
  estimateNextPeriodDate,
  extractReportFixture,
  filterDirectoryItems,
  formatLocalizedAuthorizedNote,
  formatLocalizedDocumentType,
  formatLocalizedProvider,
  formatLocalizedSharedSummaryText,
  getApplicableModuleIds,
  getAuthorizedSharedSummary,
  getCompletedAgeYearsFromDob,
  getCycleVisualSummary,
  getDailyTipsSummary,
  getDeliveryDataForPerson,
  getEligibleCaregiverDependents,
  getLegacySyncRevisionKey,
  getPeriodDataForPerson,
  getPersonReminderSetting,
  getPregnancyDataForPerson,
  getSyncRevisionKey,
  hydrateSyncRecordState,
  isChildDependentRelationship,
  isDependentEligibleForModule,
  isExplicitAdultRelationship,
  isModuleApplicableForUser,
  markTipReadInList,
  migrateLegacySyncRevisions,
  normalizeReadTipIds,
  normalizeStrandedConversations,
  normalizeStrandedSyncQueue,
  readSyncRevisionForItem,
  reconcileDeletedReportInSnapshot,
  reconcilePendingModuleDeletionJournal,
  removeSyncQueueItemsForPerson,
  searchFeedItems,
  validateShareCodeAttempt,
  type PendingModuleDeleteJournal,
} from './domainLogic';
import {
  analyzeField,
  buildComparableReportTrends,
  buildReportAnalysisSummary,
  extractMeasurementMethod,
  inferComparableKey,
  isReportSampleOrigin,
  parseReferenceRange,
  parseStrictNumericValue,
} from './reportAnalysis';
import {
  DIRECTORY_ITEMS,
  INITIAL_FAMILY_DEPENDENTS,
  INITIAL_FEED_ITEMS,
  INITIAL_REPORTS,
  createEmptyModuleState,
  createInitialModuleState,
} from '../data/fixtures';
import { findLocationCoords } from '../data/locations';
import { isValidRealDateIso, localTodayIso } from './dates';
import { authAdapter } from './mockServices';
import { geminiJiggashaClient, probeJiggashaAvailability } from './jiggashaClient';
import { ownerSnapshotKey, ownerStorageKey } from './storage';
import {
  createSampleReportFile,
  detectVerifiedSampleKeyFromBlob,
  validateReportFileBytes,
} from './sampleFiles';
import {
  isValidBdMobile,
  isValidDobIso,
  isValidMeasurementValue,
  isValidOtp,
  normalizeBdMobile,
  normalizeOtp,
} from './validation';
import {
  buildVaccinationCsv,
  computeVaccinationStats,
  formatPersonAgeLabel,
  getVaccineGuideInfo,
} from './vaccineGuide';
import {
  getPregnancyStageGuide,
  getPregnancyWeekDetails,
  getTrimesterGuide,
  isBpElevated,
} from './pregnancyGuide';
import type { ChatConversation, FamilyInvitation, ShareSession, SyncQueueItem, UserProfile, VaccinationEntry } from '../types';

test('BD mobile and Bengali digit validation', () => {
  assert.equal(normalizeBdMobile('+88 ০১৭০০-০০০০০১'), '01700000001');
  assert.equal(isValidBdMobile('০১৭০০০০০০০১'), true);
  assert.equal(isValidBdMobile('01200000001'), false);
  assert.equal(normalizeOtp('১২৩৪৫৬'), '123456');
  assert.equal(isValidOtp('১২৩৪৫৬'), true);
  assert.equal(isValidOtp('12345'), false);
});

test('Timezone-safe calendar dates, leap years, DOB, and measurement validation', () => {
  assert.equal(isValidRealDateIso('2024-02-29'), true);
  assert.equal(isValidRealDateIso('2025-02-29'), false);
  assert.equal(isValidRealDateIso('2026-02-30'), false);
  assert.equal(isValidRealDateIso('2026-13-01'), false);
  assert.equal(isValidRealDateIso('2026-12-01'), true);

  const refNow = new Date('2026-12-30T10:00:00Z');
  assert.equal(isValidDobIso('2026-12-30', refNow), true);
  assert.equal(isValidDobIso('2026-12-31', refNow), false);
  assert.equal(isValidDobIso('2025-02-29', refNow), false);
  assert.equal(localTodayIso(refNow), '2026-12-30');

  assert.deepEqual(isValidMeasurementValue('১২.৫', 0.5, 120), { ok: true, value: 12.5 });
  assert.deepEqual(isValidMeasurementValue('-3', 0.5, 120), { ok: false });
  assert.deepEqual(isValidMeasurementValue('', 0.5, 120), { ok: false });
});

test('DASH-04: Period tracker (MOD-02) is strictly excluded for male users', () => {
  assert.equal(isModuleApplicableForUser('MOD-02', 'male'), false);
  assert.equal(isModuleApplicableForUser('MOD-02', 'female'), true);
  assert.equal(getApplicableModuleIds('male').includes('MOD-02'), false);
  assert.equal(getApplicableModuleIds('female').includes('MOD-02'), true);
});

test('SRCH-02 & SRCH-03: Bilingual disease search, typos, feed results, and nearest-first ordering', () => {
  const feverDocs = filterDirectoryItems(DIRECTORY_ITEMS, {
    category: 'doctor',
    query: 'জ্বর',
    location: { divisionId: '', districtId: '', upazilaId: '' },
  });
  assert.equal(feverDocs.length >= 1, true);
  assert.equal(feverDocs[0].category, 'doctor');

  // Mild typo tolerance for English query
  const typoHospitals = filterDirectoryItems(DIRECTORY_ITEMS, {
    category: 'hospital',
    query: 'hosptal',
    location: { divisionId: '', districtId: '', upazilaId: '' },
  });
  assert.equal(typoHospitals.length >= 1, true);

  // Unified search includes public Health Feed items
  const feedMatches = searchFeedItems(INITIAL_FEED_ITEMS, {
    query: 'টিকা',
    location: { divisionId: '', districtId: '', upazilaId: '' },
    category: 'all',
  });
  assert.equal(feedMatches.length >= 1, true);

  const pharmacies = filterDirectoryItems(DIRECTORY_ITEMS, {
    category: 'pharmacy',
    query: '',
    location: { divisionId: '', districtId: '', upazilaId: '' },
    sortNearestFrom: { x: 458, y: 488 },
  });
  assert.equal(pharmacies[0].id, 'pharm-2');
  assert.equal((pharmacies[0].simulatedDistanceKm ?? 99) < (pharmacies[1].simulatedDistanceKm ?? 99), true);
  assert.equal(computeSchematicDistanceKm(0, 0, 10, 0) > 0, true);
});

test('REC-02: Only explicitly verified sample keys extract fixture values; unknown uploads fabricate nothing', () => {
  const known = extractReportFixture('cbc');
  assert.equal(known.status, 'confirmed');
  assert.equal(known.fields.length > 0, true);

  const unknown = extractReportFixture(undefined);
  assert.equal(unknown.status, 'needs_review');
  assert.equal(unknown.fields.length, 0);
  assert.equal(unknown.extractionSource, 'none');
});

test('AUTH-01: Demo OTP challenge validates expiry, wrong code, and resend invalidation', () => {
  const t0 = 1_700_000_000_000;
  const res1 = authAdapter.createOtpChallenge('01711111111', t0);
  assert.equal(res1.ok, true);
  if (!res1.ok) return;
  const ch1 = res1.challenge;

  assert.deepEqual(authAdapter.verifyOtpChallenge(ch1, ch1.id, ch1.code, t0 + 5_000), { ok: true });
  assert.deepEqual(authAdapter.verifyOtpChallenge(ch1, ch1.id, '000000', t0 + 5_000), {
    ok: false,
    error: 'invalid_otp',
  });
  assert.deepEqual(authAdapter.verifyOtpChallenge(ch1, ch1.id, ch1.code, ch1.expiresAt + 1), {
    ok: false,
    error: 'expired',
  });

  const res2 = authAdapter.createOtpChallenge('01711111111', t0 + 10_000);
  assert.equal(res2.ok, true);
  if (!res2.ok) return;
  assert.deepEqual(authAdapter.verifyOtpChallenge(ch1, res2.challenge.id, ch1.code, t0 + 15_000), {
    ok: false,
    error: 'superseded',
  });
});

test('SHARE-03/05: QR code challenge enforces valid, malformed, wrong, locked, expired, revoked, missing', () => {
  const future = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const past = new Date(Date.now() - 1000).toISOString();
  const baseSession: ShareSession = {
    id: 'sb_qr_test',
    ownerId: 'u1',
    code: '654321',
    personId: 'u1',
    personName: 'Test',
    scope: 'full_history',
    createdAt: new Date().toISOString(),
    expiresAt: future,
    status: 'active',
    failedAttempts: 0,
    reportIds: [],
    audit: [],
  };

  assert.equal(validateShareCodeAttempt(baseSession, '654321'), 'valid');
  assert.equal(validateShareCodeAttempt(baseSession, '৬৫৪৩২১'), 'valid');
  assert.equal(validateShareCodeAttempt(baseSession, '12'), 'malformed');
  assert.equal(validateShareCodeAttempt(baseSession, '000000'), 'wrong_code');
  assert.equal(
    validateShareCodeAttempt({ ...baseSession, failedAttempts: MAX_SHARE_CODE_ATTEMPTS }, '654321'),
    'locked'
  );
  assert.equal(validateShareCodeAttempt({ ...baseSession, status: 'revoked' }, '654321'), 'revoked');
  assert.equal(validateShareCodeAttempt({ ...baseSession, expiresAt: past }, '654321'), 'expired');
  assert.equal(validateShareCodeAttempt(undefined, '654321'), 'not_found');
});

test('Pregnancy progress, cycle estimate (Dhaka/UTC identical), and owner-scoped sync dedup', () => {
  const now = new Date('2026-12-30T00:00:00Z');
  const prog = computePregnancyProgress('2027-06-20', now);
  assert.ok(prog);
  assert.equal(prog.trimester >= 1 && prog.trimester <= 3, true);
  assert.equal(estimateNextPeriodDate('2026-12-01', 28), '2026-12-29');
  assert.equal(estimateNextPeriodDate('2026-02-30', 28), null);

  // Deduplicates matching ownerId + personId + pending
  const q1 = enqueueDeduplicatedSync([], {
    id: 's1',
    ownerId: 'uA',
    personId: 'uA',
    entityType: 'module',
    entityId: 'MOD-01',
    summary: { bn: '১', en: '1' },
    createdAt: '2026-12-30T00:00:00Z',
    status: 'pending',
    retryCount: 0,
  });
  const q2 = enqueueDeduplicatedSync(q1, {
    id: 's2',
    ownerId: 'uA',
    personId: 'uA',
    entityType: 'module',
    entityId: 'MOD-01',
    summary: { bn: '২', en: '2' },
    createdAt: '2026-12-30T00:01:00Z',
    status: 'pending',
    retryCount: 0,
  });
  assert.equal(q2.length, 1);
  assert.equal(q2[0].id, 's2');

  // Different owner or person stays separate
  const q3 = enqueueDeduplicatedSync(q2, {
    id: 's3',
    ownerId: 'uB',
    personId: 'uB',
    entityType: 'module',
    entityId: 'MOD-01',
    summary: { bn: '৩', en: '3' },
    createdAt: '2026-12-30T00:02:00Z',
    status: 'pending',
    retryCount: 0,
  });
  assert.equal(q3.length, 2);

  // Does not clobber syncing or conflict item
  const qConflict = enqueueDeduplicatedSync(
    [
      {
        id: 'sc',
        ownerId: 'uA',
        personId: 'uA',
        entityType: 'module',
        entityId: 'MOD-01',
        summary: { bn: 'দ্বন্দ্ব', en: 'Conflict' },
        createdAt: '2026-12-30T00:00:00Z',
        status: 'conflict',
        retryCount: 0,
      },
    ],
    {
      id: 's4',
      ownerId: 'uA',
      personId: 'uA',
      entityType: 'module',
      entityId: 'MOD-01',
      summary: { bn: 'নতুন', en: 'New' },
      createdAt: '2026-12-30T00:03:00Z',
      status: 'pending',
      retryCount: 0,
    }
  );
  assert.equal(qConflict.length, 2);
});

test('CHAT-04: Pre-network urgent health red-flag detector catches BN and EN emergencies without false positives', () => {
  assert.equal(detectUrgentHealthSignal('severe chest pain and difficulty breathing'), true);
  assert.equal(detectUrgentHealthSignal('প্রচণ্ড বুকে ব্যথা ও শ্বাসকষ্ট হচ্ছে'), true);
  assert.equal(detectUrgentHealthSignal('unconscious patient with heavy bleeding'), true);
  assert.equal(detectUrgentHealthSignal('Where is the nearest government vaccination centre?'), false);
  assert.equal(detectUrgentHealthSignal('সরকারি টিকাদান কেন্দ্র কোথায়?'), false);
});

test('REC-01 & REC-02: Exact sample bytes pass; forged PDF stubs and malformed blobs are rejected', async () => {
  for (const key of ['cbc', 'sugar', 'prescription'] as const) {
    const sampleBlob = createSampleReportFile(key).blob;
    assert.equal(await detectVerifiedSampleKeyFromBlob(sampleBlob), key);
    const sampleValidation = await validateReportFileBytes(sampleBlob, 'application/pdf', 10 * 1024 * 1024);
    assert.equal(sampleValidation.valid, true, `Sample ${key} PDF should pass structural validation`);
  }

  // Marker-only fake text masquerading as PDF must fail BOTH validation and sample detection
  const markerOnly = new Blob(['%SB_SAMPLE_FIXTURE:cbc%'], { type: 'application/pdf' });
  assert.equal(await detectVerifiedSampleKeyFromBlob(markerOnly), undefined);
  const badPdfValidation = await validateReportFileBytes(markerOnly, 'application/pdf', 10 * 1024 * 1024);
  assert.equal(badPdfValidation.valid, false);

  // Forged minimal text containing %PDF/endobj/xref/startxref/%%EOF without valid xref/Pages/Page MUST fail REC-01
  const forgedStubPdf = new Blob(
    ['%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\nxref\n0 1\nstartxref\n0\n%%EOF\n%SB_SAMPLE_FIXTURE:cbc%'],
    { type: 'application/pdf' }
  );
  assert.equal((await validateReportFileBytes(forgedStubPdf, 'application/pdf', 10 * 1024 * 1024)).valid, false);
  assert.equal(await detectVerifiedSampleKeyFromBlob(forgedStubPdf), undefined);

  // Genuinely valid minimal 3-object PDF (Catalog -> Pages -> Page with real xref offsets) passes validation but extracts nothing
  const header = '%PDF-1.4\n';
  const obj1 = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  const obj2 = '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n';
  const obj3 = '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>\nendobj\n';
  const off1 = header.length;
  const off2 = off1 + obj1.length;
  const off3 = off2 + obj2.length;
  const xrefOff = off3 + obj3.length;
  const pad = (n: number) => String(n).padStart(10, '0');
  const validCustomPdfStr =
    `${header}${obj1}${obj2}${obj3}` +
    `xref\n0 4\n0000000000 65535 f \n${pad(off1)} 00000 n \n${pad(off2)} 00000 n \n${pad(off3)} 00000 n \n` +
    `trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${xrefOff}\n%%EOF\n`;
  const customPdf = new Blob([validCustomPdfStr], { type: 'application/pdf' });
  assert.equal((await validateReportFileBytes(customPdf, 'application/pdf', 10 * 1024 * 1024)).valid, true);
  assert.equal(await detectVerifiedSampleKeyFromBlob(customPdf), undefined);

  // Bad PNG header is rejected
  const fakePng = new Blob(['not a real png file'], { type: 'image/png' });
  assert.equal((await validateReportFileBytes(fakePng, 'image/png', 10 * 1024 * 1024)).valid, false);
});

test('AUTH-05: findRegisteredAccount uses localUsers authoritatively without resurrecting deleted demo accounts', () => {
  assert.equal(authAdapter.findRegisteredAccount('01700000001', []), null);
  const found = authAdapter.findRegisteredAccount('01700000099', [
    {
      id: 'user-custom',
      mobile: '01700000099',
      name: 'Custom',
      dob: '1995-01-01',
      sex: 'female',
      divisionId: 'dhaka',
      districtId: 'dhaka_d',
      upazilaId: 'savar',
      consentTerms: true,
      consentRecords: true,
      consentTips: false,
      createdAt: '2026-12-30T00:00:00Z',
    },
  ]);
  assert.equal(found?.id, 'user-custom');
});

test('FAM-03: getAuthorizedSharedSummary strictly enforces recipient-granted scopes', () => {
  const baseInv: FamilyInvitation = {
    id: 'inv-1',
    kind: 'member',
    mobile: '01800000001',
    name: 'Relative',
    relationship: 'parent',
    status: 'accepted',
    direction: 'outgoing',
    scopes: ['view_basic'],
    sentAt: '2026-12-30',
    updatedAt: '2026-12-30',
    sharedSummary: {
      vaccineUpcoming: 'Next vaccine: Jan 2027',
      latestReportTitle: 'Blood report',
      remindersActive: 2,
    },
  };
  const basicOnly = getAuthorizedSharedSummary(baseInv);
  assert.ok(basicOnly?.basicNote);
  assert.match(basicOnly!.basicNote!.en, /vaccines and medical reports excluded/i);
  assert.equal(basicOnly?.vaccineUpcoming, undefined);
  assert.equal(basicOnly?.remindersActive, undefined);
  assert.equal(basicOnly?.latestReportTitle, undefined);

  const basicAndReminders = getAuthorizedSharedSummary({
    ...baseInv,
    scopes: ['view_basic', 'view_reminders'],
  });
  assert.match(basicAndReminders!.basicNote!.en, /medical reports excluded/i);
  assert.doesNotMatch(basicAndReminders!.basicNote!.en, /vaccines/i);
  assert.equal(basicAndReminders?.remindersActive, 2);

  const remindersOnly = getAuthorizedSharedSummary({ ...baseInv, scopes: ['view_reminders'] });
  assert.equal(remindersOnly?.remindersActive, 2);
  assert.equal(remindersOnly?.vaccineUpcoming, 'Next vaccine: Jan 2027');
  assert.equal(remindersOnly?.latestReportTitle, undefined);

  const reportsOnly = getAuthorizedSharedSummary({ ...baseInv, scopes: ['view_reports'] });
  assert.equal(reportsOnly?.latestReportTitle, 'Blood report');
  assert.equal(reportsOnly?.vaccineUpcoming, undefined);

  const pending = getAuthorizedSharedSummary({ ...baseInv, status: 'pending' });
  assert.equal(pending, null);
});

test('SRCH-03, OFF-02 & LANG-02: Division-only coords return null, stranded syncing recovers, and document/provider labels localize', () => {
  assert.equal(findLocationCoords('dhaka', '', ''), null);
  assert.notEqual(findLocationCoords('dhaka', 'dhaka_d', ''), null);
  assert.notEqual(findLocationCoords('dhaka', 'dhaka_d', 'savar'), null);

  const recovered = normalizeStrandedSyncQueue([
    {
      id: 'q1',
      ownerId: 'u1',
      entityType: 'module',
      entityId: 'MOD-01',
      summary: { bn: '১', en: '1' },
      createdAt: '2026-12-30T00:00:00Z',
      status: 'syncing',
      retryCount: 0,
    },
  ]);
  assert.equal(recovered[0].status, 'pending');

  assert.equal(formatLocalizedDocumentType('CBC Blood Report', 'bn'), 'সিবিসি রক্ত পরীক্ষা (নমুনা)');
  assert.equal(formatLocalizedDocumentType('Pediatric Checkup Note', 'bn'), 'শিশু স্বাস্থ্য পরীক্ষা নোট (নমুনা)');
  assert.equal(formatLocalizedProvider('সরকারি ল্যাবরেটরি (নমুনা)', 'en'), 'Govt Laboratory (Sample)');
  assert.equal(
    formatLocalizedProvider('Upazila Health Complex OPD (Sample)', 'bn'),
    'উপজেলা স্বাস্থ্য কমপ্লেক্স বহির্বিভাগ (নমুনা)'
  );
});

test('CHAT-03: normalizeStrandedConversations clears ai_responding, strips pending user turn, and restores draft', () => {
  const stranded: ChatConversation[] = [
    {
      id: 'chat-1',
      title: 'Draft question',
      createdAt: '2026-12-30T09:59:00Z',
      updatedAt: '2026-12-30T10:00:00Z',
      lifecycle: 'ai_responding',
      consentToShareContext: false,
      isGuest: true,
      messages: [
        {
          id: 'm1',
          sender: 'user',
          text: 'Old question',
          timestamp: '2026-12-30T09:59:00Z',
        },
        {
          id: 'm2',
          sender: 'ai',
          text: 'Old answer',
          timestamp: '2026-12-30T09:59:05Z',
        },
        {
          id: 'm3',
          sender: 'user',
          text: 'Interrupted follow-up',
          timestamp: '2026-12-30T10:00:00Z',
          pending: true,
        },
      ],
    },
  ];

  const { conversations, recoveredDraft } = normalizeStrandedConversations(stranded);
  assert.equal(recoveredDraft, 'Interrupted follow-up');
  assert.equal(conversations[0].lifecycle, 'response_received');
  assert.equal(conversations[0].messages.length, 2);
  assert.equal(conversations[0].messages.some((m) => m.pending), false);
});

test('NOT-02: getPersonReminderSetting keeps dependent reminders independent from self reminders', () => {
  const ms = createInitialModuleState('female');
  ms.reminders['MOD-01'].enabled = true;
  const selfRem = getPersonReminderSetting(ms, 'MOD-01', 'self', 'en');
  assert.equal(selfRem.enabled, true);

  // Unconfigured dependent must NOT inherit self enabled=true
  const depRem = getPersonReminderSetting(ms, 'MOD-01', 'dep-child-1', 'en');
  assert.equal(depRem.enabled, false);
  assert.equal(depRem.discreet, true);
});

test('OFF-03: applyConflictResolution reconciles supported profile/module fields and keeps unsupported conflicts', () => {
  const ms = createInitialModuleState('female');
  const user: UserProfile = {
    id: 'u1',
    mobile: '01700000001',
    name: 'Rahima',
    dob: '1994-05-14',
    sex: 'female',
    divisionId: 'dhaka',
    districtId: 'dhaka_d',
    upazilaId: 'savar',
    address: 'Old Address',
    consentTerms: true,
    consentRecords: true,
    consentTips: true,
    createdAt: '2026-12-30T00:00:00Z',
  };

  const addrConflict: SyncQueueItem = {
    id: 'c1',
    entityType: 'profile',
    entityId: 'u1',
    fieldKey: 'address',
    baseRevision: 1,
    revision: 2,
    summary: { bn: 'ঠিকানা', en: 'Address' },
    createdAt: '2026-12-30T00:00:00Z',
    status: 'conflict',
    retryCount: 1,
    localValue: 'Local St',
    remoteValue: 'Remote Rd',
  };
  const addrRes = applyConflictResolution(addrConflict, 'accept_remote', { user, moduleState: ms });
  assert.equal(addrRes.applied, true);
  if (addrRes.applied) assert.equal(addrRes.userPatch?.address, 'Remote Rd');

  const eddConflict: SyncQueueItem = {
    id: 'c2',
    entityType: 'module',
    entityId: 'MOD-04',
    fieldKey: 'pregnancy.edd',
    baseRevision: 1,
    revision: 2,
    summary: { bn: 'তারিখ', en: 'EDD' },
    createdAt: '2026-12-30T00:00:00Z',
    status: 'conflict',
    retryCount: 1,
    localValue: '2027-07-01',
    remoteValue: '2027-07-15',
  };
  const eddRes = applyConflictResolution(eddConflict, 'keep_local', { user, moduleState: ms });
  assert.equal(eddRes.applied, true);
  if (eddRes.applied) assert.equal(eddRes.moduleState?.pregnancy.edd, '2027-07-01');

  const unsupportedConflict: SyncQueueItem = {
    id: 'c3',
    entityType: 'report',
    entityId: 'rep-1',
    summary: { bn: 'অসমর্থিত', en: 'Unsupported' },
    createdAt: '2026-12-30T00:00:00Z',
    status: 'conflict',
    retryCount: 1,
    localValue: 'A',
    remoteValue: 'B',
  };
  const unsupRes = applyConflictResolution(unsupportedConflict, 'keep_local', { user, moduleState: ms });
  assert.equal(unsupRes.applied, false);
});

test('LANG-02: formatLocalizedAuthorizedNote and formatLocalizedSharedSummaryText translate fixtures while preserving user text', () => {
  assert.equal(
    formatLocalizedAuthorizedNote('অভিভাবক কর্তৃক পরিচালিত প্রোফাইল (নমুনা)', 'en'),
    'Caregiver-managed dependent profile (sample)'
  );
  assert.equal(
    formatLocalizedAuthorizedNote('Parent / legal guardian (sample)', 'bn'),
    'অভিভাবক / আইনি দায়িত্বপ্রাপ্ত (নমুনা)'
  );
  assert.equal(formatLocalizedAuthorizedNote('Custom caregiver note #42', 'bn'), 'Custom caregiver note #42');

  assert.equal(
    formatLocalizedSharedSummaryText('পরবর্তী টিকা: জানু ২০২৭ (নমুনা)', 'en'),
    'Next vaccine: Jan 2027 (sample)'
  );
  assert.equal(
    formatLocalizedSharedSummaryText('Sample blood report', 'bn'),
    'রক্তের নমুনা প্রতিবেদন'
  );
  assert.equal(formatLocalizedSharedSummaryText('My custom checkup 2026', 'bn'), 'My custom checkup 2026');
});

test('REC-01: rejects broken /Kids PDF with valid xref offsets and stray /Type /Page object', async () => {
  const header = '%PDF-1.4\n';
  const obj1 = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  const obj2 = '2 0 obj\n<< /Type /Pages /Kids [9 0 R] /Count 1 >>\nendobj\n';
  const obj3 = '3 0 obj\n<< /Type /Page /Parent 2 0 R >>\nendobj\n';
  const off1 = header.length;
  const off2 = off1 + obj1.length;
  const off3 = off2 + obj2.length;
  const xrefOff = off3 + obj3.length;
  const pad = (n: number) => String(n).padStart(10, '0');
  const xref =
    `xref\n0 4\n0000000000 65535 f \n${pad(off1)} 00000 n \n${pad(off2)} 00000 n \n${pad(off3)} 00000 n \n` +
    `trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${xrefOff}\n%%EOF\n`;
  const pdf = header + obj1 + obj2 + obj3 + xref;
  const res = await validateReportFileBytes(new Blob([pdf], { type: 'application/pdf' }), 'application/pdf', 5 * 1024 * 1024);
  assert.deepEqual(res, { valid: false, reason: 'corrupt_pdf' });
});

test('REC-01: rejects 40-byte magic-only PNG and accepts valid 1x1 PNG with IHDR/IDAT/IEND chunks', async () => {
  const forged = new Uint8Array(40);
  forged.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const forgedRes = await validateReportFileBytes(new Blob([forged], { type: 'image/png' }), 'image/png', 5 * 1024 * 1024);
  assert.deepEqual(forgedRes, { valid: false, reason: 'corrupt_image' });

  const validPng = Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
    0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0xe0, 0xa8, 0x4f, 0xfd,
    0x0f, 0x00, 0x03, 0x6b, 0x01, 0xec, 0x88, 0xaf, 0xde, 0x82, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45,
    0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
  ]);
  const validRes = await validateReportFileBytes(new Blob([validPng], { type: 'image/png' }), 'image/png', 5 * 1024 * 1024);
  assert.deepEqual(validRes, { valid: true });
});

test('DASH-05: removeSyncQueueItemsForPerson removes dependent MOD-01 queue rows while preserving self', () => {
  const queue: SyncQueueItem[] = [
    {
      id: 'q1',
      entityType: 'module',
      entityId: 'MOD-01',
      personId: 'dep-1',
      summary: { bn: 'নির্ভরশীল টিকা', en: 'Dep vaccine' },
      createdAt: '2026-12-30T00:00:00Z',
      status: 'pending',
      retryCount: 0,
    },
    {
      id: 'q2',
      entityType: 'module',
      entityId: 'MOD-01',
      personId: 'self',
      summary: { bn: 'নিজের টিকা', en: 'Self vaccine' },
      createdAt: '2026-12-30T00:00:00Z',
      status: 'pending',
      retryCount: 0,
    },
    {
      id: 'q3',
      entityType: 'family',
      entityId: 'dep-1',
      summary: { bn: 'নির্ভরশীল তথ্য', en: 'Dep profile' },
      createdAt: '2026-12-30T00:00:00Z',
      status: 'pending',
      retryCount: 0,
    },
  ];
  const remaining = removeSyncQueueItemsForPerson(queue, 'dep-1');
  assert.deepEqual(remaining.map((q) => q.id), ['q2']);
});

test('OFF-02 & UX-03: countUniqueSucceededSyncOps deduplicates report queue item and report row', () => {
  const pending: SyncQueueItem[] = [
    {
      id: 'q-rep-1',
      entityType: 'report',
      entityId: 'rep-1',
      summary: { bn: 'রিপোর্ট', en: 'Report' },
      createdAt: '2026-12-30T00:00:00Z',
      status: 'pending',
      retryCount: 0,
    },
    {
      id: 'q-mod-1',
      entityType: 'module',
      entityId: 'MOD-01',
      summary: { bn: 'মডিউল', en: 'Module' },
      createdAt: '2026-12-30T00:00:00Z',
      status: 'pending',
      retryCount: 0,
    },
  ];
  // 1 report (present in both queue & reportIds) + 1 module = 2 unique ops (NOT 3)
  assert.equal(countUniqueSucceededSyncOps(pending, new Set(['rep-1']), new Set()), 2);
  // Missing metadata on rep-1 puts it in failedEntityIds -> only q-mod-1 counts as succeeded (1)
  assert.equal(countUniqueSucceededSyncOps(pending, new Set(), new Set(['rep-1'])), 1);
});

test('NOT-02: getPersonReminderSetting keeps self and dependent MOD-01 reminder state independent', () => {
  const ms = createInitialModuleState('female');
  ms.reminders['MOD-01'] = { enabled: true, frequency: 'weekly', language: 'bn', discreet: true, dismissedIds: [] };
  ms.personReminders = {
    'MOD-01:self': { enabled: false, frequency: 'weekly', language: 'bn', discreet: true, dismissedIds: [] },
    'MOD-01:dep-1': { enabled: true, frequency: 'daily', language: 'en', discreet: true, dismissedIds: [] },
  };
  assert.equal(getPersonReminderSetting(ms, 'MOD-01', 'self', 'bn').enabled, false);
  assert.equal(getPersonReminderSetting(ms, 'MOD-01', 'dep-1', 'en').enabled, true);
  assert.equal(getPersonReminderSetting(ms, 'MOD-01', 'dep-2', 'en').enabled, false);
});

test('CHAT-01: 503 MISSING_KEY returns error without static-guide masking; 404 static host labels non-AI; 200 labels Gemini', async () => {
  const originalFetch = globalThis.fetch;
  try {
    // 1. 503 MISSING_KEY must NEVER be masked by static guide
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: false, code: 'MISSING_KEY', message: 'Key missing' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;
    const res503 = await geminiJiggashaClient.send(
      [{ role: 'user', text: 'Where is the nearest govt hospital?' }],
      'en'
    );
    assert.equal(res503.ok, false);
    if (!res503.ok) {
      assert.equal(res503.code, 'MISSING_KEY');
    }

    // 2. 404 static host (e.g. GitHub Pages) returns explicitly non-AI static guide label
    globalThis.fetch = (async () =>
      new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain' } })) as typeof fetch;
    const res404 = await geminiJiggashaClient.send(
      [{ role: 'user', text: 'Where is the nearest govt hospital?' }],
      'en'
    );
    assert.equal(res404.ok, true);
    if (res404.ok) {
      assert.equal(res404.model, 'shastho-batayon-guide');
      assert.match(res404.message.sourceLabel?.en || '', /Static — not live AI/i);
      assert.match(res404.message.sourceLabel?.bn || '', /লাইভ AI নয়/);
    }

    // 3. 200 live server response carries explicit Gemini sourceLabel
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          ok: true,
          model: 'gemini-3.5-flash-lite',
          reply: {
            answer: 'Visit your nearest government Upazila Health Complex.',
            needsHuman: false,
            urgency: 'routine',
            sourceLabel: 'DGHS Public Health Guidance',
            suggestedRoute: 'search',
            suggestedSearchCategory: 'pharmacy',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;
    const res200 = await geminiJiggashaClient.send(
      [{ role: 'user', text: 'Where can I get free medicine?' }],
      'en'
    );
    assert.equal(res200.ok, true);
    if (res200.ok) {
      assert.equal(res200.model, 'gemini-3.5-flash-lite');
      assert.match(res200.message.sourceLabel?.en || '', /Gemini/);
      assert.match(res200.message.sourceLabel?.bn || '', /Gemini/);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('CHAT-03: normalizeStrandedConversations drops 0-message ghost thread while recovering first-turn draft', () => {
  const ghost: ChatConversation[] = [
    {
      id: 'chat-ghost',
      title: 'First question interrupted by reload',
      createdAt: '2026-12-30T10:00:00Z',
      updatedAt: '2026-12-30T10:00:00Z',
      lifecycle: 'ai_responding',
      consentToShareContext: false,
      isGuest: false,
      messages: [
        {
          id: 'm1',
          sender: 'user',
          text: 'First question interrupted by reload',
          timestamp: '2026-12-30T10:00:00Z',
          pending: true,
        },
      ],
    },
  ];
  const { conversations, recoveredDraft } = normalizeStrandedConversations(ghost);
  assert.equal(recoveredDraft, 'First question interrupted by reload');
  assert.equal(conversations.length, 0);
});

test('REC-01: rejects truncated JPEG without EOI and magic-only WebP without VP8 chunk; accepts valid minimal JPEG/WebP', async () => {
  // Truncated JPEG (missing FF D9 EOI)
  const truncatedJpg = new Uint8Array(40);
  truncatedJpg.set([0xff, 0xd8, 0xff, 0xe0], 0);
  assert.deepEqual(
    await validateReportFileBytes(new Blob([truncatedJpg], { type: 'image/jpeg' }), 'image/jpeg', 5 * 1024 * 1024),
    { valid: false, reason: 'corrupt_image' }
  );

  // Valid minimal JPEG header + EOI
  const validJpg = new Uint8Array(40);
  validJpg.set([0xff, 0xd8, 0xff, 0xe0], 0);
  validJpg.set([0xff, 0xd9], 38);
  assert.deepEqual(
    await validateReportFileBytes(new Blob([validJpg], { type: 'image/jpeg' }), 'image/jpeg', 5 * 1024 * 1024),
    { valid: true }
  );

  // Magic-only WebP without VP8/VP8L/VP8X chunk
  const forgedWebp = new Uint8Array(32);
  forgedWebp.set([0x52, 0x49, 0x46, 0x46, 24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x00, 0x00, 0x00, 0x00], 0);
  assert.deepEqual(
    await validateReportFileBytes(new Blob([forgedWebp], { type: 'image/webp' }), 'image/webp', 5 * 1024 * 1024),
    { valid: false, reason: 'corrupt_image' }
  );

  // Valid minimal WebP with VP8L chunk
  const validWebp = new Uint8Array(32);
  validWebp.set(
    [0x52, 0x49, 0x46, 0x46, 24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4c],
    0
  );
  assert.deepEqual(
    await validateReportFileBytes(new Blob([validWebp], { type: 'image/webp' }), 'image/webp', 5 * 1024 * 1024),
    { valid: true }
  );
});

test('REC-06 / SHARE-04: canonical ownerSnapshotKey matches data bucket and reconcileDeletedReportInSnapshot removes report, queue, and revokes active share', () => {
  assert.equal(ownerSnapshotKey('user-rahima'), ownerStorageKey('user-rahima', 'data'));
  assert.notEqual(ownerSnapshotKey('user-rahima'), ownerStorageKey('user-rahima', 'private'));

  const snapshot = {
    reports: [
      { id: 'rep-del', personId: 'user-rahima' },
      { id: 'rep-keep', personId: 'user-rahima' },
    ],
    syncQueue: [
      { entityId: 'rep-del', localPayload: { action: 'report_upload_queued', reportId: 'rep-del' } },
      { entityId: 'MOD-01', localPayload: { action: 'vaccine_add', reportId: 'rep-del' } },
      { entityId: 'rep-keep', localPayload: { action: 'report_upload_queued', reportId: 'rep-keep' } },
    ],
    shareSessions: [
      {
        id: 'sb_qr_active',
        ownerId: 'user-rahima',
        code: '123456',
        personId: 'user-rahima',
        personName: 'Rahima',
        scope: 'full_history' as const,
        createdAt: '2026-12-30T00:00:00Z',
        expiresAt: '2027-01-30T00:00:00Z',
        status: 'active' as const,
        failedAttempts: 0,
        reportIds: ['rep-del', 'rep-keep'],
        audit: [],
      },
      {
        id: 'sb_qr_other_person',
        ownerId: 'user-rahima',
        code: '654321',
        personId: 'dep-child-1',
        personName: 'Child',
        scope: 'full_history' as const,
        createdAt: '2026-12-30T00:00:00Z',
        expiresAt: '2027-01-30T00:00:00Z',
        status: 'active' as const,
        failedAttempts: 0,
        reportIds: ['rep-child'],
        audit: [],
      },
    ],
  };

  const reconciled = reconcileDeletedReportInSnapshot(snapshot, 'rep-del', 'user-rahima', '2027-01-01T00:00:00Z');
  assert.deepEqual(reconciled.reports.map((r) => r.id), ['rep-keep']);
  assert.deepEqual(reconciled.syncQueue.map((q) => q.entityId), ['rep-keep']);
  const affectedSession = reconciled.shareSessions.find((s) => s.id === 'sb_qr_active');
  assert.equal(affectedSession?.status, 'revoked');
  assert.deepEqual(affectedSession?.reportIds, ['rep-keep']);
  assert.equal(affectedSession?.audit.length, 1);
  assert.equal(reconciled.shareSessions.find((s) => s.id === 'sb_qr_other_person')?.status, 'active');
});

test('OFF-03: enqueueDeduplicatedSync preserves distinct dependent_vaccine_add operations while coalescing same record edits', () => {
  // Case A: Two distinct dependent_vaccine_add operations WITHOUT entryId
  const noIdA: SyncQueueItem = {
    id: 'sq-a',
    ownerId: 'uA',
    personId: 'dep-1',
    entityType: 'module',
    entityId: 'MOD-01',
    fieldKey: 'other',
    localPayload: { action: 'dependent_vaccine_add', personId: 'dep-1', vaccineName: 'Polio', dueDate: '2027-01-10' },
    summary: { bn: 'পোলিও', en: 'Polio' },
    createdAt: '2027-01-01T00:00:00Z',
    status: 'pending',
    retryCount: 0,
  };
  const noIdB: SyncQueueItem = {
    ...noIdA,
    id: 'sq-b',
    localPayload: { action: 'dependent_vaccine_add', personId: 'dep-1', vaccineName: 'Measles', dueDate: '2027-02-10' },
    summary: { bn: 'হাম', en: 'Measles' },
    createdAt: '2027-01-01T00:01:00Z',
  };
  const preservedNoId = enqueueDeduplicatedSync(enqueueDeduplicatedSync([], noIdA), noIdB);
  assert.equal(preservedNoId.length, 2);

  // Case B: Two distinct dependent_vaccine_add operations WITH distinct entryIds + edit to first entryId
  const withIdA: SyncQueueItem = { ...noIdA, id: 'sq-1', localPayload: { action: 'dependent_vaccine_add', entryId: 'vac-1', vaccineName: 'Polio' } };
  const withIdB: SyncQueueItem = { ...noIdB, id: 'sq-2', localPayload: { action: 'dependent_vaccine_add', entryId: 'vac-2', vaccineName: 'Measles' } };
  const editIdA: SyncQueueItem = { ...withIdA, id: 'sq-3', localPayload: { action: 'vaccine_edit', entryId: 'vac-1', vaccineName: 'Polio Dose 2' } };
  const qWithIds = enqueueDeduplicatedSync(
    enqueueDeduplicatedSync(enqueueDeduplicatedSync([], withIdA), withIdB),
    editIdA
  );
  assert.equal(qWithIds.length, 2);
  assert.deepEqual(qWithIds.map((q) => q.id).sort(), ['sq-2', 'sq-3']);

  // Case C: Two distinct child measurements for the SAME childId both survive
  const meas1: SyncQueueItem = {
    id: 'sq-m1',
    ownerId: 'uA',
    personId: 'dep-1',
    entityType: 'module',
    entityId: 'MOD-06',
    fieldKey: 'other',
    localPayload: { action: 'child_measurement_add', childId: 'child-1', measurementId: 'm-1', weightKg: 8.1 },
    summary: { bn: 'ওজন ১', en: 'Weight 1' },
    createdAt: '2027-01-01T00:00:00Z',
    status: 'pending',
    retryCount: 0,
  };
  const meas2: SyncQueueItem = {
    ...meas1,
    id: 'sq-m2',
    localPayload: { action: 'child_measurement_add', childId: 'child-1', measurementId: 'm-2', weightKg: 8.4 },
    summary: { bn: 'ওজন ২', en: 'Weight 2' },
  };
  assert.equal(enqueueDeduplicatedSync(enqueueDeduplicatedSync([], meas1), meas2).length, 2);
});

test('CHAT-01: probeJiggashaAvailability truthfully distinguishes gemini_ready, unconfigured, and static_guide', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: true, chatConfigured: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;
    assert.equal(await probeJiggashaAvailability(), 'gemini_ready');

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: true, chatConfigured: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;
    assert.equal(await probeJiggashaAvailability(), 'unconfigured');

    globalThis.fetch = (async () =>
      new Response('<!doctype html><html></html>', {
        status: 404,
        headers: { 'Content-Type': 'text/html' },
      })) as typeof fetch;
    assert.equal(await probeJiggashaAvailability(), 'static_guide');

    globalThis.fetch = (async () =>
      new Response('<!doctype html><html></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      })) as typeof fetch;
    assert.equal(await probeJiggashaAvailability(), 'static_guide');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('OFF-03 (Checkpoint 3): canonical revision keys stay coherent across queue, conflict resolution, and legacy migration without conflating siblings', () => {
  const vacA: SyncQueueItem = {
    id: 'sq-v1',
    ownerId: 'user-rahima',
    personId: 'dep-1',
    entityType: 'module',
    entityId: 'MOD-01',
    fieldKey: 'other',
    baseRevision: 1,
    revision: 2,
    localPayload: { action: 'dependent_vaccine_add', entryId: 'vac-1', vaccineName: 'Polio' },
    summary: { bn: 'পোলিও', en: 'Polio' },
    createdAt: '2027-01-01T00:00:00Z',
    status: 'pending',
    retryCount: 0,
  };
  const vacB: SyncQueueItem = {
    ...vacA,
    id: 'sq-v2',
    localPayload: { action: 'dependent_vaccine_add', entryId: 'vac-2', vaccineName: 'Measles' },
    summary: { bn: 'হাম', en: 'Measles' },
  };

  // Canonical keys for distinct records never collide, and legacy key is NOT used for multi-record module entries
  assert.notEqual(getSyncRevisionKey(vacA), getSyncRevisionKey(vacB));
  const revisionsWithNewRecord = {
    [getSyncRevisionKey(vacA)]: 2,
    [getLegacySyncRevisionKey(vacA)]: 9, // obsolete module-level legacy key must NOT conflate vac-2
  };
  assert.equal(readSyncRevisionForItem(revisionsWithNewRecord, vacA), 2);
  assert.equal(readSyncRevisionForItem(revisionsWithNewRecord, vacB), 0);

  // Stale conflict against canonical profile revision 3 must be detected as stale (3 > 2), NOT miss as 0
  const profileEdit: SyncQueueItem = {
    id: 'sq-p1',
    ownerId: 'user-rahima',
    personId: 'user-rahima',
    entityType: 'profile',
    entityId: 'user-rahima',
    fieldKey: 'address',
    baseRevision: 1,
    revision: 2,
    localPayload: { address: 'New Address' },
    summary: { bn: 'ঠিকানা', en: 'Address' },
    createdAt: '2027-01-01T00:00:00Z',
    status: 'conflict',
    retryCount: 1,
  };
  const canonicalProfileKey = getSyncRevisionKey(profileEdit);
  assert.equal(readSyncRevisionForItem({ [canonicalProfileKey]: 3 }, profileEdit), 3);
  assert.equal((profileEdit.revision ?? 1) < readSyncRevisionForItem({ [canonicalProfileKey]: 3 }, profileEdit), true);

  // Legacy 1:1 profile revision key migrates cleanly to canonical address key without resetting revision
  const migrated = migrateLegacySyncRevisions(
    { 'profile:user-rahima:user-rahima': 4, 'module:MOD-01:dep-1': 5 },
    [vacA, vacB]
  );
  assert.equal(migrated[canonicalProfileKey], 4);
  assert.equal(migrated[getSyncRevisionKey(vacA)], undefined);
  assert.equal(migrated[getSyncRevisionKey(vacB)], undefined);
});

test('OFF-03 (Checkpoint 3): composeSameRecordPendingSync preserves creation fields across add->edit->done, add->delete, multi-field edits, and independent dependents', () => {
  const addOp: SyncQueueItem = {
    id: 'sq-1',
    ownerId: 'user-rahima',
    personId: 'dep-1',
    entityType: 'module',
    entityId: 'MOD-01',
    fieldKey: 'other',
    baseRevision: 0,
    revision: 1,
    localPayload: {
      action: 'vaccine_add',
      entryId: 'vac-100',
      vaccineName: 'TT-3',
      dueDate: '2027-02-01',
      status: 'upcoming',
    },
    summary: { bn: 'টিটি-৩', en: 'TT-3' },
    createdAt: '2027-01-01T00:00:00Z',
    status: 'pending',
    retryCount: 0,
  };

  // add -> done retains creation fields AND updated status AND ordered operations
  const toggleOp: SyncQueueItem = {
    ...addOp,
    id: 'sq-2',
    baseRevision: 1,
    revision: 2,
    localPayload: {
      action: 'vaccine_toggle',
      entryId: 'vac-100',
      status: 'completed',
      completedDate: '2027-02-02',
    },
    summary: { bn: 'টিটি-৩ সম্পন্ন', en: 'TT-3 done' },
    createdAt: '2027-01-01T00:01:00Z',
  };
  const qAddDone = enqueueDeduplicatedSync(enqueueDeduplicatedSync([], addOp), toggleOp);
  assert.equal(qAddDone.length, 1);
  assert.equal(qAddDone[0].baseRevision, 0);
  assert.equal(qAddDone[0].revision, 2);
  assert.equal(qAddDone[0].localPayload?.action, 'vaccine_add');
  assert.equal(qAddDone[0].localPayload?.latestAction, 'vaccine_toggle');
  assert.equal(qAddDone[0].localPayload?.vaccineName, 'TT-3');
  assert.equal(qAddDone[0].localPayload?.dueDate, '2027-02-01');
  assert.equal(qAddDone[0].localPayload?.status, 'completed');
  assert.equal(qAddDone[0].localPayload?.completedDate, '2027-02-02');
  assert.equal((qAddDone[0].localPayload?.operations as unknown[]).length, 2);

  // add -> edit -> done preserves edited field + original dueDate + final completed status
  const editDueOp: SyncQueueItem = {
    ...addOp,
    id: 'sq-edit',
    baseRevision: 1,
    revision: 2,
    localPayload: { action: 'vaccine_edit', entryId: 'vac-100', notes: 'Upazila clinic' },
  };
  const toggleAfterEdit: SyncQueueItem = {
    ...toggleOp,
    id: 'sq-done',
    baseRevision: 2,
    revision: 3,
  };
  const qAddEditDone = enqueueDeduplicatedSync(
    enqueueDeduplicatedSync(enqueueDeduplicatedSync([], addOp), editDueOp),
    toggleAfterEdit
  );
  assert.equal(qAddEditDone.length, 1);
  assert.equal(qAddEditDone[0].baseRevision, 0);
  assert.equal(qAddEditDone[0].revision, 3);
  assert.equal(qAddEditDone[0].localPayload?.vaccineName, 'TT-3');
  assert.equal(qAddEditDone[0].localPayload?.notes, 'Upazila clinic');
  assert.equal(qAddEditDone[0].localPayload?.status, 'completed');
  assert.equal((qAddEditDone[0].localPayload?.operations as unknown[]).length, 3);

  // Edit two different fields on same existing record retains BOTH fields
  const editFieldA: SyncQueueItem = {
    ...addOp,
    id: 'sq-fa',
    localPayload: { action: 'vaccine_edit', entryId: 'vac-200', dueDate: '2027-04-01' },
  };
  const editFieldB: SyncQueueItem = {
    ...addOp,
    id: 'sq-fb',
    revision: 2,
    localPayload: { action: 'vaccine_edit', entryId: 'vac-200', notes: 'Morning slot' },
  };
  const qTwoFields = enqueueDeduplicatedSync(enqueueDeduplicatedSync([], editFieldA), editFieldB);
  assert.equal(qTwoFields.length, 1);
  assert.equal(qTwoFields[0].localPayload?.dueDate, '2027-04-01');
  assert.equal(qTwoFields[0].localPayload?.notes, 'Morning slot');

  // add -> delete preserves durable delete action + deleted flag + ordered operations
  const deleteOp: SyncQueueItem = {
    ...addOp,
    id: 'sq-del',
    revision: 3,
    localPayload: { action: 'vaccine_delete', entryId: 'vac-100' },
  };
  const qAddDelete = enqueueDeduplicatedSync(qAddDone, deleteOp);
  assert.equal(qAddDelete.length, 1);
  assert.equal(qAddDelete[0].localPayload?.action, 'vaccine_delete');
  assert.equal(qAddDelete[0].localPayload?.deleted, true);
  assert.equal(qAddDelete[0].localPayload?.initialAction, 'vaccine_add');
  assert.equal((qAddDelete[0].localPayload?.operations as unknown[]).length, 3);

  // Two distinct dependents stay completely separate
  const dep2Op: SyncQueueItem = { ...addOp, id: 'sq-dep2', personId: 'dep-2' };
  assert.equal(enqueueDeduplicatedSync(qAddDone, dep2Op).length, 2);

  // Pure profile replacement coalesces cleanly without unbounded operations array
  const prof1: SyncQueueItem = {
    id: 'p1',
    ownerId: 'uA',
    personId: 'uA',
    entityType: 'profile',
    entityId: 'uA',
    fieldKey: 'address',
    baseRevision: 1,
    revision: 2,
    localPayload: { address: 'Old' },
    summary: { bn: '১', en: '1' },
    createdAt: '2027-01-01T00:00:00Z',
    status: 'pending',
    retryCount: 0,
  };
  const prof2: SyncQueueItem = { ...prof1, id: 'p2', baseRevision: 2, revision: 3, localPayload: { address: 'New' } };
  const qProf = enqueueDeduplicatedSync(enqueueDeduplicatedSync([], prof1), prof2);
  assert.equal(qProf.length, 1);
  assert.equal(qProf[0].baseRevision, 1);
  assert.equal(qProf[0].revision, 3);
  assert.equal(qProf[0].localPayload?.address, 'New');
  assert.equal(qProf[0].localPayload?.operations, undefined);
});

test('OFF-03 (Checkpoint 4): dependent vaccine add->done->undo->done durably clears completedDate across JSON persistence and matches hydrated visible state', () => {
  const mk = (
    id: string,
    rev: number,
    baseRev: number,
    personId: string,
    localPayload: Record<string, unknown>
  ): SyncQueueItem => ({
    id,
    ownerId: 'user-rahima',
    personId,
    entityType: 'module',
    entityId: 'MOD-01',
    fieldKey: 'other',
    baseRevision: baseRev,
    revision: rev,
    localPayload,
    summary: { bn: 'টিকা', en: 'Vaccine' },
    createdAt: `2027-01-01T00:0${rev}:00Z`,
    status: 'pending',
    retryCount: 0,
  });

  // 1) add -> done -> undo (even when producer passes completedDate: undefined like old repro!)
  const depAdd = mk('v-1', 1, 0, 'dep-1', {
    action: 'dependent_vaccine_add',
    entryId: 'vac-cp4-1',
    personId: 'dep-1',
    vaccineName: 'MR-2',
    dueDate: '2027-02-01',
    status: 'upcoming',
  });
  const depDone = mk('v-2', 2, 1, 'dep-1', {
    action: 'dependent_vaccine_toggle',
    entryId: 'vac-cp4-1',
    personId: 'dep-1',
    status: 'completed',
    completedDate: '2027-02-02',
  });
  const depUndoUndef = mk('v-3', 3, 2, 'dep-1', {
    action: 'dependent_vaccine_toggle',
    entryId: 'vac-cp4-1',
    personId: 'dep-1',
    status: 'upcoming',
    completedDate: undefined,
  });

  const qUndo = enqueueDeduplicatedSync(
    enqueueDeduplicatedSync(enqueueDeduplicatedSync([], depAdd), depDone),
    depUndoUndef
  );
  const qUndoReloaded: SyncQueueItem[] = JSON.parse(JSON.stringify(qUndo));
  assert.equal(qUndoReloaded.length, 1);
  assert.equal(qUndoReloaded[0].baseRevision, 0);
  assert.equal(qUndoReloaded[0].revision, 3);
  assert.equal(qUndoReloaded[0].localPayload?.action, 'dependent_vaccine_add');
  assert.equal(qUndoReloaded[0].localPayload?.initialAction, 'dependent_vaccine_add');
  assert.equal(qUndoReloaded[0].localPayload?.latestAction, 'dependent_vaccine_toggle');
  assert.equal(qUndoReloaded[0].localPayload?.vaccineName, 'MR-2');
  assert.equal(qUndoReloaded[0].localPayload?.dueDate, '2027-02-01');
  assert.equal(qUndoReloaded[0].localPayload?.status, 'upcoming');
  assert.equal(qUndoReloaded[0].localPayload?.completedDate, null);
  assert.deepEqual(qUndoReloaded[0].localPayload?.clearedFields, ['completedDate']);

  const opsUndo = qUndoReloaded[0].localPayload?.operations as Record<string, unknown>[];
  assert.equal(opsUndo.length, 3);
  assert.equal(opsUndo[0].action, 'dependent_vaccine_add');
  assert.equal(opsUndo[1].completedDate, '2027-02-02');
  assert.equal(opsUndo[2].status, 'upcoming');
  assert.equal(opsUndo[2].completedDate, null);
  assert.deepEqual(opsUndo[2].clearedFields, ['completedDate']);

  // Hydrated visible record MUST match local UI state (no stale completedDate)
  const hydratedAfterUndo = hydrateSyncRecordState(
    { entryId: 'vac-cp4-1', status: 'completed', completedDate: '2027-02-02' },
    qUndoReloaded[0].localPayload
  );
  assert.equal(hydratedAfterUndo.status, 'upcoming');
  assert.equal(hydratedAfterUndo.completedDate, undefined);
  assert.equal(hydratedAfterUndo.vaccineName, 'MR-2');
  assert.equal(hydratedAfterUndo.dueDate, '2027-02-01');

  // Unrelated edit after undo must preserve explicit clear
  const depEdit = mk('v-4', 4, 3, 'dep-1', {
    action: 'vaccine_edit',
    entryId: 'vac-cp4-1',
    notes: 'Savar EPI booth',
  });
  const qUndoEdit = enqueueDeduplicatedSync(qUndoReloaded, depEdit);
  assert.equal(qUndoEdit[0].localPayload?.completedDate, null);
  assert.deepEqual(qUndoEdit[0].localPayload?.clearedFields, ['completedDate']);
  assert.equal(qUndoEdit[0].localPayload?.notes, 'Savar EPI booth');

  // 2) Re-mark done restores concrete completedDate and clears clearedFields
  const depReDone = mk('v-5', 5, 4, 'dep-1', {
    action: 'dependent_vaccine_toggle',
    entryId: 'vac-cp4-1',
    personId: 'dep-1',
    status: 'completed',
    completedDate: '2027-02-05',
  });
  const qReDone: SyncQueueItem[] = JSON.parse(
    JSON.stringify(enqueueDeduplicatedSync(qUndoEdit, depReDone))
  );
  assert.equal(qReDone[0].baseRevision, 0);
  assert.equal(qReDone[0].revision, 5);
  assert.equal(qReDone[0].localPayload?.status, 'completed');
  assert.equal(qReDone[0].localPayload?.completedDate, '2027-02-05');
  assert.equal(qReDone[0].localPayload?.clearedFields, undefined);
  assert.equal((qReDone[0].localPayload?.operations as unknown[]).length, 5);

  const hydratedReDone = hydrateSyncRecordState(hydratedAfterUndo, qReDone[0].localPayload);
  assert.equal(hydratedReDone.status, 'completed');
  assert.equal(hydratedReDone.completedDate, '2027-02-05');
});

test('OFF-03 (Checkpoint 4): existing self & dependent vaccine done->undo and standalone offline undo preserve durable clear and independent people', () => {
  const mkToggle = (
    id: string,
    rev: number,
    baseRev: number,
    personId: string,
    entryId: string,
    action: 'vaccine_toggle' | 'dependent_vaccine_toggle',
    status: 'completed' | 'upcoming',
    completedDate: string | null,
    omitDate = false
  ): SyncQueueItem => ({
    id,
    ownerId: 'user-rahima',
    personId,
    entityType: 'module',
    entityId: 'MOD-01',
    fieldKey: 'other',
    baseRevision: baseRev,
    revision: rev,
    localPayload: omitDate
      ? { action, entryId, personId, status }
      : {
          action,
          entryId,
          personId,
          status,
          completedDate,
          ...(status === 'upcoming' ? { clearedFields: ['completedDate'] } : {}),
        },
    summary: { bn: 'হালনাগাদ', en: 'Updated' },
    createdAt: `2027-01-01T01:0${rev}:00Z`,
    status: 'pending',
    retryCount: 0,
  });

  // Self existing vaccine: done -> undo (bare status: upcoming with omitted date after JSON strip)
  const selfDone = mkToggle('s1', 2, 1, 'self', 'vac-self-1', 'vaccine_toggle', 'completed', '2027-03-01');
  const selfUndoBare = mkToggle('s2', 3, 2, 'self', 'vac-self-1', 'vaccine_toggle', 'upcoming', null, true);
  // Dependent 1 existing vaccine: done -> undo with explicit null + clearedFields
  const dep1Done = mkToggle('d1a', 2, 1, 'dep-1', 'vac-dep-1', 'dependent_vaccine_toggle', 'completed', '2027-03-02');
  const dep1Undo = mkToggle('d1b', 3, 2, 'dep-1', 'vac-dep-1', 'dependent_vaccine_toggle', 'upcoming', null);
  // Dependent 2 standalone undo (was marked done online, undone offline)
  const dep2StandaloneUndo = mkToggle('d2', 4, 3, 'dep-2', 'vac-dep-2', 'dependent_vaccine_toggle', 'upcoming', null);

  let queue: SyncQueueItem[] = [];
  queue = enqueueDeduplicatedSync(queue, selfDone);
  queue = enqueueDeduplicatedSync(queue, selfUndoBare);
  queue = enqueueDeduplicatedSync(queue, dep1Done);
  queue = enqueueDeduplicatedSync(queue, dep1Undo);
  queue = enqueueDeduplicatedSync(queue, dep2StandaloneUndo);

  const persisted: SyncQueueItem[] = JSON.parse(JSON.stringify(queue));
  assert.equal(persisted.length, 3);

  const selfItem = persisted.find((q) => q.personId === 'self')!;
  const dep1Item = persisted.find((q) => q.personId === 'dep-1')!;
  const dep2Item = persisted.find((q) => q.personId === 'dep-2')!;

  assert.equal(selfItem.localPayload?.status, 'upcoming');
  assert.equal(selfItem.localPayload?.completedDate, null);
  assert.deepEqual(selfItem.localPayload?.clearedFields, ['completedDate']);
  assert.equal(selfItem.baseRevision, 1);
  assert.equal(selfItem.revision, 3);
  const selfHydrated = hydrateSyncRecordState(
    { entryId: 'vac-self-1', vaccineName: 'TT-2', status: 'completed', completedDate: '2027-03-01' },
    selfItem.localPayload
  );
  assert.equal(selfHydrated.completedDate, undefined);
  assert.equal(selfHydrated.vaccineName, 'TT-2');

  assert.equal(dep1Item.localPayload?.status, 'upcoming');
  assert.equal(dep1Item.localPayload?.completedDate, null);
  assert.deepEqual(dep1Item.localPayload?.clearedFields, ['completedDate']);
  assert.equal(dep1Item.baseRevision, 1);
  assert.equal(dep1Item.revision, 3);

  assert.equal(dep2Item.localPayload?.status, 'upcoming');
  assert.equal(dep2Item.localPayload?.completedDate, null);
  assert.deepEqual(dep2Item.localPayload?.clearedFields, ['completedDate']);
  assert.equal(dep2Item.baseRevision, 3);
  assert.equal(dep2Item.revision, 4);

  // Deleting dep1 vac-dep-1 after undo preserves durable delete and explicit clear
  const dep1Delete: SyncQueueItem = {
    ...dep1Item,
    id: 'd1c',
    revision: 4,
    baseRevision: 3,
    localPayload: { action: 'dependent_vaccine_delete', entryId: 'vac-dep-1', personId: 'dep-1' },
  };
  const afterDel = enqueueDeduplicatedSync(persisted, dep1Delete);
  const delItem = afterDel.find((q) => q.personId === 'dep-1')!;
  assert.equal(delItem.localPayload?.action, 'dependent_vaccine_delete');
  assert.equal(delItem.localPayload?.deleted, true);
  assert.equal(delItem.localPayload?.completedDate, null);
  assert.equal((delItem.localPayload?.operations as unknown[]).length, 3);
  assert.equal(afterDel.filter((q) => q.personId !== 'dep-1').length, 2);
});

test('MOD-02: getCycleVisualSummary computes phases, 7-day strip, ring dots, and safe fallback', () => {
  const menstrual = getCycleVisualSummary('2027-01-01', 28, 5, '2027-01-03');
  assert.ok(menstrual.nextPeriodDate);
  assert.equal(menstrual.cycleDay, 3);
  assert.equal(menstrual.phase, 'menstrual');
  assert.equal(menstrual.weekStrip.length, 7);
  assert.equal(menstrual.ringDots.length, 28);
  assert.equal(menstrual.weekStrip.filter((d) => d.isToday).length, 1);

  const follicular = getCycleVisualSummary('2027-01-01', 28, 5, '2027-01-08');
  assert.equal(follicular.phase, 'follicular');

  const ovulation = getCycleVisualSummary('2027-01-01', 28, 5, '2027-01-14');
  assert.equal(ovulation.phase, 'ovulation');
  assert.match(ovulation.pregnancyChanceLabel.en, /Higher/i);

  const luteal = getCycleVisualSummary('2027-01-01', 28, 5, '2027-01-22');
  assert.equal(luteal.phase, 'luteal');
  assert.match(luteal.pregnancyChanceLabel.en, /Low/i);

  const empty = getCycleVisualSummary('', 28, 5, '2027-01-03');
  assert.equal(empty.nextPeriodDate, null);
  assert.equal(empty.weekStrip.length, 7);
  assert.equal(empty.ringDots.length, 28);
});

test('DASH-04 / Caregiver: male self MOD-02 stays blocked while wife/female dependent tracking works in isolated records', () => {
  const wife = {
    id: 'dep-wife-1',
    kind: 'dependent' as const,
    name: 'ফারজানা আক্তার',
    relationship: 'spouse',
    dob: '1995-05-10',
    sex: 'female' as const,
    authorizedNote: 'Spouse',
    enabledModules: ['MOD-02', 'MOD-04', 'MOD-05'] as const,
    vaccineCount: 0,
    reportCount: 0,
    createdAt: '2027-01-01',
  };
  const wifeDep = { ...wife, enabledModules: [...wife.enabledModules] };
  const sonDep = {
    id: 'dep-son-1',
    kind: 'dependent' as const,
    name: 'রাফি',
    relationship: 'child',
    dob: '2022-03-01',
    sex: 'male' as const,
    authorizedNote: 'Child',
    enabledModules: ['MOD-01', 'MOD-06'] as import('../types').ModuleId[],
    vaccineCount: 0,
    reportCount: 0,
    createdAt: '2027-01-01',
  };

  // Male personal MOD-02 remains strictly excluded
  assert.equal(isModuleApplicableForUser('MOD-02', 'male'), false);
  assert.equal(canTrackModuleForPerson('male', 'MOD-02', 'self', [wifeDep, sonDep]), false);

  // Male caregiver CAN track wife's MOD-02, MOD-04, and MOD-05
  assert.equal(canTrackModuleForPerson('male', 'MOD-02', wifeDep.id, [wifeDep, sonDep]), true);
  assert.equal(canTrackModuleForPerson('male', 'MOD-04', wifeDep.id, [wifeDep, sonDep]), true);
  assert.equal(canTrackModuleForPerson('male', 'MOD-05', wifeDep.id, [wifeDep, sonDep]), true);

  // Male caregiver CANNOT track male dependent for MOD-02 / MOD-04 / MOD-05
  assert.equal(canTrackModuleForPerson('male', 'MOD-02', sonDep.id, [wifeDep, sonDep]), false);
  assert.equal(canTrackModuleForPerson('male', 'MOD-04', sonDep.id, [wifeDep, sonDep]), false);
  assert.equal(canTrackModuleForPerson('male', 'MOD-05', sonDep.id, [wifeDep, sonDep]), false);

  assert.deepEqual(
    getEligibleCaregiverDependents([wifeDep, sonDep], 'MOD-04').map((d) => d.id),
    [wifeDep.id]
  );

  // Per-person isolation for period, pregnancy, and delivery
  const state = createInitialModuleState('male');
  state.period.lastPeriodStart = '2026-12-01';
  state.periodByPerson = {
    [wifeDep.id]: {
      lastPeriodStart: '2026-12-20',
      cycleLength: 30,
      periodLength: 5,
      logs: [],
    },
  };
  assert.equal(getPeriodDataForPerson(state, wifeDep.id).lastPeriodStart, '2026-12-20');
  assert.equal(getPeriodDataForPerson(state, 'self').lastPeriodStart, '2026-12-01');
  assert.equal(getPeriodDataForPerson(state, 'dep-other').lastPeriodStart, '');

  state.pregnancyByPerson = {
    [wifeDep.id]: {
      edd: '2027-07-15',
      isClinicianConfirmed: false,
      appointments: [],
      notes: 'Wife antenatal note',
    },
  };
  assert.equal(getPregnancyDataForPerson(state, wifeDep.id).edd, '2027-07-15');
  assert.notEqual(getPregnancyDataForPerson(state, 'self').notes, 'Wife antenatal note');

  state.deliveryByPerson = {
    [wifeDep.id]: {
      edd: '2027-07-15',
      preferredFacility: 'Rajshahi Medical College Hospital',
      emergencyContact: '16263',
      reusedFromPregnancy: true,
      checklist: [],
    },
  };
  assert.equal(
    getDeliveryDataForPerson(state, wifeDep.id).preferredFacility,
    'Rajshahi Medical College Hospital'
  );
  assert.notEqual(
    getDeliveryDataForPerson(state, 'self').preferredFacility,
    'Rajshahi Medical College Hospital'
  );
});

test('MOD-01: vaccineGuide resolves Bangladesh EPI vaccines, combined 5-in-1 components, and safe generic fallback', () => {
  const tt = getVaccineGuideInfo({ vaccineName: { bn: 'টিটি ডোজ ১', en: 'TT Dose 1' } });
  assert.equal(tt.key, 'tt');
  assert.equal(tt.protectsAgainst.some((d) => d.id === 'tetanus'), true);

  const penta = getVaccineGuideInfo({ vaccineName: { bn: 'পেন্টাভ্যালেন্ট', en: 'Pentavalent (5-in-1)' } });
  assert.equal(penta.key, 'penta');
  assert.equal(penta.combinedComponents?.length, 5);
  assert.equal(penta.protectsAgainst.length, 5);

  assert.equal(getVaccineGuideInfo({ vaccineName: { bn: 'ওরাল পোলিও', en: 'OPV' } }).key, 'polio');
  assert.equal(getVaccineGuideInfo({ vaccineName: { bn: 'বিসিজি', en: 'BCG' } }).key, 'bcg');
  assert.equal(getVaccineGuideInfo({ vaccineName: { bn: 'হাম-রুবেলা', en: 'MR' } }).key, 'mr');
  assert.equal(getVaccineGuideInfo({ vaccineName: { bn: 'মৌসুমি ফ্লু', en: 'Seasonal Flu' } }).key, 'flu');

  const custom = getVaccineGuideInfo({ vaccineName: { bn: 'অজানা টিকা', en: 'Custom Travel Shot' } });
  assert.equal(custom.key, 'general');
  assert.equal(custom.protectsAgainst.length >= 1, true);
});

test('MOD-01: computeVaccinationStats, formatPersonAgeLabel, and buildVaccinationCsv work accurately across timezones', () => {
  assert.deepEqual(computeVaccinationStats([], '2027-01-01'), {
    total: 0,
    completed: 0,
    upcoming: 0,
    missed: 0,
    percent: 0,
    status: 'empty',
    nextDue: null,
    daysUntilNext: null,
  });

  const sample: VaccinationEntry[] = [
    {
      id: 'v1',
      personId: 'self',
      vaccineName: { bn: 'টিটি-১', en: 'TT "Dose" 1' },
      dueDate: '2026-12-01',
      completedDate: '2026-12-01',
      status: 'completed',
      source: { bn: 'ইপিআই', en: 'EPI Schedule' },
    },
    {
      id: 'v2',
      personId: 'self',
      vaccineName: { bn: 'টিটি-২', en: 'TT Dose 2' },
      dueDate: '2027-01-15',
      status: 'upcoming',
      source: { bn: 'ইপিআই', en: 'EPI Schedule' },
    },
    {
      id: 'v3',
      personId: 'self',
      vaccineName: { bn: 'ফ্লু', en: 'Seasonal Flu' },
      dueDate: '2026-12-20',
      status: 'missed',
      source: { bn: 'ব্যক্তিগত', en: 'Personal' },
    },
  ];
  const mixed = computeVaccinationStats(sample, '2027-01-01');
  assert.equal(mixed.status, 'missed');
  assert.equal(mixed.completed, 1);
  assert.equal(mixed.upcoming, 1);
  assert.equal(mixed.missed, 1);
  assert.equal(mixed.percent, 33);
  assert.equal(mixed.nextDue?.id, 'v2');
  assert.equal(mixed.daysUntilNext, 14);

  const allDone = computeVaccinationStats(
    sample.map((s) => ({ ...s, status: 'completed' })),
    '2027-01-01'
  );
  assert.equal(allDone.status, 'all_done');
  assert.equal(allDone.percent, 100);
  assert.equal(allDone.nextDue, null);

  assert.equal(formatPersonAgeLabel('2026-12-22', 'en', '2027-01-01'), '10d old');
  assert.equal(formatPersonAgeLabel('2026-09-01', 'bn', '2027-01-01'), '৪ মাস');
  assert.equal(formatPersonAgeLabel('2000-01-01', 'en', '2027-01-01'), '27 yrs');
  assert.equal(formatPersonAgeLabel('2028-01-01', 'en', '2027-01-01'), '');
  assert.equal(formatPersonAgeLabel('invalid', 'en', '2027-01-01'), '');

  const csv = buildVaccinationCsv('Rahima', '1994-05-14', sample);
  assert.match(csv, /"Person","DOB","Vaccine \(EN\)"/);
  assert.match(csv, /"TT ""Dose"" 1"/);
});

test('MOD-04: pregnancyGuide calculates week+day, trimester, size stage (weeks 1-42), and BP threshold cleanly', () => {
  assert.equal(getPregnancyWeekDetails('invalid', '2027-01-01'), null);
  assert.equal(getPregnancyWeekDetails('', '2027-01-01'), null);

  // Rahima sample EDD 2027-06-20 on 2027-01-01 => 170 days remaining => 110 elapsed days => Week 15, +5 days (Trimester 2)
  const w15 = getPregnancyWeekDetails('2027-06-20', '2027-01-01');
  assert.ok(w15);
  assert.equal(w15.week, 15);
  assert.equal(w15.extraDays, 5);
  assert.equal(w15.daysRemaining, 170);
  assert.equal(w15.weeksRemaining, 25);
  assert.equal(w15.trimester, 2);
  assert.equal(w15.lmpApproxIso, '2026-09-13');

  // Trimester 1 boundary (250 days remaining => 30 elapsed => Week 4 +2 days)
  const w4 = getPregnancyWeekDetails('2027-09-08', '2027-01-01');
  assert.ok(w4);
  assert.equal(w4.week, 4);
  assert.equal(w4.trimester, 1);

  // Trimester 3 boundary (50 days remaining => 230 elapsed => Week 32 +6 days)
  const w32 = getPregnancyWeekDetails('2027-02-20', '2027-01-01');
  assert.ok(w32);
  assert.equal(w32.week, 32);
  assert.equal(w32.extraDays, 6);
  assert.equal(w32.trimester, 3);

  // Stage guide coverage 1..42
  for (let wk = 1; wk <= 42; wk++) {
    const stage = getPregnancyStageGuide(wk);
    assert.ok(stage.fruitLabel.en.length > 0 && stage.fruitLabel.bn.length > 0);
    assert.ok(stage.babyHighlight.en.length > 0 && stage.momTip.bn.length > 0);
  }
  assert.equal(getPregnancyStageGuide(15).fruitKey, 'orange');
  assert.equal(getPregnancyStageGuide(32).fruitKey, 'pomelo');
  assert.equal(getPregnancyStageGuide(38).fruitKey, 'miniwatermelon');
  assert.equal(getPregnancyStageGuide(99).fruitKey, 'watermelon');

  assert.equal(getTrimesterGuide(1).checklist.length, 3);
  assert.equal(getTrimesterGuide(3).trimester, 3);

  assert.equal(isBpElevated(120, 80), false);
  assert.equal(isBpElevated(140, 85), true);
  assert.equal(isBpElevated(130, 92), true);
});

test('REC-03/04: strict boundary comparators, ambiguous range rejection, non-reassuring info state, and no minimizing copy', () => {
  // Strict inequality vs inclusive inequality
  const lt = parseReferenceRange('< 7.8');
  assert.ok(lt && lt.max === 7.8 && lt.maxInclusive === false);
  const le = parseReferenceRange('<= 7.8');
  assert.ok(le && le.max === 7.8 && le.maxInclusive === true);
  const gt = parseReferenceRange('> 5.0');
  assert.ok(gt && gt.min === 5.0 && gt.minInclusive === false);

  assert.equal(
    analyzeField(
      { id: 'f1', testName: '2h Post-Meal Glucose', value: '7.8', unit: 'mmol/L', referenceRange: '< 7.8', numericValue: 7.8 },
      'en'
    ).status,
    'outside_range'
  );
  assert.equal(
    analyzeField(
      { id: 'f2', testName: '2h Post-Meal Glucose', value: '7.8', unit: 'mmol/L', referenceRange: '<= 7.8', numericValue: 7.8 },
      'en'
    ).status,
    'normal'
  );
  assert.equal(
    analyzeField(
      { id: 'f3', testName: 'Marker', value: '5.0', unit: 'U', referenceRange: '> 5.0', numericValue: 5.0 },
      'en'
    ).status,
    'outside_range'
  );

  // Ambiguous / multi-condition ranges MUST be rejected cleanly
  assert.equal(parseReferenceRange('12.0-15.5 (male); 11.0-14.0 (female)'), null);
  assert.equal(parseReferenceRange('3.9-5.6 / < 7.8'), null);
  assert.equal(parseReferenceRange('N/A'), null);

  // Synthetic no-range input MUST stay 'info' and never return reassuring normal copy
  const noRangeField = analyzeField(
    { id: 'f4', testName: 'Hemoglobin (Hb)', value: '6.2', unit: 'g/dL', referenceRange: '', numericValue: 6.2 },
    'en'
  );
  assert.equal(noRangeField.status, 'info');
  assert.doesNotMatch(noRangeField.guidance, /within the reported/i);
  assert.doesNotMatch(noRangeField.guidance, /\bnormal\b/i);

  const noRangeReportSummary = buildReportAnalysisSummary(
    {
      id: 'rep-nr',
      ownerId: 'u1',
      personId: 'self',
      personName: 'Rahima',
      documentType: 'CBC Blood Report',
      reportDate: '2027-01-01',
      uploadedAt: '2027-01-01T00:00:00.000Z',
      provider: 'Clinic',
      fileName: 'cbc.png',
      mimeType: 'image/png',
      fileSize: 2048,
      hasOriginalBlob: false,
      status: 'confirmed',
      extractionSource: 'none',
      extractedFields: [
        { id: 'f4', testName: 'Hemoglobin (Hb)', value: '6.2', unit: 'g/dL', referenceRange: '', numericValue: 6.2 },
      ],
    },
    'en'
  );
  assert.equal(noRangeReportSummary.infoCount, 1);
  assert.equal(noRangeReportSummary.normalCount, 0);
  assert.match(noRangeReportSummary.executiveSummary, /could not be automatically compared/i);

  // Far-outside reading has zero minimizing copy
  const farOutReport = buildReportAnalysisSummary(
    {
      id: 'rep-far',
      ownerId: 'u1',
      personId: 'self',
      personName: 'Rahima',
      documentType: 'CBC Blood Report',
      reportDate: '2027-01-01',
      uploadedAt: '2027-01-01T00:00:00.000Z',
      provider: 'Clinic',
      fileName: 'cbc2.png',
      mimeType: 'image/png',
      fileSize: 2048,
      hasOriginalBlob: false,
      status: 'confirmed',
      extractionSource: 'none',
      extractedFields: [
        { id: 'f5', testName: 'Hemoglobin (Hb)', value: '5.2', unit: 'g/dL', referenceRange: '12.0-15.5', numericValue: 5.2 },
      ],
    },
    'en'
  );
  assert.equal(farOutReport.attentionCount, 1);
  assert.doesNotMatch(farOutReport.executiveSummary, /slightly|mild|borderline/i);
  assert.doesNotMatch(farOutReport.analyzedFields[0].guidance, /slightly|borderline/i);
});

test('MOD-02: exact cycle rollover resolves nextPeriodDate === today and future/missing start dates never wrap backward', () => {
  // Exact 28-day rollover on 2027-01-01 from 2026-12-04
  const rollover = getCycleVisualSummary('2026-12-04', 28, 5, '2027-01-01');
  assert.equal(rollover.hasReliableEstimate, true);
  assert.equal(rollover.isFutureStart, false);
  assert.equal(rollover.cycleDay, 1);
  assert.equal(rollover.daysUntilNext, 0);
  assert.equal(rollover.nextPeriodDate, '2027-01-01');

  // Future start date must not wrap backward into fertile/luteal days
  const future = getCycleVisualSummary('2027-01-05', 28, 5, '2027-01-01');
  assert.equal(future.isFutureStart, true);
  assert.equal(future.hasReliableEstimate, false);
  assert.equal(future.nextPeriodDate, null);
  assert.equal(future.weekStrip.every((d) => !d.isPeriod && !d.isFertile), true);

  // Missing or impossible date
  const missing = getCycleVisualSummary('', 28, 5, '2027-01-01');
  assert.equal(missing.hasReliableEstimate, false);
  assert.equal(missing.isFutureStart, false);
  assert.equal(missing.nextPeriodDate, null);
});

test('DASH-05 & NOT-02: clearModuleHistoryInState scopes module/dependent deletion cleanly and isolates personReminders', () => {
  const ms = createInitialModuleState('female');
  ms.personReminders = {
    'MOD-02:dep-wife': { enabled: true, frequency: 'daily', discreet: true, language: 'bn', dismissedIds: [] },
    'MOD-04:dep-wife': { enabled: true, frequency: 'event', discreet: true, language: 'bn', dismissedIds: [] },
    'MOD-05:dep-wife': { enabled: true, frequency: 'event', discreet: true, language: 'bn', dismissedIds: [] },
    'MOD-01:dep-child': { enabled: true, frequency: 'event', discreet: true, language: 'en', dismissedIds: [] },
  };
  ms.period.lastPeriodStart = '2026-12-10';
  ms.periodByPerson = {
    'dep-wife': { lastPeriodStart: '2026-12-18', cycleLength: 29, periodLength: 5, logs: [] },
  };
  ms.pregnancyByPerson = {
    'dep-wife': { edd: '2027-07-01', isClinicianConfirmed: true, notes: 'Wife', appointments: [] },
  };
  ms.deliveryByPerson = {
    'dep-wife': { edd: '2027-07-01', preferredFacility: 'Dhaka MCH', emergencyContact: '16263', reusedFromPregnancy: true, checklist: [] },
  };
  ms.vaccination.entries.push({
    id: 'v-dep-c1',
    personId: 'dep-child',
    vaccineName: { bn: 'বিসিজি', en: 'BCG' },
    dueDate: '2027-01-10',
    status: 'upcoming',
    source: { bn: 'ইপিআই', en: 'EPI' },
  });
  ms.child.profiles = [
    {
      id: 'child-1',
      linkedDependentId: 'dep-child',
      name: 'Baby A',
      dob: '2026-10-01',
      sex: 'female',
      relationship: 'child',
      authorized: true,
      measurements: [],
      appointments: [],
    },
  ];

  assert.equal(getPersonReminderSetting(ms, 'MOD-04', 'dep-wife', 'en').enabled, true);

  const dependents = [
    {
      id: 'dep-wife',
      kind: 'dependent' as const,
      name: 'Wife',
      relationship: 'spouse',
      dob: '1996-01-01',
      sex: 'female' as const,
      authorizedNote: 'Spouse',
      enabledModules: ['MOD-02', 'MOD-04', 'MOD-05'] as import('../types').ModuleId[],
      vaccineCount: 0,
      reportCount: 0,
      createdAt: '2027-01-01',
    },
    {
      id: 'dep-child',
      kind: 'dependent' as const,
      name: 'Baby A',
      relationship: 'child',
      dob: '2026-10-01',
      sex: 'female' as const,
      authorizedNote: 'Child',
      enabledModules: ['MOD-01', 'MOD-06'] as import('../types').ModuleId[],
      vaccineCount: 1,
      reportCount: 1,
      createdAt: '2027-01-01',
    },
  ];

  const reports = [
    {
      id: 'rep-self',
      ownerId: 'u1',
      personId: 'self',
      personName: 'Self',
      documentType: 'CBC Blood Report',
      reportDate: '2027-01-01',
      uploadedAt: '2027-01-01T00:00:00Z',
      provider: 'Clinic',
      fileName: 'self.png',
      mimeType: 'image/png',
      fileSize: 2048,
      hasOriginalBlob: true,
      status: 'confirmed' as const,
      extractionSource: 'ai_sample_fixture' as const,
      extractedFields: [],
    },
    {
      id: 'rep-child',
      ownerId: 'u1',
      personId: 'dep-child',
      personName: 'Baby A',
      documentType: 'CBC Blood Report',
      reportDate: '2027-01-01',
      uploadedAt: '2027-01-01T00:00:00Z',
      provider: 'Clinic',
      fileName: 'child.png',
      mimeType: 'image/png',
      fileSize: 2048,
      hasOriginalBlob: true,
      status: 'confirmed' as const,
      extractionSource: 'ai_sample_fixture' as const,
      extractedFields: [],
    },
  ];

  const shareSessions = [
    {
      id: 'sh-child',
      token: 'tok-c',
      code: '123456',
      personId: 'dep-child',
      personName: 'Baby A',
      scope: 'full_history' as const,
      reportIds: ['rep-child'],
      createdAt: '2027-01-01T00:00:00Z',
      expiresAt: '2027-01-02T00:00:00Z',
      status: 'active' as const,
      failedAttempts: 0,
      audit: [],
    },
    {
      id: 'sh-self',
      token: 'tok-s',
      code: '654321',
      personId: 'self',
      personName: 'Self',
      scope: 'full_history' as const,
      reportIds: ['rep-self'],
      createdAt: '2027-01-01T00:00:00Z',
      expiresAt: '2027-01-02T00:00:00Z',
      status: 'active' as const,
      failedAttempts: 0,
      audit: [],
    },
  ];

  const syncQueue = [
    {
      id: 'q-wife-period',
      entityType: 'module' as const,
      entityId: 'MOD-02',
      personId: 'dep-wife',
      fieldKey: 'other' as const,
      summary: { bn: 'পিরিয়ড', en: 'Period' },
      createdAt: '2027-01-01T00:00:00Z',
      status: 'pending' as const,
      retryCount: 0,
    },
    {
      id: 'q-child-vac',
      entityType: 'module' as const,
      entityId: 'MOD-01',
      personId: 'dep-child',
      fieldKey: 'other' as const,
      summary: { bn: 'টিকা', en: 'Vac' },
      createdAt: '2027-01-01T00:00:00Z',
      status: 'pending' as const,
      retryCount: 0,
    },
  ];

  // Clear wife MOD-02 only: preserves self period, wife pregnancy/delivery, and child records
  const afterWifeMod2 = clearModuleHistoryInState(
    { moduleState: ms, dependents, invitations: [], reports, shareSessions, syncQueue, entityRevisions: {} },
    { moduleId: 'MOD-02', personId: 'dep-wife', selfUserId: 'u1' }
  );
  assert.equal(afterWifeMod2.moduleState.period.lastPeriodStart, '2026-12-10');
  assert.equal(afterWifeMod2.moduleState.periodByPerson?.['dep-wife'], undefined);
  assert.equal(afterWifeMod2.moduleState.personReminders?.['MOD-02:dep-wife'], undefined);
  assert.equal(afterWifeMod2.moduleState.pregnancyByPerson?.['dep-wife']?.edd, '2027-07-01');
  assert.equal(afterWifeMod2.syncQueue.some((q) => q.id === 'q-wife-period'), false);
  assert.equal(afterWifeMod2.syncQueue.some((q) => q.id === 'q-child-vac'), true);

  // Clear single dependent dep-child from MOD-07: removes dep-child reports, shares, child profile, vaccines, queue — preserves self & dep-wife
  const afterChildDelete = clearModuleHistoryInState(
    { moduleState: afterWifeMod2.moduleState, dependents, invitations: [], reports, shareSessions, syncQueue: afterWifeMod2.syncQueue, entityRevisions: {} },
    { moduleId: 'MOD-07', personId: 'dep-child', selfUserId: 'u1' }
  );
  assert.deepEqual(afterChildDelete.dependents.map((d) => d.id), ['dep-wife']);
  assert.equal(afterChildDelete.moduleState.child.profiles.length, 0);
  assert.equal(afterChildDelete.moduleState.vaccination.entries.some((e) => e.personId === 'dep-child'), false);
  assert.deepEqual(afterChildDelete.removedReportIds, [{ id: 'rep-child', personId: 'dep-child' }]);
  assert.deepEqual(afterChildDelete.reports.map((r) => r.id), ['rep-self']);
  assert.equal(afterChildDelete.shareSessions.find((s) => s.id === 'sh-child')?.status, 'revoked');
  assert.equal(afterChildDelete.shareSessions.find((s) => s.id === 'sh-self')?.status, 'active');
  assert.equal(afterChildDelete.syncQueue.some((q) => q.personId === 'dep-child'), false);
  assert.equal(afterChildDelete.moduleState.personReminders?.['MOD-04:dep-wife']?.enabled, true);
});

test('Checkpoint 6A: createEmptyModuleState gives fresh accounts zero fabricated health records and reminders off', () => {
  const freshFemale = createEmptyModuleState(
    {
      dob: '1997-04-12',
      sex: 'female',
    },
    'bn'
  );
  assert.deepEqual(freshFemale.enabledModules, []);
  assert.deepEqual(freshFemale.setupDone, {});
  assert.equal(freshFemale.vaccination.entries.length, 0);
  assert.equal(freshFemale.period.lastPeriodStart, '');
  assert.equal(freshFemale.period.logs.length, 0);
  assert.equal(freshFemale.pregnancy.edd, '');
  assert.equal(freshFemale.pregnancy.appointments.length, 0);
  assert.equal(freshFemale.delivery.edd, '');
  assert.equal(freshFemale.delivery.deliveredDate, undefined);
  assert.equal(freshFemale.child.profiles.length, 0);
  assert.equal(freshFemale.tips.interests.length, 0);
  assert.equal(
    Object.values(freshFemale.reminders).every((r) => r.enabled === false),
    true
  );

  const freshMale = createEmptyModuleState(
    {
      dob: '1992-08-20',
      sex: 'male',
    },
    'en'
  );
  assert.equal(freshMale.moduleOrder.includes('MOD-02'), false);
  assert.equal(freshMale.vaccination.entries.length, 0);
  assert.equal(freshMale.child.profiles.length, 0);
  assert.equal(
    Object.values(freshMale.reminders).every((r) => r.enabled === false),
    true
  );
});

test('Checkpoint 6B: female child dependent is excluded from MOD-02/04/05 while adult female with consent stays eligible', () => {
  const aysha = INITIAL_FAMILY_DEPENDENTS[0]; // 2-year-old female child
  assert.equal(isChildDependentRelationship(aysha.relationship), true);
  assert.equal(isDependentEligibleForModule(aysha, 'MOD-02'), false);
  assert.equal(isDependentEligibleForModule(aysha, 'MOD-04'), false);
  assert.equal(isDependentEligibleForModule(aysha, 'MOD-05'), false);
  assert.equal(isDependentEligibleForModule(aysha, 'MOD-01'), true);
  assert.equal(isDependentEligibleForModule(aysha, 'MOD-06'), true);

  assert.equal(canTrackModuleForPerson('female', 'MOD-02', aysha.id, [aysha]), false);
  assert.equal(canTrackModuleForPerson('female', 'MOD-04', aysha.id, [aysha]), false);
  assert.equal(canTrackModuleForPerson('female', 'MOD-05', aysha.id, [aysha]), false);
  assert.deepEqual(getEligibleCaregiverDependents([aysha], 'MOD-02'), []);
  assert.deepEqual(getEligibleCaregiverDependents([aysha], 'MOD-04'), []);
  assert.deepEqual(getEligibleCaregiverDependents([aysha], 'MOD-05'), []);

  const unconsentedWife = {
    ...aysha,
    id: 'dep-no-consent',
    relationship: 'spouse',
    dob: '1995-05-10',
    authorizedNote: '   ',
  };
  assert.equal(isDependentEligibleForModule(unconsentedWife, 'MOD-02'), false);

  const consentedWife = { ...unconsentedWife, id: 'dep-wife-ok', authorizedNote: 'Authorized caregiver' };
  assert.equal(isDependentEligibleForModule(consentedWife, 'MOD-02'), true);
  assert.equal(isDependentEligibleForModule(consentedWife, 'MOD-04'), true);
  assert.equal(isDependentEligibleForModule(consentedWife, 'MOD-05'), true);
  assert.equal(isDependentEligibleForModule(consentedWife, 'MOD-06'), false);
});

test('Checkpoint 6C: strict numeric parser rejects malformed commas, report wording stays clinically neutral, and trends enforce unit/context matching', () => {
  assert.equal(parseStrictNumericValue('1,2'), undefined);
  assert.equal(parseStrictNumericValue('12,34'), undefined);
  assert.equal(parseStrictNumericValue('1,2,3'), undefined);
  assert.equal(parseStrictNumericValue('abc'), undefined);
  assert.equal(parseStrictNumericValue('11.4'), 11.4);
  assert.equal(parseStrictNumericValue('6,800'), 6800);
  assert.equal(parseStrictNumericValue('245,000'), 245000);
  assert.equal(parseStrictNumericValue('1,50,000'), 150000);
  assert.equal(parseStrictNumericValue('১,৫০,০০০'), 150000);
  assert.equal(parseStrictNumericValue('১১.৪'), 11.4);

  // Malformed comma value must NEVER be parsed as 12 or classified as normal/low/high
  const malformedField = {
    id: 'mf-1',
    testName: 'Hemoglobin',
    value: '1,2',
    unit: 'g/dL',
    referenceRange: '12.0–15.5',
    comparableKey: 'hemoglobin',
  };
  const analyzedMalformed = analyzeField(malformedField, 'en');
  assert.equal(analyzedMalformed.status, 'info');
  assert.equal(parseStrictNumericValue(malformedField.value), undefined);

  // Audit every analyte in BN & EN for absence of unsupported clinical reassurance/minimizing phrases
  const forbiddenPhrases = [
    /no elevated inflammatory/i,
    /rarely a concern/i,
    /completely normal/i,
    /healthy level/i,
    /generally benign/i,
    /usually desirable/i,
    /উল্লেখযোগ্য প্রদাহের লক্ষণ দেখা যাচ্ছে না/,
    /সাধারণত নিরাপদ/,
    /হালকা ঘাটতি/,
  ];
  const keysToAudit = [
    'hemoglobin',
    'wbc',
    'platelets',
    'rbc',
    'hematocrit',
    'esr',
    'glucose_fasting',
    'glucose_pp',
    'hba1c',
    'total_cholesterol',
    'hdl',
    'ldl',
    'triglycerides',
    'tsh',
    'ferritin',
    'vitamin_d',
    'temp_f',
  ];
  for (const key of keysToAudit) {
    for (const val of ['5', '15', '50']) {
      for (const lang of ['en', 'bn'] as const) {
        const res = analyzeField(
          { id: `${key}-${val}`, testName: key, value: val, unit: 'u', referenceRange: '10-20', comparableKey: key },
          lang
        );
        for (const rx of forbiddenPhrases) {
          assert.equal(rx.test(res.guidance), false, `Forbidden phrase ${rx} in ${key}/${lang}: ${res.guidance}`);
        }
      }
    }
  }

  // Comparable trends: uses per-point reported range, blocks mismatched units and incompatible contexts
  const trends = buildComparableReportTrends(INITIAL_REPORTS, 'user-rahima', 'en');
  assert.ok(trends.length >= 2);
  const hbTrend = trends.find((t) => t.key === 'hemoglobin');
  assert.ok(hbTrend);
  assert.equal(hbTrend.pts.length, 2);
  assert.equal(hbTrend.hasSamplePoints, true);
  assert.equal(hbTrend.pts[0].referenceRange, '12.0–15.5');

  // Incompatible unit (mg/dL vs mmol/L) must NOT merge into same trend series
  const mismatchReports = [
    {
      ...INITIAL_REPORTS[0],
      id: 'r-u1',
      reportDate: '2026-10-01',
      extractedFields: [
        { id: 'u1', testName: 'Fasting Blood Sugar', value: '5.5', unit: 'mmol/L', referenceRange: '3.9-5.6', comparableKey: 'glucose_fasting' },
      ],
    },
    {
      ...INITIAL_REPORTS[0],
      id: 'r-u2',
      reportDate: '2026-11-01',
      extractedFields: [
        { id: 'u2', testName: 'Fasting Blood Sugar', value: '99', unit: 'mg/dL', referenceRange: '70-100', comparableKey: 'glucose_fasting' },
      ],
    },
  ];
  assert.equal(buildComparableReportTrends(mismatchReports, 'user-rahima', 'en').length, 0);
});

test('Checkpoint 6D: computePregnancyProgress matches getPregnancyWeekDetails day-for-day and percentage', () => {
  const refNow = new Date('2027-01-02T12:00:00Z');
  const prog = computePregnancyProgress('2027-06-20', refNow);
  const details = getPregnancyWeekDetails('2027-06-20', '2027-01-02');
  assert.ok(prog);
  assert.ok(details);
  assert.equal(prog.weeks, details.week);
  assert.equal(prog.extraDays, details.extraDays);
  assert.equal(prog.elapsedDays, details.elapsedDays);
  assert.equal(prog.daysRemaining, details.daysRemaining);
  assert.equal(prog.trimester, details.trimester);
  assert.equal(prog.percentComplete, details.percentComplete);
  assert.equal(prog.weeks, 15);
  assert.equal(prog.extraDays, 6);
  assert.equal(prog.percentComplete, 40);
});

test('Checkpoint 7A: DOB-aware reproductive eligibility blocks toddlers regardless of relationship label and allows authorized adult daughters', () => {
  const refToday = '2027-01-02';
  const baseToddler = INITIAL_FAMILY_DEPENDENTS[0]; // DOB 2024-08-14 (age 2)
  assert.equal(getCompletedAgeYearsFromDob('2024-08-14', refToday), 2);
  assert.equal(getCompletedAgeYearsFromDob('2000-05-01', refToday), 26);
  assert.equal(getCompletedAgeYearsFromDob('2028-01-01', refToday), null); // future DOB
  assert.equal(isExplicitAdultRelationship('dependent'), false);
  assert.equal(isExplicitAdultRelationship('spouse'), true);

  for (const rel of ['child', 'dependent', 'relative', 'other', 'spouse']) {
    const dep = { ...baseToddler, id: `dep-toddler-${rel}`, relationship: rel, sex: 'female' as const };
    assert.equal(isDependentEligibleForModule(dep, 'MOD-02', refToday), false, `MOD-02 must block toddler (${rel})`);
    assert.equal(isDependentEligibleForModule(dep, 'MOD-04', refToday), false, `MOD-04 must block toddler (${rel})`);
    assert.equal(isDependentEligibleForModule(dep, 'MOD-05', refToday), false, `MOD-05 must block toddler (${rel})`);
    assert.equal(canTrackModuleForPerson('female', 'MOD-02', dep.id, [dep]), false);
    assert.equal(canTrackModuleForPerson('female', 'MOD-04', dep.id, [dep]), false);
    assert.equal(canTrackModuleForPerson('female', 'MOD-05', dep.id, [dep]), false);
    // Toddler remains eligible for child care and vaccines
    assert.equal(isDependentEligibleForModule(dep, 'MOD-01', refToday), true);
    assert.equal(isDependentEligibleForModule(dep, 'MOD-06', refToday), true);
  }

  // Generic relationship with missing DOB is conservatively blocked for reproductive modules
  const genericNoDob = {
    ...baseToddler,
    id: 'dep-generic-nodob',
    relationship: 'dependent',
    dob: '',
    sex: 'female' as const,
  };
  assert.equal(isDependentEligibleForModule(genericNoDob, 'MOD-02', refToday), false);

  // Adult daughter (relationship 'child', DOB age 26) must NOT be blocked solely by relationship
  const adultDaughter = {
    ...baseToddler,
    id: 'dep-adult-daughter',
    relationship: 'child',
    dob: '2000-05-01',
    sex: 'female' as const,
    authorizedNote: 'Consented adult daughter',
  };
  assert.equal(isDependentEligibleForModule(adultDaughter, 'MOD-02', refToday), true);
  assert.equal(isDependentEligibleForModule(adultDaughter, 'MOD-04', refToday), true);
  assert.equal(isDependentEligibleForModule(adultDaughter, 'MOD-05', refToday), true);
  assert.equal(isDependentEligibleForModule(adultDaughter, 'MOD-06', refToday), false);

  // Without consent/authorization even an adult daughter stays blocked
  const unconsentedDaughter = { ...adultDaughter, authorizedNote: '' };
  assert.equal(isDependentEligibleForModule(unconsentedDaughter, 'MOD-02', refToday), false);
});

test('Checkpoint 7B: report comparability isolates insulin from glucose, separates lab methods/units/statuses/provenance', () => {
  // Insulin & non-glucose fasting tests must NEVER map to glucose_fasting / glucose_pp
  assert.equal(
    inferComparableKey({ id: 'i1', testName: 'Fasting insulin', value: '8.2', unit: 'uIU/mL', referenceRange: '2.6-24.9' }),
    undefined
  );
  assert.equal(
    inferComparableKey({ id: 'i2', testName: 'Post-meal insulin', value: '24', unit: 'uIU/mL', referenceRange: '' }),
    undefined
  );
  assert.equal(
    inferComparableKey({ id: 'i3', testName: 'Fasting cortisol', value: '12', unit: 'ug/dL', referenceRange: '' }),
    undefined
  );
  assert.equal(
    inferComparableKey({ id: 'g1', testName: 'Fasting Blood Sugar', value: '5.4', unit: 'mmol/L', referenceRange: '3.9-5.6' }),
    'glucose_fasting'
  );
  assert.equal(
    inferComparableKey({ id: 'g2', testName: '2h Post-Meal Glucose (PP)', value: '7.1', unit: 'mmol/L', referenceRange: '<7.8' }),
    'glucose_pp'
  );

  // Method extraction keeps explicit or parenthetical qualifiers distinct
  assert.equal(
    extractMeasurementMethod({ id: 'm1', testName: 'Hemoglobin (method A)', value: '12', unit: 'g/dL', referenceRange: '12-15' }).key,
    'method a'
  );
  assert.equal(
    extractMeasurementMethod({ id: 'm2', testName: 'Hemoglobin (method B)', value: '12.5', unit: 'g/dL', referenceRange: '12-15' }).key,
    'method b'
  );
  assert.equal(
    extractMeasurementMethod({ id: 'm3', testName: 'Hemoglobin (Hb)', value: '12.5', unit: 'g/dL', referenceRange: '12-15' }).key,
    'unspecified'
  );

  // Incompatible method A vs method B must NOT merge into one trend series
  const methodReports = [
    {
      ...INITIAL_REPORTS[0],
      id: 'rep-m1',
      reportDate: '2026-10-01',
      status: 'confirmed' as const,
      extractionSource: 'manual' as const,
      extractedFields: [
        { id: 'fm1', testName: 'Hemoglobin (method A)', value: '12.1', unit: 'g/dL', referenceRange: '12.0–15.5' },
      ],
    },
    {
      ...INITIAL_REPORTS[0],
      id: 'rep-m2',
      reportDate: '2026-11-01',
      status: 'confirmed' as const,
      extractionSource: 'manual' as const,
      extractedFields: [
        { id: 'fm2', testName: 'Hemoglobin (method B)', value: '13.2', unit: 'g/dL', referenceRange: '12.0–15.5' },
      ],
    },
  ];
  assert.equal(buildComparableReportTrends(methodReports, 'user-rahima', 'en').length, 0);

  // Same explicit method merges properly and surfaces methodLabel
  const sameMethodReports = [
    {
      ...methodReports[0],
      extractedFields: [
        { id: 'fm1', testName: 'Hemoglobin', method: 'HPLC', value: '12.1', unit: 'g/dL', referenceRange: '12.0–15.5' },
      ],
    },
    {
      ...methodReports[1],
      extractedFields: [
        { id: 'fm2', testName: 'Hemoglobin', method: 'HPLC', value: '13.2', unit: 'g/dL', referenceRange: '12.0–15.5' },
      ],
    },
  ];
  const sameMethodTrends = buildComparableReportTrends(sameMethodReports, 'user-rahima', 'en');
  assert.equal(sameMethodTrends.length, 1);
  assert.equal(sameMethodTrends[0].methodLabel, 'HPLC');

  // Non-confirmed statuses (needs_review / failed) and mismatched unit casing stay excluded/separated
  const unverifiedReports = [
    { ...sameMethodReports[0], status: 'needs_review' as const },
    { ...sameMethodReports[1], status: 'confirmed' as const },
  ];
  assert.equal(buildComparableReportTrends(unverifiedReports, 'user-rahima', 'en').length, 0);

  const unitCaseReports = [
    { ...sameMethodReports[0], extractedFields: [{ ...sameMethodReports[0].extractedFields[0], unit: 'g/dL' }] },
    { ...sameMethodReports[1], extractedFields: [{ ...sameMethodReports[1].extractedFields[0], unit: 'g/dl' }] },
  ];
  assert.equal(buildComparableReportTrends(unitCaseReports, 'user-rahima', 'en').length, 0);

  // Sample fixture records and verified manual records must NOT merge into the same series
  const mixedProvReports = [
    { ...sameMethodReports[0], extractionSource: 'ai_sample_fixture' as const },
    { ...sameMethodReports[1], extractionSource: 'manual' as const, sampleFixtureKey: 'unknown' as const },
  ];
  assert.equal(buildComparableReportTrends(mixedProvReports, 'user-rahima', 'en').length, 0);
});

test('Checkpoint 7C: Daily Tips summary distinguishes 0 selected topics from general fallback tips', () => {
  const emptySelection = getDailyTipsSummary([], 4);
  assert.equal(emptySelection.selectedTopicCount, 0);
  assert.equal(emptySelection.showingGeneralFallback, true);
  assert.equal(emptySelection.availableTipCount, 4);

  const chosenTopics = getDailyTipsSummary(['hydration', 'nutrition'], 2);
  assert.equal(chosenTopics.selectedTopicCount, 2);
  assert.equal(chosenTopics.showingGeneralFallback, false);
  assert.equal(chosenTopics.availableTipCount, 2);
});

test('Checkpoint 7D: atomic blob deletion compensates on 2nd-delete failure and reports unrecoverable keys truthfully', async () => {
  // Case 1: 2nd delete fails, rollback restores 1st blob cleanly
  const store1 = new Map<string, string>([
    ['k1', 'blob-1'],
    ['k2', 'blob-2'],
  ]);
  const res1 = await deleteBlobsAtomicallyWithCompensation(['k1', 'k2'], {
    readBlob: async (k) => store1.get(k) ?? null,
    deleteBlob: async (k) => {
      if (k === 'k2') return false;
      store1.delete(k);
      return true;
    },
    restoreBlob: async (k, v) => {
      store1.set(k, v);
      return true;
    },
    shouldAbort: () => false,
  });
  assert.equal(res1.ok, false);
  assert.deepEqual(res1.restoredKeys, ['k1']);
  assert.deepEqual(res1.unrecoverableDeletedKeys, []);
  assert.equal(store1.get('k1'), 'blob-1');
  assert.equal(store1.get('k2'), 'blob-2');

  // Case 2: 2nd delete fails AND restore of 1st fails -> reports unrecoverableDeletedKeys
  const store2 = new Map<string, string>([
    ['k1', 'blob-1'],
    ['k2', 'blob-2'],
  ]);
  const res2 = await deleteBlobsAtomicallyWithCompensation(['k1', 'k2'], {
    readBlob: async (k) => store2.get(k) ?? null,
    deleteBlob: async (k) => {
      if (k === 'k2') return false;
      store2.delete(k);
      return true;
    },
    restoreBlob: async () => false,
    shouldAbort: () => false,
  });
  assert.equal(res2.ok, false);
  assert.deepEqual(res2.unrecoverableDeletedKeys, ['k1']);

  // Case 3: Owner epoch flips mid-flight after 1st delete -> aborts and restores 1st blob
  const store3 = new Map<string, string>([
    ['k1', 'blob-1'],
    ['k2', 'blob-2'],
  ]);
  let aborted = false;
  const res3 = await deleteBlobsAtomicallyWithCompensation(['k1', 'k2'], {
    readBlob: async (k) => store3.get(k) ?? null,
    deleteBlob: async (k) => {
      store3.delete(k);
      if (k === 'k1') aborted = true;
      return true;
    },
    restoreBlob: async (k, v) => {
      store3.set(k, v);
      return true;
    },
    shouldAbort: () => aborted,
  });
  assert.equal(res3.ok, false);
  assert.equal(res3.aborted, true);
  assert.deepEqual(res3.restoredKeys, ['k1']);
  assert.equal(store3.get('k1'), 'blob-1');
  assert.equal(store3.get('k2'), 'blob-2');
});

test('Checkpoint 8A: fail-closed DOB-aware eligibility blocks minors and missing/future DOBs independent of relationship label', () => {
  const refToday = '2027-01-02';
  const base = INITIAL_FAMILY_DEPENDENTS[0];

  // Minor DOB 2016-01-02 (age 11) must be blocked identically whether labeled child OR dependent OR spouse
  for (const rel of ['child', 'dependent', 'spouse', 'relative', 'other']) {
    const minor = { ...base, id: `dep-11-${rel}`, relationship: rel, dob: '2016-01-02', sex: 'female' as const };
    assert.equal(isDependentEligibleForModule(minor, 'MOD-02', refToday), false, `MOD-02 must block age 11 (${rel})`);
    assert.equal(isDependentEligibleForModule(minor, 'MOD-04', refToday), false, `MOD-04 must block age 11 (${rel})`);
    assert.equal(isDependentEligibleForModule(minor, 'MOD-05', refToday), false, `MOD-05 must block age 11 (${rel})`);
    assert.equal(isDependentEligibleForModule(minor, 'MOD-06', refToday), true, `MOD-06 allows age 11 (${rel})`);
  }

  // Missing, invalid, and future DOB must FAIL CLOSED even for relationship: 'spouse'
  for (const badDob of ['', 'invalid-date', '2027-02-30', '2028-01-01']) {
    const bad = { ...base, id: `dep-bad-${badDob || 'empty'}`, relationship: 'spouse', dob: badDob, sex: 'female' as const };
    assert.equal(isDependentEligibleForModule(bad, 'MOD-02', refToday), false, `MOD-02 must fail closed for dob="${badDob}"`);
    assert.equal(isDependentEligibleForModule(bad, 'MOD-04', refToday), false, `MOD-04 must fail closed for dob="${badDob}"`);
    assert.equal(isDependentEligibleForModule(bad, 'MOD-05', refToday), false, `MOD-05 must fail closed for dob="${badDob}"`);
  }

  // Invalid/future DOB also fails closed for MOD-06
  assert.equal(
    isDependentEligibleForModule({ ...base, relationship: 'child', dob: '2028-01-01' }, 'MOD-06', refToday),
    false
  );

  // Consented adult female (spouse and adult daughter) remain eligible for MOD-02/04/05
  const adultSpouse = { ...base, id: 'dep-adult-spouse', relationship: 'spouse', dob: '1995-05-10', sex: 'female' as const };
  assert.equal(isDependentEligibleForModule(adultSpouse, 'MOD-02', refToday), true);
  assert.equal(isDependentEligibleForModule(adultSpouse, 'MOD-04', refToday), true);
  assert.equal(isDependentEligibleForModule(adultSpouse, 'MOD-05', refToday), true);
  assert.equal(isDependentEligibleForModule(adultSpouse, 'MOD-06', refToday), false);

  const adultDaughter = { ...base, id: 'dep-adult-daughter-8', relationship: 'child', dob: '2000-05-01', sex: 'female' as const };
  assert.equal(canTrackModuleForPerson('female', 'MOD-02', adultDaughter.id, [adultDaughter], refToday), true);
  assert.equal(canTrackModuleForPerson('male', 'MOD-02', 'self', [adultSpouse], refToday), false);
});

test('Checkpoint 8B: analyte identity beats stale comparableKey, HbA1c beats hemoglobin, and plain-text/conflicting methods never merge', () => {
  // Stale incompatible comparableKey must NOT override actual testName
  assert.equal(
    inferComparableKey({
      id: 's1',
      testName: 'Fasting insulin',
      value: '8.2',
      unit: 'uIU/mL',
      referenceRange: '2.6-24.9',
      comparableKey: 'glucose_fasting',
    }),
    undefined
  );

  // Hemoglobin A1c / glycated hemoglobin must map to hba1c, NOT hemoglobin
  assert.equal(
    inferComparableKey({ id: 'h1', testName: 'Hemoglobin A1c', value: '5.8', unit: '%', referenceRange: '4.0-5.6' }),
    'hba1c'
  );
  assert.equal(
    inferComparableKey({
      id: 'h2',
      testName: 'Hemoglobin A1c',
      value: '6.1',
      unit: '%',
      referenceRange: '4.0-5.6',
      comparableKey: 'hemoglobin',
    }),
    'hba1c'
  );
  assert.equal(
    inferComparableKey({ id: 'h3', testName: 'Glycated Haemoglobin', value: '5.9', unit: '%', referenceRange: '4.0-5.6' }),
    'hba1c'
  );
  assert.equal(
    inferComparableKey({ id: 'h4', testName: 'HbA1c', value: '5.6', unit: '%', referenceRange: '4.0-5.6' }),
    'hba1c'
  );
  assert.equal(
    inferComparableKey({ id: 'h5', testName: 'Hemoglobin (Hb)', value: '11.4', unit: 'g/dL', referenceRange: '12.0-15.5' }),
    'hemoglobin'
  );

  // Plain-text methods without parentheses MUST be separated
  const mA = extractMeasurementMethod({ id: 'pa', testName: 'Hemoglobin method A', value: '12.1', unit: 'g/dL', referenceRange: '12-15' });
  const mB = extractMeasurementMethod({ id: 'pb', testName: 'Hemoglobin method B', value: '13.2', unit: 'g/dL', referenceRange: '12-15' });
  assert.equal(mA.key, 'method a');
  assert.equal(mB.key, 'method b');
  assert.notEqual(mA.key, mB.key);

  const plainMethodReports = [
    {
      ...INITIAL_REPORTS[0],
      id: 'rep-pm1',
      reportDate: '2026-10-01',
      status: 'confirmed' as const,
      extractionSource: 'manual' as const,
      extractedFields: [
        { id: 'fpm1', testName: 'Hemoglobin method A', value: '12.1', unit: 'g/dL', referenceRange: '12.0–15.5' },
      ],
    },
    {
      ...INITIAL_REPORTS[0],
      id: 'rep-pm2',
      reportDate: '2026-11-01',
      status: 'confirmed' as const,
      extractionSource: 'manual' as const,
      extractedFields: [
        { id: 'fpm2', testName: 'Hemoglobin method B', value: '13.2', unit: 'g/dL', referenceRange: '12.0–15.5' },
      ],
    },
  ];
  assert.equal(buildComparableReportTrends(plainMethodReports, 'user-rahima', 'en').length, 0);

  // Contradictory explicit method vs testName qualifier MUST be flagged ambiguous and excluded from trends
  const conflicting = extractMeasurementMethod({
    id: 'pc',
    testName: 'Hemoglobin (method B)',
    method: 'method A',
    value: '12.5',
    unit: 'g/dL',
    referenceRange: '12-15',
  });
  assert.equal(conflicting.ambiguous, true);

  const ambiguousReports = [
    {
      ...plainMethodReports[0],
      extractedFields: [
        { id: 'fa1', testName: 'Hemoglobin (method B)', method: 'method A', value: '12.1', unit: 'g/dL', referenceRange: '12.0–15.5' },
      ],
    },
    {
      ...plainMethodReports[1],
      extractedFields: [
        { id: 'fa2', testName: 'Hemoglobin (method B)', method: 'method A', value: '13.2', unit: 'g/dL', referenceRange: '12.0–15.5' },
      ],
    },
  ];
  assert.equal(buildComparableReportTrends(ambiguousReports, 'user-rahima', 'en').length, 0);
});

test('Checkpoint 8C: atomic blob deletion aborts BEFORE any delete when readBlob throws or returns error status', async () => {
  // Case 1: readBlob(k1) throws -> ZERO deletes executed, store completely intact, readFailedKey reported
  const store1 = new Map<string, string>([
    ['k1', 'blob-1'],
    ['k2', 'blob-2'],
  ]);
  const deleteCalls1: string[] = [];
  const res1 = await deleteBlobsAtomicallyWithCompensation(['k1', 'k2'], {
    readBlob: async (k) => {
      if (k === 'k1') throw new Error('idb_read_failed');
      return store1.get(k) ?? null;
    },
    deleteBlob: async (k) => {
      deleteCalls1.push(k);
      store1.delete(k);
      return true;
    },
    restoreBlob: async (k, v) => {
      store1.set(k, v);
      return true;
    },
    shouldAbort: () => false,
  });
  assert.equal(res1.ok, false);
  assert.equal(res1.readFailedKey, 'k1');
  assert.deepEqual(deleteCalls1, []);
  assert.equal(store1.get('k1'), 'blob-1');
  assert.equal(store1.get('k2'), 'blob-2');

  // Case 2: strict { status: 'error' } outcome also aborts before any delete
  const store2 = new Map<string, string>([
    ['k1', 'blob-1'],
    ['k2', 'blob-2'],
  ]);
  const deleteCalls2: string[] = [];
  const res2 = await deleteBlobsAtomicallyWithCompensation(['k1', 'k2'], {
    readBlob: async (k) =>
      k === 'k2' ? { status: 'error', error: new Error('tx_abort') } : { status: 'found', blob: store2.get(k)! },
    deleteBlob: async (k) => {
      deleteCalls2.push(k);
      store2.delete(k);
      return true;
    },
    restoreBlob: async (k, v) => {
      store2.set(k, v);
      return true;
    },
    shouldAbort: () => false,
  });
  assert.equal(res2.ok, false);
  assert.equal(res2.readFailedKey, 'k2');
  assert.deepEqual(deleteCalls2, []);
  assert.equal(store2.get('k1'), 'blob-1');
  assert.equal(store2.get('k2'), 'blob-2');

  // Case 3: abort AFTER last blob delete still compensates every deleted blob
  const store3 = new Map<string, string>([
    ['k1', 'blob-1'],
    ['k2', 'blob-2'],
  ]);
  let abortNow = false;
  const res3 = await deleteBlobsAtomicallyWithCompensation(['k1', 'k2'], {
    readBlob: async (k) => ({ status: 'found', blob: store3.get(k)! }),
    deleteBlob: async (k) => {
      store3.delete(k);
      if (k === 'k2') abortNow = true;
      return true;
    },
    restoreBlob: async (k, v) => {
      store3.set(k, v);
      return true;
    },
    shouldAbort: () => abortNow,
  });
  assert.equal(res3.ok, false);
  assert.equal(res3.aborted, true);
  assert.deepEqual(res3.restoredKeys, ['k1', 'k2']);
  assert.equal(store3.get('k1'), 'blob-1');
  assert.equal(store3.get('k2'), 'blob-2');
});

test('Checkpoint 9A: distinct Hb indices, blank testName stale keys, unknown/compound/prefix methods, and unspecified user reports never falsely group', () => {
  // 1. Distinct hemoglobin indices must NOT map to hemoglobin
  assert.equal(
    inferComparableKey({
      id: 'mch',
      testName: 'Mean Corpuscular Hemoglobin (MCH)',
      value: '29',
      unit: 'pg',
      referenceRange: '27-33',
    }),
    undefined
  );
  assert.equal(
    inferComparableKey({
      id: 'mchc',
      testName: 'MCHC Hemoglobin Concentration',
      value: '33',
      unit: 'g/dL',
      referenceRange: '32-36',
    }),
    undefined
  );

  // 2. Blank testName ignores stale comparableKey
  assert.equal(
    inferComparableKey({
      id: 'blank',
      testName: '   ',
      comparableKey: 'hemoglobin',
      value: '12.1',
      unit: 'g/dL',
      referenceRange: '12-15',
    }),
    undefined
  );

  // 3. Unknown, compound ("method A/B"), and prefix-mismatch ("method A" vs "method A1")
  const unk = extractMeasurementMethod({
    id: 'u1',
    testName: 'Hemoglobin (unknown)',
    value: '12.1',
    unit: 'g/dL',
    referenceRange: '12-15',
  });
  assert.equal(unk.ambiguous, true);

  const comp = extractMeasurementMethod({
    id: 'c1',
    testName: 'Hemoglobin method A/B',
    value: '12.1',
    unit: 'g/dL',
    referenceRange: '12-15',
  });
  assert.equal(comp.ambiguous, true);

  const prefixConflict = extractMeasurementMethod({
    id: 'p1',
    testName: 'Hemoglobin method A1',
    method: 'method A',
    value: '12.1',
    unit: 'g/dL',
    referenceRange: '12-15',
  });
  assert.equal(prefixConflict.ambiguous, true);

  // Two confirmed user reports with unknown, compound, prefix-conflict, OR unspecified methods produce 0 trend series
  const mkManual = (id: string, date: string, fld: typeof INITIAL_REPORTS[0]['extractedFields'][0]) => ({
    ...INITIAL_REPORTS[0],
    id,
    reportDate: date,
    status: 'confirmed' as const,
    extractionSource: 'manual' as const,
    sampleFixtureKey: 'unknown' as const,
    extractedFields: [fld],
  });

  assert.equal(
    buildComparableReportTrends(
      [
        mkManual('r-u1', '2026-10-01', { id: 'fu1', testName: 'Hemoglobin (unknown)', value: '11.5', unit: 'g/dL', referenceRange: '12-15' }),
        mkManual('r-u2', '2026-11-01', { id: 'fu2', testName: 'Hemoglobin (unknown)', value: '12.2', unit: 'g/dL', referenceRange: '12-15' }),
      ],
      'user-rahima',
      'en'
    ).length,
    0
  );

  assert.equal(
    buildComparableReportTrends(
      [
        mkManual('r-c1', '2026-10-01', { id: 'fc1', testName: 'Hemoglobin method A/B', value: '11.5', unit: 'g/dL', referenceRange: '12-15' }),
        mkManual('r-c2', '2026-11-01', { id: 'fc2', testName: 'Hemoglobin method A', value: '12.2', unit: 'g/dL', referenceRange: '12-15' }),
      ],
      'user-rahima',
      'en'
    ).length,
    0
  );

  assert.equal(
    buildComparableReportTrends(
      [
        mkManual('r-unsp1', '2026-10-01', { id: 'fs1', testName: 'Hemoglobin', value: '11.5', unit: 'g/dL', referenceRange: '12-15' }),
        mkManual('r-unsp2', '2026-11-01', { id: 'fs2', testName: 'Hemoglobin', value: '12.2', unit: 'g/dL', referenceRange: '12-15' }),
      ],
      'user-rahima',
      'en'
    ).length,
    0
  );

  // Explicit identical documented methods on confirmed user reports still compare properly
  const matched = buildComparableReportTrends(
    [
      mkManual('r-ok1', '2026-10-01', { id: 'fk1', testName: 'Hemoglobin', method: 'HPLC', value: '11.5', unit: 'g/dL', referenceRange: '12-15' }),
      mkManual('r-ok2', '2026-11-01', { id: 'fk2', testName: 'Hemoglobin', method: 'HPLC', value: '12.4', unit: 'g/dL', referenceRange: '12-15' }),
    ],
    'user-rahima',
    'en'
  );
  assert.equal(matched.length, 1);
  assert.equal(matched[0].pts.length, 2);
});

test('Checkpoint 9B: staged PendingModuleDeleteJournal never wipes on prepared restart, cleans only unrecoverable pointers on committing, and reconciles exact committed snapshot while preserving newer reports', () => {
  const depChild = INITIAL_FAMILY_DEPENDENTS[0];
  const baseState = {
    moduleState: createInitialModuleState('female'),
    dependents: [depChild],
    invitations: [],
    reports: [...INITIAL_REPORTS],
    shareSessions: [],
    syncQueue: [],
    entityRevisions: {},
  };
  const origReportCount = baseState.reports.length;

  // 1. Crash during 'prepared' phase (0 blobs deleted): must NEVER clear dependents or reports!
  const preparedJournal: PendingModuleDeleteJournal = {
    id: 'j-prep',
    phase: 'prepared',
    moduleId: 'MOD-07',
    personId: 'self',
    selfUserId: 'user-rahima',
    reportIds: [{ id: INITIAL_REPORTS[0].id, personId: INITIAL_REPORTS[0].personId }],
    blobKeys: [`user_rahima::${INITIAL_REPORTS[0].id}`],
    deletedBlobKeys: [],
    createdAt: '2027-01-02T00:00:00.000Z',
  };
  const rPrep = reconcilePendingModuleDeletionJournal(baseState, preparedJournal);
  assert.equal(rPrep.action, 'noop_clear_marker');
  assert.equal(rPrep.applied, false);
  assert.equal(rPrep.nextState.dependents.length, 1);
  assert.equal(rPrep.nextState.reports.length, origReportCount);

  // 2. Legacy marker without phase also treated conservatively as prepared (never wipes)
  const legacyNoPhase = {
    id: 'j-leg',
    moduleId: 'MOD-07',
    personId: 'self',
    selfUserId: 'user-rahima',
    reportIds: [{ id: INITIAL_REPORTS[0].id, personId: INITIAL_REPORTS[0].personId }],
    blobKeys: [`user_rahima::${INITIAL_REPORTS[0].id}`],
    deletedBlobKeys: [],
    createdAt: '2027-01-02T00:00:00.000Z',
  } as unknown as PendingModuleDeleteJournal;
  const rLegacy = reconcilePendingModuleDeletionJournal(baseState, legacyNoPhase);
  assert.equal(rLegacy.action, 'noop_clear_marker');
  assert.equal(rLegacy.nextState.dependents.length, 1);
  assert.equal(rLegacy.nextState.reports.length, origReportCount);

  // 3. Crash during 'committing' phase with 1 unrecoverable key: removes ONLY that dangling pointer, keeps dependents + other reports!
  const childRep = INITIAL_REPORTS.find((r) => r.personId === depChild.id) || INITIAL_REPORTS[INITIAL_REPORTS.length - 1];
  const committingJournal: PendingModuleDeleteJournal = {
    id: 'j-commit-partial',
    phase: 'committing',
    moduleId: 'MOD-07',
    personId: 'self',
    selfUserId: 'user-rahima',
    reportIds: [
      { id: childRep.id, personId: childRep.personId },
      { id: INITIAL_REPORTS[0].id, personId: INITIAL_REPORTS[0].personId },
    ],
    blobKeys: [`user_rahima::${childRep.id}`, `user_rahima::${INITIAL_REPORTS[0].id}`],
    deletedBlobKeys: [`user_rahima::${childRep.id}`],
    unrecoverableBlobKeys: [`user_rahima::${childRep.id}`],
    createdAt: '2027-01-02T00:00:00.000Z',
  };
  const rPart = reconcilePendingModuleDeletionJournal(baseState, committingJournal);
  assert.equal(rPart.action, 'retain_interrupted_marker');
  assert.equal(rPart.applied, true);
  assert.equal(rPart.nextState.dependents.length, 1);
  assert.equal(rPart.nextState.reports.some((r) => r.id === childRep.id), false);
  assert.equal(rPart.nextState.reports.some((r) => r.id === INITIAL_REPORTS[0].id), true);

  // 4. Crash after 'committed' (all target blobs deleted, metadata save failed): applies exact target & preserves newer report added afterward!
  const newerReport = {
    ...INITIAL_REPORTS[0],
    id: 'rep-newer-after-commit',
    personId: depChild.id,
    documentType: 'Follow-up Note',
  };
  const stateWithNewer = {
    ...baseState,
    reports: [...baseState.reports, newerReport],
  };
  const committedJournal: PendingModuleDeleteJournal = {
    id: 'j-committed',
    phase: 'committed',
    moduleId: 'MOD-07',
    personId: depChild.id,
    selfUserId: 'user-rahima',
    reportIds: [{ id: childRep.id, personId: childRep.personId }],
    blobKeys: [`user_rahima::${childRep.id}`],
    deletedBlobKeys: [`user_rahima::${childRep.id}`],
    createdAt: '2027-01-02T00:00:00.000Z',
  };
  const rDone = reconcilePendingModuleDeletionJournal(stateWithNewer, committedJournal);
  assert.equal(rDone.action, 'apply_committed_and_clear');
  assert.equal(rDone.applied, true);
  assert.equal(rDone.nextState.dependents.length, 0);
  assert.equal(rDone.nextState.reports.some((r) => r.id === childRep.id), false);
  assert.equal(rDone.nextState.reports.some((r) => r.id === newerReport.id), true);
});

test('Checkpoint 12 (REC-03/04): strict analyte identity rejects partial substrings and compound methods ("or", "vs", "and")', () => {
  assert.equal(
    inferComparableKey({ id: 'ps-1', testName: 'Platelet distribution width', value: '12.5', unit: '%', referenceRange: '9-17' }),
    undefined
  );
  assert.equal(
    inferComparableKey({ id: 'ps-2', testName: 'WBC neutrophil count', value: '4500', unit: '/cmm', referenceRange: '2000-7500' }),
    undefined
  );
  assert.equal(
    inferComparableKey({ id: 'ps-3', testName: 'Mean platelet volume', value: '9.8', unit: 'fL', referenceRange: '7-12' }),
    undefined
  );
  assert.equal(
    inferComparableKey({ id: 'ps-4', testName: 'Total cholesterol / HDL ratio', value: '3.9', unit: '', referenceRange: '< 5' }),
    undefined
  );
  assert.equal(
    inferComparableKey({ id: 'ps-5', testName: 'Hemoglobin A or B', value: '12.1', unit: 'g/dL', referenceRange: '12-15' }),
    undefined
  );

  for (const label of [
    'Hemoglobin method A or B',
    'Hemoglobin method A vs B',
    'Hemoglobin method A vs. B',
    'Hemoglobin method A and B',
    'Hemoglobin (HPLC or ELISA)',
  ]) {
    const info = extractMeasurementMethod({
      id: `cm-${label}`,
      testName: label,
      value: '12.1',
      unit: 'g/dL',
      referenceRange: '12-15',
    });
    assert.equal(info.ambiguous, true, `Expected ambiguous=true for "${label}"`);
  }

  const mkConfirmed = (id: string, date: string, testName: string, value: string) => ({
    ...INITIAL_REPORTS[0],
    id,
    reportDate: date,
    status: 'confirmed' as const,
    extractionSource: 'manual' as const,
    sampleFixtureKey: 'unknown' as const,
    extractedFields: [{ id: `f-${id}`, testName, value, unit: 'g/dL', referenceRange: '12-15' }],
  });

  assert.equal(
    buildComparableReportTrends(
      [
        mkConfirmed('or-1', '2026-10-01', 'Hemoglobin method A or B', '11.4'),
        mkConfirmed('or-2', '2026-11-01', 'Hemoglobin method A', '12.2'),
      ],
      'user-rahima',
      'en'
    ).length,
    0
  );
  assert.equal(
    buildComparableReportTrends(
      [
        mkConfirmed('vs-1', '2026-10-01', 'Hemoglobin method A vs B', '11.4'),
        mkConfirmed('vs-2', '2026-11-01', 'Hemoglobin method A', '12.2'),
      ],
      'user-rahima',
      'en'
    ).length,
    0
  );
});

test('Checkpoint 12 (REC-03/04): sample-report provenance stays immutable across manual edits and never merges with non-sample manual results', () => {
  const editedSample = {
    ...INITIAL_REPORTS[0],
    id: 'rep-edited-sample',
    reportDate: '2026-10-10',
    sampleFixtureKey: 'cbc' as const,
    extractionSource: 'manual' as const,
    extractedFields: [
      { id: 'es-1', testName: 'Hemoglobin', method: 'HPLC', value: '11.2', unit: 'g/dL', referenceRange: '12-15' },
    ],
  };
  const manualRealUnknown = {
    ...INITIAL_REPORTS[0],
    id: 'rep-manual-unknown',
    reportDate: '2026-11-10',
    sampleFixtureKey: 'unknown' as const,
    extractionSource: 'manual' as const,
    extractedFields: [
      { id: 'mu-1', testName: 'Hemoglobin', method: 'HPLC', value: '12.4', unit: 'g/dL', referenceRange: '12-15' },
    ],
  };
  assert.equal(isReportSampleOrigin(editedSample), true);
  assert.equal(isReportSampleOrigin(manualRealUnknown), false);

  assert.equal(
    buildComparableReportTrends([editedSample, manualRealUnknown], 'user-rahima', 'en').length,
    0
  );

  const secondSample = {
    ...editedSample,
    id: 'rep-edited-sample-2',
    reportDate: '2026-12-10',
    extractedFields: [
      { id: 'es-2', testName: 'Hemoglobin', method: 'HPLC', value: '11.9', unit: 'g/dL', referenceRange: '12-15' },
    ],
  };
  const sampleSeries = buildComparableReportTrends([editedSample, secondSample], 'user-rahima', 'en');
  assert.equal(sampleSeries.length, 1);
  assert.equal(sampleSeries[0].hasSamplePoints, true);
  assert.equal(sampleSeries[0].pts.every((p) => p.isSample), true);
});

test('Checkpoint 12 (DASH-05/REC-06/OFF-04): onAfterBlobDeleted throw/false triggers compensation instead of returning ok:true', async () => {
  const store = new Map<string, string>([
    ['u::r1', 'bytes-r1'],
    ['u::r2', 'bytes-r2'],
  ]);
  const resThrow = await deleteBlobsAtomicallyWithCompensation<string>(['u::r1', 'u::r2'], {
    readBlob: async (k) => (store.has(k) ? { status: 'found', blob: store.get(k)! } : { status: 'missing' }),
    deleteBlob: async (k) => {
      store.delete(k);
      return true;
    },
    restoreBlob: async (k, b) => {
      store.set(k, b);
      return true;
    },
    shouldAbort: () => false,
    onAfterBlobDeleted: () => {
      throw new Error('quota_exceeded_journal_write');
    },
  });
  assert.equal(resThrow.ok, false);
  assert.equal(resThrow.progressWriteFailedKey, 'u::r1');
  assert.deepEqual(resThrow.restoredKeys, ['u::r1']);
  assert.equal(store.get('u::r1'), 'bytes-r1');
  assert.equal(store.get('u::r2'), 'bytes-r2');

  const resFalse = await deleteBlobsAtomicallyWithCompensation<string>(['u::r1', 'u::r2'], {
    readBlob: async (k) => (store.has(k) ? { status: 'found', blob: store.get(k)! } : { status: 'missing' }),
    deleteBlob: async (k) => {
      store.delete(k);
      return true;
    },
    restoreBlob: async (k, b) => {
      store.set(k, b);
      return true;
    },
    shouldAbort: () => false,
    onAfterBlobDeleted: () => false,
  });
  assert.equal(resFalse.ok, false);
  assert.equal(resFalse.progressWriteFailedKey, 'u::r1');
  assert.equal(store.get('u::r1'), 'bytes-r1');
});

test('Checkpoint 12 (DASH-05/FAM): committed journal replay preserves newer dependent, invitation, report, queue, and share added after confirmation', () => {
  const depOld = INITIAL_FAMILY_DEPENDENTS[0];
  const repOld = INITIAL_REPORTS.find((r) => r.personId === depOld.id)!;
  const beforeSlice = {
    moduleState: createInitialModuleState('female'),
    dependents: [depOld],
    invitations: [{
      id: 'inv-old',
      kind: 'member' as const,
      mobile: '01800000099',
      name: 'Old Invite',
      relationship: 'spouse',
      status: 'pending' as const,
      direction: 'outgoing' as const,
      scopes: ['view_basic' as const],
      sentAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    }],
    reports: [repOld, INITIAL_REPORTS[0]],
    shareSessions: [],
    syncQueue: [],
    entityRevisions: { 'module:MOD-07:self': 1 },
  };
  const cleared = clearModuleHistoryInState(beforeSlice, {
    moduleId: 'MOD-07',
    personId: 'self',
    selfUserId: 'user-rahima',
  });
  const commitSnapshot = buildPendingModuleDeleteSnapshot(beforeSlice, cleared, {
    moduleId: 'MOD-07',
    personId: 'self',
    selfUserId: 'user-rahima',
  });

  const depNew = { ...depOld, id: 'dep-newer-after-confirm', name: 'নতুন সদস্য' };
  const repNew = { ...INITIAL_REPORTS[0], id: 'rep-newer-after-confirm', personId: depNew.id };
  const invNew = { ...beforeSlice.invitations[0], id: 'inv-newer-after-confirm', name: 'New Invite' };
  const queueNew = {
    id: 'q-newer',
    entityType: 'family' as const,
    entityId: 'MOD-07',
    personId: depNew.id,
    summary: { bn: 'নতুন অপেক্ষমাণ কাজ', en: 'New pending item' },
    createdAt: '2027-01-02T01:00:00Z',
    status: 'pending' as const,
    retryCount: 0,
  };
  const stateWithNewer = {
    ...beforeSlice,
    dependents: [depOld, depNew],
    invitations: [beforeSlice.invitations[0], invNew],
    reports: [repOld, INITIAL_REPORTS[0], repNew],
    syncQueue: [queueNew],
  };

  const journal: PendingModuleDeleteJournal = {
    id: 'j-exact-snap',
    phase: 'committed',
    moduleId: 'MOD-07',
    personId: 'self',
    selfUserId: 'user-rahima',
    reportIds: [{ id: repOld.id, personId: repOld.personId }],
    blobKeys: [`user_rahima::${repOld.id}`],
    deletedBlobKeys: [`user_rahima::${repOld.id}`],
    commitSnapshot,
    createdAt: '2027-01-02T00:00:00Z',
  };

  const result = reconcilePendingModuleDeletionJournal(stateWithNewer, journal);
  assert.equal(result.action, 'apply_committed_and_clear');
  assert.equal(result.nextState.dependents.some((d) => d.id === depOld.id), false);
  assert.equal(result.nextState.dependents.some((d) => d.id === depNew.id), true);
  assert.equal(result.nextState.reports.some((r) => r.id === repOld.id), false);
  assert.equal(result.nextState.reports.some((r) => r.id === repNew.id), true);
  assert.equal(result.nextState.invitations.some((i) => i.id === 'inv-old'), false);
  assert.equal(result.nextState.invitations.some((i) => i.id === invNew.id), true);
  assert.equal(result.nextState.syncQueue.some((q) => q.id === queueNew.id), true);

  const committingNoUnrec: PendingModuleDeleteJournal = {
    ...journal,
    phase: 'committing',
    unrecoverableBlobKeys: [],
    commitSnapshot: undefined,
  };
  const commRepaired = reconcilePendingModuleDeletionJournal(
    stateWithNewer,
    committingNoUnrec,
    '2027-01-02T02:00:00Z',
    [`user_rahima::${repOld.id}`]
  );
  assert.equal(commRepaired.applied, true);
  assert.equal(commRepaired.nextState.reports.some((r) => r.id === repOld.id), false);
  assert.equal(commRepaired.nextState.reports.some((r) => r.id === repNew.id), true);
  assert.equal(commRepaired.nextState.dependents.length, 2);
});

test('Checkpoint 12 (MOD-03): Daily Health Tips readTipIds normalizes, dedupes, persists independently, and clears only on MOD-03 deletion', () => {
  assert.deepEqual(normalizeReadTipIds(undefined), []);
  assert.deepEqual(normalizeReadTipIds(['tip-1', ' tip-1 ', '', null, 'tip-2', 123]), ['tip-1', 'tip-2']);
  assert.deepEqual(markTipReadInList(['tip-1'], 'tip-1'), ['tip-1']);
  assert.deepEqual(markTipReadInList(['tip-1'], 'tip-2'), ['tip-1', 'tip-2']);

  const ms = createInitialModuleState('female');
  ms.tips.readTipIds = ['tip-1', 'tip-2'];
  const clearedOther = clearModuleHistoryInState(
    {
      moduleState: ms,
      dependents: [],
      invitations: [],
      reports: [],
      shareSessions: [],
      syncQueue: [],
      entityRevisions: {},
    },
    { moduleId: 'MOD-01', personId: 'self', selfUserId: 'user-rahima' }
  );
  assert.deepEqual(clearedOther.moduleState.tips.readTipIds, ['tip-1', 'tip-2']);

  const clearedTips = clearModuleHistoryInState(
    {
      moduleState: ms,
      dependents: [],
      invitations: [],
      reports: [],
      shareSessions: [],
      syncQueue: [],
      entityRevisions: {},
    },
    { moduleId: 'MOD-03', personId: 'self', selfUserId: 'user-rahima' }
  );
  assert.deepEqual(clearedTips.moduleState.tips.readTipIds, []);
  assert.deepEqual(clearedTips.moduleState.tips.interests, []);
});






