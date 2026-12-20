/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  ChevronDown,
  Download,
  LogOut,
  Mail,
  Menu,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { getNavigationTabLabel } from './Sidebar';
import { LanguageSwitcher } from './LanguageSwitcher';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu }) => {
  const {
    currentTab,
    setCurrentTab,
    activeRole,
    currentUser,
    resetToDefaults,
    exportDatabaseJSON,
    importDatabaseJSON,
    showToast,
  } = useDormitory();
  const { logout, isSubmitting: isAuthSubmitting } = useAuth();
  const { dict, t, translateRole } = useLanguage();

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [dataMenuOpen, setDataMenuOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const dataMenuRef = useRef<HTMLDivElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!dataMenuOpen && !accountMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (dataMenuOpen && dataMenuRef.current && target && !dataMenuRef.current.contains(target)) {
        setDataMenuOpen(false);
      }
      if (
        accountMenuOpen &&
        accountMenuRef.current &&
        target &&
        !accountMenuRef.current.contains(target)
      ) {
        setAccountMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDataMenuOpen(false);
        setAccountMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [dataMenuOpen, accountMenuOpen]);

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
    showToast(dict.header.backupSavedToast);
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

  const currentSectionLabel = getNavigationTabLabel(currentTab, activeRole, t);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs no-print">
      <div className="w-full max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 h-16">
          {/* Left Zone: Mobile Menu Trigger + System Context */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label={dict.nav.openMenu}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Mobile/Tablet compact brand */}
            <button
              type="button"
              onClick={() => setCurrentTab('home')}
              className="lg:hidden flex items-center gap-2.5 min-w-0 text-left group cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-blue-700 flex items-center justify-center text-white shadow-sm shadow-blue-700/20 group-hover:bg-blue-800 transition-colors shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
                  {dict.common.brand}
                </div>
                <div className="text-[11px] text-slate-500 whitespace-nowrap truncate">
                  {currentSectionLabel}
                </div>
              </div>
            </button>

            {/* Desktop compact header title / current section context */}
            <div className="hidden lg:flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setCurrentTab('home')}
                className="text-sm font-bold tracking-tight text-slate-900 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {dict.common.brand}
              </button>
              <span className="text-slate-300 select-none" aria-hidden="true">
                /
              </span>
              <span className="text-sm font-medium text-slate-600 truncate">
                {currentSectionLabel}
              </span>
            </div>
          </div>

          {/* Right Zone: Language Switcher, Admin DB Tools & Authenticated Account */}
          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher />

            {/* Database Data Tools dropdown (ONLY FOR ADMIN) */}
            {activeRole === 'Администратор' && (
              <div ref={dataMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setDataMenuOpen((prev) => !prev);
                  }}
                  aria-expanded={dataMenuOpen}
                  title={dict.header.dbTitle}
                  className="w-10 h-10 inline-flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
                >
                  <RotateCcw className="w-4 h-4 text-blue-700" />
                </button>

                {dataMenuOpen && (
                  <div
                    className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 text-xs z-50 animate-in fade-in zoom-in-95 duration-100"
                    onMouseLeave={() => setDataMenuOpen(false)}
                  >
                    <div className="px-3 py-1.5 border-b border-slate-100 font-bold text-slate-800">
                      {dict.header.dbMenuHeader}
                    </div>
                    <button
                      type="button"
                      onClick={handleExport}
                      className="w-full flex items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-50 text-left"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-600" />
                      <span>{dict.header.exportJson}</span>
                    </button>
                    <label className="w-full flex items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-50 text-left cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{dict.header.importJson}</span>
                      <input
                        type="file"
                        accept=".json"
                        onChange={handleImport}
                        className="hidden"
                      />
                    </label>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={handleReset}
                      className="w-full flex items-center gap-2 px-3 py-2 text-red-600 hover:bg-red-50 text-left font-medium"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{dict.header.resetDb}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Authenticated Account Dropdown */}
            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setDataMenuOpen(false);
                  setAccountMenuOpen((prev) => !prev);
                }}
                aria-expanded={accountMenuOpen}
                className="flex items-center gap-2.5 px-3 py-1.5 min-h-[40px] bg-slate-100 hover:bg-slate-200/80 rounded-lg border border-slate-200/80 text-left transition-colors"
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
                  <span className="text-xs font-semibold text-slate-800 leading-tight whitespace-nowrap">
                    {currentUser.fullName.split(' ')[0]}{' '}
                    {currentUser.fullName.split(' ')[1]
                      ? `${currentUser.fullName.split(' ')[1][0]}.`
                      : ''}
                  </span>
                  <span className="text-[10px] text-blue-600 font-bold leading-none whitespace-nowrap">
                    {translateRole(activeRole)}
                  </span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {accountMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 p-2 z-50 text-xs animate-in fade-in zoom-in-95 duration-150"
                  onMouseLeave={() => setAccountMenuOpen(false)}
                >
                  <div className="px-2.5 py-2 border-b border-slate-100 mb-1.5 space-y-1">
                    <div className="font-semibold text-slate-900 truncate">
                      {currentUser.fullName}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                      <Mail className="w-3 h-3 shrink-0" />
                      <span className="truncate">{currentUser.email}</span>
                    </div>
                    <div className="pt-0.5 flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">{dict.header.roleLabel}</span>
                      <span className="font-bold text-blue-700">{translateRole(activeRole)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isAuthSubmitting}
                    onClick={() => {
                      setAccountMenuOpen(false);
                      void logout();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-red-600 hover:bg-red-50 font-semibold transition-colors text-left disabled:opacity-50"
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                    <span>{dict.header.logout}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reset Database Confirmation Modal */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6">
            <h3 className="font-bold text-sm text-slate-900">{dict.header.resetModalTitle}</h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              {dict.header.resetModalBody}
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {dict.common.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  resetToDefaults();
                  setIsResetConfirmOpen(false);
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white"
              >
                {dict.header.resetConfirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
