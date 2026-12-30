/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AppShell } from './components/layout/AppShell';
import { AppProvider, useApp } from './context/AppContext';
import { AuthModal } from './features/auth/AuthModal';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { FamilyModuleView } from './features/family/FamilyModuleView';
import { HealthFeedPage } from './features/feed/HealthFeedPage';
import { JiggashaPage } from './features/jiggasha/JiggashaPage';
import { ModuleDetailView } from './features/modules/ModuleDetailView';
import { ProfilePage } from './features/profile/ProfilePage';
import { SearchPage } from './features/search/SearchPage';
import { DoctorViewerPage } from './features/sharing/QRShareSection';

function AppRoutes() {
  const { route, user } = useApp();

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
      {renderScreen()}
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
