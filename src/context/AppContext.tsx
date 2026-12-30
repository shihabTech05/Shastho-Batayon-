import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_CHAT_HISTORY,
  INITIAL_FAMILY_DEPENDENTS,
  INITIAL_FAMILY_INVITATIONS,
  INITIAL_FEED_ITEMS,
  INITIAL_REPORTS,
  createInitialModuleState,
} from '../data/fixtures';
import { enqueueDeduplicatedSync } from '../lib/domainLogic';
import { clearAllOriginalBlobs, readStorage, removeStorage, writeStorage } from '../lib/storage';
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

interface AppContextValue {
  // Localization & Accessibility
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  textScale: 'normal' | 'large';
  setTextScale: (scale: 'normal' | 'large') => void;

  // Navigation
  route: AppRoute;
  activeTab: MainTab;
  activeModuleId: ModuleId | null;
  activeDoctorSessionId: string | null;
  navigateTab: (tab: MainTab) => void;
  navigateTo: (route: AppRoute) => void;
  goBack: () => void;
  openModule: (id: ModuleId) => void;
  openSearchWith: (category: SearchCategory | 'all', query?: string) => void;
  openDoctorView: (sessionId: string) => void;

  // Modals
  authModalOpen: boolean;
  authModalMode: 'login' | 'register';
  openAuthModal: (mode?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  callModalOpen: boolean;
  openCallModal: () => void;
  closeCallModal: () => void;

  // Connectivity & Offline Sync
  browserOnline: boolean;
  offlineSimulated: boolean;
  isOffline: boolean;
  setOfflineSimulated: (sim: boolean) => void;
  lastSyncedAt: string;
  syncQueue: SyncQueueItem[];
  queueSyncChange: (item: Omit<SyncQueueItem, 'id' | 'createdAt' | 'status' | 'retryCount'>) => void;
  runSyncNow: () => void;
  resolveConflict: (id: string, resolution: 'keep_local' | 'accept_remote') => void;
  simulateConflictDemo: () => void;

  // Location (shared optional personalization)
  location: LocationSelection;
  setLocation: (loc: LocationSelection) => void;
  usingCurrentLocation: boolean;
  setUsingCurrentLocation: (v: boolean) => void;

  // Search continuity
  searchState: SearchPersistedState;
  setSearchState: React.Dispatch<React.SetStateAction<SearchPersistedState>>;
  addRecentSearch: (q: string) => void;

  // Auth & User
  user: UserProfile | null;
  localUsers: UserProfile[];
  loginUser: (profile: UserProfile, isNewRegistration?: boolean) => void;
  updateUserProfile: (patch: Partial<UserProfile>) => void;
  logoutUser: () => void;
  needsModuleOnboarding: boolean;
  setNeedsModuleOnboarding: (v: boolean) => void;

  // Dashboard Modules
  moduleState: ModuleState;
  setModuleState: React.Dispatch<React.SetStateAction<ModuleState>>;

  // Family
  dependents: FamilyDependent[];
  setDependents: React.Dispatch<React.SetStateAction<FamilyDependent[]>>;
  invitations: FamilyInvitation[];
  setInvitations: React.Dispatch<React.SetStateAction<FamilyInvitation[]>>;

  // Medical Reports
  reports: MedicalReport[];
  setReports: React.Dispatch<React.SetStateAction<MedicalReport[]>>;

  // QR Sharing
  shareSessions: ShareSession[];
  setShareSessions: React.Dispatch<React.SetStateAction<ShareSession[]>>;

  // Jiggasha Chat
  conversations: ChatConversation[];
  setConversations: React.Dispatch<React.SetStateAction<ChatConversation[]>>;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;

  // Cached public feed timestamp
  feedCachedAt: string;

  // Toasts
  toasts: ToastMessage[];
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  // Reset helper for public cache info
  feedItems: typeof INITIAL_FEED_ITEMS;
}

const AppContext = createContext<AppContextValue | null>(null);

const KEYS = {
  lang: 'sb_lang_v1',
  textScale: 'sb_text_scale_v1',
  user: 'sb_user_v1',
  localUsers: 'sb_local_users_v1',
  location: 'sb_location_v1',
  search: 'sb_search_v1',
  modules: 'sb_modules_v1',
  dependents: 'sb_dependents_v1',
  invitations: 'sb_invitations_v1',
  reports: 'sb_reports_v1',
  shares: 'sb_shares_v1',
  chats: 'sb_chats_v1',
  syncQueue: 'sb_sync_queue_v1',
  lastSync: 'sb_last_sync_v1',
  offlineSim: 'sb_offline_sim_v1',
  feedCache: 'sb_feed_cache_v1',
};

const DEFAULT_LOCATION: LocationSelection = { divisionId: '', districtId: '', upazilaId: '' };
const DEFAULT_SEARCH: SearchPersistedState = {
  category: 'all',
  query: '',
  viewMode: 'list',
  selectedId: null,
  sortNearest: false,
  recentSearches: ['জ্বর', 'সারা দেশে টিকা', 'free medicine'],
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() =>
    readStorage<Language>(KEYS.lang, 'bn')
  );
  const [textScale, setTextScaleState] = useState<'normal' | 'large'>(() =>
    readStorage<'normal' | 'large'>(KEYS.textScale, 'normal')
  );

  const [user, setUser] = useState<UserProfile | null>(() =>
    readStorage<UserProfile | null>(KEYS.user, null)
  );
  const [localUsers, setLocalUsers] = useState<UserProfile[]>(() =>
    readStorage<UserProfile[]>(KEYS.localUsers, [])
  );
  const [needsModuleOnboarding, setNeedsModuleOnboarding] = useState(false);

  // Navigation history stack (handles in-app Back & browser hash cleanly)
  const [routeStack, setRouteStack] = useState<AppRoute[]>(() => {
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    if (hash.startsWith('#/doctor/')) return ['feed', 'doctor_view'];
    return [user ? 'dashboard' : 'feed'];
  });
  const [activeModuleId, setActiveModuleId] = useState<ModuleId | null>(null);
  const [activeDoctorSessionId, setActiveDoctorSessionId] = useState<string | null>(() => {
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    return hash.startsWith('#/doctor/') ? hash.replace('#/doctor/', '').trim() : null;
  });

  const route = routeStack[routeStack.length - 1] || (user ? 'dashboard' : 'feed');
  const activeTab: MainTab =
    route === 'dashboard' || route === 'feed' || route === 'search' || route === 'jiggasha'
      ? route
      : user
      ? 'dashboard'
      : 'feed';

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [callModalOpen, setCallModalOpen] = useState(false);

  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineSimulated, setOfflineSimulatedState] = useState<boolean>(() =>
    readStorage<boolean>(KEYS.offlineSim, false)
  );
  const isOffline = !browserOnline || offlineSimulated;

  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>(() =>
    readStorage<SyncQueueItem[]>(KEYS.syncQueue, [])
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(() =>
    readStorage<string>(KEYS.lastSync, new Date().toISOString())
  );

  const [location, setLocationState] = useState<LocationSelection>(() =>
    readStorage<LocationSelection>(KEYS.location, DEFAULT_LOCATION)
  );
  const [usingCurrentLocation, setUsingCurrentLocation] = useState(false);

  const [searchState, setSearchState] = useState<SearchPersistedState>(() =>
    readStorage<SearchPersistedState>(KEYS.search, DEFAULT_SEARCH)
  );

  const [moduleState, setModuleState] = useState<ModuleState>(() => {
    const saved = readStorage<ModuleState | null>(KEYS.modules, null);
    if (saved) return saved;
    return createInitialModuleState(user?.sex || 'female');
  });

  const [dependents, setDependents] = useState<FamilyDependent[]>(() =>
    readStorage<FamilyDependent[]>(KEYS.dependents, INITIAL_FAMILY_DEPENDENTS)
  );
  const [invitations, setInvitations] = useState<FamilyInvitation[]>(() =>
    readStorage<FamilyInvitation[]>(KEYS.invitations, INITIAL_FAMILY_INVITATIONS)
  );
  const [reports, setReports] = useState<MedicalReport[]>(() =>
    readStorage<MedicalReport[]>(KEYS.reports, INITIAL_REPORTS)
  );
  const [shareSessions, setShareSessions] = useState<ShareSession[]>(() =>
    readStorage<ShareSession[]>(KEYS.shares, [])
  );
  const [conversations, setConversations] = useState<ChatConversation[]>(() =>
    readStorage<ChatConversation[]>(KEYS.chats, user ? INITIAL_CHAT_HISTORY : [])
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [feedCachedAt] = useState<string>(() => {
    const existing = readStorage<string | null>(KEYS.feedCache, null);
    if (existing) return existing;
    const now = new Date().toISOString();
    writeStorage(KEYS.feedCache, now);
    return now;
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Persist changes
  useEffect(() => {
    writeStorage(KEYS.lang, language);
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    writeStorage(KEYS.textScale, textScale);
    document.documentElement.dataset.textScale = textScale;
  }, [textScale]);

  useEffect(() => {
    if (user) writeStorage(KEYS.user, user);
    else removeStorage(KEYS.user);
  }, [user]);

  useEffect(() => {
    writeStorage(KEYS.localUsers, localUsers);
  }, [localUsers]);

  useEffect(() => {
    writeStorage(KEYS.location, location);
  }, [location]);

  useEffect(() => {
    writeStorage(KEYS.search, searchState);
  }, [searchState]);

  useEffect(() => {
    writeStorage(KEYS.modules, moduleState);
  }, [moduleState]);

  useEffect(() => {
    writeStorage(KEYS.dependents, dependents);
  }, [dependents]);

  useEffect(() => {
    writeStorage(KEYS.invitations, invitations);
  }, [invitations]);

  useEffect(() => {
    writeStorage(KEYS.reports, reports);
  }, [reports]);

  useEffect(() => {
    writeStorage(KEYS.shares, shareSessions);
  }, [shareSessions]);

  useEffect(() => {
    if (user) {
      writeStorage(KEYS.chats, conversations);
    }
  }, [conversations, user]);

  useEffect(() => {
    writeStorage(KEYS.syncQueue, syncQueue);
  }, [syncQueue]);

  useEffect(() => {
    writeStorage(KEYS.lastSync, lastSyncedAt);
  }, [lastSyncedAt]);

  useEffect(() => {
    writeStorage(KEYS.offlineSim, offlineSimulated);
  }, [offlineSimulated]);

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
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  const setLanguage = useCallback((lang: Language) => setLanguageState(lang), []);
  const toggleLanguage = useCallback(
    () => setLanguageState((prev) => (prev === 'bn' ? 'en' : 'bn')),
    []
  );
  const setTextScale = useCallback((scale: 'normal' | 'large') => setTextScaleState(scale), []);
  const setLocation = useCallback((loc: LocationSelection) => {
    setLocationState(loc);
    setUsingCurrentLocation(false);
  }, []);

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

  const navigateTab = useCallback((tab: MainTab) => {
    if (window.location.hash.startsWith('#/doctor/')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    setActiveModuleId(null);
    setRouteStack([tab]);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const navigateTo = useCallback((next: AppRoute) => {
    setRouteStack((prev) => (prev[prev.length - 1] === next ? prev : [...prev, next]));
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const goBack = useCallback(() => {
    setRouteStack((prev) => {
      if (prev.length <= 1) return [user ? 'dashboard' : 'feed'];
      const next = prev.slice(0, -1);
      if (next[next.length - 1] !== 'module_detail') {
        setActiveModuleId(null);
      }
      return next;
    });
  }, [user]);

  const openModule = useCallback(
    (id: ModuleId) => {
      setActiveModuleId(id);
      if (id === 'MOD-07') {
        navigateTo('family');
      } else {
        navigateTo('module_detail');
      }
    },
    [navigateTo]
  );

  const openSearchWith = useCallback((category: SearchCategory | 'all', query = '') => {
    setSearchState((prev) => ({
      ...prev,
      category,
      query,
      selectedId: null,
    }));
    setRouteStack(['search']);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openDoctorView = useCallback(
    (sessionId: string) => {
      setActiveDoctorSessionId(sessionId);
      window.history.replaceState(null, '', `#/doctor/${sessionId}`);
      navigateTo('doctor_view');
    },
    [navigateTo]
  );

  const openAuthModal = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);
  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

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
    (item: Omit<SyncQueueItem, 'id' | 'createdAt' | 'status' | 'retryCount'>) => {
      const next: SyncQueueItem = {
        ...item,
        id: `sq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        createdAt: new Date().toISOString(),
        status: 'pending',
        retryCount: 0,
      };
      setSyncQueue((prev) => enqueueDeduplicatedSync(prev, next));
    },
    []
  );

  const runSyncNow = useCallback(() => {
    if (isOffline) {
      showToast(
        language === 'bn' ? 'ইন্টারনেট নেই — সিঙ্ক স্থগিত আছে' : 'Offline — sync paused',
        'warning'
      );
      return;
    }
    const pendingCount = syncQueue.filter((q) => q.status === 'pending' || q.status === 'failed').length;
    if (pendingCount === 0) {
      setLastSyncedAt(new Date().toISOString());
      showToast(
        language === 'bn' ? 'সব তথ্য ইতিমধ্যেই হালনাগাদ আছে' : 'All changes are up to date',
        'success'
      );
      return;
    }
    setSyncQueue((prev) =>
      prev.map((q) =>
        q.status === 'pending' || q.status === 'failed' ? { ...q, status: 'syncing' } : q
      )
    );
    window.setTimeout(() => {
      const now = new Date().toISOString();
      setLastSyncedAt(now);
      setSyncQueue((prev) => prev.filter((q) => q.status === 'conflict'));
      setReports((prev) => prev.map((r) => (r.offlinePending ? { ...r, offlinePending: false } : r)));
      showToast(
        language === 'bn'
          ? `${pendingCount}টি অপেক্ষমাণ পরিবর্তন সিঙ্ক সম্পন্ন হয়েছে (নমুনা)`
          : `Synced ${pendingCount} pending change(s) (simulated)`,
        'success'
      );
    }, 550);
  }, [isOffline, language, showToast, syncQueue]);

  const resolveConflict = useCallback(
    (id: string, resolution: 'keep_local' | 'accept_remote') => {
      setSyncQueue((prev) => prev.filter((q) => q.id !== id));
      setLastSyncedAt(new Date().toISOString());
      showToast(
        resolution === 'keep_local'
          ? language === 'bn'
            ? 'স্থানীয় পরিবর্তন রাখা হয়েছে'
            : 'Local version kept'
          : language === 'bn'
          ? 'সার্ভারের তথ্য গ্রহণ করা হয়েছে'
          : 'Remote version accepted',
        'success'
      );
    },
    [language, showToast]
  );

  const simulateConflictDemo = useCallback(() => {
    setSyncQueue((prev) => [
      {
        id: `conflict-${Date.now()}`,
        entityType: 'profile',
        entityId: user?.id || 'demo',
        summary: {
          bn: 'ঠিকানা পরিবর্তনে দ্বন্দ্ব শনাক্ত হয়েছে',
          en: 'Conflict detected in saved address',
        },
        createdAt: new Date().toISOString(),
        status: 'conflict',
        retryCount: 1,
        localValue: 'ব্যাংক টাউন, সাভার (স্থানীয়)',
        remoteValue: 'থানা স্ট্যান্ড, সাভার (পূর্ববর্তী সার্ভার)',
      },
      ...prev,
    ]);
    showToast(
      language === 'bn' ? 'একটি নমুনা সিঙ্ক দ্বন্দ্ব তৈরি হয়েছে' : 'Sample sync conflict added',
      'warning'
    );
  }, [language, showToast, user?.id]);

  const loginUser = useCallback(
    (profile: UserProfile, isNewRegistration = false) => {
      setUser(profile);
      setLocalUsers((prev) => [profile, ...prev.filter((u) => u.mobile !== profile.mobile)]);
      setLocationState({
        divisionId: profile.divisionId,
        districtId: profile.districtId,
        upazilaId: profile.upazilaId,
      });
      // Re-scope module state cleanly for male/female applicability (DASH-04)
      setModuleState(() => {
        const fresh = createInitialModuleState(profile.sex);
        if (isNewRegistration) {
          fresh.enabledModules = [];
        }
        return fresh;
      });
      setNeedsModuleOnboarding(isNewRegistration);
      // Seed demo history for registered user
      setConversations((prev) => (prev.length > 0 ? prev : INITIAL_CHAT_HISTORY));
      setAuthModalOpen(false);
      setRouteStack(['dashboard']);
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
        setLocalUsers((users) => [next, ...users.filter((u) => u.id !== next.id)]);
        // Enforce DASH-04 if sex changes to male
        if (patch.sex === 'male') {
          setModuleState((ms) => ({
            ...ms,
            enabledModules: ms.enabledModules.filter((id) => id !== 'MOD-02'),
            moduleOrder: ms.moduleOrder.filter((id) => id !== 'MOD-02'),
          }));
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
        queueSyncChange({
          entityType: 'profile',
          entityId: user?.id || 'self',
          summary: { bn: 'প্রোফাইল তথ্য হালনাগাদ', en: 'Profile details updated' },
        });
      }
    },
    [isOffline, queueSyncChange, user?.id]
  );

  const logoutUser = useCallback(() => {
    setUser(null);
    setNeedsModuleOnboarding(false);
    setActiveModuleId(null);
    setConversations([]);
    setActiveConversationId(null);
    // Clear private session caches on logout while keeping public feed/location cache (OFF-04)
    removeStorage(KEYS.user);
    removeStorage(KEYS.chats);
    clearAllOriginalBlobs().catch(() => {});
    setRouteStack(['feed']);
    showToast(
      language === 'bn' ? 'সফলভাবে লগআউট হয়েছে' : 'Signed out successfully',
      'info'
    );
  }, [language, showToast]);

  const value = useMemo<AppContextValue>(
    () => ({
      language,
      setLanguage,
      toggleLanguage,
      textScale,
      setTextScale,
      route,
      activeTab,
      activeModuleId,
      activeDoctorSessionId,
      navigateTab,
      navigateTo,
      goBack,
      openModule,
      openSearchWith,
      openDoctorView,
      authModalOpen,
      authModalMode,
      openAuthModal,
      closeAuthModal,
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
      runSyncNow,
      resolveConflict,
      simulateConflictDemo,
      location,
      setLocation,
      usingCurrentLocation,
      setUsingCurrentLocation,
      searchState,
      setSearchState,
      addRecentSearch,
      user,
      localUsers,
      loginUser,
      updateUserProfile,
      logoutUser,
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
      activeConversationId,
      activeDoctorSessionId,
      activeModuleId,
      activeTab,
      addRecentSearch,
      authModalMode,
      authModalOpen,
      browserOnline,
      callModalOpen,
      closeAuthModal,
      closeCallModal,
      conversations,
      dependents,
      dismissToast,
      feedCachedAt,
      goBack,
      invitations,
      isOffline,
      language,
      lastSyncedAt,
      localUsers,
      location,
      loginUser,
      logoutUser,
      moduleState,
      navigateTab,
      navigateTo,
      needsModuleOnboarding,
      offlineSimulated,
      openAuthModal,
      openCallModal,
      openDoctorView,
      openModule,
      openSearchWith,
      queueSyncChange,
      reports,
      resolveConflict,
      route,
      runSyncNow,
      searchState,
      setLanguage,
      setLocation,
      setOfflineSimulated,
      setTextScale,
      shareSessions,
      showToast,
      simulateConflictDemo,
      syncQueue,
      textScale,
      toasts,
      toggleLanguage,
      updateUserProfile,
      user,
      usingCurrentLocation,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
