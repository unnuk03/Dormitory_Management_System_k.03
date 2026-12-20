/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  Users,
  BedDouble,
  Wrench,
  CreditCard,
  ArrowRight,
  ShieldAlert,
  Printer,
  FileText,
  BarChart3,
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { useLanguage } from '../i18n/LanguageContext';
import { formatCurrencyTJS } from '../utils/currency';
import { OccupancyReportModal, BillingReportModal } from './PrintableForms';

export const Dashboard: React.FC = () => {
  const {
    blocks,
    students,
    rooms,
    requests,
    payments,
    setCurrentTab,
    openFloorMapAt,
    activeRole,
  } = useDormitory();
  const { dict, t, language, translateRequestType } = useLanguage();

  const activeBlocks = useMemo(() => blocks.filter(b => b.isActive), [blocks]);
  const activeRooms = useMemo(() => rooms.filter(r => !r.isArchived), [rooms]);

  const [chartBlockFilter, setChartBlockFilter] = useState<string>('all');
  const [studentChartTab, setStudentChartTab] = useState<'faculty' | 'course'>('faculty');
  const [hoveredFloorKey, setHoveredFloorKey] = useState<string | null>(null);

  const [isOccupancyReportOpen, setIsOccupancyReportOpen] = useState(false);
  const [isDebtReportOpen, setIsDebtReportOpen] = useState(false);

  if (activeRole === 'Студент') {
    return (
      <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
        <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">{dict.common.accessRestricted}</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
          {dict.dashboard.restrictedBody}
        </p>
        <button
          onClick={() => setCurrentTab('home')}
          className="mt-4 px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 transition-colors"
        >
          {dict.common.returnHome}
        </button>
      </div>
    );
  }

  // Core Statistics (excluding archived & Floor 1 service rooms)
  const residentialRooms = activeRooms.filter(r => !r.isServiceRoom && r.floor >= 2);
  const settledStudents = students.filter(s => s.status === 'Проживает');
  const pendingStudents = students.filter(s => s.status === 'Ожидает заселения');
  const evictedStudents = students.filter(s => s.status === 'Выселен');

  const totalCapacity = residentialRooms.reduce((acc, r) => acc + r.capacity, 0);
  const totalFreeSpaces = residentialRooms.reduce((acc, r) => acc + r.freeSpaces, 0);
  const occupiedSpaces = totalCapacity - totalFreeSpaces;
  const occupancyRate = totalCapacity > 0 ? Math.round((occupiedSpaces / totalCapacity) * 100) : 0;

  const newRequests = requests.filter(r => r.status === 'Новая');
  const inProgressRequests = requests.filter(r => r.status === 'В работе');
  const doneRequests = requests.filter(r => r.status === 'Выполнена');

  const paidPayments = payments.filter(p => p.status === 'Оплачено');
  const pendingPayments = payments.filter(p => p.status === 'Ожидает оплаты');
  const debtPayments = payments.filter(p => p.status === 'Задолженность');

  const totalPaidAmount = paidPayments.reduce((sum, p) => sum + p.amount, 0);
  const totalPendingAmount = pendingPayments.reduce((sum, p) => sum + p.amount, 0);
  const totalDebtAmount = debtPayments.reduce((sum, p) => sum + p.amount, 0);
  const totalAllBilling = totalPaidAmount + totalPendingAmount + totalDebtAmount;

  // Dynamic Floor Occupancy Data across configurable blocks
  const blocksToChart =
    chartBlockFilter === 'all'
      ? activeBlocks
      : activeBlocks.filter(b => b.name === chartBlockFilter);

  const floorBars: Array<{
    key: string;
    label: string;
    block: string;
    floor: number;
    capacity: number;
    occupied: number;
    free: number;
    rate: number;
  }> = [];

  for (const blk of blocksToChart) {
    const shortBlock = blk.roomSuffix || blk.code;
    for (let floor = 2; floor <= blk.floorsCount; floor++) {
      const fRooms = residentialRooms.filter(r => r.block === blk.name && r.floor === floor);
      const cap = fRooms.reduce((s, r) => s + r.capacity, 0);
      const free = fRooms.reduce((s, r) => s + r.freeSpaces, 0);
      const occ = cap - free;
      floorBars.push({
        key: `${blk.code}-${floor}`,
        label: `${shortBlock} · ${t('common.floorShort', { n: floor })}`,
        block: blk.name,
        floor,
        capacity: cap,
        occupied: occ,
        free,
        rate: cap > 0 ? Math.round((occ / cap) * 100) : 0,
      });
    }
  }

  // Faculty & Course Distributions
  const facultyCounts: Record<string, number> = {};
  const courseCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  students.forEach(s => {
    facultyCounts[s.faculty] = (facultyCounts[s.faculty] || 0) + 1;
    courseCounts[s.course] = (courseCounts[s.course] || 0) + 1;
  });

  // Requests by Category
  const requestCategories = [
    'Сантехника',
    'Электрика',
    'Мебель',
    'Интернет / Сеть',
    'Бытовые вопросы',
    'Переселение',
  ];
  const requestStats = requestCategories
    .map(cat => {
      const catReqs = requests.filter(r => r.requestType === cat);
      return {
        category: cat,
        total: catReqs.length,
        done: catReqs.filter(r => r.status === 'Выполнена').length,
        active: catReqs.filter(r => r.status === 'Новая' || r.status === 'В работе').length,
      };
    })
    .filter(item => item.total > 0);
  const maxReqCount = Math.max(1, ...requestStats.map(i => i.total));

  // SVG Donut Calculations for Financial Discipline
  const donutRadius = 54;
  const donutCirc = 2 * Math.PI * donutRadius;
  const paidShare = totalAllBilling > 0 ? totalPaidAmount / totalAllBilling : 1;
  const pendingShare = totalAllBilling > 0 ? totalPendingAmount / totalAllBilling : 0;
  const debtShare = totalAllBilling > 0 ? totalDebtAmount / totalAllBilling : 0;

  const paidDash = paidShare * donutCirc;
  const pendingDash = pendingShare * donutCirc;
  const debtDash = debtShare * donutCirc;

  return (
    <div className="space-y-6">
      {/* Dashboard Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            {dict.dashboard.title}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('dashboard.subtitle', { rooms: residentialRooms.length, blocks: activeBlocks.length })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsOccupancyReportOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>{dict.dashboard.floorReportBtn}</span>
          </button>

          <button
            onClick={() => setIsDebtReportOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5 text-red-500" />
            <span>{t('dashboard.debtReportBtn', { count: debtPayments.length })}</span>
          </button>

          <button
            onClick={() => setCurrentTab('floormap')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0"
          >
            <span>{dict.dashboard.floorMapBtn}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setCurrentTab('students')}
          className="bg-white rounded-xl p-5 border border-slate-200 hover:border-blue-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {dict.dashboard.kpiStudents}
            </span>
            <Users className="w-4 h-4 text-blue-700" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {students.length}
            </span>
            <span className="text-xs text-slate-500">{dict.dashboard.kpiStudentsUnit}</span>
          </div>
          <div className="mt-2 text-xs text-slate-600 font-mono tabular-nums">
            <span className="text-emerald-700 font-semibold">
              {t('dashboard.kpiLiving', { count: settledStudents.length })}
            </span>
            <span className="mx-1.5 text-slate-300">·</span>
            <span className="text-amber-700">
              {t('dashboard.kpiPending', { count: pendingStudents.length })}
            </span>
            <span className="mx-1.5 text-slate-300">·</span>
            <span className="text-slate-400">
              {t('dashboard.kpiEvicted', { count: evictedStudents.length })}
            </span>
          </div>
        </div>

        <div
          onClick={() => setCurrentTab('floormap')}
          className="bg-white rounded-xl p-5 border border-slate-200 hover:border-blue-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {dict.dashboard.kpiOccupancy}
            </span>
            <BedDouble className="w-4 h-4 text-indigo-700" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {occupancyRate}%
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {t('dashboard.kpiOccupiedOf', { occupied: occupiedSpaces, total: totalCapacity })}
            </span>
          </div>
          <div className="mt-2 text-xs text-emerald-700 font-semibold font-mono tabular-nums">
            {t('dashboard.kpiFreeBeds', {
              free: totalFreeSpaces,
              rooms: residentialRooms.filter(r => r.freeSpaces > 0).length,
            })}
          </div>
        </div>

        <div
          onClick={() => setCurrentTab('requests')}
          className="bg-white rounded-xl p-5 border border-slate-200 hover:border-blue-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {dict.dashboard.kpiRequests}
            </span>
            <Wrench className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {requests.length}
            </span>
            <span className="text-xs text-slate-500">{dict.dashboard.kpiRequestsUnit}</span>
          </div>
          <div className="mt-2 text-xs font-mono tabular-nums">
            <span className="text-amber-700 font-semibold">
              {t('dashboard.kpiReqNew', { count: newRequests.length })}
            </span>
            <span className="mx-1.5 text-slate-300">·</span>
            <span className="text-blue-700">
              {t('dashboard.kpiReqProgress', { count: inProgressRequests.length })}
            </span>
            <span className="mx-1.5 text-slate-300">·</span>
            <span className="text-emerald-700">
              {t('dashboard.kpiReqDone', { count: doneRequests.length })}
            </span>
          </div>
        </div>

        <div
          onClick={() => setCurrentTab('billing')}
          className="bg-white rounded-xl p-5 border border-slate-200 hover:border-blue-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {dict.dashboard.kpiBilling}
            </span>
            <CreditCard className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {formatCurrencyTJS(totalPaidAmount, language)}
            </span>
          </div>
          <div className="mt-2 text-xs font-mono tabular-nums">
            {totalDebtAmount > 0 ? (
              <span className="text-red-700 font-semibold">
                {t('dashboard.kpiDebtLine', {
                  amount: formatCurrencyTJS(totalDebtAmount, language),
                  count: debtPayments.length,
                })}
              </span>
            ) : (
              <span className="text-emerald-700">{dict.dashboard.kpiNoDebt}</span>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row 1: Floor Occupancy Bar Chart & Financial Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-700" />
                <span>{dict.dashboard.floorChartTitle}</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {dict.dashboard.floorChartSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs self-start sm:self-auto">
              <button
                onClick={() => setChartBlockFilter('all')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                  chartBlockFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {dict.dashboard.allBlocks}
              </button>
              {activeBlocks.map(blk => (
                <button
                  key={blk.id}
                  onClick={() => setChartBlockFilter(blk.name)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                    chartBlockFilter === blk.name
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {blk.name}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 overflow-x-auto">
            <div className="min-w-[460px]">
              <div
                style={{ gridTemplateColumns: `repeat(${Math.max(1, floorBars.length)}, minmax(0, 1fr))` }}
                className="grid gap-3 items-end h-52 pt-6 px-2 border-b border-slate-200"
              >
                {floorBars.map(bar => {
                  const maxCap = Math.max(1, ...floorBars.map(b => b.capacity));
                  const totalHeightPct = Math.round((bar.capacity / maxCap) * 100);
                  const occHeightPct = bar.capacity > 0 ? Math.round((bar.occupied / bar.capacity) * 100) : 0;
                  const isHovered = hoveredFloorKey === bar.key;

                  return (
                    <div
                      key={bar.key}
                      onMouseEnter={() => setHoveredFloorKey(bar.key)}
                      onMouseLeave={() => setHoveredFloorKey(null)}
                      onClick={() => openFloorMapAt(bar.block, bar.floor)}
                      className="flex flex-col items-center h-full justify-end cursor-pointer group relative"
                    >
                      {isHovered && (
                        <div className="absolute -top-10 left-1/2 -translate-x-1/2 z-20 bg-slate-900 text-white text-[10px] font-mono px-2.5 py-1 rounded-md whitespace-nowrap shadow-lg pointer-events-none">
                          {bar.block}, {t('common.floorShort', { n: bar.floor })}: {bar.occupied}/{bar.capacity} ({bar.rate}%)
                        </div>
                      )}

                      <span className="text-[11px] font-mono font-bold text-slate-700 mb-1 tabular-nums">
                        {bar.rate}%
                      </span>

                      <div
                        style={{ height: `${Math.max(20, totalHeightPct * 0.72)}%` }}
                        className="w-full max-w-[44px] bg-emerald-100 border border-emerald-300 rounded-t-lg overflow-hidden flex flex-col justify-end transition-transform group-hover:scale-105"
                      >
                        <div
                          style={{ height: `${occHeightPct}%` }}
                          className="w-full bg-blue-700 group-hover:bg-blue-800 transition-colors"
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div
                style={{ gridTemplateColumns: `repeat(${Math.max(1, floorBars.length)}, minmax(0, 1fr))` }}
                className="grid gap-3 px-2 pt-2 text-center"
              >
                {floorBars.map(bar => (
                  <div key={bar.key} className="text-[11px]">
                    <div className="font-semibold text-slate-800">{bar.label}</div>
                    <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                      {bar.occupied}/{bar.capacity}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-blue-700 inline-block"></span>
                {t('dashboard.legendOccupied', { count: occupiedSpaces })}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-emerald-100 border border-emerald-300 inline-block"></span>
                {t('dashboard.legendFree', { count: totalFreeSpaces })}
              </span>
            </div>
            <span className="font-mono text-[11px]">
              {t('dashboard.totalBedsSummary', { rooms: residentialRooms.length, capacity: totalCapacity })}
            </span>
          </div>
        </div>

        {/* Financial Discipline SVG Donut */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 pb-3 border-b border-slate-100">
              {dict.dashboard.financeTitle}
            </h3>

            <div className="my-5 flex items-center justify-center relative">
              <svg width="144" height="144" viewBox="0 0 144 144" className="-rotate-90">
                <circle cx="72" cy="72" r={donutRadius} fill="none" stroke="#f1f5f9" strokeWidth="16" />
                <circle
                  cx="72"
                  cy="72"
                  r={donutRadius}
                  fill="none"
                  stroke="#059669"
                  strokeWidth="16"
                  strokeDasharray={`${paidDash} ${donutCirc}`}
                  strokeDashoffset={0}
                />
                <circle
                  cx="72"
                  cy="72"
                  r={donutRadius}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="16"
                  strokeDasharray={`${pendingDash} ${donutCirc}`}
                  strokeDashoffset={-paidDash}
                />
                <circle
                  cx="72"
                  cy="72"
                  r={donutRadius}
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth="16"
                  strokeDasharray={`${debtDash} ${donutCirc}`}
                  strokeDashoffset={-(paidDash + pendingDash)}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-bold font-mono text-slate-900 tabular-nums">
                  {Math.round(paidShare * 100)}%
                </span>
                <span className="text-[10px] text-slate-500">{dict.dashboard.paidLabel}</span>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-slate-100">
                <span className="flex items-center gap-2 text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block"></span>
                  {t('dashboard.financePaid', { count: paidPayments.length })}
                </span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {formatCurrencyTJS(totalPaidAmount, language)}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-100">
                <span className="flex items-center gap-2 text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 inline-block"></span>
                  {t('dashboard.financePending', { count: pendingPayments.length })}
                </span>
                <span className="font-mono font-bold text-amber-700 tabular-nums">
                  {formatCurrencyTJS(totalPendingAmount, language)}
                </span>
              </div>

              <div className="flex items-center justify-between py-1">
                <span className="flex items-center gap-2 text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block"></span>
                  {t('dashboard.financeDebt', { count: debtPayments.length })}
                </span>
                <span className="font-mono font-bold text-red-700 tabular-nums">
                  {formatCurrencyTJS(totalDebtAmount, language)}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={() => setIsDebtReportOpen(true)}
            className="mt-4 w-full py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
          >
            {dict.dashboard.buildDebtReport}
          </button>
        </div>
      </div>

      {/* Charts Row 2: Faculties/Courses & Service Requests Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <div className="flex flex-wrap items-center justify-between pb-3 border-b border-slate-100 gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              {t('dashboard.contingentTitle', { count: students.length })}
            </h3>

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
              <button
                onClick={() => setStudentChartTab('faculty')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  studentChartTab === 'faculty' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {dict.dashboard.byFaculty}
              </button>
              <button
                onClick={() => setStudentChartTab('course')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  studentChartTab === 'course' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {dict.dashboard.byCourse}
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {studentChartTab === 'faculty'
              ? Object.entries(facultyCounts)
                  .sort((a, b) => b[1] - a[1])
                  .map(([faculty, count]) => {
                    const percentage = Math.round((count / Math.max(1, students.length)) * 100);
                    return (
                      <div key={faculty} className="text-xs">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-slate-700 font-medium truncate max-w-[260px]" title={faculty}>
                            {faculty}
                          </span>
                          <span className="font-mono text-slate-700 font-semibold tabular-nums">
                            {count} {dict.common.personShort} ({percentage}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-blue-700 rounded-full" style={{ width: `${percentage}%` }}></div>
                        </div>
                      </div>
                    );
                  })
              : [1, 2, 3, 4].map(course => {
                  const count = courseCounts[course] || 0;
                  const percentage = Math.round((count / Math.max(1, students.length)) * 100);
                  return (
                    <div key={course} className="text-xs">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-slate-700 font-semibold">
                          {t('dashboard.courseFullLabel', { n: course })}
                        </span>
                        <span className="font-mono text-slate-700 font-semibold tabular-nums">
                          {count} {dict.common.personShort} ({percentage}%)
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 rounded-full"
                          style={{ width: `${percentage}%` }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                {t('dashboard.requestsChartTitle', { count: requests.length })}
              </h3>
              <button
                onClick={() => setCurrentTab('requests')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                {dict.dashboard.allRequestsLink}
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {requestStats.map(item => {
                const barWidth = Math.round((item.total / maxReqCount) * 100);
                const doneRatio = item.total > 0 ? Math.round((item.done / item.total) * 100) : 0;

                return (
                  <div key={item.category} className="text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-slate-800">
                        {translateRequestType(item.category)}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600">
                        <strong className="text-slate-900">{item.total}</strong>{' '}
                        {t('dashboard.reqStatMeta', { done: item.done, active: item.active })}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${barWidth}%` }}
                        className="h-full bg-amber-500 rounded-full overflow-hidden flex"
                      >
                        <div style={{ width: `${doneRatio}%` }} className="h-full bg-emerald-600"></div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-4 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block"></span>
              {t('dashboard.reqDoneLegend', { count: doneRequests.length })}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block"></span>
              {t('dashboard.reqActiveLegend', { count: newRequests.length + inProgressRequests.length })}
            </span>
          </div>
        </div>
      </div>

      {isOccupancyReportOpen && (
        <OccupancyReportModal
          blocks={activeBlocks}
          rooms={activeRooms}
          students={students}
          onClose={() => setIsOccupancyReportOpen(false)}
        />
      )}

      {isDebtReportOpen && (
        <BillingReportModal
          payments={debtPayments}
          title={dict.dashboard.debtModalTitle}
          subtitle={dict.dashboard.debtModalSubtitle}
          onClose={() => setIsDebtReportOpen(false)}
        />
      )}
    </div>
  );
};
