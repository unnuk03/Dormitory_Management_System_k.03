/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Wrench, 
  Plus, 
  Search, 
  AlertTriangle, 
  LayoutGrid, 
  List, 
  X
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { ServiceRequest, RequestType, RequestPriority, RequestStatus } from '../types/dormitory';
import { Pagination } from './Pagination';

export const RequestsManager: React.FC = () => {
  const { 
    requests, 
    students, 
    rooms, 
    createRequest, 
    updateRequestStatus, 
    activeRole, 
    currentUser,
    showToast
  } = useDormitory();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, typeFilter, statusFilter]);

  // New Request Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<number | ''>('');
  const [requestType, setRequestType] = useState<RequestType>('Сантехника');
  const [priority, setPriority] = useState<RequestPriority>('Обычный');
  const [description, setDescription] = useState('');
  const [roomNumber, setRoomNumber] = useState('');

  // Manage Request Modal (assign staff / update status)
  const [managingRequest, setManagingRequest] = useState<ServiceRequest | null>(null);
  const [newStatus, setNewStatus] = useState<RequestStatus>('В работе');
  const [assignedUser, setAssignedUser] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');

  const staffList = [
    'Сергеев А.П. (Сантехник)',
    'Иванов И.И. (Электрик)',
    'Кузнецов В.М. (Плотник)',
    'Сидоров Е.К. (Мастер по бытовой технике)',
    'Комендант Соколова А.В.',
  ];

  // If user is a student, preset studentId & room strictly from linked record
  const studentUserObj = activeRole === 'Студент' && currentUser.studentId != null
    ? (students.find(s => s.id === currentUser.studentId) || null)
    : null;

  const handleOpenAdd = () => {
    if (studentUserObj) {
      setSelectedStudentId(studentUserObj.id);
      const studentRoom = rooms.find(r => r.id === studentUserObj.roomId);
      setRoomNumber(studentRoom ? studentRoom.roomNumber : '');
    } else {
      setSelectedStudentId('');
      setRoomNumber('');
    }
    setRequestType('Сантехника');
    setPriority('Обычный');
    setDescription('');
    setIsAddModalOpen(true);
  };

  const handleStudentSelect = (studentIdNum: number) => {
    setSelectedStudentId(studentIdNum);
    const st = students.find(s => s.id === studentIdNum);
    if (st && st.roomId) {
      const r = rooms.find(room => room.id === st.roomId);
      if (r) setRoomNumber(r.roomNumber);
    }
  };

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || !roomNumber.trim()) {
      showToast('Пожалуйста, заполните описание проблемы и номер комнаты', 'error');
      return;
    }

    const st = isStudent
      ? effectiveStudent
      : students.find(s => s.id === Number(selectedStudentId));

    if (!st) {
      showToast('Невозможно создать заявку: профиль студента не выбран или не привязан', 'error');
      return;
    }

    createRequest({
      requestType,
      priority,
      description,
      roomNumber,
      studentId: st.id,
      studentName: st.fullName,
      assignedUser: 'Не назначен',
    });

    setIsAddModalOpen(false);
  };

  const handleSaveManage = () => {
    if (!managingRequest) return;
    updateRequestStatus(managingRequest.id, newStatus, assignedUser, resolutionNote);
    setManagingRequest(null);
  };

  // Filter requests
  const isStudent = activeRole === 'Студент';
  const effectiveStudent = isStudent && currentUser.studentId != null
    ? (students.find(s => s.id === currentUser.studentId) || null)
    : null;

  const sourceRequests = isStudent
    ? (effectiveStudent ? requests.filter(r => r.studentId === effectiveStudent.id) : [])
    : requests;

  const filteredRequests = sourceRequests.filter(req => {
    const matchesSearch = 
      req.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.studentName.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesType = typeFilter === 'all' || req.requestType === typeFilter;
    const matchesStatus = statusFilter === 'all' || req.status === statusFilter;

    return matchesSearch && matchesType && matchesStatus;
  });

  if (isStudent && !effectiveStudent) {
    return (
      <div className="bg-white rounded-2xl border border-amber-200 p-8 text-center max-w-xl mx-auto my-8 shadow-sm">
        <h3 className="text-base font-bold text-slate-900">Профиль студента не привязан</h3>
        <p className="text-xs text-slate-600 mt-2 leading-relaxed">
          К вашей учётной записи (<span className="font-semibold text-slate-800">{currentUser.fullName}</span>) не привязан профиль проживающего в общежитии.
          Просмотр и подача сервисных заявок доступны только при наличии привязанного профиля студента.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            {isStudent ? 'Мои сервисные заявки' : 'Служба сервисных заявок'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isStudent 
              ? 'Подача обращений на ремонт и отслеживание статуса исполнения комендантом и мастерами'
              : 'Приём и диспетчеризация обращений на ремонт сантехники, электрики, мебели и благоустройство'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* View Mode Toggle */}
          <div className="flex items-center bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-md text-xs transition-colors ${
                viewMode === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
              title="Табличный вид"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('kanban')}
              className={`p-1.5 rounded-md text-xs transition-colors ${
                viewMode === 'kanban' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
              title="Канбан-доска"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Подать заявку</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Поиск по описанию, комнате, заявителю..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none"
            />
          </div>

          <div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700"
            >
              <option value="all">Все категории работ</option>
              <option value="Сантехника">Сантехника</option>
              <option value="Электрика">Электрика</option>
              <option value="Мебель">Мебель</option>
              <option value="Бытовые вопросы">Бытовые вопросы</option>
              <option value="Интернет / Сеть">Интернет / Сеть</option>
              <option value="Переселение">Переселение</option>
            </select>
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700"
            >
              <option value="all">Все статусы заявок</option>
              <option value="Новая">Новая</option>
              <option value="В работе">В работе</option>
              <option value="Выполнена">Выполнена</option>
            </select>
          </div>

        </div>
      </div>

      {/* View 1: List View */}
      {viewMode === 'list' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">№ Заявки</th>
                  <th className="py-3 px-4">Тип проблемы</th>
                  <th className="py-3 px-4">Комната</th>
                  <th className="py-3 px-4">Описание неисправности</th>
                  <th className="py-3 px-4">Заявитель / Время</th>
                  <th className="py-3 px-4">Ответственный</th>
                  <th className="py-3 px-4">Статус</th>
                  <th className="py-3 px-4 text-right">Управление</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      Заявок не найдено.
                    </td>
                  </tr>
                ) : (
                  filteredRequests
                    .slice(
                      (Math.min(currentPage, Math.max(1, Math.ceil(filteredRequests.length / pageSize))) - 1) * pageSize,
                      Math.min(currentPage, Math.max(1, Math.ceil(filteredRequests.length / pageSize))) * pageSize
                    )
                    .map(req => {
                    const isUrgent = req.priority === 'Срочный' || req.priority === 'Аварийный';

                    return (
                      <tr key={req.id} className="hover:bg-slate-50/80 transition-colors">
                        
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                          #{req.id}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">{req.requestType}</div>
                          {isUrgent && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-600">
                              <AlertTriangle className="w-3 h-3" />
                              {req.priority}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                            № {req.roomNumber}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 max-w-xs">
                          <div className="line-clamp-2 text-slate-800 font-medium">
                            {req.description}
                          </div>
                          {req.resolutionNote && (
                            <div className="text-[11px] text-emerald-700 mt-1 italic">
                              Отчет: {req.resolutionNote}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-900">{req.studentName}</div>
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">{req.createdAt}</div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-800">
                            {req.assignedUser !== 'Не назначен' ? (
                              req.assignedUser
                            ) : (
                              <span className="text-amber-600 italic">Не назначен</span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            req.status === 'Выполнена'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : req.status === 'В работе'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${
                              req.status === 'Выполнена' ? 'bg-emerald-500' : req.status === 'В работе' ? 'bg-blue-500' : 'bg-amber-500'
                            }`}></span>
                            {req.status}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          {activeRole !== 'Студент' && (
                            <button
                              onClick={() => {
                                setManagingRequest(req);
                                setNewStatus(req.status);
                                setAssignedUser(req.assignedUser);
                                setResolutionNote(req.resolutionNote || '');
                              }}
                              className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors"
                            >
                              Обработать
                            </button>
                          )}
                        </td>

                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            totalItems={filteredRequests.length}
            currentPage={Math.min(currentPage, Math.max(1, Math.ceil(filteredRequests.length / pageSize)))}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      )}

      {/* View 2: Kanban Board View */}
      {viewMode === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(['Новая', 'В работе', 'Выполнена'] as RequestStatus[]).map(colStatus => {
            const colRequests = filteredRequests.filter(r => r.status === colStatus);

            return (
              <div key={colStatus} className="bg-slate-50/80 rounded-xl border border-slate-200 p-4 flex flex-col">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${
                      colStatus === 'Новая' ? 'bg-amber-500' : colStatus === 'В работе' ? 'bg-blue-500' : 'bg-emerald-500'
                    }`}></span>
                    <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800">
                      {colStatus}
                    </h3>
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                    {colRequests.length}
                  </span>
                </div>

                <div className="space-y-3 flex-1 overflow-y-auto max-h-[600px] pr-1">
                  {colRequests.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 text-xs">
                      Нет заявок в этой колонке.
                    </div>
                  ) : (
                    colRequests.map(req => (
                      <div 
                        key={req.id}
                        className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm space-y-2 hover:border-blue-300 transition-colors"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                            № {req.roomNumber}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            #{req.id} · {req.createdAt.split(' ')[0]}
                          </span>
                        </div>

                        <div className="font-semibold text-xs text-slate-900">
                          {req.requestType}
                          {req.priority !== 'Обычный' && (
                            <span className="ml-2 text-[10px] text-red-600 font-bold bg-red-50 px-1.5 py-0.2 rounded border border-red-200">
                              {req.priority}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-600 line-clamp-3">
                          {req.description}
                        </p>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                          <span>{req.studentName.split(' ')[0]}</span>
                          {activeRole !== 'Студент' && (
                            <button
                              onClick={() => {
                                setManagingRequest(req);
                                setNewStatus(req.status);
                                setAssignedUser(req.assignedUser);
                                setResolutionNote(req.resolutionNote || '');
                              }}
                              className="text-blue-600 font-semibold hover:underline"
                            >
                              Изменить статус
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Add Request */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                Подача заявки на обслуживание / ремонт
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitRequest} className="mt-4 space-y-4 text-xs">
              
              {/* Student selection (if not prefilled) */}
              {!studentUserObj && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Студент (заявитель) *</label>
                  <select
                    required
                    value={selectedStudentId}
                    onChange={(e) => handleStudentSelect(Number(e.target.value))}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-medium"
                  >
                    <option value="">-- Выберите студента --</option>
                    {students.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.faculty}, комната {rooms.find(r => r.id === s.roomId)?.roomNumber || 'не назначена'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Номер комнаты *</label>
                  <input
                    type="text"
                    required
                    placeholder="Например: 204Б"
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Срочность</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-semibold"
                  >
                    <option value="Обычный">Обычный</option>
                    <option value="Срочный">Срочный</option>
                    <option value="Аварийный">Аварийный</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Категория проблемы</label>
                <select
                  value={requestType}
                  onChange={(e) => setRequestType(e.target.value as any)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-medium"
                >
                  <option value="Сантехника">Сантехника (кран, смеситель, душ, засор)</option>
                  <option value="Электрика">Электрика (розетка, светильник, выключатель)</option>
                  <option value="Мебель">Мебель (кровать, стул, шкаф, замок двери)</option>
                  <option value="Интернет / Сеть">Интернет / Сеть (кабель, роутер)</option>
                  <option value="Бытовые вопросы">Бытовые вопросы (окна, батареи отопления)</option>
                  <option value="Переселение">Заявление на переселение в другую комнату</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Подробное описание проблемы *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Опишите, что именно произошло, и удобное время для визита мастера..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                ></textarea>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm transition-colors"
                >
                  Отправить заявку
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Process Request (Admin & Commandant) */}
      {managingRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                Обработка заявки #{managingRequest.id}
              </h3>
              <button onClick={() => setManagingRequest(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg text-slate-700 space-y-1">
                <div>Тип: <strong>{managingRequest.requestType}</strong> (комната {managingRequest.roomNumber})</div>
                <div>Заявитель: <strong>{managingRequest.studentName}</strong></div>
                <div className="text-slate-600 italic mt-1">«{managingRequest.description}»</div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Статус заявки</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as any)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-semibold"
                >
                  <option value="Новая">Новая</option>
                  <option value="В работе">В работе</option>
                  <option value="Выполнена">Выполнена</option>
                  <option value="Отклонена">Отклонена</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Назначить мастера / исполнителя</label>
                <select
                  value={assignedUser}
                  onChange={(e) => setAssignedUser(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-medium"
                >
                  <option value="Не назначен">Не назначен</option>
                  {staffList.map(st => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Отчет о выполнении / комментарий</label>
                <textarea
                  rows={2}
                  placeholder="Что было сделано или причина отклонения..."
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                ></textarea>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setManagingRequest(null)}
                  className="px-4 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={handleSaveManage}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm transition-colors"
                >
                  Сохранить изменения
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
