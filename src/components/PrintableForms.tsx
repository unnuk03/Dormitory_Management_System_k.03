/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Printer, X, FileText, FileCheck2 } from 'lucide-react';
import { Student, Room, Payment, DormitoryBlock } from '../types/dormitory';
import { useLanguage } from '../i18n/LanguageContext';
import { formatCurrencyTJS } from '../utils/currency';

const formatToday = (language: 'ru' | 'tj') => {
  try {
    return new Date().toLocaleDateString(language === 'tj' ? 'tg-TJ' : 'ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return new Date().toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }
};

// =========================================================================
// 1. СПРАВКА О ПРОЖИВАНИИ В ОБЩЕЖИТИИ
// =========================================================================
export const CertificateModal: React.FC<{
  student: Student;
  room?: Room;
  commandantName?: string;
  onClose: () => void;
}> = ({ student, room, commandantName, onClose }) => {
  const { dict, t, language, translateStudentStatus } = useLanguage();
  const handlePrint = () => window.print();
  const regNumber = `СПР-2026-${String(student.id).padStart(4, '0')}`;
  const effectiveCommandant = commandantName || dict.common.commandantShort;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto print-modal-backdrop">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 my-8 print-modal-card">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 no-print">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-blue-700" />
            <span className="font-bold text-sm text-slate-900">
              {dict.prints.certModalTitle}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>{dict.common.printSavePdf}</span>
            </button>
            <button
              onClick={onClose}
              aria-label={dict.common.closeWindow}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div id="printable-document" className="p-8 bg-white border border-slate-300 rounded-xl mt-4 text-slate-900 space-y-6">
          {/* Official Header */}
          <div className="text-center pb-4 border-b-2 border-slate-900 space-y-1">
            <div className="text-[11px] uppercase tracking-widest text-slate-600">
              {dict.common.ministryLine}
            </div>
            <div className="text-sm font-bold text-slate-950">
              {dict.common.instituteFull}
            </div>
            <div className="text-xs text-slate-600">
              {dict.common.dormitoryCampus}
            </div>
          </div>

          <div className="flex justify-between items-center text-xs font-mono text-slate-600">
            <span>{t('common.roomPrefix', { number: regNumber })}</span>
            <span>{t('common.fromDate', { date: formatToday(language) })}</span>
          </div>

          <div className="text-center pt-2">
            <h2 className="text-lg font-bold tracking-wider uppercase text-slate-950">
              {dict.prints.certHeading}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {dict.prints.certSubheading}
            </p>
          </div>

          <div className="text-sm leading-relaxed text-slate-800 space-y-3 text-justify">
            <p>
              {dict.prints.certBodyPart1}{' '}
              <strong className="text-slate-950">{student.fullName}</strong>{' '}
              {dict.prints.certBodyPart2}{' '}
              <span className="font-mono font-semibold">{student.passportData}</span>
              {dict.prints.certBodyPart3} <strong className="font-mono">{student.course}</strong>{' '}
              {dict.prints.certBodyPart4} «{student.faculty}»
              {dict.prints.certBodyPart5}
            </p>
          </div>

          <div className="border border-slate-300 rounded-lg p-4 bg-slate-50/50 text-xs space-y-2">
            <div className="flex justify-between py-1 border-b border-slate-200 gap-3">
              <span className="text-slate-600">{dict.prints.certAddress}</span>
              <span className="font-bold text-slate-900 text-right">
                {room
                  ? `${room.block}, ${t('common.floorFull', { n: room.floor })}, ${t('common.roomFull', { number: room.roomNumber })}`
                  : dict.prints.certAwaiting}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-200">
              <span className="text-slate-600">{dict.prints.certSettlementDate}</span>
              <span className="font-mono font-semibold text-slate-900">
                {student.settlementDate || '01.09.2026'} {dict.common.yearSuffix}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-200">
              <span className="text-slate-600">{dict.prints.certStatus}</span>
              <span className="font-bold text-slate-900">{translateStudentStatus(student.status)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">{dict.prints.certPhone}</span>
              <span className="font-mono text-slate-900">{student.contacts}</span>
            </div>
          </div>

          <p className="text-xs text-slate-600 italic">
            {dict.prints.certFooterNote}
          </p>

          <div className="pt-8 grid grid-cols-2 gap-8 text-xs items-end">
            <div>
              <div className="text-slate-600 mb-6">{dict.prints.certSignTitle}</div>
              <div className="border-b border-slate-400 w-44"></div>
              <div className="text-[11px] text-slate-500 mt-1">{effectiveCommandant} / {dict.common.signatureLabel}</div>
            </div>

            <div className="flex justify-end">
              <div className="px-4 py-2 border-2 border-blue-800 text-blue-900 rounded-lg text-center font-bold tracking-wider text-[11px] uppercase">
                {dict.prints.certStampMain}<br />
                <span className="text-[9px] font-mono font-normal">{dict.prints.certStampSub}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 2. СВОДНЫЙ ОТЧЕТ ПО ЗАСЕЛЕННОСТИ НОМЕРНОГО ФОНДА (по корпусам и этажам 2–N)
// =========================================================================
export const OccupancyReportModal: React.FC<{
  blocks?: DormitoryBlock[];
  rooms: Room[];
  students: Student[];
  onClose: () => void;
}> = ({ blocks, rooms, students, onClose }) => {
  const { dict, t, language } = useLanguage();
  const handlePrint = () => window.print();
  const residentialRooms = rooms.filter(r => !r.isArchived && !r.isServiceRoom && r.floor >= 2);

  const blockEntries: Array<{ name: string; floorsCount: number }> =
    blocks && blocks.length > 0
      ? blocks.filter(b => b.isActive).map(b => ({ name: b.name, floorsCount: b.floorsCount }))
      : Array.from(new Set(residentialRooms.map(r => r.block))).map(name => ({
          name,
          floorsCount: Math.max(2, ...residentialRooms.filter(r => r.block === name).map(r => r.floor)),
        }));

  const rows: Array<{
    block: string;
    floor: number;
    roomCount: number;
    capacity: number;
    occupied: number;
    free: number;
    rate: number;
  }> = [];

  for (const blk of blockEntries) {
    for (let floor = 2; floor <= blk.floorsCount; floor++) {
      const floorRooms = residentialRooms.filter(r => r.block === blk.name && r.floor === floor);
      const capacity = floorRooms.reduce((s, r) => s + r.capacity, 0);
      const free = floorRooms.reduce((s, r) => s + r.freeSpaces, 0);
      const occupied = capacity - free;
      rows.push({
        block: blk.name,
        floor,
        roomCount: floorRooms.length,
        capacity,
        occupied,
        free,
        rate: capacity > 0 ? Math.round((occupied / capacity) * 100) : 0,
      });
    }
  }

  const totalRooms = residentialRooms.length;
  const totalCapacity = residentialRooms.reduce((s, r) => s + r.capacity, 0);
  const totalFree = residentialRooms.reduce((s, r) => s + r.freeSpaces, 0);
  const totalOccupied = totalCapacity - totalFree;
  const totalRate = totalCapacity > 0 ? Math.round((totalOccupied / totalCapacity) * 100) : 0;

  const pendingCount = students.filter(s => s.status === 'Ожидает заселения').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto print-modal-backdrop">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full p-6 my-8 print-modal-card">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 no-print">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-700" />
            <span className="font-bold text-sm text-slate-900">
              {dict.prints.occModalTitle}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>{dict.common.printSavePdf}</span>
            </button>
            <button
              onClick={onClose}
              aria-label={dict.common.closeWindow}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div id="printable-document" className="p-6 bg-white border border-slate-300 rounded-xl mt-4 text-slate-900 space-y-5">
          <div className="text-center pb-4 border-b-2 border-slate-900">
            <div className="text-xs font-bold uppercase text-slate-950">
              {dict.common.instituteFull}
            </div>
            <div className="text-base font-bold mt-2 uppercase tracking-wide">
              {dict.prints.occHeading}
            </div>
            <div className="text-xs text-slate-500 mt-1 font-mono">
              {t('prints.occMeta', { date: formatToday(language), total: students.length, pending: pendingCount })}
            </div>
          </div>

          <table className="w-full text-left text-xs border-collapse border border-slate-300">
            <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[11px]">
              <tr>
                <th className="py-2.5 px-3 border border-slate-300">{dict.prints.occColBlock}</th>
                <th className="py-2.5 px-3 border border-slate-300">{dict.prints.occColFloor}</th>
                <th className="py-2.5 px-3 border border-slate-300 text-right">{dict.prints.occColRooms}</th>
                <th className="py-2.5 px-3 border border-slate-300 text-right">{dict.prints.occColCap}</th>
                <th className="py-2.5 px-3 border border-slate-300 text-right">{dict.prints.occColOcc}</th>
                <th className="py-2.5 px-3 border border-slate-300 text-right">{dict.prints.occColFree}</th>
                <th className="py-2.5 px-3 border border-slate-300 text-right">{dict.prints.occColRate}</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {rows.map((r, i) => (
                <tr key={i} className="hover:bg-slate-50">
                  <td className="py-2 px-3 border border-slate-300 font-sans font-semibold">{r.block}</td>
                  <td className="py-2 px-3 border border-slate-300">{t('common.floorFull', { n: r.floor })}</td>
                  <td className="py-2 px-3 border border-slate-300 text-right">{r.roomCount}</td>
                  <td className="py-2 px-3 border border-slate-300 text-right">{r.capacity}</td>
                  <td className="py-2 px-3 border border-slate-300 text-right font-bold">{r.occupied}</td>
                  <td className="py-2 px-3 border border-slate-300 text-right text-emerald-700 font-bold">{r.free}</td>
                  <td className="py-2 px-3 border border-slate-300 text-right">{r.rate}%</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-100 font-bold font-mono tabular-nums">
              <tr>
                <td colSpan={2} className="py-2.5 px-3 border border-slate-300 font-sans">{dict.prints.occTotalRow}</td>
                <td className="py-2.5 px-3 border border-slate-300 text-right">{totalRooms}</td>
                <td className="py-2.5 px-3 border border-slate-300 text-right">{totalCapacity}</td>
                <td className="py-2.5 px-3 border border-slate-300 text-right">{totalOccupied}</td>
                <td className="py-2.5 px-3 border border-slate-300 text-right text-emerald-700">{totalFree}</td>
                <td className="py-2.5 px-3 border border-slate-300 text-right">{totalRate}%</td>
              </tr>
            </tfoot>
          </table>

          <p className="text-[11px] text-slate-500 italic">
            {dict.prints.occFootnote}
          </p>

          <div className="pt-6 grid grid-cols-2 gap-8 text-xs">
            <div>
              <div className="text-slate-600 mb-6">{dict.prints.occSignLeft}</div>
              <div className="border-b border-slate-400 w-44"></div>
              <div className="text-[10px] text-slate-400 mt-1">{dict.common.commandantShort} / {dict.common.signatureLabel}</div>
            </div>
            <div className="text-right flex flex-col items-end">
              <div className="text-slate-600 mb-6">{dict.prints.occSignRight}</div>
              <div className="border-b border-slate-400 w-44"></div>
              <div className="text-[10px] text-slate-400 mt-1">{dict.common.signatureFull}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 3. ФИНАНСОВАЯ ВЕДОМОСТЬ / СПИСОК ЗАДОЛЖЕННОСТЕЙ (печать)
// =========================================================================
export const BillingReportModal: React.FC<{
  payments: Payment[];
  title: string;
  subtitle?: string;
  onClose: () => void;
}> = ({ payments, title, subtitle, onClose }) => {
  const { dict, t, language, translatePaymentStatus } = useLanguage();
  const handlePrint = () => window.print();
  const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);
  const paidSum = payments.filter(p => p.status === 'Оплачено').reduce((s, p) => s + p.amount, 0);
  const debtSum = payments.filter(p => p.status === 'Задолженность').reduce((s, p) => s + p.amount, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto print-modal-backdrop">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full p-6 my-8 print-modal-card">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 no-print">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-700" />
            <span className="font-bold text-sm text-slate-900">{title}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>{dict.common.printSavePdf}</span>
            </button>
            <button
              onClick={onClose}
              aria-label={dict.common.closeWindow}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div id="printable-document" className="p-6 bg-white border border-slate-300 rounded-xl mt-4 text-slate-900 space-y-5">
          <div className="text-center pb-4 border-b-2 border-slate-900">
            <div className="text-xs font-bold uppercase text-slate-950">
              {dict.prints.billHeaderLine}
            </div>
            <div className="text-base font-bold mt-2 uppercase tracking-wide">{title}</div>
            {subtitle && <div className="text-xs text-slate-600 mt-1">{subtitle}</div>}
            <div className="text-xs text-slate-500 mt-1 font-mono">
              {t('prints.billMeta', { date: formatToday(language), count: payments.length })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs border border-slate-300 rounded-lg p-3 bg-slate-50/60 font-mono tabular-nums">
            <div>
              <div className="text-slate-500 font-sans">{dict.prints.billTotal}</div>
              <div className="font-bold text-sm text-slate-900">{formatCurrencyTJS(totalAmount, language)}</div>
            </div>
            <div>
              <div className="text-slate-500 font-sans">{dict.prints.billPaid}</div>
              <div className="font-bold text-sm text-emerald-700">{formatCurrencyTJS(paidSum, language)}</div>
            </div>
            <div>
              <div className="text-slate-500 font-sans">{dict.prints.billDebt}</div>
              <div className="font-bold text-sm text-red-700">{formatCurrencyTJS(debtSum, language)}</div>
            </div>
          </div>

          <table className="w-full text-left text-[11px] border-collapse border border-slate-300">
            <thead className="bg-slate-100 text-slate-700 font-bold uppercase">
              <tr>
                <th className="py-2 px-2.5 border border-slate-300">{dict.prints.billColReceipt}</th>
                <th className="py-2 px-2.5 border border-slate-300">{dict.prints.billColStudent}</th>
                <th className="py-2 px-2.5 border border-slate-300">{dict.prints.billColRoom}</th>
                <th className="py-2 px-2.5 border border-slate-300">{dict.prints.billColPeriod}</th>
                <th className="py-2 px-2.5 border border-slate-300 text-right">{dict.prints.billColAmount}</th>
                <th className="py-2 px-2.5 border border-slate-300">{dict.prints.billColStatus}</th>
              </tr>
            </thead>
            <tbody>
              {payments.map(p => (
                <tr key={p.id}>
                  <td className="py-1.5 px-2.5 border border-slate-300 font-mono">{p.receiptNumber}</td>
                  <td className="py-1.5 px-2.5 border border-slate-300 font-medium">{p.studentName}</td>
                  <td className="py-1.5 px-2.5 border border-slate-300 font-mono">{p.roomNumber}</td>
                  <td className="py-1.5 px-2.5 border border-slate-300">{p.period}</td>
                  <td className="py-1.5 px-2.5 border border-slate-300 text-right font-mono tabular-nums font-semibold">
                    {formatCurrencyTJS(p.amount, language)}
                  </td>
                  <td className="py-1.5 px-2.5 border border-slate-300">{translatePaymentStatus(p.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="pt-4 flex justify-between text-xs text-slate-600">
            <span>{dict.prints.billResponsible}</span>
            <span>{dict.prints.billSign}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 4. ПЕЧАТНЫЙ РЕЕСТР СТУДЕНТОВ (по текущему фильтру)
// =========================================================================
export const StudentsRegistryReportModal: React.FC<{
  students: Student[];
  rooms: Room[];
  filterSummary: string;
  onClose: () => void;
}> = ({ students, rooms, filterSummary, onClose }) => {
  const { dict, t, language, translateStudentStatus } = useLanguage();
  const handlePrint = () => window.print();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto print-modal-backdrop">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full p-6 my-8 print-modal-card">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 no-print">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-700" />
            <span className="font-bold text-sm text-slate-900">
              {t('prints.regModalTitle', { count: students.length })}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>{dict.common.printSavePdf}</span>
            </button>
            <button
              onClick={onClose}
              aria-label={dict.common.closeWindow}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div id="printable-document" className="p-6 bg-white border border-slate-300 rounded-xl mt-4 text-slate-900 space-y-5">
          <div className="text-center pb-4 border-b-2 border-slate-900">
            <div className="text-xs font-bold uppercase text-slate-950">
              {dict.prints.regHeaderLine}
            </div>
            <div className="text-base font-bold mt-2 uppercase tracking-wide">
              {dict.prints.regHeading}
            </div>
            <div className="text-xs text-slate-600 mt-1">
              {t('prints.regMeta', { filter: filterSummary, count: students.length, date: formatToday(language) })}
            </div>
          </div>

          <table className="w-full text-left text-[11px] border-collapse border border-slate-300">
            <thead className="bg-slate-100 text-slate-700 font-bold uppercase">
              <tr>
                <th className="py-2 px-2 border border-slate-300">{dict.prints.regColNum}</th>
                <th className="py-2 px-2 border border-slate-300">{dict.prints.regColName}</th>
                <th className="py-2 px-2 border border-slate-300">{dict.prints.regColFaculty}</th>
                <th className="py-2 px-2 border border-slate-300">{dict.prints.regColRoom}</th>
                <th className="py-2 px-2 border border-slate-300">{dict.prints.regColContacts}</th>
                <th className="py-2 px-2 border border-slate-300">{dict.prints.regColStatus}</th>
              </tr>
            </thead>
            <tbody>
              {students.map((st, idx) => {
                const room = rooms.find(r => r.id === st.roomId);
                return (
                  <tr key={st.id}>
                    <td className="py-1.5 px-2 border border-slate-300 font-mono text-slate-500">{idx + 1}</td>
                    <td className="py-1.5 px-2 border border-slate-300 font-medium">{st.fullName}</td>
                    <td className="py-1.5 px-2 border border-slate-300">
                      {st.faculty} ({t('common.courseShort', { n: st.course })})
                    </td>
                    <td className="py-1.5 px-2 border border-slate-300 font-mono">
                      {room ? `${room.roomNumber} (${room.block})` : '—'}
                    </td>
                    <td className="py-1.5 px-2 border border-slate-300 font-mono">{st.contacts}</td>
                    <td className="py-1.5 px-2 border border-slate-300">{translateStudentStatus(st.status)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="pt-4 flex justify-between text-xs text-slate-600">
            <span>{dict.prints.regFooterLeft}</span>
            <span>{dict.prints.regFooterRight}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
