/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'Администратор' | 'Комендант' | 'Студент';

export interface User {
  id: number;
  username: string;
  fullName: string;
  role: UserRole;
  email: string;
  phone?: string;
  office?: string; // e.g. "Кабинет коменданта № 100 (1 этаж)"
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

export interface Room {
  id: number;
  roomNumber: string;
  block: string; // 'Корпус А' | 'Корпус Б'
  floor: number; // 1 | 2 | 3 | 4
  capacity: number; // e.g. 2, 3, 4
  freeSpaces: number;
  genderPreference: 'мужской' | 'женский' | 'любой';
  type: 'Стандарт' | 'Комфорт' | 'Блочный';
  hasBalcony?: boolean;
  notes?: string;
  // Service room fields
  isServiceRoom?: boolean;
  serviceType?: 'kitchen' | 'laundry' | 'study' | 'elevator' | 'restroom';
  equipment?: string[];
  operatingHours?: string;
  statusNotes?: string;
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

export interface DutySchedule {
  id: number;
  date: string;
  dayOfWeek: string;
  roomNumber: string;
  block: string;
  floor: number;
  area: 'Кухня этажа' | 'Коридор и холл' | 'Читальный зал';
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
