/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ru, type TranslationDict } from './translations/ru';
import { tj } from './translations/tj';
import type { AppLanguage, TranslationParams } from './types';

const LANGUAGE_STORAGE_KEY = 'dormitory_app_language_v1';

const DICTIONARIES: Record<AppLanguage, TranslationDict> = { ru, tj };

function readStoredLanguage(): AppLanguage {
  try {
    const raw = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (raw === 'ru' || raw === 'tj') {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'ru';
}

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = params[key];
    return value === undefined ? match : String(value);
  });
}

export interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  dict: TranslationDict;
  t: (path: string, params?: TranslationParams) => string;
  formatDate: (dateStr?: string) => string;
  translateRole: (role?: string | null) => string;
  translateStudentStatus: (status?: string | null) => string;
  translateRequestStatus: (status?: string | null) => string;
  translateRequestType: (type?: string | null) => string;
  translatePriority: (priority?: string | null) => string;
  translatePaymentStatus: (status?: string | null) => string;
  translatePaymentMethod: (method?: string | null) => string;
  translateGender: (gender?: string | null, capitalized?: boolean) => string;
  translateRoomGender: (gender?: string | null, variant?: 'default' | 'short' | 'form') => string;
  translateRoomType: (type?: string | null) => string;
  translateAnnouncementCategory: (category?: string | null) => string;
  translateAuditCategory: (category?: string | null) => string;
  translateDutyArea: (area?: string | null) => string;
  translateDayName: (dayName?: string | null) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function getDictionary(language: AppLanguage): TranslationDict {
  return DICTIONARIES[language];
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<AppLanguage>(() =>
    typeof window === 'undefined' ? 'ru' : readStoredLanguage(),
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Ignore storage access errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language === 'tj' ? 'tg' : 'ru';
    }
  }, [language]);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
  }, []);

  const dict = DICTIONARIES[language];

  const t = useCallback(
    (path: string, params?: TranslationParams): string => {
      const segments = path.split('.');
      let current: unknown = dict;
      for (const seg of segments) {
        if (current && typeof current === 'object' && seg in current) {
          current = (current as Record<string, unknown>)[seg];
        } else {
          // Fallback to Russian dictionary if key missing
          let fallback: unknown = ru;
          for (const fSeg of segments) {
            if (fallback && typeof fallback === 'object' && fSeg in fallback) {
              fallback = (fallback as Record<string, unknown>)[fSeg];
            } else {
              return path;
            }
          }
          return typeof fallback === 'string' ? interpolate(fallback, params) : path;
        }
      }
      return typeof current === 'string' ? interpolate(current, params) : path;
    },
    [dict],
  );

  const formatDate = useCallback(
    (dateStr?: string): string => {
      if (!dateStr) return '—';
      const parsed = new Date(dateStr);
      if (Number.isNaN(parsed.getTime())) return dateStr;
      try {
        return parsed.toLocaleDateString(language === 'tj' ? 'tg-TJ' : 'ru-RU');
      } catch {
        return parsed.toLocaleDateString('ru-RU');
      }
    },
    [language],
  );

  const translateRole = useCallback(
    (role?: string | null): string => {
      switch (role) {
        case 'Администратор':
        case 'Admin':
          return dict.roles.admin;
        case 'Комендант':
        case 'Commandant':
          return dict.roles.commandant;
        case 'Студент':
        case 'Student':
          return dict.roles.student;
        default:
          return role || '—';
      }
    },
    [dict],
  );

  const translateStudentStatus = useCallback(
    (status?: string | null): string => {
      switch (status) {
        case 'Проживает':
          return dict.statuses.studentLiving;
        case 'Ожидает заселения':
          return dict.statuses.studentPending;
        case 'Выселен':
          return dict.statuses.studentEvicted;
        default:
          return status || '—';
      }
    },
    [dict],
  );

  const translateRequestStatus = useCallback(
    (status?: string | null): string => {
      switch (status) {
        case 'Новая':
          return dict.statuses.requestNew;
        case 'В работе':
          return dict.statuses.requestInProgress;
        case 'Выполнена':
          return dict.statuses.requestDone;
        case 'Отклонена':
          return dict.statuses.requestRejected;
        default:
          return status || '—';
      }
    },
    [dict],
  );

  const translateRequestType = useCallback(
    (type?: string | null): string => {
      switch (type) {
        case 'Сантехника':
          return dict.requestTypes.plumbing;
        case 'Электрика':
          return dict.requestTypes.electric;
        case 'Мебель':
          return dict.requestTypes.furniture;
        case 'Интернет / Сеть':
          return dict.requestTypes.internet;
        case 'Бытовые вопросы':
          return dict.requestTypes.household;
        case 'Переселение':
          return dict.requestTypes.relocation;
        default:
          return type || '—';
      }
    },
    [dict],
  );

  const translatePriority = useCallback(
    (priority?: string | null): string => {
      switch (priority) {
        case 'Обычный':
          return dict.priorities.normal;
        case 'Срочный':
          return dict.priorities.urgent;
        case 'Аварийный':
          return dict.priorities.emergency;
        default:
          return priority || '—';
      }
    },
    [dict],
  );

  const translatePaymentStatus = useCallback(
    (status?: string | null): string => {
      switch (status) {
        case 'Оплачено':
          return dict.statuses.paymentPaid;
        case 'Ожидает оплаты':
          return dict.statuses.paymentPending;
        case 'Задолженность':
          return dict.statuses.paymentDebt;
        default:
          return status || '—';
      }
    },
    [dict],
  );

  const translatePaymentMethod = useCallback(
    (method?: string | null): string => {
      switch (method) {
        case 'Онлайн':
          return dict.paymentMethods.online;
        case 'Банковский перевод':
          return dict.paymentMethods.bankTransfer;
        case 'Касса вуза':
          return dict.paymentMethods.cashier;
        default:
          return method || '—';
      }
    },
    [dict],
  );

  const translateGender = useCallback(
    (gender?: string | null, capitalized = false): string => {
      if (gender === 'мужской' || gender === 'Мужской') {
        return capitalized ? dict.genders.maleCap : dict.genders.male;
      }
      if (gender === 'женский' || gender === 'Женский') {
        return capitalized ? dict.genders.femaleCap : dict.genders.female;
      }
      return gender || '—';
    },
    [dict],
  );

  const translateRoomGender = useCallback(
    (gender?: string | null, variant: 'default' | 'short' | 'form' = 'default'): string => {
      if (gender === 'мужской') {
        if (variant === 'short') return dict.genders.roomMaleShort;
        if (variant === 'form') return dict.genders.roomMaleForm;
        return dict.genders.roomMale;
      }
      if (gender === 'женский') {
        if (variant === 'short') return dict.genders.roomFemaleShort;
        if (variant === 'form') return dict.genders.roomFemaleForm;
        return dict.genders.roomFemale;
      }
      if (variant === 'short') return dict.genders.roomAnyShort;
      if (variant === 'form') return dict.genders.roomAnyForm;
      return dict.genders.roomAny;
    },
    [dict],
  );

  const translateRoomType = useCallback(
    (type?: string | null): string => {
      switch (type) {
        case 'Стандарт':
          return dict.roomTypes.standard;
        case 'Комфорт':
          return dict.roomTypes.comfort;
        case 'Блочный':
          return dict.roomTypes.block;
        default:
          return type || '—';
      }
    },
    [dict],
  );

  const translateAnnouncementCategory = useCallback(
    (category?: string | null): string => {
      switch (category) {
        case 'Важное':
          return dict.announcementCategories.important;
        case 'Санитарный день':
          return dict.announcementCategories.sanitary;
        case 'Ремонт':
          return dict.announcementCategories.repair;
        case 'Событие':
          return dict.announcementCategories.event;
        default:
          return category || '—';
      }
    },
    [dict],
  );

  const translateAuditCategory = useCallback(
    (category?: string | null): string => {
      switch (category) {
        case 'Студенты':
          return dict.auditCategories.students;
        case 'Комнаты':
          return dict.auditCategories.rooms;
        case 'Заявки':
          return dict.auditCategories.requests;
        case 'Оплата':
          return dict.auditCategories.payments;
        case 'Права':
          return dict.auditCategories.users;
        case 'Система':
          return dict.auditCategories.system;
        default:
          return category || '—';
      }
    },
    [dict],
  );

  const translateDutyArea = useCallback(
    (area?: string | null): string => {
      switch (area) {
        case 'Общая кухня (1 этаж)':
          return dict.dutyAreas.kitchen;
        case 'Читальный зал (1 этаж)':
          return dict.dutyAreas.study;
        case 'Прачечная (1 этаж)':
          return dict.dutyAreas.laundry;
        case 'Санузлы (1 этаж)':
          return dict.dutyAreas.restroom;
        case 'Техническое помещение (1 этаж)':
          return dict.dutyAreas.technical;
        case 'Коридор и холл':
          return dict.dutyAreas.corridor;
        default:
          return area || '—';
      }
    },
    [dict],
  );

  const translateDayName = useCallback(
    (dayName?: string | null): string => {
      if (language === 'ru' || !dayName) return dayName || '—';
      switch (dayName) {
        case 'Понедельник':
          return 'Душанбе';
        case 'Вторник':
          return 'Сешанбе';
        case 'Среда':
          return 'Чоршанбе';
        case 'Четверг':
          return 'Панҷшанбе';
        case 'Пятница':
          return 'Ҷумъа';
        case 'Суббота':
          return 'Шанбе';
        case 'Воскресенье':
          return 'Якшанбе';
        default:
          return dayName;
      }
    },
    [language],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      dict,
      t,
      formatDate,
      translateRole,
      translateStudentStatus,
      translateRequestStatus,
      translateRequestType,
      translatePriority,
      translatePaymentStatus,
      translatePaymentMethod,
      translateGender,
      translateRoomGender,
      translateRoomType,
      translateAnnouncementCategory,
      translateAuditCategory,
      translateDutyArea,
      translateDayName,
    }),
    [
      language,
      setLanguage,
      dict,
      t,
      formatDate,
      translateRole,
      translateStudentStatus,
      translateRequestStatus,
      translateRequestType,
      translatePriority,
      translatePaymentStatus,
      translatePaymentMethod,
      translateGender,
      translateRoomGender,
      translateRoomType,
      translateAnnouncementCategory,
      translateAuditCategory,
      translateDutyArea,
      translateDayName,
    ],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useLanguage = (): LanguageContextValue => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
};
