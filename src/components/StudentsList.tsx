/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  UserPlus, 
  Edit2, 
  Trash2, 
  Download, 
  X, 
  Phone, 
  FileCheck2,
  Printer,
  ArrowUpDown,
  RotateCcw
} from 'lucide-react';
import { useDormitory, isGenderCompatibleWithRoom, getRoomOccupantsCount } from '../context/DormitoryContext';
import { useLanguage } from '../i18n/LanguageContext';
import { Student, StudentStatus } from '../types/dormitory';
import { Pagination } from './Pagination';
import { CertificateModal, StudentsRegistryReportModal } from './PrintableForms';

type SortField = 'fullName' | 'course' | 'room' | 'status';
type SortDir = 'asc' | 'desc';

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
    commandantUser,
    showToast
  } = useDormitory();
  const {
    dict,
    t,
    translateStudentStatus,
    translateGender,
    translateRoomGender,
  } = useLanguage();

  const [searchQuery, setSearchQuery] = useState('');
  const [facultyFilter, setFacultyFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Sorting & Pagination
  const [sortField, setSortField] = useState<SortField>('fullName');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [settleStudentTarget, setSettleStudentTarget] = useState<Student | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<number | ''>('');
  const [certificateStudent, setCertificateStudent] = useState<Student | null>(null);
  const [isRegistryReportOpen, setIsRegistryReportOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ type: 'evict' | 'delete'; student: Student } | null>(null);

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

  // Reset to page 1 on filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, facultyFilter, courseFilter, statusFilter]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  // Filtering & Sorting
  const filteredStudents = useMemo(() => {
    const filtered = students.filter(student => {
      const room = student.roomId ? rooms.find(r => r.id === student.roomId) : null;
      const matchesSearch = 
        student.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.passportData.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.contacts.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.faculty.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (room && room.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesFaculty = facultyFilter === 'all' || student.faculty === facultyFilter;
      const matchesCourse = courseFilter === 'all' || student.course === Number(courseFilter);
      const matchesStatus = statusFilter === 'all' || student.status === statusFilter;

      return matchesSearch && matchesFaculty && matchesCourse && matchesStatus;
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'fullName') {
        cmp = a.fullName.localeCompare(b.fullName, 'ru');
      } else if (sortField === 'course') {
        cmp = a.course - b.course;
      } else if (sortField === 'room') {
        const rA = rooms.find(r => r.id === a.roomId)?.roomNumber || 'яяя';
        const rB = rooms.find(r => r.id === b.roomId)?.roomNumber || 'яяя';
        cmp = rA.localeCompare(rB, 'ru');
      } else if (sortField === 'status') {
        cmp = a.status.localeCompare(b.status, 'ru');
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [students, rooms, searchQuery, facultyFilter, courseFilter, statusFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedStudents = filteredStudents.slice((safePage - 1) * pageSize, safePage * pageSize);

  const hasActiveFilters = searchQuery || facultyFilter !== 'all' || courseFilter !== 'all' || statusFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setFacultyFilter('all');
    setCourseFilter('all');
    setStatusFilter('all');
  };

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
      showToast(dict.students.validationRequired, 'error');
      return;
    }

    const normalizedRoomId = formData.status === 'Проживает' ? formData.roomId : null;
    if (formData.status === 'Проживает' && !normalizedRoomId) {
      showToast(dict.students.validationRoomRequired, 'error');
      return;
    }

    if (editingStudent) {
      const ok = updateStudent({
        ...editingStudent,
        ...formData,
        roomId: normalizedRoomId,
      });
      if (ok) {
        setEditingStudent(null);
      }
    } else {
      const created = addStudent({
        ...formData,
        roomId: normalizedRoomId,
        settlementDate: formData.status === 'Проживает' ? new Date().toISOString().split('T')[0] : null,
      });
      if (created) {
        setIsAddModalOpen(false);
      }
    }
  };

  const handleConfirmSettle = () => {
    if (!settleStudentTarget || !selectedRoomId) return;
    const ok = settleStudent(settleStudentTarget.id, Number(selectedRoomId));
    if (ok) {
      setSettleStudentTarget(null);
      setSelectedRoomId('');
    }
  };

  const handleExportCSV = () => {
    const headers = [...dict.students.csvHeaders];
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
        `"${translateStudentStatus(s.status)}"`,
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

  const roomsForSettle = settleStudentTarget
    ? rooms.filter(r => {
        if (r.isArchived || r.isServiceRoom || r.floor < 2) return false;
        if (!isGenderCompatibleWithRoom(settleStudentTarget.gender, r.genderPreference)) return false;
        return getRoomOccupantsCount(r.id, students, settleStudentTarget.id) < r.capacity;
      })
    : [];

  const eligibleRoomsForForm = rooms.filter(r => {
    if (r.isArchived || r.isServiceRoom || r.floor < 2) return false;
    if (!isGenderCompatibleWithRoom(formData.gender, r.genderPreference)) return false;
    return getRoomOccupantsCount(r.id, students, editingStudent?.id) < r.capacity;
  });

  const filterSummaryText = [
    facultyFilter !== 'all' ? facultyFilter : dict.students.filterAllFaculties,
    courseFilter !== 'all' ? t('common.courseFull', { n: courseFilter }) : dict.students.filterAllCourses,
    statusFilter !== 'all' ? translateStudentStatus(statusFilter as StudentStatus) : dict.students.filterAllStatuses,
  ].join(' · ');

  return (
    <div className="space-y-5">
      
      {/* Top Header & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">{dict.students.title}</h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            {t('students.subtitle', {
              total: students.length,
              living: students.filter(s => s.status === 'Проживает').length,
              pending: students.filter(s => s.status === 'Ожидает заселения').length,
            })}
          </p>
        </div>

        {activeRole !== 'Студент' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsRegistryReportOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4 text-slate-500" />
              <span>{dict.students.printRegistry}</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 text-slate-500" />
              <span>{dict.students.exportCsv}</span>
            </button>

            <button
              onClick={handleOpenAdd}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>{dict.students.addStudent}</span>
            </button>
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          
          <div className="md:col-span-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={dict.students.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none"
            />
          </div>

          <div>
            <select
              value={facultyFilter}
              onChange={(e) => setFacultyFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none text-slate-700 bg-white"
            >
              <option value="all">{dict.students.allFaculties}</option>
              {facultiesList.map(f => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none text-slate-700 bg-white"
            >
              <option value="all">{dict.students.allCourses}</option>
              <option value="1">{t('common.courseFull', { n: 1 })}</option>
              <option value="2">{t('common.courseFull', { n: 2 })}</option>
              <option value="3">{t('common.courseFull', { n: 3 })}</option>
              <option value="4">{t('common.courseFull', { n: 4 })}</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none text-slate-700 bg-white"
            >
              <option value="all">{dict.students.anyStatus}</option>
              <option value="Проживает">{dict.statuses.studentLiving}</option>
              <option value="Ожидает заселения">{dict.statuses.studentPending}</option>
              <option value="Выселен">{dict.statuses.studentEvicted}</option>
            </select>

            {hasActiveFilters && (
              <button
                onClick={resetFilters}
                title={dict.common.resetFilters}
                className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

        </div>
      </div>

      {/* Students Data Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px]">
              <tr>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('fullName')}
                    className="flex items-center gap-1 hover:text-slate-900 uppercase tracking-wider"
                  >
                    <span>{dict.students.colStudent}</span>
                    <ArrowUpDown className={`w-3 h-3 ${sortField === 'fullName' ? 'text-blue-700' : 'text-slate-400'}`} />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('course')}
                    className="flex items-center gap-1 hover:text-slate-900 uppercase tracking-wider"
                  >
                    <span>{dict.students.colFacultyCourse}</span>
                    <ArrowUpDown className={`w-3 h-3 ${sortField === 'course' ? 'text-blue-700' : 'text-slate-400'}`} />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('room')}
                    className="flex items-center gap-1 hover:text-slate-900 uppercase tracking-wider"
                  >
                    <span>{dict.students.colRoom}</span>
                    <ArrowUpDown className={`w-3 h-3 ${sortField === 'room' ? 'text-blue-700' : 'text-slate-400'}`} />
                  </button>
                </th>
                {activeRole !== 'Студент' && <th className="py-3 px-4 uppercase tracking-wider">{dict.students.colPassport}</th>}
                <th className="py-3 px-4 uppercase tracking-wider">{dict.students.colContacts}</th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="flex items-center gap-1 hover:text-slate-900 uppercase tracking-wider"
                  >
                    <span>{dict.students.colStatus}</span>
                    <ArrowUpDown className={`w-3 h-3 ${sortField === 'status' ? 'text-blue-700' : 'text-slate-400'}`} />
                  </button>
                </th>
                {activeRole !== 'Студент' && <th className="py-3 px-4 text-right uppercase tracking-wider">{dict.students.colActions}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {paginatedStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <div>{dict.students.empty}</div>
                    {hasActiveFilters && (
                      <button
                        onClick={resetFilters}
                        className="mt-2 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs"
                      >
                        {dict.common.resetFilters}
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedStudents.map(student => {
                  const room = rooms.find(r => r.id === student.roomId);
                  const initials = student.fullName
                    .split(' ')
                    .slice(0, 2)
                    .map(w => w[0])
                    .join('');

                  return (
                    <tr key={student.id} className="hover:bg-slate-50/80 transition-colors">
                      
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center font-bold text-blue-800 text-[11px] font-mono">
                            {initials}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">{student.fullName}</div>
                            <div className="text-[11px] text-slate-400">ID {student.id} · {translateGender(student.gender)}</div>
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-800">{student.faculty}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">{t('common.courseFull', { n: student.course })}</div>
                      </td>

                      <td className="py-2.5 px-4">
                        {room ? (
                          <div>
                            <span className="font-mono font-bold text-blue-700">
                              {t('common.roomPrefix', { number: room.roomNumber })}
                            </span>
                            <div className="text-[11px] text-slate-500">{room.block} · {t('common.floorShort', { n: room.floor })}</div>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">{dict.common.notAssignedFemale}</span>
                        )}
                      </td>

                      {activeRole !== 'Студент' && (
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                          {student.passportData}
                        </td>
                      )}

                      <td className="py-2.5 px-4 text-slate-600">
                        <div className="flex items-center gap-1.5 font-mono tabular-nums text-[11px]">
                          <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{student.contacts}</span>
                        </div>
                        {student.settlementDate && (
                          <div className="text-[10px] text-slate-400 mt-0.5 font-mono tabular-nums">
                            {t('students.sinceDate', { date: student.settlementDate })}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                          student.status === 'Проживает'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : student.status === 'Ожидает заселения'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}>
                          {translateStudentStatus(student.status)}
                        </span>
                      </td>

                      {activeRole !== 'Студент' && (
                        <td className="py-2.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {student.status === 'Проживает' && (
                              <button
                                onClick={() => setCertificateStudent(student)}
                                title={dict.students.certTitle}
                                className="flex items-center gap-1 px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded font-semibold text-[11px] transition-colors whitespace-nowrap"
                              >
                                <FileCheck2 className="w-3 h-3" />
                                <span>{dict.students.certBtn}</span>
                              </button>
                            )}

                            {student.status !== 'Проживает' ? (
                              <button
                                onClick={() => {
                                  setSelectedRoomId('');
                                  setSettleStudentTarget(student);
                                }}
                                className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded font-semibold text-[11px] transition-colors whitespace-nowrap"
                              >
                                {dict.students.settleBtn}
                              </button>
                            ) : (
                              <button
                                onClick={() => setConfirmAction({ type: 'evict', student })}
                                className="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-700 rounded font-medium text-[11px] transition-colors whitespace-nowrap"
                              >
                                {dict.students.evictBtn}
                              </button>
                            )}

                            <button
                              onClick={() => handleOpenEdit(student)}
                              title={dict.common.edit}
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => setConfirmAction({ type: 'delete', student })}
                              title={dict.common.delete}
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

        {/* Pagination Bar */}
        <Pagination
          totalItems={filteredStudents.length}
          currentPage={safePage}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      {/* Modal: Add or Edit Student */}
      {(isAddModalOpen || editingStudent) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                {editingStudent ? dict.students.modalEditTitle : dict.students.modalAddTitle}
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
                <label className="block font-semibold text-slate-700 mb-1">{dict.students.fieldFullName}</label>
                <input
                  type="text"
                  required
                  placeholder={dict.students.fieldFullNamePlaceholder}
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.students.fieldFaculty}</label>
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
                  <label className="block font-semibold text-slate-700 mb-1">{dict.students.fieldCourse}</label>
                  <select
                    value={formData.course}
                    onChange={(e) => setFormData({ ...formData, course: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                  >
                    <option value={1}>{t('common.courseFull', { n: 1 })}</option>
                    <option value={2}>{t('common.courseFull', { n: 2 })}</option>
                    <option value={3}>{t('common.courseFull', { n: 3 })}</option>
                    <option value={4}>{t('common.courseFull', { n: 4 })}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.students.fieldPassport}</label>
                  <input
                    type="text"
                    required
                    placeholder={dict.students.fieldPassportPlaceholder}
                    value={formData.passportData}
                    onChange={(e) => setFormData({ ...formData, passportData: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.students.fieldContacts}</label>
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
                  <label className="block font-semibold text-slate-700 mb-1">{dict.students.fieldGender}</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => {
                      const nextGender = e.target.value as 'мужской' | 'женский';
                      setFormData(prev => {
                        let nextRoomId = prev.roomId;
                        if (prev.status === 'Проживает' && nextRoomId !== null) {
                          const assignedRoom = rooms.find(r => r.id === nextRoomId);
                          if (!assignedRoom || !isGenderCompatibleWithRoom(nextGender, assignedRoom.genderPreference)) {
                            nextRoomId = null;
                          }
                        }
                        return { ...prev, gender: nextGender, roomId: nextRoomId };
                      });
                    }}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                  >
                    <option value="мужской">{dict.genders.maleCap}</option>
                    <option value="женский">{dict.genders.femaleCap}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.students.fieldStatus}</label>
                  <select
                    value={formData.status}
                    onChange={(e) => {
                      const nextStatus = e.target.value as StudentStatus;
                      setFormData(prev => ({
                        ...prev,
                        status: nextStatus,
                        roomId: nextStatus === 'Проживает' ? prev.roomId : null,
                      }));
                    }}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                  >
                    <option value="Ожидает заселения">{dict.statuses.studentPending}</option>
                    <option value="Проживает">{dict.statuses.studentLiving}</option>
                    <option value="Выселен">{dict.statuses.studentEvicted}</option>
                  </select>
                </div>
              </div>

              {formData.status === 'Проживает' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.students.fieldRoom}</label>
                  {eligibleRoomsForForm.length === 0 ? (
                    <div className="p-2.5 bg-red-50 text-red-800 rounded-lg border border-red-200">
                      {formData.gender === 'мужской' ? dict.students.noEligibleRoomsMale : dict.students.noEligibleRoomsFemale}
                    </div>
                  ) : (
                    <select
                      value={formData.roomId ?? ''}
                      onChange={(e) => setFormData({ ...formData, roomId: e.target.value ? Number(e.target.value) : null })}
                      className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                    >
                      <option value="">{dict.students.selectRoomPlaceholder}</option>
                      {eligibleRoomsForForm.map(r => {
                        const occ = getRoomOccupantsCount(r.id, students, editingStudent?.id);
                        const free = Math.max(0, r.capacity - occ);
                        return (
                          <option key={r.id} value={r.id}>
                            {t('common.roomPrefix', { number: r.roomNumber })} ({r.block}, {t('common.floorShort', { n: r.floor })} · {translateRoomGender(r.genderPreference)}) — {t('students.roomFreeOption', { free, capacity: r.capacity })}
                          </option>
                        );
                      })}
                    </select>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingStudent(null);
                  }}
                  className="px-4 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                >
                  {dict.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-semibold shadow-xs transition-colors"
                >
                  {dict.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Settle Modal: Quick Settle from Table */}
      {settleStudentTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                {t('students.settleModalTitle', { name: settleStudentTarget.fullName })}
              </h3>
              <button onClick={() => setSettleStudentTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {dict.students.settleSelectLabel}
                </label>
                {roomsForSettle.length === 0 ? (
                  <div className="p-3 bg-red-50 text-red-800 rounded-lg border border-red-200">
                    {settleStudentTarget.gender === 'мужской' ? dict.students.noEligibleRoomsMale : dict.students.noEligibleRoomsFemale}
                  </div>
                ) : (
                  <select
                    value={selectedRoomId}
                    onChange={(e) => setSelectedRoomId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-medium"
                  >
                    <option value="">{dict.students.selectRoomPlaceholder}</option>
                    {roomsForSettle.map(r => {
                      const free = Math.max(0, r.capacity - getRoomOccupantsCount(r.id, students, settleStudentTarget.id));
                      return (
                        <option key={r.id} value={r.id}>
                          {t('common.roomPrefix', { number: r.roomNumber })} ({r.block}, {t('common.floorFull', { n: r.floor })} · {translateRoomGender(r.genderPreference)}) — {t('students.roomFreeOption', { free, capacity: r.capacity })}
                        </option>
                      );
                    })}
                  </select>
                )}
              </div>

              <div className="p-3 bg-slate-50 rounded-lg text-slate-600 space-y-1">
                <div>{dict.students.fieldFaculty}: <strong>{settleStudentTarget.faculty}</strong></div>
                <div>{dict.students.fieldCourse}: <strong>{t('common.courseFull', { n: settleStudentTarget.course })}</strong></div>
                <div>{dict.students.settleDateLabel} <strong className="font-mono">{new Date().toISOString().split('T')[0]}</strong></div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSettleStudentTarget(null)}
                  className="px-4 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                >
                  {dict.common.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSettle}
                  disabled={!selectedRoomId}
                  className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs transition-colors disabled:opacity-50"
                >
                  {dict.students.settleSubmit}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Certificate Modal */}
      {certificateStudent && (
        <CertificateModal
          student={certificateStudent}
          room={rooms.find(r => r.id === certificateStudent.roomId)}
          commandantName={commandantUser?.fullName || dict.common.commandantShort}
          onClose={() => setCertificateStudent(null)}
        />
      )}

      {/* Registry Report Modal */}
      {isRegistryReportOpen && (
        <StudentsRegistryReportModal
          students={filteredStudents}
          rooms={rooms}
          filterSummary={filterSummaryText}
          onClose={() => setIsRegistryReportOpen(false)}
        />
      )}

      {/* Evict / Delete Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6">
            <h3 className="font-bold text-sm text-slate-900">
              {confirmAction.type === 'evict' ? dict.students.confirmEvictTitle : dict.students.confirmDeleteTitle}
            </h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              {confirmAction.type === 'evict'
                ? t('students.confirmEvictBody', { name: confirmAction.student.fullName })
                : t('students.confirmDeleteBody', { name: confirmAction.student.fullName })}
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {dict.common.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmAction.type === 'evict') {
                    evictStudent(confirmAction.student.id);
                  } else {
                    deleteStudent(confirmAction.student.id);
                  }
                  setConfirmAction(null);
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white"
              >
                {confirmAction.type === 'evict' ? dict.students.evictBtn : dict.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
