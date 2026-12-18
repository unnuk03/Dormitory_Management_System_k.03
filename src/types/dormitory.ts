/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'Администратор' | 'Комендант' | 'Студент';

export interface User {
  id: string | number;
  username: string;
  fullName: string;
  role: UserRole;
  email: string;
  phone?: string;
  office?: string; // e.g. "Кабинет коменданта (1 этаж, рядом с главным входом)"
  officeHours?: string; // e.g. "Пн–Пт: 08:30 – 17:30"
  statusNotice?: string; // e.g. "На рабочем месте" | "Обход общежития"
  avatar?: string;
  studentId?: number; // Linked student record for student role
  createdAt?: string;
}

export type StudentStatus = 'Проживает' | 'Ожидает заселения' | 'Выселен';

export interface Student {
  id: number;
  fullName: string;
  faculty: string;
  course: number;
  passportData: string;
  contacts: string;
  status: StudentStatus;
  settlementDate?: string | null;
  roomId?: number | null;
  avatar?: string;
  gender: 'мужской' | 'женский';
}

export interface DormitoryBlock {
  id: number;
  code: string;
  name: string;
  roomSuffix: string;
  floorsCount: number; // >= 2: 1-й этаж — служебный, этажи 2..floorsCount — жилые
  livingRoomsPerFloor: number;
  hasElevator: boolean;
  isActive: boolean;
  description?: string;
  // Server aggregates (read-only from Backend API)
  createdAt?: string;
  livingRoomsCount?: number;
  serviceRoomsCount?: number;
  archivedRoomsCount?: number;
  totalCapacity?: number;
  serverOccupiedSpaces?: number;
  serverFreeSpaces?: number;
}

export type ServiceRoomType =
  | 'kitchen'
  | 'laundry'
  | 'study'
  | 'restroom'
  | 'commandant_office'
  | 'technical'
  | 'elevator';

export interface RoomEquipmentItem {
  id: number;
  itemName: string;
  quantity: number;
}

export interface Room {
  id: number;
  roomNumber: string;
  block: string; // e.g. 'Корпус А', 'Корпус Б', или новый корпус
  blockId?: number;
  floor: number; // 1 = служебный, 2..N = жилые этажи
  capacity: number; // 0 для служебных помещений, >= 1 для жилых
  freeSpaces: number; // Эффективное свободное число мест (с учётом временного локального расчёта по students)
  serverOccupiedSpaces?: number; // Серверный агрегат occupiedSpaces из PostgreSQL (не перезаписывается)
  serverFreeSpaces?: number; // Серверный агрегат freeSpaces из PostgreSQL (не перезаписывается)
  localOccupiedSpaces?: number; // Временная занятость по локальному массиву students
  genderPreference: 'мужской' | 'женский' | 'любой' | null;
  type: 'Стандарт' | 'Комфорт' | 'Блочный' | null;
  hasBalcony?: boolean;
  notes?: string;
  // Service room fields
  isServiceRoom?: boolean;
  serviceType?: ServiceRoomType | null;
  serviceTypeId?: number | null;
  serviceTypeCode?: string | null;
  serviceTypeName?: string | null;
  equipment?: string[];
  equipmentItems?: RoomEquipmentItem[];
  operatingHours?: string;
  statusNotes?: string;
  isArchived?: boolean;
}

export type RequestType = 
  | 'Сантехника'
  | 'Электрика'
  | 'Мебель'
  | 'Бытовые вопросы'
  | 'Переселение'
  | 'Интернет / Сеть';

export type RequestStatus = 'Новая' | 'В работе' | 'Выполнена' | 'Отклонена';
export type RequestPriority = 'Обычный' | 'Срочный' | 'Аварийный';

export interface ServiceRequest {
  id: number;
  requestType: RequestType;
  description: string;
  status: RequestStatus;
  priority: RequestPriority;
  assignedUser: string;
  studentId: number;
  studentName: string;
  roomNumber: string;
  createdAt: string;
  completedAt?: string;
  resolutionNote?: string;
}

export type PaymentStatus = 'Оплачено' | 'Ожидает оплаты' | 'Задолженность';

export interface Payment {
  id: number;
  receiptNumber: string;
  studentId: number;
  studentName: string;
  roomNumber: string;
  amount: number;
  period: string; // e.g. "Октябрь 2026", "1 семестр 2026/2027"
  date: string;
  status: PaymentStatus;
  paymentMethod?: 'Онлайн' | 'Банковский перевод' | 'Касса вуза';
}

export interface Announcement {
  id: number;
  title: string;
  content: string;
  category: 'Важное' | 'Санитарный день' | 'Событие' | 'Ремонт';
  date: string;
  author: string;
  isPinned?: boolean;
}

export type DutyArea =
  | 'Общая кухня (1 этаж)'
  | 'Читальный зал (1 этаж)'
  | 'Прачечная (1 этаж)'
  | 'Санузлы (1 этаж)'
  | 'Техническое помещение (1 этаж)'
  | 'Коридор и холл'
  | 'Кухня этажа'
  | 'Читальный зал';

export interface DutySchedule {
  id: number;
  date: string;
  dayOfWeek: string;
  roomNumber: string;
  block: string;
  floor: number; // Этаж проживания дежурной комнаты (2..N)
  residentFloor?: number;
  dutyBlock?: string;
  dutyFloor?: number; // Этаж объекта дежурства (1 или 2..N)
  dutyRoomId?: number;
  dutyTargetKind?: 'service_room' | 'architectural_zone';
  area: DutyArea;
  responsibleStudents: string[];
  isCompleted: boolean;
}

export interface AuditLog {
  id: number;
  timestamp: string;
  username: string;
  role: string;
  action: string;
  category: 'students' | 'rooms' | 'requests' | 'payments' | 'users' | 'system';
}

export type NavigationTab = 
  | 'home'
  | 'dashboard'
  | 'floormap'
  | 'students'
  | 'rooms'
  | 'requests'
  | 'billing'
  | 'users'
  | 'audit'
  | 'student_portal'
  | 'student_duties';
