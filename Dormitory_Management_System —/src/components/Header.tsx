/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Building2, 
  Home,
  LayoutDashboard, 
  Map, 
  Users, 
  BedDouble, 
  Wrench, 
  CreditCard, 
  ScrollText, 
  UserCircle2, 
  RotateCcw, 
  Download, 
  Upload, 
  ChevronDown,
  ShieldCheck,
  Check,
  CalendarCheck
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { NavigationTab, UserRole } from '../types/dormitory';

export const Header: React.FC = () => {
  const { 
    currentTab, 
    setCurrentTab, 
    activeRole, 
    currentUser, 
    allUsers, 
    switchUser,
    resetToDefaults,
    exportDatabaseJSON,
    importDatabaseJSON,
    requests,
    showToast
  } = useDormitory();

  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [dataMenuOpen, setDataMenuOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  // Count active pending requests
  const pendingRequestsCount = requests.filter(r => r.status === 'Новая').length;

  const handleExport = () => {
    const json = exportDatabaseJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dormitory_db_export_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Резервная копия базы данных сохранена в JSON');
    setDataMenuOpen(false);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        if (content) {
          importDatabaseJSON(content);
        }
      };
      reader.readAsText(file);
    }
    setDataMenuOpen(false);
  };

  const handleReset = () => {
    setDataMenuOpen(false);
    setIsResetConfirmOpen(true);
  };

  // Build role-specific navigation tabs
  const getNavItems = () => {
    if (activeRole === 'Студент') {
      return [
        { tab: 'home' as NavigationTab, label: 'Главная', icon: <Home className="w-4 h-4" /> },
        { tab: 'student_portal' as NavigationTab, label: 'Мой кабинет (Пропуск)', icon: <UserCircle2 className="w-4 h-4" /> },
        { tab: 'floormap' as NavigationTab, label: 'Карта этажей', icon: <Map className="w-4 h-4" /> },
        { tab: 'requests' as NavigationTab, label: 'Мои заявки на ремонт', icon: <Wrench className="w-4 h-4" /> },
        { tab: 'billing' as NavigationTab, label: 'Мои квитанции и оплата', icon: <CreditCard className="w-4 h-4" /> },
        { tab: 'student_duties' as NavigationTab, label: 'График дежурств', icon: <CalendarCheck className="w-4 h-4" /> },
      ];
    }

    if (activeRole === 'Комендант') {
      return [
        { tab: 'home' as NavigationTab, label: 'Главная', icon: <Home className="w-4 h-4" /> },
        { tab: 'dashboard' as NavigationTab, label: 'Сводка (KPI)', icon: <LayoutDashboard className="w-4 h-4" /> },
        { tab: 'floormap' as NavigationTab, label: 'Карта этажей', icon: <Map className="w-4 h-4" /> },
        { tab: 'students' as NavigationTab, label: 'Студенты', icon: <Users className="w-4 h-4" /> },
        { tab: 'rooms' as NavigationTab, label: 'Номерной фонд', icon: <BedDouble className="w-4 h-4" /> },
        { tab: 'requests' as NavigationTab, label: 'Заявки', icon: <Wrench className="w-4 h-4" />, badge: pendingRequestsCount },
        { tab: 'billing' as NavigationTab, label: 'Оплата и счета', icon: <CreditCard className="w-4 h-4" /> },
        { tab: 'student_duties' as NavigationTab, label: 'Дежурства', icon: <CalendarCheck className="w-4 h-4" /> },
        { tab: 'audit' as NavigationTab, label: 'Журнал аудита', icon: <ScrollText className="w-4 h-4" /> },
      ];
    }

    // Администратор
    return [
      { tab: 'home' as NavigationTab, label: 'Главная', icon: <Home className="w-4 h-4" /> },
      { tab: 'dashboard' as NavigationTab, label: 'Сводка (KPI)', icon: <LayoutDashboard className="w-4 h-4" /> },
      { tab: 'floormap' as NavigationTab, label: 'Карта этажей', icon: <Map className="w-4 h-4" /> },
      { tab: 'students' as NavigationTab, label: 'Студенты', icon: <Users className="w-4 h-4" /> },
      { tab: 'rooms' as NavigationTab, label: 'Номерной фонд', icon: <BedDouble className="w-4 h-4" /> },
      { tab: 'requests' as NavigationTab, label: 'Заявки', icon: <Wrench className="w-4 h-4" />, badge: pendingRequestsCount },
      { tab: 'billing' as NavigationTab, label: 'Оплата и счета', icon: <CreditCard className="w-4 h-4" /> },
      { tab: 'users' as NavigationTab, label: 'Пользователи и права', icon: <ShieldCheck className="w-4 h-4" /> },
      { tab: 'audit' as NavigationTab, label: 'Журнал аудита', icon: <ScrollText className="w-4 h-4" /> },
    ];
  };

  const navItems = getNavItems();

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 h-16">
          
          {/* Zone 1: Brand Wordmark */}
          <div 
            onClick={() => setCurrentTab('home')}
            className="flex items-center gap-3 shrink-0 cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-lg bg-blue-700 flex items-center justify-center text-white shadow-sm shadow-blue-700/20 group-hover:bg-blue-800 transition-colors">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
                ИС «Общежитие»
              </span>
              <span className="text-xs text-slate-500 whitespace-nowrap hidden sm:inline">
                Институт информационных технологий
              </span>
            </div>
          </div>

          {/* Zone 2: Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1 overflow-x-auto py-1">
            {navItems.map(item => {
              const isActive = currentTab === item.tab;
              return (
                <button
                  key={item.tab}
                  onClick={() => setCurrentTab(item.tab)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive 
                      ? 'bg-blue-50 text-blue-700 font-semibold border border-blue-200/60' 
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span className="px-1.5 py-0.2 text-[10px] font-bold bg-amber-500 text-white rounded-full">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Actions & Quick Role Switcher */}
          <div className="flex items-center gap-2 shrink-0">
            
            {/* Database Data Tools dropdown (ONLY FOR ADMIN - Requirement #5) */}
            {activeRole === 'Администратор' && (
              <div className="relative">
                <button
                  onClick={() => setDataMenuOpen(!dataMenuOpen)}
                  title="Резервное копирование и база данных (только для Админа)"
                  className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
                >
                  <RotateCcw className="w-4 h-4 text-blue-700" />
                </button>

                {dataMenuOpen && (
                  <div 
                    className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 text-xs z-50 animate-in fade-in zoom-in-95 duration-100"
                    onMouseLeave={() => setDataMenuOpen(false)}
                  >
                    <div className="px-3 py-1.5 border-b border-slate-100 font-bold text-slate-800">
                      База данных (Администрирование)
                    </div>
                    <button
                      onClick={handleExport}
                      className="w-full flex items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-50 text-left"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-600" />
                      <span>Экспорт базы в JSON</span>
                    </button>
                    <label className="w-full flex items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-50 text-left cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Импорт базы из JSON</span>
                      <input 
                        type="file" 
                        accept=".json" 
                        onChange={handleImport} 
                        className="hidden" 
                      />
                    </label>
                    <div className="my-1 border-t border-slate-100"></div>
                    <button
                      onClick={handleReset}
                      className="w-full flex items-center gap-2 px-3 py-2 text-red-600 hover:bg-red-50 text-left font-medium"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Сбросить к исходной базе</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Role Switcher Pill Dropdown */}
            <div className="relative">
              <button
                onClick={() => setRoleMenuOpen(!roleMenuOpen)}
                className="flex items-center gap-2.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200/80 rounded-lg border border-slate-200/80 text-left transition-colors"
              >
                <div className="w-7 h-7 rounded-full overflow-hidden bg-blue-100 border border-blue-200 flex items-center justify-center shrink-0 text-blue-800 text-xs font-semibold">
                  {currentUser.avatar ? (
                    <img 
                      src={currentUser.avatar} 
                      alt={currentUser.fullName} 
                      className="w-full h-full object-cover" 
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    currentUser.fullName[0]
                  )}
                </div>
                <div className="hidden sm:flex flex-col text-left">
                  <span className="text-xs font-semibold text-slate-800 leading-tight">
                    {currentUser.fullName.split(' ')[0]} {currentUser.fullName.split(' ')[1]?.[0]}.
                  </span>
                  <span className="text-[10px] text-blue-600 font-bold leading-none">
                    {activeRole}
                  </span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {roleMenuOpen && (
                <div 
                  className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 p-2 z-50 text-xs animate-in fade-in zoom-in-95 duration-150"
                  onMouseLeave={() => setRoleMenuOpen(false)}
                >
                  <div className="px-2 py-1.5 text-slate-500 font-semibold border-b border-slate-100 mb-1">
                    Переключение режима роли для демонстрации
                  </div>
                  {allUsers.map(user => {
                    const isSelected = currentUser.id === user.id;
                    return (
                      <button
                        key={user.id}
                        onClick={() => {
                          switchUser(user.id);
                          setRoleMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between p-2 rounded-lg transition-colors text-left ${
                          isSelected ? 'bg-blue-50 text-blue-900 font-semibold' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                            {user.avatar ? (
                              <img src={user.avatar} alt={user.fullName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="w-full h-full flex items-center justify-center font-bold text-slate-600">
                                {user.fullName[0]}
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-xs leading-tight">
                              {user.fullName}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Роль: <span className="font-bold text-blue-700">{user.role}</span>
                            </div>
                          </div>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

          </div>

        </div>

        {/* Mobile Navigation bar */}
        <div className="lg:hidden flex items-center gap-1 overflow-x-auto py-2 border-t border-slate-100">
          {navItems.map(item => {
            const isActive = currentTab === item.tab;
            return (
              <button
                key={item.tab}
                onClick={() => setCurrentTab(item.tab)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                  isActive 
                    ? 'bg-blue-600 text-white font-semibold' 
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

      </div>

      {/* Reset Database Confirmation Modal */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6">
            <h3 className="font-bold text-sm text-slate-900">
              Сброс базы данных общежития
            </h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Все локальные изменения (заселения, новые студенты, заявки и квитанции) будут заменены исходными тестовыми данными.
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => {
                  resetToDefaults();
                  setIsResetConfirmOpen(false);
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white"
              >
                Сбросить базу
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
