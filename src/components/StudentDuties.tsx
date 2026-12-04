/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Calendar, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Coffee, 
  Sparkles, 
  Check, 
  Users,
  ShieldCheck
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';

export const StudentDuties: React.FC = () => {
  const { dutySchedule, toggleDutyCompleted, currentUser, activeRole, students } = useDormitory();

  const currentStudent = students.find(s => s.id === currentUser.studentId);
  const myRoomNumber = currentStudent?.roomId ? '204Б' : '204Б'; // Demo student room

  const canMarkDuty = activeRole === 'Комендант' || activeRole === 'Администратор';

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Calendar className="w-5 h-5 text-blue-700" />
            <span>График дежурств по кухне и местам общего пользования</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Расписание поддержания чистоты на кухне и в коридоре этажа на текущую неделю
          </p>
        </div>

        <div className="px-3.5 py-1.5 bg-blue-50 border border-blue-200 rounded-lg text-xs font-semibold text-blue-800 self-start sm:self-auto">
          Текущая неделя: 26 октября – 01 ноября 2026 г.
        </div>
      </div>

      {/* Notice Card on Duty Duties */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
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

      {/* Schedule Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <Coffee className="w-4 h-4 text-blue-600" />
            <span>Расписание дежурств (Корпус А и Б, 2 этаж)</span>
          </h3>
          <span className="text-xs text-slate-500">
            Всего смен: {dutySchedule.length}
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
              {dutySchedule.map(duty => {
                const isMyRoomDuty = duty.roomNumber === myRoomNumber;

                return (
                  <tr 
                    key={duty.id} 
                    className={`transition-colors ${
                      isMyRoomDuty ? 'bg-blue-50/50 font-medium' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 flex items-center gap-2">
                        <span>{duty.dayOfWeek}</span>
                        {isMyRoomDuty && (
                          <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.2 rounded font-bold">
                            Ваша комната
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">{duty.date}</div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-bold text-blue-700 bg-white px-2 py-0.5 rounded border border-blue-200">
                        № {duty.roomNumber}
                      </span>
                      <span className="text-[11px] text-slate-400 ml-1.5">({duty.block})</span>
                    </td>

                    <td className="py-3.5 px-4 font-medium">
                      {duty.area}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="text-slate-800">
                        {duty.responsibleStudents.join(', ')}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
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
                      <td className="py-3.5 px-4 text-right">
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
      </div>

    </div>
  );
};
