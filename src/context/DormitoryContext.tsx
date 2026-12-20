/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useAuth } from './AuthContext';
import { ServerStudentProfile, fetchCurrentStudentProfile } from '../api/auth';
import { ApiClientError } from '../api/client';
import {
  ApiDormitoryBlock,
  ApiRoom,
  RoomServiceTypeDto,
  archiveBlock as archiveBlockApi,
  archiveRoom as archiveRoomApi,
  createBlock as createBlockApi,
  createRoom as createRoomApi,
  getBlocks,
  getRoomServiceTypes,
  getRooms,
  mapBlockDtoToFrontend,
  mapRoomDtoToFrontend,
  mapRoomInputToCreateRequest,
  mapRoomInputToUpdateRequest,
  resolveServiceTypeId,
  restoreBlock as restoreBlockApi,
  restoreRoom as restoreRoomApi,
  updateBlock as updateBlockApi,
  updateRoom as updateRoomApi,
} from '../api/rooms';
import {
  Student,
  Room,
  DormitoryBlock,
  ServiceRequest,
  Payment,
  AuditLog,
  User,
  UserRole,
  Announcement,
  DutySchedule,
  DutyArea,
  NavigationTab,
  ServiceRoomType,
} from '../types/dormitory';
import {
  INITIAL_BLOCKS,
  INITIAL_STUDENTS,
  INITIAL_ROOMS,
  INITIAL_REQUESTS,
  INITIAL_PAYMENTS,
  INITIAL_LOGS,
  INITIAL_USERS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_DUTY_SCHEDULE,
  createFirstFloorServiceRoomsForBlock,
  generateLivingRoomsForFloor,
} from '../data/seedData';

export interface ToastMessage {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface FloorMapTarget {
  block: string;
  floor: number;
  roomId?: number;
}

export interface NewDutyShiftInput {
  date: string;
  roomNumber: string;
  block: string;
  area: DutyArea;
  dutyBlock?: string;
  dutyFloor?: number;
  dutyRoomId?: number;
  responsibleStudents?: string[];
}

interface DormitoryContextType {
  activeRole: UserRole;
  currentUser: User;
  allUsers: User[];
  commandantUser: User | undefined;

  // Navigation & Deep Linking
  currentTab: NavigationTab;
  setCurrentTab: (tab: NavigationTab) => void;
  floorMapTarget: FloorMapTarget | null;
  openFloorMapAt: (block: string, floor: number, roomId?: number) => void;
  clearFloorMapTarget: () => void;

  // Notifications
  toast: ToastMessage | null;
  showToast: (message: string, type?: ToastMessage['type']) => void;
  clearToast: () => void;

  // Server Rooms & Blocks Status
  serviceTypes: RoomServiceTypeDto[];
  isRoomsLoading: boolean;
  roomsError: string | null;
  roomsErrorStatus: number | null;
  hasLoadedServerRooms: boolean;
  isMutatingRooms: boolean;
  unmatchedStudentsCount: number;
  reloadRoomsAndBlocks: () => Promise<boolean>;

  // Data
  blocks: DormitoryBlock[];
  students: Student[];
  rooms: Room[];
  requests: ServiceRequest[];
  payments: Payment[];
  logs: AuditLog[];
  announcements: Announcement[];
  dutySchedule: DutySchedule[];

  // Blocks & Floors Actions (Async Backend API)
  addBlock: (input: {
    name: string;
    code?: string;
    roomSuffix?: string;
    floorsCount: number;
    livingRoomsPerFloor?: number;
    hasElevator?: boolean;
    description?: string;
  }) => Promise<DormitoryBlock | null>;
  updateBlockStructure: (
    blockId: number,
    updates: {
      floorsCount: number;
      livingRoomsPerFloor?: number;
      hasElevator?: boolean;
      name?: string;
      roomSuffix?: string;
      description?: string;
    }
  ) => Promise<boolean>;
  archiveBlock: (blockId: number) => Promise<boolean>;
  restoreBlock: (blockId: number) => Promise<boolean>;

  // Student Actions
  addStudent: (student: Omit<Student, 'id'>) => Student | null;
  updateStudent: (student: Student) => boolean;
  deleteStudent: (id: number) => void;
  settleStudent: (studentId: number, roomId: number, date?: string) => boolean;
  evictStudent: (studentId: number) => void;

  // Room Actions (Async Backend API)
  addRoom: (room: Omit<Room, 'id' | 'freeSpaces'>) => Promise<Room | null>;
  updateRoom: (room: Room) => Promise<boolean>;
  archiveRoom: (id: number) => Promise<boolean>;
  restoreRoom: (id: number) => Promise<boolean>;
  deleteRoom: (id: number) => Promise<boolean>;

  // Service Request Actions
  createRequest: (request: Omit<ServiceRequest, 'id' | 'createdAt' | 'status'>) => ServiceRequest | null;
  updateRequestStatus: (
    requestId: number,
    status: ServiceRequest['status'],
    assignedUser?: string,
    resolutionNote?: string
  ) => boolean;

  // Billing Actions
  addPayment: (payment: Omit<Payment, 'id' | 'receiptNumber'>) => Payment | null;
  updatePaymentStatus: (
    paymentId: number,
    status: Payment['status'],
    paymentMethod?: Payment['paymentMethod']
  ) => boolean;
  generateMonthlyBills: (period: string, amount?: number) => number;

  // Announcements
  addAnnouncement: (announcement: Omit<Announcement, 'id' | 'date'>) => void;
  deleteAnnouncement: (id: number) => void;

  // Duty Schedule
  toggleDutyCompleted: (dutyId: number) => void;
  addDutyShift: (input: NewDutyShiftInput) => DutySchedule | null;

  // Utilities
  resetToDefaults: () => void;
  exportDatabaseJSON: () => string;
  importDatabaseJSON: (jsonString: string) => boolean;
  logAction: (action: string, category: AuditLog['category']) => void;
}

export const STORAGE_KEY = 'dormitory_management_db_v6';
export const LEGACY_V5_STORAGE_KEY = 'dormitory_management_db_v5';
export const CORRUPTED_BACKUPS_KEY = `${STORAGE_KEY}_corrupted_backups`;

const STORAGE_KEYS = {
  blocks: `${STORAGE_KEY}_blocks`,
  students: `${STORAGE_KEY}_students`,
  rooms: `${STORAGE_KEY}_rooms`,
  requests: `${STORAGE_KEY}_requests`,
  payments: `${STORAGE_KEY}_payments`,
  logs: `${STORAGE_KEY}_logs`,
  users: `${STORAGE_KEY}_users`,
  announcements: `${STORAGE_KEY}_announcements`,
  duties: `${STORAGE_KEY}_duties`,
  roomCompat: `${STORAGE_KEY}_room_compat`,
} as const;

type StorageEntityKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isString = (value: unknown): value is string =>
  typeof value === 'string';

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const VALID_STUDENT_STATUSES = new Set(['Проживает', 'Ожидает заселения', 'Выселен']);
const VALID_GENDERS = new Set(['мужской', 'женский']);
const VALID_ROOM_GENDERS = new Set(['мужской', 'женский', 'любой']);
const VALID_ROOM_TYPES = new Set(['Стандарт', 'Комфорт', 'Блочный']);
const VALID_SERVICE_TYPES = new Set([
  'kitchen',
  'laundry',
  'study',
  'restroom',
  'commandant_office',
  'technical',
  'elevator',
]);
const VALID_REQUEST_TYPES = new Set([
  'Сантехника',
  'Электрика',
  'Мебель',
  'Бытовые вопросы',
  'Переселение',
  'Интернет / Сеть',
]);
const VALID_REQUEST_STATUSES = new Set(['Новая', 'В работе', 'Выполнена', 'Отклонена']);
const VALID_REQUEST_PRIORITIES = new Set(['Обычный', 'Срочный', 'Аварийный']);
const VALID_PAYMENT_STATUSES = new Set(['Оплачено', 'Ожидает оплаты', 'Задолженность']);
const VALID_PAYMENT_METHODS = new Set(['Онлайн', 'Банковский перевод', 'Касса вуза']);
const VALID_USER_ROLES = new Set(['Администратор', 'Комендант', 'Студент']);
const VALID_LOG_CATEGORIES = new Set(['students', 'rooms', 'requests', 'payments', 'users', 'system']);
const VALID_ANNOUNCEMENT_CATEGORIES = new Set(['Важное', 'Санитарный день', 'Событие', 'Ремонт']);
const VALID_DUTY_AREAS = new Set([
  'Общая кухня (1 этаж)',
  'Читальный зал (1 этаж)',
  'Прачечная (1 этаж)',
  'Санузлы (1 этаж)',
  'Техническое помещение (1 этаж)',
  'Коридор и холл',
  'Кухня этажа',
  'Читальный зал',
]);

export const isValidBlock = (item: unknown): item is DormitoryBlock => {
  if (!isPlainObject(item)) return false;
  return (
    isFiniteNumber(item.id) &&
    isNonEmptyString(item.code) &&
    isNonEmptyString(item.name) &&
    isNonEmptyString(item.roomSuffix) &&
    isFiniteNumber(item.floorsCount) &&
    item.floorsCount >= 2 &&
    isFiniteNumber(item.livingRoomsPerFloor) &&
    item.livingRoomsPerFloor >= 1 &&
    typeof item.hasElevator === 'boolean' &&
    typeof item.isActive === 'boolean'
  );
};

export const isValidStudent = (item: unknown): item is Student => {
  if (!isPlainObject(item)) return false;
  return (
    isFiniteNumber(item.id) &&
    isNonEmptyString(item.fullName) &&
    isString(item.faculty) &&
    isFiniteNumber(item.course) &&
    isString(item.passportData) &&
    isString(item.contacts) &&
    isString(item.status) &&
    VALID_STUDENT_STATUSES.has(item.status) &&
    isString(item.gender) &&
    VALID_GENDERS.has(item.gender) &&
    (item.roomId === undefined || item.roomId === null || isFiniteNumber(item.roomId)) &&
    (item.settlementDate === undefined || item.settlementDate === null || isString(item.settlementDate))
  );
};

export const isValidRoom = (item: unknown): item is Room => {
  if (!isPlainObject(item)) return false;
  return (
    isFiniteNumber(item.id) &&
    isNonEmptyString(item.roomNumber) &&
    isNonEmptyString(item.block) &&
    isFiniteNumber(item.floor) &&
    item.floor >= 1 &&
    isFiniteNumber(item.capacity) &&
    item.capacity >= 0 &&
    isFiniteNumber(item.freeSpaces) &&
    item.freeSpaces >= 0 &&
    (item.genderPreference === null ||
      (isString(item.genderPreference) && VALID_ROOM_GENDERS.has(item.genderPreference))) &&
    (item.type === null || (isString(item.type) && VALID_ROOM_TYPES.has(item.type))) &&
    (item.isServiceRoom === undefined || typeof item.isServiceRoom === 'boolean') &&
    (item.serviceType === undefined ||
      item.serviceType === null ||
      (isString(item.serviceType) && VALID_SERVICE_TYPES.has(item.serviceType))) &&
    (item.isArchived === undefined || typeof item.isArchived === 'boolean') &&
    (item.equipment === undefined || (Array.isArray(item.equipment) && item.equipment.every(isString)))
  );
};

export const isValidRequest = (item: unknown): item is ServiceRequest => {
  if (!isPlainObject(item)) return false;
  return (
    isFiniteNumber(item.id) &&
    isString(item.requestType) &&
    VALID_REQUEST_TYPES.has(item.requestType) &&
    isString(item.description) &&
    isString(item.status) &&
    VALID_REQUEST_STATUSES.has(item.status) &&
    isString(item.priority) &&
    VALID_REQUEST_PRIORITIES.has(item.priority) &&
    isString(item.assignedUser) &&
    isFiniteNumber(item.studentId) &&
    isString(item.studentName) &&
    isString(item.roomNumber) &&
    isString(item.createdAt)
  );
};

export const isValidPayment = (item: unknown): item is Payment => {
  if (!isPlainObject(item)) return false;
  return (
    isFiniteNumber(item.id) &&
    isNonEmptyString(item.receiptNumber) &&
    isFiniteNumber(item.studentId) &&
    isString(item.studentName) &&
    isString(item.roomNumber) &&
    isFiniteNumber(item.amount) &&
    isString(item.period) &&
    isString(item.date) &&
    isString(item.status) &&
    VALID_PAYMENT_STATUSES.has(item.status)
  );
};

export const isValidAuditLog = (item: unknown): item is AuditLog => {
  if (!isPlainObject(item)) return false;
  return (
    isFiniteNumber(item.id) &&
    isString(item.timestamp) &&
    isString(item.username) &&
    isString(item.role) &&
    isString(item.action) &&
    isString(item.category) &&
    VALID_LOG_CATEGORIES.has(item.category)
  );
};

export const isValidUser = (item: unknown): item is User => {
  if (!isPlainObject(item)) return false;
  return (
    (isNonEmptyString(item.id) || isFiniteNumber(item.id)) &&
    isNonEmptyString(item.username) &&
    isNonEmptyString(item.fullName) &&
    isString(item.role) &&
    VALID_USER_ROLES.has(item.role) &&
    isString(item.email) &&
    (item.studentId === undefined || isFiniteNumber(item.studentId))
  );
};

export const isValidAnnouncement = (item: unknown): item is Announcement => {
  if (!isPlainObject(item)) return false;
  return (
    isFiniteNumber(item.id) &&
    isNonEmptyString(item.title) &&
    isString(item.content) &&
    isString(item.category) &&
    VALID_ANNOUNCEMENT_CATEGORIES.has(item.category) &&
    isString(item.date) &&
    isString(item.author)
  );
};

export const isValidDutySchedule = (item: unknown): item is DutySchedule => {
  if (!isPlainObject(item)) return false;
  return (
    isFiniteNumber(item.id) &&
    isString(item.date) &&
    isString(item.dayOfWeek) &&
    isString(item.roomNumber) &&
    isString(item.block) &&
    isFiniteNumber(item.floor) &&
    isString(item.area) &&
    VALID_DUTY_AREAS.has(item.area) &&
    (item.dutyTargetKind === undefined ||
      item.dutyTargetKind === 'service_room' ||
      item.dutyTargetKind === 'architectural_zone') &&
    Array.isArray(item.responsibleStudents) &&
    item.responsibleStudents.every(isString) &&
    typeof item.isCompleted === 'boolean'
  );
};

const isValidArray = <T,>(
  value: unknown,
  validator: (item: unknown) => item is T,
  requireNonEmpty = false
): value is T[] => {
  if (!Array.isArray(value)) return false;
  if (requireNonEmpty && value.length === 0) return false;
  return value.every(validator);
};

export interface CorruptedStorageBackupEntry {
  rawValue: string;
  reason: string;
  savedAt: string;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

const getBrowserStorage = (): StorageLike | null => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
};

export const preserveCorruptedStorageEntry = (
  key: string,
  rawValue: string,
  reason: string,
  storage: StorageLike | null = getBrowserStorage()
): void => {
  if (!storage) return;
  try {
    let existingMap: Record<string, CorruptedStorageBackupEntry> = {};
    const currentBackupRaw = storage.getItem(CORRUPTED_BACKUPS_KEY);
    if (currentBackupRaw) {
      try {
        const parsedBackup = JSON.parse(currentBackupRaw);
        if (isPlainObject(parsedBackup)) {
          existingMap = parsedBackup as Record<string, CorruptedStorageBackupEntry>;
        }
      } catch {
        existingMap = {};
      }
    }
    existingMap[key] = {
      rawValue,
      reason,
      savedAt: new Date().toISOString(),
    };
    storage.setItem(CORRUPTED_BACKUPS_KEY, JSON.stringify(existingMap));
  } catch {
    // Ignore storage quota errors while preserving backup
  }
};

export interface SafeReadResult<T> {
  data: T[];
  corrupted: boolean;
  reason?: string;
}

export const safeReadStorageArray = <T,>(
  key: string,
  validator: (item: unknown) => item is T,
  fallback: T[],
  options?: { requireNonEmpty?: boolean; storage?: StorageLike | null }
): SafeReadResult<T> => {
  const storage = options?.storage !== undefined ? options.storage : getBrowserStorage();
  if (!storage) {
    return { data: fallback, corrupted: false };
  }

  let raw: string | null = null;
  try {
    raw = storage.getItem(key);
  } catch {
    return { data: fallback, corrupted: true, reason: `Не удалось прочитать ключ ${key}` };
  }

  if (raw === null) {
    return { data: fallback, corrupted: false };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const reason = `Повреждённый JSON в ключе ${key}`;
    preserveCorruptedStorageEntry(key, raw, reason, storage);
    return { data: fallback, corrupted: true, reason };
  }

  if (!isValidArray(parsed, validator, Boolean(options?.requireNonEmpty))) {
    const reason = `Некорректная структура массива или полей в ключе ${key}`;
    preserveCorruptedStorageEntry(key, raw, reason, storage);
    return { data: fallback, corrupted: true, reason };
  }

  return { data: parsed, corrupted: false };
};

export interface ImportValidationResult {
  valid: boolean;
  error?: string;
  data?: {
    blocks?: DormitoryBlock[];
    students: Student[];
    rooms: Room[];
    requests: ServiceRequest[];
    payments?: Payment[];
    logs?: AuditLog[];
    users?: User[];
    announcements?: Announcement[];
    dutySchedule?: DutySchedule[];
  };
}

export const validateDatabaseImportPayload = (rawData: unknown): ImportValidationResult => {
  if (!isPlainObject(rawData)) {
    return {
      valid: false,
      error: 'Ошибка импорта: корневой элемент JSON должен быть объектом',
    };
  }

  if (rawData.blocks !== undefined && !isValidArray(rawData.blocks, isValidBlock, true)) {
    return {
      valid: false,
      error: 'Ошибка импорта: поле "blocks" содержит некорректные записи',
    };
  }

  if (!isValidArray(rawData.students, isValidStudent)) {
    return {
      valid: false,
      error: 'Ошибка импорта: поле "students" отсутствует или содержит некорректные записи',
    };
  }

  if (!isValidArray(rawData.rooms, isValidRoom)) {
    return {
      valid: false,
      error: 'Ошибка импорта: поле "rooms" отсутствует или содержит некорректные записи',
    };
  }

  if (!isValidArray(rawData.requests, isValidRequest)) {
    return {
      valid: false,
      error: 'Ошибка импорта: поле "requests" отсутствует или содержит некорректные записи',
    };
  }

  if (rawData.payments !== undefined && !isValidArray(rawData.payments, isValidPayment)) {
    return {
      valid: false,
      error: 'Ошибка импорта: поле "payments" содержит некорректные записи',
    };
  }

  if (rawData.logs !== undefined && !isValidArray(rawData.logs, isValidAuditLog)) {
    return {
      valid: false,
      error: 'Ошибка импорта: поле "logs" содержит некорректные записи',
    };
  }

  if (rawData.users !== undefined && !isValidArray(rawData.users, isValidUser, true)) {
    return {
      valid: false,
      error: 'Ошибка импорта: поле "users" должно быть непустым списком корректных пользователей',
    };
  }

  if (rawData.announcements !== undefined && !isValidArray(rawData.announcements, isValidAnnouncement)) {
    return {
      valid: false,
      error: 'Ошибка импорта: поле "announcements" содержит некорректные записи',
    };
  }

  if (rawData.dutySchedule !== undefined && !isValidArray(rawData.dutySchedule, isValidDutySchedule)) {
    return {
      valid: false,
      error: 'Ошибка импорта: поле "dutySchedule" содержит некорректные записи',
    };
  }

  return {
    valid: true,
    data: {
      blocks: rawData.blocks,
      students: rawData.students,
      rooms: rawData.rooms,
      requests: rawData.requests,
      payments: rawData.payments,
      logs: rawData.logs,
      users: rawData.users,
      announcements: rawData.announcements,
      dutySchedule: rawData.dutySchedule,
    },
  };
};

const DormitoryContext = createContext<DormitoryContextType | undefined>(undefined);

export const isGenderCompatibleWithRoom = (
  studentGender: Student['gender'],
  roomGenderPreference: Room['genderPreference']
): boolean => {
  return roomGenderPreference === 'любой' || roomGenderPreference === studentGender;
};

export const getRoomOccupantsCount = (
  roomId: number,
  currentStudents: Student[],
  excludeStudentId?: number
): number => {
  return currentStudents.filter(
    s => s.roomId === roomId && s.status === 'Проживает' && s.id !== excludeStudentId
  ).length;
};

export interface RoomValidationResult {
  valid: boolean;
  error?: string;
}

export const validateRoomPayload = (
  roomData: Pick<
    Room,
    'roomNumber' | 'block' | 'floor' | 'capacity' | 'isServiceRoom' | 'serviceType' | 'isArchived'
  >,
  blocks: DormitoryBlock[]
): RoomValidationResult => {
  if (!roomData.roomNumber || !roomData.roomNumber.trim()) {
    return { valid: false, error: 'Укажите номер или название помещения' };
  }

  const targetBlock = blocks.find(b => b.name === roomData.block);
  if (!targetBlock) {
    return {
      valid: false,
      error: `Корпус «${roomData.block}» не найден в списке корпусов общежития`,
    };
  }

  if (!Number.isFinite(roomData.floor) || roomData.floor < 1) {
    return { valid: false, error: 'Номер этажа должен быть не меньше 1' };
  }

  if (roomData.floor > targetBlock.floorsCount) {
    return {
      valid: false,
      error: `Этаж ${roomData.floor} превышает настроенную этажность корпуса «${targetBlock.name}» (${targetBlock.floorsCount} эт.)`,
    };
  }

  if (!roomData.isServiceRoom) {
    if (roomData.floor < 2) {
      return {
        valid: false,
        error: '1-й этаж является строго служебным. Жилые комнаты начинаются со 2-го этажа.',
      };
    }

    if (!Number.isFinite(roomData.capacity) || roomData.capacity < 1) {
      return {
        valid: false,
        error: 'Вместимость жилой комнаты должна составлять минимум 1 место',
      };
    }
  } else {
    if (roomData.serviceType === 'commandant_office' && roomData.floor !== 1) {
      return {
        valid: false,
        error: 'Кабинет коменданта должен располагаться на 1-м служебном этаже рядом с главным входом',
      };
    }
  }

  return { valid: true };
};

export interface StudentRoomValidationResult {
  valid: boolean;
  error?: string;
  normalizedRoomId: number | null;
}

export interface StudentPayloadValidationResult {
  valid: boolean;
  error?: string;
  normalized?: {
    fullName: string;
    faculty: string;
    course: number;
    passportData: string;
    contacts: string;
  };
}

export const normalizePassportKey = (passport: string): string =>
  passport.trim().replace(/\s+/g, '').toLowerCase();

export const validateStudentPayload = (
  studentData: Pick<Student, 'fullName' | 'faculty' | 'course' | 'passportData' | 'contacts' | 'status' | 'gender'>,
  existingStudents: Student[],
  excludeStudentId?: number
): StudentPayloadValidationResult => {
  const fullName = typeof studentData.fullName === 'string' ? studentData.fullName.trim() : '';
  if (fullName.length < 2 || fullName.length > 200) {
    return { valid: false, error: 'ФИО студента должно содержать от 2 до 200 символов' };
  }

  const faculty = typeof studentData.faculty === 'string' ? studentData.faculty.trim() : '';
  if (!faculty || faculty.length > 150) {
    return { valid: false, error: 'Укажите корректный факультет студента' };
  }

  if (
    typeof studentData.course !== 'number' ||
    !Number.isInteger(studentData.course) ||
    studentData.course < 1 ||
    studentData.course > 6
  ) {
    return { valid: false, error: 'Курс обучения должен быть целым числом от 1 до 6' };
  }

  const passportData = typeof studentData.passportData === 'string' ? studentData.passportData.trim() : '';
  if (passportData.length < 4 || passportData.length > 40) {
    return { valid: false, error: 'Паспортные данные должны содержать от 4 до 40 символов' };
  }

  const normalizedPassport = normalizePassportKey(passportData);
  const duplicateStudent = existingStudents.find(
    s => s.id !== excludeStudentId && normalizePassportKey(s.passportData) === normalizedPassport
  );
  if (duplicateStudent) {
    return {
      valid: false,
      error: `Студент с такими паспортными данными уже зарегистрирован (${duplicateStudent.fullName})`,
    };
  }

  const contacts = typeof studentData.contacts === 'string' ? studentData.contacts.trim() : '';
  if (contacts.length > 100) {
    return { valid: false, error: 'Контактные данные не должны превышать 100 символов' };
  }

  if (!VALID_GENDERS.has(studentData.gender)) {
    return { valid: false, error: 'Указан некорректный пол студента' };
  }

  if (!VALID_STUDENT_STATUSES.has(studentData.status)) {
    return { valid: false, error: 'Указан некорректный статус проживания студента' };
  }

  return {
    valid: true,
    normalized: { fullName, faculty, course: studentData.course, passportData, contacts },
  };
};

export interface StatusTransitionValidationResult {
  valid: boolean;
  error?: string;
}

export const ALLOWED_REQUEST_TRANSITIONS: Record<ServiceRequest['status'], ReadonlySet<ServiceRequest['status']>> = {
  'Новая': new Set<ServiceRequest['status']>(['Новая', 'В работе', 'Выполнена', 'Отклонена']),
  'В работе': new Set<ServiceRequest['status']>(['В работе', 'Выполнена', 'Отклонена']),
  'Выполнена': new Set<ServiceRequest['status']>(['Выполнена']),
  'Отклонена': new Set<ServiceRequest['status']>(['Отклонена']),
};

export const validateRequestStatusTransition = (
  currentStatus: ServiceRequest['status'],
  nextStatus: ServiceRequest['status']
): StatusTransitionValidationResult => {
  if (!VALID_REQUEST_STATUSES.has(nextStatus)) {
    return { valid: false, error: 'Указан некорректный статус заявки' };
  }
  const allowed = ALLOWED_REQUEST_TRANSITIONS[currentStatus];
  if (!allowed || !allowed.has(nextStatus)) {
    return {
      valid: false,
      error: `Недопустимый переход статуса заявки: «${currentStatus}» → «${nextStatus}»`,
    };
  }
  return { valid: true };
};

export const ALLOWED_PAYMENT_TRANSITIONS: Record<Payment['status'], ReadonlySet<Payment['status']>> = {
  'Ожидает оплаты': new Set<Payment['status']>(['Ожидает оплаты', 'Оплачено', 'Задолженность']),
  'Задолженность': new Set<Payment['status']>(['Задолженность', 'Оплачено']),
  'Оплачено': new Set<Payment['status']>(['Оплачено']),
};

export const validatePaymentStatusTransition = (
  currentStatus: Payment['status'],
  nextStatus: Payment['status']
): StatusTransitionValidationResult => {
  if (!VALID_PAYMENT_STATUSES.has(nextStatus)) {
    return { valid: false, error: 'Указан некорректный статус платежа' };
  }
  const allowed = ALLOWED_PAYMENT_TRANSITIONS[currentStatus];
  if (!allowed || !allowed.has(nextStatus)) {
    return {
      valid: false,
      error:
        currentStatus === 'Оплачено'
          ? 'Нельзя изменить статус уже оплаченной квитанции'
          : `Недопустимый переход статуса квитанции: «${currentStatus}» → «${nextStatus}»`,
    };
  }
  return { valid: true };
};

export const validateStudentStatusAndRoom = (
  studentData: Pick<Student, 'status' | 'gender' | 'roomId'>,
  currentRooms: Room[],
  currentStudents: Student[],
  excludeStudentId?: number
): StudentRoomValidationResult => {
  if (studentData.status !== 'Проживает') {
    return { valid: true, normalizedRoomId: null };
  }

  if (studentData.roomId === null || studentData.roomId === undefined || !Number.isFinite(studentData.roomId)) {
    return {
      valid: false,
      error: 'Нельзя сохранить статус «Проживает» без назначения комнаты',
      normalizedRoomId: null,
    };
  }

  const targetRoom = currentRooms.find(r => r.id === studentData.roomId);
  if (!targetRoom) {
    return {
      valid: false,
      error: 'Нельзя назначить несуществующую комнату',
      normalizedRoomId: null,
    };
  }

  if (targetRoom.isArchived) {
    return {
      valid: false,
      error: `Комната «${targetRoom.roomNumber}» переведена в архив и закрыта для заселения`,
      normalizedRoomId: null,
    };
  }

  if (targetRoom.isServiceRoom || targetRoom.floor < 2) {
    return {
      valid: false,
      error: `Помещение «${targetRoom.roomNumber}» (этаж ${targetRoom.floor}) относится к служебной зоне 1 этажа — заселение разрешено только на этажи 2–N`,
      normalizedRoomId: null,
    };
  }

  if (!isGenderCompatibleWithRoom(studentData.gender, targetRoom.genderPreference)) {
    const roomGenderLabel = targetRoom.genderPreference === 'мужской' ? 'мужская' : 'женская';
    return {
      valid: false,
      error: `Комната № ${targetRoom.roomNumber} (${roomGenderLabel}) несовместима с полом студента (${studentData.gender})`,
      normalizedRoomId: null,
    };
  }

  const occupantsCount = getRoomOccupantsCount(targetRoom.id, currentStudents, excludeStudentId);
  if (occupantsCount >= targetRoom.capacity) {
    return {
      valid: false,
      error: `В комнате № ${targetRoom.roomNumber} нет свободных мест (занято ${occupantsCount} из ${targetRoom.capacity})`,
      normalizedRoomId: null,
    };
  }

  return { valid: true, normalizedRoomId: targetRoom.id };
};

export interface ServiceRequestValidationResult {
  valid: boolean;
  error?: string;
  student?: Student;
  room?: Room;
}

export const MAX_PAYMENT_AMOUNT_TJS = 1_000_000;

export const validateServiceRequestPayload = (
  reqData: Pick<ServiceRequest, 'studentId' | 'description'> &
    Partial<Pick<ServiceRequest, 'requestType' | 'priority'>>,
  currentStudents: Student[],
  currentRooms: Room[]
): ServiceRequestValidationResult => {
  const description = typeof reqData.description === 'string' ? reqData.description.trim() : '';
  if (description.length < 3) {
    return {
      valid: false,
      error: 'Невозможно создать заявку: описание проблемы должно содержать минимум 3 символа',
    };
  }
  if (description.length > 2000) {
    return {
      valid: false,
      error: 'Невозможно создать заявку: описание проблемы не должно превышать 2000 символов',
    };
  }

  if (reqData.requestType !== undefined && !VALID_REQUEST_TYPES.has(reqData.requestType)) {
    return {
      valid: false,
      error: 'Невозможно создать заявку: указана некорректная категория работ',
    };
  }

  if (reqData.priority !== undefined && !VALID_REQUEST_PRIORITIES.has(reqData.priority)) {
    return {
      valid: false,
      error: 'Невозможно создать заявку: указан некорректный уровень срочности',
    };
  }

  const student = currentStudents.find(s => s.id === reqData.studentId);
  if (!student) {
    return {
      valid: false,
      error: 'Невозможно создать заявку: указанный студент не найден в базе',
    };
  }

  if (student.status !== 'Проживает') {
    return {
      valid: false,
      error: `Невозможно создать заявку: студент ${student.fullName} имеет статус «${student.status}» (требуется «Проживает»)`,
    };
  }

  if (student.roomId === null || student.roomId === undefined || !Number.isFinite(student.roomId)) {
    return {
      valid: false,
      error: `Невозможно создать заявку: у студента ${student.fullName} не назначена комната проживания`,
    };
  }

  const room = currentRooms.find(r => r.id === student.roomId);
  if (!room) {
    return {
      valid: false,
      error: 'Невозможно создать заявку: назначенная студенту комната не найдена в номерном фонде',
    };
  }

  if (room.isServiceRoom || room.floor < 2) {
    return {
      valid: false,
      error: `Невозможно создать заявку: помещение «${room.roomNumber}» не является активной жилой комнатой`,
    };
  }

  return { valid: true, student, room };
};

export interface PaymentValidationResult {
  valid: boolean;
  error?: string;
  student?: Student;
  room?: Room;
  normalizedPeriod?: string;
  normalizedAmount?: number;
}

export const validatePaymentPayload = (
  paymentData: Pick<Payment, 'studentId' | 'amount' | 'period'>,
  currentStudents: Student[],
  currentRooms: Room[]
): PaymentValidationResult => {
  const normalizedPeriod = typeof paymentData.period === 'string' ? paymentData.period.trim() : '';
  if (normalizedPeriod.length < 2 || normalizedPeriod.length > 80) {
    return {
      valid: false,
      error: 'Невозможно создать платёж: укажите период оплаты (от 2 до 80 символов)',
    };
  }

  if (
    typeof paymentData.amount !== 'number' ||
    !Number.isFinite(paymentData.amount) ||
    paymentData.amount <= 0
  ) {
    return {
      valid: false,
      error: 'Невозможно создать платёж: сумма должна быть положительным конечным числом',
    };
  }

  if (paymentData.amount > MAX_PAYMENT_AMOUNT_TJS) {
    return {
      valid: false,
      error: `Невозможно создать платёж: сумма не может превышать ${MAX_PAYMENT_AMOUNT_TJS.toLocaleString('ru-RU')} TJS`,
    };
  }

  const student = currentStudents.find(s => s.id === paymentData.studentId);
  if (!student) {
    return {
      valid: false,
      error: 'Невозможно создать платёж: указанный студент не найден в базе',
    };
  }

  if (student.status !== 'Проживает') {
    return {
      valid: false,
      error: `Невозможно создать платёж: студент ${student.fullName} имеет статус «${student.status}» (требуется «Проживает»)`,
    };
  }

  if (student.roomId === null || student.roomId === undefined || !Number.isFinite(student.roomId)) {
    return {
      valid: false,
      error: `Невозможно создать платёж: у студента ${student.fullName} не назначена комната проживания`,
    };
  }

  const room = currentRooms.find(r => r.id === student.roomId);
  if (!room) {
    return {
      valid: false,
      error: 'Невозможно создать платёж: назначенная студенту комната не найдена в номерном фонде',
    };
  }

  if (room.isServiceRoom || room.floor < 2) {
    return {
      valid: false,
      error: `Невозможно создать платёж: помещение «${room.roomNumber}» является служебным и не предназначено для проживания`,
    };
  }

  return {
    valid: true,
    student,
    room,
    normalizedPeriod: paymentData.period.trim(),
    normalizedAmount: paymentData.amount,
  };
};

export const generateUniqueReceiptNumber = (
  id: number,
  usedReceipts: Set<string>,
  mode: 'single' | 'bulk'
): string => {
  if (mode === 'single') {
    for (let attempt = 0; attempt < 20; attempt++) {
      const randomCode = Math.floor(1000 + Math.random() * 9000);
      const candidate = `КВ-2026-${id}${randomCode.toString().slice(-2)}`;
      if (!usedReceipts.has(candidate)) {
        usedReceipts.add(candidate);
        return candidate;
      }
    }
    for (let suffix = 0; suffix < 100; suffix++) {
      const candidate = `КВ-2026-${id}${String(suffix).padStart(2, '0')}`;
      if (!usedReceipts.has(candidate)) {
        usedReceipts.add(candidate);
        return candidate;
      }
    }
    let extra = 1;
    while (usedReceipts.has(`КВ-2026-${id}-${extra}`)) {
      extra += 1;
    }
    const fallbackCandidate = `КВ-2026-${id}-${extra}`;
    usedReceipts.add(fallbackCandidate);
    return fallbackCandidate;
  }

  let seq = 3000 + id;
  while (usedReceipts.has(`КВ-2026-${String(seq)}`)) {
    seq += 1;
  }
  const bulkCandidate = `КВ-2026-${String(seq)}`;
  usedReceipts.add(bulkCandidate);
  return bulkCandidate;
};

export const recalculateFreeSpaces = (currentRooms: Room[], currentStudents: Student[]): Room[] => {
  return currentRooms.map(room => {
    if (room.isServiceRoom || room.isArchived) {
      return room.freeSpaces === 0 ? room : { ...room, freeSpaces: 0 };
    }
    const safeCapacity = Math.max(0, room.capacity);
    const occupantsCount = getRoomOccupantsCount(room.id, currentStudents);
    const nextFree = Math.min(safeCapacity, Math.max(0, safeCapacity - occupantsCount));
    return room.freeSpaces === nextFree ? room : { ...room, freeSpaces: nextFree };
  });
};

export interface LegacyMigrationResult {
  blocks: DormitoryBlock[];
  rooms: Room[];
  students: Student[];
  requests: ServiceRequest[];
  payments: Payment[];
  logs: AuditLog[];
  users: User[];
  announcements: Announcement[];
  dutySchedule: DutySchedule[];
  relocatedStudentsCount: number;
  archivedRoomsCount: number;
}

const inferBlockSuffix = (name: string): string => {
  const cleaned = name.replace(/\s+/g, '').trim();
  const lastChar = cleaned.charAt(cleaned.length - 1).toUpperCase();
  return lastChar || 'X';
};

/**
 * Неразрушающая миграция данных старой планировки (v5 и ранних бэкапов) на новую архитектуру:
 * 1) 1 этаж — строго служебный (включая кабинет коменданта, санузлы, тех. помещение);
 * 2) студенты, числившиеся на 1 этаже, переносятся в свободные жилые комнаты 2–N этажей;
 * 3) исторические комнаты 1 этажа и legacy-элементы (Лифтовой холл) архивируются (isArchived=true),
 *    не удаляются, чтобы сохранить ссылки в квитанциях, заявках и дежурствах;
 * 4) формируется справочник корпусов с настраиваемой этажностью.
 */
export function migrateLegacyDataset(input: {
  blocks?: DormitoryBlock[];
  rooms: Room[];
  students: Student[];
  requests: ServiceRequest[];
  payments?: Payment[];
  logs?: AuditLog[];
  users?: User[];
  announcements?: Announcement[];
  dutySchedule?: DutySchedule[];
}): LegacyMigrationResult {
  let nextBlockId = 1;
  const blockMap = new Map<string, DormitoryBlock>();

  const seedBlocks = input.blocks && input.blocks.length > 0 ? input.blocks : INITIAL_BLOCKS;
  for (const b of seedBlocks) {
    blockMap.set(b.name, { ...b, floorsCount: Math.max(2, b.floorsCount) });
    if (b.id >= nextBlockId) nextBlockId = b.id + 1;
  }

  for (const r of input.rooms) {
    const existing = blockMap.get(r.block);
    if (!existing) {
      const maxFloorInBlock = input.rooms
        .filter(rm => rm.block === r.block && !rm.isArchived)
        .reduce((acc, rm) => Math.max(acc, rm.floor), 4);
      blockMap.set(r.block, {
        id: nextBlockId++,
        code: `BLK${nextBlockId}`,
        name: r.block,
        roomSuffix: inferBlockSuffix(r.block),
        floorsCount: Math.max(2, maxFloorInBlock),
        livingRoomsPerFloor: 10,
        hasElevator: true,
        isActive: true,
      });
    } else if (!r.isArchived && r.floor > existing.floorsCount) {
      existing.floorsCount = r.floor;
    }
  }

  const blocks = Array.from(blockMap.values());
  const blockByName = new Map(blocks.map(b => [b.name, b]));

  let rooms: Room[] = input.rooms.map(r => {
    const blk = blockByName.get(r.block);
    const shouldArchiveLegacyFloor1Living = !r.isServiceRoom && r.floor === 1;
    const shouldArchiveLegacyArchitectural =
      Boolean(r.isServiceRoom) && (r.serviceType === 'elevator' || r.floor >= 2);

    const isArchived = Boolean(
      r.isArchived || shouldArchiveLegacyFloor1Living || shouldArchiveLegacyArchitectural
    );

    return {
      ...r,
      blockId: r.blockId ?? blk?.id,
      isArchived,
    };
  });

  let maxRoomId = rooms.reduce((m, r) => Math.max(m, r.id), 500);

  // Убедиться, что для каждого активного корпуса есть жилые этажи 2..N и набор служебных помещений 1 этажа
  for (const block of blocks) {
    if (!block.isActive) continue;

    // Если в новом или мигрированном корпусе нет ни одной жилой комнаты на 2..N, сгенерировать недостающие
    for (let floor = 2; floor <= block.floorsCount; floor++) {
      const hasLivingOnFloor = rooms.some(
        r => r.block === block.name && r.floor === floor && !r.isServiceRoom && !r.isArchived
      );
      if (!hasLivingOnFloor && (!input.blocks || input.rooms.some(r => r.block === block.name))) {
        const created = generateLivingRoomsForFloor(block, floor, maxRoomId + 1);
        maxRoomId += created.length;
        rooms.push(...created);
      }
    }

    const templateFirstFloor = createFirstFloorServiceRoomsForBlock(block, maxRoomId + 1);
    for (const tplRoom of templateFirstFloor) {
      const alreadyExists = rooms.some(
        r =>
          r.block === block.name &&
          r.floor === 1 &&
          r.isServiceRoom &&
          !r.isArchived &&
          r.serviceType === tplRoom.serviceType
      );
      if (!alreadyExists) {
        maxRoomId += 1;
        rooms.push({ ...tplRoom, id: maxRoomId });
      }
    }
  }

  // Перенос студентов, которые оказались на 1-м этаже или в архивной/служебной комнате
  const roomById = new Map(rooms.map(r => [r.id, r]));
  let relocatedStudentsCount = 0;

  const occupancy = new Map<number, number>();
  for (const r of rooms) occupancy.set(r.id, 0);
  for (const s of input.students) {
    if (s.status === 'Проживает' && s.roomId) {
      const rm = roomById.get(s.roomId);
      if (rm && !rm.isServiceRoom && !rm.isArchived && rm.floor >= 2) {
        occupancy.set(rm.id, (occupancy.get(rm.id) || 0) + 1);
      }
    }
  }

  const students: Student[] = input.students.map(s => {
    if (s.status !== 'Проживает' || !s.roomId) return s;
    const currentRoom = roomById.get(s.roomId);
    const needsRelocation =
      !currentRoom || currentRoom.isServiceRoom || currentRoom.isArchived || currentRoom.floor < 2;

    if (!needsRelocation) return s;

    const preferredBlock = currentRoom?.block;
    const candidateSort = (a: Room, b: Room) => {
      const aSameBlock = a.block === preferredBlock ? 0 : 1;
      const bSameBlock = b.block === preferredBlock ? 0 : 1;
      if (aSameBlock !== bSameBlock) return aSameBlock - bSameBlock;
      if (a.floor !== b.floor) return a.floor - b.floor;
      return a.roomNumber.localeCompare(b.roomNumber, 'ru');
    };

    const available = rooms
      .filter(
        r =>
          !r.isServiceRoom &&
          !r.isArchived &&
          r.floor >= 2 &&
          isGenderCompatibleWithRoom(s.gender, r.genderPreference) &&
          (occupancy.get(r.id) || 0) < r.capacity
      )
      .sort(candidateSort);

    let targetRoom = available[0];
    if (!targetRoom) {
      // Если все текущие комнаты заняты — расширяем целевой корпус на дополнительный жилой этаж безопасно
      const targetBlock = (preferredBlock ? blockByName.get(preferredBlock) : blocks[0]) || blocks[0];
      targetBlock.floorsCount += 1;
      const addedRooms = generateLivingRoomsForFloor(targetBlock, targetBlock.floorsCount, maxRoomId + 1);
      maxRoomId += addedRooms.length;
      rooms.push(...addedRooms);
      for (const nr of addedRooms) {
        roomById.set(nr.id, nr);
        occupancy.set(nr.id, 0);
      }
      targetRoom =
        addedRooms.find(r => isGenderCompatibleWithRoom(s.gender, r.genderPreference)) || addedRooms[0];
    }

    occupancy.set(targetRoom.id, (occupancy.get(targetRoom.id) || 0) + 1);
    relocatedStudentsCount += 1;
    return {
      ...s,
      roomId: targetRoom.id,
    };
  });

  rooms = recalculateFreeSpaces(rooms, students);

  const archivedRoomsCount = rooms.filter(r => r.isArchived).length;

  const dutySchedule: DutySchedule[] = (input.dutySchedule ?? INITIAL_DUTY_SCHEDULE).map(d => {
    const inferredDutyFloor =
      d.dutyFloor ?? (d.area.includes('1 этаж') ? 1 : d.floor);
    const isArchitecturalZone = d.area === 'Коридор и холл';
    return {
      ...d,
      residentFloor: d.residentFloor ?? d.floor,
      dutyBlock: d.dutyBlock ?? d.block,
      dutyFloor: inferredDutyFloor,
      dutyRoomId: isArchitecturalZone ? undefined : d.dutyRoomId,
      dutyTargetKind: isArchitecturalZone
        ? 'architectural_zone'
        : d.dutyTargetKind ?? (d.dutyRoomId ? 'service_room' : 'architectural_zone'),
    };
  });

  return {
    blocks,
    rooms,
    students,
    requests: input.requests,
    payments: input.payments ?? INITIAL_PAYMENTS,
    logs: input.logs ?? INITIAL_LOGS,
    users: input.users ?? INITIAL_USERS,
    announcements: input.announcements ?? INITIAL_ANNOUNCEMENTS,
    dutySchedule,
    relocatedStudentsCount,
    archivedRoomsCount,
  };
}

export interface LegacyRoomSnapshotEntry {
  blockCode: string;
  blockName: string;
  roomNumber: string;
  isServiceRoom: boolean;
  serviceType: ServiceRoomType | null;
}

export interface StudentRoomCompatLink {
  blockCode: string;
  roomNumber: string;
  blockName?: string;
  sourceRoomId: number;
}

export interface DutyRoomCompatLink {
  dutyBlockCode: string;
  dutyRoomNumber?: string;
  serviceType?: ServiceRoomType | null;
  sourceDutyRoomId?: number;
}

export interface RoomCompatibilityStore {
  studentLinks: Record<number, StudentRoomCompatLink>;
  dutyLinks: Record<number, DutyRoomCompatLink>;
}

const EMPTY_COMPAT_STORE: RoomCompatibilityStore = {
  studentLinks: {},
  dutyLinks: {},
};

const normalizeBlockCode = (code: string): string => code.trim().toUpperCase();
const normalizeRoomNumberKey = (roomNumber: string): string => roomNumber.trim().toLowerCase();
const makeCompositeRoomKey = (blockCode: string, roomNumber: string): string =>
  `${normalizeBlockCode(blockCode)}::${normalizeRoomNumberKey(roomNumber)}`;

export const inferDutyServiceTypeFromArea = (area: DutyArea): ServiceRoomType | null => {
  switch (area) {
    case 'Общая кухня (1 этаж)':
      return 'kitchen';
    case 'Читальный зал (1 этаж)':
      return 'study';
    case 'Прачечная (1 этаж)':
      return 'laundry';
    case 'Санузлы (1 этаж)':
      return 'restroom';
    case 'Техническое помещение (1 этаж)':
      return 'technical';
    default:
      return null;
  }
};

export const findServiceTypeForRoom = (
  room: Pick<Room, 'serviceTypeId' | 'serviceTypeCode' | 'serviceType'>,
  serviceTypes: readonly RoomServiceTypeDto[]
): RoomServiceTypeDto | null => {
  if (!Array.isArray(serviceTypes) || serviceTypes.length === 0) {
    return null;
  }

  if (room.serviceTypeId !== undefined && room.serviceTypeId !== null) {
    return serviceTypes.find(t => t.id === room.serviceTypeId) ?? null;
  }

  const rawCode = room.serviceTypeCode ?? room.serviceType;
  if (!rawCode || !rawCode.trim()) {
    return null;
  }

  const normalizedCode = rawCode.trim().toLowerCase();
  return serviceTypes.find(t => t.code.trim().toLowerCase() === normalizedCode) ?? null;
};

export const canServiceRoomBeAssignedForStudentDuty = (
  room: Pick<Room, 'isServiceRoom' | 'isArchived' | 'serviceTypeId' | 'serviceTypeCode' | 'serviceType'>,
  serviceTypes: readonly RoomServiceTypeDto[]
): boolean => {
  if (!room.isServiceRoom || room.isArchived) {
    return false;
  }
  const matchedType = findServiceTypeForRoom(room, serviceTypes);
  return Boolean(matchedType && matchedType.canBeAssignedForStudentDuty === true);
};

export const reconcileStudentsWithServerRooms = (params: {
  hasLoadedServerRooms: boolean;
  serverBlocks: readonly ApiDormitoryBlock[];
  serverRooms: readonly ApiRoom[];
  localStudents: readonly Student[];
  roomCompat: RoomCompatibilityStore;
  legacySnapshot: ReadonlyMap<number, LegacyRoomSnapshotEntry>;
}): { students: Student[]; unmatchedStudentIds: number[] } => {
  const {
    hasLoadedServerRooms,
    serverBlocks,
    serverRooms,
    localStudents,
    roomCompat,
    legacySnapshot,
  } = params;

  if (!hasLoadedServerRooms) {
    return {
      students: localStudents.map(s => (s.roomId != null ? { ...s, roomId: null } : s)),
      unmatchedStudentIds: [],
    };
  }

  const blockCodeById = new Map<number, string>();
  for (const blk of serverBlocks) {
    blockCodeById.set(blk.id, normalizeBlockCode(blk.code));
  }

  const activeLivingByCompositeKey = new Map<string, ApiRoom[]>();
  for (const r of serverRooms) {
    if (r.isArchived || r.isServiceRoom || r.floor < 2) continue;
    const blkCode = blockCodeById.get(r.blockId);
    if (!blkCode) continue;
    const key = makeCompositeRoomKey(blkCode, r.roomNumber);
    const bucket = activeLivingByCompositeKey.get(key);
    if (bucket) {
      bucket.push(r);
    } else {
      activeLivingByCompositeKey.set(key, [r]);
    }
  }

  const unmatchedStudentIds: number[] = [];
  const reconciled = localStudents.map(s => {
    if (s.status !== 'Проживает' || s.roomId === null || s.roomId === undefined || !Number.isFinite(s.roomId)) {
      return s.roomId != null ? { ...s, roomId: null } : s;
    }

    const compatEntry = roomCompat.studentLinks[s.id];
    let ref: { blockCode: string; roomNumber: string } | null = null;

    if (compatEntry && compatEntry.sourceRoomId === s.roomId) {
      ref = { blockCode: compatEntry.blockCode, roomNumber: compatEntry.roomNumber };
    } else {
      const legacyEntry = legacySnapshot.get(s.roomId);
      if (legacyEntry && !legacyEntry.isServiceRoom) {
        ref = { blockCode: legacyEntry.blockCode, roomNumber: legacyEntry.roomNumber };
      }
    }

    if (!ref) {
      unmatchedStudentIds.push(s.id);
      return { ...s, roomId: null };
    }

    const candidates = activeLivingByCompositeKey.get(makeCompositeRoomKey(ref.blockCode, ref.roomNumber)) ?? [];
    if (candidates.length !== 1) {
      unmatchedStudentIds.push(s.id);
      return { ...s, roomId: null };
    }

    const targetId = candidates[0].id;
    return s.roomId === targetId ? s : { ...s, roomId: targetId };
  });

  return { students: reconciled, unmatchedStudentIds };
};

const normalizeStudentStatusFromServer = (status: string): Student['status'] => {
  if (status === 'Ожидает заселения' || status === 'Выселен') {
    return status;
  }
  return 'Проживает';
};

const normalizeStudentNameTokens = (fullName: string): string[] =>
  fullName
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .split(/\s+/)
    .filter(Boolean);

export const areEquivalentStudentNames = (nameA: string, nameB: string): boolean => {
  const normA = nameA.trim().toLowerCase().replace(/ё/g, 'е');
  const normB = nameB.trim().toLowerCase().replace(/ё/g, 'е');
  if (!normA || !normB) {
    return false;
  }
  if (normA === normB) {
    return true;
  }

  const tokensA = Array.from(new Set(normalizeStudentNameTokens(nameA)));
  const tokensB = Array.from(new Set(normalizeStudentNameTokens(nameB)));
  if (tokensA.length < 2 || tokensB.length < 2) {
    return false;
  }

  const [shorter, longer] = tokensA.length <= tokensB.length ? [tokensA, tokensB] : [tokensB, tokensA];
  const longerSet = new Set(longer);
  return shorter.every(token => longerSet.has(token));
};

export const mergeLinkedServerStudent = (params: {
  reconciledStudents: Student[];
  serverStudentProfile: ServerStudentProfile | null;
  requests: ServiceRequest[];
  payments: Payment[];
}): {
  students: Student[];
  requests: ServiceRequest[];
  payments: Payment[];
} => {
  const { reconciledStudents, serverStudentProfile, requests, payments } = params;
  if (!serverStudentProfile) {
    return { students: reconciledStudents, requests, payments };
  }

  const linkedStudent: Student = {
    id: serverStudentProfile.id,
    fullName: serverStudentProfile.fullName,
    faculty: serverStudentProfile.faculty,
    course: serverStudentProfile.course,
    passportData: serverStudentProfile.passportData,
    contacts: serverStudentProfile.phone,
    status: normalizeStudentStatusFromServer(serverStudentProfile.status),
    settlementDate: serverStudentProfile.settlementDate,
    roomId: serverStudentProfile.roomId,
    gender: serverStudentProfile.gender === 'женский' ? 'женский' : 'мужской',
    avatar: serverStudentProfile.avatarUrl ?? undefined,
  };

  const replacedLegacyIds = new Set<number>();
  let inserted = false;
  const mergedStudents: Student[] = [];

  for (const s of reconciledStudents) {
    const matchesById = s.id === linkedStudent.id;
    const matchesByName = areEquivalentStudentNames(s.fullName, linkedStudent.fullName);

    if (matchesById || matchesByName) {
      if (!matchesById) {
        replacedLegacyIds.add(s.id);
      }
      if (!inserted) {
        mergedStudents.push(linkedStudent);
        inserted = true;
      }
      continue;
    }

    mergedStudents.push(s);
  }

  if (!inserted) {
    mergedStudents.unshift(linkedStudent);
  }

  if (replacedLegacyIds.size === 0) {
    return { students: mergedStudents, requests, payments };
  }

  const mappedRequests = requests.map(r =>
    replacedLegacyIds.has(r.studentId) && areEquivalentStudentNames(r.studentName, linkedStudent.fullName)
      ? { ...r, studentId: linkedStudent.id, studentName: linkedStudent.fullName }
      : r
  );

  const mappedPayments = payments.map(p =>
    replacedLegacyIds.has(p.studentId) && areEquivalentStudentNames(p.studentName, linkedStudent.fullName)
      ? { ...p, studentId: linkedStudent.id, studentName: linkedStudent.fullName }
      : p
  );

  return {
    students: mergedStudents,
    requests: mappedRequests,
    payments: mappedPayments,
  };
};

export const reconcileDutyScheduleWithServerRooms = (params: {
  hasLoadedServerRooms: boolean;
  serverBlocks: readonly ApiDormitoryBlock[];
  serverRooms: readonly ApiRoom[];
  serviceTypes: readonly RoomServiceTypeDto[];
  localDutySchedule: readonly DutySchedule[];
  roomCompat: RoomCompatibilityStore;
  legacySnapshot: ReadonlyMap<number, LegacyRoomSnapshotEntry>;
}): DutySchedule[] => {
  const {
    hasLoadedServerRooms,
    serverBlocks,
    serverRooms,
    serviceTypes,
    localDutySchedule,
    roomCompat,
    legacySnapshot,
  } = params;

  if (!hasLoadedServerRooms) {
    return localDutySchedule.map(d =>
      d.dutyRoomId !== undefined ? { ...d, dutyRoomId: undefined } : d
    );
  }

  const blockCodeById = new Map<number, string>();
  const blockByCode = new Map<string, ApiDormitoryBlock>();
  const blockCodeByName = new Map<string, string>();

  for (const blk of serverBlocks) {
    const normCode = normalizeBlockCode(blk.code);
    blockCodeById.set(blk.id, normCode);
    blockByCode.set(normCode, blk);
    blockCodeByName.set(blk.name.trim().toLowerCase(), normCode);
  }

  const activeServiceByCompositeKey = new Map<string, ApiRoom[]>();
  const activeServiceByBlockAndType = new Map<string, ApiRoom[]>();

  for (const r of serverRooms) {
    if (!canServiceRoomBeAssignedForStudentDuty(r, serviceTypes)) continue;
    const blkCode = blockCodeById.get(r.blockId);
    if (!blkCode) continue;

    const compKey = makeCompositeRoomKey(blkCode, r.roomNumber);
    const compBucket = activeServiceByCompositeKey.get(compKey);
    if (compBucket) {
      compBucket.push(r);
    } else {
      activeServiceByCompositeKey.set(compKey, [r]);
    }

    const matchedType = findServiceTypeForRoom(r, serviceTypes);
    const normalizedTypeCode = matchedType?.code.trim().toLowerCase();
    if (normalizedTypeCode) {
      const typeKey = `${blkCode}::${normalizedTypeCode}`;
      const typeBucket = activeServiceByBlockAndType.get(typeKey);
      if (typeBucket) {
        typeBucket.push(r);
      } else {
        activeServiceByBlockAndType.set(typeKey, [r]);
      }
    }
  }

  return localDutySchedule.map(d => {
    const isArchitecturalZone = d.dutyTargetKind === 'architectural_zone' || d.area === 'Коридор и холл';
    if (isArchitecturalZone || d.dutyRoomId == null) {
      return d.dutyRoomId !== undefined ? { ...d, dutyRoomId: undefined } : d;
    }

    const compatDuty = roomCompat.dutyLinks[d.id];
    let targetBlockCode: string | null = null;
    let targetRoomNumber: string | undefined;
    let targetServiceType: ServiceRoomType | null = null;

    if (compatDuty && compatDuty.sourceDutyRoomId === d.dutyRoomId) {
      targetBlockCode = compatDuty.dutyBlockCode;
      targetRoomNumber = compatDuty.dutyRoomNumber;
      targetServiceType = compatDuty.serviceType ?? null;
    } else {
      const legacyRef = legacySnapshot.get(d.dutyRoomId);
      if (legacyRef && legacyRef.isServiceRoom) {
        targetBlockCode = legacyRef.blockCode;
        targetRoomNumber = legacyRef.roomNumber;
        targetServiceType = legacyRef.serviceType;
      } else {
        const fallbackBlockName = (d.dutyBlock || d.block).trim().toLowerCase();
        targetBlockCode = blockCodeByName.get(fallbackBlockName) ?? null;
        targetServiceType = inferDutyServiceTypeFromArea(d.area);
      }
    }

    let matchedRoom: ApiRoom | undefined;
    if (targetBlockCode && targetRoomNumber) {
      const exactMatches =
        activeServiceByCompositeKey.get(makeCompositeRoomKey(targetBlockCode, targetRoomNumber)) ?? [];
      if (exactMatches.length === 1) {
        matchedRoom = exactMatches[0];
      }
    } else if (targetBlockCode && targetServiceType) {
      const typeMatches =
        activeServiceByBlockAndType.get(`${normalizeBlockCode(targetBlockCode)}::${targetServiceType}`) ?? [];
      if (typeMatches.length === 1) {
        matchedRoom = typeMatches[0];
      }
    }

    const resolvedDutyBlock =
      targetBlockCode && blockByCode.has(normalizeBlockCode(targetBlockCode))
        ? blockByCode.get(normalizeBlockCode(targetBlockCode))!.name
        : d.dutyBlock;

    return {
      ...d,
      dutyBlock: resolvedDutyBlock,
      dutyRoomId: matchedRoom?.id,
    };
  });
};

export const computeUpdatedRoomCompatAfterRoomMutation = (params: {
  prevCompat: RoomCompatibilityStore;
  existingRoom: Pick<
    Room,
    | 'id'
    | 'roomNumber'
    | 'blockId'
    | 'block'
    | 'isArchived'
    | 'isServiceRoom'
    | 'serviceType'
    | 'serviceTypeId'
    | 'serviceTypeCode'
  >;
  existingBlockCode: string;
  updatedDto: ApiRoom;
  nextBlockCode: string;
  reconciledStudents: readonly Student[];
  localStudents: readonly Student[];
  reconciledDuties: readonly DutySchedule[];
  localDuties: readonly DutySchedule[];
  currentRooms: readonly Room[];
  serverBlocks: readonly ApiDormitoryBlock[];
  legacySnapshot: ReadonlyMap<number, LegacyRoomSnapshotEntry>;
}): RoomCompatibilityStore => {
  const {
    prevCompat,
    existingRoom,
    existingBlockCode,
    updatedDto,
    nextBlockCode,
    reconciledStudents,
    localStudents,
    reconciledDuties,
    localDuties,
    currentRooms,
    serverBlocks,
    legacySnapshot,
  } = params;

  const locationChanged =
    normalizeRoomNumberKey(existingRoom.roomNumber) !== normalizeRoomNumberKey(updatedDto.roomNumber) ||
    existingRoom.roomNumber.trim() !== updatedDto.roomNumber.trim() ||
    existingRoom.blockId !== updatedDto.blockId;

  const serviceMetaChanged =
    Boolean(existingRoom.isServiceRoom) !== updatedDto.isServiceRoom ||
    (existingRoom.serviceTypeId ?? null) !== updatedDto.serviceTypeId ||
    (existingRoom.serviceTypeCode ?? null) !== updatedDto.serviceTypeCode;

  if (!locationChanged && !serviceMetaChanged) {
    return prevCompat;
  }

  const normOldBlockCode = normalizeBlockCode(existingBlockCode);
  const normOldRoomKey = normalizeRoomNumberKey(existingRoom.roomNumber);
  const normNextBlockCode = normalizeBlockCode(nextBlockCode);

  const blockCodeById = new Map<number, string>();
  const blockCodeByName = new Map<string, string>();
  for (const b of serverBlocks) {
    const code = normalizeBlockCode(b.code);
    blockCodeById.set(b.id, code);
    blockCodeByName.set(b.name.trim().toLowerCase(), code);
  }

  const resolveRoomBlockCode = (room: Pick<Room, 'blockId' | 'block'>): string => {
    if (room.blockId !== undefined && blockCodeById.has(room.blockId)) {
      return blockCodeById.get(room.blockId)!;
    }
    return blockCodeByName.get(room.block.trim().toLowerCase()) ?? normalizeBlockCode(inferBlockSuffix(room.block));
  };

  const hasActiveLivingAtOldKey = currentRooms.some(
    r =>
      r.id !== existingRoom.id &&
      !r.isArchived &&
      !r.isServiceRoom &&
      r.floor >= 2 &&
      resolveRoomBlockCode(r) === normOldBlockCode &&
      normalizeRoomNumberKey(r.roomNumber) === normOldRoomKey
  );

  const hasActiveServiceAtOldKey = currentRooms.some(
    r =>
      r.id !== existingRoom.id &&
      !r.isArchived &&
      r.isServiceRoom &&
      resolveRoomBlockCode(r) === normOldBlockCode &&
      normalizeRoomNumberKey(r.roomNumber) === normOldRoomKey
  );

  const rawStudentById = new Map(localStudents.map(s => [s.id, s]));
  const rawDutyById = new Map(localDuties.map(d => [d.id, d]));

  const affectedStudentIdSet = new Set<number>();
  for (const s of reconciledStudents) {
    if (s.status === 'Проживает' && s.roomId === existingRoom.id) {
      affectedStudentIdSet.add(s.id);
    }
  }

  if (existingRoom.isArchived && !existingRoom.isServiceRoom && !hasActiveLivingAtOldKey) {
    for (const rawStudent of localStudents) {
      if (rawStudent.status !== 'Проживает' || rawStudent.roomId == null) continue;
      const compatEntry = prevCompat.studentLinks[rawStudent.id];
      if (compatEntry && compatEntry.sourceRoomId === rawStudent.roomId) {
        if (
          normalizeBlockCode(compatEntry.blockCode) === normOldBlockCode &&
          normalizeRoomNumberKey(compatEntry.roomNumber) === normOldRoomKey
        ) {
          affectedStudentIdSet.add(rawStudent.id);
        }
      } else {
        const legacyRef = legacySnapshot.get(rawStudent.roomId);
        if (
          legacyRef &&
          !legacyRef.isServiceRoom &&
          normalizeBlockCode(legacyRef.blockCode) === normOldBlockCode &&
          normalizeRoomNumberKey(legacyRef.roomNumber) === normOldRoomKey
        ) {
          affectedStudentIdSet.add(rawStudent.id);
        }
      }
    }
  }

  const affectedDutyIdSet = new Set<number>();
  for (const d of reconciledDuties) {
    if (d.dutyTargetKind === 'architectural_zone' || d.area === 'Коридор и холл') continue;
    if (d.dutyRoomId === existingRoom.id) {
      affectedDutyIdSet.add(d.id);
    }
  }

  if (existingRoom.isArchived && existingRoom.isServiceRoom && !hasActiveServiceAtOldKey) {
    for (const rawDuty of localDuties) {
      if (
        rawDuty.dutyTargetKind === 'architectural_zone' ||
        rawDuty.area === 'Коридор и холл' ||
        rawDuty.dutyRoomId == null
      ) {
        continue;
      }
      const compatDuty = prevCompat.dutyLinks[rawDuty.id];
      if (compatDuty && compatDuty.sourceDutyRoomId === rawDuty.dutyRoomId) {
        if (
          compatDuty.dutyRoomNumber &&
          normalizeBlockCode(compatDuty.dutyBlockCode) === normOldBlockCode &&
          normalizeRoomNumberKey(compatDuty.dutyRoomNumber) === normOldRoomKey
        ) {
          affectedDutyIdSet.add(rawDuty.id);
        }
      } else {
        const legacyRef = legacySnapshot.get(rawDuty.dutyRoomId);
        if (
          legacyRef &&
          legacyRef.isServiceRoom &&
          normalizeBlockCode(legacyRef.blockCode) === normOldBlockCode &&
          normalizeRoomNumberKey(legacyRef.roomNumber) === normOldRoomKey
        ) {
          affectedDutyIdSet.add(rawDuty.id);
        }
      }
    }
  }

  const canUpdateStudents = !updatedDto.isServiceRoom && updatedDto.floor >= 2 && locationChanged;
  const canUpdateDuties = updatedDto.isServiceRoom && (locationChanged || serviceMetaChanged);

  if (
    (!canUpdateStudents || affectedStudentIdSet.size === 0) &&
    (!canUpdateDuties || affectedDutyIdSet.size === 0)
  ) {
    return prevCompat;
  }

  const nextStudentLinks = { ...prevCompat.studentLinks };
  if (canUpdateStudents) {
    for (const sid of affectedStudentIdSet) {
      const rawRoomId = rawStudentById.get(sid)?.roomId;
      nextStudentLinks[sid] = {
        blockCode: normNextBlockCode,
        roomNumber: updatedDto.roomNumber,
        blockName: updatedDto.block,
        sourceRoomId: typeof rawRoomId === 'number' ? rawRoomId : updatedDto.id,
      };
    }
  }

  const nextDutyLinks = { ...prevCompat.dutyLinks };
  if (canUpdateDuties) {
    for (const did of affectedDutyIdSet) {
      const rawDutyRoomId = rawDutyById.get(did)?.dutyRoomId;
      nextDutyLinks[did] = {
        dutyBlockCode: normNextBlockCode,
        dutyRoomNumber: updatedDto.roomNumber,
        serviceType: updatedDto.serviceType ?? null,
        sourceDutyRoomId: typeof rawDutyRoomId === 'number' ? rawDutyRoomId : updatedDto.id,
      };
    }
  }

  return {
    studentLinks: nextStudentLinks,
    dutyLinks: nextDutyLinks,
  };
};

const normalizeLivingGenderPreference = (
  value: string | null | undefined
): 'мужской' | 'женский' | 'любой' => {
  if (value === 'мужской' || value === 'женский' || value === 'любой') {
    return value;
  }
  return 'любой';
};

const normalizeLivingRoomType = (
  value: string | null | undefined
): 'Стандарт' | 'Комфорт' | 'Блочный' => {
  if (value === 'Стандарт' || value === 'Комфорт' || value === 'Блочный') {
    return value;
  }
  return 'Стандарт';
};

const generateUniqueBlockCode = (
  name: string,
  roomSuffix: string,
  existingBlocks: ReadonlyArray<{ code: string }>
): string => {
  const existingCodes = new Set(existingBlocks.map(b => normalizeBlockCode(b.code)));
  const translitMap: Record<string, string> = {
    А: 'A',
    Б: 'B',
    В: 'V',
    Г: 'G',
    Д: 'D',
    Е: 'E',
    Ж: 'ZH',
    З: 'Z',
    И: 'I',
    К: 'K',
    Л: 'L',
    М: 'M',
    Н: 'N',
    О: 'O',
    П: 'P',
    Р: 'R',
    С: 'S',
    Т: 'T',
    У: 'U',
    Ф: 'F',
    Х: 'H',
  };
  const suffixUpper = roomSuffix.trim().toUpperCase();
  const mappedSuffix = Array.from(suffixUpper)
    .map(ch => translitMap[ch] ?? ch)
    .join('')
    .replace(/[^A-Z0-9_-]/g, '');

  const base = mappedSuffix || `BLK_${name.trim().length}`;
  if (!existingCodes.has(base) && base.length <= 30) {
    return base;
  }

  let seq = existingBlocks.length + 1;
  while (existingCodes.has(`BLK${seq}`)) {
    seq += 1;
  }
  return `BLK${seq}`;
};

const buildLegacyRoomSnapshotMap = (
  legacyBlocks: DormitoryBlock[],
  legacyRooms: Room[]
): Map<number, LegacyRoomSnapshotEntry> => {
  const map = new Map<number, LegacyRoomSnapshotEntry>();
  const blockById = new Map<number, DormitoryBlock>();
  const blockByName = new Map<string, DormitoryBlock>();

  for (const b of INITIAL_BLOCKS) {
    blockById.set(b.id, b);
    blockByName.set(b.name.trim().toLowerCase(), b);
  }
  for (const b of legacyBlocks) {
    blockById.set(b.id, b);
    blockByName.set(b.name.trim().toLowerCase(), b);
  }

  const registerRooms = (list: Room[]) => {
    for (const r of list) {
      const matchedBlock =
        (r.blockId !== undefined ? blockById.get(r.blockId) : undefined) ??
        blockByName.get(r.block.trim().toLowerCase());
      const blockCode = matchedBlock?.code || inferBlockSuffix(r.block);
      map.set(r.id, {
        blockCode: normalizeBlockCode(blockCode),
        blockName: r.block,
        roomNumber: r.roomNumber,
        isServiceRoom: Boolean(r.isServiceRoom),
        serviceType: r.serviceType ?? null,
      });
    }
  };

  registerRooms(INITIAL_ROOMS);
  registerRooms(legacyRooms);
  return map;
};

const safeReadRoomCompatStore = (storage: StorageLike | null = getBrowserStorage()): RoomCompatibilityStore => {
  if (!storage) return { studentLinks: {}, dutyLinks: {} };
  try {
    const raw = storage.getItem(STORAGE_KEYS.roomCompat);
    if (!raw) return { studentLinks: {}, dutyLinks: {} };
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) return { studentLinks: {}, dutyLinks: {} };

    const studentLinks: Record<number, StudentRoomCompatLink> = {};
    if (isPlainObject(parsed.studentLinks)) {
      for (const [k, v] of Object.entries(parsed.studentLinks)) {
        const studentId = Number(k);
        if (
          Number.isFinite(studentId) &&
          isPlainObject(v) &&
          isNonEmptyString(v.blockCode) &&
          isNonEmptyString(v.roomNumber) &&
          isFiniteNumber(v.sourceRoomId)
        ) {
          studentLinks[studentId] = {
            blockCode: normalizeBlockCode(v.blockCode),
            roomNumber: v.roomNumber.trim(),
            blockName: isString(v.blockName) ? v.blockName : undefined,
            sourceRoomId: v.sourceRoomId,
          };
        }
      }
    }

    const dutyLinks: Record<number, DutyRoomCompatLink> = {};
    if (isPlainObject(parsed.dutyLinks)) {
      for (const [k, v] of Object.entries(parsed.dutyLinks)) {
        const dutyId = Number(k);
        if (Number.isFinite(dutyId) && isPlainObject(v) && isNonEmptyString(v.dutyBlockCode)) {
          dutyLinks[dutyId] = {
            dutyBlockCode: normalizeBlockCode(v.dutyBlockCode),
            dutyRoomNumber: isNonEmptyString(v.dutyRoomNumber) ? v.dutyRoomNumber.trim() : undefined,
            serviceType:
              v.serviceType === null
                ? null
                : isString(v.serviceType) && VALID_SERVICE_TYPES.has(v.serviceType)
                  ? (v.serviceType as ServiceRoomType)
                  : undefined,
            sourceDutyRoomId: isFiniteNumber(v.sourceDutyRoomId) ? v.sourceDutyRoomId : undefined,
          };
        }
      }
    }

    return { studentLinks, dutyLinks };
  } catch {
    return { studentLinks: {}, dutyLinks: {} };
  }
};

const SESSION_TAB_STORAGE_KEY = 'dormitory_ui_active_tab_v1';

const ALLOWED_TABS_BY_ROLE: Record<UserRole, readonly NavigationTab[]> = {
  Студент: ['home', 'student_portal', 'floormap', 'requests', 'billing', 'student_duties'],
  Комендант: [
    'home',
    'dashboard',
    'floormap',
    'students',
    'rooms',
    'requests',
    'billing',
    'student_duties',
    'audit',
  ],
  Администратор: [
    'home',
    'dashboard',
    'floormap',
    'students',
    'rooms',
    'requests',
    'billing',
    'users',
    'audit',
  ],
};

export function isNavigationTabAllowedForRole(tab: string, role: UserRole): tab is NavigationTab {
  return (ALLOWED_TABS_BY_ROLE[role] as readonly string[]).includes(tab);
}

function readInitialTabForRole(role: UserRole, isAuthenticated: boolean): NavigationTab {
  if (!isAuthenticated || typeof window === 'undefined') return 'home';
  try {
    const saved = window.sessionStorage.getItem(SESSION_TAB_STORAGE_KEY);
    if (saved && isNavigationTabAllowedForRole(saved, role)) {
      return saved;
    }
  } catch {
    // Ignore sessionStorage read errors
  }
  return 'home';
}

function persistSessionTab(tab: NavigationTab): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_TAB_STORAGE_KEY, tab);
  } catch {
    // Ignore sessionStorage write errors
  }
}

export const DormitoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const blockedOverwriteKeysRef = useRef<Set<StorageEntityKey>>(new Set());
  const corruptedBootNoticeRef = useRef<boolean>(false);
  const legacyMigrationNoticeRef = useRef<{ relocated: number; archived: number } | null>(null);
  const legacyRoomsSnapshotRef = useRef<Map<number, LegacyRoomSnapshotEntry>>(new Map());

  const bootState = useRef<{
    students: Student[];
    requests: ServiceRequest[];
    payments: Payment[];
    logs: AuditLog[];
    users: User[];
    announcements: Announcement[];
    dutySchedule: DutySchedule[];
    roomCompat: RoomCompatibilityStore;
  } | null>(null);

  if (!bootState.current) {
    const storage = getBrowserStorage();
    const hasV6Rooms = Boolean(storage?.getItem(STORAGE_KEYS.rooms));
    const hasV6Students = Boolean(storage?.getItem(STORAGE_KEYS.students));
    const hasV5Data = Boolean(
      storage?.getItem(`${LEGACY_V5_STORAGE_KEY}_rooms`) ||
        storage?.getItem(`${LEGACY_V5_STORAGE_KEY}_students`)
    );

    if (!hasV6Rooms && !hasV6Students && hasV5Data && storage) {
      const legacyStudents = safeReadStorageArray(
        `${LEGACY_V5_STORAGE_KEY}_students`,
        isValidStudent,
        INITIAL_STUDENTS,
        { storage }
      );
      const legacyRooms = safeReadStorageArray(
        `${LEGACY_V5_STORAGE_KEY}_rooms`,
        isValidRoom,
        INITIAL_ROOMS,
        { storage }
      );
      const legacyRequests = safeReadStorageArray(
        `${LEGACY_V5_STORAGE_KEY}_requests`,
        isValidRequest,
        INITIAL_REQUESTS,
        { storage }
      );
      const legacyPayments = safeReadStorageArray(
        `${LEGACY_V5_STORAGE_KEY}_payments`,
        isValidPayment,
        INITIAL_PAYMENTS,
        { storage }
      );
      const legacyLogs = safeReadStorageArray(
        `${LEGACY_V5_STORAGE_KEY}_logs`,
        isValidAuditLog,
        INITIAL_LOGS,
        { storage }
      );
      const legacyUsers = safeReadStorageArray(
        `${LEGACY_V5_STORAGE_KEY}_users`,
        isValidUser,
        INITIAL_USERS,
        { requireNonEmpty: true, storage }
      );
      const legacyAnnouncements = safeReadStorageArray(
        `${LEGACY_V5_STORAGE_KEY}_announcements`,
        isValidAnnouncement,
        INITIAL_ANNOUNCEMENTS,
        { storage }
      );
      const legacyDuties = safeReadStorageArray(
        `${LEGACY_V5_STORAGE_KEY}_duties`,
        isValidDutySchedule,
        INITIAL_DUTY_SCHEDULE,
        { storage }
      );

      const migrated = migrateLegacyDataset({
        rooms: legacyRooms.data,
        students: legacyStudents.data,
        requests: legacyRequests.data,
        payments: legacyPayments.data,
        logs: legacyLogs.data,
        users: legacyUsers.data,
        announcements: legacyAnnouncements.data,
        dutySchedule: legacyDuties.data,
      });

      legacyRoomsSnapshotRef.current = buildLegacyRoomSnapshotMap(migrated.blocks, migrated.rooms);
      legacyMigrationNoticeRef.current = {
        relocated: migrated.relocatedStudentsCount,
        archived: migrated.archivedRoomsCount,
      };

      bootState.current = {
        students: migrated.students,
        requests: migrated.requests,
        payments: migrated.payments,
        logs: [
          {
            id: Date.now(),
            timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
            username: 'system',
            role: 'Система',
            action: `Безопасная миграция данных v5 -> v6: перенесено студентов с 1 этажа: ${migrated.relocatedStudentsCount}, архивировано старых помещений: ${migrated.archivedRoomsCount}`,
            category: 'system',
          },
          ...migrated.logs,
        ],
        users: migrated.users,
        announcements: migrated.announcements,
        dutySchedule: migrated.dutySchedule,
        roomCompat: safeReadRoomCompatStore(storage),
      };
    } else {
      const readEntityOnBoot = <T,>(
        key: StorageEntityKey,
        validator: (item: unknown) => item is T,
        fallback: T[],
        requireNonEmpty = false,
        readOnly = false
      ): T[] => {
        const result = safeReadStorageArray(key, validator, fallback, { requireNonEmpty, storage });
        if (result.corrupted && !readOnly) {
          blockedOverwriteKeysRef.current.add(key);
          corruptedBootNoticeRef.current = true;
        }
        return result.data;
      };

      // Legacy blocks & rooms are read strictly read-only as a fallback snapshot for ID reconciliation.
      // They are NEVER overwritten or deleted.
      const legacySnapshotBlocks = readEntityOnBoot(
        STORAGE_KEYS.blocks,
        isValidBlock,
        INITIAL_BLOCKS,
        true,
        true
      );
      const legacySnapshotRooms = readEntityOnBoot(
        STORAGE_KEYS.rooms,
        isValidRoom,
        INITIAL_ROOMS,
        false,
        true
      );
      legacyRoomsSnapshotRef.current = buildLegacyRoomSnapshotMap(
        legacySnapshotBlocks,
        legacySnapshotRooms
      );

      const rawStudents = readEntityOnBoot(STORAGE_KEYS.students, isValidStudent, INITIAL_STUDENTS);
      const rawRequests = readEntityOnBoot(STORAGE_KEYS.requests, isValidRequest, INITIAL_REQUESTS);
      const rawPayments = readEntityOnBoot(STORAGE_KEYS.payments, isValidPayment, INITIAL_PAYMENTS);
      const rawLogs = readEntityOnBoot(STORAGE_KEYS.logs, isValidAuditLog, INITIAL_LOGS);
      const rawUsers = readEntityOnBoot(STORAGE_KEYS.users, isValidUser, INITIAL_USERS, true);
      const rawAnnouncements = readEntityOnBoot(
        STORAGE_KEYS.announcements,
        isValidAnnouncement,
        INITIAL_ANNOUNCEMENTS
      );
      const rawDuties = readEntityOnBoot(
        STORAGE_KEYS.duties,
        isValidDutySchedule,
        INITIAL_DUTY_SCHEDULE
      );

      bootState.current = {
        students: rawStudents,
        requests: rawRequests,
        payments: rawPayments,
        logs: rawLogs,
        users: rawUsers,
        announcements: rawAnnouncements,
        dutySchedule: rawDuties,
        roomCompat: safeReadRoomCompatStore(storage),
      };
    }
  }

  // Server-authoritative state (PostgreSQL via ASP.NET Core Web API)
  const [serverBlocks, setServerBlocks] = useState<ApiDormitoryBlock[]>([]);
  const [serverRooms, setServerRooms] = useState<ApiRoom[]>([]);
  const [serviceTypes, setServiceTypes] = useState<RoomServiceTypeDto[]>([]);
  const [isRoomsLoading, setIsRoomsLoading] = useState<boolean>(false);
  const [roomsError, setRoomsError] = useState<string | null>(null);
  const [roomsErrorStatus, setRoomsErrorStatus] = useState<number | null>(null);
  const [hasLoadedServerRooms, setHasLoadedServerRooms] = useState<boolean>(false);
  const [isMutatingRooms, setIsMutatingRooms] = useState<boolean>(false);
  const [serverStudentProfile, setServerStudentProfile] = useState<ServerStudentProfile | null>(null);

  // LocalStorage-backed state (temporary dual-source until remaining modules migrate)
  const [localStudents, setLocalStudents] = useState<Student[]>(() => bootState.current!.students);
  const [requests, setRequests] = useState<ServiceRequest[]>(() => bootState.current!.requests);
  const [payments, setPayments] = useState<Payment[]>(() => bootState.current!.payments);
  const [logs, setLogs] = useState<AuditLog[]>(() => bootState.current!.logs);
  const [allUsers, setAllUsers] = useState<User[]>(() => bootState.current!.users);
  const [announcements, setAnnouncements] = useState<Announcement[]>(
    () => bootState.current!.announcements
  );
  const [localDutySchedule, setLocalDutySchedule] = useState<DutySchedule[]>(
    () => bootState.current!.dutySchedule
  );
  const [roomCompat, setRoomCompat] = useState<RoomCompatibilityStore>(
    () => bootState.current!.roomCompat ?? EMPTY_COMPAT_STORE
  );

  const { user: authUser, status: authStatus, retrySessionCheck } = useAuth();
  const currentUser = useMemo<User>(() => {
    if (authUser) {
      return {
        id: authUser.id,
        username: authUser.email,
        fullName: authUser.fullName,
        role: authUser.uiRole,
        email: authUser.email,
        studentId: authUser.studentId ?? undefined,
      };
    }

    return {
      id: '',
      username: 'anonymous',
      fullName: 'Неавторизованный пользователь',
      role: 'Студент',
      email: '',
    };
  }, [authUser]);
  const activeRole: UserRole = currentUser.role;
  const [currentTab, setCurrentTabState] = useState<NavigationTab>(() =>
    readInitialTabForRole(activeRole, Boolean(authUser))
  );

  const setCurrentTab = useCallback(
    (tab: NavigationTab) => {
      const nextTab = isNavigationTabAllowedForRole(tab, activeRole) ? tab : 'home';
      setCurrentTabState(nextTab);
      if (authUser) {
        persistSessionTab(nextTab);
      }
    },
    [activeRole, authUser]
  );

  useEffect(() => {
    if (!authUser) return;
    if (!isNavigationTabAllowedForRole(currentTab, activeRole)) {
      setCurrentTabState('home');
      persistSessionTab('home');
      return;
    }
    persistSessionTab(currentTab);
  }, [activeRole, authUser, currentTab]);

  const [floorMapTarget, setFloorMapTarget] = useState<FloorMapTarget | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const isMountedRef = useRef<boolean>(true);
  const loadPromiseRef = useRef<Promise<boolean> | null>(null);
  const loadAbortControllerRef = useRef<AbortController | null>(null);

  // Reconcile localStudents against serverRooms strictly by (block.code, roomNumber).
  // Never match by roomNumber alone or raw local ID vs server ID.
  const studentReconciliation = useMemo(
    () =>
      reconcileStudentsWithServerRooms({
        hasLoadedServerRooms,
        serverBlocks,
        serverRooms,
        localStudents,
        roomCompat,
        legacySnapshot: legacyRoomsSnapshotRef.current,
      }),
    [hasLoadedServerRooms, serverBlocks, serverRooms, localStudents, roomCompat]
  );

  const mergedStudentView = useMemo(
    () =>
      mergeLinkedServerStudent({
        reconciledStudents: studentReconciliation.students,
        serverStudentProfile,
        requests,
        payments,
      }),
    [studentReconciliation.students, serverStudentProfile, requests, payments]
  );

  const students = mergedStudentView.students;
  const effectiveRequests = mergedStudentView.requests;
  const effectivePayments = mergedStudentView.payments;
  const unmatchedStudentsCount = studentReconciliation.unmatchedStudentIds.length;

  // Reconcile localDutySchedule against serverRooms safely using server serviceTypes.canBeAssignedForStudentDuty.
  const dutySchedule = useMemo(
    () =>
      reconcileDutyScheduleWithServerRooms({
        hasLoadedServerRooms,
        serverBlocks,
        serverRooms,
        serviceTypes,
        localDutySchedule,
        roomCompat,
        legacySnapshot: legacyRoomsSnapshotRef.current,
      }),
    [hasLoadedServerRooms, serverBlocks, serverRooms, serviceTypes, localDutySchedule, roomCompat]
  );

  // Project DormitoryBlock[] directly from Backend DTOs (read-only server aggregates preserved)
  const blocks = useMemo<DormitoryBlock[]>(() => {
    return serverBlocks.map(b => ({
      id: b.id,
      code: b.code,
      name: b.name,
      roomSuffix: b.roomSuffix,
      floorsCount: b.floorsCount,
      livingRoomsPerFloor: b.livingRoomsPerFloor,
      hasElevator: b.hasElevator,
      isActive: b.isActive,
      description: `1 этаж служебный (без жилых комнат), этажи 2–${b.floorsCount} жилые`,
      createdAt: b.createdAt,
      livingRoomsCount: b.livingRoomsCount,
      serviceRoomsCount: b.serviceRoomsCount,
      archivedRoomsCount: b.archivedRoomsCount,
      totalCapacity: b.totalCapacity,
      serverOccupiedSpaces: b.occupiedSpaces,
      serverFreeSpaces: b.freeSpaces,
    }));
  }, [serverBlocks]);

  // Project Room[] from Backend DTOs while keeping serverOccupiedSpaces/serverFreeSpaces strictly separated
  // from temporary localOccupiedSpaces computed from LocalStorage students.
  const rooms = useMemo<Room[]>(() => {
    const localOccupancyByRoomId = new Map<number, number>();
    for (const s of students) {
      if (s.status === 'Проживает' && s.roomId != null) {
        localOccupancyByRoomId.set(s.roomId, (localOccupancyByRoomId.get(s.roomId) ?? 0) + 1);
      }
    }

    return serverRooms.map(r => {
      const isLiving = !r.isServiceRoom && !r.isArchived && r.floor >= 2;
      const localOccupied = isLiving ? (localOccupancyByRoomId.get(r.id) ?? 0) : 0;
      const serverOccupied = r.occupiedSpaces;
      const effectiveOccupied = isLiving ? Math.max(serverOccupied, localOccupied) : 0;
      const safeCapacity = r.isServiceRoom ? 0 : Math.max(0, r.capacity);
      const effectiveFreeSpaces = isLiving
        ? Math.min(safeCapacity, Math.max(0, safeCapacity - effectiveOccupied))
        : 0;

      return {
        id: r.id,
        roomNumber: r.roomNumber,
        block: r.block,
        blockId: r.blockId,
        floor: r.floor,
        capacity: safeCapacity,
        freeSpaces: effectiveFreeSpaces,
        serverOccupiedSpaces: r.occupiedSpaces,
        serverFreeSpaces: r.freeSpaces,
        localOccupiedSpaces: localOccupied,
        genderPreference: r.isServiceRoom ? null : normalizeLivingGenderPreference(r.genderPreference),
        type: r.isServiceRoom ? null : normalizeLivingRoomType(r.type),
        hasBalcony: r.hasBalcony,
        notes: r.notes ?? undefined,
        isServiceRoom: r.isServiceRoom,
        serviceType: r.serviceType ?? null,
        serviceTypeId: r.serviceTypeId,
        serviceTypeCode: r.serviceTypeCode,
        serviceTypeName: r.serviceTypeName,
        equipment: r.equipment,
        equipmentItems: r.equipmentItems,
        operatingHours: r.operatingHours ?? undefined,
        statusNotes: r.statusNotes ?? undefined,
        isArchived: r.isArchived,
      };
    });
  }, [serverRooms, students]);

  const blocksRef = useRef<DormitoryBlock[]>(blocks);
  const serverBlocksRef = useRef<ApiDormitoryBlock[]>(serverBlocks);
  const studentsRef = useRef<Student[]>(students);
  const localStudentsRef = useRef<Student[]>(localStudents);
  const roomsRef = useRef<Room[]>(rooms);
  const requestsRef = useRef<ServiceRequest[]>(requests);
  const paymentsRef = useRef<Payment[]>(payments);
  const serviceTypesRef = useRef<RoomServiceTypeDto[]>(serviceTypes);
  const roomCompatRef = useRef<RoomCompatibilityStore>(roomCompat);
  const localDutyScheduleRef = useRef<DutySchedule[]>(localDutySchedule);
  const dutyScheduleRef = useRef<DutySchedule[]>(dutySchedule);

  useEffect(() => {
    blocksRef.current = blocks;
  }, [blocks]);

  useEffect(() => {
    serverBlocksRef.current = serverBlocks;
  }, [serverBlocks]);

  useEffect(() => {
    studentsRef.current = students;
  }, [students]);

  useEffect(() => {
    localStudentsRef.current = localStudents;
  }, [localStudents]);

  useEffect(() => {
    roomsRef.current = rooms;
  }, [rooms]);

  useEffect(() => {
    serviceTypesRef.current = serviceTypes;
  }, [serviceTypes]);

  useEffect(() => {
    roomCompatRef.current = roomCompat;
  }, [roomCompat]);

  useEffect(() => {
    localDutyScheduleRef.current = localDutySchedule;
  }, [localDutySchedule]);

  useEffect(() => {
    dutyScheduleRef.current = dutySchedule;
  }, [dutySchedule]);

  const commandantUser = allUsers.find(u => u.role === 'Комендант') || INITIAL_USERS[1];

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
  }, []);

  const clearToast = useCallback(() => {
    setToast(null);
  }, []);

  useEffect(() => {
    if (corruptedBootNoticeRef.current) {
      corruptedBootNoticeRef.current = false;
      showToast(
        'Обнаружены повреждённые данные в localStorage. Исходные записи сохранены в резервную копию, загружены безопасные данные.',
        'error'
      );
    } else if (legacyMigrationNoticeRef.current) {
      const info = legacyMigrationNoticeRef.current;
      legacyMigrationNoticeRef.current = null;
      showToast(
        `Выполнен переход на новую архитектуру этажей: перенесено с 1 этажа ${info.relocated} чел., архивировано ${info.archived} устаревших помещений.`,
        'info'
      );
    }
  }, [showToast]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setToast(curr => (curr?.id === toast.id ? null : curr));
    }, 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const persistEntitySafely = useCallback((key: StorageEntityKey, value: unknown) => {
    if (blockedOverwriteKeysRef.current.has(key)) {
      return;
    }
    const storage = getBrowserStorage();
    if (!storage) return;
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota failures
    }
  }, []);

  const allowEntityPersist = useCallback((key: StorageEntityKey) => {
    blockedOverwriteKeysRef.current.delete(key);
  }, []);

  // IMPORTANT: blocks & rooms are NO LONGER persisted to LocalStorage as authoritative sources.
  // Old STORAGE_KEYS.blocks / STORAGE_KEYS.rooms keys are left untouched.
  useEffect(() => {
    persistEntitySafely(STORAGE_KEYS.students, localStudents);
  }, [localStudents, persistEntitySafely]);

  useEffect(() => {
    persistEntitySafely(STORAGE_KEYS.roomCompat, roomCompat);
  }, [roomCompat, persistEntitySafely]);

  useEffect(() => {
    persistEntitySafely(STORAGE_KEYS.requests, requests);
  }, [requests, persistEntitySafely]);

  useEffect(() => {
    persistEntitySafely(STORAGE_KEYS.payments, payments);
  }, [payments, persistEntitySafely]);

  useEffect(() => {
    persistEntitySafely(STORAGE_KEYS.logs, logs);
  }, [logs, persistEntitySafely]);

  useEffect(() => {
    persistEntitySafely(STORAGE_KEYS.users, allUsers);
  }, [allUsers, persistEntitySafely]);

  useEffect(() => {
    persistEntitySafely(STORAGE_KEYS.announcements, announcements);
  }, [announcements, persistEntitySafely]);

  useEffect(() => {
    persistEntitySafely(STORAGE_KEYS.duties, localDutySchedule);
  }, [localDutySchedule, persistEntitySafely]);

  useEffect(() => {
    requestsRef.current = requests;
  }, [requests]);

  useEffect(() => {
    paymentsRef.current = payments;
  }, [payments]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      loadAbortControllerRef.current?.abort();
      loadAbortControllerRef.current = null;
      loadPromiseRef.current = null;
    };
  }, []);

  const reloadRoomsAndBlocks = useCallback(async (): Promise<boolean> => {
    if (authStatus !== 'authenticated' || !authUser) {
      return false;
    }

    if (loadPromiseRef.current) {
      return loadPromiseRef.current;
    }

    const controller = new AbortController();
    loadAbortControllerRef.current = controller;

    if (isMountedRef.current) {
      setIsRoomsLoading(true);
      setRoomsError(null);
      setRoomsErrorStatus(null);
    }

    const requestPromise = (async (): Promise<boolean> => {
      try {
        const [blockDtos, roomDtos, serviceTypeDtos] = await Promise.all([
          getBlocks(undefined, { signal: controller.signal }),
          getRooms(undefined, { signal: controller.signal }),
          getRoomServiceTypes({ signal: controller.signal }),
        ]);

        if (!isMountedRef.current || controller.signal.aborted) {
          return false;
        }

        setServerBlocks(blockDtos.map(mapBlockDtoToFrontend));
        setServerRooms(roomDtos.map(mapRoomDtoToFrontend));
        setServiceTypes(serviceTypeDtos);
        setHasLoadedServerRooms(true);
        setRoomsError(null);
        setRoomsErrorStatus(null);
        return true;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return false;
        }
        if (!isMountedRef.current || controller.signal.aborted) {
          return false;
        }

        if (error instanceof ApiClientError) {
          setRoomsErrorStatus(error.status);
          if (error.status === 401) {
            const msg = 'Сессия авторизации истекла. Выполните повторный вход.';
            setRoomsError(msg);
            showToast(msg, 'error');
            void retrySessionCheck();
            return false;
          }
          if (error.status === 403) {
            const msg = 'Недостаточно прав для загрузки корпусов и номерного фонда.';
            setRoomsError(msg);
            showToast(msg, 'error');
            return false;
          }
          setRoomsError(error.message || 'Не удалось загрузить корпуса и комнаты с сервера.');
          return false;
        }

        setRoomsErrorStatus(null);
        setRoomsError('Не удалось загрузить данные номерного фонда с сервера.');
        return false;
      } finally {
        if (loadAbortControllerRef.current === controller) {
          loadPromiseRef.current = null;
          loadAbortControllerRef.current = null;
        }
        if (isMountedRef.current && !controller.signal.aborted) {
          setIsRoomsLoading(false);
        }
      }
    })();

    loadPromiseRef.current = requestPromise;
    return requestPromise;
  }, [authStatus, authUser, retrySessionCheck, showToast]);

  useEffect(() => {
    if (authStatus === 'authenticated' && authUser) {
      void reloadRoomsAndBlocks();
      return () => {
        loadAbortControllerRef.current?.abort();
        loadAbortControllerRef.current = null;
        loadPromiseRef.current = null;
      };
    }

    loadAbortControllerRef.current?.abort();
    loadAbortControllerRef.current = null;
    loadPromiseRef.current = null;
    setServerBlocks([]);
    setServerRooms([]);
    setServiceTypes([]);
    setHasLoadedServerRooms(false);
    setRoomsError(null);
    setRoomsErrorStatus(null);
    setIsRoomsLoading(false);
  }, [authStatus, authUser, reloadRoomsAndBlocks]);

  useEffect(() => {
    if (authStatus !== 'authenticated' || !authUser || authUser.studentId == null) {
      setServerStudentProfile(null);
      return;
    }

    const controller = new AbortController();
    void (async () => {
      try {
        const profile = await fetchCurrentStudentProfile(controller.signal);
        if (isMountedRef.current && !controller.signal.aborted) {
          setServerStudentProfile(profile);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        if (isMountedRef.current && !controller.signal.aborted) {
          setServerStudentProfile(null);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [authStatus, authUser?.id, authUser?.studentId]);

  const refreshBlocksAndRoomsAfterMutation = useCallback(async (): Promise<boolean> => {
    const controller = new AbortController();
    const [blockDtos, roomDtos] = await Promise.all([
      getBlocks(undefined, { signal: controller.signal }),
      getRooms(undefined, { signal: controller.signal }),
    ]);

    if (!isMountedRef.current) {
      return false;
    }

    setServerBlocks(blockDtos.map(mapBlockDtoToFrontend));
    setServerRooms(roomDtos.map(mapRoomDtoToFrontend));
    setHasLoadedServerRooms(true);
    setRoomsError(null);
    setRoomsErrorStatus(null);
    return true;
  }, []);

  const handleRoomMutationError = useCallback(
    (error: unknown, fallbackMessage: string) => {
      if (error instanceof ApiClientError) {
        if (error.status === 401) {
          showToast('Сессия авторизации истекла. Требуется повторный вход.', 'error');
          void retrySessionCheck();
          return;
        }
        if (error.status === 403) {
          showToast('Недостаточно прав для изменения корпусов и номерного фонда.', 'error');
          return;
        }
        showToast(error.message || fallbackMessage, 'error');
        return;
      }
      showToast(fallbackMessage, 'error');
    },
    [retrySessionCheck, showToast]
  );

  const openFloorMapAt = useCallback((block: string, floor: number, roomId?: number) => {
    setFloorMapTarget({ block, floor, roomId });
    setCurrentTab('floormap');
  }, []);

  const clearFloorMapTarget = useCallback(() => {
    setFloorMapTarget(null);
  }, []);

  const logAction = (action: string, category: AuditLog['category']) => {
    const now = new Date();
    const timestamp = now.toISOString().replace('T', ' ').slice(0, 19);
    const newLog: AuditLog = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      timestamp,
      username: currentUser.username,
      role: activeRole,
      action,
      category,
    };
    allowEntityPersist(STORAGE_KEYS.logs);
    setLogs(prev => [newLog, ...prev]);
  };

  // Block & Floors Management (Backend API; state refreshed only after server confirmation)
  const addBlock = async (input: {
    name: string;
    code?: string;
    roomSuffix?: string;
    floorsCount: number;
    livingRoomsPerFloor?: number;
    hasElevator?: boolean;
    description?: string;
  }): Promise<DormitoryBlock | null> => {
    if (authStatus !== 'authenticated' || !authUser) {
      showToast('Требуется авторизация для создания корпуса', 'error');
      return null;
    }

    const trimmedName = input.name.trim();
    if (!trimmedName) {
      showToast('Укажите название нового корпуса', 'error');
      return null;
    }

    const currentBlocks = serverBlocksRef.current;
    if (currentBlocks.some(b => b.name.toLowerCase() === trimmedName.toLowerCase())) {
      showToast(`Корпус с названием «${trimmedName}» уже существует`, 'error');
      return null;
    }

    const floorsCount = Math.floor(input.floorsCount);
    if (!Number.isFinite(floorsCount) || floorsCount < 2) {
      showToast('Корпус должен иметь минимум 2 этажа (1-й служебный и жилые 2+)', 'error');
      return null;
    }

    const livingRoomsPerFloor = Math.max(1, Math.min(20, Math.floor(input.livingRoomsPerFloor ?? 10)));
    const rawSuffix = (input.roomSuffix || inferBlockSuffix(trimmedName)).trim().toUpperCase().slice(0, 10);
    const roomSuffix = rawSuffix || 'X';
    const code = (
      input.code?.trim() || generateUniqueBlockCode(trimmedName, roomSuffix, currentBlocks)
    )
      .toUpperCase()
      .slice(0, 30);

    setIsMutatingRooms(true);
    try {
      const createdDto = await createBlockApi({
        code,
        name: trimmedName,
        roomSuffix,
        floorsCount,
        livingRoomsPerFloor,
        hasElevator: input.hasElevator ?? true,
      });

      await refreshBlocksAndRoomsAfterMutation();

      logAction(
        `Добавлен корпус «${createdDto.name}» (${createdDto.floorsCount} эт.) на сервере`,
        'rooms'
      );
      showToast(`Корпус «${createdDto.name}» добавлен (${createdDto.floorsCount} эт., 1-й этаж служебный)`);

      return {
        id: createdDto.id,
        code: createdDto.code,
        name: createdDto.name,
        roomSuffix: createdDto.roomSuffix,
        floorsCount: createdDto.floorsCount,
        livingRoomsPerFloor: createdDto.livingRoomsPerFloor,
        hasElevator: createdDto.hasElevator,
        isActive: createdDto.isActive,
        description:
          input.description?.trim() ||
          `1 этаж служебный (без жилых комнат), этажи 2–${createdDto.floorsCount} жилые`,
        createdAt: createdDto.createdAt,
        livingRoomsCount: createdDto.livingRoomsCount,
        serviceRoomsCount: createdDto.serviceRoomsCount,
        archivedRoomsCount: createdDto.archivedRoomsCount,
        totalCapacity: createdDto.totalCapacity,
        serverOccupiedSpaces: createdDto.occupiedSpaces,
        serverFreeSpaces: createdDto.freeSpaces,
      };
    } catch (error) {
      handleRoomMutationError(error, 'Не удалось создать корпус на сервере');
      return null;
    } finally {
      if (isMountedRef.current) {
        setIsMutatingRooms(false);
      }
    }
  };

  const updateBlockStructure = async (
    blockId: number,
    updates: {
      floorsCount: number;
      livingRoomsPerFloor?: number;
      hasElevator?: boolean;
      name?: string;
      roomSuffix?: string;
      description?: string;
    }
  ): Promise<boolean> => {
    if (authStatus !== 'authenticated' || !authUser) {
      showToast('Требуется авторизация для обновления корпуса', 'error');
      return false;
    }

    const currentBlocks = serverBlocksRef.current;
    const targetBlock = currentBlocks.find(b => b.id === blockId);
    if (!targetBlock) {
      showToast('Корпус не найден', 'error');
      return false;
    }

    const nextFloorsCount = Math.floor(updates.floorsCount);
    if (!Number.isFinite(nextFloorsCount) || nextFloorsCount < 2) {
      showToast('Нельзя задать менее 2 этажей (1-й этаж всегда служебный)', 'error');
      return false;
    }

    const currentRooms = roomsRef.current;
    const currentStudents = studentsRef.current;
    const settledRoomIds = new Set(
      currentStudents
        .filter(s => s.status === 'Проживает' && s.roomId != null)
        .map(s => s.roomId as number)
    );

    const occupiedFloorsAbove = currentRooms
      .filter(
        r =>
          (r.blockId === targetBlock.id || r.block === targetBlock.name) &&
          !r.isArchived &&
          r.floor > nextFloorsCount &&
          settledRoomIds.has(r.id)
      )
      .map(r => r.floor);

    if (occupiedFloorsAbove.length > 0) {
      const maxOccupied = Math.max(...occupiedFloorsAbove);
      showToast(
        `Нельзя сократить этажность до ${nextFloorsCount}: на ${maxOccupied}-м этаже проживают студенты`,
        'error'
      );
      return false;
    }

    const nextName = updates.name?.trim() || targetBlock.name;
    const nextSuffix = updates.roomSuffix?.trim() || targetBlock.roomSuffix;
    const nextLivingPerFloor = Math.max(
      1,
      Math.min(20, Math.floor(updates.livingRoomsPerFloor ?? targetBlock.livingRoomsPerFloor))
    );

    setIsMutatingRooms(true);
    try {
      const updatedDto = await updateBlockApi(blockId, {
        name: nextName,
        roomSuffix: nextSuffix,
        floorsCount: nextFloorsCount,
        livingRoomsPerFloor: nextLivingPerFloor,
        hasElevator: updates.hasElevator ?? targetBlock.hasElevator,
      });

      if (updatedDto.name !== targetBlock.name) {
        const blockCode = normalizeBlockCode(updatedDto.code);
        allowEntityPersist(STORAGE_KEYS.roomCompat);
        setRoomCompat(prev => {
          let changed = false;
          const nextStudentLinks: Record<number, StudentRoomCompatLink> = {};
          for (const [sidStr, link] of Object.entries(prev.studentLinks)) {
            const sid = Number(sidStr);
            if (normalizeBlockCode(link.blockCode) === blockCode && link.blockName !== updatedDto.name) {
              changed = true;
              nextStudentLinks[sid] = { ...link, blockName: updatedDto.name };
            } else {
              nextStudentLinks[sid] = link;
            }
          }
          if (!changed) return prev;
          const next = { ...prev, studentLinks: nextStudentLinks };
          roomCompatRef.current = next;
          return next;
        });

        allowEntityPersist(STORAGE_KEYS.duties);
        setLocalDutySchedule(prev => {
          let changed = false;
          const nextDuties = prev.map(d => {
            const updateResidentBlock = d.block === targetBlock.name;
            const updateDutyBlock = d.dutyBlock === targetBlock.name;
            if (!updateResidentBlock && !updateDutyBlock) return d;
            changed = true;
            return {
              ...d,
              block: updateResidentBlock ? updatedDto.name : d.block,
              dutyBlock: updateDutyBlock ? updatedDto.name : d.dutyBlock,
            };
          });
          if (changed) {
            localDutyScheduleRef.current = nextDuties;
            return nextDuties;
          }
          return prev;
        });
      }

      await refreshBlocksAndRoomsAfterMutation();

      logAction(
        `Обновлена структура корпуса «${updatedDto.name}»: ${updatedDto.floorsCount} этажей`,
        'rooms'
      );
      showToast(`Этажность корпуса «${updatedDto.name}» обновлена (${updatedDto.floorsCount} эт.)`);
      return true;
    } catch (error) {
      handleRoomMutationError(error, 'Не удалось обновить структуру корпуса');
      return false;
    } finally {
      if (isMountedRef.current) {
        setIsMutatingRooms(false);
      }
    }
  };

  const archiveBlock = async (blockId: number): Promise<boolean> => {
    if (authStatus !== 'authenticated' || !authUser) {
      showToast('Требуется авторизация для архивирования корпуса', 'error');
      return false;
    }

    const targetBlock = serverBlocksRef.current.find(b => b.id === blockId);
    if (!targetBlock) {
      showToast('Корпус не найден', 'error');
      return false;
    }

    const blockRoomIds = new Set(
      roomsRef.current.filter(r => r.blockId === blockId || r.block === targetBlock.name).map(r => r.id)
    );
    const activeOccupants = studentsRef.current.filter(
      s => s.status === 'Проживает' && s.roomId != null && blockRoomIds.has(s.roomId)
    );
    if (activeOccupants.length > 0) {
      showToast(
        `Нельзя архивировать корпус «${targetBlock.name}», пока в его комнатах проживает ${activeOccupants.length} чел.`,
        'error'
      );
      return false;
    }

    setIsMutatingRooms(true);
    try {
      const archivedDto = await archiveBlockApi(blockId);
      await refreshBlocksAndRoomsAfterMutation();
      logAction(`Корпус «${archivedDto.name}» переведён в архив`, 'rooms');
      showToast(`Корпус «${archivedDto.name}» архивирован`, 'info');
      return true;
    } catch (error) {
      handleRoomMutationError(error, 'Не удалось архивировать корпус');
      return false;
    } finally {
      if (isMountedRef.current) {
        setIsMutatingRooms(false);
      }
    }
  };

  const restoreBlock = async (blockId: number): Promise<boolean> => {
    if (authStatus !== 'authenticated' || !authUser) {
      showToast('Требуется авторизация для восстановления корпуса', 'error');
      return false;
    }

    setIsMutatingRooms(true);
    try {
      const restoredDto = await restoreBlockApi(blockId);
      await refreshBlocksAndRoomsAfterMutation();
      logAction(`Корпус «${restoredDto.name}» восстановлен из архива`, 'rooms');
      showToast(`Корпус «${restoredDto.name}» восстановлен`);
      return true;
    } catch (error) {
      handleRoomMutationError(error, 'Не удалось восстановить корпус');
      return false;
    } finally {
      if (isMountedRef.current) {
        setIsMutatingRooms(false);
      }
    }
  };

  // Student CRUD (LocalStorage; links reconciled safely by blockCode + roomNumber)
  const updateStudentCompatLink = useCallback(
    (studentId: number, roomId: number | null) => {
      allowEntityPersist(STORAGE_KEYS.roomCompat);
      if (roomId === null) {
        setRoomCompat(prev => {
          if (!(studentId in prev.studentLinks)) return prev;
          const nextStudentLinks = { ...prev.studentLinks };
          delete nextStudentLinks[studentId];
          const next = { ...prev, studentLinks: nextStudentLinks };
          roomCompatRef.current = next;
          return next;
        });
        return;
      }

      const targetRoom = roomsRef.current.find(r => r.id === roomId);
      if (!targetRoom) return;
      const targetBlock =
        serverBlocksRef.current.find(b => b.id === targetRoom.blockId) ??
        serverBlocksRef.current.find(b => b.name === targetRoom.block);
      const blockCode = normalizeBlockCode(targetBlock?.code || inferBlockSuffix(targetRoom.block));

      setRoomCompat(prev => {
        const next: RoomCompatibilityStore = {
          ...prev,
          studentLinks: {
            ...prev.studentLinks,
            [studentId]: {
              blockCode,
              roomNumber: targetRoom.roomNumber,
              blockName: targetRoom.block,
              sourceRoomId: targetRoom.id,
            },
          },
        };
        roomCompatRef.current = next;
        return next;
      });
    },
    [allowEntityPersist]
  );

  const addStudent = (studentData: Omit<Student, 'id'>): Student | null => {
    const currentStudents = studentsRef.current;
    const currentRawStudents = localStudentsRef.current;
    const currentRooms = roomsRef.current;

    const payloadValidation = validateStudentPayload(studentData, currentRawStudents);
    if (!payloadValidation.valid || !payloadValidation.normalized) {
      showToast(payloadValidation.error || 'Невозможно добавить студента: проверьте заполненные поля', 'error');
      return null;
    }

    const validation = validateStudentStatusAndRoom(studentData, currentRooms, currentStudents);
    if (!validation.valid) {
      showToast(validation.error || 'Невозможно добавить студента: некорректные параметры комнаты', 'error');
      return null;
    }

    const newId = currentRawStudents.length > 0 ? Math.max(...currentRawStudents.map(s => s.id)) + 1 : 101;
    const newStudent: Student = {
      ...studentData,
      ...payloadValidation.normalized,
      id: newId,
      roomId: validation.normalizedRoomId,
      settlementDate:
        studentData.status === 'Проживает'
          ? studentData.settlementDate || new Date().toISOString().split('T')[0]
          : null,
    };

    updateStudentCompatLink(newId, validation.normalizedRoomId);
    const nextLocalStudents = [newStudent, ...currentRawStudents];
    localStudentsRef.current = nextLocalStudents;
    allowEntityPersist(STORAGE_KEYS.students);
    setLocalStudents(nextLocalStudents);

    logAction(`Добавлен студент: ${newStudent.fullName} (${newStudent.faculty})`, 'students');
    showToast(`Студент ${newStudent.fullName} добавлен в реестр`);
    return newStudent;
  };

  const updateStudent = (updatedStudent: Student): boolean => {
    const currentStudents = studentsRef.current;
    const currentRawStudents = localStudentsRef.current;
    const currentRooms = roomsRef.current;

    const existing = currentRawStudents.find(s => s.id === updatedStudent.id);
    if (!existing) {
      showToast('Студент не найден в реестре', 'error');
      return false;
    }

    const payloadValidation = validateStudentPayload(
      updatedStudent,
      currentRawStudents,
      updatedStudent.id
    );
    if (!payloadValidation.valid || !payloadValidation.normalized) {
      showToast(payloadValidation.error || 'Невозможно сохранить изменения: проверьте заполненные поля', 'error');
      return false;
    }

    const validation = validateStudentStatusAndRoom(
      updatedStudent,
      currentRooms,
      currentStudents,
      updatedStudent.id
    );
    if (!validation.valid) {
      showToast(validation.error || 'Невозможно сохранить изменения: некорректные параметры комнаты', 'error');
      return false;
    }

    const normalized: Student = {
      ...updatedStudent,
      ...payloadValidation.normalized,
      roomId: validation.normalizedRoomId,
      settlementDate:
        updatedStudent.status === 'Проживает'
          ? updatedStudent.settlementDate || existing.settlementDate || new Date().toISOString().split('T')[0]
          : updatedStudent.status === 'Ожидает заселения'
            ? null
            : updatedStudent.settlementDate ?? existing.settlementDate ?? null,
    };

    updateStudentCompatLink(normalized.id, validation.normalizedRoomId);
    const nextLocalStudents = currentRawStudents.map(s => (s.id === normalized.id ? normalized : s));
    localStudentsRef.current = nextLocalStudents;
    allowEntityPersist(STORAGE_KEYS.students);
    setLocalStudents(nextLocalStudents);

    logAction(`Обновлены данные студента: ${normalized.fullName}`, 'students');
    showToast(`Данные студента ${normalized.fullName} обновлены`);
    return true;
  };

  const deleteStudent = (id: number) => {
    const currentRawStudents = localStudentsRef.current;
    const student = currentRawStudents.find(s => s.id === id);
    if (!student) return;

    updateStudentCompatLink(id, null);
    const nextLocalStudents = currentRawStudents.filter(s => s.id !== id);
    localStudentsRef.current = nextLocalStudents;
    allowEntityPersist(STORAGE_KEYS.students);
    setLocalStudents(nextLocalStudents);

    logAction(`Удален студент: ${student.fullName}`, 'students');
    showToast(`Запись о студенте ${student.fullName} удалена`, 'info');
  };

  const settleStudent = (studentId: number, roomId: number, date?: string): boolean => {
    const currentStudents = studentsRef.current;
    const currentRawStudents = localStudentsRef.current;
    const currentRooms = roomsRef.current;

    const targetRoom = currentRooms.find(r => r.id === roomId);
    const targetStudent = currentStudents.find(s => s.id === studentId);
    if (!targetRoom || !targetStudent) {
      showToast('Студент или выбранная комната не найдены', 'error');
      return false;
    }

    if (targetStudent.status === 'Проживает' && targetStudent.roomId === roomId) {
      showToast(`Студент ${targetStudent.fullName} уже проживает в комнате № ${targetRoom.roomNumber}`, 'error');
      return false;
    }

    const validation = validateStudentStatusAndRoom(
      { status: 'Проживает', gender: targetStudent.gender, roomId },
      currentRooms,
      currentStudents,
      studentId
    );
    if (!validation.valid) {
      showToast(validation.error || 'Не удалось выполнить заселение', 'error');
      return false;
    }

    const settlementDate = date || new Date().toISOString().split('T')[0];
    updateStudentCompatLink(studentId, targetRoom.id);

    const nextLocalStudents = currentRawStudents.map(s => {
      if (s.id === studentId) {
        return { ...s, roomId: targetRoom.id, status: 'Проживает' as const, settlementDate };
      }
      return s;
    });

    localStudentsRef.current = nextLocalStudents;
    allowEntityPersist(STORAGE_KEYS.students);
    setLocalStudents(nextLocalStudents);

    logAction(
      `Заселение студента ${targetStudent.fullName} в комн. ${targetRoom.roomNumber} (${targetRoom.block})`,
      'students'
    );
    showToast(`${targetStudent.fullName} заселен(а) в комнату № ${targetRoom.roomNumber}`);
    return true;
  };

  const evictStudent = (studentId: number) => {
    const currentStudents = studentsRef.current;
    const currentRawStudents = localStudentsRef.current;
    const currentRooms = roomsRef.current;

    const reconciledStudent = currentStudents.find(s => s.id === studentId);
    const rawStudent = currentRawStudents.find(s => s.id === studentId);
    if (!reconciledStudent || !rawStudent) return;
    if (rawStudent.status === 'Выселен' && rawStudent.roomId === null) return;

    const oldRoom = currentRooms.find(r => r.id === reconciledStudent.roomId);
    const roomStr = oldRoom ? oldRoom.roomNumber : 'комнаты';

    updateStudentCompatLink(studentId, null);
    const nextLocalStudents = currentRawStudents.map(s => {
      if (s.id === studentId) {
        return { ...s, roomId: null, status: 'Выселен' as const };
      }
      return s;
    });

    localStudentsRef.current = nextLocalStudents;
    allowEntityPersist(STORAGE_KEYS.students);
    setLocalStudents(nextLocalStudents);

    logAction(`Выселение студента ${reconciledStudent.fullName} из комн. ${roomStr}`, 'students');
    showToast(`${reconciledStudent.fullName} выселен(а) из комнаты № ${roomStr}`, 'info');
  };

  // Room CRUD (Backend API; state refreshed only after server confirmation)
  const addRoom = async (roomData: Omit<Room, 'id' | 'freeSpaces'>): Promise<Room | null> => {
    if (authStatus !== 'authenticated' || !authUser) {
      showToast('Требуется авторизация для добавления помещения', 'error');
      return null;
    }

    const currentRooms = roomsRef.current;
    const currentBlocks = blocksRef.current;

    const validation = validateRoomPayload(roomData, currentBlocks);
    if (!validation.valid) {
      showToast(validation.error || 'Некорректные параметры помещения', 'error');
      return null;
    }

    const duplicate = currentRooms.some(
      r =>
        !r.isArchived &&
        r.block === roomData.block &&
        r.roomNumber.trim().toLowerCase() === roomData.roomNumber.trim().toLowerCase()
    );
    if (duplicate) {
      showToast(`Помещение «${roomData.roomNumber}» уже существует в ${roomData.block}`, 'error');
      return null;
    }

    const blockObj =
      (roomData.blockId !== undefined
        ? currentBlocks.find(b => b.id === roomData.blockId)
        : undefined) ?? currentBlocks.find(b => b.name === roomData.block);

    if (!blockObj) {
      showToast(`Корпус «${roomData.block}» не найден`, 'error');
      return null;
    }

    const resolvedServiceTypeId = roomData.isServiceRoom
      ? roomData.serviceTypeId ??
        resolveServiceTypeId(serviceTypesRef.current, roomData.serviceType ?? roomData.serviceTypeCode)
      : null;

    if (roomData.isServiceRoom && !resolvedServiceTypeId) {
      showToast('Не удалось определить тип служебного помещения', 'error');
      return null;
    }

    const payload = mapRoomInputToCreateRequest({
      blockId: blockObj.id,
      roomNumber: roomData.roomNumber,
      floor: roomData.floor,
      isServiceRoom: Boolean(roomData.isServiceRoom),
      capacity: roomData.isServiceRoom ? 0 : Math.max(1, roomData.capacity),
      genderPreference: roomData.genderPreference,
      type: roomData.type,
      hasBalcony: roomData.hasBalcony,
      notes: roomData.notes,
      serviceTypeId: resolvedServiceTypeId,
      operatingHours: roomData.operatingHours,
      statusNotes: roomData.statusNotes,
      equipmentItems: roomData.equipmentItems,
      equipment: roomData.equipmentItems === undefined ? roomData.equipment : undefined,
    });

    setIsMutatingRooms(true);
    try {
      const createdDto = await createRoomApi(payload);
      await refreshBlocksAndRoomsAfterMutation();

      const mapped = mapRoomDtoToFrontend(createdDto);
      logAction(
        `Добавлено помещение ${mapped.roomNumber} (${mapped.block}, этаж ${mapped.floor})`,
        'rooms'
      );
      showToast(`Помещение № ${mapped.roomNumber} добавлено в фонд`);

      return {
        id: mapped.id,
        roomNumber: mapped.roomNumber,
        block: mapped.block,
        blockId: mapped.blockId,
        floor: mapped.floor,
        capacity: mapped.capacity,
        freeSpaces: mapped.freeSpaces,
        serverOccupiedSpaces: mapped.occupiedSpaces,
        serverFreeSpaces: mapped.freeSpaces,
        localOccupiedSpaces: 0,
        genderPreference: mapped.isServiceRoom ? null : normalizeLivingGenderPreference(mapped.genderPreference),
        type: mapped.isServiceRoom ? null : normalizeLivingRoomType(mapped.type),
        hasBalcony: mapped.hasBalcony,
        notes: mapped.notes ?? undefined,
        isServiceRoom: mapped.isServiceRoom,
        serviceType: mapped.serviceType ?? null,
        serviceTypeId: mapped.serviceTypeId,
        serviceTypeCode: mapped.serviceTypeCode,
        serviceTypeName: mapped.serviceTypeName,
        equipment: mapped.equipment,
        equipmentItems: mapped.equipmentItems,
        operatingHours: mapped.operatingHours ?? undefined,
        statusNotes: mapped.statusNotes ?? undefined,
        isArchived: mapped.isArchived,
      };
    } catch (error) {
      handleRoomMutationError(error, 'Не удалось добавить помещение на сервере');
      return null;
    } finally {
      if (isMountedRef.current) {
        setIsMutatingRooms(false);
      }
    }
  };

  const updateRoom = async (updatedRoom: Room): Promise<boolean> => {
    if (authStatus !== 'authenticated' || !authUser) {
      showToast('Требуется авторизация для обновления помещения', 'error');
      return false;
    }

    const currentRooms = roomsRef.current;
    const currentStudents = studentsRef.current;
    const currentBlocks = blocksRef.current;

    const existing = currentRooms.find(r => r.id === updatedRoom.id);
    if (!existing) {
      showToast('Комната не найдена в номерном фонде', 'error');
      return false;
    }

    const validation = validateRoomPayload(updatedRoom, currentBlocks);
    if (!validation.valid) {
      showToast(validation.error || 'Некорректные параметры помещения', 'error');
      return false;
    }

    const occupants = currentStudents.filter(s => s.roomId === updatedRoom.id && s.status === 'Проживает');
    const occupantsCount = occupants.length;

    if (updatedRoom.isServiceRoom && occupantsCount > 0) {
      showToast(
        `В комнате № ${updatedRoom.roomNumber} сейчас проживает ${occupantsCount} чел. Нельзя перевести её в служебную.`,
        'error'
      );
      return false;
    }

    if (!updatedRoom.isServiceRoom) {
      if (updatedRoom.capacity < occupantsCount) {
        showToast(
          `В комнате сейчас проживает ${occupantsCount} чел. Нельзя уменьшить вместимость ниже этого числа.`,
          'error'
        );
        return false;
      }

      if (updatedRoom.genderPreference && updatedRoom.genderPreference !== 'любой') {
        const incompatibleStudent = occupants.find(
          s => !isGenderCompatibleWithRoom(s.gender, updatedRoom.genderPreference)
        );
        if (incompatibleStudent) {
          showToast(
            `В комнате № ${updatedRoom.roomNumber} проживает студент другого пола (${incompatibleStudent.fullName}). Сначала переселите жильцов.`,
            'error'
          );
          return false;
        }
      }
    }

    const targetBlock =
      currentBlocks.find(b => b.name === updatedRoom.block) ??
      (updatedRoom.blockId !== undefined
        ? currentBlocks.find(b => b.id === updatedRoom.blockId)
        : undefined);

    if (!targetBlock) {
      showToast(`Корпус «${updatedRoom.block}» не найден`, 'error');
      return false;
    }

    const resolvedServiceTypeId = updatedRoom.isServiceRoom
      ? updatedRoom.serviceTypeId ??
        resolveServiceTypeId(
          serviceTypesRef.current,
          updatedRoom.serviceType ?? updatedRoom.serviceTypeCode
        )
      : null;

    if (updatedRoom.isServiceRoom && !resolvedServiceTypeId) {
      showToast('Не удалось определить тип служебного помещения', 'error');
      return false;
    }

    const payload = mapRoomInputToUpdateRequest({
      blockId: targetBlock.id,
      roomNumber: updatedRoom.roomNumber,
      floor: updatedRoom.floor,
      isServiceRoom: Boolean(updatedRoom.isServiceRoom),
      capacity: updatedRoom.isServiceRoom ? 0 : Math.max(1, updatedRoom.capacity),
      genderPreference: updatedRoom.genderPreference,
      type: updatedRoom.type,
      hasBalcony: updatedRoom.hasBalcony,
      notes: updatedRoom.notes,
      serviceTypeId: resolvedServiceTypeId,
      operatingHours: updatedRoom.operatingHours,
      statusNotes: updatedRoom.statusNotes,
      equipmentItems: updatedRoom.equipmentItems,
      equipment: updatedRoom.equipmentItems === undefined ? updatedRoom.equipment : undefined,
    });

    setIsMutatingRooms(true);
    try {
      const existingBlock =
        (existing.blockId !== undefined
          ? serverBlocksRef.current.find(b => b.id === existing.blockId)
          : undefined) ?? serverBlocksRef.current.find(b => b.name === existing.block);
      const existingBlockCode = normalizeBlockCode(existingBlock?.code || inferBlockSuffix(existing.block));
      const nextBlockCode = normalizeBlockCode(targetBlock.code);

      const updatedDto = await updateRoomApi(updatedRoom.id, payload);
      const mappedUpdatedDto = mapRoomDtoToFrontend(updatedDto);

      const nextCompat = computeUpdatedRoomCompatAfterRoomMutation({
        prevCompat: roomCompatRef.current,
        existingRoom: existing,
        existingBlockCode,
        updatedDto: mappedUpdatedDto,
        nextBlockCode,
        reconciledStudents: currentStudents,
        localStudents: localStudentsRef.current,
        reconciledDuties: dutyScheduleRef.current,
        localDuties: localDutyScheduleRef.current,
        currentRooms,
        serverBlocks: serverBlocksRef.current,
        legacySnapshot: legacyRoomsSnapshotRef.current,
      });

      if (nextCompat !== roomCompatRef.current) {
        roomCompatRef.current = nextCompat;
        allowEntityPersist(STORAGE_KEYS.roomCompat);
        setRoomCompat(nextCompat);
      }

      await refreshBlocksAndRoomsAfterMutation();
      logAction(`Обновлены параметры помещения ${updatedDto.roomNumber}`, 'rooms');
      showToast(`Параметры помещения «${updatedDto.roomNumber}» сохранены`);
      return true;
    } catch (error) {
      handleRoomMutationError(error, 'Не удалось сохранить параметры помещения на сервере');
      return false;
    } finally {
      if (isMountedRef.current) {
        setIsMutatingRooms(false);
      }
    }
  };

  const archiveRoom = async (id: number): Promise<boolean> => {
    if (authStatus !== 'authenticated' || !authUser) {
      showToast('Требуется авторизация для архивирования помещения', 'error');
      return false;
    }

    const room = roomsRef.current.find(r => r.id === id);
    if (!room) {
      showToast('Помещение не найдено в номерном фонде', 'error');
      return false;
    }

    if (room.serviceType === 'commandant_office') {
      showToast('Кабинет коменданта на 1-м этаже нельзя архивировать', 'error');
      return false;
    }

    const occupants = studentsRef.current.filter(s => s.roomId === id && s.status === 'Проживает');
    if (occupants.length > 0) {
      showToast(`В комнате № ${room.roomNumber} проживает ${occupants.length} чел. Сначала выселите жильцов.`, 'error');
      return false;
    }

    setIsMutatingRooms(true);
    try {
      const archivedDto = await archiveRoomApi(id);
      await refreshBlocksAndRoomsAfterMutation();
      logAction(`Помещение ${archivedDto.roomNumber} переведено в архив`, 'rooms');
      showToast(`Помещение «${archivedDto.roomNumber}» архивировано с сохранением истории`, 'info');
      return true;
    } catch (error) {
      handleRoomMutationError(error, 'Не удалось архивировать помещение');
      return false;
    } finally {
      if (isMountedRef.current) {
        setIsMutatingRooms(false);
      }
    }
  };

  const restoreRoom = async (id: number): Promise<boolean> => {
    if (authStatus !== 'authenticated' || !authUser) {
      showToast('Требуется авторизация для восстановления помещения', 'error');
      return false;
    }

    setIsMutatingRooms(true);
    try {
      const restoredDto = await restoreRoomApi(id);
      await refreshBlocksAndRoomsAfterMutation();
      logAction(`Помещение ${restoredDto.roomNumber} восстановлено из архива`, 'rooms');
      showToast(`Помещение «${restoredDto.roomNumber}» восстановлено`);
      return true;
    } catch (error) {
      handleRoomMutationError(error, 'Не удалось восстановить помещение');
      return false;
    } finally {
      if (isMountedRef.current) {
        setIsMutatingRooms(false);
      }
    }
  };

  // Compatibility alias: Backend rooms are archived rather than physically deleted
  const deleteRoom = async (id: number): Promise<boolean> => {
    return archiveRoom(id);
  };

  // Requests
  const createRequest = (
    reqData: Omit<ServiceRequest, 'id' | 'createdAt' | 'status'>
  ): ServiceRequest | null => {
    const currentStudents = studentsRef.current;
    const currentRooms = roomsRef.current;
    const currentRequests = requestsRef.current;

    const validation = validateServiceRequestPayload(reqData, currentStudents, currentRooms);
    if (!validation.valid || !validation.student || !validation.room) {
      showToast(validation.error || 'Невозможно создать сервисную заявку', 'error');
      return null;
    }

    const { student, room } = validation;
    const newId = currentRequests.length > 0 ? Math.max(...currentRequests.map(r => r.id)) + 1 : 1;
    const now = new Date();
    const createdAt = now.toISOString().replace('T', ' ').slice(0, 16);
    const newRequest: ServiceRequest = {
      ...reqData,
      id: newId,
      createdAt,
      status: 'Новая',
      description: reqData.description.trim(),
      studentId: student.id,
      studentName: student.fullName,
      roomNumber: room.roomNumber,
    };

    const nextRequests = [newRequest, ...currentRequests];
    requestsRef.current = nextRequests;
    allowEntityPersist(STORAGE_KEYS.requests);
    setRequests(nextRequests);
    logAction(`Создана заявка #${newId} [${newRequest.requestType}] комната ${newRequest.roomNumber}`, 'requests');
    showToast(`Заявка #${newId} отправлена в диспетчерскую службу`);
    return newRequest;
  };

  const updateRequestStatus = (
    requestId: number,
    status: ServiceRequest['status'],
    assignedUser?: string,
    resolutionNote?: string
  ): boolean => {
    const existing = requestsRef.current.find(req => req.id === requestId);
    if (!existing) {
      showToast(`Заявка #${requestId} не найдена`, 'error');
      return false;
    }

    const transition = validateRequestStatusTransition(existing.status, status);
    if (!transition.valid) {
      showToast(transition.error || 'Недопустимое изменение статуса заявки', 'error');
      return false;
    }

    if (resolutionNote !== undefined && resolutionNote.trim().length > 1000) {
      showToast('Комментарий к выполнению заявки не должен превышать 1000 символов', 'error');
      return false;
    }

    const nextRequests = requestsRef.current.map(req => {
      if (req.id === requestId) {
        return {
          ...req,
          status,
          assignedUser: assignedUser !== undefined ? assignedUser.trim() || 'Не назначен' : req.assignedUser,
          resolutionNote: resolutionNote !== undefined ? resolutionNote.trim() : req.resolutionNote,
          completedAt:
            status === 'Выполнена'
              ? req.completedAt || new Date().toISOString().replace('T', ' ').slice(0, 16)
              : req.completedAt,
        };
      }
      return req;
    });
    requestsRef.current = nextRequests;
    allowEntityPersist(STORAGE_KEYS.requests);
    setRequests(nextRequests);
    logAction(`Статус заявки #${requestId} изменен на «${status}»`, 'requests');
    showToast(`Заявка #${requestId}: статус обновлен на «${status}»`);
    return true;
  };

  // Payments
  const addPayment = (paymentData: Omit<Payment, 'id' | 'receiptNumber'>): Payment | null => {
    const currentStudents = studentsRef.current;
    const currentRooms = roomsRef.current;
    const currentPayments = paymentsRef.current;

    const validation = validatePaymentPayload(paymentData, currentStudents, currentRooms);
    if (
      !validation.valid ||
      !validation.student ||
      !validation.room ||
      !validation.normalizedPeriod ||
      validation.normalizedAmount === undefined
    ) {
      showToast(validation.error || 'Невозможно создать платёж', 'error');
      return null;
    }

    if (!VALID_PAYMENT_STATUSES.has(paymentData.status)) {
      showToast('Невозможно создать платёж: указан некорректный статус платежа', 'error');
      return null;
    }

    if (paymentData.paymentMethod !== undefined && !VALID_PAYMENT_METHODS.has(paymentData.paymentMethod)) {
      showToast('Невозможно создать платёж: указан некорректный способ оплаты', 'error');
      return null;
    }

    const { student, room, normalizedPeriod, normalizedAmount } = validation;
    const duplicateBill = currentPayments.find(
      p =>
        p.studentId === student.id &&
        p.period.trim().toLowerCase() === normalizedPeriod.toLowerCase()
    );
    if (duplicateBill) {
      showToast(
        `Для студента ${student.fullName} уже существует квитанция за период «${normalizedPeriod}» (${duplicateBill.receiptNumber})`,
        'error'
      );
      return null;
    }

    const usedIds = new Set(currentPayments.map(p => p.id));
    let newId = currentPayments.reduce((max, p) => (p.id > max ? p.id : max), 0) + 1;
    while (usedIds.has(newId)) {
      newId += 1;
    }
    const usedReceipts = new Set(currentPayments.map(p => p.receiptNumber.trim()));
    const receiptNumber = generateUniqueReceiptNumber(newId, usedReceipts, 'single');

    const newPayment: Payment = {
      ...paymentData,
      id: newId,
      receiptNumber,
      studentId: student.id,
      studentName: student.fullName,
      roomNumber: room.roomNumber,
      period: normalizedPeriod,
      amount: normalizedAmount,
    };

    const nextPayments = [newPayment, ...currentPayments];
    paymentsRef.current = nextPayments;
    allowEntityPersist(STORAGE_KEYS.payments);
    setPayments(nextPayments);
    logAction(
      `Зарегистрирован платеж: ${newPayment.receiptNumber} (${newPayment.studentName}, ${newPayment.amount} TJS)`,
      'payments'
    );
    showToast(`Квитанция ${newPayment.receiptNumber} для ${newPayment.studentName} создана`);
    return newPayment;
  };

  const updatePaymentStatus = (
    paymentId: number,
    status: Payment['status'],
    paymentMethod?: Payment['paymentMethod']
  ): boolean => {
    if (!VALID_PAYMENT_STATUSES.has(status)) {
      showToast('Невозможно обновить платёж: указан некорректный статус', 'error');
      return false;
    }

    if (paymentMethod !== undefined && !VALID_PAYMENT_METHODS.has(paymentMethod)) {
      showToast('Невозможно обновить платёж: указан некорректный способ оплаты', 'error');
      return false;
    }

    const currentPayments = paymentsRef.current;
    const existing = currentPayments.find(p => p.id === paymentId);
    if (!existing) {
      showToast(`Квитанция #${paymentId} не найдена`, 'error');
      return false;
    }

    if (existing.status === 'Оплачено' && status === 'Оплачено') {
      showToast(`Квитанция ${existing.receiptNumber} уже оплачена`, 'error');
      return false;
    }

    const transition = validatePaymentStatusTransition(existing.status, status);
    if (!transition.valid) {
      showToast(transition.error || 'Недопустимое изменение статуса квитанции', 'error');
      return false;
    }

    const resolvedMethod: Payment['paymentMethod'] | undefined =
      paymentMethod !== undefined
        ? paymentMethod
        : status === 'Оплачено'
          ? existing.paymentMethod && VALID_PAYMENT_METHODS.has(existing.paymentMethod)
            ? existing.paymentMethod
            : 'Онлайн'
          : existing.paymentMethod;

    const nextPayments = currentPayments.map(p =>
      p.id === paymentId ? { ...p, status, paymentMethod: resolvedMethod } : p
    );

    paymentsRef.current = nextPayments;
    allowEntityPersist(STORAGE_KEYS.payments);
    setPayments(nextPayments);
    logAction(`Статус квитанции #${paymentId} изменен на «${status}»`, 'payments');
    showToast(`Квитанция #${paymentId}: статус «${status}»`);
    return true;
  };

  const generateMonthlyBills = (period: string, amount: number = 3500): number => {
    if (typeof period !== 'string' || period.trim().length < 2 || period.trim().length > 80) {
      showToast('Невозможно начислить счета: укажите период оплаты (от 2 до 80 символов)', 'error');
      return 0;
    }

    if (
      typeof amount !== 'number' ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > MAX_PAYMENT_AMOUNT_TJS
    ) {
      showToast(
        `Невозможно начислить счета: сумма тарифа должна быть от 1 до ${MAX_PAYMENT_AMOUNT_TJS.toLocaleString('ru-RU')} TJS`,
        'error'
      );
      return 0;
    }

    const normalizedPeriod = period.trim();
    const currentStudents = studentsRef.current;
    const currentRooms = roomsRef.current;
    const currentPayments = paymentsRef.current;

    const roomMap = new Map<number, Room>();
    for (const r of currentRooms) {
      roomMap.set(r.id, r);
    }

    const eligibleResidents = currentStudents.filter(s => {
      if (s.status !== 'Проживает' || s.roomId === null || s.roomId === undefined) return false;
      const room = roomMap.get(s.roomId);
      return Boolean(room && !room.isServiceRoom && !room.isArchived && room.floor >= 2);
    });

    if (eligibleResidents.length === 0) {
      showToast('Нет проживающих студентов с назначенной жилой комнатой для начисления счетов', 'info');
      return 0;
    }

    const existingIdsForPeriod = new Set(
      currentPayments.filter(p => p.period.trim() === normalizedPeriod).map(p => p.studentId)
    );
    const toBill = eligibleResidents.filter(s => !existingIdsForPeriod.has(s.id));
    if (toBill.length === 0) {
      showToast(`Счета за период «${normalizedPeriod}» уже сформированы для всех проживающих`, 'info');
      return 0;
    }

    const usedIds = new Set(currentPayments.map(p => p.id));
    const usedReceipts = new Set(currentPayments.map(p => p.receiptNumber.trim()));
    let nextId = currentPayments.reduce((max, p) => (p.id > max ? p.id : max), 0) + 1;
    const today = new Date().toISOString().split('T')[0];

    const newBills: Payment[] = toBill.map(st => {
      const room = roomMap.get(st.roomId!)!;
      while (usedIds.has(nextId)) {
        nextId += 1;
      }
      const id = nextId;
      usedIds.add(id);
      nextId += 1;

      const receiptNumber = generateUniqueReceiptNumber(id, usedReceipts, 'bulk');
      return {
        id,
        studentId: st.id,
        studentName: st.fullName,
        roomNumber: room.roomNumber,
        amount,
        date: today,
        period: normalizedPeriod,
        status: 'Ожидает оплаты',
        receiptNumber,
      };
    });

    const nextPayments = [...newBills, ...currentPayments];
    paymentsRef.current = nextPayments;
    allowEntityPersist(STORAGE_KEYS.payments);
    setPayments(nextPayments);
    logAction(
      `Массовое начисление счетов за «${normalizedPeriod}»: сформировано ${newBills.length} квитанций по ${amount} TJS`,
      'payments'
    );
    showToast(`Сформировано ${newBills.length} новых счетов за «${normalizedPeriod}»`);
    return newBills.length;
  };

  // Announcements
  const addAnnouncement = (annData: Omit<Announcement, 'id' | 'date'>) => {
    const newId = announcements.length > 0 ? Math.max(...announcements.map(a => a.id)) + 1 : 1;
    const date = new Date().toISOString().split('T')[0];
    const newAnn: Announcement = { ...annData, id: newId, date };
    allowEntityPersist(STORAGE_KEYS.announcements);
    setAnnouncements(prev => [newAnn, ...prev]);
    logAction(`Опубликовано объявление: «${newAnn.title}»`, 'system');
    showToast(`Объявление «${newAnn.title}» опубликовано`);
  };

  const deleteAnnouncement = (id: number) => {
    allowEntityPersist(STORAGE_KEYS.announcements);
    setAnnouncements(prev => prev.filter(a => a.id !== id));
    logAction(`Удалено объявление #${id}`, 'system');
    showToast('Объявление удалено', 'info');
  };

  // Duty Schedule (LocalStorage; dutyRoomId reconciled safely against Backend service rooms)
  const toggleDutyCompleted = (dutyId: number) => {
    allowEntityPersist(STORAGE_KEYS.duties);
    setLocalDutySchedule(prev => prev.map(d => (d.id === dutyId ? { ...d, isCompleted: !d.isCompleted } : d)));
    showToast('Статус дежурства обновлен');
  };

  const addDutyShift = (input: NewDutyShiftInput): DutySchedule | null => {
    const currentRooms = roomsRef.current;
    const currentStudents = studentsRef.current;
    const currentRawDuties = localDutyScheduleRef.current;

    const livingRoom = currentRooms.find(
      r =>
        !r.isArchived &&
        !r.isServiceRoom &&
        r.floor >= 2 &&
        r.block === input.block &&
        r.roomNumber === input.roomNumber
    );
    if (!livingRoom) {
      showToast('Дежурство можно назначить только на активную жилую комнату (этаж 2+)', 'error');
      return null;
    }

    const isArchitecturalZone = input.area === 'Коридор и холл';
    let matchingServiceRoomObj: Room | undefined;

    if (!isArchitecturalZone) {
      if (input.dutyRoomId !== undefined) {
        const targetService = currentRooms.find(r => r.id === input.dutyRoomId);
        if (!targetService || !targetService.isServiceRoom || targetService.isArchived) {
          showToast('Указанное служебное помещение дежурства не найдено или архивировано', 'error');
          return null;
        }
        if (!canServiceRoomBeAssignedForStudentDuty(targetService, serviceTypesRef.current)) {
          showToast(
            'Помещение недоступно для назначения студенческих дежурств согласно справочнику типов помещений',
            'error'
          );
          return null;
        }
        matchingServiceRoomObj = targetService;
      } else {
        const expectedTypeCode = inferDutyServiceTypeFromArea(input.area);
        const targetDutyBlock = input.dutyBlock || livingRoom.block;
        const eligibleMatches = expectedTypeCode
          ? currentRooms.filter(r => {
              if (r.block !== targetDutyBlock || r.floor !== 1 || !r.isServiceRoom || r.isArchived) {
                return false;
              }
              if (!canServiceRoomBeAssignedForStudentDuty(r, serviceTypesRef.current)) {
                return false;
              }
              const matchedType = findServiceTypeForRoom(r, serviceTypesRef.current);
              return matchedType?.code.trim().toLowerCase() === expectedTypeCode;
            })
          : [];

        if (eligibleMatches.length === 0) {
          showToast(
            'Нельзя назначить дежурство: в корпусе нет доступного по справочнику служебного помещения для выбранной зоны',
            'error'
          );
          return null;
        }
        if (eligibleMatches.length > 1) {
          showToast(
            'В корпусе найдено несколько подходящих служебных помещений — укажите конкретное помещение',
            'error'
          );
          return null;
        }
        matchingServiceRoomObj = eligibleMatches[0];
      }
    }

    const occupants =
      input.responsibleStudents && input.responsibleStudents.length > 0
        ? input.responsibleStudents
        : currentStudents
            .filter(s => s.roomId === livingRoom.id && s.status === 'Проживает')
            .slice(0, 2)
            .map(s => {
              const parts = s.fullName.split(' ');
              return `${parts[0]} ${parts[1] || ''}`.trim();
            });

    const weekdays = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
    const parsedDate = new Date(`${input.date}T00:00:00`);
    const dayOfWeek = Number.isNaN(parsedDate.getTime()) ? 'Понедельник' : weekdays[parsedDate.getDay()];

    const targetDutyFloor = input.dutyFloor ?? (input.area.includes('1 этаж') ? 1 : livingRoom.floor);

    const newId = currentRawDuties.reduce((m, d) => Math.max(m, d.id), 0) + 1;
    const newDuty: DutySchedule = {
      id: newId,
      date: input.date,
      dayOfWeek,
      roomNumber: livingRoom.roomNumber,
      block: livingRoom.block,
      floor: livingRoom.floor,
      residentFloor: livingRoom.floor,
      dutyBlock: input.dutyBlock || livingRoom.block,
      dutyFloor: targetDutyFloor,
      dutyRoomId: matchingServiceRoomObj?.id,
      dutyTargetKind: isArchitecturalZone ? 'architectural_zone' : 'service_room',
      area: input.area,
      responsibleStudents: occupants.length > 0 ? occupants : ['Дежурная группа комнаты'],
      isCompleted: false,
    };

    if (matchingServiceRoomObj) {
      const dutyBlockObj =
        serverBlocksRef.current.find(b => b.id === matchingServiceRoomObj.blockId) ??
        serverBlocksRef.current.find(b => b.name === matchingServiceRoomObj.block);
      const dutyBlockCode = normalizeBlockCode(
        dutyBlockObj?.code || inferBlockSuffix(matchingServiceRoomObj.block)
      );
      allowEntityPersist(STORAGE_KEYS.roomCompat);
      setRoomCompat(prev => {
        const next: RoomCompatibilityStore = {
          ...prev,
          dutyLinks: {
            ...prev.dutyLinks,
            [newId]: {
              dutyBlockCode,
              dutyRoomNumber: matchingServiceRoomObj.roomNumber,
              serviceType: matchingServiceRoomObj.serviceType ?? null,
              sourceDutyRoomId: matchingServiceRoomObj.id,
            },
          },
        };
        roomCompatRef.current = next;
        return next;
      });
    }

    const nextDuties = [newDuty, ...currentRawDuties];
    localDutyScheduleRef.current = nextDuties;
    allowEntityPersist(STORAGE_KEYS.duties);
    setLocalDutySchedule(nextDuties);
    logAction(
      `Назначено дежурство комн. ${newDuty.roomNumber} (${newDuty.floor} эт.) -> ${newDuty.area} (${newDuty.dutyFloor} эт.)`,
      'rooms'
    );
    showToast(`Смена дежурства для комн. ${newDuty.roomNumber} добавлена`);
    return newDuty;
  };

  // Database Utilities (NEVER overwrite server blocks/rooms or delete legacy STORAGE_KEYS.blocks/rooms)
  const resetToDefaults = () => {
    const localKeysToReset: StorageEntityKey[] = [
      STORAGE_KEYS.students,
      STORAGE_KEYS.requests,
      STORAGE_KEYS.payments,
      STORAGE_KEYS.logs,
      STORAGE_KEYS.users,
      STORAGE_KEYS.announcements,
      STORAGE_KEYS.duties,
      STORAGE_KEYS.roomCompat,
    ];
    localKeysToReset.forEach(k => blockedOverwriteKeysRef.current.delete(k));

    legacyRoomsSnapshotRef.current = buildLegacyRoomSnapshotMap(INITIAL_BLOCKS, INITIAL_ROOMS);
    localStudentsRef.current = INITIAL_STUDENTS;
    requestsRef.current = INITIAL_REQUESTS;
    paymentsRef.current = INITIAL_PAYMENTS;
    localDutyScheduleRef.current = INITIAL_DUTY_SCHEDULE;
    roomCompatRef.current = EMPTY_COMPAT_STORE;

    setLocalStudents(INITIAL_STUDENTS);
    setRequests(INITIAL_REQUESTS);
    setPayments(INITIAL_PAYMENTS);
    setLogs(INITIAL_LOGS);
    setAllUsers(INITIAL_USERS);
    setAnnouncements(INITIAL_ANNOUNCEMENTS);
    setLocalDutySchedule(INITIAL_DUTY_SCHEDULE);
    setRoomCompat(EMPTY_COMPAT_STORE);
    setCurrentTab('home');

    const storage = getBrowserStorage();
    if (storage) {
      localKeysToReset.forEach(key => {
        try {
          storage.removeItem(key);
        } catch {
          // Ignore storage access errors
        }
      });
    }

    logAction('Локальные данные общежития сброшены к начальному состоянию (корпуса и комнаты сохранены на сервере)', 'system');
    showToast('Локальные данные сброшены; корпуса и комнаты на сервере не затронуты', 'info');
  };

  const exportDatabaseJSON = (): string => {
    const data = {
      exportDate: new Date().toISOString(),
      system: 'DormitoryManagementSystem',
      schemaVersion: '2.7-F1',
      blocks,
      students,
      rooms,
      requests,
      payments,
      logs,
      users: allUsers,
      announcements,
      dutySchedule,
    };
    return JSON.stringify(data, null, 2);
  };

  const importDatabaseJSON = (jsonString: string): boolean => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonString);
    } catch {
      showToast('Ошибка импорта: некорректный формат JSON-файла', 'error');
      return false;
    }

    const validation = validateDatabaseImportPayload(parsed);
    if (!validation.valid || !validation.data) {
      showToast(validation.error || 'Ошибка импорта: неверная структура файла', 'error');
      return false;
    }

    const validData = validation.data;
    const importedBlocks = validData.blocks && validData.blocks.length > 0 ? validData.blocks : INITIAL_BLOCKS;
    const importedSnapshot = buildLegacyRoomSnapshotMap(importedBlocks, validData.rooms);

    // Extract (blockCode, roomNumber) compatibility links from the imported JSON without overwriting server blocks/rooms
    const nextStudentLinks: Record<number, StudentRoomCompatLink> = {};
    for (const s of validData.students) {
      if (s.status === 'Проживает' && s.roomId != null && Number.isFinite(s.roomId)) {
        const ref = importedSnapshot.get(s.roomId);
        if (ref && !ref.isServiceRoom) {
          nextStudentLinks[s.id] = {
            blockCode: ref.blockCode,
            roomNumber: ref.roomNumber,
            blockName: ref.blockName,
            sourceRoomId: s.roomId,
          };
        }
      }
    }

    const nextDutyLinks: Record<number, DutyRoomCompatLink> = {};
    const importedDuties = validData.dutySchedule ?? localDutyScheduleRef.current;
    for (const d of importedDuties) {
      if (d.dutyRoomId != null && d.dutyTargetKind !== 'architectural_zone' && d.area !== 'Коридор и холл') {
        const ref = importedSnapshot.get(d.dutyRoomId);
        if (ref && ref.isServiceRoom) {
          nextDutyLinks[d.id] = {
            dutyBlockCode: ref.blockCode,
            dutyRoomNumber: ref.roomNumber,
            serviceType: ref.serviceType,
            sourceDutyRoomId: d.dutyRoomId,
          };
        }
      }
    }

    const nextCompat: RoomCompatibilityStore = {
      studentLinks: nextStudentLinks,
      dutyLinks: nextDutyLinks,
    };

    roomCompatRef.current = nextCompat;
    localStudentsRef.current = validData.students;
    requestsRef.current = validData.requests;

    allowEntityPersist(STORAGE_KEYS.roomCompat);
    allowEntityPersist(STORAGE_KEYS.students);
    allowEntityPersist(STORAGE_KEYS.requests);

    setRoomCompat(nextCompat);
    setLocalStudents(validData.students);
    setRequests(validData.requests);

    if (validData.payments !== undefined) {
      paymentsRef.current = validData.payments;
      allowEntityPersist(STORAGE_KEYS.payments);
      setPayments(validData.payments);
    }
    if (validData.logs !== undefined) {
      allowEntityPersist(STORAGE_KEYS.logs);
      setLogs(validData.logs);
    }
    if (validData.users !== undefined) {
      allowEntityPersist(STORAGE_KEYS.users);
      setAllUsers(validData.users);
    }
    if (validData.announcements !== undefined) {
      allowEntityPersist(STORAGE_KEYS.announcements);
      setAnnouncements(validData.announcements);
    }
    if (validData.dutySchedule !== undefined) {
      localDutyScheduleRef.current = validData.dutySchedule;
      allowEntityPersist(STORAGE_KEYS.duties);
      setLocalDutySchedule(validData.dutySchedule);
    }

    logAction(
      'Импорт локальных данных из JSON завершён (корпуса и комнаты сервера сохранены без перезаписи)',
      'system'
    );
    showToast('Локальные данные импортированы из JSON; корпуса и комнаты сервера сохранены');
    return true;
  };

  return (
    <DormitoryContext.Provider
      value={{
        activeRole,
        currentUser,
        allUsers,
        commandantUser,
        currentTab,
        setCurrentTab,
        floorMapTarget,
        openFloorMapAt,
        clearFloorMapTarget,
        toast,
        showToast,
        clearToast,
        serviceTypes,
        isRoomsLoading,
        roomsError,
        roomsErrorStatus,
        hasLoadedServerRooms,
        isMutatingRooms,
        unmatchedStudentsCount,
        reloadRoomsAndBlocks,
        blocks,
        students,
        rooms,
        requests: effectiveRequests,
        payments: effectivePayments,
        logs,
        announcements,
        dutySchedule,
        addBlock,
        updateBlockStructure,
        archiveBlock,
        restoreBlock,
        addStudent,
        updateStudent,
        deleteStudent,
        settleStudent,
        evictStudent,
        addRoom,
        updateRoom,
        archiveRoom,
        restoreRoom,
        deleteRoom,
        createRequest,
        updateRequestStatus,
        addPayment,
        updatePaymentStatus,
        generateMonthlyBills,
        addAnnouncement,
        deleteAnnouncement,
        toggleDutyCompleted,
        addDutyShift,
        resetToDefaults,
        exportDatabaseJSON,
        importDatabaseJSON,
        logAction,
      }}
    >
      {children}
    </DormitoryContext.Provider>
  );
};

export const useDormitory = () => {
  const context = useContext(DormitoryContext);
  if (!context) {
    throw new Error('useDormitory must be used within a DormitoryProvider');
  }
  return context;
};
