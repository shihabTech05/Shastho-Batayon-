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
