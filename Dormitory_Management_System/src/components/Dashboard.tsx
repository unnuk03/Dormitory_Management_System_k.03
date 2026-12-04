/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Users, 
  BedDouble, 
  Wrench, 
  CreditCard, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  ArrowRight,
  TrendingUp,
  MapPin,
  Sparkles,
  PhoneCall,
  ShieldAlert
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';

export const Dashboard: React.FC = () => {
  const { 
    students, 
    rooms, 
    requests, 
    payments, 
    setCurrentTab,
    activeRole
  } = useDormitory();

  if (activeRole === 'Студент') {
    return (
      <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
        <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">Доступ ограничен</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
          Раздел аналитики и сводки по студгородку предназначен для комендатуры и администрации института. Пожалуйста, перейдите в ваш личный кабинет.
        </p>
        <button
          onClick={() => setCurrentTab('home')}
          className="mt-4 px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 transition-colors"
        >
          Вернуться на главную
        </button>
      </div>
    );
  }

  // Calculate statistics
  const residentialRooms = rooms.filter(r => !r.isServiceRoom);
  const settledStudents = students.filter(s => s.status === 'Проживает');
  const pendingStudents = students.filter(s => s.status === 'Ожидает заселения');
  
  const totalCapacity = residentialRooms.reduce((acc, r) => acc + r.capacity, 0);
  const totalFreeSpaces = residentialRooms.reduce((acc, r) => acc + r.freeSpaces, 0);
  const occupiedSpaces = totalCapacity - totalFreeSpaces;
  const occupancyRate = totalCapacity > 0 ? Math.round((occupiedSpaces / totalCapacity) * 100) : 0;

  const newRequests = requests.filter(r => r.status === 'Новая');
  const inProgressRequests = requests.filter(r => r.status === 'В работе');

  const totalPaidAmount = payments
    .filter(p => p.status === 'Оплачено')
    .reduce((sum, p) => sum + p.amount, 0);

  const totalDebtAmount = payments
    .filter(p => p.status === 'Задолженность')
    .reduce((sum, p) => sum + p.amount, 0);

  // Group students by faculty
  const facultyCounts: Record<string, number> = {};
  students.forEach(s => {
    facultyCounts[s.faculty] = (facultyCounts[s.faculty] || 0) + 1;
  });

  return (
    <div className="space-y-6">
      
      {/* Dashboard Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Аналитическая сводка студгородка (KPI)</span>
            <span className="text-xs font-normal text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
              Комендатура и Администрация
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Оперативные показатели заполняемости номерного фонда, статус дежурств и финансовой дисциплины
          </p>
        </div>

        <button
          onClick={() => setCurrentTab('floormap')}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-sm transition-colors self-start sm:self-auto"
        >
          <span>Открыть интерактивную карту</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Card 1: Students */}
        <div 
          onClick={() => setCurrentTab('students')}
          className="bg-white rounded-xl p-5 border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Студенты</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">{students.length}</span>
            <span className="text-xs text-slate-500">человек</span>
          </div>
          <div className="mt-2 text-xs text-slate-600 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>{settledStudents.length} проживают</span>
            <span className="text-slate-300">·</span>
            <span className="text-amber-600 font-medium">{pendingStudents.length} в очереди</span>
          </div>
        </div>

        {/* Card 2: Rooms */}
        <div 
          onClick={() => setCurrentTab('floormap')}
          className="bg-white rounded-xl p-5 border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Занятость мест</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <BedDouble className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">{occupancyRate}%</span>
            <span className="text-xs text-slate-500">({occupiedSpaces} из {totalCapacity})</span>
          </div>
          <div className="mt-2 text-xs text-slate-600 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span className="text-emerald-700 font-semibold">{totalFreeSpaces} свободных коек</span>
          </div>
        </div>

        {/* Card 3: Requests */}
        <div 
          onClick={() => setCurrentTab('requests')}
          className="bg-white rounded-xl p-5 border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Сервисные заявки</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Wrench className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">{requests.length}</span>
            <span className="text-xs text-slate-500">заявок</span>
          </div>
          <div className="mt-2 text-xs text-slate-600 flex items-center gap-1.5">
            <span className="text-amber-600 font-bold">{newRequests.length} новых</span>
            <span className="text-slate-300">·</span>
            <span className="text-blue-600">{inProgressRequests.length} в работе</span>
          </div>
        </div>

        {/* Card 4: Payments */}
        <div 
          onClick={() => setCurrentTab('billing')}
          className="bg-white rounded-xl p-5 border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Финансы месяца</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {totalPaidAmount.toLocaleString('ru-RU')} сом
            </span>
          </div>
          <div className="mt-2 text-xs flex items-center gap-1.5">
            {totalDebtAmount > 0 ? (
              <span className="text-red-600 font-bold">Долг: {totalDebtAmount.toLocaleString('ru-RU')} сом</span>
            ) : (
              <span className="text-emerald-600">Все счета оплачены</span>
            )}
          </div>
        </div>

      </div>

      {/* Main Grid: Occupancy Bar & Faculty Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Cols: Floor Map Snapshot */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Интерактивный срез Корпуса «А»</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Быстрый статус комнат 2-го этажа с учетом жилых комнат и блоков обслуживания
                </p>
              </div>
              <button 
                onClick={() => setCurrentTab('floormap')}
                className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors"
              >
                <span>Перейти к карте этажей</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Visual preview strip */}
            <div className="mt-5 p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {residentialRooms.slice(0, 8).map(room => {
                  const isFull = room.freeSpaces === 0;
                  const isEmpty = room.freeSpaces === room.capacity;
                  const isPartial = !isFull && !isEmpty;

                  return (
                    <div 
                      key={room.id}
                      onClick={() => setCurrentTab('floormap')}
                      className={`p-3 rounded-xl border text-center cursor-pointer transition-all hover:scale-105 ${
                        isFull 
                          ? 'bg-red-50/80 border-red-200 text-red-900' 
                          : isPartial
                            ? 'bg-amber-50/80 border-amber-200 text-amber-900'
                            : 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                      }`}
                    >
                      <div className="font-bold text-xs">№ {room.roomNumber}</div>
                      <div className="text-[10px] mt-1 opacity-80">
                        {room.capacity - room.freeSpaces} из {room.capacity} коек
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Всего спальных мест по проекту: <strong>{totalCapacity} мест</strong></span>
            <span className="text-blue-700 font-semibold cursor-pointer" onClick={() => setCurrentTab('floormap')}>
              Открыть распределение коек →
            </span>
          </div>
        </div>

        {/* Right Col: Faculties Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 pb-3 border-b border-slate-100">
            Распределение по факультетам
          </h3>
          <div className="mt-4 space-y-3.5">
            {Object.entries(facultyCounts).map(([faculty, count]) => {
              const percentage = Math.round((count / students.length) * 100);
              return (
                <div key={faculty} className="text-xs">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-slate-700 font-medium truncate max-w-[190px]" title={faculty}>
                      {faculty}
                    </span>
                    <span className="font-mono text-slate-600 font-semibold tabular-nums">{count} чел ({percentage}%)</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-blue-600 rounded-full" 
                      style={{ width: `${percentage}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>

    </div>
  );
};
