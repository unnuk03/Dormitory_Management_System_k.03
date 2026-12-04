/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Users, 
  Search, 
  Filter, 
  UserPlus, 
  Edit2, 
  Trash2, 
  Bed, 
  Download, 
  X, 
  Check, 
  Phone, 
  Building,
  GraduationCap,
  Calendar,
  AlertTriangle,
  ShieldCheck
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { Student, StudentStatus } from '../types/dormitory';

export const StudentsList: React.FC = () => {
  const { 
    students, 
    rooms, 
    addStudent, 
    updateStudent, 
    deleteStudent, 
    settleStudent, 
    evictStudent,
    activeRole,
    setCurrentTab
  } = useDormitory();

  const [searchQuery, setSearchQuery] = useState('');
  const [facultyFilter, setFacultyFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [settleStudentTarget, setSettleStudentTarget] = useState<Student | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<number | ''>('');

  // Form state for add/edit
  const [formData, setFormData] = useState({
    fullName: '',
    faculty: 'Программная инженерия',
    course: 1,
    passportData: '',
    contacts: '',
    status: 'Ожидает заселения' as StudentStatus,
    gender: 'мужской' as 'мужской' | 'женский',
    roomId: null as number | null,
  });

  const facultiesList = [
    'Программная инженерия',
    'Информационная безопасность',
    'Прикладная информатика',
    'Информационные системы и технологии',
    'Радиоэлектроника',
    'Экономика и менеджмент',
  ];

  // Filtering
  const filteredStudents = students.filter(student => {
    const matchesSearch = 
      student.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.passportData.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.contacts.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (student.roomId && rooms.find(r => r.id === student.roomId)?.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesFaculty = facultyFilter === 'all' || student.faculty === facultyFilter;
    const matchesCourse = courseFilter === 'all' || student.course === Number(courseFilter);
    const matchesStatus = statusFilter === 'all' || student.status === statusFilter;

    return matchesSearch && matchesFaculty && matchesCourse && matchesStatus;
  });

  const handleOpenAdd = () => {
    setFormData({
      fullName: '',
      faculty: 'Программная инженерия',
      course: 1,
      passportData: '',
      contacts: '',
      status: 'Ожидает заселения',
      gender: 'мужской',
      roomId: null,
    });
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (student: Student) => {
    setEditingStudent(student);
    setFormData({
      fullName: student.fullName,
      faculty: student.faculty,
      course: student.course,
      passportData: student.passportData,
      contacts: student.contacts,
      status: student.status,
      gender: student.gender,
      roomId: student.roomId || null,
    });
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName.trim() || !formData.passportData.trim()) {
      alert('Пожалуйста, заполните ФИО и паспортные данные.');
      return;
    }

    if (editingStudent) {
      updateStudent({
        ...editingStudent,
        ...formData,
      });
      setEditingStudent(null);
    } else {
      addStudent({
        ...formData,
        settlementDate: formData.status === 'Проживает' ? new Date().toISOString().split('T')[0] : null,
      });
      setIsAddModalOpen(false);
    }
  };

  const handleConfirmSettle = () => {
    if (!settleStudentTarget || !selectedRoomId) return;
    const ok = settleStudent(settleStudentTarget.id, Number(selectedRoomId));
    if (ok) {
      setSettleStudentTarget(null);
      setSelectedRoomId('');
    } else {
      alert('Не удалось заселить: комната заполнена.');
    }
  };

  const handleExportCSV = () => {
    const headers = ['ID', 'ФИО', 'Факультет', 'Курс', 'Паспорт', 'Контакты', 'Комната', 'Статус', 'Дата заселения'];
    const rows = filteredStudents.map(s => {
      const room = rooms.find(r => r.id === s.roomId);
      return [
        s.id,
        `"${s.fullName}"`,
        `"${s.faculty}"`,
        s.course,
        `"${s.passportData}"`,
        `"${s.contacts}"`,
        `"${room ? `${room.roomNumber} (${room.block})` : '—'}"`,
        `"${s.status}"`,
        `"${s.settlementDate || '—'}"`,
      ];
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `students_dormitory_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const roomsWithFreeSpaces = rooms.filter(r => !r.isServiceRoom && r.freeSpaces > 0);

  return (
    <div className="space-y-6">
      
      {/* Top Header & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Реестр студентов общежития</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Учёт проживающих и кандидатов на заселение (всего в базе: {students.length} чел.)
          </p>
        </div>

        {/* CSV export and Add Student buttons - ONLY FOR STAFF (Requirement #5) */}
        {activeRole !== 'Студент' && (
          <div className="flex items-center gap-2.5">
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              <Download className="w-4 h-4 text-slate-500" />
              <span>Экспорт в CSV</span>
            </button>

            <button
              onClick={handleOpenAdd}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              <span>Добавить студента</span>
            </button>
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          
          {/* Search Input */}
          <div className="md:col-span-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Поиск по ФИО, комнате, факультету..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none"
            />
          </div>

          {/* Faculty filter */}
          <div>
            <select
              value={facultyFilter}
              onChange={(e) => setFacultyFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none text-slate-700 bg-white"
            >
              <option value="all">Все факультеты</option>
              {facultiesList.map(f => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>

          {/* Course filter */}
          <div>
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none text-slate-700 bg-white"
            >
              <option value="all">Все курсы</option>
              <option value="1">1 курс</option>
              <option value="2">2 курс</option>
              <option value="3">3 курс</option>
              <option value="4">4 курс</option>
            </select>
          </div>

          {/* Status filter */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none text-slate-700 bg-white"
            >
              <option value="all">Любой статус</option>
              <option value="Проживает">Проживает</option>
              <option value="Ожидает заселения">Ожидает заселения</option>
              <option value="Выселен">Выселен</option>
            </select>
          </div>

        </div>
      </div>

      {/* Students Data Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4">Студент</th>
                <th className="py-3 px-4">Факультет / Курс</th>
                <th className="py-3 px-4">Комната</th>
                {activeRole !== 'Студент' && <th className="py-3 px-4">Паспортные данные</th>}
                <th className="py-3 px-4">Контакты</th>
                <th className="py-3 px-4">Статус</th>
                {activeRole !== 'Студент' && <th className="py-3 px-4 text-right">Действия</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 font-normal">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Студентов по заданным параметрам поиска не найдено.
                  </td>
                </tr>
              ) : (
                filteredStudents.map(student => {
                  const room = rooms.find(r => r.id === student.roomId);

                  return (
                    <tr key={student.id} className="hover:bg-slate-50/80 transition-colors">
                      
                      {/* Name & Avatar */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center font-bold text-blue-800 text-xs">
                            {student.avatar ? (
                              <img src={student.avatar} alt={student.fullName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              student.fullName[0]
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">{student.fullName}</div>
                            <div className="text-[11px] text-slate-400">{student.gender}</div>
                          </div>
                        </div>
                      </td>

                      {/* Faculty & Course */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">{student.faculty}</div>
                        <div className="text-[11px] text-slate-500">{student.course} курс</div>
                      </td>

                      {/* Room */}
                      <td className="py-3 px-4">
                        {room ? (
                          <div>
                            <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                              № {room.roomNumber}
                            </span>
                            <div className="text-[11px] text-slate-500 mt-1">{room.block}, {room.floor} этаж</div>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Не назначена</span>
                        )}
                      </td>

                      {/* Passport (hidden from students for privacy) */}
                      {activeRole !== 'Студент' && (
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                          {student.passportData}
                        </td>
                      )}

                      {/* Contacts */}
                      <td className="py-3 px-4 text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{student.contacts}</span>
                        </div>
                        {student.settlementDate && (
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Заселен: {student.settlementDate}
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                          student.status === 'Проживает'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : student.status === 'Ожидает заселения'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-slate-100 text-slate-600'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            student.status === 'Проживает' ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}></span>
                          {student.status}
                        </span>
                      </td>

                      {/* Actions (Only staff) */}
                      {activeRole !== 'Студент' && (
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {student.status !== 'Проживает' ? (
                              <button
                                onClick={() => setSettleStudentTarget(student)}
                                className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded font-semibold text-xs transition-colors"
                              >
                                Заселить
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  if (confirm(`Выселить студента ${student.fullName}?`)) {
                                    evictStudent(student.id);
                                  }
                                }}
                                className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 rounded font-medium text-xs transition-colors"
                              >
                                Выселить
                              </button>
                            )}

                            <button
                              onClick={() => handleOpenEdit(student)}
                              title="Редактировать"
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => {
                                if (confirm(`Удалить запись о студенте ${student.fullName}?`)) {
                                deleteStudent(student.id);
                              }
                            }}
                            title="Удалить"
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-slate-100 rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}

                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add or Edit Student */}
      {(isAddModalOpen || editingStudent) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                {editingStudent ? 'Редактирование данных студента' : 'Регистрация студента в общежитии'}
              </h3>
              <button 
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingStudent(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">ФИО студента *</label>
                <input
                  type="text"
                  required
                  placeholder="Фамилия Имя Отчество"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Факультет</label>
                  <select
                    value={formData.faculty}
                    onChange={(e) => setFormData({ ...formData, faculty: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                  >
                    {facultiesList.map(f => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Курс</label>
                  <select
                    value={formData.course}
                    onChange={(e) => setFormData({ ...formData, course: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                  >
                    <option value={1}>1 курс</option>
                    <option value={2}>2 курс</option>
                    <option value={3}>3 курс</option>
                    <option value={4}>4 курс</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Паспортные данные *</label>
                  <input
                    type="text"
                    required
                    placeholder="Серия и номер (4518 123456)"
                    value={formData.passportData}
                    onChange={(e) => setFormData({ ...formData, passportData: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Телефон / Контакт</label>
                  <input
                    type="text"
                    placeholder="+992 (9X) XXX-XX-XX"
                    value={formData.contacts}
                    onChange={(e) => setFormData({ ...formData, contacts: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Пол</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value as any })}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                  >
                    <option value="мужской">Мужской</option>
                    <option value="женский">Женский</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Статус заселения</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                  >
                    <option value="Ожидает заселения">Ожидает заселения</option>
                    <option value="Проживает">Проживает</option>
                    <option value="Выселен">Выселен</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingStudent(null);
                  }}
                  className="px-4 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm transition-colors"
                >
                  Сохранить
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Settle Modal: Quick Settle from Table */}
      {settleStudentTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                Заселение: {settleStudentTarget.fullName}
              </h3>
              <button onClick={() => setSettleStudentTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Выберите свободную комнату:
                </label>
                {roomsWithFreeSpaces.length === 0 ? (
                  <div className="p-3 bg-red-50 text-red-800 rounded-lg border border-red-200">
                    Во всем номерном фонде нет свободных мест.
                  </div>
                ) : (
                  <select
                    value={selectedRoomId}
                    onChange={(e) => setSelectedRoomId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-medium"
                  >
                    <option value="">-- Выберите комнату --</option>
                    {roomsWithFreeSpaces.map(r => (
                      <option key={r.id} value={r.id}>
                        № {r.roomNumber} ({r.block}, {r.floor} этаж) — свободно {r.freeSpaces} из {r.capacity} мест
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="p-3 bg-slate-50 rounded-lg text-slate-600 space-y-1">
                <div>Факультет: <strong>{settleStudentTarget.faculty}</strong></div>
                <div>Курс: <strong>{settleStudentTarget.course} курс</strong></div>
                <div>Дата заселения: <strong>{new Date().toISOString().split('T')[0]}</strong></div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSettleStudentTarget(null)}
                  className="px-4 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSettle}
                  disabled={!selectedRoomId}
                  className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-sm transition-colors disabled:opacity-50"
                >
                  Заселить студента
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
