/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  BedDouble, 
  Plus, 
  Search, 
  Filter, 
  Edit2, 
  Trash2, 
  Users, 
  CheckCircle2, 
  AlertCircle, 
  X,
  Building,
  Bed
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { Room } from '../types/dormitory';

export const RoomsList: React.FC = () => {
  const { 
    rooms, 
    students, 
    addRoom, 
    updateRoom, 
    deleteRoom, 
    activeRole,
    setCurrentTab
  } = useDormitory();

  const [searchQuery, setSearchQuery] = useState('');
  const [blockFilter, setBlockFilter] = useState('all');
  const [floorFilter, setFloorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // all, free, full

  // Modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);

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

  const filteredRooms = rooms.filter(room => {
    const matchesSearch = room.roomNumber.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesBlock = blockFilter === 'all' || room.block === blockFilter;
    const matchesFloor = floorFilter === 'all' || room.floor === Number(floorFilter);
    const matchesStatus = 
      statusFilter === 'all' ||
      (statusFilter === 'free' && room.freeSpaces > 0) ||
      (statusFilter === 'full' && room.freeSpaces === 0);

    return matchesSearch && matchesBlock && matchesFloor && matchesStatus;
  });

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
      alert('Введите номер комнаты');
      return;
    }

    if (editingRoom) {
      updateRoom({
        ...editingRoom,
        ...formData,
      });
      setEditingRoom(null);
    } else {
      addRoom(formData);
      setIsAddModalOpen(false);
    }
  };

  const handleDelete = (room: Room) => {
    const occupants = students.filter(s => s.roomId === room.id && s.status === 'Проживает');
    if (occupants.length > 0) {
      alert(`Невозможно удалить комнату № ${room.roomNumber}: в ней проживает ${occupants.length} чел. Сначала выселите жильцов.`);
      return;
    }

    if (confirm(`Удалить комнату № ${room.roomNumber} (${room.block}) из номерного фонда?`)) {
      deleteRoom(room.id);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Номерной фонд общежития</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Управление комнатами, вместимостью, распределением мест и типами помещений (всего: {rooms.length} комнат)
          </p>
        </div>

        {activeRole !== 'Студент' && (
          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Добавить комнату</span>
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Поиск по номеру комнаты..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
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
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4">Комната</th>
                <th className="py-3 px-4">Корпус и этаж</th>
                <th className="py-3 px-4">Тип / Категория</th>
                <th className="py-3 px-4">Вместимость</th>
                <th className="py-3 px-4">Свободно мест</th>
                <th className="py-3 px-4">Текущие жильцы</th>
                <th className="py-3 px-4 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredRooms.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Комнаты не найдены.
                  </td>
                </tr>
              ) : (
                filteredRooms.map(room => {
                  const occupants = students.filter(s => s.roomId === room.id && s.status === 'Проживает');
                  const isFull = room.freeSpaces === 0;

                  return (
                    <tr key={room.id} className="hover:bg-slate-50/80 transition-colors">
                      
                      <td className="py-3.5 px-4 font-bold text-slate-900 flex items-center gap-2">
                        <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-800 flex items-center justify-center font-bold text-xs border border-blue-200">
                          {room.roomNumber}
                        </span>
                        <div>
                          <div className="font-bold text-slate-900">{room.roomNumber}</div>
                          {room.hasBalcony && <span className="text-[10px] text-blue-600 font-medium">С балконом</span>}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800">{room.block}</div>
                        <div className="text-[11px] text-slate-500">{room.floor} этаж</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium">{room.type}</div>
                        <div className="text-[11px] text-slate-500">
                          {room.genderPreference === 'любой' ? 'Общая' : room.genderPreference === 'мужской' ? 'Мужская' : 'Женская'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-mono tabular-nums">
                        {room.capacity} мест
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          isFull
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : room.freeSpaces === room.capacity
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            isFull ? 'bg-red-500' : 'bg-emerald-500'
                          }`}></span>
                          {room.freeSpaces} из {room.capacity} свободно
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        {occupants.length === 0 ? (
                          <span className="text-slate-400 italic">Свободная комната</span>
                        ) : (
                          <div className="flex flex-col gap-0.5 max-w-[200px]">
                            {occupants.map(occ => (
                              <span key={occ.id} className="text-xs text-slate-700 font-medium truncate" title={occ.fullName}>
                                • {occ.fullName} ({occ.course} к.)
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {activeRole !== 'Студент' && (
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
      </div>

      {/* Add / Edit Room Modal */}
      {(isAddModalOpen || editingRoom) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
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
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm transition-colors"
                >
                  Сохранить комнату
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
