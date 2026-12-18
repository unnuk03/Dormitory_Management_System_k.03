/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Key,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  AvailableStudentOption,
  createUserAccount,
  extractUsersApiErrorMessage,
  fetchAvailableStudents,
  fetchUsers,
  ManagedUser,
  updateUserAccountRole,
} from '../api/users';
import { useDormitory } from '../context/DormitoryContext';
import { UserRole } from '../types/dormitory';

interface CreateUserFormState {
  fullName: string;
  userName: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: UserRole;
  phone: string;
  office: string;
  officeHours: string;
  studentId: string;
}

const INITIAL_CREATE_FORM: CreateUserFormState = {
  fullName: '',
  userName: '',
  email: '',
  password: '',
  confirmPassword: '',
  role: 'Комендант',
  phone: '',
  office: '',
  officeHours: '',
  studentId: '',
};

const PASSWORD_POLICY_HINT =
  'Минимум 8 символов, включая хотя бы одну цифру, заглавную и строчную латинскую букву.';

export const UserManagement: React.FC = () => {
  const { currentUser, activeRole, showToast } = useDormitory();

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  // Last creation feedback banner (shows warning if Student created without studentId)
  const [creationNotice, setCreationNotice] = useState<{
    message: string;
    warning: string | null;
  } | null>(null);

  // Create user modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreateUserFormState>(INITIAL_CREATE_FORM);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Available PostgreSQL students (when creating Student account)
  const [availableStudents, setAvailableStudents] = useState<AvailableStudentOption[]>([]);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [studentsLoadError, setStudentsLoadError] = useState<string | null>(null);

  // Role change modal state
  const [targetUser, setTargetUser] = useState<ManagedUser | null>(null);
  const [selectedNewRole, setSelectedNewRole] = useState<UserRole>('Комендант');
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);
  const [roleUpdateError, setRoleUpdateError] = useState<string | null>(null);

  const loadUsers = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setLoadError(null);

    try {
      const data = await fetchUsers({ signal });
      if (!signal?.aborted) {
        setUsers(data);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      if (!signal?.aborted) {
        setLoadError(
          extractUsersApiErrorMessage(
            error,
            'Не удалось загрузить список учётных записей с сервера.'
          )
        );
      }
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  const loadAvailableStudents = useCallback(async (signal?: AbortSignal) => {
    setIsLoadingStudents(true);
    setStudentsLoadError(null);

    try {
      const list = await fetchAvailableStudents({ signal });
      if (!signal?.aborted) {
        setAvailableStudents(list);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      if (!signal?.aborted) {
        setAvailableStudents([]);
        setStudentsLoadError(
          extractUsersApiErrorMessage(
            error,
            'Не удалось загрузить список доступных профилей студентов из PostgreSQL.'
          )
        );
      }
    } finally {
      if (!signal?.aborted) {
        setIsLoadingStudents(false);
      }
    }
  }, []);

  useEffect(() => {
    if (activeRole !== 'Администратор') return;

    const controller = new AbortController();
    void loadUsers(controller.signal);
    return () => controller.abort();
  }, [activeRole, loadUsers]);

  useEffect(() => {
    if (!isCreateModalOpen || createForm.role !== 'Студент' || activeRole !== 'Администратор') {
      return;
    }

    const controller = new AbortController();
    void loadAvailableStudents(controller.signal);
    return () => controller.abort();
  }, [isCreateModalOpen, createForm.role, activeRole, loadAvailableStudents]);

  if (activeRole !== 'Администратор') {
    return (
      <div className="p-12 text-center text-slate-500 bg-white rounded-xl border border-slate-200">
        <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto mb-2" />
        <h3 className="font-bold text-base text-slate-800">Доступ ограничен</h3>
        <p className="text-xs text-slate-500 mt-1">
          Раздел «Управление пользователями и правами доступа» доступен только Администратору системы.
        </p>
      </div>
    );
  }

  const filteredUsers = users.filter((user) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      user.fullName.toLowerCase().includes(query) ||
      user.userName.toLowerCase().includes(query) ||
      user.email.toLowerCase().includes(query);

    const matchesRole = roleFilter === 'all' || user.uiRole === roleFilter;
    return matchesSearch && matchesRole;
  });

  const openCreateModal = () => {
    setCreateForm(INITIAL_CREATE_FORM);
    setCreateError(null);
    setShowCreatePassword(false);
    setIsCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    if (isCreating) return;
    setIsCreateModalOpen(false);
    setCreateError(null);
  };

  const validatePasswordPolicy = (pwd: string): string | null => {
    if (pwd.length < 8) {
      return 'Пароль должен содержать не менее 8 символов.';
    }
    if (!/[0-9]/.test(pwd)) {
      return 'Пароль должен содержать хотя бы одну цифру (0–9).';
    }
    if (!/[A-Z]/.test(pwd)) {
      return 'Пароль должен содержать хотя бы одну заглавную латинскую букву (A–Z).';
    }
    if (!/[a-z]/.test(pwd)) {
      return 'Пароль должен содержать хотя бы одну строчную латинскую букву (a–z).';
    }
    return null;
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreating) return;

    const fullName = createForm.fullName.trim();
    const userName = createForm.userName.trim();
    const email = createForm.email.trim();

    if (fullName.length < 2) {
      setCreateError('Укажите ФИО пользователя (не менее 2 символов).');
      return;
    }
    if (userName.length < 2) {
      setCreateError('Укажите логин пользователя (не менее 2 символов).');
      return;
    }
    if (!/^[a-zA-Z0-9._@+-]+$/.test(userName)) {
      setCreateError('Логин может содержать только латинские буквы, цифры и символы . _ - @ +');
      return;
    }
    if (!email || !email.includes('@')) {
      setCreateError('Укажите корректный адрес электронной почты.');
      return;
    }

    const passwordError = validatePasswordPolicy(createForm.password);
    if (passwordError) {
      setCreateError(passwordError);
      return;
    }

    if (createForm.password !== createForm.confirmPassword) {
      setCreateError('Пароль и подтверждение пароля не совпадают.');
      return;
    }

    setIsCreating(true);
    setCreateError(null);

    try {
      const parsedStudentId =
        createForm.role === 'Студент' && createForm.studentId
          ? Number.parseInt(createForm.studentId, 10)
          : null;

      const result = await createUserAccount({
        fullName,
        userName,
        email,
        password: createForm.password,
        role: createForm.role,
        phone: createForm.phone,
        office: createForm.office,
        officeHours: createForm.officeHours,
        studentId: Number.isFinite(parsedStudentId) ? parsedStudentId : null,
      });

      setIsCreateModalOpen(false);
      setCreateForm(INITIAL_CREATE_FORM);

      const summary = `Учётная запись «${result.user.fullName}» (${result.user.email}) создана с ролью «${result.user.uiRole ?? result.user.rawRole}».`;
      setCreationNotice({
        message: summary,
        warning: result.warning,
      });

      showToast(
        result.warning ? `${summary} Профиль студента не привязан.` : summary,
        result.warning ? 'info' : 'success'
      );

      await loadUsers();
    } catch (error) {
      setCreateError(
        extractUsersApiErrorMessage(error, 'Не удалось создать учётную запись пользователя.')
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleApplyRoleChange = async () => {
    if (!targetUser || isUpdatingRole) return;

    if (targetUser.id === currentUser.id && selectedNewRole !== 'Администратор') {
      setRoleUpdateError('Нельзя снять роль Администратора у собственной учётной записи.');
      return;
    }

    setIsUpdatingRole(true);
    setRoleUpdateError(null);

    try {
      const updated = await updateUserAccountRole(targetUser.id, selectedNewRole);
      setTargetUser(null);
      showToast(
        `Роль пользователя ${updated.fullName} изменена на «${updated.uiRole ?? updated.rawRole}»`
      );
      await loadUsers();
    } catch (error) {
      setRoleUpdateError(
        extractUsersApiErrorMessage(error, 'Не удалось изменить роль пользователя.')
      );
    } finally {
      setIsUpdatingRole(false);
    }
  };

  const getRoleBadge = (role: UserRole | null) => {
    switch (role) {
      case 'Администратор':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Комендант':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Студент':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-700" />
            <span>Управление пользователями и правами доступа</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Реестр учётных записей ASP.NET Core Identity в PostgreSQL, создание аккаунтов и назначение ролей
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void loadUsers()}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Обновить</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Создать пользователя</span>
          </button>
        </div>
      </div>

      {/* Info card on permissions */}
      <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex items-start gap-3">
        <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold text-amber-950">Полномочия Администратора:</strong> Все изменения
          сохраняются непосредственно в ASP.NET Core Identity (PostgreSQL). Для входа через форму
          авторизации используется <strong>Email</strong> и заданный пароль. Каждой учётной записи
          назначается ровно одна роль: <strong>Администратор</strong>, <strong>Комендант</strong> или{' '}
          <strong>Студент</strong>.
        </div>
      </div>

      {/* Creation result banner */}
      {creationNotice && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-950 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold">{creationNotice.message}</div>
              {creationNotice.warning && (
                <div className="text-amber-900 bg-amber-100/80 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  <strong>Предупреждение:</strong> {creationNotice.warning}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCreationNotice(null)}
            aria-label="Скрыть уведомление"
            className="text-emerald-700 hover:text-emerald-950 p-1 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Server load error */}
      {loadError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Ошибка загрузки пользователей с сервера</div>
              <div className="text-red-700 mt-0.5">{loadError}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadUsers()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold transition-colors shrink-0 self-start sm:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Повторить</span>
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Поиск по ФИО, логину, email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-slate-500 whitespace-nowrap">Роль:</span>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full sm:w-48 py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white font-medium"
          >
            <option value="all">Все роли ({users.length})</option>
            <option value="Администратор">Администраторы</option>
            <option value="Комендант">Коменданты</option>
            <option value="Студент">Студенты</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {isLoading && users.length === 0 ? (
          <div className="p-10 flex items-center justify-center gap-2.5 text-xs text-slate-600">
            <Loader2 className="w-4 h-4 text-blue-700 animate-spin" />
            <span>Загрузка пользователей из ASP.NET Core Identity...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            {users.length === 0
              ? 'Учётные записи не найдены или сервер недоступен.'
              : 'По выбранным фильтрам пользователи не найдены.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Пользователь</th>
                  <th className="py-3 px-4">Логин / Email</th>
                  <th className="py-3 px-4">Роль и статус</th>
                  <th className="py-3 px-4">Контакты / Привязка</th>
                  <th className="py-3 px-4 text-right">Управление правами</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredUsers.map((user) => {
                  const isCurrent = user.id === currentUser.id;
                  const roleDisplay = user.uiRole ?? (user.rawRole || 'Не задана');

                  return (
                    <tr key={user.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* User profile */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center font-bold text-xs text-blue-900">
                            {user.fullName[0] || '?'}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 flex items-center gap-1.5 flex-wrap">
                              <span>{user.fullName}</span>
                              {isCurrent && (
                                <span className="text-[10px] bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.5 rounded font-semibold">
                                  Вы
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 truncate max-w-[220px]" title={user.id}>
                              ID: {user.id}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Username & Email */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-medium text-slate-900">@{user.userName}</div>
                        <div className="text-[11px] text-slate-500">{user.email}</div>
                      </td>

                      {/* Role & Status */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getRoleBadge(user.uiRole)}`}
                          >
                            {roleDisplay}
                          </span>
                          {!user.isActive && (
                            <span className="text-[10px] font-semibold text-red-600">
                              Отключён
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Contacts & Student Link */}
                      <td className="py-3.5 px-4 text-slate-600">
                        {user.phone ? (
                          <div className="font-mono text-[11px]">{user.phone}</div>
                        ) : (
                          <span className="text-slate-400 italic">Телефон не указан</span>
                        )}
                        {user.office && (
                          <div className="text-[11px] text-slate-500 mt-0.5">{user.office}</div>
                        )}
                        {user.uiRole === 'Студент' && (
                          <div className="text-[11px] mt-0.5">
                            {user.studentId ? (
                              <span className="text-emerald-700 font-medium">
                                Профиль Student #{user.studentId}
                                {user.studentFullName ? ` (${user.studentFullName})` : ''}
                              </span>
                            ) : (
                              <span className="text-amber-700">
                                Профиль Student в PostgreSQL не привязан
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Action button */}
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setTargetUser(user);
                            setRoleUpdateError(null);
                            setSelectedNewRole(
                              user.uiRole ?? 'Комендант'
                            );
                          }}
                          className="px-3 py-1.5 min-h-[36px] rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 text-xs font-semibold transition-colors border border-slate-200 whitespace-nowrap"
                        >
                          Изменить роль
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create User Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 my-auto animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-blue-700" />
                <span>Создание нового пользователя</span>
              </h3>
              <button
                type="button"
                disabled={isCreating}
                onClick={closeCreateModal}
                aria-label="Закрыть окно"
                className="text-slate-400 hover:text-slate-700 p-1 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateSubmit(e)} className="mt-4 space-y-4 text-xs" noValidate>
              {createError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span className="leading-snug">{createError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="create-fullName" className="block font-semibold text-slate-700 mb-1">
                    ФИО <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="create-fullName"
                    type="text"
                    required
                    disabled={isCreating}
                    value={createForm.fullName}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, fullName: e.target.value }))}
                    placeholder="Например: Соколова Анна Васильевна"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-blue-600 outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="create-userName" className="block font-semibold text-slate-700 mb-1">
                    Логин (латиница) <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="create-userName"
                    type="text"
                    required
                    disabled={isCreating}
                    value={createForm.userName}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, userName: e.target.value }))}
                    placeholder="komendant"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-blue-600 outline-none font-mono"
                  />
                </div>

                <div>
                  <label htmlFor="create-email" className="block font-semibold text-slate-700 mb-1">
                    Email (для входа) <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="create-email"
                    type="email"
                    required
                    disabled={isCreating}
                    value={createForm.email}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="user@dorm.univ.ru"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-blue-600 outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="create-password" className="block font-semibold text-slate-700 mb-1">
                    Пароль <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="create-password"
                      type={showCreatePassword ? 'text' : 'password'}
                      required
                      disabled={isCreating}
                      value={createForm.password}
                      onChange={(e) => setCreateForm((prev) => ({ ...prev, password: e.target.value }))}
                      placeholder="Надёжный пароль"
                      className="w-full pl-3 pr-9 py-2 rounded-lg border border-slate-200 focus:border-blue-600 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCreatePassword((prev) => !prev)}
                      aria-label={showCreatePassword ? 'Скрыть пароль' : 'Показать пароль'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                    >
                      {showCreatePassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="create-confirmPassword" className="block font-semibold text-slate-700 mb-1">
                    Подтверждение пароля <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="create-confirmPassword"
                    type={showCreatePassword ? 'text' : 'password'}
                    required
                    disabled={isCreating}
                    value={createForm.confirmPassword}
                    onChange={(e) =>
                      setCreateForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
                    }
                    placeholder="Повторите пароль"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-blue-600 outline-none"
                  />
                </div>

                <div className="sm:col-span-2 text-[11px] text-slate-500 -mt-1">
                  {PASSWORD_POLICY_HINT}
                </div>

                <div>
                  <label htmlFor="create-role" className="block font-semibold text-slate-700 mb-1">
                    Системная роль <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="create-role"
                    disabled={isCreating}
                    value={createForm.role}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        role: e.target.value as UserRole,
                        studentId: '',
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-blue-600 outline-none bg-white font-medium"
                  >
                    <option value="Комендант">Комендант</option>
                    <option value="Студент">Студент</option>
                    <option value="Администратор">Администратор</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="create-phone" className="block font-semibold text-slate-700 mb-1">
                    Телефон
                  </label>
                  <input
                    id="create-phone"
                    type="text"
                    disabled={isCreating}
                    value={createForm.phone}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, phone: e.target.value }))}
                    placeholder="+992 (92) 777-12-34"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-blue-600 outline-none"
                  />
                </div>

                {createForm.role !== 'Студент' && (
                  <>
                    <div>
                      <label htmlFor="create-office" className="block font-semibold text-slate-700 mb-1">
                        Кабинет / расположение
                      </label>
                      <input
                        id="create-office"
                        type="text"
                        disabled={isCreating}
                        value={createForm.office}
                        onChange={(e) => setCreateForm((prev) => ({ ...prev, office: e.target.value }))}
                        placeholder="Кабинет коменданта (1 этаж)"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-blue-600 outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="create-officeHours" className="block font-semibold text-slate-700 mb-1">
                        Часы приёма
                      </label>
                      <input
                        id="create-officeHours"
                        type="text"
                        disabled={isCreating}
                        value={createForm.officeHours}
                        onChange={(e) =>
                          setCreateForm((prev) => ({ ...prev, officeHours: e.target.value }))
                        }
                        placeholder="Пн–Сб: 09:00 – 18:00"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-blue-600 outline-none"
                      />
                    </div>
                  </>
                )}

                {createForm.role === 'Студент' && (
                  <div className="sm:col-span-2 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <label htmlFor="create-studentId" className="block font-semibold text-slate-800">
                      Привязка к профилю студента (PostgreSQL)
                    </label>

                    {isLoadingStudents ? (
                      <div className="flex items-center gap-2 text-slate-500 py-1">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Проверка свободных записей Student на сервере...</span>
                      </div>
                    ) : studentsLoadError ? (
                      <div className="text-amber-800">{studentsLoadError}</div>
                    ) : availableStudents.length > 0 ? (
                      <select
                        id="create-studentId"
                        disabled={isCreating}
                        value={createForm.studentId}
                        onChange={(e) =>
                          setCreateForm((prev) => ({ ...prev, studentId: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-blue-600 outline-none bg-white"
                      >
                        <option value="">Без привязки к профилю (studentId = null)</option>
                        {availableStudents.map((st) => (
                          <option key={st.id} value={st.id}>
                            #{st.id} — {st.fullName} ({st.course} курс, {st.status})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="text-[11px] text-amber-800 leading-relaxed">
                        В таблице <code className="font-mono">students</code> в PostgreSQL пока нет
                        свободных записей. Учётная запись будет создана без{' '}
                        <code className="font-mono">studentId</code> и с предупреждением сервера (фиктивная
                        привязка не создаётся).
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isCreating}
                  onClick={closeCreateModal}
                  className="px-4 py-2 min-h-[40px] rounded-lg text-slate-700 hover:bg-slate-100 font-medium disabled:opacity-50"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="inline-flex items-center gap-2 px-5 py-2 min-h-[40px] rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white font-semibold shadow-sm transition-colors"
                >
                  {isCreating && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isCreating ? 'Создание...' : 'Создать пользователя'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Role Change Modal */}
      {targetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <Key className="w-4 h-4 text-blue-600" />
                <span>Назначение прав доступа</span>
              </h3>
              <button
                type="button"
                disabled={isUpdatingRole}
                onClick={() => setTargetUser(null)}
                aria-label="Закрыть окно"
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              {roleUpdateError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{roleUpdateError}</span>
                </div>
              )}

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full overflow-hidden bg-blue-100 font-bold flex items-center justify-center shrink-0 text-blue-900">
                  {targetUser.fullName[0] || '?'}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-xs text-slate-900 truncate">{targetUser.fullName}</div>
                  <div className="text-[11px] text-slate-500">
                    Текущая роль:{' '}
                    <span className="font-semibold text-slate-800">
                      {targetUser.uiRole ?? targetUser.rawRole}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Выберите новую роль для пользователя:
                </label>
                <div className="space-y-2">
                  {(['Комендант', 'Администратор', 'Студент'] as UserRole[]).map((r) => {
                    const isSelfDemotionBlocked =
                      targetUser.id === currentUser.id && r !== 'Администратор';
                    return (
                      <label
                        key={r}
                        className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                          isSelfDemotionBlocked
                            ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                            : selectedNewRole === r
                              ? 'bg-blue-50/70 border-blue-400 ring-1 ring-blue-400 cursor-pointer'
                              : 'hover:bg-slate-50 border-slate-200 cursor-pointer'
                        }`}
                      >
                        <input
                          type="radio"
                          name="roleOption"
                          value={r}
                          disabled={isSelfDemotionBlocked || isUpdatingRole}
                          checked={selectedNewRole === r}
                          onChange={() => {
                            setSelectedNewRole(r);
                            setRoleUpdateError(null);
                          }}
                          className="mt-0.5 text-blue-600 focus:ring-blue-500"
                        />
                        <div>
                          <div className="font-bold text-slate-900">{r}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {r === 'Комендант' &&
                              'Оперативное расселение, 2D-карта комнат, приём оплат и заявок на ремонт.'}
                            {r === 'Администратор' &&
                              'Глобальный контроль: управление учётными записями, ролями и настройками системы.'}
                            {r === 'Студент' &&
                              'Личный кабинет жильца: пропуск, комната, заявки и квитанции.'}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {targetUser.id === currentUser.id && (
                <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  Нельзя снять роль Администратора у собственной активной учётной записи.
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isUpdatingRole}
                  onClick={() => setTargetUser(null)}
                  className="px-4 py-2 min-h-[40px] rounded-lg text-slate-700 hover:bg-slate-100 font-medium disabled:opacity-50"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  disabled={isUpdatingRole}
                  onClick={() => void handleApplyRoleChange()}
                  className="inline-flex items-center gap-2 px-5 py-2 min-h-[40px] rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white font-semibold shadow-sm transition-colors"
                >
                  {isUpdatingRole && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isUpdatingRole ? 'Сохранение...' : 'Применить права'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
