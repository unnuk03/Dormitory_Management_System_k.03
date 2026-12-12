/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Bed, 
  Users, 
  DoorClosed, 
  UserPlus, 
  UserMinus, 
  Coffee, 
  WashingMachine, 
  BookOpen, 
  ArrowUpDown, 
  X, 
  CheckCircle2, 
  Clock, 
  Wrench, 
  ShieldCheck,
  Flame,
  Compass,
  ZoomIn,
  ZoomOut,
  Maximize2,
  ShieldAlert,
  Sparkles,
  Phone,
  AlertTriangle,
  MapPin,
  Eye,
  FileText,
  ChevronRight,
  Layers,
  HelpCircle,
  Volume2
} from 'lucide-react';
import { useDormitory, isGenderCompatibleWithRoom } from '../context/DormitoryContext';
import { Room, Student } from '../types/dormitory';

export const FloorMap: React.FC = () => {
  const { 
    rooms, 
    students, 
    settleStudent, 
    evictStudent,
    activeRole,
    currentUser,
    dutySchedule,
    setCurrentTab,
    floorMapTarget,
    clearFloorMapTarget
  } = useDormitory();

  const [selectedBlock, setSelectedBlock] = useState<string>('Корпус А');
  const [selectedFloor, setSelectedFloor] = useState<number>(2);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'blueprint' | 'grid' | 'evacuation'>('blueprint');
  const [filterMode, setFilterMode] = useState<'all' | 'free' | 'full' | 'service'>('all');
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [confirmEvictStudentId, setConfirmEvictStudentId] = useState<number | null>(null);

  // Settle modal state
  const [isSettleModalOpen, setIsSettleModalOpen] = useState(false);
  const [selectedStudentIdToSettle, setSelectedStudentIdToSettle] = useState<number | ''>('');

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

  // Identify student's assigned room strictly from linked profile
  const isStudent = activeRole === 'Студент';
  const currentStudentObj = isStudent && currentUser.studentId != null
    ? (students.find(s => s.id === currentUser.studentId) || null)
    : null;
  const studentRoomId = currentStudentObj?.roomId;
  const studentRoomObj = studentRoomId ? rooms.find(r => r.id === studentRoomId) : null;

  // Always derive active selectedRoom from live rooms array
  const selectedRoom = selectedRoomId ? rooms.find(r => r.id === selectedRoomId) || null : null;
  const setSelectedRoom = (room: Room | null) => {
    setSelectedRoomId(room ? room.id : null);
    setConfirmEvictStudentId(null);
  };

  // Rooms on current block and floor
  const floorRooms = rooms.filter(r => r.block === selectedBlock && r.floor === selectedFloor);

  // Filtered rooms
  const visibleRooms = floorRooms.filter(r => {
    if (filterMode === 'free') return !r.isServiceRoom && r.freeSpaces > 0;
    if (filterMode === 'full') return !r.isServiceRoom && r.freeSpaces === 0;
    if (filterMode === 'service') return r.isServiceRoom;
    return true;
  });

  // Separate residential rooms vs service rooms for floor architectural zones
  const residentialRooms = visibleRooms.filter(r => !r.isServiceRoom);
  const serviceRooms = visibleRooms.filter(r => r.isServiceRoom);

  // Divide residential rooms for North Wing (even/first half) and South Wing
  const northWing = residentialRooms.slice(0, Math.ceil(residentialRooms.length / 2));
  const southWing = residentialRooms.slice(Math.ceil(residentialRooms.length / 2));

  // Students in selected room
  const roomOccupants = selectedRoom 
    ? students.filter(s => s.roomId === selectedRoom.id && s.status === 'Проживает')
    : [];

  const unsettledStudents = students.filter(s => s.status !== 'Проживает');
  const pendingStudents = selectedRoom
    ? unsettledStudents.filter(s => isGenderCompatibleWithRoom(s.gender, selectedRoom.genderPreference))
    : unsettledStudents;

  // Duty team for this floor
  const floorDuty = dutySchedule.find(d => d.block === selectedBlock && d.floor === selectedFloor);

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

  return (
    <div className="space-y-6">
      
      {/* Top Controls: Block, Floor, View Mode & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        
        {/* Row 1: Block, Floor and View Mode switchers */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          <div className="flex flex-wrap items-center gap-3">
            {/* Block switcher */}
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider px-2">Корпус:</span>
              {['Корпус А', 'Корпус Б'].map(block => (
                <button
                  key={block}
                  onClick={() => {
                    setSelectedBlock(block);
                    setSelectedRoom(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    selectedBlock === block
                      ? 'bg-blue-700 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {block}
                </button>
              ))}
            </div>

            {/* Floor switcher */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider px-2">Этаж:</span>
              {[1, 2, 3, 4].map(floor => (
                <button
                  key={floor}
                  onClick={() => {
                    setSelectedFloor(floor);
                    setSelectedRoom(null);
                  }}
                  className={`w-8 h-8 rounded-lg text-xs font-bold transition-all flex items-center justify-center ${
                    selectedFloor === floor
                      ? 'bg-blue-700 text-white shadow-sm ring-2 ring-blue-700/20'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  {floor}
                </button>
              ))}
            </div>

            {isStudent && studentRoomObj && (
              <button
                onClick={handleJumpToMyRoom}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold transition-colors"
              >
                <MapPin className="w-3.5 h-3.5 text-amber-600" />
                <span>Найти мою комнату (№ {studentRoomObj.roomNumber})</span>
              </button>
            )}
          </div>

          {/* View Modes Switcher */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl overflow-x-auto self-start lg:self-auto">
            <button
              onClick={() => setViewMode('blueprint')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'blueprint' 
                  ? 'bg-white text-blue-700 shadow-sm' 
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>Архитектурная схема (Blueprint)</span>
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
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
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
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
          
          {/* Quick Filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">Фильтр:</span>
            <button
              onClick={() => setFilterMode('all')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                filterMode === 'all' ? 'bg-slate-900 text-white font-medium' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Все ({floorRooms.length})
            </button>
            <button
              onClick={() => setFilterMode('free')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                filterMode === 'free' ? 'bg-emerald-600 text-white font-medium' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
              }`}
            >
              Есть свободные места ({floorRooms.filter(r => !r.isServiceRoom && r.freeSpaces > 0).length})
            </button>
            <button
              onClick={() => setFilterMode('full')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                filterMode === 'full' ? 'bg-red-600 text-white font-medium' : 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
              }`}
            >
              Занятые комнаты ({floorRooms.filter(r => !r.isServiceRoom && r.freeSpaces === 0).length})
            </button>
            <button
              onClick={() => setFilterMode('service')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                filterMode === 'service' ? 'bg-indigo-600 text-white font-medium' : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
              }`}
            >
              Служебные помещения ({floorRooms.filter(r => r.isServiceRoom).length})
            </button>
          </div>

          {/* Zoom controls for schematic */}
          <div className="flex items-center gap-2 self-end sm:self-auto text-xs text-slate-500">
            <span>Масштаб:</span>
            <button 
              onClick={() => setZoomLevel(prev => Math.max(75, prev - 15))}
              className="p-1 rounded hover:bg-slate-100 text-slate-600"
              title="Уменьшить"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="font-mono font-medium text-slate-700 w-10 text-center">{zoomLevel}%</span>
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
        
        {/* Floor Schematic Header Badge */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-5 border-b border-slate-200 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-700 to-indigo-900 text-white flex flex-col items-center justify-center font-bold shadow-sm">
              <span className="text-sm leading-none">{selectedFloor}</span>
              <span className="text-[9px] uppercase tracking-wider text-blue-200">этаж</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {selectedBlock} · {viewMode === 'evacuation' ? 'Поэтажный план пожарной эвакуации' : 'Архитектурно-планировочная схема типового этажа'}
                </h2>
                <span className="text-[11px] font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200">
                  Чертеж № ЭТ-0{selectedFloor}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                <span>Коридорно-блочный тип</span>
                <span>·</span>
                <span>Высота потолков: 2.80 м</span>
                <span>·</span>
                <span>Ширина коридора: 2.40 м (СНиП 2.08.02)</span>
                {floorDuty && (
                  <>
                    <span>·</span>
                    <span className="text-blue-700 font-medium">
                      Дежурные по кухне: <strong>комн. {floorDuty.roomNumber}</strong> ({floorDuty.responsibleStudents.join(', ')})
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Student current room banner or unlinked profile notice */}
          {isStudent && !currentStudentObj ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2 text-xs text-amber-900">
              <div className="font-bold">Профиль студента не привязан</div>
              <div className="text-[11px] text-amber-800">
                К учётной записи не привязана карточка жильца — закреплённая комната не определена.
              </div>
            </div>
          ) : (
            isStudent && currentStudentObj && currentStudentObj.roomId && (
              (() => {
                const myRoom = floorRooms.find(r => r.id === currentStudentObj.roomId);
                if (!myRoom) return null;
                return (
                  <div 
                    onClick={() => setSelectedRoom(myRoom)}
                    className="cursor-pointer bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-300 rounded-xl px-3.5 py-2 flex items-center gap-2.5 shadow-xs hover:border-amber-400 transition-colors"
                  >
                    <Sparkles className="w-4 h-4 text-amber-600 animate-pulse" />
                    <div>
                      <div className="text-[10px] uppercase font-bold tracking-wider text-amber-800">Ваша комната на этом этаже:</div>
                      <div className="text-xs font-bold text-slate-900 font-mono">№ {myRoom.roomNumber} (клик для открытия)</div>
                    </div>
                  </div>
                );
              })()
            )
          )}
        </div>

        {/* ======================================================== */}
        {/* VIEW 1: ARCHITECTURAL 2D BLUEPRINT SCHEMATIC            */}
        {/* ======================================================== */}
        {viewMode === 'blueprint' && (
          <div 
            style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center' }}
            className="transition-transform duration-200 min-w-[940px] select-none"
          >
            {/* The Blueprint Construction Frame */}
            <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-inner border-4 border-slate-800 relative overflow-hidden font-sans">
              
              {/* Blueprint Grid Watermark Background */}
              <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:24px_24px] opacity-35 pointer-events-none"></div>

              {/* Compass & North Arrow */}
              <div className="absolute top-4 right-5 flex items-center gap-1.5 text-[10px] font-mono text-cyan-400/80 bg-slate-800/80 px-2.5 py-1 rounded-md border border-cyan-500/20 z-10">
                <Compass className="w-3.5 h-3.5 text-cyan-400" />
                <span>СЕВЕР (ОКНА ВО ДВОР) ↑</span>
              </div>

              {/* Architectural Axes (Оси здания 1-8) */}
              <div className="flex justify-between px-16 text-[10px] font-mono text-slate-400 mb-2 border-b border-slate-700/60 pb-1">
                <span>(Ось 1)</span>
                <span>(Ось 2)</span>
                <span>(Ось 3)</span>
                <span>(Ось 4)</span>
                <span>(Ось 5)</span>
                <span>(Ось 6)</span>
                <span>(Ось 7)</span>
                <span>(Ось 8)</span>
              </div>

              {/* MAIN FLOOR SCHEMATIC BODY */}
              <div className="grid grid-cols-12 gap-3 relative z-10">
                
                {/* ========================================= */}
                {/* WEST WING STAIRCASE & FIRE EXIT (ЛК-1)    */}
                {/* ========================================= */}
                <div className="col-span-2 bg-slate-800/90 border-2 border-slate-600 rounded-xl p-3 flex flex-col justify-between text-center relative">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300 border-b border-slate-700 pb-1">
                    Лестница ЛК-1 (Запад)
                  </div>
                  
                  {/* Stair Treads Graphic Simulation */}
                  <div className="my-3 space-y-1">
                    {Array.from({ length: 7 }).map((_, i) => (
                      <div key={i} className="h-1 bg-slate-600/80 rounded-full mx-2"></div>
                    ))}
                    <div className="text-[9px] font-mono text-slate-400 mt-1">1 этаж ⇄ {selectedFloor} этаж</div>
                  </div>

                  {/* Safety icons */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-700 text-[10px]">
                    <div className="flex items-center justify-center gap-1 text-emerald-400 font-bold bg-emerald-950/60 py-1 rounded border border-emerald-800/50">
                      <span>🚪 ВЫХОД</span>
                    </div>
                    <div className="flex items-center justify-center gap-1 text-red-400 font-mono text-[9px]">
                      <Flame className="w-3 h-3 text-red-500" />
                      <span>ПК-1 / ОП-4</span>
                    </div>
                  </div>
                </div>

                {/* ========================================= */}
                {/* CENTRAL HABITABLE & SERVICE WING (10 cols)*/}
                {/* ========================================= */}
                <div className="col-span-8 space-y-3">
                  
                  {/* TOP ROW: NORTH WING RESIDENTIAL ROOMS */}
                  <div className="grid grid-cols-5 gap-2.5">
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

                  {/* CENTRAL CORRIDOR (MAIN HALLWAY) */}
                  <div className="bg-slate-800/80 border-y-2 border-cyan-500/40 rounded-xl py-2.5 px-4 flex items-center justify-between text-xs font-mono text-cyan-200 shadow-sm relative">
                    <div className="flex items-center gap-2 text-[11px] text-cyan-300">
                      <span className="text-emerald-400">← ЛК-1</span>
                      <span className="hidden sm:inline text-slate-400">|</span>
                      <span className="text-slate-300 font-sans font-bold">ОСНОВНОЙ КОРИДОР ЭТАЖА (Ширина 2.4м)</span>
                    </div>

                    <div className="flex items-center gap-3 text-[10px]">
                      <span className="bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700 text-slate-300">
                        🚰 Пурифайер
                      </span>
                      <span className="bg-red-950/70 text-red-300 px-2 py-0.5 rounded border border-red-800/50">
                        🚨 Пожарный щит
                      </span>
                      <span className="text-emerald-400">ЛК-2 →</span>
                    </div>
                  </div>

                  {/* SERVICE CORE (KITCHEN, ELEVATOR, LAUNDRY, STUDY) */}
                  <div className="grid grid-cols-4 gap-2.5">
                    {serviceRooms.map(sRoom => (
                      <BlueprintServiceRoomItem
                        key={sRoom.id}
                        room={sRoom}
                        isSelected={selectedRoom?.id === sRoom.id}
                        onClick={() => setSelectedRoom(sRoom)}
                      />
                    ))}
                  </div>

                  {/* BOTTOM ROW: SOUTH WING RESIDENTIAL ROOMS */}
                  <div className="grid grid-cols-5 gap-2.5">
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

                </div>

                {/* ========================================= */}
                {/* EAST WING STAIRCASE & FIRE ESCAPE (ЛК-2)  */}
                {/* ========================================= */}
                <div className="col-span-2 bg-slate-800/90 border-2 border-slate-600 rounded-xl p-3 flex flex-col justify-between text-center relative">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300 border-b border-slate-700 pb-1">
                    Лестница ЛК-2 (Восток)
                  </div>
                  
                  {/* Stair Treads Graphic Simulation */}
                  <div className="my-3 space-y-1">
                    {Array.from({ length: 7 }).map((_, i) => (
                      <div key={i} className="h-1 bg-slate-600/80 rounded-full mx-2"></div>
                    ))}
                    <div className="text-[9px] font-mono text-slate-400 mt-1">{selectedFloor} этаж ⇄ Кровля</div>
                  </div>

                  {/* Safety icons */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-700 text-[10px]">
                    <div className="flex items-center justify-center gap-1 text-emerald-400 font-bold bg-emerald-950/60 py-1 rounded border border-emerald-800/50">
                      <span>🚪 ЭВАКУАЦИЯ</span>
                    </div>
                    <div className="flex items-center justify-center gap-1 text-red-400 font-mono text-[9px]">
                      <Flame className="w-3 h-3 text-red-500" />
                      <span>ПК-2 / АПС</span>
                    </div>
                  </div>
                </div>

              </div>

              {/* Blueprint Footer Legend & Technical Notes */}
              <div className="mt-5 pt-3 border-t border-slate-700/80 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-slate-300">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-emerald-500"></span> Есть свободные места
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-amber-500"></span> 1 место свободно
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-rose-500"></span> Заполнена (100%)
                  </span>
                  <span className="flex items-center gap-1.5 text-cyan-300">
                    <span className="w-3 h-3 rounded bg-indigo-500"></span> Бытовые комнаты
                  </span>
                  {isStudent && (
                    <span className="flex items-center gap-1.5 text-amber-300 font-bold">
                      <span className="w-3 h-3 rounded bg-amber-400 animate-ping"></span> Ваша комната
                    </span>
                  )}
                </div>

                <div className="text-slate-400">
                  М 1:100 · Типовой план этажа ИСУ «Общежитие» · 2026 г.
                </div>
              </div>

            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 2: CLASSIC CARDS GRID VIEW                         */}
        {/* ======================================================== */}
        {viewMode === 'grid' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                Северное крыло ({northWing.length} комнат)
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

            <div>
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                Общественные и бытовые помещения этажа ({serviceRooms.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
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

            <div>
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                Южное крыло ({southWing.length} комнат)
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
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 3: EVACUATION & FIRE SAFETY SCHEME                  */}
        {/* ======================================================== */}
        {viewMode === 'evacuation' && (
          <div className="bg-emerald-950 text-white rounded-2xl p-6 border-4 border-emerald-800 space-y-6 font-sans">
            <div className="flex items-center justify-between pb-4 border-b border-emerald-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-bold">
                  <Flame className="w-6 h-6 text-orange-400" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">План эвакуации при пожаре и ЧС · Этаж {selectedFloor}</h3>
                  <p className="text-xs text-emerald-200">Действия при пожаре: немедленно покинуть здание по лестницам ЛК-1 и ЛК-2. Лифтом пользоваться ЗАПРЕЩЕНО.</p>
                </div>
              </div>
              <div className="text-right font-mono text-xs text-emerald-300">
                <div>Тел. экстренных служб: <strong>112 / 101</strong></div>
                <div>Вахта 1 этажа: <strong>+7 (495) 789-20-41</strong></div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="bg-emerald-900/60 p-4 rounded-xl border border-emerald-700/60">
                <div className="font-bold text-amber-300 flex items-center gap-2 mb-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>1. При обнаружении возгорания</span>
                </div>
                <p className="text-emerald-100">
                  Нажмите кнопку ручного пожарного извещателя (ИПР) у лестницы ЛК-1 или ЛК-2. Оповестите соседей по комнатам и коменданта.
                </p>
              </div>

              <div className="bg-emerald-900/60 p-4 rounded-xl border border-emerald-700/60">
                <div className="font-bold text-emerald-300 flex items-center gap-2 mb-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>2. Пути эвакуации</span>
                </div>
                <p className="text-emerald-100">
                  Двигайтесь вдоль коридора по светящимся стрелкам к ближайшему эвакуационному выходу. Не пользуйтесь лифтом!
                </p>
              </div>

              <div className="bg-emerald-900/60 p-4 rounded-xl border border-emerald-700/60">
                <div className="font-bold text-cyan-300 flex items-center gap-2 mb-2">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400" />
                  <span>3. Место общего сбора</span>
                </div>
                <p className="text-emerald-100">
                  После выхода из здания соберитесь на центральной площади перед главным входом в общежитие для переклички старостами этажей.
                </p>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* Selected Room or Service Room Dossier */}
      {selectedRoom && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-md animate-in fade-in slide-in-from-bottom-2 duration-150">
          
          {selectedRoom.isServiceRoom ? (
            /* Service Room Dossier */
            <div>
              <div className="flex items-start justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-indigo-700 text-white flex items-center justify-center font-bold text-lg shadow-sm">
                    {selectedRoom.serviceType === 'kitchen' && <Coffee className="w-6 h-6" />}
                    {selectedRoom.serviceType === 'laundry' && <WashingMachine className="w-6 h-6" />}
                    {selectedRoom.serviceType === 'study' && <BookOpen className="w-6 h-6" />}
                    {selectedRoom.serviceType === 'elevator' && <ArrowUpDown className="w-6 h-6" />}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <span>{selectedRoom.roomNumber}</span>
                      <span className="text-xs font-normal text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                        Общественная зона
                      </span>
                    </h3>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {selectedRoom.block}, {selectedRoom.floor} этаж · Статус: <span className="text-emerald-600 font-semibold">{selectedRoom.statusNotes || 'Открыто'}</span>
                    </div>
                  </div>
                </div>

                <button 
                  onClick={() => setSelectedRoom(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                <div className="space-y-3">
                  <div className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                    Оснащение и инвентарь помещения:
                  </div>
                  <ul className="space-y-1.5 text-slate-700">
                    {selectedRoom.equipment?.map((eq, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{eq}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                    Регламент и правила эксплуатации:
                  </div>
                  <div className="space-y-2 text-slate-600 leading-relaxed">
                    <div>🕒 <strong>Режим работы:</strong> {selectedRoom.operatingHours}</div>
                    <div>🧹 <strong>Санитарная уборка:</strong> ежедневно по графику дежурств этажа</div>
                    <div>⚠️ <strong>Безопасность:</strong> отключение электроприборов после использования строго обязательно</div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Residential Room Dossier */
            <div>
              <div className="flex items-start justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-blue-700 text-white flex items-center justify-center font-bold text-lg shadow-sm">
                    <DoorClosed className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <span>Комната № {selectedRoom.roomNumber}</span>
                      <span className="text-xs font-normal text-slate-500">({selectedRoom.block}, {selectedRoom.floor} этаж)</span>
                      {isStudent && studentRoomId === selectedRoom.id && (
                        <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          ⭐ Ваша комната
                        </span>
                      )}
                    </h3>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span>Категория: {selectedRoom.type}</span>
                      <span>·</span>
                      <span>
                        {selectedRoom.genderPreference === 'любой'
                          ? 'Общая'
                          : selectedRoom.genderPreference === 'мужской'
                            ? 'Мужская'
                            : 'Женская'}
                      </span>
                      <span>·</span>
                      <span className={`font-semibold ${selectedRoom.freeSpaces > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {selectedRoom.freeSpaces > 0 ? `Свободно мест: ${selectedRoom.freeSpaces}` : 'Комната полностью занята'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Student quick action */}
                  {isStudent && studentRoomId === selectedRoom.id && (
                    <button
                      onClick={() => setCurrentTab('requests')}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-sm"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      <span>Подать заявку на ремонт</span>
                    </button>
                  )}

                  {/* Staff settle student action */}
                  {!isStudent && !selectedRoom.isServiceRoom && roomOccupants.length < selectedRoom.capacity && (
                    <button
                      onClick={() => {
                        setSelectedStudentIdToSettle('');
                        setIsSettleModalOpen(true);
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-sm"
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

              {/* Occupants list */}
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
                      <div key={student.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-start justify-between gap-3 text-xs">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full overflow-hidden bg-blue-100 text-blue-800 font-bold flex items-center justify-center shrink-0">
                            {student.avatar ? (
                              <img src={student.avatar} alt={student.fullName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              student.fullName[0]
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">{student.fullName}</div>
                            <div className="text-[11px] text-slate-500">{student.faculty} · {student.course} курс</div>
                            <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{student.contacts}</span>
                            </div>
                          </div>
                        </div>

                        {!isStudent && (
                          confirmEvictStudentId === student.id ? (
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
                          )
                        )}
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
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">
                Заселение в комнату № {selectedRoom.roomNumber} ({selectedRoom.block})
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
                      : `В очереди нет подходящих по полу студентов для выбранной комнаты (${selectedRoom.genderPreference === 'мужской' ? 'мужской' : 'женской'}).`}
                  </div>
                ) : (
                  <select
                    value={selectedStudentIdToSettle}
                    onChange={(e) => setSelectedStudentIdToSettle(e.target.value ? Number(e.target.value) : '')}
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
                <div>Вместимость: <strong>{selectedRoom.capacity} спальных мест</strong></div>
                <div>Свободно до заселения: <strong>{selectedRoom.freeSpaces} мест</strong></div>
                <div>Дата заселения: <strong>{new Date().toISOString().split('T')[0]} (сегодня)</strong></div>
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

    </div>
  );
};

// Blueprint Room Architectural Component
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
              : 'border-slate-700 bg-slate-800/90 hover:border-cyan-500/70'
      }`}
    >
      {/* Outer Window Indication on top or bottom */}
      <div className={`absolute ${doorPosition === 'bottom' ? '-top-1.5' : '-bottom-1.5'} left-1/2 -translate-x-1/2 w-8 h-1 bg-cyan-400/60 rounded-full border border-cyan-300`} title="Оконный проем"></div>

      {/* Door Arc Indication facing corridor */}
      <div className={`absolute ${doorPosition === 'bottom' ? '-bottom-1' : '-top-1'} right-3 w-4 h-2 ${isMyRoom ? 'bg-amber-400' : 'bg-cyan-400'} rounded-t-sm`} title="Дверной проем"></div>

      {/* Room Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="font-mono font-bold text-xs text-white">
            № {room.roomNumber}
          </span>
          {isMyRoom && (
            <span className="bg-amber-500 text-slate-950 text-[9px] font-bold px-1.5 py-0.2 rounded-xs uppercase">
              Моя
            </span>
          )}
        </div>

        <span className={`w-2 h-2 rounded-full ${
          isFull ? 'bg-rose-500' : room.freeSpaces === 1 ? 'bg-amber-400' : 'bg-emerald-400'
        }`}></span>
      </div>

      {/* Bed Slots inside blueprint */}
      <div className="my-2 flex items-center gap-1">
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

      {/* Footer Capacity Info */}
      <div className="text-[10px] font-mono flex items-center justify-between text-slate-400 pt-1 border-t border-slate-700/60">
        <span>{room.type}</span>
        <span className={isFull ? 'text-rose-400' : 'text-emerald-400 font-bold'}>
          {isFull ? '100%' : `${room.freeSpaces} св.`}
        </span>
      </div>
    </div>
  );
};

// Blueprint Service Room Architectural Component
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
      case 'elevator':
        return <ArrowUpDown className="w-4 h-4 text-purple-400" />;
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
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          {getIcon()}
          <span className="font-bold text-xs text-white truncate">
            {room.roomNumber}
          </span>
        </div>
        <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
      </div>

      <div className="text-[10px] text-slate-300 font-mono my-1 truncate">
        {room.operatingHours}
      </div>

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
        <span className={`w-2.5 h-2.5 rounded-full ${
          isFull ? 'bg-red-500' : isPartial ? 'bg-amber-500' : 'bg-emerald-500'
        }`}></span>
      </div>

      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
        {room.type} · {room.genderPreference === 'любой' ? 'Общая' : room.genderPreference === 'мужской' ? 'Муж.' : 'Жен.'}
      </div>

      {/* Bed Slots Visualization */}
      <div className="mt-3 flex items-center gap-1.5">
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
        <span className={`font-semibold ${isFull ? 'text-red-700' : isPartial ? 'text-amber-700' : 'text-emerald-700'}`}>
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
      case 'elevator':
        return <ArrowUpDown className="w-5 h-5 text-slate-600" />;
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
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {getIcon()}
          <span className="font-bold text-xs text-slate-900 truncate">
            {room.roomNumber}
          </span>
        </div>
        <span className="w-2 h-2 rounded-full bg-emerald-500" title="Доступно"></span>
      </div>

      <div className="text-[11px] text-slate-600 mt-2 line-clamp-1">
        {room.operatingHours}
      </div>

      <div className="mt-2 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[10px] text-indigo-800 font-semibold">
        <span>Служебное помещение</span>
        <span className="text-slate-400">Инфо →</span>
      </div>
    </div>
  );
};
