import {
  apiClient,
  ApiClientError,
  clearAntiforgeryToken,
  fetchAntiforgeryToken,
} from './client';
import { UserRole } from '../types/dormitory';

export type BackendSystemRole = 'Admin' | 'Commandant' | 'Student';

interface RawAuthUserResponse {
  id?: unknown;
  email?: unknown;
  fullName?: unknown;
  role?: unknown;
  studentId?: unknown;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: BackendSystemRole;
  uiRole: UserRole;
  studentId: number | null;
}

const BACKEND_TO_UI_ROLE_MAP: Record<BackendSystemRole, UserRole> = {
  Admin: 'Администратор',
  Commandant: 'Комендант',
  Student: 'Студент',
};

export function mapBackendRoleToUiRole(role: string): UserRole | null {
  if (role === 'Admin' || role === 'Commandant' || role === 'Student') {
    return BACKEND_TO_UI_ROLE_MAP[role];
  }
  return null;
}

function parseAuthenticatedUser(raw: unknown): AuthenticatedUser {
  if (typeof raw !== 'object' || raw === null) {
    throw new ApiClientError({
      message: 'Сервер вернул некорректный профиль пользователя.',
      status: 500,
    });
  }

  const candidate = raw as RawAuthUserResponse;
  const id = typeof candidate.id === 'string' ? candidate.id.trim() : '';
  const email = typeof candidate.email === 'string' ? candidate.email.trim() : '';
  const fullName = typeof candidate.fullName === 'string' ? candidate.fullName.trim() : '';
  const rawRole = typeof candidate.role === 'string' ? candidate.role.trim() : '';
  const uiRole = mapBackendRoleToUiRole(rawRole);

  if (!id || !email || !uiRole) {
    throw new ApiClientError({
      message: 'Учётная запись не имеет корректной системной роли.',
      status: 403,
      errorCode: 'INVALID_ROLE_CONFIGURATION',
    });
  }

  const studentId =
    typeof candidate.studentId === 'number' && Number.isInteger(candidate.studentId) && candidate.studentId > 0
      ? candidate.studentId
      : null;

  return {
    id,
    email,
    fullName: fullName || email,
    role: rawRole as BackendSystemRole,
    uiRole,
    studentId,
  };
}

export async function initializeAntiforgery(): Promise<void> {
  await fetchAntiforgeryToken({ forceRefresh: true });
}

export async function fetchCurrentUser(): Promise<AuthenticatedUser> {
  const payload = await apiClient.get<unknown>('/api/auth/me', {
    timeoutMs: 6000,
  });
  return parseAuthenticatedUser(payload);
}

export async function loginWithCredentials(email: string, password: string): Promise<AuthenticatedUser> {
  await apiClient.post<unknown>(
    '/api/auth/login',
    {
      email: email.trim(),
      password,
    },
    { timeoutMs: 8000 }
  );

  // После смены Identity-контекста (anonymous -> authenticated) обновляем Antiforgery-токен
  clearAntiforgeryToken();
  await fetchAntiforgeryToken({ forceRefresh: true });

  return await fetchCurrentUser();
}

export interface ServerStudentProfile {
  id: number;
  fullName: string;
  faculty: string;
  course: number;
  passportData: string;
  phone: string;
  status: string;
  gender: string;
  avatarUrl: string | null;
  roomId: number | null;
  roomNumber: string | null;
  block: string | null;
  floor: number | null;
  settlementDate: string | null;
}

interface RawStudentProfileResponse {
  id?: unknown;
  fullName?: unknown;
  faculty?: unknown;
  course?: unknown;
  passportData?: unknown;
  phone?: unknown;
  status?: unknown;
  gender?: unknown;
  avatarUrl?: unknown;
  roomId?: unknown;
  roomNumber?: unknown;
  block?: unknown;
  floor?: unknown;
  settlementDate?: unknown;
}

function parseServerStudentProfile(raw: unknown): ServerStudentProfile | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }

  const candidate = raw as RawStudentProfileResponse;
  const id = typeof candidate.id === 'number' && Number.isInteger(candidate.id) && candidate.id > 0
    ? candidate.id
    : null;
  const fullName = typeof candidate.fullName === 'string' ? candidate.fullName.trim() : '';

  if (!id || !fullName) {
    return null;
  }

  return {
    id,
    fullName,
    faculty: typeof candidate.faculty === 'string' ? candidate.faculty.trim() : '',
    course: typeof candidate.course === 'number' && Number.isFinite(candidate.course) ? candidate.course : 1,
    passportData: typeof candidate.passportData === 'string' ? candidate.passportData : '',
    phone: typeof candidate.phone === 'string' ? candidate.phone : '',
    status: typeof candidate.status === 'string' && candidate.status.trim() ? candidate.status.trim() : 'Проживает',
    gender: typeof candidate.gender === 'string' && candidate.gender.trim() ? candidate.gender.trim() : 'мужской',
    avatarUrl: typeof candidate.avatarUrl === 'string' && candidate.avatarUrl.trim() ? candidate.avatarUrl.trim() : null,
    roomId:
      typeof candidate.roomId === 'number' && Number.isInteger(candidate.roomId) && candidate.roomId > 0
        ? candidate.roomId
        : null,
    roomNumber: typeof candidate.roomNumber === 'string' && candidate.roomNumber.trim() ? candidate.roomNumber.trim() : null,
    block: typeof candidate.block === 'string' && candidate.block.trim() ? candidate.block.trim() : null,
    floor: typeof candidate.floor === 'number' && Number.isFinite(candidate.floor) ? candidate.floor : null,
    settlementDate:
      typeof candidate.settlementDate === 'string' && candidate.settlementDate.trim()
        ? candidate.settlementDate.trim()
        : null,
  };
}

export async function fetchCurrentStudentProfile(signal?: AbortSignal): Promise<ServerStudentProfile | null> {
  const payload = await apiClient.get<unknown>('/api/auth/student-profile', {
    signal,
    allowStatuses: [404],
    timeoutMs: 6000,
  });

  if (
    typeof payload === 'object' &&
    payload !== null &&
    'status' in payload &&
    (payload as { status?: unknown }).status === 404
  ) {
    return null;
  }

  return parseServerStudentProfile(payload);
}

export async function logoutCurrentSession(): Promise<void> {
  try {
    await apiClient.post<void>('/api/auth/logout', undefined, {
      allowStatuses: [401],
      timeoutMs: 6000,
    });
  } finally {
    clearAntiforgeryToken();
    try {
      await fetchAntiforgeryToken({ forceRefresh: true });
    } catch {
      // Игнорируем ошибку обновления анонимного CSRF-токена при недоступности сервера
    }
  }
}
