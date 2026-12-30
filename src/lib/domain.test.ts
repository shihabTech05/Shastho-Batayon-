import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePregnancyProgress,
  computeSchematicDistanceKm,
  enqueueDeduplicatedSync,
  estimateNextPeriodDate,
  extractReportFixture,
  filterDirectoryItems,
  getApplicableModuleIds,
  isModuleApplicableForUser,
  validateShareCodeAttempt,
} from './domainLogic';
import { DIRECTORY_ITEMS } from '../data/fixtures';
import { isValidBdMobile, isValidOtp, normalizeBdMobile, normalizeOtp } from './validation';
import type { ShareSession } from '../types';

test('BD mobile and Bengali digit validation', () => {
  assert.equal(normalizeBdMobile('+88 ০১৭০০-০০০০০১'), '01700000001');
  assert.equal(isValidBdMobile('০১৭০০০০০০০১'), true);
  assert.equal(isValidBdMobile('01200000001'), false);
  assert.equal(normalizeOtp('১২৩৪৫৬'), '123456');
  assert.equal(isValidOtp('১২৩৪৫৬'), true);
  assert.equal(isValidOtp('12345'), false);
});

test('DASH-04: Period tracker (MOD-02) is strictly excluded for male users', () => {
  assert.equal(isModuleApplicableForUser('MOD-02', 'male'), false);
  assert.equal(isModuleApplicableForUser('MOD-02', 'female'), true);
  assert.equal(getApplicableModuleIds('male').includes('MOD-02'), false);
  assert.equal(getApplicableModuleIds('female').includes('MOD-02'), true);
});

test('SRCH-02 & SRCH-03: Bilingual disease search and nearest-first ordering', () => {
  const feverDocs = filterDirectoryItems(DIRECTORY_ITEMS, {
    category: 'doctor',
    query: 'জ্বর',
    location: { divisionId: '', districtId: '', upazilaId: '' },
  });
  assert.equal(feverDocs.length >= 1, true);
  assert.equal(feverDocs[0].category, 'doctor');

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

test('REC-02: Known sample reports extract fixture values; unknown uploads fabricate nothing', () => {
  const known = extractReportFixture('cbc', 'CBC_Dec.pdf');
  assert.equal(known.status, 'confirmed');
  assert.equal(known.fields.length > 0, true);

  const unknown = extractReportFixture(undefined, 'random_scan_99.jpg');
  assert.equal(unknown.status, 'needs_review');
  assert.equal(unknown.fields.length, 0);
  assert.equal(unknown.extractionSource, 'none');
});

test('SHARE-03: QR session code challenge validates active, wrong, expired, revoked, and missing', () => {
  const future = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const past = new Date(Date.now() - 1000).toISOString();
  const baseSession: ShareSession = {
    id: 'sb_qr_test',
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
  assert.equal(validateShareCodeAttempt(baseSession, '000000'), 'wrong_code');
  assert.equal(validateShareCodeAttempt({ ...baseSession, status: 'revoked' }, '654321'), 'revoked');
  assert.equal(validateShareCodeAttempt({ ...baseSession, expiresAt: past }, '654321'), 'expired');
  assert.equal(validateShareCodeAttempt(undefined, '654321'), 'not_found');
});

test('Pregnancy progress, cycle estimate, and offline queue deduplication', () => {
  const now = new Date('2026-12-30T00:00:00');
  const prog = computePregnancyProgress('2027-06-20', now);
  assert.ok(prog);
  assert.equal(prog.trimester >= 1 && prog.trimester <= 3, true);
  assert.equal(estimateNextPeriodDate('2026-12-01', 28), '2026-12-29');

  const q1 = enqueueDeduplicatedSync([], {
    id: 's1',
    entityType: 'module',
    entityId: 'MOD-01',
    summary: { bn: '১', en: '1' },
    createdAt: '2026-12-30T00:00:00Z',
    status: 'pending',
    retryCount: 0,
  });
  const q2 = enqueueDeduplicatedSync(q1, {
    id: 's2',
    entityType: 'module',
    entityId: 'MOD-01',
    summary: { bn: '২', en: '2' },
    createdAt: '2026-12-30T00:01:00Z',
    status: 'pending',
    retryCount: 0,
  });
  assert.equal(q2.length, 1);
  assert.equal(q2[0].id, 's2');
});
