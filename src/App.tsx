/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, Suspense, lazy, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { AppShell } from './components/layout/AppShell';
import { LoadingState } from './components/ui/Primitives';
import { AppProvider, useApp } from './context/AppContext';
import { AuthModal } from './features/auth/AuthModal';
import { OnboardingSplash } from './features/auth/OnboardingSplash';
import { HealthFeedPage } from './features/feed/HealthFeedPage';
import { t } from './lib/i18n';

const loadDashboardPage = () =>
  import('./features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }));
const loadFamilyModuleView = () =>
  import('./features/family/FamilyModuleView').then((m) => ({ default: m.FamilyModuleView }));
const loadJiggashaPage = () =>
  import('./features/jiggasha/JiggashaPage').then((m) => ({ default: m.JiggashaPage }));
const loadModuleDetailView = () =>
  import('./features/modules/ModuleDetailView').then((m) => ({ default: m.ModuleDetailView }));
const loadProfilePage = () =>
  import('./features/profile/ProfilePage');
const loadSearchPage = () =>
  import('./features/search/SearchPage').then((m) => ({ default: m.SearchPage }));
const loadDoctorViewerPage = () =>
  import('./features/sharing/QRShareSection').then((m) => ({ default: m.DoctorViewerPage }));

const DashboardPage = lazy(loadDashboardPage);
const FamilyModuleView = lazy(loadFamilyModuleView);
const JiggashaPage = lazy(loadJiggashaPage);
const ModuleDetailView = lazy(loadModuleDetailView);
const ProfilePage = lazy(() => loadProfilePage().then((m) => ({ default: m.ProfilePage })));
const ProfileInfoPage = lazy(() => loadProfilePage().then((m) => ({ default: m.ProfileInfoPage })));
const ProfileReportsPage = lazy(() => loadProfilePage().then((m) => ({ default: m.ProfileReportsPage })));
const ProfileSharePage = lazy(() => loadProfilePage().then((m) => ({ default: m.ProfileSharePage })));
const ProfileSyncPage = lazy(() => loadProfilePage().then((m) => ({ default: m.ProfileSyncPage })));
const ProfilePrivacyPage = lazy(() => loadProfilePage().then((m) => ({ default: m.ProfilePrivacyPage })));
const ProfileHelplinePage = lazy(() => loadProfilePage().then((m) => ({ default: m.ProfileHelplinePage })));
const SearchPage = lazy(loadSearchPage);
const DoctorViewerPage = lazy(loadDoctorViewerPage);

interface BoundaryProps {
  routeKey: string;
  language: 'bn' | 'en';
  onGoBack: () => void;
  children: ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

class RouteErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_err: unknown, _info: ErrorInfo) {
    // Error handled gracefully by bilingual recovery UI
  }

  componentDidUpdate(prevProps: BoundaryProps) {
    if (this.state.hasError && prevProps.routeKey !== this.props.routeKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      const bn = this.props.language === 'bn';
      return (
        <div className="mx-auto my-8 max-w-md rounded-2xl border border-[#E5D2AE] bg-[#F6EBD4] p-6 text-center space-y-4">
          <h2 className="text-lg font-bold text-[#5E4111]">
            {bn ? 'পৃষ্ঠাটি এখন লোড করা যায়নি' : 'Could not load this screen'}
          </h2>
          <p className="text-sm text-[#52555A]">
            {bn
              ? 'অফলাইন বা দুর্বল সংযোগের কারণে অংশটি খোলা যায়নি। সংযোগ ঠিক করে আবার চেষ্টা করুন অথবা ফিরে যান।'
              : 'This screen is not cached yet while offline or on a weak connection. Reconnect to retry or go back.'}
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="min-h-[44px] rounded-full bg-[#064E7B] px-5 text-sm font-bold text-white hover:bg-[#043B5E] cursor-pointer"
            >
              {bn ? 'আবার চেষ্টা করুন' : 'Retry'}
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onGoBack();
              }}
              className="min-h-[44px] rounded-full border border-[#D8D4DC] bg-white px-5 text-sm font-bold text-[#1F1F1F] hover:bg-[#F5F7FB] cursor-pointer"
            >
              {bn ? 'ফিরে যান' : 'Go back'}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppRoutes() {
  const {
    route,
    navDirection,
    activeModuleId,
    user,
    language,
    onboardingComplete,
    splashOpen,
    authModalOpen,
    browserOnline,
    navigateTab,
  } = useApp();

  const [langPulse, setLangPulse] = useState(false);
  const prevLangRef = useRef(language);

  useEffect(() => {
    if (prevLangRef.current === language) return;
    prevLangRef.current = language;
    setLangPulse(false);
    const raf = window.requestAnimationFrame(() => setLangPulse(true));
    const timer = window.setTimeout(() => setLangPulse(false), 300);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [language]);

  useEffect(() => {
    if (!browserOnline) return;
    const timer = window.setTimeout(() => {
      void Promise.allSettled([
        loadSearchPage(),
        loadJiggashaPage(),
        loadDashboardPage(),
        loadModuleDetailView(),
        loadFamilyModuleView(),
        loadProfilePage(),
        loadDoctorViewerPage(),
      ]);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [browserOnline]);

  // First-launch splash or explicit top-nav logo return to splash screen
  if ((!onboardingComplete && !user && !authModalOpen) || (splashOpen && !authModalOpen)) {
    return (
      <>
        <OnboardingSplash />
        <AuthModal />
      </>
    );
  }

  const renderScreen = () => {
    switch (route) {
      case 'dashboard':
        return user ? <DashboardPage /> : <HealthFeedPage />;
      case 'feed':
        return <HealthFeedPage />;
      case 'search':
        return <SearchPage />;
      case 'jiggasha':
        return <JiggashaPage />;
      case 'profile':
        return user ? <ProfilePage /> : <HealthFeedPage />;
      case 'profile_info':
        return user ? <ProfileInfoPage /> : <HealthFeedPage />;
      case 'profile_reports':
        return user ? <ProfileReportsPage /> : <HealthFeedPage />;
      case 'profile_share':
        return user ? <ProfileSharePage /> : <HealthFeedPage />;
      case 'profile_sync':
        return user ? <ProfileSyncPage /> : <HealthFeedPage />;
      case 'profile_privacy':
        return user ? <ProfilePrivacyPage /> : <HealthFeedPage />;
      case 'profile_helpline':
        return user ? <ProfileHelplinePage /> : <HealthFeedPage />;
      case 'module_detail':
        return user ? <ModuleDetailView /> : <HealthFeedPage />;
      case 'family':
        return user ? <FamilyModuleView /> : <HealthFeedPage />;
      case 'doctor_view':
        return <DoctorViewerPage />;
      default:
        return user ? <DashboardPage /> : <HealthFeedPage />;
    }
  };

  return (
    <AppShell>
      <div className={langPulse ? 'animate-lang-page-fade' : ''}>
        <RouteErrorBoundary
          routeKey={route}
          language={language}
          onGoBack={() => navigateTab(user ? 'dashboard' : 'feed')}
        >
          <Suspense fallback={<LoadingState label={t('loading', language)} />}>
            <div
              key={`${route}-${activeModuleId ?? ''}`}
              className={
                navDirection === 'back'
                  ? 'animate-page-back'
                  : navDirection === 'forward'
                  ? 'animate-page-forward'
                  : 'animate-page-tab'
              }
            >
              {renderScreen()}
            </div>
          </Suspense>
        </RouteErrorBoundary>
      </div>
      <AuthModal />
    </AppShell>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppRoutes />
    </AppProvider>
  );
}
