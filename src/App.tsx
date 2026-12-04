/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DormitoryProvider, useDormitory } from './context/DormitoryContext';
import { Header } from './components/Header';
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
import { Building2, Shield, HeartHandshake } from 'lucide-react';

const MainContent: React.FC = () => {
  const { currentTab, activeRole } = useDormitory();

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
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

export default function App() {
  return (
    <DormitoryProvider>
      <div className="min-h-screen bg-slate-50/60 text-slate-900 flex flex-col font-sans selection:bg-blue-100 selection:text-blue-900">
        
        {/* Global Header */}
        <Header />

        {/* Dynamic Viewport */}
        <div className="flex-1">
          <MainContent />
        </div>

        {/* Footer */}
        <footer className="mt-12 border-t border-slate-200 bg-white py-6 text-xs text-slate-500">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-slate-600">
              <Building2 className="w-4 h-4 text-blue-700" />
              <span>Информационная система общежития института (Dormitory Management System)</span>
            </div>

            <div className="flex items-center gap-4 text-slate-400">
              <span>Автор проекта: Самадов Музаффар (3_40.01.01ра 2026 г.)</span>
              <span>·</span>
              <span>ASP.NET Core MVC / SQLite / React Port</span>
            </div>
          </div>
        </footer>

      </div>
    </DormitoryProvider>
  );
}
