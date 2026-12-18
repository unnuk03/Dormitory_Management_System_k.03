/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import {
  BedDouble,
  Building2,
  CalendarCheck,
  CreditCard,
  Home,
  LayoutDashboard,
  Map,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  ShieldCheck,
  UserCircle2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { NavigationTab, UserRole } from '../types/dormitory';

export interface SidebarNavItem {
  tab: NavigationTab;
  label: string;
  badge?: number;
}

const TAB_ICONS: Record<NavigationTab, React.ComponentType<{ className?: string }>> = {
  home: Home,
  dashboard: LayoutDashboard,
  floormap: Map,
  students: Users,
  rooms: BedDouble,
  requests: Wrench,
  billing: CreditCard,
  users: ShieldCheck,
  audit: ScrollText,
  student_portal: UserCircle2,
  student_duties: CalendarCheck,
};

export function getSidebarNavItems(
  activeRole: UserRole,
  pendingRequestsCount = 0
): SidebarNavItem[] {
  if (activeRole === 'Студент') {
    return [
      { tab: 'home', label: 'Главная' },
      { tab: 'student_portal', label: 'Мой кабинет (Пропуск)' },
      { tab: 'floormap', label: 'Карта этажей' },
      { tab: 'requests', label: 'Мои заявки на ремонт' },
      { tab: 'billing', label: 'Мои квитанции и оплата' },
      { tab: 'student_duties', label: 'График дежурств' },
    ];
  }

  if (activeRole === 'Комендант') {
    return [
      { tab: 'home', label: 'Главная' },
      { tab: 'dashboard', label: 'Сводка (KPI)' },
      { tab: 'floormap', label: 'Карта этажей' },
      { tab: 'students', label: 'Студенты' },
      { tab: 'rooms', label: 'Номерной фонд' },
      { tab: 'requests', label: 'Заявки', badge: pendingRequestsCount },
      { tab: 'billing', label: 'Оплата и счета' },
      { tab: 'student_duties', label: 'Дежурства' },
      { tab: 'audit', label: 'Журнал аудита' },
    ];
  }

  return [
    { tab: 'home', label: 'Главная' },
    { tab: 'dashboard', label: 'Сводка (KPI)' },
    { tab: 'floormap', label: 'Карта этажей' },
    { tab: 'students', label: 'Студенты' },
    { tab: 'rooms', label: 'Номерной фонд' },
    { tab: 'requests', label: 'Заявки', badge: pendingRequestsCount },
    { tab: 'billing', label: 'Оплата и счета' },
    { tab: 'users', label: 'Пользователи и права' },
    { tab: 'audit', label: 'Журнал аудита' },
  ];
}

export function getNavigationTabLabel(tab: NavigationTab, activeRole: UserRole): string {
  const match = getSidebarNavItems(activeRole).find((item) => item.tab === tab);
  return match?.label ?? 'Главная';
}

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}) => {
  const { currentTab, setCurrentTab, activeRole, requests } = useDormitory();
  const pendingRequestsCount = requests.filter((r) => r.status === 'Новая').length;
  const navItems = getSidebarNavItems(activeRole, pendingRequestsCount);

  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const handleSelectTab = (tab: NavigationTab, closeDrawer: boolean) => {
    setCurrentTab(tab);
    if (closeDrawer) {
      onCloseMobile();
    }
  };

  const renderNavList = (collapsed: boolean, closeDrawerOnClick: boolean) => (
    <nav aria-label="Основная навигация" className="space-y-1">
      {navItems.map((item) => {
        const Icon = TAB_ICONS[item.tab];
        const isActive = currentTab === item.tab;
        const badgeValue = item.badge && item.badge > 0 ? item.badge : 0;
        const tooltipText = badgeValue > 0 ? `${item.label} (${badgeValue})` : item.label;

        return (
          <button
            key={item.tab}
            type="button"
            onClick={() => handleSelectTab(item.tab, closeDrawerOnClick)}
            aria-current={isActive ? 'page' : undefined}
            aria-label={tooltipText}
            title={collapsed ? tooltipText : undefined}
            className={`group relative w-full min-h-[42px] rounded-lg text-[13px] transition-colors duration-150 flex items-center whitespace-nowrap border ${
              collapsed ? 'justify-center px-2' : 'justify-between px-3 gap-2.5'
            } ${
              isActive
                ? 'bg-blue-50 text-blue-700 font-semibold border-blue-200/80 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 font-medium border-transparent'
            }`}
          >
            <span className={`flex items-center min-w-0 ${collapsed ? '' : 'gap-2.5'}`}>
              <Icon
                className={`w-[18px] h-[18px] shrink-0 transition-colors duration-150 ${
                  isActive ? 'text-blue-700' : 'text-slate-500 group-hover:text-slate-800'
                }`}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </span>

            {!collapsed && badgeValue > 0 && (
              <span className="px-1.5 py-0.5 min-w-[20px] text-center text-[11px] leading-none font-bold tabular-nums bg-amber-500 text-white rounded-md shrink-0">
                {badgeValue}
              </span>
            )}

            {collapsed && badgeValue > 0 && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 px-1 min-w-[16px] h-4 leading-4 text-center text-[10px] font-bold tabular-nums bg-amber-500 text-white rounded-full"
              >
                {badgeValue > 99 ? '99+' : badgeValue}
              </span>
            )}

            {collapsed && (
              <span
                role="tooltip"
                className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 absolute left-full ml-3 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium whitespace-nowrap shadow-lg z-50"
              >
                {tooltipText}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Боковая панель навигации"
        className={`hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen shrink-0 bg-white border-r border-slate-200 transition-[width] duration-200 ease-out z-30 no-print ${
          isCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {/* Sidebar Brand Header */}
        <div
          className={`h-16 border-b border-slate-200 flex items-center shrink-0 ${
            isCollapsed ? 'justify-center px-2' : 'px-4 gap-3'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelectTab('home', false)}
            title={isCollapsed ? 'ИС «Общежитие» — На главную' : undefined}
            aria-label="ИС «Общежитие» — На главную"
            className="flex items-center gap-3 min-w-0 text-left group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-blue-700 flex items-center justify-center text-white shadow-sm shadow-blue-700/20 group-hover:bg-blue-800 transition-colors shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
                  ИС «Общежитие»
                </div>
                <div className="text-[11px] text-slate-500 whitespace-nowrap truncate">
                  Институт ИТ
                </div>
              </div>
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <div
          className={`flex-1 py-3 ${
            isCollapsed ? 'px-2 overflow-visible' : 'px-3 overflow-y-auto'
          }`}
        >
          {!isCollapsed && (
            <div className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap truncate">
              Разделы системы
            </div>
          )}
          {renderNavList(isCollapsed, false)}
        </div>

        {/* Collapse / Expand Control */}
        <div className="border-t border-slate-200 p-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Развернуть боковую панель' : 'Свернуть боковую панель'}
            title={isCollapsed ? 'Развернуть панель' : 'Свернуть панель'}
            className={`group relative w-full min-h-[40px] rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors duration-150 flex items-center whitespace-nowrap ${
              isCollapsed ? 'justify-center px-2' : 'px-3 gap-2.5'
            }`}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="w-4 h-4 shrink-0 text-slate-500 group-hover:text-slate-800" />
            ) : (
              <>
                <PanelLeftClose className="w-4 h-4 shrink-0 text-slate-500 group-hover:text-slate-800" />
                <span>Свернуть панель</span>
              </>
            )}

            {isCollapsed && (
              <span
                role="tooltip"
                className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 absolute left-full ml-3 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium whitespace-nowrap shadow-lg z-50"
              >
                Развернуть панель
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          <aside
            aria-label="Мобильная панель навигации"
            className="relative w-72 max-w-[85vw] h-full bg-white border-r border-slate-200 shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-200"
          >
            <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleSelectTab('home', true)}
                className="flex items-center gap-2.5 min-w-0 text-left"
              >
                <div className="w-9 h-9 rounded-lg bg-blue-700 flex items-center justify-center text-white shadow-sm shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
                    ИС «Общежитие»
                  </div>
                  <div className="text-[11px] font-medium text-blue-700 whitespace-nowrap truncate">
                    {activeRole}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Закрыть меню навигации"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-3">
              <div className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Разделы системы
              </div>
              {renderNavList(false, true)}
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
