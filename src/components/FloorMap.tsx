/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  Bed,
  DoorClosed,
  UserPlus,
  UserMinus,
  Coffee,
  WashingMachine,
  BookOpen,
  ArrowUpDown,
  X,
  CheckCircle2,
  Wrench,
  ShieldCheck,
  Flame,
  Compass,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Sparkles,
  Phone,
  AlertTriangle,
  MapPin,
  Layers,
  Plus,
  Settings2,
  ArrowUp,
  Droplets,
  Info,
} from 'lucide-react';
import { useDormitory, isGenderCompatibleWithRoom } from '../context/DormitoryContext';
import { Room, Student } from '../types/dormitory';

export const FloorMap: React.FC = () => {
  const {
    blocks,
    addBlock,
    updateBlockStructure,
    isMutatingRooms,
    rooms,
    students,
    settleStudent,
    evictStudent,
    activeRole,
    currentUser,
    setCurrentTab,
    floorMapTarget,
    clearFloorMapTarget,
  } = useDormitory();

  const activeBlocks = useMemo(() => blocks.filter(b => b.isActive), [blocks]);
  const activeRooms = useMemo(() => rooms.filter(r => !r.isArchived), [rooms]);

  const [selectedBlock, setSelectedBlock] = useState<string>(activeBlocks[0]?.name || 'Корпус А');
  const [selectedFloor, setSelectedFloor] = useState<number>(2);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'blueprint' | 'grid' | 'evacuation'>('blueprint');
  const [filterMode, setFilterMode] = useState<'all' | 'free' | 'full' | 'service'>('all');
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [confirmEvictStudentId, setConfirmEvictStudentId] = useState<number | null>(null);

  // Settle modal state
  const [isSettleModalOpen, setIsSettleModalOpen] = useState(false);
  const [selectedStudentIdToSettle, setSelectedStudentIdToSettle] = useState<number | ''>('');

  // Block Management Modals (Staff only)
  const [isAddBlockOpen, setIsAddBlockOpen] = useState(false);
  const [newBlockName, setNewBlockName] = useState('');
  const [newBlockSuffix, setNewBlockSuffix] = useState('');
  const [newBlockFloors, setNewBlockFloors] = useState(5);
  const [newBlockRoomsPerFloor, setNewBlockRoomsPerFloor] = useState(10);
  const [newBlockHasElevator, setNewBlockHasElevator] = useState(true);
  const [newBlockDescription, setNewBlockDescription] = useState('');

  const [isEditBlockOpen, setIsEditBlockOpen] = useState(false);
  const [editBlockFloors, setEditBlockFloors] = useState(5);
  const [editBlockRoomsPerFloor, setEditBlockRoomsPerFloor] = useState(10);
  const [editBlockHasElevator, setEditBlockHasElevator] = useState(true);

  const isStaff = activeRole === 'Администратор' || activeRole === 'Комендант';
  const isStudent = activeRole === 'Студент';

  const currentBlockObj = useMemo(
    () => activeBlocks.find(b => b.name === selectedBlock) || activeBlocks[0] || null,
    [activeBlocks, selectedBlock]
  );

  // Clamp selectedBlock & selectedFloor if blocks change
  useEffect(() => {
    if (!currentBlockObj) return;
    if (selectedBlock !== currentBlockObj.name) {
      setSelectedBlock(currentBlockObj.name);
    }
    if (selectedFloor > currentBlockObj.floorsCount) {
      setSelectedFloor(currentBlockObj.floorsCount);
    } else if (selectedFloor < 1) {
      setSelectedFloor(1);
    }
  }, [currentBlockObj, selectedBlock, selectedFloor]);

  // Sync deep-link target from Dashboard or StudentPortal
  useEffect(() => {
    if (floorMapTarget) {
      setSelectedBlock(floorMapTarget.block);
      setSelectedFloor(floorMapTarget.floor);
      setSelectedRoomId(floorMapTarget.roomId ?? null);
      setFilterMode('all');
      clearFloorMapTarget();
    }
  }, [floorMapTarget, clearFloorMapTarget]);

  const currentStudentObj =
    isStudent && currentUser.studentId != null
      ? students.find(s => s.id === currentUser.studentId) || null
      : null;
  const studentRoomId = currentStudentObj?.roomId;
  const studentRoomObj = studentRoomId ? activeRooms.find(r => r.id === studentRoomId) : null;

  const selectedRoom = selectedRoomId ? activeRooms.find(r => r.id === selectedRoomId) || null : null;
  const setSelectedRoom = (room: Room | null) => {
    setSelectedRoomId(room ? room.id : null);
    setConfirmEvictStudentId(null);
  };

  const blockFloors = useMemo(() => {
    const count = Math.max(2, currentBlockObj?.floorsCount || 2);
    return Array.from({ length: count }, (_, idx) => idx + 1);
  }, [currentBlockObj]);

  // Active rooms on current block & floor
  const floorRooms = useMemo(
    () =>
      activeRooms.filter(r => r.block === (currentBlockObj?.name || selectedBlock) && r.floor === selectedFloor),
    [activeRooms, currentBlockObj, selectedBlock, selectedFloor]
  );

  const isFirstFloorService = selectedFloor === 1;

  // Filtered rooms (when on Floor 1, always keep Floor 1 service rooms visible unless explicitly searching empty/full — still show Floor 1 layout cleanly)
  const visibleRooms = useMemo(() => {
    return floorRooms.filter(r => {
      if (filterMode === 'free') return !r.isServiceRoom && r.freeSpaces > 0;
      if (filterMode === 'full') return !r.isServiceRoom && r.freeSpaces === 0;
      if (filterMode === 'service') return Boolean(r.isServiceRoom);
      return true;
    });
  }, [floorRooms, filterMode]);

  const residentialRooms = useMemo(
    () =>
      visibleRooms
        .filter(r => !r.isServiceRoom && r.floor >= 2)
        .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, 'ru', { numeric: true })),
    [visibleRooms]
  );

  const allFloorServiceRooms = useMemo(
    () => floorRooms.filter(r => r.isServiceRoom),
    [floorRooms]
  );

  const serviceRooms = useMemo(
    () => visibleRooms.filter(r => r.isServiceRoom),
    [visibleRooms]
  );

  // Split residential rooms evenly between North and South corridor sides (e.g. 201–205 vs 206–210)
  const northWing = residentialRooms.slice(0, Math.ceil(residentialRooms.length / 2));
  const southWing = residentialRooms.slice(Math.ceil(residentialRooms.length / 2));

  // Locate structured Floor 1 zones matching architectural scheme
  const firstFloorZones = useMemo(() => {
    const source = filterMode === 'free' || filterMode === 'full' ? [] : allFloorServiceRooms;
    const findByType = (t: Room['serviceType']) => source.find(r => r.serviceType === t) || null;
    const study = findByType('study');
    const laundry = findByType('laundry');
    const kitchen = findByType('kitchen');
    const restroom = findByType('restroom');
    const technical = findByType('technical');
    const commandantOffice = findByType('commandant_office');
    const coreIds = new Set(
      [study, laundry, kitchen, restroom, technical, commandantOffice]
        .filter((x): x is Room => Boolean(x))
        .map(x => x.id)
    );
    const extras = source.filter(r => !coreIds.has(r.id) && r.serviceType !== 'elevator');
    return { study, laundry, kitchen, restroom, technical, commandantOffice, extras };
  }, [allFloorServiceRooms, filterMode]);

  const roomOccupants = selectedRoom
    ? students.filter(s => s.roomId === selectedRoom.id && s.status === 'Проживает')
    : [];

  const unsettledStudents = students.filter(s => s.status !== 'Проживает');
  const pendingStudents = selectedRoom
    ? unsettledStudents.filter(s => isGenderCompatibleWithRoom(s.gender, selectedRoom.genderPreference))
    : unsettledStudents;

  const handleSettle = () => {
    if (!selectedRoom || !selectedStudentIdToSettle) return;
    const success = settleStudent(Number(selectedStudentIdToSettle), selectedRoom.id);
    if (success) {
      setIsSettleModalOpen(false);
      setSelectedStudentIdToSettle('');
    }
  };

  const handleEvict = (student: Student) => {
    evictStudent(student.id);
    setConfirmEvictStudentId(null);
  };

  const handleJumpToMyRoom = () => {
    if (!studentRoomObj) return;
    setSelectedBlock(studentRoomObj.block);
    setSelectedFloor(studentRoomObj.floor);
    setFilterMode('all');
    setSelectedRoomId(studentRoomObj.id);
  };

  const handleOpenAddBlock = () => {
    setNewBlockName('');
    setNewBlockSuffix('');
    setNewBlockFloors(5);
    setNewBlockRoomsPerFloor(10);
    setNewBlockHasElevator(true);
    setNewBlockDescription('');
    setIsAddBlockOpen(true);
  };

  const handleCreateBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isMutatingRooms) return;
    const created = await addBlock({
      name: newBlockName,
      roomSuffix: newBlockSuffix || undefined,
      floorsCount: newBlockFloors,
      livingRoomsPerFloor: newBlockRoomsPerFloor,
      hasElevator: newBlockHasElevator,
      description: newBlockDescription || undefined,
    });
    if (created) {
      setSelectedBlock(created.name);
      setSelectedFloor(1);
      setSelectedRoom(null);
      setIsAddBlockOpen(false);
    }
  };

  const handleOpenEditBlock = () => {
    if (!currentBlockObj) return;
    setEditBlockFloors(currentBlockObj.floorsCount);
    setEditBlockRoomsPerFloor(currentBlockObj.livingRoomsPerFloor);
    setEditBlockHasElevator(currentBlockObj.hasElevator);
    setIsEditBlockOpen(true);
  };

  const handleSaveBlockStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBlockObj || isMutatingRooms) return;
    const ok = await updateBlockStructure(currentBlockObj.id, {
      floorsCount: editBlockFloors,
      livingRoomsPerFloor: editBlockRoomsPerFloor,
      hasElevator: editBlockHasElevator,
    });
    if (ok) {
      if (selectedFloor > editBlockFloors) {
        setSelectedFloor(editBlockFloors);
        setSelectedRoom(null);
      }
      setIsEditBlockOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Controls: Block, Floor, Block Structure & View Modes */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* Dynamic Block switcher */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider px-2">
                Корпус:
              </span>
              {activeBlocks.map(block => (
                <button
                  key={block.id}
                  onClick={() => {
                    setSelectedBlock(block.name);
                    setSelectedFloor(f => Math.min(f, block.floorsCount));
                    setSelectedRoom(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    currentBlockObj?.name === block.name
                      ? 'bg-blue-700 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {block.name}{' '}
                  <span
                    className={`font-mono text-[10px] ${
                      currentBlockObj?.name === block.name ? 'text-blue-200' : 'text-slate-400'
                    }`}
                  >
                    ({block.floorsCount} эт.)
                  </span>
                </button>
              ))}
            </div>

            {/* Dynamic Floor switcher */}
            <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider px-2">
                Этаж:
              </span>
              {blockFloors.map(floor => (
                <button
                  key={floor}
                  onClick={() => {
                    setSelectedFloor(floor);
                    setSelectedRoom(null);
                  }}
                  title={floor === 1 ? '1 этаж — служебный (без жилых комнат)' : `${floor} этаж — жилой`}
                  className={`px-2.5 h-8 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 whitespace-nowrap shrink-0 ${
                    selectedFloor === floor
                      ? floor === 1
                        ? 'bg-indigo-700 text-white shadow-sm ring-2 ring-indigo-700/20'
                        : 'bg-blue-700 text-white shadow-sm ring-2 ring-blue-700/20'
                      : floor === 1
                        ? 'text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  <span className="font-mono">{floor}</span>
                  {floor === 1 && <span className="text-[10px] font-semibold">Служ.</span>}
                </button>
              ))}
            </div>

            {/* Staff block structure actions */}
            {isStaff && currentBlockObj && (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleOpenEditBlock}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Settings2 className="w-3.5 h-3.5 text-slate-600" />
                  <span>Этажность</span>
                </button>
                <button
                  onClick={handleOpenAddBlock}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-blue-700" />
                  <span>Новый корпус</span>
                </button>
              </div>
            )}

            {isStudent && studentRoomObj && (
              <button
                onClick={handleJumpToMyRoom}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <MapPin className="w-3.5 h-3.5 text-amber-600" />
                <span>Найти мою комнату (№ {studentRoomObj.roomNumber})</span>
              </button>
            )}
          </div>

          {/* View Modes Switcher */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl overflow-x-auto self-start xl:self-auto">
            <button
              onClick={() => setViewMode('blueprint')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                viewMode === 'blueprint'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>Архитектурная схема</span>
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                viewMode === 'grid'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Сетка помещений</span>
            </button>
            <button
              onClick={() => setViewMode('evacuation')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                viewMode === 'evacuation'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Flame className="w-4 h-4 text-orange-500" />
              <span>План эвакуации</span>
            </button>
          </div>
        </div>

        {/* Row 2: Status Filters and Blueprint Zoom */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">
              Фильтр:
            </span>
            <button
              onClick={() => setFilterMode('all')}
              className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filterMode === 'all'
                  ? 'bg-slate-900 text-white font-medium'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Все ({floorRooms.length})
            </button>
            {!isFirstFloorService && (
              <>
                <button
                  onClick={() => setFilterMode('free')}
                  className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filterMode === 'free'
                      ? 'bg-emerald-600 text-white font-medium'
                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                  }`}
                >
                  Есть свободные места (
                  {floorRooms.filter(r => !r.isServiceRoom && r.freeSpaces > 0).length})
                </button>
                <button
                  onClick={() => setFilterMode('full')}
                  className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filterMode === 'full'
                      ? 'bg-red-600 text-white font-medium'
                      : 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
                  }`}
                >
                  Занятые комнаты ({floorRooms.filter(r => !r.isServiceRoom && r.freeSpaces === 0).length})
                </button>
              </>
            )}
            {isFirstFloorService && (
              <button
                onClick={() => setFilterMode('service')}
                className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filterMode === 'service'
                    ? 'bg-indigo-600 text-white font-medium'
                    : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
                }`}
              >
                Служебные помещения ({floorRooms.filter(r => r.isServiceRoom).length})
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto text-xs text-slate-500">
            <span>Масштаб:</span>
            <button
              onClick={() => setZoomLevel(prev => Math.max(75, prev - 15))}
              className="p-1 rounded hover:bg-slate-100 text-slate-600"
              title="Уменьшить"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="font-mono font-medium text-slate-700 w-10 text-center tabular-nums">
              {zoomLevel}%
            </span>
            <button
              onClick={() => setZoomLevel(prev => Math.min(130, prev + 15))}
              className="p-1 rounded hover:bg-slate-100 text-slate-600"
              title="Увеличить"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoomLevel(100)}
              className="p-1 rounded hover:bg-slate-100 text-slate-400"
              title="Сброс"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Floor Blueprint / Schematic Container */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm overflow-x-auto">
        {/* Floor Schematic Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-5 border-b border-slate-200 gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-xl text-white flex flex-col items-center justify-center font-bold shadow-sm ${
                isFirstFloorService
                  ? 'bg-gradient-to-br from-indigo-700 to-slate-900'
                  : 'bg-gradient-to-br from-blue-700 to-indigo-900'
              }`}
            >
              <span className="text-sm leading-none font-mono">{selectedFloor}</span>
              <span className="text-[9px] uppercase tracking-wider text-blue-100">этаж</span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {currentBlockObj?.name || selectedBlock} ·{' '}
                  {viewMode === 'evacuation'
                    ? 'План пожарной эвакуации'
                    : isFirstFloorService
                      ? '1 ЭТАЖ — СЛУЖЕБНЫЙ'
                      : `ЭТАЖ ${selectedFloor} — ЖИЛОЙ`}
                </h2>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                    isFirstFloorService
                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}
                >
                  {isFirstFloorService
                    ? 'Жилых комнат нет'
                    : `Жилых комнат: ${floorRooms.filter(r => !r.isServiceRoom).length}`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                <span>
                  {isFirstFloorService
                    ? 'Холл, вестибюль, главный вход, кабинет коменданта и бытовые службы'
                    : `Коридорный тип · этажи 2–${currentBlockObj?.floorsCount || 4} жилые`}
                </span>
              </div>
            </div>
          </div>

          {isStudent && !currentStudentObj ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2 text-xs text-amber-900">
              <div className="font-bold">Профиль студента не привязан</div>
              <div className="text-[11px] text-amber-800">
                К учётной записи не привязана карточка жильца — закреплённая комната не определена.
              </div>
            </div>
          ) : (
            isStudent &&
            currentStudentObj &&
            currentStudentObj.roomId &&
            (() => {
              const myRoom = floorRooms.find(r => r.id === currentStudentObj.roomId);
              if (!myRoom) return null;
              return (
                <div
                  onClick={() => setSelectedRoom(myRoom)}
                  className="cursor-pointer bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-300 rounded-xl px-3.5 py-2 flex items-center gap-2.5 shadow-xs hover:border-amber-400 transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  <div>
                    <div className="text-[10px] uppercase font-bold tracking-wider text-amber-800">
                      Ваша комната на этом этаже:
                    </div>
                    <div className="text-xs font-bold text-slate-900 font-mono">
                      № {myRoom.roomNumber} (клик для открытия)
                    </div>
                  </div>
                </div>
              );
            })()
          )}
        </div>

        {/* ======================================================== */}
        {/* VIEW 1: ARCHITECTURAL 2D BLUEPRINT SCHEMATIC            */}
        {/* ======================================================== */}
        {viewMode === 'blueprint' && (
          <div
            style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center' }}
            className="transition-transform duration-200 min-w-[1040px] select-none"
          >
            {isFirstFloorService ? (
              /* FLOOR 1 — STRICTLY SERVICE BLUEPRINT ALIGNED WITH VERTICAL STAIR & ELEVATOR CORES */
              <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-inner border-4 border-slate-800 relative overflow-hidden">
                <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:24px_24px] opacity-35 pointer-events-none"></div>

                <div className="relative z-10 space-y-4">
                  {/* Top Blueprint Banner */}
                  <div className="flex items-center justify-between border-b border-slate-700/80 pb-3">
                    <div>
                      <div className="text-sm font-bold tracking-wide text-cyan-300 uppercase">
                        1 ЭТАЖ — СЛУЖЕБНЫЙ ({currentBlockObj?.name || selectedBlock})
                      </div>
                      <div className="text-xs text-rose-300 font-semibold mt-0.5">
                        Жилых комнат нет · входная, административная и общественно-бытовая зоны
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400">
                      <span className="bg-slate-800/90 px-3 py-1.5 rounded-lg border border-slate-700">
                        {currentBlockObj?.hasElevator !== false
                          ? 'Лифт в восточном узле (у ЛК-2)'
                          : 'Без лифта'}{' '}
                        · Этажей: {currentBlockObj?.floorsCount || 4}
                      </span>
                      <span className="text-cyan-300 bg-slate-800/80 px-2.5 py-1.5 rounded-lg border border-cyan-500/20 flex items-center gap-1.5">
                        <Compass className="w-3.5 h-3.5 text-cyan-400" />
                        СЕВЕР ↑
                      </span>
                    </div>
                  </div>

                  {/* 3-ZONE ARCHITECTURAL FOOTPRINT: WEST STAIR CORE | CENTER SERVICE WING | EAST LIFT & STAIR CORE */}
                  <div className="grid grid-cols-[148px_minmax(0,1fr)_168px] gap-3 items-stretch">
                    {/* WEST CORE: Staircase LK-1 + Emergency Exit */}
                    <div className="flex flex-col justify-between gap-2.5 bg-slate-800/35 border border-slate-700/80 rounded-xl p-2.5">
                      <ArchitecturalStaircaseBay
                        code="ЛК-1"
                        subtitle="Западный торец"
                        floorsLabel={`1–${currentBlockObj?.floorsCount || 4} эт.`}
                        doorSide="right"
                      />
                      <div className="rounded-lg border border-dashed border-emerald-400/50 bg-emerald-950/30 p-2 text-center">
                        <div className="text-[10px] font-bold text-emerald-300 uppercase">Запасной выход</div>
                        <div className="text-[9px] font-mono text-emerald-200/75 mt-0.5">Из ЛК-1 на улицу</div>
                      </div>
                    </div>

                    {/* CENTER WING: Top Service Rooms | Unobstructed Hall/Vestibule | Tech + Main Entrance + Commandant */}
                    <div className="flex flex-col justify-between gap-3">
                      {/* TOP ROW: 4 Service Rooms */}
                      <div className="grid grid-cols-4 gap-2.5">
                        <Floor1ServiceBlueprintCard
                          title="Читальный зал"
                          room={firstFloorZones.study}
                          tone="indigo"
                          isSelected={Boolean(
                            firstFloorZones.study && selectedRoom?.id === firstFloorZones.study.id
                          )}
                          onSelect={setSelectedRoom}
                        />
                        <Floor1ServiceBlueprintCard
                          title="Прачечная"
                          room={firstFloorZones.laundry}
                          tone="teal"
                          isSelected={Boolean(
                            firstFloorZones.laundry && selectedRoom?.id === firstFloorZones.laundry.id
                          )}
                          onSelect={setSelectedRoom}
                        />
                        <Floor1ServiceBlueprintCard
                          title="Кухня"
                          room={firstFloorZones.kitchen}
                          tone="sky"
                          isSelected={Boolean(
                            firstFloorZones.kitchen && selectedRoom?.id === firstFloorZones.kitchen.id
                          )}
                          onSelect={setSelectedRoom}
                        />
                        <Floor1ServiceBlueprintCard
                          title="Санузлы"
                          room={firstFloorZones.restroom}
                          tone="violet"
                          isSelected={Boolean(
                            firstFloorZones.restroom && selectedRoom?.id === firstFloorZones.restroom.id
                          )}
                          onSelect={setSelectedRoom}
                        />
                      </div>

                      {/* MIDDLE ZONE: Clear Hall & Vestibule connecting West LK-1 and East Lift/LK-2 */}
                      <div className="relative rounded-xl border-2 border-amber-400/50 bg-amber-950/35 py-5 px-5 flex items-center justify-between gap-4 shadow-inner">
                        <div className="text-[10px] font-mono text-amber-200/80 whitespace-nowrap">
                          ← Выход к ЛК-1
                        </div>
                        <div className="text-center">
                          <div className="text-sm font-bold tracking-widest uppercase text-amber-100">
                            ХОЛЛ И ВЕСТИБЮЛЬ
                          </div>
                          <div className="text-[11px] text-amber-300/80 mt-0.5">
                            Свободная коммуникационная зона 1 этажа (без жилых комнат и преград)
                          </div>
                        </div>
                        <div className="text-[10px] font-mono text-amber-200/80 whitespace-nowrap">
                          {currentBlockObj?.hasElevator !== false ? 'К лифту и ЛК-2 →' : 'К ЛК-2 →'}
                        </div>
                      </div>

                      {/* BOTTOM ROW: Tech | Main Entrance Vestibule | Commandant Office */}
                      <div className="grid grid-cols-12 gap-2.5 items-stretch">
                        <div className="col-span-4">
                          <Floor1ServiceBlueprintCard
                            title="Техническое помещение"
                            room={firstFloorZones.technical}
                            tone="slate"
                            isSelected={Boolean(
                              firstFloorZones.technical && selectedRoom?.id === firstFloorZones.technical.id
                            )}
                            onSelect={setSelectedRoom}
                          />
                        </div>

                        <div className="col-span-3 flex flex-col items-center">
                          <div className="w-full flex-1 rounded-xl border-2 border-dashed border-amber-400/60 bg-amber-950/30 p-3 flex flex-col items-center justify-center text-center">
                            <div className="text-xs font-bold text-amber-100">Входная зона / тамбур</div>
                            <div className="text-[10px] text-amber-300/80 mt-1 font-mono">
                              Турникет СКУД · Вахта
                            </div>
                          </div>
                          <div className="mt-1.5 flex flex-col items-center text-cyan-300">
                            <ArrowUp className="w-4 h-4" />
                            <span className="text-[11px] font-bold tracking-wider uppercase">
                              ГЛАВНЫЙ ВХОД
                            </span>
                          </div>
                        </div>

                        <div className="col-span-5">
                          <Floor1ServiceBlueprintCard
                            title="Кабинет коменданта"
                            subtitle="рядом с главным входом"
                            room={firstFloorZones.commandantOffice}
                            tone="emerald"
                            isSelected={Boolean(
                              firstFloorZones.commandantOffice &&
                                selectedRoom?.id === firstFloorZones.commandantOffice.id
                            )}
                            onSelect={setSelectedRoom}
                          />
                        </div>
                      </div>
                    </div>

                    {/* EAST CORE: Elevator Shaft + Staircase LK-2 (Vertically aligned across Floors 1..N) */}
                    <div className="flex flex-col justify-between gap-2.5 bg-slate-800/35 border border-slate-700/80 rounded-xl p-2.5">
                      {currentBlockObj?.hasElevator !== false ? (
                        <ArchitecturalElevatorBay floorsCount={currentBlockObj?.floorsCount || 4} />
                      ) : (
                        <div className="rounded-lg border border-dashed border-slate-600/80 bg-slate-800/40 p-2.5 text-center text-[10px] text-slate-400 font-mono">
                          Лифт не предусмотрен проектом корпуса
                        </div>
                      )}
                      <ArchitecturalStaircaseBay
                        code="ЛК-2"
                        subtitle="Восточный торец"
                        floorsLabel={`1–${currentBlockObj?.floorsCount || 4} эт.`}
                        doorSide="left"
                      />
                    </div>
                  </div>

                  {/* Any additional custom Floor 1 service rooms added by Staff */}
                  {firstFloorZones.extras.length > 0 && (
                    <div className="pt-3 border-t border-slate-700/80">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                        Дополнительные служебные помещения 1 этажа:
                      </div>
                      <div className="grid grid-cols-4 gap-2.5">
                        {firstFloorZones.extras.map(extra => (
                          <BlueprintServiceRoomItem
                            key={extra.id}
                            room={extra}
                            isSelected={selectedRoom?.id === extra.id}
                            onClick={() => setSelectedRoom(extra)}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Footer Note */}
                  <div className="pt-3 border-t border-slate-700/80 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400 font-mono">
                    <span>
                      Холл, вестибюль, входной тамбур, лестницы ЛК-1/ЛК-2 и шахта лифта — элементы плана, не
                      комнаты реестра.
                    </span>
                    <span>Кабинет коменданта исключён из студенческих дежурств</span>
                  </div>
                </div>
              </div>
            ) : (
              /* FLOORS 2..N — RESIDENTIAL BLUEPRINT WITH UNOBSTRUCTED CORRIDOR & ALIGNED END CORES */
              <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-inner border-4 border-slate-800 relative overflow-hidden">
                <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:24px_24px] opacity-35 pointer-events-none"></div>

                <div className="relative z-10 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-700/80 pb-3">
                    <div>
                      <div className="text-sm font-bold tracking-wide text-emerald-300 uppercase">
                        ЭТАЖ {selectedFloor} — ЖИЛОЙ ({currentBlockObj?.name || selectedBlock})
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        Жилые комнаты ({residentialRooms.length} на этаже) · сквозной коридор без преград ·
                        вынесенные торцевые узлы ЛК-1, ЛК-2 и лифт
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-cyan-300 bg-slate-800/80 px-2.5 py-1.5 rounded-lg border border-cyan-500/20">
                      <Compass className="w-3.5 h-3.5 text-cyan-400" />
                      <span>СЕВЕР ↑</span>
                    </div>
                  </div>

                  {/* 3-ZONE ARCHITECTURAL FOOTPRINT: WEST LK-1 | NORTH + CLEAR CORRIDOR + SOUTH | EAST LIFT & LK-2 */}
                  <div className="grid grid-cols-[148px_minmax(0,1fr)_168px] gap-3 items-stretch">
                    {/* WEST CORE: Staircase LK-1 (Vertically aligned with Floor 1) */}
                    <div className="flex flex-col justify-center gap-2.5 bg-slate-800/35 border border-slate-700/80 rounded-xl p-2.5">
                      <ArchitecturalStaircaseBay
                        code="ЛК-1"
                        subtitle="Западный торец"
                        floorsLabel={`1–${currentBlockObj?.floorsCount || 4} эт.`}
                        doorSide="right"
                      />
                      <div className="rounded-lg border border-slate-700/80 bg-slate-900/60 p-2 text-center text-[9px] font-mono text-slate-400">
                        Пожарный щит и выход в торец коридора
                      </div>
                    </div>

                    {/* CENTER RESIDENTIAL WING: North Rooms + Completely Unobstructed Corridor + South Rooms */}
                    <div className="flex flex-col justify-between gap-3">
                      {/* NORTH WING RESIDENTIAL ROOMS */}
                      <div className={`grid ${getWingGridClass(northWing.length)} gap-2.5`}>
                        {northWing.map(room => (
                          <BlueprintRoomItem
                            key={room.id}
                            room={room}
                            isSelected={selectedRoom?.id === room.id}
                            isMyRoom={studentRoomId === room.id}
                            doorPosition="bottom"
                            onClick={() => setSelectedRoom(room)}
                          />
                        ))}
                      </div>

                      {/* UNOBSTRUCTED CENTRAL CORRIDOR */}
                      <div className="relative bg-amber-950/30 border-2 border-amber-400/50 rounded-xl py-4 px-5 flex items-center justify-between gap-4 overflow-hidden">
                        {/* Subtle architectural centerline */}
                        <div className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 border-t border-dashed border-amber-400/25"></div>

                        <div className="relative z-10 flex items-center gap-1.5 text-[10px] font-mono text-amber-200/90 bg-slate-900/75 px-2 py-1 rounded border border-amber-500/30 whitespace-nowrap">
                          <span>←</span>
                          <span>К ЛК-1</span>
                        </div>

                        <div className="relative z-10 bg-slate-900/85 px-4 py-1 rounded-lg border border-amber-400/35 text-center">
                          <div className="text-xs sm:text-sm font-bold tracking-widest uppercase text-amber-100">
                            ЦЕНТРАЛЬНЫЙ КОРИДОР
                          </div>
                          <div className="text-[10px] text-amber-300/80 font-mono">
                            Свободный сквозной проход
                          </div>
                        </div>

                        <div className="relative z-10 flex items-center gap-1.5 text-[10px] font-mono text-cyan-200/90 bg-slate-900/75 px-2 py-1 rounded border border-cyan-500/30 whitespace-nowrap">
                          <span>{currentBlockObj?.hasElevator !== false ? 'К лифту и ЛК-2' : 'К ЛК-2'}</span>
                          <span>→</span>
                        </div>
                      </div>

                      {/* SOUTH WING RESIDENTIAL ROOMS */}
                      <div className={`grid ${getWingGridClass(southWing.length)} gap-2.5`}>
                        {southWing.map(room => (
                          <BlueprintRoomItem
                            key={room.id}
                            room={room}
                            isSelected={selectedRoom?.id === room.id}
                            isMyRoom={studentRoomId === room.id}
                            doorPosition="top"
                            onClick={() => setSelectedRoom(room)}
                          />
                        ))}
                      </div>

                      {residentialRooms.length === 0 && (
                        <div className="p-6 text-center rounded-xl border border-dashed border-slate-700 text-slate-400 text-xs">
                          Нет жилых комнат, соответствующих выбранному фильтру.
                        </div>
                      )}
                    </div>

                    {/* EAST CORE: Elevator Shaft + Staircase LK-2 (Outside corridor, aligned with Floor 1) */}
                    <div className="flex flex-col justify-center gap-2.5 bg-slate-800/35 border border-slate-700/80 rounded-xl p-2.5">
                      {currentBlockObj?.hasElevator !== false ? (
                        <ArchitecturalElevatorBay floorsCount={currentBlockObj?.floorsCount || 4} />
                      ) : (
                        <div className="rounded-lg border border-dashed border-slate-600/80 bg-slate-800/40 p-2.5 text-center text-[10px] text-slate-400 font-mono">
                          Лифт не предусмотрен проектом корпуса
                        </div>
                      )}
                      <ArchitecturalStaircaseBay
                        code="ЛК-2"
                        subtitle="Восточный торец"
                        floorsLabel={`1–${currentBlockObj?.floorsCount || 4} эт.`}
                        doorSide="left"
                      />
                    </div>
                  </div>

                  {/* Footer Legend */}
                  <div className="pt-3 border-t border-slate-700/80 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-slate-300">
                    <div className="flex flex-wrap items-center gap-4">
                      <span className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded bg-emerald-500"></span> Есть свободные места
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded bg-amber-500"></span> 1 место свободно
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded bg-rose-500"></span> Заполнена (100%)
                      </span>
                      {isStudent && (
                        <span className="flex items-center gap-1.5 text-amber-300 font-bold">
                          <span className="w-3 h-3 rounded bg-amber-400"></span> Ваша комната
                        </span>
                      )}
                    </div>
                    <div className="text-slate-400">
                      Коридор свободен; лестницы ЛК-1/ЛК-2 и шахта лифта вынесены в торцевые узлы
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 2: CLASSIC CARDS GRID VIEW                         */}
        {/* ======================================================== */}
        {viewMode === 'grid' && (
          <div className="space-y-6">
            {isFirstFloorService ? (
              <>
                <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 flex items-center gap-2">
                  <Info className="w-4 h-4 text-indigo-700 shrink-0" />
                  <span>
                    <strong>1 этаж — служебный:</strong> здесь отсутствуют жилые комнаты и заселение студентов.
                    Холл, вестибюль, главный вход и лестнично-лифтовой узел отображаются на архитектурной схеме.
                  </span>
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                    Служебные помещения 1 этажа ({serviceRooms.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {serviceRooms.map(sRoom => (
                      <ServiceRoomCard
                        key={sRoom.id}
                        room={sRoom}
                        isSelected={selectedRoom?.id === sRoom.id}
                        onClick={() => setSelectedRoom(sRoom)}
                      />
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                    Северная сторона коридора ({northWing.length} комнат)
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {northWing.map(room => (
                      <RoomPlanCard
                        key={room.id}
                        room={room}
                        isSelected={selectedRoom?.id === room.id}
                        onClick={() => setSelectedRoom(room)}
                      />
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 text-center font-medium">
                  Лестница ЛК-1 (западный узел) · Сквозной центральный коридор ·{' '}
                  {currentBlockObj?.hasElevator !== false
                    ? 'Лифтовой холл и лестница ЛК-2'
                    : 'Лестница ЛК-2'}{' '}
                  (восточный узел)
                </div>

                <div>
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                    Южная сторона коридора ({southWing.length} комнат)
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {southWing.map(room => (
                      <RoomPlanCard
                        key={room.id}
                        room={room}
                        isSelected={selectedRoom?.id === room.id}
                        onClick={() => setSelectedRoom(room)}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 3: EVACUATION & FIRE SAFETY SCHEME                  */}
        {/* ======================================================== */}
        {viewMode === 'evacuation' && (
          <div className="bg-emerald-950 text-white rounded-2xl p-6 border-4 border-emerald-800 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-emerald-800 gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-bold shrink-0">
                  <Flame className="w-6 h-6 text-orange-400" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">
                    План эвакуации при пожаре и ЧС · {currentBlockObj?.name || selectedBlock}, Этаж{' '}
                    {selectedFloor} ({isFirstFloorService ? 'Служебный' : 'Жилой'})
                  </h3>
                  <p className="text-xs text-emerald-200">
                    {isFirstFloorService
                      ? 'Выход из здания осуществляется через холл, входной тамбур и Главный вход или запасные выходы ЛК-1/ЛК-2.'
                      : 'Покидайте этаж по лестницам ЛК-1 и ЛК-2 к главному выходу 1 этажа. Пользоваться лифтом ЗАПРЕЩЕНО.'}
                  </p>
                </div>
              </div>
              <div className="text-left sm:text-right font-mono text-xs text-emerald-300 shrink-0">
                <div>
                  Тел. экстренных служб: <strong>112 / 101</strong>
                </div>
                <div>
                  Вахта 1 этажа: <strong>+992 (92) 800-01-02</strong>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="bg-emerald-900/60 p-4 rounded-xl border border-emerald-700/60">
                <div className="font-bold text-amber-300 flex items-center gap-2 mb-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>1. При обнаружении возгорания</span>
                </div>
                <p className="text-emerald-100">
                  Нажмите кнопку ручного пожарного извещателя у лестницы ЛК-1/ЛК-2 и немедленно
                  уведомите коменданта в кабинете у главного входа или вахту 1 этажа.
                </p>
              </div>

              <div className="bg-emerald-900/60 p-4 rounded-xl border border-emerald-700/60">
                <div className="font-bold text-emerald-300 flex items-center gap-2 mb-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>2. Пути эвакуации</span>
                </div>
                <p className="text-emerald-100">
                  Двигайтесь по центральному коридору к ближайшей лестнице вниз до холла 1 этажа и
                  выходите через главный вход или запасной выход.
                </p>
              </div>

              <div className="bg-emerald-900/60 p-4 rounded-xl border border-emerald-700/60">
                <div className="font-bold text-cyan-300 flex items-center gap-2 mb-2">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400" />
                  <span>3. Место общего сбора</span>
                </div>
                <p className="text-emerald-100">
                  После выхода из корпуса соберитесь на площадке перед главным входом для переклички
                  комендантом и старостами жилых этажей.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Selected Room or Service Room Dossier */}
      {selectedRoom && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-md">
          {selectedRoom.isServiceRoom ? (
            /* Service Room Dossier */
            <div>
              <div className="flex items-start justify-between pb-4 border-b border-slate-100 gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-12 h-12 rounded-xl text-white flex items-center justify-center font-bold text-lg shadow-sm shrink-0 ${
                      selectedRoom.serviceType === 'commandant_office'
                        ? 'bg-emerald-700'
                        : 'bg-indigo-700'
                    }`}
                  >
                    {selectedRoom.serviceType === 'kitchen' && <Coffee className="w-6 h-6" />}
                    {selectedRoom.serviceType === 'laundry' && <WashingMachine className="w-6 h-6" />}
                    {selectedRoom.serviceType === 'study' && <BookOpen className="w-6 h-6" />}
                    {selectedRoom.serviceType === 'restroom' && <Droplets className="w-6 h-6" />}
                    {selectedRoom.serviceType === 'technical' && <Wrench className="w-6 h-6" />}
                    {selectedRoom.serviceType === 'commandant_office' && (
                      <ShieldCheck className="w-6 h-6" />
                    )}
                    {selectedRoom.serviceType === 'elevator' && <ArrowUpDown className="w-6 h-6" />}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 flex flex-wrap items-center gap-2">
                      <span>{selectedRoom.roomNumber}</span>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded border ${
                          selectedRoom.serviceType === 'commandant_office'
                            ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                            : 'text-indigo-700 bg-indigo-50 border-indigo-200'
                        }`}
                      >
                        {selectedRoom.serviceType === 'commandant_office'
                          ? 'Кабинет коменданта (1 этаж)'
                          : 'Служебная зона 1 этажа'}
                      </span>
                    </h3>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {selectedRoom.block}, {selectedRoom.floor} этаж · Статус:{' '}
                      <span className="text-emerald-600 font-semibold">
                        {selectedRoom.statusNotes || 'Открыто'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isStaff && (
                    <button
                      onClick={() => setCurrentTab('rooms')}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      Управлять в реестре
                    </button>
                  )}
                  <button
                    onClick={() => setSelectedRoom(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                <div className="space-y-3">
                  <div className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                    Оснащение и инвентарь помещения:
                  </div>
                  {selectedRoom.equipment && selectedRoom.equipment.length > 0 ? (
                    <ul className="space-y-1.5 text-slate-700">
                      {selectedRoom.equipment.map((eq, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{eq}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="text-slate-500">Стандартная комплектация служебного помещения.</div>
                  )}
                </div>

                <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                    Регламент и назначение:
                  </div>
                  <div className="space-y-2 text-slate-600 leading-relaxed">
                    <div>
                      🕒 <strong>Режим работы:</strong> {selectedRoom.operatingHours || 'По графику общежития'}
                    </div>
                    {selectedRoom.serviceType === 'commandant_office' ? (
                      <>
                        <div>
                          📍 <strong>Расположение:</strong> 1-й служебный этаж, непосредственно рядом с
                          главным входом
                        </div>
                        <div>
                          🛡️ <strong>Дежурства студентов:</strong> не назначаются (служебный кабинет
                          администрации)
                        </div>
                      </>
                    ) : selectedRoom.serviceType === 'technical' ? (
                      <div>
                        🔧 <strong>Доступ:</strong> только для инженерной и эксплуатационной службы
                      </div>
                    ) : (
                      <div>
                        🧹 <strong>Санитарная уборка:</strong> по графику дежурств жильцов с жилых этажей
                        (2–{currentBlockObj?.floorsCount || 4})
                      </div>
                    )}
                    {selectedRoom.notes && (
                      <div>
                        📝 <strong>Примечание:</strong> {selectedRoom.notes}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Residential Room Dossier */
            <div>
              <div className="flex items-start justify-between pb-4 border-b border-slate-100 gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-blue-700 text-white flex items-center justify-center font-bold text-lg shadow-sm shrink-0">
                    <DoorClosed className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 flex flex-wrap items-center gap-2">
                      <span>Комната № {selectedRoom.roomNumber}</span>
                      <span className="text-xs font-normal text-slate-500">
                        ({selectedRoom.block}, {selectedRoom.floor} жилой этаж)
                      </span>
                      {isStudent && studentRoomId === selectedRoom.id && (
                        <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          Ваша комната
                        </span>
                      )}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span>Категория: {selectedRoom.type || 'Стандарт'}</span>
                      <span>·</span>
                      <span>
                        {selectedRoom.genderPreference === 'мужской'
                          ? 'Мужская'
                          : selectedRoom.genderPreference === 'женский'
                            ? 'Женская'
                            : 'Общая'}
                      </span>
                      <span>·</span>
                      <span
                        className={`font-semibold ${
                          selectedRoom.freeSpaces > 0 ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        {selectedRoom.freeSpaces > 0
                          ? `Свободно мест: ${selectedRoom.freeSpaces}`
                          : 'Комната полностью занята'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isStudent && studentRoomId === selectedRoom.id && (
                    <button
                      onClick={() => setCurrentTab('requests')}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-sm whitespace-nowrap"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      <span>Подать заявку на ремонт</span>
                    </button>
                  )}

                  {isStaff &&
                    !selectedRoom.isServiceRoom &&
                    selectedRoom.floor >= 2 &&
                    roomOccupants.length < selectedRoom.capacity && (
                      <button
                        onClick={() => {
                          setSelectedStudentIdToSettle('');
                          setIsSettleModalOpen(true);
                        }}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-sm whitespace-nowrap"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>Заселить студента</span>
                      </button>
                    )}

                  <button
                    onClick={() => setSelectedRoom(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="mt-5">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                  Проживающие студенты ({roomOccupants.length} из {selectedRoom.capacity} мест)
                </h4>

                {roomOccupants.length === 0 ? (
                  <div className="p-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center text-slate-500 text-xs">
                    В комнате нет заселенных студентов. Комната полностью свободна.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {roomOccupants.map(student => (
                      <div
                        key={student.id}
                        className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full overflow-hidden bg-blue-100 text-blue-800 font-bold flex items-center justify-center shrink-0">
                            {student.avatar ? (
                              <img
                                src={student.avatar}
                                alt={student.fullName}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              student.fullName[0]
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">{student.fullName}</div>
                            <div className="text-[11px] text-slate-500">
                              {student.faculty} · {student.course} курс
                            </div>
                            <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{student.contacts}</span>
                            </div>
                          </div>
                        </div>

                        {isStaff &&
                          (confirmEvictStudentId === student.id ? (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => handleEvict(student)}
                                className="px-2 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-[10px] font-semibold"
                              >
                                Выселить
                              </button>
                              <button
                                onClick={() => setConfirmEvictStudentId(null)}
                                className="px-2 py-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px]"
                              >
                                Нет
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setConfirmEvictStudentId(student.id)}
                              title="Выселить из комнаты"
                              className="text-red-500 hover:text-red-700 p-1.5 rounded-md hover:bg-red-50 transition-colors shrink-0"
                            >
                              <UserMinus className="w-4 h-4" />
                            </button>
                          ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Settle Modal Dialog */}
      {isSettleModalOpen && selectedRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">
                Заселение в комнату № {selectedRoom.roomNumber} ({selectedRoom.block}, {selectedRoom.floor} эт.)
              </h3>
              <button onClick={() => setIsSettleModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Выберите студента из очереди на заселение:
                </label>
                {pendingStudents.length === 0 ? (
                  <div className="p-3 bg-amber-50 text-amber-800 text-xs rounded-lg border border-amber-200">
                    {unsettledStudents.length === 0
                      ? 'В очереди нет студентов для заселения.'
                      : `В очереди нет подходящих по полу студентов для выбранной комнаты (${
                          selectedRoom.genderPreference === 'мужской'
                            ? 'мужской'
                            : selectedRoom.genderPreference === 'женский'
                              ? 'женской'
                              : 'общей'
                        }).`}
                  </div>
                ) : (
                  <select
                    value={selectedStudentIdToSettle}
                    onChange={e =>
                      setSelectedStudentIdToSettle(e.target.value ? Number(e.target.value) : '')
                    }
                    className="w-full text-xs rounded-lg border-slate-300 shadow-sm focus:border-blue-500 outline-none p-2.5 border bg-white font-medium"
                  >
                    <option value="">-- Выберите студента --</option>
                    {pendingStudents.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.faculty}, {s.course} курс)
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded-lg space-y-1">
                <div>
                  Вместимость: <strong>{selectedRoom.capacity} спальных мест</strong>
                </div>
                <div>
                  Свободно до заселения: <strong>{selectedRoom.freeSpaces} мест</strong>
                </div>
                <div>
                  Дата заселения: <strong>{new Date().toISOString().split('T')[0]}</strong>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsSettleModalOpen(false)}
                  className="px-4 py-2 text-slate-700 hover:bg-slate-100 rounded-lg transition-colors font-medium"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={handleSettle}
                  disabled={!selectedStudentIdToSettle}
                  className="px-4 py-2 font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50"
                >
                  Подтвердить заселение
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add New Dormitory Block */}
      {isAddBlockOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-700" />
                <h3 className="font-bold text-sm text-slate-900">Добавление нового корпуса</h3>
              </div>
              <button onClick={() => setIsAddBlockOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateBlock} className="mt-4 space-y-4 text-xs">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-900">
                Для нового корпуса автоматически создаётся <strong>служебный 1-й этаж</strong> (без жилых
                комнат, включая кабинет коменданта у входа) и жилые этажи с 2-го по N-й.
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Название корпуса *</label>
                  <input
                    type="text"
                    required
                    placeholder="Например: Корпус В"
                    value={newBlockName}
                    onChange={e => setNewBlockName(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Суффикс</label>
                  <input
                    type="text"
                    maxLength={4}
                    placeholder="В"
                    value={newBlockSuffix}
                    onChange={e => setNewBlockSuffix(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-mono uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Всего этажей (≥ 2)</label>
                  <input
                    type="number"
                    min={2}
                    max={25}
                    value={newBlockFloors}
                    onChange={e => setNewBlockFloors(Math.max(2, Number(e.target.value) || 2))}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Жилых комнат на этаже</label>
                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={newBlockRoomsPerFloor}
                    onChange={e => setNewBlockRoomsPerFloor(Math.max(2, Number(e.target.value) || 10))}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                <input
                  type="checkbox"
                  checked={newBlockHasElevator}
                  onChange={e => setNewBlockHasElevator(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>В корпусе предусмотрен лифт (элемент схемы)</span>
              </label>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Описание</label>
                <input
                  type="text"
                  placeholder="Необязательно"
                  value={newBlockDescription}
                  onChange={e => setNewBlockDescription(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddBlockOpen(false)}
                  className="px-4 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isMutatingRooms}
                  className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-semibold disabled:opacity-60"
                >
                  {isMutatingRooms ? 'Создание...' : 'Создать корпус'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Current Block Floor Count & Structure */}
      {isEditBlockOpen && currentBlockObj && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-blue-700" />
                <h3 className="font-bold text-sm text-slate-900">
                  Настройка этажности · {currentBlockObj.name}
                </h3>
              </div>
              <button onClick={() => setIsEditBlockOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBlockStructure} className="mt-4 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 space-y-1">
                <div>
                  1-й этаж всегда остаётся <strong>служебным</strong> (без жилых комнат).
                </div>
                <div>
                  Жилые этажи: <strong>2–{editBlockFloors}</strong>. При сокращении этажности система
                  заблокирует изменение, если на верхних этажах проживают студенты.
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Этажей в корпусе (≥ 2)</label>
                  <input
                    type="number"
                    min={2}
                    max={25}
                    value={editBlockFloors}
                    onChange={e => setEditBlockFloors(Math.max(2, Number(e.target.value) || 2))}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Жилых комнат (новые этажи)
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={editBlockRoomsPerFloor}
                    onChange={e => setEditBlockRoomsPerFloor(Math.max(2, Number(e.target.value) || 10))}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                <input
                  type="checkbox"
                  checked={editBlockHasElevator}
                  onChange={e => setEditBlockHasElevator(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>Показывать лифт на поэтажных схемах корпуса</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditBlockOpen(false)}
                  className="px-4 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isMutatingRooms}
                  className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-semibold disabled:opacity-60"
                >
                  {isMutatingRooms ? 'Сохранение...' : 'Применить структуру'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// Floor 1 Structured Service Zone Card inside Architectural Blueprint
const Floor1ServiceBlueprintCard: React.FC<{
  title: string;
  subtitle?: string;
  room: Room | null;
  tone: 'indigo' | 'teal' | 'sky' | 'violet' | 'slate' | 'emerald';
  isSelected: boolean;
  onSelect: (room: Room | null) => void;
}> = ({ title, subtitle, room, tone, isSelected, onSelect }) => {
  const toneStyles: Record<string, string> = {
    indigo: 'border-indigo-400/50 bg-indigo-950/55 hover:border-indigo-300',
    teal: 'border-teal-400/50 bg-teal-950/55 hover:border-teal-300',
    sky: 'border-sky-400/50 bg-sky-950/55 hover:border-sky-300',
    violet: 'border-violet-400/50 bg-violet-950/55 hover:border-violet-300',
    slate: 'border-slate-500/70 bg-slate-800/85 hover:border-slate-300',
    emerald: 'border-emerald-400/60 bg-emerald-950/55 hover:border-emerald-300',
  };

  const renderIcon = () => {
    switch (room?.serviceType) {
      case 'study':
        return <BookOpen className="w-4 h-4 text-indigo-300 shrink-0" />;
      case 'laundry':
        return <WashingMachine className="w-4 h-4 text-teal-300 shrink-0" />;
      case 'kitchen':
        return <Coffee className="w-4 h-4 text-sky-300 shrink-0" />;
      case 'restroom':
        return <Droplets className="w-4 h-4 text-violet-300 shrink-0" />;
      case 'technical':
        return <Wrench className="w-4 h-4 text-slate-300 shrink-0" />;
      case 'commandant_office':
        return <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />;
      default:
        return <DoorClosed className="w-4 h-4 text-slate-400 shrink-0" />;
    }
  };

  return (
    <div
      onClick={() => room && onSelect(room)}
      className={`h-full p-3.5 rounded-xl border-2 transition-all flex flex-col justify-between ${
        room ? 'cursor-pointer' : 'opacity-70'
      } ${toneStyles[tone]} ${isSelected ? 'ring-2 ring-cyan-300 border-cyan-300 shadow-lg' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {renderIcon()}
          <span className="font-bold text-xs text-white leading-tight">{title}</span>
        </div>
        {room && <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 mt-1"></span>}
      </div>

      {subtitle && <div className="text-[11px] text-emerald-200/90 mt-1">({subtitle})</div>}

      <div className="text-[10px] text-slate-300 font-mono my-2 truncate">
        {room?.operatingHours || 'Служебное помещение'}
      </div>

      <div className="text-[9px] uppercase tracking-wider text-slate-300/90 font-semibold pt-1.5 border-t border-white/10 flex items-center justify-between">
        <span>{room ? room.roomNumber : 'Не настроено'}</span>
        {room && <span>Инфо →</span>}
      </div>
    </div>
  );
};

// Blueprint Room Architectural Component (Floors 2..N)
const BlueprintRoomItem: React.FC<{
  room: Room;
  isSelected: boolean;
  isMyRoom?: boolean;
  doorPosition: 'top' | 'bottom';
  onClick: () => void;
}> = ({ room, isSelected, isMyRoom, doorPosition, onClick }) => {
  const isFull = room.freeSpaces === 0;
  const occupiedCount = room.capacity - room.freeSpaces;

  return (
    <div
      onClick={onClick}
      className={`relative p-3 rounded-xl border-2 cursor-pointer transition-all duration-150 flex flex-col justify-between ${
        isMyRoom
          ? 'border-amber-400 bg-amber-950/40 shadow-lg ring-2 ring-amber-400/50'
          : isSelected
            ? 'border-cyan-400 bg-slate-800 shadow-md ring-2 ring-cyan-400/40'
            : isFull
              ? 'border-slate-700 bg-slate-800/80 hover:border-slate-500'
              : 'border-emerald-700/60 bg-emerald-950/25 hover:border-emerald-400/80'
      }`}
    >
      <div
        className={`absolute ${
          doorPosition === 'bottom' ? '-top-1.5' : '-bottom-1.5'
        } left-1/2 -translate-x-1/2 w-8 h-1 bg-cyan-400/60 rounded-full border border-cyan-300`}
        title="Оконный проем"
      ></div>

      <div
        className={`absolute ${doorPosition === 'bottom' ? '-bottom-1' : '-top-1'} right-3 w-4 h-2 ${
          isMyRoom ? 'bg-amber-400' : 'bg-cyan-400'
        } rounded-t-sm`}
        title="Дверной проем в коридор"
      ></div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="font-mono font-bold text-xs text-white">Комн. {room.roomNumber}</span>
          {isMyRoom && (
            <span className="bg-amber-500 text-slate-950 text-[9px] font-bold px-1.5 rounded-xs uppercase">
              Моя
            </span>
          )}
        </div>

        <span
          className={`w-2 h-2 rounded-full ${
            isFull ? 'bg-rose-500' : room.freeSpaces === 1 ? 'bg-amber-400' : 'bg-emerald-400'
          }`}
        ></span>
      </div>

      <div className="my-2 flex items-center gap-1 flex-wrap">
        {Array.from({ length: room.capacity }).map((_, i) => {
          const isBedOccupied = i < occupiedCount;
          return (
            <div
              key={i}
              className={`w-4 h-4 rounded-xs flex items-center justify-center text-[9px] ${
                isBedOccupied
                  ? 'bg-slate-600 text-slate-200'
                  : 'border border-dashed border-emerald-400/80 text-emerald-300 bg-emerald-950/40'
              }`}
            >
              <Bed className="w-2.5 h-2.5" />
            </div>
          );
        })}
      </div>

      <div className="text-[10px] font-mono flex items-center justify-between text-slate-400 pt-1 border-t border-slate-700/60">
        <span>{room.type || 'Стандарт'}</span>
        <span className={isFull ? 'text-rose-400' : 'text-emerald-400 font-bold'}>
          {isFull ? '100%' : `${room.freeSpaces} св.`}
        </span>
      </div>
    </div>
  );
};

// Extra Blueprint Service Room Component
const BlueprintServiceRoomItem: React.FC<{
  room: Room;
  isSelected: boolean;
  onClick: () => void;
}> = ({ room, isSelected, onClick }) => {
  const getIcon = () => {
    switch (room.serviceType) {
      case 'kitchen':
        return <Coffee className="w-4 h-4 text-amber-400" />;
      case 'laundry':
        return <WashingMachine className="w-4 h-4 text-cyan-400" />;
      case 'study':
        return <BookOpen className="w-4 h-4 text-indigo-400" />;
      case 'restroom':
        return <Droplets className="w-4 h-4 text-violet-400" />;
      case 'technical':
        return <Wrench className="w-4 h-4 text-slate-300" />;
      case 'commandant_office':
        return <ShieldCheck className="w-4 h-4 text-emerald-400" />;
      default:
        return <DoorClosed className="w-4 h-4 text-slate-400" />;
    }
  };

  return (
    <div
      onClick={onClick}
      className={`p-3 rounded-xl border-2 cursor-pointer transition-all duration-150 flex flex-col justify-between ${
        isSelected
          ? 'border-indigo-400 bg-indigo-950/70 shadow-md ring-2 ring-indigo-400/40'
          : 'border-slate-700 bg-slate-800/90 hover:border-indigo-500/70'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {getIcon()}
          <span className="font-bold text-xs text-white truncate">{room.roomNumber}</span>
        </div>
        <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
      </div>

      <div className="text-[10px] text-slate-300 font-mono my-1 truncate">{room.operatingHours}</div>

      <div className="text-[9px] uppercase tracking-wider text-indigo-300 font-bold pt-1 border-t border-slate-700/60 flex items-center justify-between">
        <span>Сервис</span>
        <span>Инфо →</span>
      </div>
    </div>
  );
};

// Classic Residential Room Card
const RoomPlanCard: React.FC<{
  room: Room;
  isSelected: boolean;
  onClick: () => void;
}> = ({ room, isSelected, onClick }) => {
  const isFull = room.freeSpaces === 0;
  const isEmpty = room.freeSpaces === room.capacity;
  const isPartial = !isFull && !isEmpty;
  const occupiedCount = room.capacity - room.freeSpaces;

  return (
    <div
      onClick={onClick}
      className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all duration-150 relative group ${
        isSelected
          ? 'ring-2 ring-blue-600 border-blue-600 shadow-md bg-white'
          : isFull
            ? 'bg-red-50/70 border-red-200/80 hover:bg-red-50 hover:shadow-sm'
            : isPartial
              ? 'bg-amber-50/70 border-amber-200/80 hover:bg-amber-50 hover:shadow-sm'
              : 'bg-emerald-50/70 border-emerald-200/80 hover:bg-emerald-50 hover:shadow-sm'
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="font-bold text-sm text-slate-900 group-hover:text-blue-700 transition-colors">
          № {room.roomNumber}
        </span>
        <span
          className={`w-2.5 h-2.5 rounded-full ${
            isFull ? 'bg-red-500' : isPartial ? 'bg-amber-500' : 'bg-emerald-500'
          }`}
        ></span>
      </div>

      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
        {room.type || 'Стандарт'} ·{' '}
        {room.genderPreference === 'мужской'
          ? 'Муж.'
          : room.genderPreference === 'женский'
            ? 'Жен.'
            : 'Общая'}
      </div>

      <div className="mt-3 flex items-center gap-1.5 flex-wrap">
        {Array.from({ length: room.capacity }).map((_, i) => {
          const isBedOccupied = i < occupiedCount;
          return (
            <div
              key={i}
              title={isBedOccupied ? 'Спальное место занято' : 'Спальное место свободно'}
              className={`w-5 h-5 rounded flex items-center justify-center text-[10px] ${
                isBedOccupied
                  ? 'bg-slate-800 text-white font-bold shadow-xs'
                  : 'bg-white border border-dashed border-slate-400 text-slate-400'
              }`}
            >
              <Bed className="w-3 h-3" />
            </div>
          );
        })}
      </div>

      <div className="mt-2.5 pt-2 border-t border-slate-200/50 flex items-center justify-between text-[11px]">
        <span className="text-slate-500">
          {occupiedCount}/{room.capacity} коек
        </span>
        <span
          className={`font-semibold ${
            isFull ? 'text-red-700' : isPartial ? 'text-amber-700' : 'text-emerald-700'
          }`}
        >
          {isFull ? 'Занята' : `${room.freeSpaces} своб.`}
        </span>
      </div>
    </div>
  );
};

// Classic Service Room Card
const ServiceRoomCard: React.FC<{
  room: Room;
  isSelected: boolean;
  onClick: () => void;
}> = ({ room, isSelected, onClick }) => {
  const getIcon = () => {
    switch (room.serviceType) {
      case 'kitchen':
        return <Coffee className="w-5 h-5 text-amber-600" />;
      case 'laundry':
        return <WashingMachine className="w-5 h-5 text-blue-600" />;
      case 'study':
        return <BookOpen className="w-5 h-5 text-indigo-600" />;
      case 'restroom':
        return <Droplets className="w-5 h-5 text-violet-600" />;
      case 'technical':
        return <Wrench className="w-5 h-5 text-slate-600" />;
      case 'commandant_office':
        return <ShieldCheck className="w-5 h-5 text-emerald-600" />;
      default:
        return <DoorClosed className="w-5 h-5 text-slate-600" />;
    }
  };

  const getBgStyle = () => {
    switch (room.serviceType) {
      case 'kitchen':
        return 'bg-amber-50/80 border-amber-200/90 hover:bg-amber-50';
      case 'laundry':
        return 'bg-blue-50/80 border-blue-200/90 hover:bg-blue-50';
      case 'study':
        return 'bg-indigo-50/80 border-indigo-200/90 hover:bg-indigo-50';
      case 'restroom':
        return 'bg-violet-50/80 border-violet-200/90 hover:bg-violet-50';
      case 'commandant_office':
        return 'bg-emerald-50/80 border-emerald-200/90 hover:bg-emerald-50';
      default:
        return 'bg-slate-50/90 border-slate-200/90 hover:bg-slate-100';
    }
  };

  return (
    <div
      onClick={onClick}
      className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all duration-150 ${getBgStyle()} ${
        isSelected ? 'ring-2 ring-indigo-600 border-indigo-600 shadow-md' : 'shadow-xs'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {getIcon()}
          <span className="font-bold text-xs text-slate-900 truncate">{room.roomNumber}</span>
        </div>
        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" title="Доступно"></span>
      </div>

      <div className="text-[11px] text-slate-600 mt-2 line-clamp-1">
        {room.operatingHours || room.statusNotes}
      </div>

      <div className="mt-2 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[10px] text-indigo-800 font-semibold">
        <span>
          {room.serviceType === 'commandant_office' ? 'Кабинет коменданта' : 'Служебное помещение'}
        </span>
        <span className="text-slate-400">Инфо →</span>
      </div>
    </div>
  );
};

function getWingGridClass(count: number): string {
  if (count <= 2) return 'grid-cols-2';
  if (count === 3) return 'grid-cols-3';
  if (count === 4) return 'grid-cols-4';
  if (count >= 6) return 'grid-cols-6';
  return 'grid-cols-5';
}

// Architectural Staircase Core (West LK-1 & East LK-2, outside the corridor)
const ArchitecturalStaircaseBay: React.FC<{
  code: string;
  subtitle: string;
  floorsLabel: string;
  doorSide: 'left' | 'right';
}> = ({ code, subtitle, floorsLabel, doorSide }) => (
  <div className="relative rounded-xl border-2 border-dashed border-slate-500/80 bg-slate-800/80 p-3 flex flex-col items-center justify-between text-center">
    {/* Threshold connecting staircase core to corridor / hall */}
    <div
      className={`absolute top-1/2 -translate-y-1/2 ${
        doorSide === 'right' ? '-right-1' : '-left-1'
      } w-1.5 h-6 bg-amber-400/85 rounded-xs`}
      title="Выход в коридор / холл"
    ></div>

    <div className="text-xs font-bold text-cyan-200 leading-tight">Лестница {code}</div>

    {/* Top-down CAD two-flight staircase symbol */}
    <svg
      viewBox="0 0 88 52"
      className="w-20 h-12 my-2 text-slate-300"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="84" height="48" rx="4" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" />
      <line x1="2" y1="26" x2="64" y2="26" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.5" />
      {/* Stair treads */}
      {[12, 20, 28, 36, 44, 52, 60].map(x => (
        <g key={x}>
          <line x1={x} y1="6" x2={x} y2="23" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1.2" />
          <line x1={x} y1="29" x2={x} y2="46" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1.2" />
        </g>
      ))}
      {/* Directional flight arrow */}
      <path d="M12 14.5 H58 M53 10.5 L58 14.5 L53 18.5" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M58 37.5 H12 M17 33.5 L12 37.5 L17 41.5" fill="none" stroke="#38bdf8" strokeOpacity="0.7" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>

    <div className="text-[10px] font-mono text-slate-300">{subtitle}</div>
    <div className="text-[9px] font-mono text-slate-400 mt-0.5">{floorsLabel} · вне кор.</div>
  </div>
);

// Architectural Elevator Core (East wing alongside LK-2, outside the corridor)
const ArchitecturalElevatorBay: React.FC<{ floorsCount: number }> = ({ floorsCount }) => (
  <div className="relative rounded-xl border-2 border-dashed border-cyan-400/65 bg-slate-800/85 p-3 flex flex-col items-center justify-between text-center">
    {/* Threshold connecting elevator vestibule to right end of corridor */}
    <div
      className="absolute top-1/2 -translate-y-1/2 -left-1 w-1.5 h-6 bg-cyan-400 rounded-xs"
      title="Вход из лифтового холла"
    ></div>

    <div className="flex items-center gap-1.5 text-xs font-bold text-white">
      <ArrowUpDown className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
      <span>Лифтовой узел</span>
    </div>

    {/* CAD Elevator Shaft Symbol (crossed square + lift cab vestibule) */}
    <svg
      viewBox="0 0 88 52"
      className="w-20 h-12 my-2 text-cyan-300"
      aria-hidden="true"
    >
      {/* Lift vestibule */}
      <rect x="4" y="8" width="22" height="36" rx="2" fill="#0f172a" fillOpacity="0.65" stroke="currentColor" strokeOpacity="0.4" strokeDasharray="3 2" strokeWidth="1.2" />
      <line x1="26" y1="18" x2="26" y2="34" stroke="#22d3ee" strokeWidth="2.5" />
      {/* Elevator shaft */}
      <rect x="28" y="4" width="54" height="44" rx="3" fill="#0f172a" fillOpacity="0.85" stroke="currentColor" strokeWidth="1.8" />
      <line x1="28" y1="4" x2="82" y2="48" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.3" />
      <line x1="82" y1="4" x2="28" y2="48" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.3" />
      <rect x="47" y="18" width="16" height="16" rx="2" fill="#083344" stroke="#67e8f9" strokeWidth="1.3" />
    </svg>

    <div className="text-[10px] font-mono text-cyan-200/90">Шахта 1–{floorsCount} эт.</div>
    <div className="text-[9px] font-mono text-slate-400 mt-0.5">Лифтовой холл у ЛК-2</div>
  </div>
);
