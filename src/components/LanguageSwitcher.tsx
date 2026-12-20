/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Globe } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { AppLanguage } from '../i18n/types';

interface LanguageSwitcherProps {
  compact?: boolean;
  className?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  compact = false,
  className = '',
}) => {
  const { language, setLanguage, dict } = useLanguage();

  const options: { code: AppLanguage; label: string; title: string }[] = [
    { code: 'ru', label: dict.common.ruShort, title: dict.common.ruName },
    { code: 'tj', label: dict.common.tjShort, title: dict.common.tjName },
  ];

  return (
    <div
      role="group"
      aria-label={dict.common.languageLabel}
      className={`inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 shrink-0 ${className}`}
    >
      {!compact && (
        <Globe className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-1 shrink-0 hidden sm:block" aria-hidden="true" />
      )}
      {options.map((opt) => {
        const isActive = language === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLanguage(opt.code)}
            aria-pressed={isActive}
            title={opt.title}
            className={`px-2 py-1 rounded-md text-[11px] font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
              isActive
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};
