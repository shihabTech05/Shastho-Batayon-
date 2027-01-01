import type { AppRoute, FamilyDependent, MainTab, ModuleId, UserProfile } from '../types';
import { canTrackModuleForPerson, getApplicableModuleIds } from './domainLogic';

export interface RouteEntry {
  route: AppRoute;
  moduleId: ModuleId | null;
  doctorSessionId: string | null;
  personId?: string | null;
}

export interface ParsedHashResult {
  entry: RouteEntry;
  normalized: boolean;
}

const MAIN_TABS: readonly MainTab[] = ['dashboard', 'feed', 'search', 'jiggasha'];

const PROFILE_SUB_ROUTES: readonly AppRoute[] = [
  'profile_info',
  'profile_reports',
  'profile_share',
  'profile_sync',
  'profile_privacy',
  'profile_helpline',
];

export function isMainTab(route: AppRoute): route is MainTab {
  return (MAIN_TABS as readonly string[]).includes(route);
}

export function isProfileSubRoute(route: AppRoute): boolean {
  return (PROFILE_SUB_ROUTES as readonly string[]).includes(route);
}

export function makeRouteEntry(
  route: AppRoute,
  moduleId: ModuleId | null = null,
  doctorSessionId: string | null = null,
  personId: string | null = null
): RouteEntry {
  if (route === 'family') {
    return { route: 'family', moduleId: 'MOD-07', doctorSessionId: null, personId: null };
  }
  if (route === 'module_detail') {
    return {
      route: 'module_detail',
      moduleId: moduleId || 'MOD-01',
      doctorSessionId: null,
      personId: personId && personId !== 'self' ? personId : null,
    };
  }
  if (route === 'doctor_view') {
    return { route: 'doctor_view', moduleId: null, doctorSessionId, personId: null };
  }
  return { route, moduleId: null, doctorSessionId: null, personId: null };
}

export function sameRouteEntry(a: RouteEntry, b: RouteEntry): boolean {
  return (
    a.route === b.route &&
    a.moduleId === b.moduleId &&
    a.doctorSessionId === b.doctorSessionId &&
    (a.personId || null) === (b.personId || null)
  );
}

/**
 * DASH-04: Enforce module applicability (e.g. MOD-02 is strictly excluded for male users).
 */
export function isModuleAllowedForSex(
  moduleId: ModuleId,
  sex?: UserProfile['sex'] | null
): boolean {
  if (!sex) return true;
  return getApplicableModuleIds(sex).includes(moduleId);
}

/**
 * Determines whether the initial onboarding splash should be bypassed.
 */
export function shouldBypassInitialSplash(opts: {
  hasUser: boolean;
  onboardingDone: boolean;
  hash: string;
  search: string;
}): boolean {
  if (opts.hasUser || opts.onboardingDone) return true;
  const params = new URLSearchParams(opts.search || '');
  if (params.get('autostart') === '1') return true;
  const cleanHash = (opts.hash || '').replace(/^#\/?/, '').trim();
  if (cleanHash.length > 0 && cleanHash !== 'feed' && cleanHash !== 'dashboard') {
    return true;
  }
  return false;
}

/**
 * Parses a URL hash into a typed RouteEntry while enforcing authentication, sex applicability,
 * and caregiver/dependent authorization for person-scoped module routes.
 * Returns `normalized: true` when the hash was invalid, empty, or unauthorized so the caller can
 * use `history.replaceState` instead of pushing a Back-button redirect trap.
 */
export function parseRouteFromHash(
  hash: string,
  signedIn: boolean,
  userSex?: UserProfile['sex'] | null,
  dependents: FamilyDependent[] = []
): ParsedHashResult {
  const clean = (hash || '').replace(/^#\/?/, '').trim();

  if (clean.startsWith('doctor/')) {
    const id = clean.slice('doctor/'.length).trim();
    if (id) {
      return {
        entry: makeRouteEntry('doctor_view', null, id),
        normalized: false,
      };
    }
    return {
      entry: makeRouteEntry(signedIn ? 'profile_share' : 'feed'),
      normalized: true,
    };
  }

  if (clean.startsWith('module/')) {
    const qIdx = clean.indexOf('?');
    const pathPart = qIdx >= 0 ? clean.slice(0, qIdx) : clean;
    const queryPart = qIdx >= 0 ? clean.slice(qIdx + 1) : '';
    const mod = pathPart.slice('module/'.length).trim() as ModuleId;
    const params = new URLSearchParams(queryPart);
    const rawPerson = params.get('person')?.trim() || '';

    if (signedIn && /^MOD-0[1-7]$/.test(mod)) {
      if (mod === 'MOD-07') {
        return {
          entry: makeRouteEntry('family', 'MOD-07'),
          normalized: Boolean(rawPerson),
        };
      }

      if (rawPerson && rawPerson !== 'self') {
        if (canTrackModuleForPerson(userSex || 'female', mod, rawPerson, dependents)) {
          return {
            entry: makeRouteEntry('module_detail', mod, null, rawPerson),
            normalized: false,
          };
        }
        return {
          entry: makeRouteEntry('dashboard'),
          normalized: true,
        };
      }

      if (isModuleAllowedForSex(mod, userSex)) {
        return {
          entry: makeRouteEntry('module_detail', mod, null, null),
          normalized: rawPerson === 'self',
        };
      }
    }
    return {
      entry: makeRouteEntry(signedIn ? 'dashboard' : 'feed'),
      normalized: true,
    };
  }

  if (clean === 'feed') return { entry: makeRouteEntry('feed'), normalized: false };
  if (clean === 'search') return { entry: makeRouteEntry('search'), normalized: false };
  if (clean === 'jiggasha') return { entry: makeRouteEntry('jiggasha'), normalized: false };

  if (signedIn) {
    if (clean === 'dashboard') return { entry: makeRouteEntry('dashboard'), normalized: false };
    if (clean === 'profile') return { entry: makeRouteEntry('profile'), normalized: false };
    if (clean === 'profile/info') return { entry: makeRouteEntry('profile_info'), normalized: false };
    if (clean === 'profile/reports') return { entry: makeRouteEntry('profile_reports'), normalized: false };
    if (clean === 'profile/share') return { entry: makeRouteEntry('profile_share'), normalized: false };
    if (clean === 'profile/sync') return { entry: makeRouteEntry('profile_sync'), normalized: false };
    if (clean === 'profile/privacy') return { entry: makeRouteEntry('profile_privacy'), normalized: false };
    if (clean === 'profile/helpline') return { entry: makeRouteEntry('profile_helpline'), normalized: false };
    if (clean === 'family') return { entry: makeRouteEntry('family', 'MOD-07'), normalized: false };
  }

  return {
    entry: makeRouteEntry(signedIn ? 'dashboard' : 'feed'),
    normalized: true,
  };
}

export function routeEntryToHash(entry: RouteEntry): string {
  if (entry.route === 'doctor_view' && entry.doctorSessionId) {
    return `#/doctor/${entry.doctorSessionId}`;
  }
  if (entry.route === 'module_detail' && entry.moduleId) {
    if (entry.personId && entry.personId !== 'self') {
      return `#/module/${entry.moduleId}?person=${encodeURIComponent(entry.personId)}`;
    }
    return `#/module/${entry.moduleId}`;
  }
  if (entry.route === 'family') return '#/family';
  if (entry.route === 'profile') return '#/profile';
  if (entry.route === 'profile_info') return '#/profile/info';
  if (entry.route === 'profile_reports') return '#/profile/reports';
  if (entry.route === 'profile_share') return '#/profile/share';
  if (entry.route === 'profile_sync') return '#/profile/sync';
  if (entry.route === 'profile_privacy') return '#/profile/privacy';
  if (entry.route === 'profile_helpline') return '#/profile/helpline';
  return `#/${entry.route}`;
}

/**
 * Seeds logical ancestor entries for deep-link entry or browser popstate/hashchange so
 * in-app Back always steps up the hierarchy cleanly (e.g. profile_reports -> profile -> dashboard).
 */
export function buildInitialRouteStack(entry: RouteEntry, signedIn: boolean): RouteEntry[] {
  const home = makeRouteEntry(signedIn ? 'dashboard' : 'feed');

  if (isMainTab(entry.route)) {
    return [entry];
  }
  if (entry.route === 'profile') {
    return signedIn ? [home, entry] : [home];
  }
  if (isProfileSubRoute(entry.route)) {
    return signedIn ? [home, makeRouteEntry('profile'), entry] : [home];
  }
  if (entry.route === 'module_detail' || entry.route === 'family') {
    return signedIn ? [home, entry] : [home];
  }
  if (entry.route === 'doctor_view') {
    return signedIn
      ? [home, makeRouteEntry('profile'), makeRouteEntry('profile_share'), entry]
      : [home, entry];
  }
  return [entry];
}

/**
 * Pushes a route entry onto the stack without duplicating the top entry or creating
 * circular loops (such as clicking the header Profile button from a Profile subpage).
 */
export function pushRouteEntry(
  stack: RouteEntry[],
  next: RouteEntry,
  signedIn: boolean
): RouteEntry[] {
  const safeStack = stack.length > 0 ? stack : [makeRouteEntry(signedIn ? 'dashboard' : 'feed')];
  const top = safeStack[safeStack.length - 1];
  if (sameRouteEntry(top, next)) return safeStack;

  // Clicking Profile hub while already inside Profile or any Profile subpage unwinds cleanly
  if (next.route === 'profile') {
    const existingProfileIdx = safeStack.findIndex((e) => e.route === 'profile');
    if (existingProfileIdx >= 0) {
      return safeStack.slice(0, existingProfileIdx + 1);
    }
    const base = safeStack[0];
    return [isMainTab(base.route) ? base : makeRouteEntry(signedIn ? 'dashboard' : 'feed'), next];
  }

  // If the exact entry already exists earlier in the stack, unwind back to it rather than cycling
  const existingIdx = safeStack.findIndex((e) => sameRouteEntry(e, next));
  if (existingIdx >= 0) {
    return safeStack.slice(0, existingIdx + 1);
  }

  return [...safeStack, next];
}

/**
 * Pops one step from the navigation stack with logical parent fallback when at root.
 */
export function popRouteStack(stack: RouteEntry[], signedIn: boolean): RouteEntry[] {
  if (stack.length > 1) {
    return stack.slice(0, -1);
  }
  const current = stack[0];
  if (!current) {
    return [makeRouteEntry(signedIn ? 'dashboard' : 'feed')];
  }
  if (isProfileSubRoute(current.route) && signedIn) {
    return [makeRouteEntry('dashboard'), makeRouteEntry('profile')];
  }
  if (current.route === 'doctor_view') {
    return signedIn
      ? [makeRouteEntry('dashboard'), makeRouteEntry('profile'), makeRouteEntry('profile_share')]
      : [makeRouteEntry('feed')];
  }
  return [makeRouteEntry(signedIn ? 'dashboard' : 'feed')];
}

/**
 * Derives the active main tab from the current stack (nearest main tab ancestor).
 */
export function deriveActiveTab(stack: RouteEntry[], signedIn: boolean): MainTab {
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    const r = stack[i].route;
    if (isMainTab(r)) {
      if (r === 'dashboard' && !signedIn) return 'feed';
      return r;
    }
  }
  return signedIn ? 'dashboard' : 'feed';
}
