import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInitialRouteStack,
  deriveActiveTab,
  isModuleAllowedForSex,
  makeRouteEntry,
  parseRouteFromHash,
  popRouteStack,
  pushRouteEntry,
  routeEntryToHash,
  shouldBypassInitialSplash,
} from './routing';

test('parseRouteFromHash round-trips all public and authenticated routes', () => {
  const cases: { hash: string; signedIn: boolean; expectedHash: string }[] = [
    { hash: '#/feed', signedIn: false, expectedHash: '#/feed' },
    { hash: '#/search', signedIn: false, expectedHash: '#/search' },
    { hash: '#/jiggasha', signedIn: false, expectedHash: '#/jiggasha' },
    { hash: '#/doctor/sess-123', signedIn: false, expectedHash: '#/doctor/sess-123' },
    { hash: '#/dashboard', signedIn: true, expectedHash: '#/dashboard' },
    { hash: '#/profile', signedIn: true, expectedHash: '#/profile' },
    { hash: '#/profile/info', signedIn: true, expectedHash: '#/profile/info' },
    { hash: '#/profile/reports', signedIn: true, expectedHash: '#/profile/reports' },
    { hash: '#/profile/share', signedIn: true, expectedHash: '#/profile/share' },
    { hash: '#/profile/sync', signedIn: true, expectedHash: '#/profile/sync' },
    { hash: '#/profile/privacy', signedIn: true, expectedHash: '#/profile/privacy' },
    { hash: '#/profile/helpline', signedIn: true, expectedHash: '#/profile/helpline' },
    { hash: '#/family', signedIn: true, expectedHash: '#/family' },
    { hash: '#/module/MOD-01', signedIn: true, expectedHash: '#/module/MOD-01' },
    { hash: '#/module/MOD-07', signedIn: true, expectedHash: '#/family' },
  ];

  for (const c of cases) {
    const parsed = parseRouteFromHash(c.hash, c.signedIn, 'female');
    assert.equal(parsed.normalized, false, `Expected ${c.hash} not to normalize`);
    assert.equal(routeEntryToHash(parsed.entry), c.expectedHash);
  }
});

test('Guest accessing protected routes normalizes cleanly to feed without history trap', () => {
  for (const hash of ['#/dashboard', '#/profile', '#/profile/reports', '#/module/MOD-01', '#/family']) {
    const parsed = parseRouteFromHash(hash, false, null);
    assert.equal(parsed.normalized, true);
    assert.equal(parsed.entry.route, 'feed');
  }
});

test('DASH-04: Male user cannot deep-link into MOD-02 Period Tracker', () => {
  assert.equal(isModuleAllowedForSex('MOD-02', 'male'), false);
  assert.equal(isModuleAllowedForSex('MOD-02', 'female'), true);

  const maleParsed = parseRouteFromHash('#/module/MOD-02', true, 'male');
  assert.equal(maleParsed.normalized, true);
  assert.equal(maleParsed.entry.route, 'dashboard');
  assert.equal(maleParsed.entry.moduleId, null);

  const femaleParsed = parseRouteFromHash('#/module/MOD-02', true, 'female');
  assert.equal(femaleParsed.normalized, false);
  assert.equal(femaleParsed.entry.route, 'module_detail');
  assert.equal(femaleParsed.entry.moduleId, 'MOD-02');
});

test('Typed RouteEntry stack preserves moduleId across MOD-01 -> MOD-04 -> Back and MOD-01 -> MOD-07 -> Back', () => {
  let stack = [makeRouteEntry('dashboard')];
  stack = pushRouteEntry(stack, makeRouteEntry('module_detail', 'MOD-01'), true);
  stack = pushRouteEntry(stack, makeRouteEntry('module_detail', 'MOD-04'), true);
  assert.equal(stack.length, 3);
  assert.equal(stack[stack.length - 1].moduleId, 'MOD-04');

  stack = popRouteStack(stack, true);
  assert.equal(stack[stack.length - 1].route, 'module_detail');
  assert.equal(stack[stack.length - 1].moduleId, 'MOD-01');

  // Now open MOD-07 (family) from MOD-01 and go Back
  stack = pushRouteEntry(stack, makeRouteEntry('family', 'MOD-07'), true);
  assert.equal(stack[stack.length - 1].route, 'family');
  stack = popRouteStack(stack, true);
  assert.equal(stack[stack.length - 1].route, 'module_detail');
  assert.equal(stack[stack.length - 1].moduleId, 'MOD-01');
});

test('Deep-linked profile subpages and doctor viewer preserve logical Back parent hierarchy', () => {
  const reportsStack = buildInitialRouteStack(makeRouteEntry('profile_reports'), true);
  assert.deepEqual(
    reportsStack.map((e) => e.route),
    ['dashboard', 'profile', 'profile_reports']
  );
  const afterBack1 = popRouteStack(reportsStack, true);
  assert.equal(afterBack1[afterBack1.length - 1].route, 'profile');
  const afterBack2 = popRouteStack(afterBack1, true);
  assert.equal(afterBack2[afterBack2.length - 1].route, 'dashboard');

  const signedInDoc = buildInitialRouteStack(makeRouteEntry('doctor_view', null, 's-1'), true);
  const docBack = popRouteStack(signedInDoc, true);
  assert.equal(docBack[docBack.length - 1].route, 'profile_share');

  const guestDoc = buildInitialRouteStack(makeRouteEntry('doctor_view', null, 's-1'), false);
  const guestBack = popRouteStack(guestDoc, false);
  assert.equal(guestBack[guestBack.length - 1].route, 'feed');
});

test('Clicking header Profile button from a Profile subpage unwinds without circular loop', () => {
  let stack = [makeRouteEntry('dashboard')];
  stack = pushRouteEntry(stack, makeRouteEntry('profile'), true);
  stack = pushRouteEntry(stack, makeRouteEntry('profile_info'), true);
  stack = pushRouteEntry(stack, makeRouteEntry('profile'), true);
  assert.deepEqual(
    stack.map((e) => e.route),
    ['dashboard', 'profile']
  );
  stack = popRouteStack(stack, true);
  assert.equal(stack[stack.length - 1].route, 'dashboard');
});

test('shouldBypassInitialSplash honors ?autostart=1 and deep links', () => {
  assert.equal(
    shouldBypassInitialSplash({ hasUser: false, onboardingDone: false, hash: '', search: '' }),
    false
  );
  assert.equal(
    shouldBypassInitialSplash({ hasUser: false, onboardingDone: false, hash: '', search: '?autostart=1' }),
    true
  );
  assert.equal(
    shouldBypassInitialSplash({ hasUser: false, onboardingDone: false, hash: '#/search', search: '' }),
    true
  );
  assert.equal(deriveActiveTab([makeRouteEntry('search'), makeRouteEntry('profile')], true), 'search');
});

test('DASH-04: caregiver and dependent personId persists in module hash and rejects unauthorized targets', () => {
  const deps = [
    {
      id: 'dep-wife-1',
      kind: 'dependent' as const,
      name: 'Farzana',
      relationship: 'spouse',
      dob: '1995-05-10',
      sex: 'female' as const,
      authorizedNote: 'Spouse',
      enabledModules: ['MOD-02', 'MOD-04', 'MOD-05'] as import('../types').ModuleId[],
      vaccineCount: 0,
      reportCount: 0,
    },
    {
      id: 'dep-son-1',
      kind: 'dependent' as const,
      name: 'Rafi',
      relationship: 'child',
      dob: '2022-03-01',
      sex: 'male' as const,
      authorizedNote: 'Child',
      enabledModules: ['MOD-01', 'MOD-06'] as import('../types').ModuleId[],
      vaccineCount: 0,
      reportCount: 0,
    },
  ];

  // Male caregiver tracking authorized wife MOD-02 & MOD-04 survives hash round-trip
  const maleWifePeriod = parseRouteFromHash('#/module/MOD-02?person=dep-wife-1', true, 'male', deps);
  assert.equal(maleWifePeriod.normalized, false);
  assert.equal(maleWifePeriod.entry.route, 'module_detail');
  assert.equal(maleWifePeriod.entry.moduleId, 'MOD-02');
  assert.equal(maleWifePeriod.entry.personId, 'dep-wife-1');
  assert.equal(routeEntryToHash(maleWifePeriod.entry), '#/module/MOD-02?person=dep-wife-1');

  const maleWifePreg = parseRouteFromHash('#/module/MOD-04?person=dep-wife-1', true, 'male', deps);
  assert.equal(maleWifePreg.normalized, false);
  assert.equal(routeEntryToHash(maleWifePreg.entry), '#/module/MOD-04?person=dep-wife-1');

  // Male caregiver targeting male child or unknown person or self for MOD-02 rejects back to dashboard
  for (const badHash of [
    '#/module/MOD-02?person=dep-son-1',
    '#/module/MOD-02?person=unknown-id',
    '#/module/MOD-02?person=self',
    '#/module/MOD-02',
    '#/module/MOD-04?person=dep-son-1',
  ]) {
    const res = parseRouteFromHash(badHash, true, 'male', deps);
    assert.equal(res.normalized, true, `Expected ${badHash} to normalize`);
    assert.equal(res.entry.route, 'dashboard');
  }

  // Female dependent context round-trips across reload without dropping to self
  const femaleDep = parseRouteFromHash('#/module/MOD-02?person=dep-wife-1', true, 'female', deps);
  assert.equal(femaleDep.normalized, false);
  assert.equal(femaleDep.entry.personId, 'dep-wife-1');
  assert.equal(routeEntryToHash(femaleDep.entry), '#/module/MOD-02?person=dep-wife-1');

  // Female CHILD dependent MUST be rejected from MOD-02 / MOD-04 / MOD-05 even for female account owners
  const daughterDep = {
    id: 'dep-daughter-1',
    kind: 'dependent' as const,
    name: 'Aysha',
    relationship: 'child',
    dob: '2024-04-10',
    sex: 'female' as const,
    authorizedNote: 'Parent',
    enabledModules: ['MOD-01', 'MOD-06'] as import('../types').ModuleId[],
    vaccineCount: 0,
    reportCount: 0,
  };
  for (const modHash of [
    '#/module/MOD-02?person=dep-daughter-1',
    '#/module/MOD-04?person=dep-daughter-1',
    '#/module/MOD-05?person=dep-daughter-1',
  ]) {
    const res = parseRouteFromHash(modHash, true, 'female', [...deps, daughterDep]);
    assert.equal(res.normalized, true, `Expected female child ${modHash} to be rejected`);
    assert.equal(res.entry.route, 'dashboard');
  }
});


