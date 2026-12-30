import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_SHARE_CODE_ATTEMPTS,
  computePregnancyProgress,
  computeSchematicDistanceKm,
  enqueueDeduplicatedSync,
  estimateNextPeriodDate,
  extractReportFixture,
  filterDirectoryItems,
  getApplicableModuleIds,
  isModuleApplicableForUser,
  searchFeedItems,
  validateShareCodeAttempt,
} from './domainLogic';
import { DIRECTORY_ITEMS, INITIAL_FEED_ITEMS } from '../data/fixtures';
import { isValidRealDateIso, localTodayIso } from './dates';
import { authAdapter } from './mockServices';
import {
  isValidBdMobile,
  isValidDobIso,
  isValidMeasurementValue,
  isValidOtp,
  normalizeBdMobile,
  normalizeOtp,
} from './validation';
import type { ShareSession } from '../types';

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
