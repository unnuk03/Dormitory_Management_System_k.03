/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DormitoryProvider, useDormitory } from './context/DormitoryContext';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { FloorMap } from './components/FloorMap';
import { StudentsList } from './components/StudentsList';
import { RoomsList } from './components/RoomsList';
import { RequestsManager } from './components/RequestsManager';
import { BillingManager } from './components/BillingManager';
import { AuditLogs } from './components/AuditLogs';
import { StudentPortal } from './components/StudentPortal';
import { HomePortal } from './components/HomePortal';
import { UserManagement } from './components/UserManagement';
import { StudentDuties } from './components/StudentDuties';
import { BackendStatusBadge } from './components/BackendStatusBadge';
import { LoginPage } from './components/LoginPage';
import { Building2, CheckCircle2, AlertCircle, Info, Loader2, RefreshCw, X } from 'lucide-react';

const SIDEBAR_COLLAPSED_SESSION_KEY = 'dormitory_ui_sidebar_collapsed_v1';

const ToastBanner: React.FC = () => {
  const { toast, clearToast } = useDormitory();
  const { dict } = useLanguage();
  if (!toast) return null;

  const styles =
    toast.type === 'error'
      ? 'bg-red-900 text-white border-red-700'
      : toast.type === 'info'
        ? 'bg-slate-900 text-white border-slate-700'
        : 'bg-emerald-900 text-white border-emerald-700';

  const Icon =
    toast.type === 'error'
      ? AlertCircle
      : toast.type === 'info'
        ? Info
        : CheckCircle2;

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm animate-in fade-in slide-in-from-bottom-3 duration-150 no-print">
      <div className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-xl text-xs font-medium ${styles}`}>
        <Icon className="w-4 h-4 shrink-0" />
        <span className="leading-snug">{toast.message}</span>
        <button
          onClick={clearToast}
          className="ml-1 p-0.5 rounded hover:bg-white/15 shrink-0"
          aria-label={dict.common.closeNotification}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

const MainContent: React.FC = () => {
  const {
    currentTab,
    isRoomsLoading,
    roomsError,
    hasLoadedServerRooms,
    unmatchedStudentsCount,
    reloadRoomsAndBlocks,
  } = useDormitory();
  const { dict, t } = useLanguage();

  return (
    <main className="w-full max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
      {isRoomsLoading && !hasLoadedServerRooms && (
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center gap-2.5 text-xs text-slate-700 shadow-xs">
          <Loader2 className="w-4 h-4 text-blue-700 animate-spin shrink-0" />
          <span>{dict.common.loadingRooms}</span>
        </div>
      )}

      {roomsError && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-900">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">{dict.common.roomsLoadErrorTitle}</div>
              <div className="text-red-700 mt-0.5">{roomsError}</div>
            </div>
          </div>
          <button
            type="button"
            disabled={isRoomsLoading}
            onClick={() => void reloadRoomsAndBlocks()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold transition-colors shrink-0 self-start sm:self-auto disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRoomsLoading ? 'animate-spin' : ''}`} />
            <span>{dict.common.retryLoad}</span>
          </button>
        </div>
      )}

      {hasLoadedServerRooms && !roomsError && unmatchedStudentsCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 flex items-start gap-2.5 text-xs text-amber-900">
          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>{t('common.unmatchedStudentsNotice', { count: unmatchedStudentsCount })}</span>
        </div>
      )}

      {currentTab === 'home' && <HomePortal />}
      {currentTab === 'dashboard' && <Dashboard />}
      {currentTab === 'floormap' && <FloorMap />}
      {currentTab === 'students' && <StudentsList />}
      {currentTab === 'rooms' && <RoomsList />}
      {currentTab === 'requests' && <RequestsManager />}
      {currentTab === 'billing' && <BillingManager />}
      {currentTab === 'audit' && <AuditLogs />}
      {currentTab === 'student_portal' && <StudentPortal />}
      {currentTab === 'users' && <UserManagement />}
      {currentTab === 'student_duties' && <StudentDuties />}
    </main>
  );
};

const AuthenticatedAppShell: React.FC = () => {
  const { dict } = useLanguage();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(SIDEBAR_COLLAPSED_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const handleToggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.sessionStorage.setItem(SIDEBAR_COLLAPSED_SESSION_KEY, String(next));
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  return (
    <DormitoryProvider>
      <div className="min-h-screen bg-slate-50/60 text-slate-900 flex overflow-x-clip font-sans selection:bg-blue-100 selection:text-blue-900">
        {/* Left Navigation Sidebar */}
        <Sidebar
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={handleToggleSidebarCollapse}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        {/* Right Application Content Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Compact Top Header */}
          <Header onOpenMobileMenu={() => setIsMobileSidebarOpen(true)} />

          {/* Dynamic Viewport */}
          <div className="flex-1 min-w-0">
            <MainContent />
          </div>

          {/* Global Toast Feedback */}
          <ToastBanner />

          {/* Footer */}
          <footer className="mt-12 border-t border-slate-200 bg-white py-6 text-xs text-slate-500 no-print">
            <div className="w-full max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-slate-600">
                <Building2 className="w-4 h-4 text-blue-700 shrink-0" />
                <span>{dict.common.systemFullTitle}</span>
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3 text-slate-400">
                <BackendStatusBadge />
                <span>{dict.common.authorFooter}</span>
                <span>·</span>
                <span>{dict.common.stackFooter}</span>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </DormitoryProvider>
  );
};

const AppSessionGate: React.FC = () => {
  const { status, user } = useAuth();
  const { dict } = useLanguage();

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-slate-50/80 text-slate-900 flex flex-col justify-between">
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-6 py-5 flex items-center gap-3 text-sm text-slate-700">
            <Loader2 className="w-5 h-5 text-blue-700 animate-spin shrink-0" />
            <span>{dict.common.loadingSession}</span>
          </div>
        </div>
        <footer className="border-t border-slate-200 bg-white py-4 px-4">
          <div className="w-full max-w-[1760px] mx-auto flex items-center justify-between text-xs text-slate-400">
            <span>{dict.common.brand}</span>
            <BackendStatusBadge />
          </div>
        </footer>
      </div>
    );
  }

  if (status !== 'authenticated' || !user) {
    return <LoginPage />;
  }

  return <AuthenticatedAppShell />;
};

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <AppSessionGate />
      </AuthProvider>
    </LanguageProvider>
  );
}
