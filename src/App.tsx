/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy } from 'react';
import { AppShell } from './components/layout/AppShell';
import { LoadingState } from './components/ui/Primitives';
import { AppProvider, useApp } from './context/AppContext';
import { AuthModal } from './features/auth/AuthModal';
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
const SearchPage = lazy(() =>
  import('./features/search/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const DoctorViewerPage = lazy(() =>
  import('./features/sharing/QRShareSection').then((m) => ({ default: m.DoctorViewerPage }))
);

function AppRoutes() {
  const { route, user, language } = useApp();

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
