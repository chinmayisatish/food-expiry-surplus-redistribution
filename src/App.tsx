import { useCallback, useEffect, useState } from 'react';
import { apiRequest, setAuthToken } from './services/api';
import { AppView, DatabaseHealth, FoodCategory, PublicStats, UserSession } from './types';
import { DatabaseStatusBanner } from './components/DatabaseStatusBanner';
import { RePlateLogo } from './components/RePlateLogo';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardLayout } from './components/workspace/DashboardLayout';
import { RoleDashboardPage } from './pages/RoleDashboardPage';
import { FoodInventoryPage } from './pages/FoodInventoryPage';
import { ExpiryAlertsPage } from './pages/ExpiryAlertsPage';
import { SurplusListingsPage } from './pages/SurplusListingsPage';
import { DonationRequestsPage } from './pages/DonationRequestsPage';
import { DonationCentresPage } from './pages/DonationCentresPage';
import { RedistributionTrackingPage } from './pages/RedistributionTrackingPage';
import { ReportsAnalyticsPage } from './pages/ReportsAnalyticsPage';
import { UserManagementPage } from './pages/UserManagementPage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';

export default function App() {
  const [health, setHealth] = useState<DatabaseHealth | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(true);
  const [initialBoot, setInitialBoot] = useState(true);
  const [lastTestedAt, setLastTestedAt] = useState<string | null>(null);
  const [publicStats, setPublicStats] = useState<PublicStats | null>(null);
  const [categories, setCategories] = useState<FoodCategory[]>([]);

  const [user, setUser] = useState<UserSession | null>(null);
  const [activeView, setActiveView] = useState<AppView>('landing');
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const checkHealthAndPublic = useCallback(async (isManualTest = false) => {
    setCheckingHealth(true);
    try {
      const h = await apiRequest<DatabaseHealth>('/api/health', { cache: 'no-store' });
      setHealth(h);
      if (isManualTest) {
        setLastTestedAt(new Date().toLocaleTimeString());
      }
      if (h.connected && h.schemaReady) {
        const [statsRes, catsRes] = await Promise.all([
          apiRequest<{ stats: PublicStats | null }>('/api/public/stats'),
          apiRequest<{ categories: FoodCategory[] }>('/api/categories'),
        ]);
        setPublicStats(statsRes.stats);
        setCategories(catsRes.categories);
      } else {
        setPublicStats(null);
      }
    } catch {
      setHealth({
        connected: false,
        schemaReady: false,
        status: 'connection_error',
        database: null,
        host: null,
        tableCount: 0,
        expectedTableCount: 12,
        missingTables: [],
        missingEnv: [],
        message: 'Backend API is unreachable or MySQL connection failed.',
      });
      if (isManualTest) {
        setLastTestedAt(new Date().toLocaleTimeString());
      }
    } finally {
      setCheckingHealth(false);
      setInitialBoot(false);
    }
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiRequest<{ unreadCount: number }>('/api/notifications?unread=1');
      setUnreadNotifications(res.unreadCount);
    } catch {
      // ignore if unreachable
    }
  }, [user]);

  useEffect(() => {
    checkHealthAndPublic(false);

    const refreshHealthWhenFocused = () => {
      void checkHealthAndPublic(false);
    };

    window.addEventListener('focus', refreshHealthWhenFocused);
    return () => {
      window.removeEventListener('focus', refreshHealthWhenFocused);
    };
  }, [checkHealthAndPublic]);

  useEffect(() => {
    if (user) {
      refreshUnreadCount();
    } else {
      setUnreadNotifications(0);
    }
  }, [user, refreshUnreadCount]);

  function handleAuthenticated(session: UserSession) {
    setUser(session);
    setActiveView('dashboard');
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setActiveView('landing');
    checkHealthAndPublic(false);
  }

  function handleNavigate(view: AppView) {
    if (!user && view !== 'landing' && view !== 'login' && view !== 'register') {
      setActiveView('login');
      return;
    }
    if (user) {
      if (view === 'users' && user.role !== 'ADMIN') {
        setActiveView('dashboard');
        return;
      }
      if (view === 'inventory' && user.role === 'NGO') {
        setActiveView('dashboard');
        return;
      }
    }
    setActiveView(view);
  }

  if (initialBoot) {
    return (
      <div className="min-h-screen bg-[#F7F8F3] flex flex-col items-center justify-center p-6 gap-4">
        <RePlateLogo variant="full" theme="light" />
        <p className="text-xs text-[#25352D]/70 font-mono">
          Checking MySQL database connection...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8F3]">
      <DatabaseStatusBanner
        health={health}
        checking={checkingHealth}
        lastTestedAt={lastTestedAt}
        onRefresh={() => checkHealthAndPublic(true)}
      />

      {!user ? (
        activeView === 'login' || activeView === 'register' ? (
          <AuthPage
            mode={activeView}
            health={health}
            onNavigate={handleNavigate}
            onAuthenticated={handleAuthenticated}
          />
        ) : (
          <LandingPage
            health={health}
            stats={publicStats}
            onNavigate={handleNavigate}
          />
        )
      ) : (
        <DashboardLayout
          user={user}
          activeView={activeView}
          unreadNotifications={unreadNotifications}
          onNavigate={handleNavigate}
          onLogout={handleLogout}
        >
          {activeView === 'dashboard' && (
            <RoleDashboardPage user={user} onNavigate={handleNavigate} />
          )}
          {activeView === 'inventory' && user.role !== 'NGO' && (
            <FoodInventoryPage user={user} categories={categories} onNavigate={handleNavigate} />
          )}
          {activeView === 'expiry-alerts' && (
            <ExpiryAlertsPage user={user} onNotificationsChanged={refreshUnreadCount} />
          )}
          {activeView === 'surplus' && (
            <SurplusListingsPage user={user} categories={categories} />
          )}
          {activeView === 'requests' && (
            <DonationRequestsPage user={user} />
          )}
          {activeView === 'centres' && (
            <DonationCentresPage user={user} />
          )}
          {activeView === 'redistributions' && (
            <RedistributionTrackingPage />
          )}
          {activeView === 'reports' && (
            <ReportsAnalyticsPage />
          )}
          {activeView === 'users' && user.role === 'ADMIN' && (
            <UserManagementPage />
          )}
          {activeView === 'profile' && (
            <ProfileSettingsPage user={user} onUserUpdated={setUser} />
          )}
        </DashboardLayout>
      )}
    </div>
  );
}
