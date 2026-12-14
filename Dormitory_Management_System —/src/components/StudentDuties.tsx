/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Calendar, 
  CheckCircle2, 
  Clock, 
  Coffee, 
  Sparkles
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { Pagination } from './Pagination';

export const StudentDuties: React.FC = () => {
  const { dutySchedule, toggleDutyCompleted, currentUser, activeRole, students, rooms } = useDormitory();

  const [blockFilter, setBlockFilter] = useState<string>('all');
  const [floorFilter, setFloorFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  useEffect(() => {
    setCurrentPage(1);
  }, [blockFilter, floorFilter]);

  const currentStudent = students.find(s => s.id === currentUser.studentId);
  const studentRoom = currentStudent?.roomId ? rooms.find(r => r.id === currentStudent.roomId) : null;
  const myRoomNumber = studentRoom?.roomNumber || '';

  const canMarkDuty = activeRole === 'Комендант' || activeRole === 'Администратор';

  const filteredDuties = useMemo(() => {
    return dutySchedule.filter(d => {
      const matchesBlock = blockFilter === 'all' || d.block === blockFilter;
      const matchesFloor = floorFilter === 'all' || d.floor === Number(floorFilter);
      return matchesBlock && matchesFloor;
    });
  }, [dutySchedule, blockFilter, floorFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredDuties.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedDuties = filteredDuties.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-5">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Calendar className="w-5 h-5 text-blue-700" />
            <span>График дежурств по кухне и местам общего пользования</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Расписание поддержания чистоты на кухнях, в коридорах и читальных залах (1–4 этажи, Корпус А и Б)
          </p>
        </div>

        <div className="px-3.5 py-1.5 bg-blue-50 border border-blue-200 rounded-lg text-xs font-semibold text-blue-800 self-start sm:self-auto font-mono">
          Неделя: 26.10 – 01.11.2026
        </div>
      </div>

      {/* Notice Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="text-xs text-slate-700 space-y-1">
            <div className="font-bold text-slate-900 text-sm">
              Обязанности дежурных по этажу:
            </div>
            <p className="text-slate-600 leading-relaxed">
              Дежурство осуществляется жильцами назначенной комнаты в течение суток. В обязанности входит: вечерняя протирка рабочих поверхностей и электроплит на кухне (в 22:30), вынос кухонного мусора и контроль порядка. Сдача дежурства производится коменданту или старосте этажа в 08:30 утра.
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <select
            value={blockFilter}
            onChange={(e) => setBlockFilter(e.target.value)}
            className="py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700 font-medium"
          >
            <option value="all">Все корпуса (А и Б)</option>
            <option value="Корпус А">Корпус А</option>
            <option value="Корпус Б">Корпус Б</option>
          </select>

          <select
            value={floorFilter}
            onChange={(e) => setFloorFilter(e.target.value)}
            className="py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700 font-medium"
          >
            <option value="all">Все этажи (1–4)</option>
            <option value="1">1 этаж</option>
            <option value="2">2 этаж</option>
            <option value="3">3 этаж</option>
            <option value="4">4 этаж</option>
          </select>
        </div>

        <div className="text-xs text-slate-500 font-mono tabular-nums">
          Сдано смен: <strong className="text-emerald-700">{filteredDuties.filter(d => d.isCompleted).length}</strong> из {filteredDuties.length}
        </div>
      </div>

      {/* Schedule Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <Coffee className="w-4 h-4 text-blue-600" />
            <span>Расписание дежурств</span>
          </h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Всего смен: {filteredDuties.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4">День недели / Дата</th>
                <th className="py-3 px-4">Дежурная комната</th>
                <th className="py-3 px-4">Зона ответственности</th>
                <th className="py-3 px-4">Ответственные студенты</th>
                <th className="py-3 px-4">Отметка о сдаче</th>
                {canMarkDuty && <th className="py-3 px-4 text-right">Контроль</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {paginatedDuties.map(duty => {
                const isMyRoomDuty = myRoomNumber && duty.roomNumber === myRoomNumber;

                return (
                  <tr 
                    key={duty.id} 
                    className={`transition-colors ${
                      isMyRoomDuty ? 'bg-blue-50/50 font-medium' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 flex items-center gap-2">
                        <span>{duty.dayOfWeek}</span>
                        {isMyRoomDuty && (
                          <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-bold">
                            Ваша комната
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5 tabular-nums">{duty.date}</div>
                    </td>

                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-blue-700 bg-white px-2 py-0.5 rounded border border-blue-200">
                        № {duty.roomNumber}
                      </span>
                      <span className="text-[11px] text-slate-500 ml-2">
                        {duty.block} · {duty.floor} эт.
                      </span>
                    </td>

                    <td className="py-3 px-4 font-medium">
                      {duty.area}
                    </td>

                    <td className="py-3 px-4">
                      <div className="text-slate-800">
                        {duty.responsibleStudents.join(', ')}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      {duty.isCompleted ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Дежурство сдано
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          Ожидает проверки
                        </span>
                      )}
                    </td>

                    {canMarkDuty && (
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => toggleDutyCompleted(duty.id)}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                            duty.isCompleted
                              ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
                          }`}
                        >
                          {duty.isCompleted ? 'Отменить отметку' : 'Принять дежурство'}
                        </button>
                      </td>
                    )}

                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <Pagination
          totalItems={filteredDuties.length}
          currentPage={safePage}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[8, 12, 24]}
        />
      </div>

    </div>
  );
};
