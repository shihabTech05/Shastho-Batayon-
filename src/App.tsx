/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy } from 'react';
import { AppShell } from './components/layout/AppShell';
import { LoadingState } from './components/ui/Primitives';
import { AppProvider, useApp } from './context/AppContext';
import { AuthModal } from './features/auth/AuthModal';
import { OnboardingSplash } from './features/auth/OnboardingSplash';
import { HealthFeedPage } from './features/feed/HealthFeedPage';
import { t } from './lib/i18n';

const DashboardPage = lazy(() =>
  import('./features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const FamilyModuleView = lazy(() =>
  import('./features/family/FamilyModuleView').then((m) => ({ default: m.FamilyModuleView }))
);
const JiggashaPage = lazy(() =>
  import('./features/jiggasha/JiggashaPage').then((m) => ({ default: m.JiggashaPage }))
);
const ModuleDetailView = lazy(() =>
  import('./features/modules/ModuleDetailView').then((m) => ({ default: m.ModuleDetailView }))
);
const ProfilePage = lazy(() =>
  import('./features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const ProfileInfoPage = lazy(() =>
  import('./features/profile/ProfilePage').then((m) => ({ default: m.ProfileInfoPage }))
);
const ProfileReportsPage = lazy(() =>
  import('./features/profile/ProfilePage').then((m) => ({ default: m.ProfileReportsPage }))
);
const ProfileSharePage = lazy(() =>
  import('./features/profile/ProfilePage').then((m) => ({ default: m.ProfileSharePage }))
);
const ProfileSyncPage = lazy(() =>
  import('./features/profile/ProfilePage').then((m) => ({ default: m.ProfileSyncPage }))
);
const ProfilePrivacyPage = lazy(() =>
  import('./features/profile/ProfilePage').then((m) => ({ default: m.ProfilePrivacyPage }))
);
const ProfileHelplinePage = lazy(() =>
  import('./features/profile/ProfilePage').then((m) => ({ default: m.ProfileHelplinePage }))
);
const SearchPage = lazy(() =>
  import('./features/search/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const DoctorViewerPage = lazy(() =>
  import('./features/sharing/QRShareSection').then((m) => ({ default: m.DoctorViewerPage }))
);

function AppRoutes() {
  const { route, user, language, onboardingComplete, splashOpen, authModalOpen } = useApp();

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
      <Suspense fallback={<LoadingState label={t('loading', language)} />}>
        {renderScreen()}
      </Suspense>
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
