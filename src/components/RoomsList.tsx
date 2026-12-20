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
  ArrowUpDown,
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { useLanguage } from '../i18n/LanguageContext';
import { Room } from '../types/dormitory';
import { Pagination } from './Pagination';
import { OccupancyReportModal } from './PrintableForms';

type SortField = 'roomNumber' | 'floor' | 'freeSpaces' | 'capacity';
type SortDir = 'asc' | 'desc';

export const RoomsList: React.FC = () => {
  const {
    blocks,
    rooms,
    students,
    addRoom,
    updateRoom,
    deleteRoom,
    isMutatingRooms,
    activeRole,
    showToast,
  } = useDormitory();
  const { dict, t, translateRoomType, translateRoomGender } = useLanguage();

  const activeBlocks = useMemo(() => blocks.filter(b => b.isActive), [blocks]);
  const activeRooms = useMemo(() => rooms.filter(r => !r.isArchived), [rooms]);

  const [searchQuery, setSearchQuery] = useState('');
  const [blockFilter, setBlockFilter] = useState('all');
  const [floorFilter, setFloorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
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
    block: activeBlocks[0]?.name || 'Корпус А',
    floor: 2,
    capacity: 3,
    genderPreference: 'мужской' as 'мужской' | 'женский' | 'любой',
    type: 'Стандарт' as 'Стандарт' | 'Комфорт' | 'Блочный',
    hasBalcony: false,
    notes: '',
    operatingHours: '',
    statusNotes: '',
  });

  const maxFilterFloors = useMemo(() => {
    if (blockFilter !== 'all') {
      const blk = activeBlocks.find(b => b.name === blockFilter);
      if (blk) return blk.floorsCount;
    }
    return Math.max(2, ...activeBlocks.map(b => b.floorsCount));
  }, [activeBlocks, blockFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, blockFilter, floorFilter, statusFilter, roomKindFilter]);

  useEffect(() => {
    if (floorFilter !== 'all' && Number(floorFilter) > maxFilterFloors) {
      setFloorFilter('all');
    }
  }, [floorFilter, maxFilterFloors]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const filteredRooms = useMemo(() => {
    const filtered = activeRooms.filter(room => {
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
        cmp = a.roomNumber.localeCompare(b.roomNumber, 'ru', { numeric: true });
      } else if (sortField === 'floor') {
        cmp = a.floor - b.floor || a.block.localeCompare(b.block, 'ru');
      } else if (sortField === 'freeSpaces') {
        cmp = a.freeSpaces - b.freeSpaces;
      } else if (sortField === 'capacity') {
        cmp = a.capacity - b.capacity;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [activeRooms, searchQuery, blockFilter, floorFilter, statusFilter, roomKindFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredRooms.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRooms = filteredRooms.slice((safePage - 1) * pageSize, safePage * pageSize);

  const residentialRooms = activeRooms.filter(r => !r.isServiceRoom && r.floor >= 2);
  const serviceRooms = activeRooms.filter(r => r.isServiceRoom);
  const totalCapacity = residentialRooms.reduce((s, r) => s + r.capacity, 0);
  const totalFree = residentialRooms.reduce((s, r) => s + r.freeSpaces, 0);

  const selectedFormBlock = activeBlocks.find(b => b.name === formData.block) || activeBlocks[0];
  const livingFloorOptions = useMemo(() => {
    const maxF = Math.max(2, selectedFormBlock?.floorsCount || 2);
    return Array.from({ length: maxF - 1 }, (_, i) => i + 2);
  }, [selectedFormBlock]);

  const handleOpenAdd = () => {
    const defaultBlock = activeBlocks[0]?.name || 'Корпус А';
    setFormData({
      roomNumber: '',
      block: defaultBlock,
      floor: 2,
      capacity: 3,
      genderPreference: 'мужской',
      type: 'Стандарт',
      hasBalcony: false,
      notes: '',
      operatingHours: '',
      statusNotes: '',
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
      genderPreference: room.genderPreference ?? 'любой',
      type: room.type ?? 'Стандарт',
      hasBalcony: room.hasBalcony || false,
      notes: room.notes || '',
      operatingHours: room.operatingHours || '',
      statusNotes: room.statusNotes || '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isMutatingRooms) return;
    if (!formData.roomNumber.trim()) {
      showToast(dict.rooms.errRoomNumber, 'error');
      return;
    }

    if (editingRoom) {
      if (editingRoom.isServiceRoom) {
        const ok = await updateRoom({
          ...editingRoom,
          roomNumber: formData.roomNumber.trim(),
          operatingHours: formData.operatingHours.trim(),
          statusNotes: formData.statusNotes.trim(),
          notes: formData.notes.trim(),
        });
        if (ok) setEditingRoom(null);
      } else {
        const ok = await updateRoom({
          ...editingRoom,
          roomNumber: formData.roomNumber.trim(),
          block: formData.block,
          floor: formData.floor,
          capacity: formData.capacity,
          genderPreference: formData.genderPreference,
          type: formData.type,
          hasBalcony: formData.hasBalcony,
          notes: formData.notes.trim(),
        });
        if (ok) setEditingRoom(null);
      }
    } else {
      const created = await addRoom({
        roomNumber: formData.roomNumber.trim(),
        block: formData.block,
        floor: formData.floor,
        capacity: formData.capacity,
        genderPreference: formData.genderPreference,
        type: formData.type,
        hasBalcony: formData.hasBalcony,
        notes: formData.notes.trim(),
        isServiceRoom: false,
      });
      if (created) setIsAddModalOpen(false);
    }
  };

  const handleDelete = (room: Room) => {
    if (room.serviceType === 'commandant_office') {
      showToast(dict.rooms.errCommandantDelete, 'error');
      return;
    }
    const occupants = students.filter(s => s.roomId === room.id && s.status === 'Проживает');
    if (occupants.length > 0) {
      showToast(t('rooms.errRoomOccupied', { number: room.roomNumber, count: occupants.length }), 'error');
      return;
    }
    setConfirmDeleteRoom(room);
  };

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">{dict.rooms.title}</h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            {t('rooms.subtitle', {
              living: residentialRooms.length,
              capacity: totalCapacity,
              free: totalFree,
              service: serviceRooms.length,
            })}
          </p>
        </div>

        {activeRole !== 'Студент' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsReportOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4 text-slate-500" />
              <span>{dict.rooms.reportBtn}</span>
            </button>

            <button
              onClick={handleOpenAdd}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{dict.rooms.addBtn}</span>
            </button>
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs overflow-x-auto">
            <button
              onClick={() => setRoomKindFilter('residential')}
              className={`px-3 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                roomKindFilter === 'residential'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('rooms.tabResidential', { count: residentialRooms.length })}
            </button>
            <button
              onClick={() => setRoomKindFilter('service')}
              className={`px-3 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                roomKindFilter === 'service'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('rooms.tabService', { count: serviceRooms.length })}
            </button>
            <button
              onClick={() => setRoomKindFilter('all')}
              className={`px-3 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                roomKindFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('rooms.tabAll', { count: activeRooms.length })}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={dict.rooms.searchPlaceholder}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none"
            />
          </div>

          <div>
            <select
              value={blockFilter}
              onChange={e => setBlockFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700"
            >
              <option value="all">{t('rooms.allBlocks', { count: activeBlocks.length })}</option>
              {activeBlocks.map(b => (
                <option key={b.id} value={b.name}>
                  {b.name} ({t('common.floorShort', { n: b.floorsCount })})
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={floorFilter}
              onChange={e => setFloorFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700"
            >
              <option value="all">{t('rooms.allFloors', { max: maxFilterFloors })}</option>
              {Array.from({ length: maxFilterFloors }, (_, idx) => idx + 1).map(f => (
                <option key={f} value={String(f)}>
                  {t('common.floorFull', { n: f })} {f === 1 ? dict.common.floorServiceTag : dict.common.floorLivingTag}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700"
            >
              <option value="all">{dict.rooms.allStatuses}</option>
              <option value="free">{dict.rooms.statusFree}</option>
              <option value="full">{dict.rooms.statusFull}</option>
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
                  <button
                    type="button"
                    onClick={() => toggleSort('roomNumber')}
                    className="flex items-center gap-1 hover:text-slate-900 uppercase tracking-wider"
                  >
                    <span>{dict.rooms.colRoom}</span>
                    <ArrowUpDown
                      className={`w-3 h-3 ${sortField === 'roomNumber' ? 'text-blue-700' : 'text-slate-400'}`}
                    />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('floor')}
                    className="flex items-center gap-1 hover:text-slate-900 uppercase tracking-wider"
                  >
                    <span>{dict.rooms.colBlockFloor}</span>
                    <ArrowUpDown
                      className={`w-3 h-3 ${sortField === 'floor' ? 'text-blue-700' : 'text-slate-400'}`}
                    />
                  </button>
                </th>
                <th className="py-3 px-4 uppercase tracking-wider">{dict.rooms.colTypeMode}</th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('capacity')}
                    className="flex items-center gap-1 hover:text-slate-900 uppercase tracking-wider"
                  >
                    <span>{dict.rooms.colCapacity}</span>
                    <ArrowUpDown
                      className={`w-3 h-3 ${sortField === 'capacity' ? 'text-blue-700' : 'text-slate-400'}`}
                    />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('freeSpaces')}
                    className="flex items-center gap-1 hover:text-slate-900 uppercase tracking-wider"
                  >
                    <span>{dict.rooms.colFree}</span>
                    <ArrowUpDown
                      className={`w-3 h-3 ${sortField === 'freeSpaces' ? 'text-blue-700' : 'text-slate-400'}`}
                    />
                  </button>
                </th>
                <th className="py-3 px-4 uppercase tracking-wider">{dict.rooms.colOccupants}</th>
                <th className="py-3 px-4 text-right uppercase tracking-wider">{dict.rooms.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {paginatedRooms.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    {dict.rooms.empty}
                  </td>
                </tr>
              ) : (
                paginatedRooms.map(room => {
                  const occupants = students.filter(s => s.roomId === room.id && s.status === 'Проживает');
                  const isFull = room.freeSpaces === 0;
                  const isCommandantOffice = room.serviceType === 'commandant_office';

                  return (
                    <tr key={room.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4 font-bold text-slate-900">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`px-2 py-1 rounded-md font-mono font-bold text-xs border ${
                              isCommandantOffice
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : room.isServiceRoom
                                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                  : 'bg-blue-50 text-blue-800 border-blue-200'
                            }`}
                          >
                            {room.roomNumber}
                          </span>
                          {room.hasBalcony && (
                            <span className="text-[10px] text-blue-600 font-medium">{dict.rooms.balcony}</span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-800">{room.block}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {t('common.floorFull', { n: room.floor })} {room.floor === 1 ? dict.common.floorServiceTag : dict.common.floorLivingTag}
                        </div>
                      </td>

                      <td className="py-2.5 px-4">
                        <div className="font-medium">
                          {isCommandantOffice
                            ? dict.rooms.commandantOffice
                            : room.isServiceRoom
                              ? room.serviceTypeName || dict.rooms.serviceZone
                              : translateRoomType(room.type || 'Стандарт')}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {room.isServiceRoom
                            ? room.operatingHours || dict.rooms.serviceSchedule
                            : translateRoomGender(room.genderPreference)}
                        </div>
                      </td>

                      <td className="py-2.5 px-4 font-mono tabular-nums">
                        {room.isServiceRoom ? '—' : `${room.capacity} ${dict.common.places}`}
                      </td>

                      <td className="py-2.5 px-4">
                        {room.isServiceRoom ? (
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
                              isCommandantOffice
                                ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                                : 'text-indigo-700 bg-indigo-50 border-indigo-200'
                            }`}
                          >
                            {isCommandantOffice ? dict.rooms.adminBadge : dict.rooms.serviceBadge}
                          </span>
                        ) : (
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold font-mono tabular-nums ${
                              isFull
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : room.freeSpaces === room.capacity
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {t('rooms.freeOfCap', { free: room.freeSpaces, capacity: room.capacity })}
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-4">
                        {room.isServiceRoom ? (
                          <span className="text-xs text-slate-600">{room.statusNotes || dict.rooms.activeDefault}</span>
                        ) : occupants.length === 0 ? (
                          <span className="text-slate-400 italic">{dict.rooms.emptyRoom}</span>
                        ) : (
                          <div className="flex flex-col gap-0.5 max-w-[230px]">
                            {occupants.map(occ => (
                              <span
                                key={occ.id}
                                className="text-[11px] text-slate-700 font-medium truncate"
                                title={occ.fullName}
                              >
                                {occ.fullName} ({t('common.courseShort', { n: occ.course })})
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {activeRole !== 'Студент' && (
                            <>
                              <button
                                onClick={() => handleOpenEdit(room)}
                                title={dict.rooms.editTitle}
                                className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded transition-colors"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              {!isCommandantOffice && (
                                <button
                                  onClick={() => handleDelete(room)}
                                  title={dict.rooms.deleteTitle}
                                  className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-slate-100 rounded transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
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
                {editingRoom
                  ? editingRoom.isServiceRoom
                    ? t('rooms.modalEditServiceTitle', { number: editingRoom.roomNumber })
                    : t('rooms.modalEditRoomTitle', { number: editingRoom.roomNumber })
                  : dict.rooms.modalAddTitle}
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
                <label className="block font-semibold text-slate-700 mb-1">
                  {editingRoom?.isServiceRoom ? dict.rooms.fieldServiceName : dict.rooms.fieldRoomNumber}
                </label>
                <input
                  type="text"
                  required
                  placeholder={editingRoom?.isServiceRoom ? dict.rooms.fieldServicePlaceholder : dict.rooms.fieldRoomPlaceholder}
                  value={formData.roomNumber}
                  onChange={e => setFormData({ ...formData, roomNumber: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-bold text-slate-800"
                />
              </div>

              {editingRoom?.isServiceRoom ? (
                <>
                  <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900">
                    {editingRoom.block} · <strong>{t('common.floorFull', { n: editingRoom.floor })} {dict.common.floorServiceTag}</strong>
                    {editingRoom.serviceType === 'commandant_office' && dict.rooms.commandantNote}
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">{dict.rooms.fieldHours}</label>
                    <input
                      type="text"
                      placeholder={dict.rooms.fieldHoursPlaceholder}
                      value={formData.operatingHours}
                      onChange={e => setFormData({ ...formData, operatingHours: e.target.value })}
                      className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">{dict.rooms.fieldStatusNotes}</label>
                    <input
                      type="text"
                      placeholder={dict.rooms.fieldStatusPlaceholder}
                      value={formData.statusNotes}
                      onChange={e => setFormData({ ...formData, statusNotes: e.target.value })}
                      className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-900">
                    {dict.rooms.livingFloorRule}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">{dict.rooms.fieldBlock}</label>
                      <select
                        value={formData.block}
                        onChange={e => {
                          const nextBlockName = e.target.value;
                          const blk = activeBlocks.find(b => b.name === nextBlockName);
                          const maxF = blk?.floorsCount || 2;
                          setFormData(prev => ({
                            ...prev,
                            block: nextBlockName,
                            floor: Math.min(Math.max(2, prev.floor), maxF),
                          }));
                        }}
                        className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                      >
                        {activeBlocks.map(b => (
                          <option key={b.id} value={b.name}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">{dict.rooms.fieldLivingFloor}</label>
                      <select
                        value={formData.floor}
                        onChange={e => setFormData({ ...formData, floor: Number(e.target.value) })}
                        className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                      >
                        {livingFloorOptions.map(f => (
                          <option key={f} value={f}>
                            {t('common.floorFull', { n: f })}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">{dict.rooms.fieldCapacity}</label>
                      <select
                        value={formData.capacity}
                        onChange={e => setFormData({ ...formData, capacity: Number(e.target.value) })}
                        className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-mono"
                      >
                        <option value={2}>{t('rooms.capacityOpt', { n: 2 })}</option>
                        <option value={3}>{t('rooms.capacityOpt', { n: 3 })}</option>
                        <option value={4}>{t('rooms.capacityOpt', { n: 4 })}</option>
                        <option value={5}>{t('rooms.capacityOpt5', { n: 5 })}</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">{dict.rooms.fieldType}</label>
                      <select
                        value={formData.type}
                        onChange={e => setFormData({ ...formData, type: e.target.value as any })}
                        className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                      >
                        <option value="Стандарт">{dict.roomTypes.standard}</option>
                        <option value="Комфорт">{dict.roomTypes.comfort}</option>
                        <option value="Блочный">{dict.roomTypes.block}</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">{dict.rooms.fieldGender}</label>
                    <select
                      value={formData.genderPreference}
                      onChange={e =>
                        setFormData({ ...formData, genderPreference: e.target.value as any })
                      }
                      className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                    >
                      <option value="мужской">{dict.genders.roomMaleForm}</option>
                      <option value="женский">{dict.genders.roomFemaleForm}</option>
                      <option value="любой">{dict.genders.roomAnyForm}</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="hasBalcony"
                      checked={formData.hasBalcony}
                      onChange={e => setFormData({ ...formData, hasBalcony: e.target.checked })}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <label htmlFor="hasBalcony" className="text-slate-700 font-medium cursor-pointer">
                      {dict.rooms.fieldBalcony}
                    </label>
                  </div>
                </>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">{dict.rooms.fieldNotes}</label>
                <textarea
                  rows={2}
                  placeholder={dict.rooms.fieldNotesPlaceholder}
                  value={formData.notes}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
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
                  {dict.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isMutatingRooms}
                  className="px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-semibold shadow-xs transition-colors disabled:opacity-60"
                >
                  {isMutatingRooms ? dict.common.saving : dict.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isReportOpen && (
        <OccupancyReportModal
          blocks={activeBlocks}
          rooms={activeRooms}
          students={students}
          onClose={() => setIsReportOpen(false)}
        />
      )}

      {confirmDeleteRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6">
            <h3 className="font-bold text-sm text-slate-900">
              {t('rooms.deleteModalTitle', { number: confirmDeleteRoom.roomNumber })}
            </h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              {t('rooms.deleteModalBody', {
                number: confirmDeleteRoom.roomNumber,
                block: confirmDeleteRoom.block,
              })}
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setConfirmDeleteRoom(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {dict.common.cancel}
              </button>
              <button
                type="button"
                disabled={isMutatingRooms}
                onClick={async () => {
                  if (isMutatingRooms) return;
                  const ok = await deleteRoom(confirmDeleteRoom.id);
                  if (ok) {
                    setConfirmDeleteRoom(null);
                  }
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white disabled:opacity-60"
              >
                {isMutatingRooms ? dict.rooms.archiving : dict.common.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
