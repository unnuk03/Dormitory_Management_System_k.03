/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { 
  Student, 
  Room, 
  ServiceRequest, 
  Payment, 
  AuditLog, 
  User, 
  UserRole,
  Announcement,
  DutySchedule,
  NavigationTab
} from '../types/dormitory';
import { 
  INITIAL_STUDENTS, 
  INITIAL_ROOMS, 
  INITIAL_REQUESTS, 
  INITIAL_PAYMENTS, 
  INITIAL_LOGS, 
  INITIAL_USERS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_DUTY_SCHEDULE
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

interface DormitoryContextType {
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  currentUser: User;
  switchUser: (userId: number) => void;
  allUsers: User[];
  commandantUser: User | undefined;
  changeUserRole: (userId: number, newRole: UserRole) => void;
  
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

  // Data
  students: Student[];
  rooms: Room[];
  requests: ServiceRequest[];
  payments: Payment[];
  logs: AuditLog[];
  announcements: Announcement[];
  dutySchedule: DutySchedule[];

  // Actions
  addStudent: (student: Omit<Student, 'id'>) => Student | null;
  updateStudent: (student: Student) => boolean;
  deleteStudent: (id: number) => void;
  settleStudent: (studentId: number, roomId: number, date?: string) => boolean;
  evictStudent: (studentId: number) => void;

  addRoom: (room: Omit<Room, 'id' | 'freeSpaces'>) => Room;
  updateRoom: (room: Room) => boolean;
  deleteRoom: (id: number) => boolean;

  createRequest: (request: Omit<ServiceRequest, 'id' | 'createdAt' | 'status'>) => ServiceRequest | null;
  updateRequestStatus: (requestId: number, status: ServiceRequest['status'], assignedUser?: string, resolutionNote?: string) => void;

  addPayment: (payment: Omit<Payment, 'id' | 'receiptNumber'>) => Payment | null;
  updatePaymentStatus: (paymentId: number, status: Payment['status'], paymentMethod?: Payment['paymentMethod']) => boolean;
  generateMonthlyBills: (period: string, amount?: number) => number;

  // Announcements
  addAnnouncement: (announcement: Omit<Announcement, 'id' | 'date'>) => void;
  deleteAnnouncement: (id: number) => void;

  // Duty Schedule
  toggleDutyCompleted: (dutyId: number) => void;

  // Utilities
  resetToDefaults: () => void;
  exportDatabaseJSON: () => string;
  importDatabaseJSON: (jsonString: string) => boolean;
  logAction: (action: string, category: AuditLog['category']) => void;
}

export const STORAGE_KEY = 'dormitory_management_db_v5';
export const CORRUPTED_BACKUPS_KEY = `${STORAGE_KEY}_corrupted_backups`;

const STORAGE_KEYS = {
  students: `${STORAGE_KEY}_students`,
  rooms: `${STORAGE_KEY}_rooms`,
  requests: `${STORAGE_KEY}_requests`,
  payments: `${STORAGE_KEY}_payments`,
  logs: `${STORAGE_KEY}_logs`,
  users: `${STORAGE_KEY}_users`,
  announcements: `${STORAGE_KEY}_announcements`,
  duties: `${STORAGE_KEY}_duties`,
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
const VALID_REQUEST_TYPES = new Set(['Сантехника', 'Электрика', 'Мебель', 'Бытовые вопросы', 'Переселение', 'Интернет / Сеть']);
const VALID_REQUEST_STATUSES = new Set(['Новая', 'В работе', 'Выполнена', 'Отклонена']);
const VALID_REQUEST_PRIORITIES = new Set(['Обычный', 'Срочный', 'Аварийный']);
const VALID_PAYMENT_STATUSES = new Set(['Оплачено', 'Ожидает оплаты', 'Задолженность']);
const VALID_PAYMENT_METHODS = new Set(['Онлайн', 'Банковский перевод', 'Касса вуза']);
const VALID_USER_ROLES = new Set(['Администратор', 'Комендант', 'Студент']);
const VALID_LOG_CATEGORIES = new Set(['students', 'rooms', 'requests', 'payments', 'users', 'system']);
const VALID_ANNOUNCEMENT_CATEGORIES = new Set(['Важное', 'Санитарный день', 'Событие', 'Ремонт']);
const VALID_DUTY_AREAS = new Set(['Кухня этажа', 'Коридор и холл', 'Читальный зал']);

export const isValidStudent = (item: unknown): item is Student => {
  if (!isPlainObject(item)) return false;
  return (
    isFiniteNumber(item.id) &&
    isNonEmptyString(item.fullName) &&
    isString(item.faculty) &&
    isFiniteNumber(item.course) &&
    isString(item.passportData) &&
    isString(item.contacts) &&
    isString(item.status) && VALID_STUDENT_STATUSES.has(item.status) &&
    isString(item.gender) && VALID_GENDERS.has(item.gender) &&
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
    isFiniteNumber(item.capacity) && item.capacity >= 0 &&
    isFiniteNumber(item.freeSpaces) && item.freeSpaces >= 0 &&
    isString(item.genderPreference) && VALID_ROOM_GENDERS.has(item.genderPreference) &&
    isString(item.type) && VALID_ROOM_TYPES.has(item.type) &&
    (item.isServiceRoom === undefined || typeof item.isServiceRoom === 'boolean') &&
    (item.equipment === undefined || (Array.isArray(item.equipment) && item.equipment.every(isString)))
  );
};

export const isValidRequest = (item: unknown): item is ServiceRequest => {
  if (!isPlainObject(item)) return false;
  return (
    isFiniteNumber(item.id) &&
    isString(item.requestType) && VALID_REQUEST_TYPES.has(item.requestType) &&
    isString(item.description) &&
    isString(item.status) && VALID_REQUEST_STATUSES.has(item.status) &&
    isString(item.priority) && VALID_REQUEST_PRIORITIES.has(item.priority) &&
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
    isString(item.status) && VALID_PAYMENT_STATUSES.has(item.status)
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
    isString(item.category) && VALID_LOG_CATEGORIES.has(item.category)
  );
};

export const isValidUser = (item: unknown): item is User => {
  if (!isPlainObject(item)) return false;
  return (
    isFiniteNumber(item.id) &&
    isNonEmptyString(item.username) &&
    isNonEmptyString(item.fullName) &&
    isString(item.role) && VALID_USER_ROLES.has(item.role) &&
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
    isString(item.category) && VALID_ANNOUNCEMENT_CATEGORIES.has(item.category) &&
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
    isString(item.area) && VALID_DUTY_AREAS.has(item.area) &&
    Array.isArray(item.responsibleStudents) && item.responsibleStudents.every(isString) &&
    typeof item.isCompleted === 'boolean'
  );
};

const isValidArray = <T,>(value: unknown, validator: (item: unknown) => item is T, requireNonEmpty = false): value is T[] => {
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

export interface StudentRoomValidationResult {
  valid: boolean;
  error?: string;
  normalizedRoomId: number | null;
}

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

  if (targetRoom.isServiceRoom) {
    return {
      valid: false,
      error: `Помещение «${targetRoom.roomNumber}» является служебным и не предназначено для проживания`,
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

export const validateServiceRequestPayload = (
  reqData: Pick<ServiceRequest, 'studentId' | 'description'>,
  currentStudents: Student[],
  currentRooms: Room[]
): ServiceRequestValidationResult => {
  if (!reqData.description || !reqData.description.trim()) {
    return {
      valid: false,
      error: 'Невозможно создать заявку: описание проблемы не может быть пустым',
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

  if (room.isServiceRoom) {
    return {
      valid: false,
      error: `Невозможно создать заявку: помещение «${room.roomNumber}» является служебным и не предназначено для проживания`,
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
  if (typeof paymentData.period !== 'string' || paymentData.period.trim().length === 0) {
    return {
      valid: false,
      error: 'Невозможно создать платёж: период оплаты не может быть пустым',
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

  if (room.isServiceRoom) {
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
    if (room.isServiceRoom) {
      return room.freeSpaces === 0 ? room : { ...room, freeSpaces: 0 };
    }
    const safeCapacity = Math.max(0, room.capacity);
    const occupantsCount = getRoomOccupantsCount(room.id, currentStudents);
    const nextFree = Math.min(safeCapacity, Math.max(0, safeCapacity - occupantsCount));
    return room.freeSpaces === nextFree ? room : { ...room, freeSpaces: nextFree };
  });
};

export const DormitoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const blockedOverwriteKeysRef = useRef<Set<StorageEntityKey>>(new Set());
  const corruptedBootNoticeRef = useRef<boolean>(false);

  const readEntityOnBoot = <T,>(
    key: StorageEntityKey,
    validator: (item: unknown) => item is T,
    fallback: T[],
    requireNonEmpty = false
  ): T[] => {
    const result = safeReadStorageArray(key, validator, fallback, { requireNonEmpty });
    if (result.corrupted) {
      blockedOverwriteKeysRef.current.add(key);
      corruptedBootNoticeRef.current = true;
    }
    return result.data;
  };

  const [students, setStudents] = useState<Student[]>(() =>
    readEntityOnBoot(STORAGE_KEYS.students, isValidStudent, INITIAL_STUDENTS)
  );

  const [rooms, setRooms] = useState<Room[]>(() =>
    readEntityOnBoot(STORAGE_KEYS.rooms, isValidRoom, INITIAL_ROOMS)
  );

  const [requests, setRequests] = useState<ServiceRequest[]>(() =>
    readEntityOnBoot(STORAGE_KEYS.requests, isValidRequest, INITIAL_REQUESTS)
  );

  const [payments, setPayments] = useState<Payment[]>(() =>
    readEntityOnBoot(STORAGE_KEYS.payments, isValidPayment, INITIAL_PAYMENTS)
  );

  const [logs, setLogs] = useState<AuditLog[]>(() =>
    readEntityOnBoot(STORAGE_KEYS.logs, isValidAuditLog, INITIAL_LOGS)
  );

  const [allUsers, setAllUsers] = useState<User[]>(() =>
    readEntityOnBoot(STORAGE_KEYS.users, isValidUser, INITIAL_USERS, true)
  );

  const [announcements, setAnnouncements] = useState<Announcement[]>(() =>
    readEntityOnBoot(STORAGE_KEYS.announcements, isValidAnnouncement, INITIAL_ANNOUNCEMENTS)
  );

  const [dutySchedule, setDutySchedule] = useState<DutySchedule[]>(() =>
    readEntityOnBoot(STORAGE_KEYS.duties, isValidDutySchedule, INITIAL_DUTY_SCHEDULE)
  );

  const [currentUser, setCurrentUser] = useState<User>(() => allUsers[0] || INITIAL_USERS[0]);
  const [activeRole, setActiveRole] = useState<UserRole>(() => (allUsers[0] || INITIAL_USERS[0]).role);
  const [currentTab, setCurrentTab] = useState<NavigationTab>('home');
  const [floorMapTarget, setFloorMapTarget] = useState<FloorMapTarget | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const studentsRef = useRef<Student[]>(students);
  const roomsRef = useRef<Room[]>(rooms);
  const requestsRef = useRef<ServiceRequest[]>(requests);
  const paymentsRef = useRef<Payment[]>(payments);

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
    }
  }, [showToast]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setToast(curr => (curr?.id === toast.id ? null : curr));
    }, 3800);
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

  // Sync to localStorage only when entity key is not quarantined from a corrupted boot record
  useEffect(() => {
    persistEntitySafely(STORAGE_KEYS.students, students);
  }, [students, persistEntitySafely]);

  useEffect(() => {
    persistEntitySafely(STORAGE_KEYS.rooms, rooms);
  }, [rooms, persistEntitySafely]);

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
    persistEntitySafely(STORAGE_KEYS.duties, dutySchedule);
  }, [dutySchedule, persistEntitySafely]);

  // Keep synchronous refs and room freeSpaces in sync with student room assignments and statuses
  useEffect(() => {
    studentsRef.current = students;
    const updatedRooms = recalculateFreeSpaces(rooms, students);
    const changed = updatedRooms.some((r, idx) => r.freeSpaces !== rooms[idx]?.freeSpaces);
    if (changed) {
      roomsRef.current = updatedRooms;
      setRooms(updatedRooms);
    } else {
      roomsRef.current = rooms;
    }
  }, [students, rooms]);

  useEffect(() => {
    requestsRef.current = requests;
  }, [requests]);

  useEffect(() => {
    paymentsRef.current = payments;
  }, [payments]);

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

  // Switch role and maintain tab permissions (Students CAN access floormap & billing)
  const handleSetActiveRole = (role: UserRole) => {
    setActiveRole(role);
    const matched = allUsers.find(u => u.role === role);
    if (matched) {
      setCurrentUser(matched);
    }
    if (role === 'Студент') {
      if (['dashboard', 'students', 'rooms', 'users', 'audit'].includes(currentTab)) {
        setCurrentTab('home');
      }
    }
    logAction(`Переключение режима роли на «${role}»`, 'system');
  };

  const switchUser = (userId: number) => {
    const user = allUsers.find(u => u.id === userId);
    if (user) {
      setCurrentUser(user);
      setActiveRole(user.role);
      if (user.role === 'Студент') {
        if (['dashboard', 'students', 'rooms', 'users', 'audit'].includes(currentTab)) {
          setCurrentTab('home');
        }
      }
      logAction(`Смена пользователя: ${user.fullName} (${user.role})`, 'system');
      showToast(`Активный профиль: ${user.fullName} (${user.role})`, 'info');
    }
  };

  // Admin capability: Change User Role
  const changeUserRole = (userId: number, newRole: UserRole) => {
    const targetUser = allUsers.find(u => u.id === userId);
    if (!targetUser) return;

    allowEntityPersist(STORAGE_KEYS.users);
    setAllUsers(prev => prev.map(u => {
      if (u.id === userId) {
        return {
          ...u,
          role: newRole,
          office: newRole === 'Комендант' ? (u.office || 'Кабинет коменданта № 100') : u.office,
          officeHours: newRole === 'Комендант' ? (u.officeHours || 'Пн–Пт: 08:30 – 17:30') : u.officeHours,
          statusNotice: newRole === 'Комендант' ? (u.statusNotice || 'На рабочем месте') : u.statusNotice,
        };
      }
      return u;
    }));

    if (currentUser.id === userId) {
      setActiveRole(newRole);
      setCurrentUser(prev => ({ ...prev, role: newRole }));
    }

    logAction(`Администратор ${currentUser.fullName} изменил права доступа пользователя ${targetUser.fullName} на «${newRole}»`, 'users');
    showToast(`Роль пользователя ${targetUser.fullName} изменена на «${newRole}»`);
  };

  // Student CRUD
  const addStudent = (studentData: Omit<Student, 'id'>): Student | null => {
    const currentStudents = studentsRef.current;
    const currentRooms = roomsRef.current;

    const validation = validateStudentStatusAndRoom(studentData, currentRooms, currentStudents);
    if (!validation.valid) {
      showToast(validation.error || 'Невозможно добавить студента: некорректные параметры комнаты', 'error');
      return null;
    }

    const newId = currentStudents.length > 0 ? Math.max(...currentStudents.map(s => s.id)) + 1 : 101;
    const newStudent: Student = {
      ...studentData,
      id: newId,
      roomId: validation.normalizedRoomId,
      settlementDate:
        studentData.status === 'Проживает'
          ? (studentData.settlementDate || new Date().toISOString().split('T')[0])
          : null,
    };

    const nextStudents = [newStudent, ...currentStudents];
    const nextRooms = recalculateFreeSpaces(currentRooms, nextStudents);

    studentsRef.current = nextStudents;
    roomsRef.current = nextRooms;
    allowEntityPersist(STORAGE_KEYS.students);
    allowEntityPersist(STORAGE_KEYS.rooms);
    setStudents(nextStudents);
    setRooms(nextRooms);

    logAction(`Добавлен студент: ${newStudent.fullName} (${newStudent.faculty})`, 'students');
    showToast(`Студент ${newStudent.fullName} добавлен в реестр`);
    return newStudent;
  };

  const updateStudent = (updatedStudent: Student): boolean => {
    const currentStudents = studentsRef.current;
    const currentRooms = roomsRef.current;

    const existing = currentStudents.find(s => s.id === updatedStudent.id);
    if (!existing) {
      showToast('Студент не найден в реестре', 'error');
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
      roomId: validation.normalizedRoomId,
      settlementDate:
        updatedStudent.status === 'Проживает'
          ? (updatedStudent.settlementDate || existing.settlementDate || new Date().toISOString().split('T')[0])
          : updatedStudent.status === 'Ожидает заселения'
            ? null
            : (updatedStudent.settlementDate ?? existing.settlementDate ?? null),
    };

    const nextStudents = currentStudents.map(s => (s.id === normalized.id ? normalized : s));
    const nextRooms = recalculateFreeSpaces(currentRooms, nextStudents);

    studentsRef.current = nextStudents;
    roomsRef.current = nextRooms;
    allowEntityPersist(STORAGE_KEYS.students);
    allowEntityPersist(STORAGE_KEYS.rooms);
    setStudents(nextStudents);
    setRooms(nextRooms);

    logAction(`Обновлены данные студента: ${normalized.fullName}`, 'students');
    showToast(`Данные студента ${normalized.fullName} обновлены`);
    return true;
  };

  const deleteStudent = (id: number) => {
    const currentStudents = studentsRef.current;
    const student = currentStudents.find(s => s.id === id);
    if (!student) return;

    const nextStudents = currentStudents.filter(s => s.id !== id);
    const nextRooms = recalculateFreeSpaces(roomsRef.current, nextStudents);

    studentsRef.current = nextStudents;
    roomsRef.current = nextRooms;
    allowEntityPersist(STORAGE_KEYS.students);
    allowEntityPersist(STORAGE_KEYS.rooms);
    setStudents(nextStudents);
    setRooms(nextRooms);

    logAction(`Удален студент: ${student.fullName}`, 'students');
    showToast(`Запись о студенте ${student.fullName} удалена`, 'info');
  };

  const settleStudent = (studentId: number, roomId: number, date?: string): boolean => {
    const currentStudents = studentsRef.current;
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
    const nextStudents = currentStudents.map(s => {
      if (s.id === studentId) {
        return { ...s, roomId: targetRoom.id, status: 'Проживает' as const, settlementDate };
      }
      return s;
    });
    const nextRooms = recalculateFreeSpaces(currentRooms, nextStudents);

    studentsRef.current = nextStudents;
    roomsRef.current = nextRooms;
    allowEntityPersist(STORAGE_KEYS.students);
    allowEntityPersist(STORAGE_KEYS.rooms);
    setStudents(nextStudents);
    setRooms(nextRooms);

    logAction(`Заселение студента ${targetStudent.fullName} в комн. ${targetRoom.roomNumber} (${targetRoom.block})`, 'students');
    showToast(`${targetStudent.fullName} заселен(а) в комнату № ${targetRoom.roomNumber}`);
    return true;
  };

  const evictStudent = (studentId: number) => {
    const currentStudents = studentsRef.current;
    const currentRooms = roomsRef.current;

    const targetStudent = currentStudents.find(s => s.id === studentId);
    if (!targetStudent) return;
    if (targetStudent.status === 'Выселен' && targetStudent.roomId === null) return;

    const oldRoom = currentRooms.find(r => r.id === targetStudent.roomId);
    const roomStr = oldRoom ? oldRoom.roomNumber : 'комнаты';

    const nextStudents = currentStudents.map(s => {
      if (s.id === studentId) {
        return { ...s, roomId: null, status: 'Выселен' as const };
      }
      return s;
    });
    const nextRooms = recalculateFreeSpaces(currentRooms, nextStudents);

    studentsRef.current = nextStudents;
    roomsRef.current = nextRooms;
    allowEntityPersist(STORAGE_KEYS.students);
    allowEntityPersist(STORAGE_KEYS.rooms);
    setStudents(nextStudents);
    setRooms(nextRooms);

    logAction(`Выселение студента ${targetStudent.fullName} из комн. ${roomStr}`, 'students');
    showToast(`${targetStudent.fullName} выселен(а) из комнаты № ${roomStr}`, 'info');
  };

  // Room CRUD
  const addRoom = (roomData: Omit<Room, 'id' | 'freeSpaces'>): Room => {
    const currentRooms = roomsRef.current;
    const newId = currentRooms.length > 0 ? Math.max(...currentRooms.map(r => r.id)) + 1 : 1;
    const safeCapacity = roomData.isServiceRoom ? 0 : Math.max(0, roomData.capacity);
    const newRoom: Room = {
      ...roomData,
      id: newId,
      capacity: safeCapacity,
      freeSpaces: safeCapacity,
    };
    const nextRooms = recalculateFreeSpaces([...currentRooms, newRoom], studentsRef.current);
    roomsRef.current = nextRooms;
    allowEntityPersist(STORAGE_KEYS.rooms);
    setRooms(nextRooms);
    logAction(`Добавлена комната ${newRoom.roomNumber} (${newRoom.block}, этаж ${newRoom.floor})`, 'rooms');
    showToast(`Комната № ${newRoom.roomNumber} добавлена в фонд`);
    return newRoom;
  };

  const updateRoom = (updatedRoom: Room): boolean => {
    const currentRooms = roomsRef.current;
    const currentStudents = studentsRef.current;

    const existing = currentRooms.find(r => r.id === updatedRoom.id);
    if (!existing) {
      showToast('Комната не найдена в номерном фонде', 'error');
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
      if (!Number.isFinite(updatedRoom.capacity) || updatedRoom.capacity < 0) {
        showToast('Вместимость комнаты не может быть отрицательной', 'error');
        return false;
      }

      if (updatedRoom.capacity < occupantsCount) {
        showToast(`В комнате сейчас проживает ${occupantsCount} чел. Нельзя уменьшить вместимость ниже этого числа.`, 'error');
        return false;
      }

      if (updatedRoom.genderPreference !== 'любой') {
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

    const nextRooms = recalculateFreeSpaces(
      currentRooms.map(r => (r.id === updatedRoom.id ? updatedRoom : r)),
      currentStudents
    );
    roomsRef.current = nextRooms;
    allowEntityPersist(STORAGE_KEYS.rooms);
    setRooms(nextRooms);
    logAction(`Обновлены параметры комнаты ${updatedRoom.roomNumber}`, 'rooms');
    showToast(`Параметры комнаты № ${updatedRoom.roomNumber} сохранены`);
    return true;
  };

  const deleteRoom = (id: number): boolean => {
    const currentRooms = roomsRef.current;
    const room = currentRooms.find(r => r.id === id);
    if (!room) return false;
    const occupants = studentsRef.current.filter(s => s.roomId === id && s.status === 'Проживает');
    if (occupants.length > 0) {
      showToast(`В комнате № ${room.roomNumber} проживает ${occupants.length} чел. Сначала выселите жильцов.`, 'error');
      return false;
    }

    const nextRooms = currentRooms.filter(r => r.id !== id);
    roomsRef.current = nextRooms;
    allowEntityPersist(STORAGE_KEYS.rooms);
    setRooms(nextRooms);
    logAction(`Удалена комната ${room.roomNumber}`, 'rooms');
    showToast(`Комната № ${room.roomNumber} удалена`, 'info');
    return true;
  };

  // Requests
  const createRequest = (reqData: Omit<ServiceRequest, 'id' | 'createdAt' | 'status'>): ServiceRequest | null => {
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
  ) => {
    const nextRequests = requestsRef.current.map(req => {
      if (req.id === requestId) {
        return {
          ...req,
          status,
          assignedUser: assignedUser !== undefined ? assignedUser : req.assignedUser,
          resolutionNote: resolutionNote !== undefined ? resolutionNote : req.resolutionNote,
          completedAt: status === 'Выполнена' ? new Date().toISOString().replace('T', ' ').slice(0, 16) : req.completedAt,
        };
      }
      return req;
    });
    requestsRef.current = nextRequests;
    allowEntityPersist(STORAGE_KEYS.requests);
    setRequests(nextRequests);
    logAction(`Статус заявки #${requestId} изменен на «${status}»`, 'requests');
    showToast(`Заявка #${requestId}: статус обновлен на «${status}»`);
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

    if (
      paymentData.paymentMethod !== undefined &&
      !VALID_PAYMENT_METHODS.has(paymentData.paymentMethod)
    ) {
      showToast('Невозможно создать платёж: указан некорректный способ оплаты', 'error');
      return null;
    }

    const { student, room, normalizedPeriod, normalizedAmount } = validation;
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
    logAction(`Зарегистрирован платеж: ${newPayment.receiptNumber} (${newPayment.studentName}, ${newPayment.amount} ₽)`, 'payments');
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

    const resolvedMethod: Payment['paymentMethod'] | undefined =
      paymentMethod !== undefined
        ? paymentMethod
        : status === 'Оплачено'
          ? (existing.paymentMethod && VALID_PAYMENT_METHODS.has(existing.paymentMethod)
              ? existing.paymentMethod
              : 'Онлайн')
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
    if (typeof period !== 'string' || period.trim().length === 0) {
      showToast('Невозможно начислить счета: укажите непустой период оплаты', 'error');
      return 0;
    }

    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      showToast('Невозможно начислить счета: сумма тарифа должна быть положительным числом', 'error');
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
      return Boolean(room && !room.isServiceRoom);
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
    logAction(`Массовое начисление счетов за «${normalizedPeriod}»: сформировано ${newBills.length} квитанций по ${amount} ₽`, 'payments');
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

  // Duty Schedule toggle
  const toggleDutyCompleted = (dutyId: number) => {
    allowEntityPersist(STORAGE_KEYS.duties);
    setDutySchedule(prev => prev.map(d => d.id === dutyId ? { ...d, isCompleted: !d.isCompleted } : d));
    showToast('Статус дежурства обновлен');
  };

  // Database Utilities
  const resetToDefaults = () => {
    blockedOverwriteKeysRef.current.clear();
    const freshRooms = recalculateFreeSpaces(INITIAL_ROOMS, INITIAL_STUDENTS);
    studentsRef.current = INITIAL_STUDENTS;
    roomsRef.current = freshRooms;
    requestsRef.current = INITIAL_REQUESTS;
    paymentsRef.current = INITIAL_PAYMENTS;
    setStudents(INITIAL_STUDENTS);
    setRooms(freshRooms);
    setRequests(INITIAL_REQUESTS);
    setPayments(INITIAL_PAYMENTS);
    setLogs(INITIAL_LOGS);
    setAllUsers(INITIAL_USERS);
    setAnnouncements(INITIAL_ANNOUNCEMENTS);
    setDutySchedule(INITIAL_DUTY_SCHEDULE);
    setCurrentUser(INITIAL_USERS[0]);
    setActiveRole('Администратор');
    setCurrentTab('home');

    const storage = getBrowserStorage();
    if (storage) {
      Object.values(STORAGE_KEYS).forEach(key => {
        try {
          storage.removeItem(key);
        } catch {
          // Ignore storage access errors
        }
      });
    }

    logAction('База данных общежития сброшена к начальному состоянию', 'system');
    showToast('База данных сброшена к начальному состоянию', 'info');
  };

  const exportDatabaseJSON = (): string => {
    const data = {
      exportDate: new Date().toISOString(),
      system: 'DormitoryManagementSystem',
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
    const recalculatedRooms = recalculateFreeSpaces(validData.rooms, validData.students);
    studentsRef.current = validData.students;
    roomsRef.current = recalculatedRooms;
    requestsRef.current = validData.requests;
    allowEntityPersist(STORAGE_KEYS.students);
    allowEntityPersist(STORAGE_KEYS.rooms);
    allowEntityPersist(STORAGE_KEYS.requests);

    setStudents(validData.students);
    setRooms(recalculatedRooms);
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
      const matchedUser = validData.users.find(u => u.id === currentUser.id || u.username === currentUser.username) || validData.users[0];
      setCurrentUser(matchedUser);
      setActiveRole(matchedUser.role);
    }
    if (validData.announcements !== undefined) {
      allowEntityPersist(STORAGE_KEYS.announcements);
      setAnnouncements(validData.announcements);
    }
    if (validData.dutySchedule !== undefined) {
      allowEntityPersist(STORAGE_KEYS.duties);
      setDutySchedule(validData.dutySchedule);
    }

    logAction('Импорт базы данных из JSON успешно завершен', 'system');
    showToast('База данных успешно импортирована из JSON');
    return true;
  };

  return (
    <DormitoryContext.Provider
      value={{
        activeRole,
        setActiveRole: handleSetActiveRole,
        currentUser,
        switchUser,
        allUsers,
        commandantUser,
        changeUserRole,
        currentTab,
        setCurrentTab,
        floorMapTarget,
        openFloorMapAt,
        clearFloorMapTarget,
        toast,
        showToast,
        clearToast,
        students,
        rooms,
        requests,
        payments,
        logs,
        announcements,
        dutySchedule,
        addStudent,
        updateStudent,
        deleteStudent,
        settleStudent,
        evictStudent,
        addRoom,
        updateRoom,
        deleteRoom,
        createRequest,
        updateRequestStatus,
        addPayment,
        updatePaymentStatus,
        generateMonthlyBills,
        addAnnouncement,
        deleteAnnouncement,
        toggleDutyCompleted,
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
