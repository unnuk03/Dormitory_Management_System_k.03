/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect } from 'react';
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

interface DormitoryContextType {
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  currentUser: User;
  switchUser: (userId: number) => void;
  allUsers: User[];
  commandantUser: User | undefined;
  changeUserRole: (userId: number, newRole: UserRole) => void;
  
  // Navigation
  currentTab: NavigationTab;
  setCurrentTab: (tab: NavigationTab) => void;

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
  updateRoom: (room: Room) => void;
  deleteRoom: (id: number) => boolean;

  createRequest: (request: Omit<ServiceRequest, 'id' | 'createdAt' | 'status'>) => ServiceRequest;
  updateRequestStatus: (requestId: number, status: ServiceRequest['status'], assignedUser?: string, resolutionNote?: string) => void;

  addPayment: (payment: Omit<Payment, 'id' | 'receiptNumber'>) => Payment;
  updatePaymentStatus: (paymentId: number, status: Payment['status'], paymentMethod?: Payment['paymentMethod']) => void;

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

const STORAGE_KEY = 'dormitory_management_db_v3';

const DormitoryContext = createContext<DormitoryContextType | undefined>(undefined);

export const DormitoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [students, setStudents] = useState<Student[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_students`);
    return saved ? JSON.parse(saved) : INITIAL_STUDENTS;
  });

  const [rooms, setRooms] = useState<Room[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_rooms`);
    return saved ? JSON.parse(saved) : INITIAL_ROOMS;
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
  const [currentTab, setCurrentTab] = useState<NavigationTab>('home'); // Default to Главная страница

  const commandantUser = allUsers.find(u => u.role === 'Комендант') || INITIAL_USERS[1];

  // Recalculate room free spaces based on active students (excluding service rooms)
  const recalculateFreeSpaces = (currentRooms: Room[], currentStudents: Student[]): Room[] => {
    return currentRooms.map(room => {
      if (room.isServiceRoom) {
        return { ...room, freeSpaces: 0 };
      }
      const occupantsCount = currentStudents.filter(
        s => s.roomId === room.id && s.status === 'Проживает'
      ).length;
      return {
        ...room,
        freeSpaces: Math.max(0, room.capacity - occupantsCount),
      };
    });
  };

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

  // Keep rooms freeSpaces accurate
  useEffect(() => {
    setRooms(prevRooms => recalculateFreeSpaces(prevRooms, students));
  }, [students.length]);

  const logAction = (action: string, category: AuditLog['category']) => {
    const now = new Date();
    const timestamp = now.toISOString().replace('T', ' ').slice(0, 19);
    const newLog: AuditLog = {
      id: Date.now(),
      timestamp,
      username: currentUser.username,
      role: activeRole,
      action,
      category,
    };
    setLogs(prev => [newLog, ...prev]);
  };

  // Switch role and maintain tab permissions
  const handleSetActiveRole = (role: UserRole) => {
    setActiveRole(role);
    const matched = allUsers.find(u => u.role === role);
    if (matched) {
      setCurrentUser(matched);
    }
    // If student, restrict forbidden tabs
    if (role === 'Студент') {
      if (['dashboard', 'floormap', 'students', 'rooms', 'billing', 'users', 'audit'].includes(currentTab)) {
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
        if (['dashboard', 'floormap', 'students', 'rooms', 'billing', 'users', 'audit'].includes(currentTab)) {
          setCurrentTab('home');
        }
      }
      logAction(`Смена пользователя: ${user.fullName} (${user.role})`, 'system');
    }
  };

  // Admin capability: Change User Role (e.g. give Commandant rights!)
  const changeUserRole = (userId: number, newRole: UserRole) => {
    const targetUser = allUsers.find(u => u.id === userId);
    if (!targetUser) return;

    setAllUsers(prev => prev.map(u => {
      if (u.id === userId) {
        return {
          ...u,
          role: newRole,
          office: newRole === 'Комендант' ? 'Кабинет коменданта № 100' : u.office,
          officeHours: newRole === 'Комендант' ? 'Пн–Пт: 08:30 – 17:30' : u.officeHours,
          statusNotice: newRole === 'Комендант' ? 'На рабочем месте' : u.statusNotice,
        };
      }
      return u;
    }));

    if (currentUser.id === userId) {
      setActiveRole(newRole);
      setCurrentUser(prev => ({ ...prev, role: newRole }));
    }

    logAction(`Администратор ${currentUser.fullName} изменил права доступа пользователя ${targetUser.fullName} на «${newRole}»`, 'users');
  };

  // Student CRUD
  const addStudent = (studentData: Omit<Student, 'id'>): Student => {
    const newId = students.length > 0 ? Math.max(...students.map(s => s.id)) + 1 : 101;
    const newStudent: Student = { ...studentData, id: newId };
    setStudents(prev => [newStudent, ...prev]);
    logAction(`Добавлен студент: ${newStudent.fullName} (${newStudent.faculty})`, 'students');
    return newStudent;
  };

  const updateStudent = (updatedStudent: Student) => {
    setStudents(prev => prev.map(s => s.id === updatedStudent.id ? updatedStudent : s));
    logAction(`Обновлены данные студента: ${updatedStudent.fullName}`, 'students');
  };

  const deleteStudent = (id: number) => {
    const student = students.find(s => s.id === id);
    if (!student) return;
    setStudents(prev => prev.filter(s => s.id !== id));
    logAction(`Удален студент: ${student.fullName}`, 'students');
  };

  const settleStudent = (studentId: number, roomId: number, date?: string): boolean => {
    const targetRoom = rooms.find(r => r.id === roomId);
    const targetStudent = students.find(s => s.id === studentId);
    if (!targetRoom || !targetStudent) return false;
    if (targetRoom.isServiceRoom || targetRoom.freeSpaces <= 0) return false;

    const settlementDate = date || new Date().toISOString().split('T')[0];
    setStudents(prev => prev.map(s => {
      if (s.id === studentId) {
        return { ...s, roomId: targetRoom.id, status: 'Проживает', settlementDate };
      }
      return s;
    }));
    logAction(`Заселение студента ${targetStudent.fullName} в комн. ${targetRoom.roomNumber} (${targetRoom.block})`, 'students');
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
    return newRoom;
  };

  const updateRoom = (updatedRoom: Room) => {
    setRooms(prev => prev.map(r => r.id === updatedRoom.id ? updatedRoom : r));
    logAction(`Обновлены параметры комнаты ${updatedRoom.roomNumber}`, 'rooms');
  };

  const deleteRoom = (id: number): boolean => {
    const room = rooms.find(r => r.id === id);
    if (!room) return false;
    const occupants = students.filter(s => s.roomId === id && s.status === 'Проживает');
    if (occupants.length > 0) return false;

    setRooms(prev => prev.filter(r => r.id !== id));
    logAction(`Удалена комната ${room.roomNumber}`, 'rooms');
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
  };

  // Payments
  const addPayment = (paymentData: Omit<Payment, 'id' | 'receiptNumber'>): Payment => {
    const newId = payments.length > 0 ? Math.max(...payments.map(p => p.id)) + 1 : 1;
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const receiptNumber = `КВ-2026-${randomCode}`;
    const newPayment: Payment = { ...paymentData, id: newId, receiptNumber };
    setPayments(prev => [newPayment, ...prev]);
    logAction(`Зарегистрирован платеж: ${newPayment.receiptNumber} (${newPayment.studentName}, ${newPayment.amount} сом)`, 'payments');
    return newPayment;
  };

  const updatePaymentStatus = (paymentId: number, status: Payment['status'], paymentMethod?: Payment['paymentMethod']) => {
    setPayments(prev => prev.map(p => p.id === paymentId ? { ...p, status, paymentMethod: paymentMethod || p.paymentMethod || 'Онлайн' } : p));
    logAction(`Статус квитанции #${paymentId} изменен на «${status}»`, 'payments');
  };

  // Announcements
  const addAnnouncement = (annData: Omit<Announcement, 'id' | 'date'>) => {
    const newId = announcements.length > 0 ? Math.max(...announcements.map(a => a.id)) + 1 : 1;
    const date = new Date().toISOString().split('T')[0];
    const newAnn: Announcement = { ...annData, id: newId, date };
    setAnnouncements(prev => [newAnn, ...prev]);
    logAction(`Опубликовано объявление: «${newAnn.title}»`, 'system');
  };

  const deleteAnnouncement = (id: number) => {
    setAnnouncements(prev => prev.filter(a => a.id !== id));
    logAction(`Удалено объявление #${id}`, 'system');
  };

  // Duty Schedule toggle
  const toggleDutyCompleted = (dutyId: number) => {
    setDutySchedule(prev => prev.map(d => d.id === dutyId ? { ...d, isCompleted: !d.isCompleted } : d));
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
        setRooms(data.rooms);
        if (data.requests) setRequests(data.requests);
        if (data.payments) setPayments(data.payments);
        if (data.logs) setLogs(data.logs);
        if (data.users) setAllUsers(data.users);
        if (data.announcements) setAnnouncements(data.announcements);
        if (data.dutySchedule) setDutySchedule(data.dutySchedule);
        logAction('Импорт базы данных из JSON успешно завершен', 'system');
        return true;
      }
      return false;
    } catch {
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
