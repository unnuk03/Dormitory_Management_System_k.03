/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  ShieldCheck, 
  UserCheck, 
  UserX, 
  UserPlus, 
  Search, 
  Key, 
  Mail, 
  Phone, 
  MapPin, 
  Check, 
  AlertCircle,
  Building2,
  X
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { User, UserRole } from '../types/dormitory';

export const UserManagement: React.FC = () => {
  const { allUsers, changeUserRole, currentUser, activeRole } = useDormitory();
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  
  // State for changing role modal
  const [targetUser, setTargetUser] = useState<User | null>(null);
  const [selectedNewRole, setSelectedNewRole] = useState<UserRole>('Комендант');

  const filteredUsers = allUsers.filter(user => {
    const matchesSearch = 
      user.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesRole = roleFilter === 'all' || user.role === roleFilter;

    return matchesSearch && matchesRole;
  });

  const handleApplyRoleChange = () => {
    if (!targetUser) return;
    changeUserRole(targetUser.id, selectedNewRole);
    setTargetUser(null);
  };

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
            Назначение прав комендантов, управление учетными записями персонала и разграничение привилегий
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold px-3 py-1.5 bg-blue-50 text-blue-800 rounded-lg border border-blue-200">
          <span>Текущий администратор: {currentUser.fullName}</span>
        </div>
      </div>

      {/* Info card on permissions */}
      <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex items-start gap-3">
        <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold text-amber-950">Полномочия Администратора:</strong> Вы можете предоставить любому пользователю статус <strong>«Комендант»</strong> (для оперативного расселения, управления заявками на ремонт и фиксации оплат), перевести в статус <strong>«Студент»</strong> или назначить со-администратором. Каждое изменение автоматически протоколируется в системном аудите безопасности.
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Поиск по имени, логину, почте..."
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
            <option value="all">Все роли ({allUsers.length})</option>
            <option value="Администратор">Администраторы</option>
            <option value="Комендант">Коменданты</option>
            <option value="Студент">Студенты</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4">Пользователь</th>
                <th className="py-3 px-4">Логин / Email</th>
                <th className="py-3 px-4">Текущая роль</th>
                <th className="py-3 px-4">Контакты и кабинет</th>
                <th className="py-3 px-4 text-right">Управление правами</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredUsers.map(user => {
                const isCurrent = user.id === currentUser.id;

                const getRoleBadge = (role: UserRole) => {
                  switch (role) {
                    case 'Администратор':
                      return 'bg-purple-50 text-purple-700 border-purple-200';
                    case 'Комендант':
                      return 'bg-blue-50 text-blue-700 border-blue-200';
                    case 'Студент':
                      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
                  }
                };

                return (
                  <tr key={user.id} className="hover:bg-slate-50/70 transition-colors">
                    
                    {/* User profile */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center font-bold text-xs text-blue-900">
                          {user.avatar ? (
                            <img src={user.avatar} alt={user.fullName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            user.fullName[0]
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                            <span>{user.fullName}</span>
                            {isCurrent && (
                              <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded font-normal">
                                Вы
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">ID: {user.id}</div>
                        </div>
                      </div>
                    </td>

                    {/* Username & Email */}
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-medium text-slate-900">@{user.username}</div>
                      <div className="text-[11px] text-slate-500">{user.email}</div>
                    </td>

                    {/* Role */}
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getRoleBadge(user.role)}`}>
                        {user.role}
                      </span>
                    </td>

                    {/* Contacts & Office */}
                    <td className="py-3.5 px-4 text-slate-600">
                      {user.phone ? (
                        <div className="font-mono text-[11px]">{user.phone}</div>
                      ) : (
                        <span className="text-slate-400 italic">Телефон не указан</span>
                      )}
                      {user.office && (
                        <div className="text-[11px] text-slate-500 mt-0.5">{user.office}</div>
                      )}
                    </td>

                    {/* Action button */}
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => {
                          setTargetUser(user);
                          setSelectedNewRole(user.role === 'Комендант' ? 'Студент' : 'Комендант');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 text-xs font-semibold transition-colors border border-slate-200"
                      >
                        {user.role === 'Комендант' ? 'Изменить роль' : 'Назначить комендантом'}
                      </button>
                    </td>

                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Change Modal */}
      {targetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <Key className="w-4 h-4 text-blue-600" />
                <span>Назначение прав доступа</span>
              </h3>
              <button onClick={() => setTargetUser(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full overflow-hidden bg-blue-100 font-bold flex items-center justify-center shrink-0">
                  {targetUser.avatar ? (
                    <img src={targetUser.avatar} alt={targetUser.fullName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    targetUser.fullName[0]
                  )}
                </div>
                <div>
                  <div className="font-bold text-xs text-slate-900">{targetUser.fullName}</div>
                  <div className="text-[11px] text-slate-500">Текущая роль: <span className="font-semibold text-slate-800">{targetUser.role}</span></div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Выберите новую роль для пользователя:
                </label>
                <div className="space-y-2">
                  {(['Комендант', 'Администратор', 'Студент'] as UserRole[]).map(r => (
                    <label 
                      key={r}
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                        selectedNewRole === r ? 'bg-blue-50/70 border-blue-400 ring-1 ring-blue-400' : 'hover:bg-slate-50 border-slate-200'
                      }`}
                    >
                      <input 
                        type="radio" 
                        name="roleOption" 
                        value={r}
                        checked={selectedNewRole === r}
                        onChange={() => setSelectedNewRole(r)}
                        className="mt-0.5 text-blue-600 focus:ring-blue-500"
                      />
                      <div>
                        <div className="font-bold text-slate-900">{r}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {r === 'Комендант' && 'Полный доступ к заселению/выселению, 2D-карте комнат, приему оплат и заявкам на ремонт.'}
                          {r === 'Администратор' && 'Глобальный контроль: управление всеми ролями, аудит логов, резервное копирование базы.'}
                          {r === 'Студент' && 'Личный кабинет жильца: пропуск, своя комната, соседи, подача заявок и квитанции.'}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setTargetUser(null)}
                  className="px-4 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={handleApplyRoleChange}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm transition-colors"
                >
                  Применить права
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
