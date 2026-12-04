/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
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
  addStudent: (student: Omit<Student, 'id'>) => Student;
  updateStudent: (student: Student) => void;
  deleteStudent: (id: number) => void;
  settleStudent: (studentId: number, roomId: number, date?: string) => boolean;
  evictStudent: (studentId: number) => void;

  addRoom: (room: Omit<Room, 'id' | 'freeSpaces'>) => Room;
  updateRoom: (room: Room) => boolean;
  deleteRoom: (id: number) => boolean;

  createRequest: (request: Omit<ServiceRequest, 'id' | 'createdAt' | 'status'>) => ServiceRequest;
  updateRequestStatus: (requestId: number, status: ServiceRequest['status'], assignedUser?: string, resolutionNote?: string) => void;

  addPayment: (payment: Omit<Payment, 'id' | 'receiptNumber'>) => Payment;
  updatePaymentStatus: (paymentId: number, status: Payment['status'], paymentMethod?: Payment['paymentMethod']) => void;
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

const STORAGE_KEY = 'dormitory_management_db_v5';

const DormitoryContext = createContext<DormitoryContextType | undefined>(undefined);

export const recalculateFreeSpaces = (currentRooms: Room[], currentStudents: Student[]): Room[] => {
  return currentRooms.map(room => {
    if (room.isServiceRoom) {
      return room.freeSpaces === 0 ? room : { ...room, freeSpaces: 0 };
    }
    const occupantsCount = currentStudents.filter(
      s => s.roomId === room.id && s.status === 'Проживает'
    ).length;
    const nextFree = Math.max(0, room.capacity - occupantsCount);
    return room.freeSpaces === nextFree ? room : { ...room, freeSpaces: nextFree };
  });
};

export const DormitoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [students, setStudents] = useState<Student[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_students`);
    return saved ? JSON.parse(saved) : INITIAL_STUDENTS;
  });

  const [rooms, setRooms] = useState<Room[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_rooms`);
    const parsed: Room[] = saved ? JSON.parse(saved) : INITIAL_ROOMS;
    return parsed;
  });

  const [requests, setRequests] = useState<ServiceRequest[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_requests`);
    return saved ? JSON.parse(saved) : INITIAL_REQUESTS;
  });

  const [payments, setPayments] = useState<Payment[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_payments`);
    return saved ? JSON.parse(saved) : INITIAL_PAYMENTS;
  });

  const [logs, setLogs] = useState<AuditLog[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_logs`);
    return saved ? JSON.parse(saved) : INITIAL_LOGS;
  });

  const [allUsers, setAllUsers] = useState<User[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_users`);
    return saved ? JSON.parse(saved) : INITIAL_USERS;
  });

  const [announcements, setAnnouncements] = useState<Announcement[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_announcements`);
    return saved ? JSON.parse(saved) : INITIAL_ANNOUNCEMENTS;
  });

  const [dutySchedule, setDutySchedule] = useState<DutySchedule[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_duties`);
    return saved ? JSON.parse(saved) : INITIAL_DUTY_SCHEDULE;
  });

  const [currentUser, setCurrentUser] = useState<User>(() => allUsers[0] || INITIAL_USERS[0]);
  const [activeRole, setActiveRole] = useState<UserRole>('Администратор');
  const [currentTab, setCurrentTab] = useState<NavigationTab>('home');
  const [floorMapTarget, setFloorMapTarget] = useState<FloorMapTarget | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const commandantUser = allUsers.find(u => u.role === 'Комендант') || INITIAL_USERS[1];

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
  }, []);

  const clearToast = useCallback(() => {
    setToast(null);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setToast(curr => (curr?.id === toast.id ? null : curr));
    }, 3800);
    return () => clearTimeout(timer);
  }, [toast]);

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_students`, JSON.stringify(students));
  }, [students]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_rooms`, JSON.stringify(rooms));
  }, [rooms]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_requests`, JSON.stringify(requests));
  }, [requests]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_payments`, JSON.stringify(payments));
  }, [payments]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_logs`, JSON.stringify(logs));
  }, [logs]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_users`, JSON.stringify(allUsers));
  }, [allUsers]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_announcements`, JSON.stringify(announcements));
  }, [announcements]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_duties`, JSON.stringify(dutySchedule));
  }, [dutySchedule]);

  // Always keep room freeSpaces in sync with student room assignments and statuses
  useEffect(() => {
    setRooms(prevRooms => {
      const updated = recalculateFreeSpaces(prevRooms, students);
      const changed = updated.some((r, idx) => r.freeSpaces !== prevRooms[idx]?.freeSpaces);
      return changed ? updated : prevRooms;
    });
  }, [students]);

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
  const addStudent = (studentData: Omit<Student, 'id'>): Student => {
    const newId = students.length > 0 ? Math.max(...students.map(s => s.id)) + 1 : 101;
    const normalizedRoomId = studentData.status === 'Проживает' ? studentData.roomId : null;
    const newStudent: Student = { ...studentData, id: newId, roomId: normalizedRoomId };
    setStudents(prev => [newStudent, ...prev]);
    logAction(`Добавлен студент: ${newStudent.fullName} (${newStudent.faculty})`, 'students');
    showToast(`Студент ${newStudent.fullName} добавлен в реестр`);
    return newStudent;
  };

  const updateStudent = (updatedStudent: Student) => {
    const normalized: Student =
      updatedStudent.status === 'Проживает'
        ? updatedStudent
        : { ...updatedStudent, roomId: null };
    setStudents(prev => prev.map(s => s.id === normalized.id ? normalized : s));
    logAction(`Обновлены данные студента: ${normalized.fullName}`, 'students');
    showToast(`Данные студента ${normalized.fullName} обновлены`);
  };

  const deleteStudent = (id: number) => {
    const student = students.find(s => s.id === id);
    if (!student) return;
    setStudents(prev => prev.filter(s => s.id !== id));
    logAction(`Удален студент: ${student.fullName}`, 'students');
    showToast(`Запись о студенте ${student.fullName} удалена`, 'info');
  };

  const settleStudent = (studentId: number, roomId: number, date?: string): boolean => {
    const targetRoom = rooms.find(r => r.id === roomId);
    const targetStudent = students.find(s => s.id === studentId);
    if (!targetRoom || !targetStudent) return false;
    if (targetRoom.isServiceRoom) return false;

    const currentOccupants = students.filter(s => s.roomId === roomId && s.status === 'Проживает').length;
    if (currentOccupants >= targetRoom.capacity) return false;

    const settlementDate = date || new Date().toISOString().split('T')[0];
    setStudents(prev => prev.map(s => {
      if (s.id === studentId) {
        return { ...s, roomId: targetRoom.id, status: 'Проживает', settlementDate };
      }
      return s;
    }));
    logAction(`Заселение студента ${targetStudent.fullName} в комн. ${targetRoom.roomNumber} (${targetRoom.block})`, 'students');
    showToast(`${targetStudent.fullName} заселен(а) в комнату № ${targetRoom.roomNumber}`);
    return true;
  };

  const evictStudent = (studentId: number) => {
    const targetStudent = students.find(s => s.id === studentId);
    if (!targetStudent) return;
    const oldRoom = rooms.find(r => r.id === targetStudent.roomId);
    const roomStr = oldRoom ? oldRoom.roomNumber : 'комнаты';

    setStudents(prev => prev.map(s => {
      if (s.id === studentId) {
        return { ...s, roomId: null, status: 'Выселен' };
      }
      return s;
    }));
    logAction(`Выселение студента ${targetStudent.fullName} из комн. ${roomStr}`, 'students');
    showToast(`${targetStudent.fullName} выселен(а) из комнаты № ${roomStr}`, 'info');
  };

  // Room CRUD
  const addRoom = (roomData: Omit<Room, 'id' | 'freeSpaces'>): Room => {
    const newId = rooms.length > 0 ? Math.max(...rooms.map(r => r.id)) + 1 : 1;
    const newRoom: Room = {
      ...roomData,
      id: newId,
      freeSpaces: roomData.isServiceRoom ? 0 : roomData.capacity,
    };
    setRooms(prev => [...prev, newRoom]);
    logAction(`Добавлена комната ${newRoom.roomNumber} (${newRoom.block}, этаж ${newRoom.floor})`, 'rooms');
    showToast(`Комната № ${newRoom.roomNumber} добавлена в фонд`);
    return newRoom;
  };

  const updateRoom = (updatedRoom: Room): boolean => {
    const occupantsCount = students.filter(s => s.roomId === updatedRoom.id && s.status === 'Проживает').length;
    if (!updatedRoom.isServiceRoom && updatedRoom.capacity < occupantsCount) {
      showToast(`В комнате сейчас проживает ${occupantsCount} чел. Нельзя уменьшить вместимость ниже этого числа.`, 'error');
      return false;
    }

    const syncedRoom: Room = {
      ...updatedRoom,
      freeSpaces: updatedRoom.isServiceRoom ? 0 : Math.max(0, updatedRoom.capacity - occupantsCount),
    };
    setRooms(prev => prev.map(r => r.id === syncedRoom.id ? syncedRoom : r));
    logAction(`Обновлены параметры комнаты ${syncedRoom.roomNumber}`, 'rooms');
    showToast(`Параметры комнаты № ${syncedRoom.roomNumber} сохранены`);
    return true;
  };

  const deleteRoom = (id: number): boolean => {
    const room = rooms.find(r => r.id === id);
    if (!room) return false;
    const occupants = students.filter(s => s.roomId === id && s.status === 'Проживает');
    if (occupants.length > 0) return false;

    setRooms(prev => prev.filter(r => r.id !== id));
    logAction(`Удалена комната ${room.roomNumber}`, 'rooms');
    showToast(`Комната № ${room.roomNumber} удалена`, 'info');
    return true;
  };

  // Requests
  const createRequest = (reqData: Omit<ServiceRequest, 'id' | 'createdAt' | 'status'>): ServiceRequest => {
    const newId = requests.length > 0 ? Math.max(...requests.map(r => r.id)) + 1 : 1;
    const now = new Date();
    const createdAt = now.toISOString().replace('T', ' ').slice(0, 16);
    const newRequest: ServiceRequest = { ...reqData, id: newId, createdAt, status: 'Новая' };
    setRequests(prev => [newRequest, ...prev]);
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
    setRequests(prev => prev.map(req => {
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
    }));
    logAction(`Статус заявки #${requestId} изменен на «${status}»`, 'requests');
    showToast(`Заявка #${requestId}: статус обновлен на «${status}»`);
  };

  // Payments
  const addPayment = (paymentData: Omit<Payment, 'id' | 'receiptNumber'>): Payment => {
    const newId = payments.length > 0 ? Math.max(...payments.map(p => p.id)) + 1 : 1;
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const receiptNumber = `КВ-2026-${newId}${randomCode.toString().slice(-2)}`;
    const newPayment: Payment = { ...paymentData, id: newId, receiptNumber };
    setPayments(prev => [newPayment, ...prev]);
    logAction(`Зарегистрирован платеж: ${newPayment.receiptNumber} (${newPayment.studentName}, ${newPayment.amount} ₽)`, 'payments');
    showToast(`Квитанция ${newPayment.receiptNumber} для ${newPayment.studentName} создана`);
    return newPayment;
  };

  const updatePaymentStatus = (paymentId: number, status: Payment['status'], paymentMethod?: Payment['paymentMethod']) => {
    setPayments(prev => prev.map(p => p.id === paymentId ? { ...p, status, paymentMethod: paymentMethod || p.paymentMethod || 'Онлайн' } : p));
    logAction(`Статус квитанции #${paymentId} изменен на «${status}»`, 'payments');
    showToast(`Квитанция #${paymentId}: статус «${status}»`);
  };

  const generateMonthlyBills = (period: string, amount: number = 3500): number => {
    const settled = students.filter(s => s.status === 'Проживает');
    const existingIdsForPeriod = new Set(
      payments.filter(p => p.period === period).map(p => p.studentId)
    );
    const toBill = settled.filter(s => !existingIdsForPeriod.has(s.id));
    if (toBill.length === 0) {
      showToast(`Счета за период «${period}» уже сформированы для всех проживающих`, 'info');
      return 0;
    }

    const baseId = payments.length > 0 ? Math.max(...payments.map(p => p.id)) + 1 : 1;
    const today = new Date().toISOString().split('T')[0];

    const newBills: Payment[] = toBill.map((st, idx) => {
      const room = rooms.find(r => r.id === st.roomId);
      const id = baseId + idx;
      return {
        id,
        studentId: st.id,
        studentName: st.fullName,
        roomNumber: room ? room.roomNumber : 'Не назначена',
        amount,
        date: today,
        period,
        status: 'Ожидает оплаты',
        receiptNumber: `КВ-2026-${String(3000 + id)}`,
      };
    });

    setPayments(prev => [...newBills, ...prev]);
    logAction(`Массовое начисление счетов за «${period}»: сформировано ${newBills.length} квитанций по ${amount} ₽`, 'payments');
    showToast(`Сформировано ${newBills.length} новых счетов за «${period}»`);
    return newBills.length;
  };

  // Announcements
  const addAnnouncement = (annData: Omit<Announcement, 'id' | 'date'>) => {
    const newId = announcements.length > 0 ? Math.max(...announcements.map(a => a.id)) + 1 : 1;
    const date = new Date().toISOString().split('T')[0];
    const newAnn: Announcement = { ...annData, id: newId, date };
    setAnnouncements(prev => [newAnn, ...prev]);
    logAction(`Опубликовано объявление: «${newAnn.title}»`, 'system');
    showToast(`Объявление «${newAnn.title}» опубликовано`);
  };

  const deleteAnnouncement = (id: number) => {
    setAnnouncements(prev => prev.filter(a => a.id !== id));
    logAction(`Удалено объявление #${id}`, 'system');
    showToast('Объявление удалено', 'info');
  };

  // Duty Schedule toggle
  const toggleDutyCompleted = (dutyId: number) => {
    setDutySchedule(prev => prev.map(d => d.id === dutyId ? { ...d, isCompleted: !d.isCompleted } : d));
    showToast('Статус дежурства обновлен');
  };

  // Database Utilities
  const resetToDefaults = () => {
    setStudents(INITIAL_STUDENTS);
    setRooms(INITIAL_ROOMS);
    setRequests(INITIAL_REQUESTS);
    setPayments(INITIAL_PAYMENTS);
    setLogs(INITIAL_LOGS);
    setAllUsers(INITIAL_USERS);
    setAnnouncements(INITIAL_ANNOUNCEMENTS);
    setDutySchedule(INITIAL_DUTY_SCHEDULE);
    setCurrentUser(INITIAL_USERS[0]);
    setActiveRole('Администратор');
    setCurrentTab('home');

    localStorage.removeItem(`${STORAGE_KEY}_students`);
    localStorage.removeItem(`${STORAGE_KEY}_rooms`);
    localStorage.removeItem(`${STORAGE_KEY}_requests`);
    localStorage.removeItem(`${STORAGE_KEY}_payments`);
    localStorage.removeItem(`${STORAGE_KEY}_logs`);
    localStorage.removeItem(`${STORAGE_KEY}_users`);
    localStorage.removeItem(`${STORAGE_KEY}_announcements`);
    localStorage.removeItem(`${STORAGE_KEY}_duties`);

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
    try {
      const data = JSON.parse(jsonString);
      if (data.students && data.rooms && data.requests) {
        setStudents(data.students);
        setRooms(recalculateFreeSpaces(data.rooms, data.students));
        if (data.requests) setRequests(data.requests);
        if (data.payments) setPayments(data.payments);
        if (data.logs) setLogs(data.logs);
        if (data.users) setAllUsers(data.users);
        if (data.announcements) setAnnouncements(data.announcements);
        if (data.dutySchedule) setDutySchedule(data.dutySchedule);
        logAction('Импорт базы данных из JSON успешно завершен', 'system');
        showToast('База данных успешно импортирована из JSON');
        return true;
      }
      showToast('Ошибка импорта: неверная структура файла', 'error');
      return false;
    } catch {
      showToast('Ошибка импорта: некорректный JSON-файл', 'error');
      return false;
    }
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
