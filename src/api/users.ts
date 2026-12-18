import { BackendSystemRole, mapBackendRoleToUiRole } from './auth';
import { apiClient, ApiClientError } from './client';
import { UserRole } from '../types/dormitory';

export interface BackendUserDto {
  id: string;
  userName: string;
  email: string;
  fullName: string;
  role: string;
  phone: string | null;
  office: string | null;
  officeHours: string | null;
  statusNotice: string | null;
  studentId: number | null;
  studentFullName: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface ManagedUser {
  id: string;
  userName: string;
  email: string;
  fullName: string;
  backendRole: BackendSystemRole | null;
  uiRole: UserRole | null;
  rawRole: string;
  phone: string | null;
  office: string | null;
  officeHours: string | null;
  statusNotice: string | null;
  studentId: number | null;
  studentFullName: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface AvailableStudentOption {
  id: number;
  fullName: string;
  course: number;
  status: string;
}

export interface CreateUserInput {
  fullName: string;
  userName: string;
  email: string;
  password: string;
  role: UserRole;
  phone?: string;
  office?: string;
  officeHours?: string;
  statusNotice?: string;
  studentId?: number | null;
}

export interface CreateUserResponseDto {
  user: BackendUserDto;
  warning: string | null;
}

export interface CreateUserResult {
  user: ManagedUser;
  warning: string | null;
}

const UI_TO_BACKEND_ROLE_MAP: Record<UserRole, BackendSystemRole> = {
  Администратор: 'Admin',
  Комендант: 'Commandant',
  Студент: 'Student',
};

export function mapUiRoleToBackendRole(role: UserRole): BackendSystemRole {
  return UI_TO_BACKEND_ROLE_MAP[role];
}

function adaptUserDto(dto: BackendUserDto): ManagedUser {
  const rawRole = typeof dto.role === 'string' ? dto.role.trim() : '';
  const uiRole = mapBackendRoleToUiRole(rawRole);
  const backendRole =
    rawRole === 'Admin' || rawRole === 'Commandant' || rawRole === 'Student'
      ? (rawRole as BackendSystemRole)
      : null;

  return {
    id: dto.id,
    userName: dto.userName,
    email: dto.email,
    fullName: dto.fullName,
    backendRole,
    uiRole,
    rawRole,
    phone: dto.phone ?? null,
    office: dto.office ?? null,
    officeHours: dto.officeHours ?? null,
    statusNotice: dto.statusNotice ?? null,
    studentId: typeof dto.studentId === 'number' ? dto.studentId : null,
    studentFullName: dto.studentFullName ?? null,
    isActive: Boolean(dto.isActive),
    createdAt: dto.createdAt,
  };
}

export function extractUsersApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError) {
    const fieldErrors = error.problemDetails?.errors;
    if (fieldErrors && typeof fieldErrors === 'object') {
      const messages = Object.values(fieldErrors)
        .flat()
        .filter((msg): msg is string => typeof msg === 'string' && msg.trim().length > 0);
      if (messages.length > 0) {
        return messages.join(' ');
      }
    }

    if (typeof error.problemDetails?.detail === 'string' && error.problemDetails.detail.trim().length > 0) {
      return error.problemDetails.detail.trim();
    }

    if (error.message.trim().length > 0) {
      return error.message;
    }
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return fallback;
}

export async function fetchUsers(options?: {
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<ManagedUser[]> {
  const response = await apiClient.get<BackendUserDto[]>('/api/users', {
    signal: options?.signal,
    timeoutMs: options?.timeoutMs ?? 8000,
  });
  return Array.isArray(response) ? response.map(adaptUserDto) : [];
}

export async function fetchAvailableStudents(options?: {
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<AvailableStudentOption[]> {
  const response = await apiClient.get<AvailableStudentOption[]>('/api/users/available-students', {
    signal: options?.signal,
    timeoutMs: options?.timeoutMs ?? 8000,
  });
  return Array.isArray(response) ? response : [];
}

export async function createUserAccount(input: CreateUserInput): Promise<CreateUserResult> {
  const backendRole = mapUiRoleToBackendRole(input.role);

  const payload = {
    fullName: input.fullName.trim(),
    userName: input.userName.trim(),
    email: input.email.trim(),
    password: input.password,
    role: backendRole,
    phone: input.phone?.trim() || null,
    office: backendRole === 'Student' ? null : input.office?.trim() || null,
    officeHours: backendRole === 'Student' ? null : input.officeHours?.trim() || null,
    statusNotice: backendRole === 'Student' ? null : input.statusNotice?.trim() || null,
    studentId:
      backendRole === 'Student' && typeof input.studentId === 'number' && input.studentId > 0
        ? input.studentId
        : null,
  };

  const response = await apiClient.post<CreateUserResponseDto>('/api/users', payload, {
    timeoutMs: 10000,
  });

  return {
    user: adaptUserDto(response.user),
    warning: response.warning ?? null,
  };
}

export async function updateUserAccountRole(userId: string, role: UserRole): Promise<ManagedUser> {
  const backendRole = mapUiRoleToBackendRole(role);
  const response = await apiClient.patch<BackendUserDto>(
    `/api/users/${encodeURIComponent(userId)}/role`,
    { role: backendRole },
    { timeoutMs: 10000 }
  );
  return adaptUserDto(response);
}
