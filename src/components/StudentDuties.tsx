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
  Sparkles,
  Plus,
  X,
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { useLanguage } from '../i18n/LanguageContext';
import { DutyArea } from '../types/dormitory';
import { Pagination } from './Pagination';

const SERVICE_TYPE_CODE_TO_DUTY_AREA: Record<string, DutyArea> = {
  kitchen: 'Общая кухня (1 этаж)',
  study: 'Читальный зал (1 этаж)',
  laundry: 'Прачечная (1 этаж)',
  restroom: 'Санузлы (1 этаж)',
  technical: 'Техническое помещение (1 этаж)',
};

const ARCHITECTURAL_DUTY_AREA: DutyArea = 'Коридор и холл';

export const StudentDuties: React.FC = () => {
  const {
    blocks,
    serviceTypes,
    dutySchedule,
    toggleDutyCompleted,
    addDutyShift,
    currentUser,
    activeRole,
    students,
    rooms,
  } = useDormitory();
  const { dict, t, translateDutyArea, translateDayName } = useLanguage();

  const assignableDutyAreas = useMemo<DutyArea[]>(() => {
    const areas: DutyArea[] = [];
    const seen = new Set<DutyArea>();
    for (const st of serviceTypes) {
      if (!st.canBeAssignedForStudentDuty) continue;
      const mapped = SERVICE_TYPE_CODE_TO_DUTY_AREA[st.code.trim().toLowerCase()];
      if (mapped && !seen.has(mapped)) {
        seen.add(mapped);
        areas.push(mapped);
      }
    }
    areas.push(ARCHITECTURAL_DUTY_AREA);
    return areas;
  }, [serviceTypes]);

  const activeBlocks = useMemo(() => blocks.filter(b => b.isActive), [blocks]);
  const activeRooms = useMemo(() => rooms.filter(r => !r.isArchived), [rooms]);
  const maxFloors = useMemo(
    () => Math.max(2, ...activeBlocks.map(b => b.floorsCount)),
    [activeBlocks]
  );

  const [blockFilter, setBlockFilter] = useState<string>('all');
  const [floorFilter, setFloorFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  // Assign new shift modal (Staff only)
  const [isAddShiftOpen, setIsAddShiftOpen] = useState(false);
  const [shiftDate, setShiftDate] = useState('2026-10-29');
  const [shiftBlock, setShiftBlock] = useState(activeBlocks[0]?.name || 'Корпус А');
  const [shiftRoomNumber, setShiftRoomNumber] = useState('');
  const [shiftArea, setShiftArea] = useState<DutyArea>(ARCHITECTURAL_DUTY_AREA);
  const [shiftDutyFloor, setShiftDutyFloor] = useState<number>(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [blockFilter, floorFilter]);

  useEffect(() => {
    if (floorFilter !== 'all' && Number(floorFilter) > maxFloors) {
      setFloorFilter('all');
    }
  }, [floorFilter, maxFloors]);

  useEffect(() => {
    if (assignableDutyAreas.length > 0 && !assignableDutyAreas.includes(shiftArea)) {
      const nextDefault = assignableDutyAreas[0];
      setShiftArea(nextDefault);
      setShiftDutyFloor(nextDefault.includes('1 этаж') ? 1 : 2);
    }
  }, [assignableDutyAreas, shiftArea]);

  const currentStudent = students.find(s => s.id === currentUser.studentId);
  const studentRoom = currentStudent?.roomId ? activeRooms.find(r => r.id === currentStudent.roomId) : null;
  const myRoomNumber = studentRoom?.roomNumber || '';

  const canMarkDuty = activeRole === 'Комендант' || activeRole === 'Администратор';

  const eligibleRoomsForBlock = useMemo(() => {
    return activeRooms
      .filter(r => !r.isServiceRoom && r.floor >= 2 && r.block === shiftBlock)
      .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, 'ru', { numeric: true }));
  }, [activeRooms, shiftBlock]);

  const handleOpenAddShift = () => {
    const defaultBlock = activeBlocks[0]?.name || 'Корпус А';
    const firstLiving = activeRooms.find(
      r => !r.isServiceRoom && r.floor >= 2 && r.block === defaultBlock
    );
    const defaultArea = assignableDutyAreas[0] || ARCHITECTURAL_DUTY_AREA;
    setShiftBlock(defaultBlock);
    setShiftRoomNumber(firstLiving?.roomNumber || '');
    setShiftArea(defaultArea);
    setShiftDutyFloor(defaultArea.includes('1 этаж') ? 1 : firstLiving?.floor || 2);
    setIsAddShiftOpen(true);
  };

  const handleAreaChange = (nextArea: DutyArea) => {
    setShiftArea(nextArea);
    if (nextArea.includes('1 этаж')) {
      setShiftDutyFloor(1);
    } else {
      const selectedRoom = eligibleRoomsForBlock.find(r => r.roomNumber === shiftRoomNumber);
      setShiftDutyFloor(selectedRoom?.floor || 2);
    }
  };

  const handleCreateShift = (e: React.FormEvent) => {
    e.preventDefault();
    const created = addDutyShift({
      date: shiftDate,
      block: shiftBlock,
      roomNumber: shiftRoomNumber,
      area: shiftArea,
      dutyBlock: shiftBlock,
      dutyFloor: shiftDutyFloor,
    });
    if (created) {
      setIsAddShiftOpen(false);
    }
  };

  const filteredDuties = useMemo(() => {
    return dutySchedule.filter(d => {
      const matchesBlock =
        blockFilter === 'all' || d.block === blockFilter || d.dutyBlock === blockFilter;
      const targetFloor = d.dutyFloor ?? d.floor;
      const residentFloor = d.residentFloor ?? d.floor;
      const matchesFloor =
        floorFilter === 'all' ||
        targetFloor === Number(floorFilter) ||
        residentFloor === Number(floorFilter);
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
            <span>{dict.duties.title}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {dict.duties.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canMarkDuty && (
            <button
              onClick={handleOpenAddShift}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{dict.duties.assignBtn}</span>
            </button>
          )}
          <div className="px-3.5 py-1.5 bg-blue-50 border border-blue-200 rounded-lg text-xs font-semibold text-blue-800 font-mono whitespace-nowrap">
            {dict.duties.weekBadge}
          </div>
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
              {dict.duties.noticeTitle}
            </div>
            <p className="text-slate-600 leading-relaxed">
              {dict.duties.noticeBody}
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <select
            value={blockFilter}
            onChange={e => setBlockFilter(e.target.value)}
            className="py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700 font-medium"
          >
            <option value="all">{t('rooms.allBlocks', { count: activeBlocks.length })}</option>
            {activeBlocks.map(b => (
              <option key={b.id} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={floorFilter}
            onChange={e => setFloorFilter(e.target.value)}
            className="py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700 font-medium"
          >
            <option value="all">{t('rooms.allFloors', { max: maxFloors })}</option>
            {Array.from({ length: maxFloors }, (_, idx) => idx + 1).map(f => (
              <option key={f} value={String(f)}>
                {t('common.floorFull', { n: f })} {f === 1 ? dict.common.floorServiceTag : dict.common.floorLivingTag}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-500 font-mono tabular-nums">
          {dict.duties.completedStats} <strong className="text-emerald-700">{filteredDuties.filter(d => d.isCompleted).length}</strong> {dict.pagination.of}{' '}
          {filteredDuties.length}
        </div>
      </div>

      {/* Schedule Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <Coffee className="w-4 h-4 text-blue-600" />
            <span>{dict.duties.tableTitle}</span>
          </h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {t('duties.totalShifts', { count: filteredDuties.length })}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4">{dict.duties.colDayDate}</th>
                <th className="py-3 px-4">{dict.duties.colRoom}</th>
                <th className="py-3 px-4">{dict.duties.colArea}</th>
                <th className="py-3 px-4">{dict.duties.colStudents}</th>
                <th className="py-3 px-4">{dict.duties.colStatus}</th>
                {canMarkDuty && <th className="py-3 px-4 text-right">{dict.duties.colControl}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {paginatedDuties.map(duty => {
                const isMyRoomDuty = Boolean(
                  myRoomNumber &&
                    duty.roomNumber === myRoomNumber &&
                    (!studentRoom || duty.block === studentRoom.block)
                );
                const residentFloor = duty.residentFloor ?? duty.floor;
                const targetFloor = duty.dutyFloor ?? duty.floor;
                const targetBlock = duty.dutyBlock ?? duty.block;

                return (
                  <tr
                    key={duty.id}
                    className={`transition-colors ${
                      isMyRoomDuty ? 'bg-blue-50/50 font-medium' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 flex items-center gap-2">
                        <span>{translateDayName(duty.dayOfWeek)}</span>
                        {isMyRoomDuty && (
                          <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-bold">
                            {dict.duties.myRoomBadge}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5 tabular-nums">
                        {duty.date}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-blue-700 bg-white px-2 py-0.5 rounded border border-blue-200">
                        {t('common.roomPrefix', { number: duty.roomNumber })}
                      </span>
                      <span className="text-[11px] text-slate-500 ml-2">
                        {duty.block} · {t('duties.residentsFloor', { floor: residentFloor })}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{translateDutyArea(duty.area)}</div>
                      <div className="text-[11px] text-slate-500">
                        {targetBlock} · {t('common.floorFull', { n: targetFloor })}{' '}
                        {targetFloor === 1 ? dict.common.floorServiceTag : dict.common.floorLivingTag} ·{' '}
                        {duty.dutyTargetKind === 'architectural_zone' ||
                        (!duty.dutyRoomId && duty.area === 'Коридор и холл')
                          ? dict.duties.archZone
                          : dict.duties.serviceRoomKind}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="text-slate-800">{duty.responsibleStudents.join(', ')}</div>
                    </td>

                    <td className="py-3 px-4">
                      {duty.isCompleted ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          {dict.duties.doneBadge}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          {dict.duties.pendingBadge}
                        </span>
                      )}
                    </td>

                    {canMarkDuty && (
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => toggleDutyCompleted(duty.id)}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            duty.isCompleted
                              ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
                          }`}
                        >
                          {duty.isCompleted ? dict.duties.undoBtn : dict.duties.acceptBtn}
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

      {/* Add Duty Shift Modal */}
      {isAddShiftOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">{dict.duties.modalTitle}</h3>
              <button onClick={() => setIsAddShiftOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateShift} className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.duties.fieldDate}</label>
                  <input
                    type="date"
                    required
                    value={shiftDate}
                    onChange={e => setShiftDate(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.duties.fieldBlock}</label>
                  <select
                    value={shiftBlock}
                    onChange={e => {
                      const nextBlk = e.target.value;
                      setShiftBlock(nextBlk);
                      const firstR = activeRooms.find(
                        r => !r.isServiceRoom && r.floor >= 2 && r.block === nextBlk
                      );
                      setShiftRoomNumber(firstR?.roomNumber || '');
                      if (!shiftArea.includes('1 этаж')) {
                        setShiftDutyFloor(firstR?.floor || 2);
                      }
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
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {dict.duties.fieldLivingRoom}
                </label>
                <select
                  required
                  value={shiftRoomNumber}
                  onChange={e => {
                    const rmNum = e.target.value;
                    setShiftRoomNumber(rmNum);
                    if (!shiftArea.includes('1 этаж')) {
                      const rm = eligibleRoomsForBlock.find(r => r.roomNumber === rmNum);
                      if (rm) setShiftDutyFloor(rm.floor);
                    }
                  }}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                >
                  <option value="">{dict.duties.selectLivingRoom}</option>
                  {eligibleRoomsForBlock.map(r => (
                    <option key={r.id} value={r.roomNumber}>
                      {t('common.roomShort', { number: r.roomNumber })} ({t('common.floorFull', { n: r.floor })})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.duties.fieldArea}</label>
                  <select
                    value={shiftArea}
                    onChange={e => handleAreaChange(e.target.value as DutyArea)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white"
                  >
                    {assignableDutyAreas.map(a => (
                      <option key={a} value={a}>
                        {translateDutyArea(a)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.duties.fieldTargetFloor}</label>
                  <input
                    type="number"
                    min={1}
                    max={activeBlocks.find(b => b.name === shiftBlock)?.floorsCount || 10}
                    value={shiftDutyFloor}
                    onChange={e => setShiftDutyFloor(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-mono"
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-600">
                {dict.duties.commandantExcluded}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddShiftOpen(false)}
                  className="px-4 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                >
                  {dict.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={!shiftRoomNumber}
                  className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-semibold disabled:opacity-50"
                >
                  {dict.duties.submitBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
