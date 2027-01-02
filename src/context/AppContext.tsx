import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEMO_REGISTERED_ACCOUNTS,
  INITIAL_CHAT_HISTORY,
  INITIAL_FAMILY_DEPENDENTS,
  INITIAL_FAMILY_INVITATIONS,
  INITIAL_FEED_ITEMS,
  INITIAL_REPORTS,
  createEmptyModuleState,
  createInitialModuleState,
} from '../data/fixtures';
import {
  applyConflictResolution,
  buildPendingModuleDeleteSnapshot,
  canTrackModuleForPerson,
  clearModuleHistoryInState,
  countUniqueSucceededSyncOps,
  deleteBlobsAtomicallyWithCompensation,
  enqueueDeduplicatedSync,
  extractReportFixture,
  getSyncRevisionKey,
  migrateLegacySyncRevisions,
  normalizeReadTipIds,
  normalizeStrandedConversations,
  normalizeStrandedSyncQueue,
  readSyncRevisionForItem,
  reconcileDeletedReportInSnapshot,
  reconcilePendingModuleDeletionJournal,
  removeSyncQueueItemsForPerson,
  revokeShareSessionsForDeletedReport,
  type PendingModuleDeleteJournal,
} from '../lib/domainLogic';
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
  type RouteEntry,
} from '../lib/routing';
import { detectVerifiedSampleKeyFromBlob } from '../lib/sampleFiles';
import {
  buildBlobKey,
  clearOwnerStorage,
  deleteOriginalBlob,
  deleteOwnerOriginalBlobs,
  getOriginalBlob,
  ownerSnapshotKey,
  ownerStorageKey,
  readOriginalBlobStrict,
  readStorage,
  removeStorage,
  saveOriginalBlob,
  writeStorage,
} from '../lib/storage';
import type {
  AppRoute,
  ChatConversation,
  FamilyDependent,
  FamilyInvitation,
  Language,
  LocationSelection,
  MainTab,
  MedicalReport,
  ModuleId,
  ModuleState,
  SearchCategory,
  ShareSession,
  SyncQueueItem,
  ToastMessage,
  UserProfile,
} from '../types';

export interface SearchPersistedState {
  category: SearchCategory | 'all';
  query: string;
  viewMode: 'list' | 'map';
  selectedId: string | null;
  sortNearest: boolean;
  recentSearches: string[];
}

export interface OwnerPrivateSnapshot {
  moduleState: ModuleState;
  dependents: FamilyDependent[];
  invitations: FamilyInvitation[];
  reports: MedicalReport[];
  shareSessions: ShareSession[];
  conversations: ChatConversation[];
  syncQueue: SyncQueueItem[];
  lastSyncedAt: string;
  needsModuleOnboarding: boolean;
  entityRevisions?: Record<string, number>;
}

function jiggashaDraftKey(ownerId: string | null): string {
  return `sb_jiggasha_draft_${(ownerId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

function clearOwnerChatDraft(ownerId: string): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(jiggashaDraftKey(ownerId));
    }
  } catch {
    // ignore storage errors
  }
}

const GLOBAL_KEYS = {
  lang: 'sb_lang_v2',
  textScale: 'sb_text_scale_v2',
  user: 'sb_active_user_v2',
  localUsers: 'sb_local_users_v2',
  localUsersSeeded: 'sb_local_users_seeded_v2',
  location: 'sb_location_v2',
  locationOrigin: 'sb_location_origin_v2',
  search: 'sb_search_v2',
  offlineSim: 'sb_offline_sim_v2',
  feedCache: 'sb_feed_cache_v2',
  onboardingDone: 'sb_onboarding_done_v1',
};

function initAuthoritativeLocalUsers(): UserProfile[] {
  const existing = readStorage<UserProfile[]>(GLOBAL_KEYS.localUsers, []);
  const seeded = readStorage<boolean>(GLOBAL_KEYS.localUsersSeeded, false);
  if (seeded) return existing;
  const merged = [...existing];
  for (const demo of Object.values(DEMO_REGISTERED_ACCOUNTS)) {
    if (!merged.some((u) => u.id === demo.id || u.mobile === demo.mobile)) {
      merged.push(demo);
    }
  }
  writeStorage(GLOBAL_KEYS.localUsers, merged);
  writeStorage(GLOBAL_KEYS.localUsersSeeded, true);
  return merged;
}

const DEFAULT_LOCATION: LocationSelection = { divisionId: '', districtId: '', upazilaId: '' };
const DEFAULT_SEARCH: SearchPersistedState = {
  category: 'all',
  query: '',
  viewMode: 'list',
  selectedId: null,
  sortNearest: false,
  recentSearches: ['জ্বর', 'টিকা', 'free medicine'],
};

const DEMO_FEMALE_ID = DEMO_REGISTERED_ACCOUNTS['01700000001']?.id || 'user-rahima';
const DEMO_MALE_ID = DEMO_REGISTERED_ACCOUNTS['01700000004']?.id || 'user-karim';

function isDemoSeededAccount(profile: UserProfile): boolean {
  return profile.id === DEMO_FEMALE_ID;
}

export function buildOwnerInitialSnapshot(profile: UserProfile, isNewRegistration = false): OwnerPrivateSnapshot {
  const seedDemo = !isNewRegistration && isDemoSeededAccount(profile);
  let ms: ModuleState;
  if (seedDemo) {
    ms = createInitialModuleState(profile.sex);
  } else {
    ms = createEmptyModuleState(profile);
    // Returning demo male account (user-karim) starts with clean opt-in dashboard cards and zero fabricated health records
    if (!isNewRegistration && profile.id === DEMO_MALE_ID) {
      ms.enabledModules = ['MOD-01', 'MOD-03', 'MOD-07'];
    }
  }

  return {
    moduleState: ms,
    dependents: seedDemo ? INITIAL_FAMILY_DEPENDENTS : [],
    invitations: seedDemo ? INITIAL_FAMILY_INVITATIONS : [],
    reports: seedDemo
      ? INITIAL_REPORTS.map((r) => ({ ...r, ownerId: profile.id, personId: r.personId === DEMO_FEMALE_ID ? profile.id : r.personId }))
      : [],
    shareSessions: [],
    conversations: seedDemo ? INITIAL_CHAT_HISTORY : [],
    syncQueue: [],
    lastSyncedAt: new Date().toISOString(),
    needsModuleOnboarding: isNewRegistration,
  };
}

function loadOwnerSnapshot(profile: UserProfile, isNewRegistration = false): OwnerPrivateSnapshot {
  const fallback = buildOwnerInitialSnapshot(profile, isNewRegistration);
  const key = ownerSnapshotKey(profile.id);
  const saved = readStorage<OwnerPrivateSnapshot | null>(key, null);
  if (!saved || !saved.moduleState) return fallback;
  // OFF-02, REC-03 & CHAT-03: Recover stranded 'syncing' queue items, interrupted 'processing' reports, and stranded 'ai_responding' chats on reload
  const recoveredQueue = normalizeStrandedSyncQueue(saved.syncQueue || []);
  const normalizedChatResult = normalizeStrandedConversations(saved.conversations || []);
  if (normalizedChatResult.recoveredDraft && typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const draftKey = jiggashaDraftKey(profile.id);
      if (!window.sessionStorage.getItem(draftKey)) {
        window.sessionStorage.setItem(draftKey, normalizedChatResult.recoveredDraft);
      }
    } catch {
      // ignore storage errors
    }
  }
  const recoveredReports = (saved.reports || []).map((r) =>
    r.status === 'processing'
      ? {
          ...r,
          status: 'needs_review' as const,
          uncertaintyNote: r.uncertaintyNote || {
            bn: 'পূর্ববর্তী বিশ্লেষণটি অসম্পূর্ণ ছিল। মূল ফাইল নিরাপদ আছে — পুনরায় বিশ্লেষণ করুন বা নিজে তথ্য যোগ করুন।',
            en: 'Previous processing was interrupted. Your original file is retained — reprocess or enter values manually.',
          },
        }
      : r
  );
  const pendingDelKey = ownerStorageKey(profile.id, 'pending_module_del');
  const pendingDel = readStorage<PendingModuleDeleteJournal | null>(pendingDelKey, null);

  let finalModuleState: ModuleState = {
    ...saved.moduleState,
    tips: {
      interests: Array.isArray(saved.moduleState.tips?.interests)
        ? saved.moduleState.tips.interests
        : [],
      ageGroup: saved.moduleState.tips?.ageGroup || 'adult',
      paused: Boolean(saved.moduleState.tips?.paused),
      readTipIds: normalizeReadTipIds(saved.moduleState.tips?.readTipIds),
    },
  };
  let finalDependents = saved.dependents || fallback.dependents;
  let finalInvitations = saved.invitations || fallback.invitations;
  let finalReports = recoveredReports;
  let finalShareSessions = saved.shareSessions || fallback.shareSessions;
  let finalQueue = recoveredQueue;
  let finalRevisions = migrateLegacySyncRevisions(saved.entityRevisions, recoveredQueue);

  if (pendingDel && pendingDel.moduleId && (!pendingDel.selfUserId || pendingDel.selfUserId === profile.id)) {
    const recResult = reconcilePendingModuleDeletionJournal(
      {
        moduleState: finalModuleState,
        dependents: finalDependents,
        invitations: finalInvitations,
        reports: finalReports,
        shareSessions: finalShareSessions,
        syncQueue: finalQueue,
        entityRevisions: finalRevisions,
      },
      pendingDel
    );
    if (recResult.action === 'noop_clear_marker') {
      removeStorage(pendingDelKey);
    } else if (recResult.applied) {
      finalModuleState = recResult.nextState.moduleState;
      finalDependents = recResult.nextState.dependents;
      finalInvitations = recResult.nextState.invitations;
      finalReports = recResult.nextState.reports;
      finalShareSessions = recResult.nextState.shareSessions;
      finalQueue = recResult.nextState.syncQueue;
      finalRevisions = recResult.nextState.entityRevisions;
      const savedReconciled = writeStorage(key, {
        ...fallback,
        ...saved,
        moduleState: finalModuleState,
        dependents: finalDependents,
        invitations: finalInvitations,
        reports: finalReports,
        shareSessions: finalShareSessions,
        conversations: normalizedChatResult.conversations,
        syncQueue: finalQueue,
        entityRevisions: finalRevisions,
      });
      if (savedReconciled && recResult.action === 'apply_committed_and_clear') {
        removeStorage(pendingDelKey);
      }
    }
  }

  return {
    ...fallback,
    ...saved,
    moduleState: finalModuleState,
    dependents: finalDependents,
    invitations: finalInvitations,
    conversations: normalizedChatResult.conversations,
    reports: finalReports,
    shareSessions: finalShareSessions,
    syncQueue: finalQueue,
    entityRevisions: finalRevisions,
  };
}

function saveOwnerSnapshot(ownerId: string, snapshot: OwnerPrivateSnapshot): boolean {
  return writeStorage(ownerSnapshotKey(ownerId), snapshot);
}

interface AppContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  textScale: 'normal' | 'large';
  setTextScale: (scale: 'normal' | 'large') => void;

  route: AppRoute;
  navDirection: 'tab' | 'forward' | 'back';
  activeTab: MainTab;
  activeModuleId: ModuleId | null;
  activeCaregiverTarget: { moduleId: ModuleId; personId: string } | null;
  setActiveCaregiverTarget: (target: { moduleId: ModuleId; personId: string } | null) => void;
  selectModulePerson: (moduleId: ModuleId, personId: string) => void;
  activeDoctorSessionId: string | null;
  navigateTab: (tab: MainTab) => void;
  navigateTo: (route: AppRoute) => void;
  goBack: () => void;
  openModule: (id: ModuleId, caregiverPersonId?: string) => void;
  deleteModuleHistory: (moduleId: ModuleId, personId?: string) => Promise<boolean>;
  openSearchWith: (category: SearchCategory | 'all', query?: string) => void;
  openDoctorView: (sessionId: string) => void;

  authModalOpen: boolean;
  authModalMode: 'login' | 'register';
  openAuthModal: (mode?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  onboardingComplete: boolean;
  splashOpen: boolean;
  openSplash: () => void;
  closeSplash: () => void;
  completeOnboarding: (openAuthMode?: 'login' | 'register') => void;
  callModalOpen: boolean;
  openCallModal: () => void;
  closeCallModal: () => void;

  browserOnline: boolean;
  offlineSimulated: boolean;
  isOffline: boolean;
  setOfflineSimulated: (sim: boolean) => void;
  lastSyncedAt: string;
  syncQueue: SyncQueueItem[];
  queueSyncChange: (item: Omit<SyncQueueItem, 'id' | 'createdAt' | 'status' | 'retryCount' | 'ownerId'>) => void;
  removeSyncItemsByEntity: (entityId: string) => void;
  removeSyncItemsForPerson: (personId: string) => void;
  reconcileDeletedReportForOwner: (targetOwnerId: string, reportId: string, personId: string) => boolean;
  runSyncNow: () => void;
  resolveConflict: (id: string, resolution: 'keep_local' | 'accept_remote') => void;
  simulateConflictDemo: () => void;

  location: LocationSelection;
  setLocation: (loc: LocationSelection) => void;
  locationOriginMode: 'none' | 'manual' | 'demo_origin';
  setLocationOriginMode: (mode: 'none' | 'manual' | 'demo_origin') => void;

  searchState: SearchPersistedState;
  setSearchState: React.Dispatch<React.SetStateAction<SearchPersistedState>>;
  addRecentSearch: (q: string) => void;

  user: UserProfile | null;
  localUsers: UserProfile[];
  loginUser: (profile: UserProfile, isNewRegistration?: boolean, initialEnabledModules?: ModuleId[]) => void;
  updateUserProfile: (patch: Partial<UserProfile>) => void;
  logoutUser: () => void;
  changeUserMobile: (newMobile: string) => { ok: boolean; reason?: 'duplicate' | 'invalid' };
  deleteCurrentAccount: () => Promise<boolean>;
  clearAccountOfflineData: () => Promise<boolean>;
  getOwnerEpoch: () => number;
  storageWarning: boolean;
  needsModuleOnboarding: boolean;
  setNeedsModuleOnboarding: (v: boolean) => void;

  moduleState: ModuleState;
  setModuleState: React.Dispatch<React.SetStateAction<ModuleState>>;

  dependents: FamilyDependent[];
  setDependents: React.Dispatch<React.SetStateAction<FamilyDependent[]>>;
  invitations: FamilyInvitation[];
  setInvitations: React.Dispatch<React.SetStateAction<FamilyInvitation[]>>;

  reports: MedicalReport[];
  setReports: React.Dispatch<React.SetStateAction<MedicalReport[]>>;

  shareSessions: ShareSession[];
  setShareSessions: React.Dispatch<React.SetStateAction<ShareSession[]>>;

  conversations: ChatConversation[];
  setConversations: React.Dispatch<React.SetStateAction<ChatConversation[]>>;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;

  feedCachedAt: string;
  toasts: ToastMessage[];
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  feedItems: typeof INITIAL_FEED_ITEMS;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() =>
    readStorage<Language>(GLOBAL_KEYS.lang, 'bn')
  );
  const [textScale, setTextScaleState] = useState<'normal' | 'large'>(() =>
    readStorage<'normal' | 'large'>(GLOBAL_KEYS.textScale, 'normal')
  );

  const [user, setUser] = useState<UserProfile | null>(() =>
    readStorage<UserProfile | null>(GLOBAL_KEYS.user, null)
  );
  const [onboardingComplete, setOnboardingComplete] = useState<boolean>(() =>
    shouldBypassInitialSplash({
      hasUser: Boolean(readStorage<UserProfile | null>(GLOBAL_KEYS.user, null)),
      onboardingDone: readStorage<boolean>(GLOBAL_KEYS.onboardingDone, false),
      hash: typeof window !== 'undefined' ? window.location.hash : '',
      search: typeof window !== 'undefined' ? window.location.search : '',
    })
  );
  const [splashOpen, setSplashOpen] = useState(false);
  const [localUsers, setLocalUsers] = useState<UserProfile[]>(() => initAuthoritativeLocalUsers());

  // Load owner-scoped private snapshot BEFORE initial hash parsing so caregiver dependents validate cleanly
  const initialSnap = useMemo(
    () => (user ? loadOwnerSnapshot(user) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const initialParsed = useMemo(
    () =>
      parseRouteFromHash(
        typeof window !== 'undefined' ? window.location.hash : '',
        Boolean(user),
        user?.sex,
        initialSnap?.dependents || []
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [routeStack, setRouteStack] = useState<RouteEntry[]>(() =>
    buildInitialRouteStack(initialParsed.entry, Boolean(user))
  );
  const [navDirection, setNavDirection] = useState<'tab' | 'forward' | 'back'>('tab');

  const currentEntry = routeStack[routeStack.length - 1] || makeRouteEntry(user ? 'dashboard' : 'feed');
  const route = currentEntry.route;
  const activeModuleId = currentEntry.moduleId;
  const activeDoctorSessionId = currentEntry.doctorSessionId;
  const activeTab: MainTab = deriveActiveTab(routeStack, Boolean(user));

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [callModalOpen, setCallModalOpen] = useState(false);
  const [storageWarning, setStorageWarning] = useState(false);

  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineSimulated, setOfflineSimulatedState] = useState<boolean>(() =>
    readStorage<boolean>(GLOBAL_KEYS.offlineSim, false)
  );
  const isOffline = !browserOnline || offlineSimulated;

  const [location, setLocationState] = useState<LocationSelection>(() =>
    readStorage<LocationSelection>(GLOBAL_KEYS.location, DEFAULT_LOCATION)
  );
  const [locationOriginMode, setLocationOriginModeState] = useState<'none' | 'manual' | 'demo_origin'>(() => {
    const savedMode = readStorage<'none' | 'manual' | 'demo_origin' | null>(
      GLOBAL_KEYS.locationOrigin,
      null
    );
    if (savedMode) return savedMode;
    const loc = readStorage<LocationSelection>(GLOBAL_KEYS.location, DEFAULT_LOCATION);
    return loc.divisionId ? 'manual' : 'none';
  });

  const [searchState, setSearchState] = useState<SearchPersistedState>(() =>
    readStorage<SearchPersistedState>(GLOBAL_KEYS.search, DEFAULT_SEARCH)
  );

  const [needsModuleOnboarding, setNeedsModuleOnboarding] = useState(
    initialSnap?.needsModuleOnboarding ?? false
  );
  const [moduleState, setModuleState] = useState<ModuleState>(
    () => initialSnap?.moduleState ?? createEmptyModuleState({ sex: 'female', dob: '' })
  );
  const [dependents, setDependents] = useState<FamilyDependent[]>(
    () => initialSnap?.dependents ?? []
  );
  const [invitations, setInvitations] = useState<FamilyInvitation[]>(
    () => initialSnap?.invitations ?? []
  );
  const [reports, setReports] = useState<MedicalReport[]>(
    () => initialSnap?.reports ?? []
  );
  const [shareSessions, setShareSessions] = useState<ShareSession[]>(
    () => initialSnap?.shareSessions ?? []
  );
  // Guest chat stays in memory only (never persisted across logout/accounts)
  const [conversations, setConversations] = useState<ChatConversation[]>(
    () => initialSnap?.conversations ?? []
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>(
    () => initialSnap?.syncQueue ?? []
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(
    () => initialSnap?.lastSyncedAt ?? new Date().toISOString()
  );
  const entityRevisionsRef = useRef<Record<string, number>>({ ...(initialSnap?.entityRevisions || {}) });

  const [feedCachedAt] = useState<string>(() => {
    const existing = readStorage<string | null>(GLOBAL_KEYS.feedCache, null);
    if (existing) return existing;
    const now = new Date().toISOString();
    writeStorage(GLOBAL_KEYS.feedCache, now);
    return now;
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToasts([{ id, text, tone }]);
    toastTimerRef.current = window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Track ownerId, user sex, and monotonic owner epoch to prevent stale async completions across account switches
  const activeOwnerIdRef = useRef<string | null>(user?.id || null);
  const activeUserSexRef = useRef<UserProfile['sex'] | null>(user?.sex || null);
  const dependentsRef = useRef<FamilyDependent[]>(dependents);
  const prevUserIdRef = useRef<string | null>(user?.id || null);
  const [activeCaregiverTarget, setActiveCaregiverTarget] = useState<{
    moduleId: ModuleId;
    personId: string;
  } | null>(() =>
    initialParsed.entry.route === 'module_detail' &&
    initialParsed.entry.moduleId &&
    initialParsed.entry.personId
      ? { moduleId: initialParsed.entry.moduleId, personId: initialParsed.entry.personId }
      : null
  );
  const ownerEpochRef = useRef(0);
  const syncRunTokenRef = useRef(0);
  const getOwnerEpoch = useCallback(() => ownerEpochRef.current, []);

  useEffect(() => {
    activeUserSexRef.current = user?.sex || null;
  }, [user?.sex]);

  useEffect(() => {
    dependentsRef.current = dependents;
  }, [dependents]);

  useEffect(() => {
    const nextId = user?.id || null;
    if (prevUserIdRef.current !== nextId) {
      prevUserIdRef.current = nextId;
      setActiveCaregiverTarget(null);
    }
  }, [user?.id]);

  // Persist global UI preferences
  useEffect(() => {
    if (!writeStorage(GLOBAL_KEYS.lang, language)) setStorageWarning(true);
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    writeStorage(GLOBAL_KEYS.textScale, textScale);
    document.documentElement.dataset.textScale = textScale;
  }, [textScale]);

  useEffect(() => {
    if (user) {
      if (!writeStorage(GLOBAL_KEYS.user, user)) setStorageWarning(true);
    } else {
      removeStorage(GLOBAL_KEYS.user);
    }
  }, [user]);

  useEffect(() => {
    writeStorage(GLOBAL_KEYS.localUsers, localUsers);
  }, [localUsers]);

  useEffect(() => {
    writeStorage(GLOBAL_KEYS.location, location);
  }, [location]);

  useEffect(() => {
    writeStorage(GLOBAL_KEYS.locationOrigin, locationOriginMode);
  }, [locationOriginMode]);

  useEffect(() => {
    writeStorage(GLOBAL_KEYS.search, searchState);
  }, [searchState]);

  useEffect(() => {
    writeStorage(GLOBAL_KEYS.offlineSim, offlineSimulated);
  }, [offlineSimulated]);

  // Persist owner-scoped private snapshot ONLY when signed in to that exact owner
  useEffect(() => {
    if (!user || activeOwnerIdRef.current !== user.id) return;
    const ok = saveOwnerSnapshot(user.id, {
      moduleState,
      dependents,
      invitations,
      reports,
      shareSessions,
      conversations,
      syncQueue,
      lastSyncedAt,
      needsModuleOnboarding,
      entityRevisions: entityRevisionsRef.current,
    });
    if (!ok) setStorageWarning(true);
  }, [
    conversations,
    dependents,
    invitations,
    lastSyncedAt,
    moduleState,
    needsModuleOnboarding,
    reports,
    shareSessions,
    syncQueue,
    user,
  ]);

  // Recover any interrupted 'committing' module deletion journal by inspecting IndexedDB
  // so no report metadata ever points to missing deleted original bytes across restarts.
  const verifyAndRecoverPendingJournal = useCallback(
    async (targetOwnerId: string, ownerEpochAtStart: number): Promise<boolean> => {
      const pendingDelKey = ownerStorageKey(targetOwnerId, 'pending_module_del');
      const pendingDel = readStorage<PendingModuleDeleteJournal | null>(pendingDelKey, null);
      if (!pendingDel || !pendingDel.moduleId) return true;
      if (pendingDel.selfUserId && pendingDel.selfUserId !== targetOwnerId) return true;

      const phase = pendingDel.phase || 'prepared';
      if (phase === 'prepared') {
        removeStorage(pendingDelKey);
        return true;
      }

      if (phase === 'committed') {
        const snapKey = ownerSnapshotKey(targetOwnerId);
        const snap = readStorage<OwnerPrivateSnapshot | null>(snapKey, null);
        if (!snap) {
          removeStorage(pendingDelKey);
          return true;
        }
        const recResult = reconcilePendingModuleDeletionJournal(
          {
            moduleState: snap.moduleState,
            dependents: snap.dependents,
            invitations: snap.invitations,
            reports: snap.reports,
            shareSessions: snap.shareSessions,
            syncQueue: snap.syncQueue,
            entityRevisions: migrateLegacySyncRevisions(snap.entityRevisions, snap.syncQueue),
          },
          pendingDel
        );
        const ok = saveOwnerSnapshot(targetOwnerId, {
          ...snap,
          moduleState: recResult.nextState.moduleState,
          dependents: recResult.nextState.dependents,
          invitations: recResult.nextState.invitations,
          reports: recResult.nextState.reports,
          shareSessions: recResult.nextState.shareSessions,
          syncQueue: recResult.nextState.syncQueue,
          entityRevisions: recResult.nextState.entityRevisions,
        });
        if (!ok) return false;
        removeStorage(pendingDelKey);
        if (ownerEpochRef.current === ownerEpochAtStart && activeOwnerIdRef.current === targetOwnerId) {
          entityRevisionsRef.current = recResult.nextState.entityRevisions;
          setModuleState(recResult.nextState.moduleState);
          setDependents(recResult.nextState.dependents);
          setInvitations(recResult.nextState.invitations);
          setReports(recResult.nextState.reports);
          setShareSessions(recResult.nextState.shareSessions);
          setSyncQueue(recResult.nextState.syncQueue);
        }
        return true;
      }

      // phase === 'committing': verify exact presence/absence of each target blob in IndexedDB.
      const absentKeys: string[] = [];
      let hadReadError = false;
      for (const bk of pendingDel.blobKeys || []) {
        const readRes = await readOriginalBlobStrict(bk);
        if (ownerEpochRef.current !== ownerEpochAtStart || activeOwnerIdRef.current !== targetOwnerId) {
          return false;
        }
        if (readRes.status === 'error') {
          hadReadError = true;
        } else if (readRes.status === 'missing') {
          absentKeys.push(bk);
        }
      }

      if (hadReadError) {
        if (ownerEpochRef.current === ownerEpochAtStart && activeOwnerIdRef.current === targetOwnerId) {
          setStorageWarning(true);
        }
        return false;
      }

      const snapKey = ownerSnapshotKey(targetOwnerId);
      const snap = readStorage<OwnerPrivateSnapshot | null>(snapKey, null);
      if (snap && (absentKeys.length > 0 || (pendingDel.unrecoverableBlobKeys || []).length > 0)) {
        const recResult = reconcilePendingModuleDeletionJournal(
          {
            moduleState: snap.moduleState,
            dependents: snap.dependents,
            invitations: snap.invitations,
            reports: snap.reports,
            shareSessions: snap.shareSessions,
            syncQueue: snap.syncQueue,
            entityRevisions: migrateLegacySyncRevisions(snap.entityRevisions, snap.syncQueue),
          },
          pendingDel,
          new Date().toISOString(),
          absentKeys
        );
        const ok = saveOwnerSnapshot(targetOwnerId, {
          ...snap,
          reports: recResult.nextState.reports,
          shareSessions: recResult.nextState.shareSessions,
          syncQueue: recResult.nextState.syncQueue,
        });
        if (!ok) {
          if (ownerEpochRef.current === ownerEpochAtStart && activeOwnerIdRef.current === targetOwnerId) {
            setStorageWarning(true);
          }
          return false;
        }
        if (ownerEpochRef.current === ownerEpochAtStart && activeOwnerIdRef.current === targetOwnerId) {
          setReports(recResult.nextState.reports);
          setShareSessions(recResult.nextState.shareSessions);
          setSyncQueue(recResult.nextState.syncQueue);
        }
      }

      removeStorage(pendingDelKey);
      return true;
    },
    []
  );

  useEffect(() => {
    if (!user || activeOwnerIdRef.current !== user.id) return;
    const pendingDelKey = ownerStorageKey(user.id, 'pending_module_del');
    const pendingDel = readStorage<PendingModuleDeleteJournal | null>(pendingDelKey, null);
    if (pendingDel && pendingDel.moduleId) {
      void verifyAndRecoverPendingJournal(user.id, ownerEpochRef.current);
    }
  }, [user, verifyAndRecoverPendingJournal]);

  // Sync URL hash for refresh & browser Back/Forward without creating Back-button redirect traps
  const hashSyncModeRef = useRef<'skip' | 'replace' | 'push'>('replace');
  useEffect(() => {
    if (!onboardingComplete && !user) return;
    const mode = hashSyncModeRef.current;
    hashSyncModeRef.current = 'push';
    if (mode === 'skip') return;

    const nextHash = routeEntryToHash(currentEntry);
    if (window.location.hash !== nextHash) {
      if (mode === 'replace') {
        window.history.replaceState(currentEntry, '', nextHash);
      } else {
        window.history.pushState(currentEntry, '', nextHash);
      }
    }
  }, [currentEntry, onboardingComplete, user]);

  useEffect(() => {
    const syncFromLocationHash = () => {
      const signedIn = Boolean(activeOwnerIdRef.current);
      const parsed = parseRouteFromHash(
        window.location.hash,
        signedIn,
        activeUserSexRef.current,
        dependentsRef.current
      );
      setSplashOpen(false);
      setActiveCaregiverTarget(
        parsed.entry.route === 'module_detail' && parsed.entry.moduleId && parsed.entry.personId
          ? { moduleId: parsed.entry.moduleId, personId: parsed.entry.personId }
          : null
      );
      hashSyncModeRef.current = parsed.normalized ? 'replace' : 'skip';
      setRouteStack(buildInitialRouteStack(parsed.entry, signedIn));
      if (parsed.normalized) {
        const cleanHash = routeEntryToHash(parsed.entry);
        if (window.location.hash !== cleanHash) {
          window.history.replaceState(parsed.entry, '', cleanHash);
        }
      }
    };
    window.addEventListener('popstate', syncFromLocationHash);
    window.addEventListener('hashchange', syncFromLocationHash);
    return () => {
      window.removeEventListener('popstate', syncFromLocationHash);
      window.removeEventListener('hashchange', syncFromLocationHash);
    };
  }, []);

  // Real browser connectivity events
  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Register lightweight service worker for offline app-shell cache
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }, []);

  const setLanguage = useCallback((lang: Language) => setLanguageState(lang), []);
  const toggleLanguage = useCallback(
    () => setLanguageState((prev) => (prev === 'bn' ? 'en' : 'bn')),
    []
  );
  const setTextScale = useCallback((scale: 'normal' | 'large') => setTextScaleState(scale), []);
  const setLocationOriginMode = useCallback((mode: 'none' | 'manual' | 'demo_origin') => {
    setLocationOriginModeState(mode);
  }, []);

  const setLocation = useCallback((loc: LocationSelection) => {
    setLocationState(loc);
    setLocationOriginModeState(loc.divisionId ? 'manual' : 'none');
  }, []);

  const navigateTab = useCallback((tab: MainTab) => {
    setSplashOpen(false);
    setActiveCaregiverTarget(null);
    setNavDirection('tab');
    setRouteStack([makeRouteEntry(tab)]);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const navigateTo = useCallback(
    (next: AppRoute) => {
      setSplashOpen(false);
      if (next !== 'module_detail') {
        setActiveCaregiverTarget(null);
      }
      setNavDirection('forward');
      setRouteStack((prev) => pushRouteEntry(prev, makeRouteEntry(next), Boolean(activeOwnerIdRef.current)));
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    []
  );

  const goBack = useCallback(() => {
    setSplashOpen(false);
    const nextStack = popRouteStack(routeStack, Boolean(user));
    const nextTop = nextStack[nextStack.length - 1];
    setActiveCaregiverTarget(
      nextTop?.route === 'module_detail' && nextTop.moduleId && nextTop.personId
        ? { moduleId: nextTop.moduleId, personId: nextTop.personId }
        : null
    );
    setNavDirection('back');
    setRouteStack(nextStack);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [routeStack, user]);

  const openModule = useCallback(
    (id: ModuleId, caregiverPersonId?: string) => {
      const targetPersonId = caregiverPersonId || 'self';
      const userSex = activeUserSexRef.current || 'female';
      const isCaregiverAuthorized =
        targetPersonId !== 'self' &&
        canTrackModuleForPerson(userSex, id, targetPersonId, dependentsRef.current);

      if (targetPersonId !== 'self' && !isCaregiverAuthorized) {
        showToast(
          language === 'bn'
            ? 'নির্বাচিত পরিবারের সদস্যের জন্য এই মডিউলটি প্রযোজ্য নয়।'
            : 'This module is not applicable for the selected family member.',
          'info'
        );
        return;
      }

      if (targetPersonId === 'self' && !isModuleAllowedForSex(id, activeUserSexRef.current)) {
        showToast(
          language === 'bn'
            ? 'ব্যক্তিগত প্রোফাইলে এই মডিউলটি প্রযোজ্য নয় — স্ত্রী বা পরিবারের সদস্য যুক্ত করে ট্র্যাক করুন।'
            : 'Not applicable to your personal profile — add a spouse or family member to track for them.',
          'info'
        );
        return;
      }

      setActiveCaregiverTarget(targetPersonId !== 'self' ? { moduleId: id, personId: targetPersonId } : null);
      setSplashOpen(false);
      const entry =
        id === 'MOD-07'
          ? makeRouteEntry('family', 'MOD-07')
          : makeRouteEntry('module_detail', id, null, targetPersonId !== 'self' ? targetPersonId : null);
      setNavDirection('forward');
      setRouteStack((prev) => pushRouteEntry(prev, entry, Boolean(activeOwnerIdRef.current)));
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [language, showToast]
  );

  const selectModulePerson = useCallback((id: ModuleId, personId: string) => {
    const cleanPerson = personId && personId !== 'self' ? personId : null;
    setActiveCaregiverTarget(cleanPerson ? { moduleId: id, personId: cleanPerson } : null);
    setRouteStack((prev) => {
      const top = prev[prev.length - 1];
      if (!top || top.route !== 'module_detail' || top.moduleId !== id) return prev;
      if ((top.personId || null) === cleanPerson) return prev;
      hashSyncModeRef.current = 'replace';
      return [...prev.slice(0, -1), makeRouteEntry('module_detail', id, null, cleanPerson)];
    });
  }, []);

  const openSearchWith = useCallback((category: SearchCategory | 'all', query = '') => {
    setSplashOpen(false);
    setSearchState((prev) => ({
      ...prev,
      category,
      query,
      selectedId: null,
    }));
    setNavDirection('tab');
    setRouteStack([makeRouteEntry('search')]);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openDoctorView = useCallback((sessionId: string) => {
    setSplashOpen(false);
    setNavDirection('forward');
    setRouteStack((prev) =>
      pushRouteEntry(prev, makeRouteEntry('doctor_view', null, sessionId), Boolean(activeOwnerIdRef.current))
    );
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openSplash = useCallback(() => {
    setSplashOpen(true);
    if (typeof window !== 'undefined' && !window.history.state?.splash) {
      window.history.pushState({ splash: true }, '', window.location.hash || '#/dashboard');
    }
  }, []);
  const closeSplash = useCallback(() => {
    setSplashOpen(false);
    if (typeof window !== 'undefined' && window.history.state?.splash) {
      window.history.back();
    }
  }, []);

  const openAuthModal = useCallback((mode: 'login' | 'register' = 'login') => {
    setSplashOpen(false);
    setOnboardingComplete(true);
    writeStorage(GLOBAL_KEYS.onboardingDone, true);
    if (typeof window !== 'undefined' && window.history.state?.splash) {
      window.history.replaceState(null, '', window.location.hash || '#/feed');
    }
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);
  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  const completeOnboarding = useCallback(
    (openAuthMode?: 'login' | 'register') => {
      setSplashOpen(false);
      setOnboardingComplete(true);
      writeStorage(GLOBAL_KEYS.onboardingDone, true);
      if (typeof window !== 'undefined' && window.history.state?.splash) {
        if (openAuthMode && !user) {
          window.history.replaceState(null, '', window.location.hash || '#/feed');
        } else {
          window.history.back();
        }
      }
      if (openAuthMode && !user) {
        setAuthModalMode(openAuthMode);
        setAuthModalOpen(true);
      } else if (!user) {
        hashSyncModeRef.current = 'replace';
        setRouteStack([makeRouteEntry('feed')]);
      }
    },
    [user]
  );

  const openCallModal = useCallback(() => setCallModalOpen(true), []);
  const closeCallModal = useCallback(() => setCallModalOpen(false), []);

  const addRecentSearch = useCallback((q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setSearchState((prev) => ({
      ...prev,
      recentSearches: [clean, ...prev.recentSearches.filter((r) => r !== clean)].slice(0, 6),
    }));
  }, []);

  const queueSyncChange = useCallback(
    (item: Omit<SyncQueueItem, 'id' | 'createdAt' | 'status' | 'retryCount' | 'ownerId'>) => {
      const ownerId = activeOwnerIdRef.current || undefined;
      const tempId = `sq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const draftItem: SyncQueueItem = {
        ...item,
        ownerId,
        id: tempId,
        createdAt: new Date().toISOString(),
        status: 'pending',
        retryCount: 0,
      };
      const revKey = getSyncRevisionKey(draftItem);
      setSyncQueue((prev) => {
        const prevMax = prev.reduce((max, q) => {
          if (getSyncRevisionKey(q) === revKey) {
            return Math.max(max, q.revision ?? 1);
          }
          return max;
        }, readSyncRevisionForItem(entityRevisionsRef.current, draftItem));
        const nextRev = item.revision ?? prevMax + 1;
        entityRevisionsRef.current = {
          ...entityRevisionsRef.current,
          [revKey]: Math.max(entityRevisionsRef.current[revKey] || 0, nextRev),
        };
        const next: SyncQueueItem = {
          ...draftItem,
          baseRevision: item.baseRevision ?? prevMax,
          revision: nextRev,
        };
        return enqueueDeduplicatedSync(prev, next);
      });
    },
    []
  );

  const removeSyncItemsByEntity = useCallback((entityId: string) => {
    setSyncQueue((prev) => prev.filter((q) => q.entityId !== entityId && q.localPayload?.reportId !== entityId));
  }, []);

  const removeSyncItemsForPerson = useCallback((personId: string) => {
    setSyncQueue((prev) => removeSyncQueueItemsForPerson(prev, personId));
  }, []);

  // REC-06 / SHARE-04 / OFF-03: Canonical owner-scoped deleted-report reconciliation.
  // Handles same owner, unmounted route, A->B, A->guest, AND A->B->A without stale overwrites.
  const reconcileDeletedReportForOwner = useCallback(
    (targetOwnerId: string, reportId: string, personId: string): boolean => {
      const nowIso = new Date().toISOString();
      if (targetOwnerId && activeOwnerIdRef.current === targetOwnerId) {
        setReports((prev) => prev.filter((r) => r.id !== reportId));
        setSyncQueue((prev) =>
          prev.filter((q) => q.entityId !== reportId && q.localPayload?.reportId !== reportId)
        );
        setShareSessions((prev) => revokeShareSessionsForDeletedReport(prev, reportId, personId, nowIso));
        return true;
      }
      if (!targetOwnerId || targetOwnerId === 'guest') return true;
      const snapKey = ownerSnapshotKey(targetOwnerId);
      const snap = readStorage<OwnerPrivateSnapshot | null>(snapKey, null);
      if (!snap) return true;
      const reconciled = reconcileDeletedReportInSnapshot(snap, reportId, personId, nowIso);
      const ok = writeStorage(snapKey, reconciled);
      if (!ok) setStorageWarning(true);
      return ok;
    },
    []
  );

  const syncInFlightRef = useRef(false);
  const syncEpochRef = useRef(0);

  const runSyncNow = useCallback(() => {
    if (isOffline) {
      showToast(
        language === 'bn' ? 'ইন্টারনেট নেই — সিঙ্ক স্থগিত আছে' : 'Offline — sync paused',
        'warning'
      );
      return;
    }
    if (syncInFlightRef.current) return;
    const pendingItems = syncQueue.filter((q) => q.status === 'pending' || q.status === 'failed');
    const pendingReports = reports.filter((r) => r.offlinePending && r.status === 'queued');

    if (pendingItems.length === 0 && pendingReports.length === 0) {
      const conflictCount = syncQueue.filter((q) => q.status === 'conflict').length;
      if (conflictCount > 0) {
        showToast(
          language === 'bn'
            ? `${conflictCount}টি দ্বন্দ্ব (conflict) সমাধান করা বাকি আছে`
            : `${conflictCount} conflict(s) require resolution before sync completes`,
          'warning'
        );
        return;
      }
      setLastSyncedAt(new Date().toISOString());
      showToast(
        language === 'bn' ? 'সব তথ্য ইতিমধ্যেই হালনাগাদ আছে' : 'All changes are up to date',
        'success'
      );
      return;
    }

    syncInFlightRef.current = true;
    const epochAtStart = ++syncEpochRef.current;
    const ownerEpochAtStart = ownerEpochRef.current;
    const runToken = ++syncRunTokenRef.current;
    const processingIds = new Set(pendingItems.map((i) => i.id));
    setSyncQueue((prev) =>
      prev.map((q) => (processingIds.has(q.id) ? { ...q, status: 'syncing' } : q))
    );

    const ownerAtStart = activeOwnerIdRef.current;
    const reportIdsToCheck = new Set<string>([
      ...pendingReports.map((r) => r.id),
      ...pendingItems.filter((q) => q.entityType === 'report').map((q) => q.entityId),
    ]);

    window.setTimeout(async () => {
      const isStale = () =>
        ownerEpochRef.current !== ownerEpochAtStart ||
        activeOwnerIdRef.current !== ownerAtStart ||
        syncEpochRef.current !== epochAtStart;

      try {
        if (isStale()) return;

        const failedEntityIds = new Set<string>();
        const succeededReportIds = new Set<string>();

        // OFF-02/OFF-04/UX-03: Always re-verify original blobs for queued AND failed retried report items
        if (reportIdsToCheck.size > 0 && ownerAtStart) {
          const updatedMap = new Map<string, Partial<MedicalReport>>();
          for (const rid of reportIdsToCheck) {
            const rep = reports.find((r) => r.id === rid);
            if (!rep) {
              // Missing report metadata must fail rather than falsely counting as synced
              failedEntityIds.add(rid);
              continue;
            }
            const blob = rep.hasOriginalBlob
              ? await getOriginalBlob(buildBlobKey(rep.ownerId || ownerAtStart, rep.id))
              : null;
            if (isStale()) return;

            if (rep.hasOriginalBlob && !blob) {
              failedEntityIds.add(rep.id);
              updatedMap.set(rep.id, {
                offlinePending: false,
                status: 'failed',
                storageError: true,
                uncertaintyNote: {
                  bn: 'অফলাইনে সংরক্ষিত মূল ফাইলটি স্টোরেজে পাওয়া যায়নি। পুনরায় আপলোড করুন।',
                  en: 'The original file stored offline could not be found in storage. Please re-upload.',
                },
              });
              continue;
            }

            if (rep.status === 'queued' || rep.status === 'failed') {
              const verifiedKey = await detectVerifiedSampleKeyFromBlob(blob);
              if (isStale()) return;
              const extracted = extractReportFixture(verifiedKey);
              updatedMap.set(rep.id, {
                offlinePending: false,
                status: extracted.status,
                documentType: extracted.documentType,
                provider: extracted.provider,
                extractionSource: extracted.extractionSource,
                extractedFields: extracted.fields,
                uncertaintyNote: extracted.uncertaintyNote,
                sampleFixtureKey: verifiedKey || 'unknown',
                storageError: false,
              });
              succeededReportIds.add(rep.id);
            }
          }
          if (!isStale() && updatedMap.size > 0) {
            setReports((prev) =>
              prev.map((r) => {
                const patch = updatedMap.get(r.id);
                return patch ? { ...r, ...patch } : r;
              })
            );
          }
        }

        if (isStale()) return;

        const totalSucceeded = countUniqueSucceededSyncOps(
          pendingItems,
          succeededReportIds,
          failedEntityIds
        );

        // Only advance lastSyncedAt when at least one change actually succeeded
        if (totalSucceeded > 0) {
          setLastSyncedAt(new Date().toISOString());
        }

        // Remove succeeded operation IDs; retain conflicts & items whose original blob or metadata is missing
        setSyncQueue((prev) =>
          prev.flatMap((q) => {
            if (!processingIds.has(q.id)) return [q];
            if (q.status === 'conflict') return [q];
            if (failedEntityIds.has(q.entityId)) {
              return [{ ...q, status: 'failed' as const, retryCount: q.retryCount + 1 }];
            }
            return [];
          })
        );

        if (failedEntityIds.size > 0) {
          showToast(
            language === 'bn'
              ? `${failedEntityIds.size}টি ফাইলের তথ্য বা মূল সংযুক্তি পাওয়া যায়নি — ব্যর্থ হিসেবে চিহ্নিত আছে`
              : `${failedEntityIds.size} file(s) missing metadata or original attachment — kept as failed`,
            'error'
          );
        } else {
          showToast(
            language === 'bn'
              ? `${totalSucceeded}টি অপেক্ষমাণ পরিবর্তন প্রক্রিয়া সম্পন্ন হয়েছে (সিমুলেটেড)`
              : `Processed ${totalSucceeded} pending change(s) (simulated)`,
            'success'
          );
        }
      } finally {
        if (syncRunTokenRef.current === runToken) {
          syncInFlightRef.current = false;
        }
      }
    }, 500);
  }, [isOffline, language, reports, showToast, syncQueue]);

  // Automatically resume pending local sync on startup, login, or when returning online (OFF-02)
  const autoSyncKeyRef = useRef<string>('');
  useEffect(() => {
    if (isOffline || !user || syncInFlightRef.current) return;
    const hasPending =
      syncQueue.some((q) => q.status === 'pending') ||
      reports.some((r) => r.offlinePending && r.status === 'queued');
    if (!hasPending) {
      autoSyncKeyRef.current = '';
      return;
    }
    const triggerKey = `${user.id}:${syncQueue.filter((q) => q.status === 'pending').map((q) => q.id).join(',')}:${reports.filter((r) => r.offlinePending && r.status === 'queued').map((r) => r.id).join(',')}`;
    if (autoSyncKeyRef.current !== triggerKey) {
      autoSyncKeyRef.current = triggerKey;
      runSyncNow();
    }
  }, [isOffline, reports, runSyncNow, syncQueue, user]);

  const setOfflineSimulated = useCallback(
    (sim: boolean) => {
      setOfflineSimulatedState(sim);
      showToast(
        sim
          ? language === 'bn'
            ? 'অফলাইন সিমুলেশন চালু হয়েছে'
            : 'Offline simulation enabled'
          : language === 'bn'
          ? 'অনলাইন অবস্থায় ফিরে এসেছে'
          : 'Back online',
        sim ? 'warning' : 'success'
      );
    },
    [language, showToast]
  );

  const resolveConflict = useCallback(
    (id: string, resolution: 'keep_local' | 'accept_remote') => {
      const item = syncQueue.find((q) => q.id === id);
      const result = item ? applyConflictResolution(item, resolution, { user, moduleState }) : null;
      if (!item || !result || !result.applied) {
        showToast(
          language === 'bn'
            ? 'এই দ্বন্দ্বের তথ্য স্বয়ংক্রিয়ভাবে প্রয়োগযোগ্য নয় — নিরাপদ রাখতে তালিকায় রাখা হয়েছে'
            : 'This conflict payload is unsupported and was kept in the queue without discarding data',
          'warning'
        );
        return;
      }

      const revKey = getSyncRevisionKey(item);
      const currentRev = readSyncRevisionForItem(entityRevisionsRef.current, item);
      const itemRev = item.revision ?? 1;
      if (item.baseRevision !== undefined && itemRev < currentRev) {
        showToast(
          language === 'bn'
            ? 'নতুনতর সংস্করণ ইতিমধ্যেই সংরক্ষিত থাকায় পুরোনো দ্বন্দ্ব প্রয়োগ করা হয়নি'
            : 'A newer revision is already saved — stale conflict was not applied',
          'warning'
        );
        setSyncQueue((prev) => prev.filter((q) => q.id !== id));
        return;
      }

      entityRevisionsRef.current = {
        ...entityRevisionsRef.current,
        [revKey]: Math.max(currentRev, itemRev) + 1,
      };

      if (result.userPatch) {
        setUser((prev) => {
          if (!prev) return prev;
          const updated = { ...prev, ...result.userPatch };
          setLocalUsers((users) => [updated, ...users.filter((u) => u.id !== updated.id)]);
          return updated;
        });
      }
      if (result.moduleState) {
        setModuleState(result.moduleState);
      }
      setSyncQueue((prev) => prev.filter((q) => q.id !== id));
      setLastSyncedAt(new Date().toISOString());
      showToast(
        resolution === 'keep_local'
          ? language === 'bn'
            ? 'স্থানীয় তথ্য রাখা হয়েছে এবং প্রয়োগ করা হয়েছে'
            : 'Local version kept and applied'
          : language === 'bn'
          ? 'পূর্ববর্তী সার্ভার তথ্য প্রয়োগ করা হয়েছে'
          : 'Remote version accepted and applied',
        'success'
      );
    },
    [language, moduleState, showToast, syncQueue, user]
  );

  const simulateConflictDemo = useCallback(() => {
    const localAddr = user?.address || 'ব্যাংক টাউন, সাভার (স্থানীয়)';
    const remoteAddr = 'থানা স্ট্যান্ড, সাভার (পূর্ববর্তী সার্ভার)';
    const entityId = user?.id || 'self';
    const personId = user?.id;
    const conflictDraft: SyncQueueItem = {
      id: `conflict-${Date.now()}`,
      ownerId: user?.id,
      personId,
      entityType: 'profile',
      entityId,
      fieldKey: 'address',
      summary: {
        bn: 'ঠিকানা পরিবর্তনে দ্বন্দ্ব শনাক্ত হয়েছে',
        en: 'Conflict detected in saved address',
      },
      createdAt: new Date().toISOString(),
      status: 'conflict',
      retryCount: 1,
      localValue: localAddr,
      remoteValue: remoteAddr,
      localPayload: { address: localAddr },
      remotePayload: { address: remoteAddr },
    };
    const baseRev = Math.max(1, readSyncRevisionForItem(entityRevisionsRef.current, conflictDraft) || 1);
    const nextRev = baseRev + 1;
    setSyncQueue((prev) => [
      {
        ...conflictDraft,
        baseRevision: baseRev,
        revision: nextRev,
      },
      ...prev,
    ]);
    showToast(
      language === 'bn' ? 'একটি নমুনা সিঙ্ক দ্বন্দ্ব তৈরি হয়েছে' : 'Sample sync conflict added',
      'warning'
    );
  }, [language, showToast, user?.address, user?.id]);

  const loginUser = useCallback(
    (profile: UserProfile, isNewRegistration = false, initialEnabledModules?: ModuleId[]) => {
      // Cancel any in-flight sync from a prior owner and advance owner epoch
      ownerEpochRef.current += 1;
      syncEpochRef.current += 1;
      syncInFlightRef.current = false;
      const snap = loadOwnerSnapshot(profile, isNewRegistration);
      if (isNewRegistration && initialEnabledModules) {
        snap.moduleState = {
          ...snap.moduleState,
          enabledModules:
            profile.sex === 'male'
              ? initialEnabledModules.filter((id) => id !== 'MOD-02')
              : initialEnabledModules,
        };
        snap.needsModuleOnboarding = false;
      }
      activeOwnerIdRef.current = profile.id;
      activeUserSexRef.current = profile.sex;
      entityRevisionsRef.current = { ...(snap.entityRevisions || {}) };

      setOnboardingComplete(true);
      writeStorage(GLOBAL_KEYS.onboardingDone, true);
      setSplashOpen(false);
      setUser(profile);
      setLocalUsers((prev) => [profile, ...prev.filter((u) => u.id !== profile.id && u.mobile !== profile.mobile)]);
      if (profile.divisionId) {
        setLocationState({
          divisionId: profile.divisionId,
          districtId: profile.districtId,
          upazilaId: profile.upazilaId,
        });
        setLocationOriginModeState('manual');
      }

      setModuleState(snap.moduleState);
      setDependents(snap.dependents);
      setInvitations(snap.invitations);
      setReports(snap.reports);
      setShareSessions(snap.shareSessions);
      setConversations(snap.conversations);
      setSyncQueue(snap.syncQueue);
      setLastSyncedAt(snap.lastSyncedAt);
      setNeedsModuleOnboarding(snap.needsModuleOnboarding);
      setActiveConversationId(null);

      setAuthModalOpen(false);
      hashSyncModeRef.current = 'replace';
      setRouteStack([makeRouteEntry('dashboard')]);
      showToast(
        language === 'bn'
          ? `স্বাগতম, ${profile.name}!`
          : `Welcome, ${profile.name}!`,
        'success'
      );
    },
    [language, showToast]
  );

  const updateUserProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setUser((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...patch };
        activeUserSexRef.current = next.sex;
        setLocalUsers((users) => [next, ...users.filter((u) => u.id !== next.id)]);
        if (patch.sex === 'male') {
          setModuleState((ms) => ({
            ...ms,
            enabledModules: ms.enabledModules.filter((id) => id !== 'MOD-02'),
            moduleOrder: ms.moduleOrder.filter((id) => id !== 'MOD-02'),
          }));
          setRouteStack((stack) => {
            const cleaned = stack.filter(
              (e) => !(e.route === 'module_detail' && e.moduleId === 'MOD-02' && !e.personId)
            );
            return cleaned.length > 0 ? cleaned : [makeRouteEntry('dashboard')];
          });
        } else if (patch.sex === 'female') {
          setModuleState((ms) => ({
            ...ms,
            moduleOrder: ms.moduleOrder.includes('MOD-02')
              ? ms.moduleOrder
              : ['MOD-01', 'MOD-02', ...ms.moduleOrder.filter((id) => id !== 'MOD-01')],
          }));
        }
        return next;
      });
      if (isOffline) {
        const fieldKey =
          patch.address !== undefined
            ? 'address'
            : patch.name !== undefined
            ? 'name'
            : patch.bloodGroup !== undefined
            ? 'bloodGroup'
            : undefined;
        queueSyncChange({
          entityType: 'profile',
          entityId: activeOwnerIdRef.current || 'self',
          personId: activeOwnerIdRef.current || undefined,
          fieldKey,
          localPayload: { ...patch } as Record<string, unknown>,
          localValue:
            fieldKey && patch[fieldKey as keyof UserProfile] !== undefined
              ? String(patch[fieldKey as keyof UserProfile])
              : undefined,
          summary: { bn: 'প্রোফাইল তথ্য হালনাগাদ', en: 'Profile details updated' },
        });
      }
    },
    [isOffline, queueSyncChange]
  );

  const logoutUser = useCallback(() => {
    // Save current owner snapshot explicitly before hiding session
    if (user && activeOwnerIdRef.current === user.id) {
      saveOwnerSnapshot(user.id, {
        moduleState,
        dependents,
        invitations,
        reports,
        shareSessions,
        conversations,
        syncQueue,
        lastSyncedAt,
        needsModuleOnboarding,
        entityRevisions: entityRevisionsRef.current,
      });
    }

    // Cancel any in-flight sync, advance owner epoch, and clear active session WITHOUT deleting saved records or original blobs
    ownerEpochRef.current += 1;
    syncEpochRef.current += 1;
    syncInFlightRef.current = false;
    activeOwnerIdRef.current = null;
    activeUserSexRef.current = null;
    entityRevisionsRef.current = {};
    setSplashOpen(false);
    setAuthModalOpen(false);
    setUser(null);
    setNeedsModuleOnboarding(false);
    setConversations([]);
    setActiveConversationId(null);
    setDependents([]);
    setInvitations([]);
    setReports([]);
    setShareSessions([]);
    setSyncQueue([]);
    setModuleState(createEmptyModuleState({ sex: 'female', dob: '' }));
    removeStorage(GLOBAL_KEYS.user);
    hashSyncModeRef.current = 'replace';
    setRouteStack([makeRouteEntry('feed')]);
    showToast(
      language === 'bn' ? 'সফলভাবে লগআউট হয়েছে — আপনার স্থানীয় তথ্য নিরাপদ আছে' : 'Signed out — your local data remains saved for next sign-in',
      'info'
    );
  }, [
    conversations,
    dependents,
    invitations,
    language,
    lastSyncedAt,
    moduleState,
    needsModuleOnboarding,
    reports,
    shareSessions,
    showToast,
    syncQueue,
    user,
  ]);

  const changeUserMobile = useCallback(
    (newMobile: string): { ok: boolean; reason?: 'duplicate' | 'invalid' } => {
      if (!user) return { ok: false, reason: 'invalid' };
      const clean = newMobile.trim();
      if (!/^01[3-9]\d{8}$/.test(clean)) return { ok: false, reason: 'invalid' };
      if (clean === user.mobile) return { ok: true };
      const takenByLocal = localUsers.some((u) => u.mobile === clean && u.id !== user.id);
      if (takenByLocal) return { ok: false, reason: 'duplicate' };

      const updated: UserProfile = { ...user, mobile: clean };
      setUser(updated);
      setLocalUsers((prev) => [updated, ...prev.filter((u) => u.id !== updated.id)]);
      return { ok: true };
    },
    [localUsers, user]
  );

  const deleteCurrentAccount = useCallback(async (): Promise<boolean> => {
    if (!user) return false;
    const ownerEpochAtStart = ownerEpochRef.current;
    const ownerId = user.id;
    syncEpochRef.current += 1;
    syncInFlightRef.current = false;
    const blobsCleared = await deleteOwnerOriginalBlobs(ownerId);
    if (!blobsCleared) {
      return false;
    }
    if (ownerEpochRef.current !== ownerEpochAtStart || activeOwnerIdRef.current !== ownerId) {
      return false;
    }
    ownerEpochRef.current += 1;
    clearOwnerStorage(ownerId);
    clearOwnerChatDraft(ownerId);
    entityRevisionsRef.current = {};
    setLocalUsers((prev) => prev.filter((u) => u.id !== ownerId));
    activeOwnerIdRef.current = null;
    activeUserSexRef.current = null;
    setSplashOpen(false);
    setAuthModalOpen(false);
    setUser(null);
    setNeedsModuleOnboarding(false);
    setConversations([]);
    setActiveConversationId(null);
    setDependents([]);
    setInvitations([]);
    setReports([]);
    setShareSessions([]);
    setSyncQueue([]);
    setModuleState(createEmptyModuleState({ sex: 'female', dob: '' }));
    removeStorage(GLOBAL_KEYS.user);
    hashSyncModeRef.current = 'replace';
    setRouteStack([makeRouteEntry('feed')]);
    return true;
  }, [user]);

  const clearAccountOfflineData = useCallback(async (): Promise<boolean> => {
    if (!user) return false;
    const ownerEpochAtStart = ownerEpochRef.current;
    const ownerId = user.id;
    syncEpochRef.current += 1;
    syncInFlightRef.current = false;
    const blobsCleared = await deleteOwnerOriginalBlobs(ownerId);
    if (!blobsCleared) {
      return false;
    }
    if (ownerEpochRef.current !== ownerEpochAtStart || activeOwnerIdRef.current !== ownerId) {
      return false;
    }
    ownerEpochRef.current += 1;
    clearOwnerStorage(ownerId);
    clearOwnerChatDraft(ownerId);
    entityRevisionsRef.current = {};
    const fresh = buildOwnerInitialSnapshot(user, true);
    setModuleState(fresh.moduleState);
    setDependents([]);
    setInvitations([]);
    setReports([]);
    setShareSessions([]);
    setConversations([]);
    setSyncQueue([]);
    setLastSyncedAt(fresh.lastSyncedAt);
    setActiveConversationId(null);
    return true;
  }, [user]);

  const deleteModuleHistory = useCallback(
    async (moduleId: ModuleId, personId = 'self'): Promise<boolean> => {
      if (!user || activeOwnerIdRef.current !== user.id) return false;
      const ownerEpochAtStart = ownerEpochRef.current;
      const ownerId = user.id;
      const pendingDelKey = ownerStorageKey(ownerId, 'pending_module_del');

      // Detect and recover any unfinished prior journal BEFORE allowing a new delete to overwrite it.
      const priorJournal = readStorage<PendingModuleDeleteJournal | null>(pendingDelKey, null);
      if (priorJournal && priorJournal.moduleId) {
        const recoveredPrior = await verifyAndRecoverPendingJournal(ownerId, ownerEpochAtStart);
        if (!recoveredPrior) {
          if (ownerEpochRef.current === ownerEpochAtStart && activeOwnerIdRef.current === ownerId) {
            setStorageWarning(true);
            showToast(
              language === 'bn'
                ? 'পূর্ববর্তী অসম্পূর্ণ মুছে ফেলার কাজ পুনরুদ্ধার করা যায়নি — নতুন করে মোছা স্থগিত রাখা হয়েছে।'
                : 'A previous interrupted deletion could not be recovered yet — new deletion was stopped to protect your data.',
              'error'
            );
          }
          return false;
        }
      }

      const beforeSlice = {
        moduleState,
        dependents,
        invitations,
        reports,
        shareSessions,
        syncQueue,
        entityRevisions: entityRevisionsRef.current,
      };
      const next = clearModuleHistoryInState(beforeSlice, { moduleId, personId, selfUserId: ownerId });
      const commitSnapshot = buildPendingModuleDeleteSnapshot(beforeSlice, next, {
        moduleId,
        personId,
        selfUserId: ownerId,
      });

      const hasOriginalDeletes = next.removedReportIds.length > 0;
      const keyToReportMeta = new Map<string, { id: string; personId: string }>();
      const blobKeys = next.removedReportIds.map((removed) => {
        const bk = buildBlobKey(ownerId, removed.id);
        keyToReportMeta.set(bk, removed);
        return bk;
      });
      const journalBase: PendingModuleDeleteJournal = {
        id: `pmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        phase: 'prepared',
        moduleId,
        personId,
        selfUserId: ownerId,
        reportIds: next.removedReportIds,
        blobKeys,
        deletedBlobKeys: [],
        commitSnapshot,
        createdAt: new Date().toISOString(),
      };

      // Stage an immutable prepared journal ONLY when original blobs will be deleted.
      // Prepared phase NEVER clears metadata on restart before blobs are actually committed.
      if (hasOriginalDeletes) {
        const markerSaved = writeStorage(pendingDelKey, journalBase);
        if (!markerSaved) {
          setStorageWarning(true);
          showToast(
            language === 'bn'
              ? 'ব্রাউজার স্টোরেজে জায়গা না থাকায় মোছার প্রক্রিয়া বাতিল করা হয়েছে — কোনো মূল ফাইল মোছা হয়নি।'
              : 'Storage is full or unavailable — deletion was aborted before removing any original files.',
            'error'
          );
          return false;
        }
      }

      if (hasOriginalDeletes) {
        const deleteRes = await deleteBlobsAtomicallyWithCompensation(blobKeys, {
          readBlob: readOriginalBlobStrict,
          deleteBlob: deleteOriginalBlob,
          restoreBlob: saveOriginalBlob,
          shouldAbort: () =>
            ownerEpochRef.current !== ownerEpochAtStart || activeOwnerIdRef.current !== ownerId,
          onBeforeFirstDelete: () =>
            writeStorage(pendingDelKey, {
              ...journalBase,
              phase: 'committing',
              deletedBlobKeys: [],
            }),
          onAfterBlobDeleted: (_deletedKey, allDeletedKeys) =>
            writeStorage(pendingDelKey, {
              ...journalBase,
              phase: 'committing',
              deletedBlobKeys: allDeletedKeys,
            }),
        });

        if (!deleteRes.ok) {
          if (deleteRes.readFailedKey) {
            // No destructive deletes occurred because Phase 1 could not safely snapshot all originals.
            removeStorage(pendingDelKey);
            if (ownerEpochRef.current === ownerEpochAtStart && activeOwnerIdRef.current === ownerId) {
              setStorageWarning(true);
              showToast(
                language === 'bn'
                  ? 'সংযুক্ত মূল ফাইল পড়া যায়নি — নিরাপত্তার জন্য কোনো ফাইল বা ইতিহাস মোছা হয়নি।'
                  : 'Stored original attachment could not be read — no files or saved history were deleted.',
                'error'
              );
            }
            return false;
          }

          const unrecoverableMetas = deleteRes.unrecoverableDeletedKeys
            .map((k) => keyToReportMeta.get(k))
            .filter((m): m is { id: string; personId: string } => Boolean(m));

          // If any deleted original could not be restored, remove ONLY its exact dangling
          // metadata/queue/share pointers on the originating owner's snapshot — never blanket-wipe.
          if (unrecoverableMetas.length > 0) {
            const unrecSaved = writeStorage(pendingDelKey, {
              ...journalBase,
              phase: 'committing',
              unrecoverableBlobKeys: deleteRes.unrecoverableDeletedKeys,
            });
            const originKey = ownerSnapshotKey(ownerId);
            const isSameActiveOwner =
              ownerEpochRef.current === ownerEpochAtStart && activeOwnerIdRef.current === ownerId;
            const existingSnap = readStorage<OwnerPrivateSnapshot | null>(originKey, null);
            let reconciledReports = existingSnap?.reports ?? reports;
            let reconciledQueue = existingSnap?.syncQueue ?? syncQueue;
            let reconciledShares = existingSnap?.shareSessions ?? shareSessions;
            for (const meta of unrecoverableMetas) {
              const rec = reconcileDeletedReportInSnapshot(
                {
                  reports: reconciledReports,
                  syncQueue: reconciledQueue,
                  shareSessions: reconciledShares,
                },
                meta.id,
                meta.personId
              );
              reconciledReports = rec.reports;
              reconciledQueue = rec.syncQueue;
              reconciledShares = rec.shareSessions;
            }
            if (existingSnap) {
              const recSaved = saveOwnerSnapshot(ownerId, {
                ...existingSnap,
                reports: reconciledReports,
                syncQueue: reconciledQueue,
                shareSessions: reconciledShares,
              });
              if (recSaved) {
                removeStorage(pendingDelKey);
              }
            } else if (!unrecSaved) {
              removeStorage(pendingDelKey);
            }
            if (isSameActiveOwner) {
              setReports(reconciledReports);
              setSyncQueue(reconciledQueue);
              setShareSessions(reconciledShares);
              setStorageWarning(true);
              showToast(
                language === 'bn'
                  ? 'সব মূল ফাইল মোছা যায়নি; যেসব ফাইল পুনরুদ্ধার হয়নি সেগুলোর রেফারেন্স নিরাপদে সরানো হয়েছে।'
                  : 'Not all original files could be deleted; unrecoverable file references were safely cleaned up.',
                'error'
              );
            }
            return false;
          }

          // All deleted originals were safely restored (or none were deleted yet)
          removeStorage(pendingDelKey);
          if (
            ownerEpochRef.current === ownerEpochAtStart &&
            activeOwnerIdRef.current === ownerId &&
            !deleteRes.aborted
          ) {
            setStorageWarning(true);
            showToast(
              deleteRes.progressWriteFailedKey
                ? language === 'bn'
                  ? 'স্টোরেজ জার্নাল হালনাগাদ না হওয়ায় মোছার কাজ বাতিল করে মূল ফাইল পুনরুদ্ধার করা হয়েছে।'
                  : 'Deletion journal could not be updated — deletion was aborted and original files were restored.'
                : language === 'bn'
                ? 'সংযুক্ত মূল ফাইল মুছতে সমস্যা হয়েছে — কোনো তথ্য আংশিকভাবে মুছে ফেলা হয়নি, মূল ফাইলগুলো সংরক্ষিত আছে।'
                : 'Could not delete stored original attachment — original files were preserved and saved history was not removed.',
              'error'
            );
          }
          return false;
        }

        // All target original blobs are now deleted — mark journal committed BEFORE metadata write.
        const committedMarkerOk = writeStorage(pendingDelKey, {
          ...journalBase,
          phase: 'committed',
          deletedBlobKeys: blobKeys,
        });
        if (!committedMarkerOk && ownerEpochRef.current === ownerEpochAtStart && activeOwnerIdRef.current === ownerId) {
          setStorageWarning(true);
        }
      }

      if (ownerEpochRef.current !== ownerEpochAtStart || activeOwnerIdRef.current !== ownerId) {
        // Owner switched after blobs were deleted; committed journal stays scoped to ownerId.
        return false;
      }

      const savedOk = saveOwnerSnapshot(ownerId, {
        moduleState: next.moduleState,
        dependents: next.dependents,
        invitations: next.invitations,
        reports: next.reports,
        shareSessions: next.shareSessions,
        conversations,
        syncQueue: next.syncQueue,
        lastSyncedAt,
        needsModuleOnboarding,
        entityRevisions: next.entityRevisions,
      });

      if (!savedOk) {
        setStorageWarning(true);
        if (hasOriginalDeletes) {
          // Blobs were already deleted and journal is retained for next reload recovery.
          entityRevisionsRef.current = next.entityRevisions;
          setModuleState(next.moduleState);
          setDependents(next.dependents);
          setInvitations(next.invitations);
          setReports(next.reports);
          setShareSessions(next.shareSessions);
          setSyncQueue(next.syncQueue);
          showToast(
            language === 'bn'
              ? 'ইতিহাস মুছে ফেলা হয়েছে, তবে ব্রাউজার স্টোরেজে সংরক্ষণ করতে সমস্যা হয়েছে — পুনরুদ্ধার জার্নাল সংরক্ষিত আছে।'
              : 'History was cleared in memory, but saving to browser storage failed — recovery journal retained for next reload.',
            'error'
          );
        } else {
          // Zero originals were deleted and no recovery marker exists — keep state truthful and intact.
          showToast(
            language === 'bn'
              ? 'ব্রাউজার স্টোরেজে সংরক্ষণ করা যায়নি — সংরক্ষিত ইতিহাস অপরিবর্তিত আছে।'
              : 'Could not save deletion to browser storage — saved history remains unchanged.',
            'error'
          );
        }
        return false;
      }

      if (hasOriginalDeletes) {
        removeStorage(pendingDelKey);
      }

      entityRevisionsRef.current = next.entityRevisions;
      setModuleState(next.moduleState);
      setDependents(next.dependents);
      setInvitations(next.invitations);
      setReports(next.reports);
      setShareSessions(next.shareSessions);
      setSyncQueue(next.syncQueue);

      if (
        activeCaregiverTarget &&
        ((activeCaregiverTarget.moduleId === moduleId && activeCaregiverTarget.personId === personId) ||
          (moduleId === 'MOD-07' &&
            (personId === 'self' || activeCaregiverTarget.personId === personId)))
      ) {
        setActiveCaregiverTarget(null);
      }

      showToast(
        language === 'bn'
          ? 'সংরক্ষিত মডিউল ইতিহাস ও সংশ্লিষ্ট রেকর্ড মুছে ফেলা হয়েছে।'
          : 'Saved module history and linked records have been permanently deleted.',
        'success'
      );
      return true;
    },
    [
      activeCaregiverTarget,
      conversations,
      dependents,
      invitations,
      language,
      lastSyncedAt,
      moduleState,
      needsModuleOnboarding,
      reports,
      shareSessions,
      showToast,
      syncQueue,
      user,
    ]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      language,
      setLanguage,
      toggleLanguage,
      textScale,
      setTextScale,
      route,
      navDirection,
      activeTab,
      activeModuleId,
      activeCaregiverTarget,
      setActiveCaregiverTarget,
      selectModulePerson,
      activeDoctorSessionId,
      navigateTab,
      navigateTo,
      goBack,
      openModule,
      deleteModuleHistory,
      openSearchWith,
      openDoctorView,
      authModalOpen,
      authModalMode,
      openAuthModal,
      closeAuthModal,
      onboardingComplete,
      splashOpen,
      openSplash,
      closeSplash,
      completeOnboarding,
      callModalOpen,
      openCallModal,
      closeCallModal,
      browserOnline,
      offlineSimulated,
      isOffline,
      setOfflineSimulated,
      lastSyncedAt,
      syncQueue,
      queueSyncChange,
      removeSyncItemsByEntity,
      removeSyncItemsForPerson,
      reconcileDeletedReportForOwner,
      runSyncNow,
      resolveConflict,
      simulateConflictDemo,
      location,
      setLocation,
      locationOriginMode,
      setLocationOriginMode,
      searchState,
      setSearchState,
      addRecentSearch,
      user,
      localUsers,
      loginUser,
      updateUserProfile,
      logoutUser,
      changeUserMobile,
      deleteCurrentAccount,
      clearAccountOfflineData,
      getOwnerEpoch,
      storageWarning,
      needsModuleOnboarding,
      setNeedsModuleOnboarding,
      moduleState,
      setModuleState,
      dependents,
      setDependents,
      invitations,
      setInvitations,
      reports,
      setReports,
      shareSessions,
      setShareSessions,
      conversations,
      setConversations,
      activeConversationId,
      setActiveConversationId,
      feedCachedAt,
      toasts,
      showToast,
      dismissToast,
      feedItems: INITIAL_FEED_ITEMS,
    }),
    [
      activeCaregiverTarget,
      activeConversationId,
      activeDoctorSessionId,
      activeModuleId,
      activeTab,
      addRecentSearch,
      authModalMode,
      authModalOpen,
      browserOnline,
      callModalOpen,
      changeUserMobile,
      clearAccountOfflineData,
      closeAuthModal,
      closeCallModal,
      closeSplash,
      completeOnboarding,
      conversations,
      deleteCurrentAccount,
      deleteModuleHistory,
      dependents,
      dismissToast,
      feedCachedAt,
      getOwnerEpoch,
      goBack,
      invitations,
      isOffline,
      language,
      lastSyncedAt,
      localUsers,
      location,
      locationOriginMode,
      loginUser,
      logoutUser,
      moduleState,
      navigateTab,
      navigateTo,
      navDirection,
      needsModuleOnboarding,
      offlineSimulated,
      onboardingComplete,
      openAuthModal,
      openCallModal,
      openDoctorView,
      openModule,
      openSearchWith,
      openSplash,
      queueSyncChange,
      removeSyncItemsByEntity,
      removeSyncItemsForPerson,
      reconcileDeletedReportForOwner,
      reports,
      resolveConflict,
      route,
      runSyncNow,
      searchState,
      selectModulePerson,
      setLanguage,
      setLocation,
      setLocationOriginMode,
      setOfflineSimulated,
      setTextScale,
      shareSessions,
      showToast,
      simulateConflictDemo,
      splashOpen,
      storageWarning,
      syncQueue,
      textScale,
      toasts,
      toggleLanguage,
      updateUserProfile,
      user,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
