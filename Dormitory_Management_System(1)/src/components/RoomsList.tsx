/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  X,
  Printer,
  ArrowUpDown
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { Room } from '../types/dormitory';
import { Pagination } from './Pagination';
import { OccupancyReportModal } from './PrintableForms';

type SortField = 'roomNumber' | 'floor' | 'freeSpaces' | 'capacity';
type SortDir = 'asc' | 'desc';

export const RoomsList: React.FC = () => {
  const { 
    rooms, 
    students, 
    addRoom, 
    updateRoom, 
    deleteRoom, 
    activeRole,
    showToast
  } = useDormitory();

  const [searchQuery, setSearchQuery] = useState('');
  const [blockFilter, setBlockFilter] = useState('all');
  const [floorFilter, setFloorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // all, free, full
  const [roomKindFilter, setRoomKindFilter] = useState<'residential' | 'service' | 'all'>('residential');

  // Sorting & Pagination
  const [sortField, setSortField] = useState<SortField>('roomNumber');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [confirmDeleteRoom, setConfirmDeleteRoom] = useState<Room | null>(null);

  const [formData, setFormData] = useState({
    roomNumber: '',
    block: 'Корпус А',
    floor: 2,
    capacity: 3,
    genderPreference: 'мужской' as 'мужской' | 'женский' | 'любой',
    type: 'Стандарт' as 'Стандарт' | 'Комфорт' | 'Блочный',
    hasBalcony: false,
    notes: '',
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, blockFilter, floorFilter, statusFilter, roomKindFilter]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const filteredRooms = useMemo(() => {
    const filtered = rooms.filter(room => {
      if (roomKindFilter === 'residential' && room.isServiceRoom) return false;
      if (roomKindFilter === 'service' && !room.isServiceRoom) return false;

      const matchesSearch = room.roomNumber.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesBlock = blockFilter === 'all' || room.block === blockFilter;
      const matchesFloor = floorFilter === 'all' || room.floor === Number(floorFilter);
      const matchesStatus = 
        statusFilter === 'all' ||
        (statusFilter === 'free' && !room.isServiceRoom && room.freeSpaces > 0) ||
        (statusFilter === 'full' && !room.isServiceRoom && room.freeSpaces === 0);

      return matchesSearch && matchesBlock && matchesFloor && matchesStatus;
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'roomNumber') {
        cmp = a.roomNumber.localeCompare(b.roomNumber, 'ru');
      } else if (sortField === 'floor') {
        cmp = a.floor - b.floor || a.block.localeCompare(b.block, 'ru');
      } else if (sortField === 'freeSpaces') {
        cmp = a.freeSpaces - b.freeSpaces;
      } else if (sortField === 'capacity') {
        cmp = a.capacity - b.capacity;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [rooms, searchQuery, blockFilter, floorFilter, statusFilter, roomKindFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredRooms.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRooms = filteredRooms.slice((safePage - 1) * pageSize, safePage * pageSize);

  const residentialRooms = rooms.filter(r => !r.isServiceRoom);
  const totalCapacity = residentialRooms.reduce((s, r) => s + r.capacity, 0);
  const totalFree = residentialRooms.reduce((s, r) => s + r.freeSpaces, 0);

  const handleOpenAdd = () => {
    setFormData({
      roomNumber: '',
      block: 'Корпус А',
      floor: 2,
      capacity: 3,
      genderPreference: 'мужской',
      type: 'Стандарт',
      hasBalcony: false,
      notes: '',
    });
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (room: Room) => {
    setEditingRoom(room);
    setFormData({
      roomNumber: room.roomNumber,
      block: room.block,
      floor: room.floor,
      capacity: room.capacity,
      genderPreference: room.genderPreference,
      type: room.type,
      hasBalcony: room.hasBalcony || false,
      notes: room.notes || '',
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.roomNumber.trim()) {
      showToast('Введите номер комнаты', 'error');
      return;
    }

    if (editingRoom) {
      const ok = updateRoom({
        ...editingRoom,
        ...formData,
      });
      if (ok) setEditingRoom(null);
    } else {
      addRoom(formData);
      setIsAddModalOpen(false);
    }
  };

  const handleDelete = (room: Room) => {
    const occupants = students.filter(s => s.roomId === room.id && s.status === 'Проживает');
    if (occupants.length > 0) {
      showToast(`В комнате № ${room.roomNumber} проживает ${occupants.length} чел. Сначала выселите жильцов.`, 'error');
      return;
    }
    setConfirmDeleteRoom(room);
  };

  return (
    <div className="space-y-5">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Номерной фонд общежития</h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            Жилых комнат: {residentialRooms.length} ({totalCapacity} мест, свободно {totalFree}) · Служебных зон: {rooms.length - residentialRooms.length}
          </p>
        </div>

        {activeRole !== 'Студент' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsReportOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4 text-slate-500" />
              <span>Отчет по заселенности</span>
            </button>

            <button
              onClick={handleOpenAdd}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Добавить комнату</span>
            </button>
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
            <button
              onClick={() => setRoomKindFilter('residential')}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                roomKindFilter === 'residential' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Жилые комнаты ({residentialRooms.length})
            </button>
            <button
              onClick={() => setRoomKindFilter('service')}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                roomKindFilter === 'service' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Служебные зоны ({rooms.length - residentialRooms.length})
            </button>
            <button
              onClick={() => setRoomKindFilter('all')}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                roomKindFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Все ({rooms.length})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Поиск по номеру комнаты..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none"
            />
          </div>

          <div>
            <select
              value={blockFilter}
              onChange={(e) => setBlockFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700"
            >
              <option value="all">Все корпуса</option>
              <option value="Корпус А">Корпус А</option>
              <option value="Корпус Б">Корпус Б</option>
            </select>
          </div>

          <div>
            <select
              value={floorFilter}
              onChange={(e) => setFloorFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700"
            >
              <option value="all">Все этажи</option>
              <option value="1">1 этаж</option>
              <option value="2">2 этаж</option>
              <option value="3">3 этаж</option>
              <option value="4">4 этаж</option>
            </select>
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700"
            >
              <option value="all">Все статусы</option>
              <option value="free">Со свободными местами</option>
              <option value="full">Полностью заполненные</option>
            </select>
          </div>
        </div>
      </div>

      {/* Rooms Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px]">
              <tr>
                <th className="py-3 px-4">
                  <button type="button" onClick={() => toggleSort('roomNumber')} className="flex items-center gap-1 hover:text-slate-900 uppercase tracking-wider">
                    <span>Комната</span>
                    <ArrowUpDown className={`w-3 h-3 ${sortField === 'roomNumber' ? 'text-blue-700' : 'text-slate-400'}`} />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button type="button" onClick={() => toggleSort('floor')} className="flex items-center gap-1 hover:text-slate-900 uppercase tracking-wider">
                    <span>Корпус и этаж</span>
                    <ArrowUpDown className={`w-3 h-3 ${sortField === 'floor' ? 'text-blue-700' : 'text-slate-400'}`} />
                  </button>
                </th>
                <th className="py-3 px-4 uppercase tracking-wider">Тип / Категория</th>
                <th className="py-3 px-4">
                  <button type="button" onClick={() => toggleSort('capacity')} className="flex items-center gap-1 hover:text-slate-900 uppercase tracking-wider">
                    <span>Вместимость</span>
                    <ArrowUpDown className={`w-3 h-3 ${sortField === 'capacity' ? 'text-blue-700' : 'text-slate-400'}`} />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button type="button" onClick={() => toggleSort('freeSpaces')} className="flex items-center gap-1 hover:text-slate-900 uppercase tracking-wider">
                    <span>Свободно мест</span>
                    <ArrowUpDown className={`w-3 h-3 ${sortField === 'freeSpaces' ? 'text-blue-700' : 'text-slate-400'}`} />
                  </button>
                </th>
                <th className="py-3 px-4 uppercase tracking-wider">Текущие жильцы / Режим</th>
                <th className="py-3 px-4 text-right uppercase tracking-wider">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {paginatedRooms.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Комнаты по заданным фильтрам не найдены.
                  </td>
                </tr>
              ) : (
                paginatedRooms.map(room => {
                  const occupants = students.filter(s => s.roomId === room.id && s.status === 'Проживает');
                  const isFull = room.freeSpaces === 0;

                  return (
                    <tr key={room.id} className="hover:bg-slate-50/80 transition-colors">
                      
                      <td className="py-2.5 px-4 font-bold text-slate-900">
                        <div className="flex items-center gap-2.5">
                          <span className="px-2 py-1 rounded-md bg-blue-50 text-blue-800 font-mono font-bold text-xs border border-blue-200">
                            {room.roomNumber}
                          </span>
                          {room.hasBalcony && <span className="text-[10px] text-blue-600 font-medium">балкон</span>}
                        </div>
                      </td>

                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-800">{room.block}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{room.floor} этаж</div>
                      </td>

                      <td className="py-2.5 px-4">
                        <div className="font-medium">{room.isServiceRoom ? 'Служебная зона' : room.type}</div>
                        <div className="text-[11px] text-slate-500">
                          {room.isServiceRoom
                            ? room.operatingHours
                            : room.genderPreference === 'любой'
                              ? 'Общая'
                              : room.genderPreference === 'мужской'
                                ? 'Мужская'
                                : 'Женская'}
                        </div>
                      </td>

                      <td className="py-2.5 px-4 font-mono tabular-nums">
                        {room.isServiceRoom ? '—' : `${room.capacity} мест`}
                      </td>

                      <td className="py-2.5 px-4">
                        {room.isServiceRoom ? (
                          <span className="text-[11px] font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                            Общественная
                          </span>
                        ) : (
                          <span className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold font-mono tabular-nums ${
                            isFull
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : room.freeSpaces === room.capacity
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {room.freeSpaces} из {room.capacity} своб.
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-4">
                        {room.isServiceRoom ? (
                          <span className="text-xs text-slate-600">{room.statusNotes}</span>
                        ) : occupants.length === 0 ? (
                          <span className="text-slate-400 italic">Свободная комната</span>
                        ) : (
                          <div className="flex flex-col gap-0.5 max-w-[230px]">
                            {occupants.map(occ => (
                              <span key={occ.id} className="text-[11px] text-slate-700 font-medium truncate" title={occ.fullName}>
                                {occ.fullName} ({occ.course} к.)
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {activeRole !== 'Студент' && !room.isServiceRoom && (
                            <>
                              <button
                                onClick={() => handleOpenEdit(room)}
                                title="Редактировать параметры"
                                className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded transition-colors"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => handleDelete(room)}
                                title="Удалить"
                                className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-slate-100 rounded transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>

                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          totalItems={filteredRooms.length}
          currentPage={safePage}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      {/* Add / Edit Room Modal */}
      {(isAddModalOpen || editingRoom) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                {editingRoom ? `Редактирование комнаты № ${editingRoom.roomNumber}` : 'Добавление новой комнаты'}
              </h3>
              <button 
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingRoom(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Номер комнаты *</label>
                <input
                  type="text"
                  required
                  placeholder="Например: 205А"
                  value={formData.roomNumber}
                  onChange={(e) => setFormData({ ...formData, roomNumber: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-bold text-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Корпус</label>
                  <select
                    value={formData.block}
                    onChange={(e) => setFormData({ ...formData, block: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                  >
                    <option value="Корпус А">Корпус А</option>
                    <option value="Корпус Б">Корпус Б</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Этаж</label>
                  <select
                    value={formData.floor}
                    onChange={(e) => setFormData({ ...formData, floor: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                  >
                    <option value={1}>1 этаж</option>
                    <option value={2}>2 этаж</option>
                    <option value={3}>3 этаж</option>
                    <option value={4}>4 этаж</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Вместимость (мест)</label>
                  <select
                    value={formData.capacity}
                    onChange={(e) => setFormData({ ...formData, capacity: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-mono"
                  >
                    <option value={2}>2 места</option>
                    <option value={3}>3 места</option>
                    <option value={4}>4 места</option>
                    <option value={5}>5 мест</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Тип комнаты</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                  >
                    <option value="Стандарт">Стандарт</option>
                    <option value="Комфорт">Комфорт</option>
                    <option value="Блочный">Блочный</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Гендерное распределение</label>
                <select
                  value={formData.genderPreference}
                  onChange={(e) => setFormData({ ...formData, genderPreference: e.target.value as any })}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                >
                  <option value="мужской">Мужская комната</option>
                  <option value="женский">Женская комната</option>
                  <option value="любой">Любая (общий блок)</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="hasBalcony"
                  checked={formData.hasBalcony}
                  onChange={(e) => setFormData({ ...formData, hasBalcony: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="hasBalcony" className="text-slate-700 font-medium cursor-pointer">
                  Есть балкон или лоджия
                </label>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Примечания / Особенности</label>
                <textarea
                  rows={2}
                  placeholder="Особенности инвентаря, ремонта..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                ></textarea>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingRoom(null);
                  }}
                  className="px-4 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-semibold shadow-xs transition-colors"
                >
                  Сохранить комнату
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isReportOpen && (
        <OccupancyReportModal
          rooms={rooms}
          students={students}
          onClose={() => setIsReportOpen(false)}
        />
      )}

      {confirmDeleteRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6">
            <h3 className="font-bold text-sm text-slate-900">
              Удаление комнаты № {confirmDeleteRoom.roomNumber}
            </h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Удалить комнату № {confirmDeleteRoom.roomNumber} ({confirmDeleteRoom.block}) из номерного фонда?
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setConfirmDeleteRoom(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteRoom(confirmDeleteRoom.id);
                  setConfirmDeleteRoom(null);
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white"
              >
                Удалить
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
