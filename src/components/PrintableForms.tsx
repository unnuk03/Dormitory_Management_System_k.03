/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Printer, X, FileText, FileCheck2 } from 'lucide-react';
import { Student, Room, Payment, DormitoryBlock } from '../types/dormitory';

const formatToday = () => {
  return new Date().toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

// =========================================================================
// 1. СПРАВКА О ПРОЖИВАНИИ В ОБЩЕЖИТИИ (для студента и коменданта)
// =========================================================================
export const CertificateModal: React.FC<{
  student: Student;
  room?: Room;
  commandantName?: string;
  onClose: () => void;
}> = ({ student, room, commandantName = 'Соколова А.В.', onClose }) => {
  const handlePrint = () => window.print();
  const regNumber = `СПР-2026-${String(student.id).padStart(4, '0')}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto print-modal-backdrop">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 my-8 print-modal-card">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 no-print">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-blue-700" />
            <span className="font-bold text-sm text-slate-900">
              Справка о проживании в студенческом общежитии
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Печать / Сохранить PDF</span>
            </button>
            <button
              onClick={onClose}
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
              МИНИСТЕРСТВО НАУКИ И ВЫСШЕГО ОБРАЗОВАНИЯ
            </div>
            <div className="text-sm font-bold text-slate-950">
              ИНСТИТУТ ИНФОРМАЦИОННЫХ ТЕХНОЛОГИЙ И ТЕЛЕКОММУНИКАЦИЙ
            </div>
            <div className="text-xs text-slate-600">
              Студенческое общежитие № 1 · Управление студгородком
            </div>
          </div>

          <div className="flex justify-between items-center text-xs font-mono text-slate-600">
            <span>Исх. № {regNumber}</span>
            <span>от {formatToday()} г.</span>
          </div>

          <div className="text-center pt-2">
            <h2 className="text-lg font-bold tracking-wider uppercase text-slate-950">
              СПРАВКА
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              о подтверждении факта проживания в студенческом общежитии
            </p>
          </div>

          <div className="text-sm leading-relaxed text-slate-800 space-y-3 text-justify">
            <p>
              Настоящая справка выдана студенту(ке) очной формы обучения{' '}
              <strong className="text-slate-950">{student.fullName}</strong>{' '}
              (документ, удостоверяющий личность: паспорт серии и номера{' '}
              <span className="font-mono font-semibold">{student.passportData}</span>),
              обучающемуся(ейся) на <strong className="font-mono">{student.course}</strong> курсе
              факультета «{student.faculty}», в том, что он(а) действительно зарегистрирован(а) и
              постоянно проживает в студенческом общежитии № 1 института.
            </p>
          </div>

          <div className="border border-slate-300 rounded-lg p-4 bg-slate-50/50 text-xs space-y-2">
            <div className="flex justify-between py-1 border-b border-slate-200">
              <span className="text-slate-600">Адрес размещения:</span>
              <span className="font-bold text-slate-900">
                {room ? `${room.block}, ${room.floor} этаж, комната № ${room.roomNumber}` : 'Ожидает распределения'}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-200">
              <span className="text-slate-600">Дата заселения по договору найма:</span>
              <span className="font-mono font-semibold text-slate-900">
                {student.settlementDate || '01.09.2026'} г.
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-200">
              <span className="text-slate-600">Текущий статус проживания:</span>
              <span className="font-bold text-slate-900">{student.status}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">Контактный телефон жильца:</span>
              <span className="font-mono text-slate-900">{student.contacts}</span>
            </div>
          </div>

          <p className="text-xs text-slate-600 italic">
            Справка выдана для предъявления по месту требования (в деканат факультета, органы регистрационного учета или по месту работы родителей).
          </p>

          <div className="pt-8 grid grid-cols-2 gap-8 text-xs items-end">
            <div>
              <div className="text-slate-600 mb-6">Комендант студенческого общежития № 1:</div>
              <div className="border-b border-slate-400 w-44"></div>
              <div className="text-[11px] text-slate-500 mt-1">{commandantName} / подпись</div>
            </div>

            <div className="flex justify-end">
              <div className="px-4 py-2 border-2 border-blue-800 text-blue-900 rounded-lg text-center font-bold tracking-wider text-[11px] uppercase">
                М.П. · СТУДГОРОДОК ИСУ<br />
                <span className="text-[9px] font-mono font-normal">ДОКУМЕНТ ПОДТВЕРЖДЕН</span>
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
              Сводный отчет по заселенности общежития
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Печать / Сохранить PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div id="printable-document" className="p-6 bg-white border border-slate-300 rounded-xl mt-4 text-slate-900 space-y-5">
          <div className="text-center pb-4 border-b-2 border-slate-900">
            <div className="text-xs font-bold uppercase text-slate-950">
              ИНСТИТУТ ИНФОРМАЦИОННЫХ ТЕХНОЛОГИЙ И ТЕЛЕКОММУНИКАЦИЙ
            </div>
            <div className="text-base font-bold mt-2 uppercase tracking-wide">
              СВОДНЫЙ ОТЧЕТ ПО ЗАСЕЛЕННОСТИ ЖИЛОГО ФОНДА ОБЩЕЖИТИЯ № 1
            </div>
            <div className="text-xs text-slate-500 mt-1 font-mono">
              Дата формирования: {formatToday()} г. · Всего студентов в реестре: {students.length} · В очереди: {pendingCount}
            </div>
          </div>

          <table className="w-full text-left text-xs border-collapse border border-slate-300">
            <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[11px]">
              <tr>
                <th className="py-2.5 px-3 border border-slate-300">Корпус</th>
                <th className="py-2.5 px-3 border border-slate-300">Этаж</th>
                <th className="py-2.5 px-3 border border-slate-300 text-right">Жилых комнат</th>
                <th className="py-2.5 px-3 border border-slate-300 text-right">Всего мест</th>
                <th className="py-2.5 px-3 border border-slate-300 text-right">Заселено</th>
                <th className="py-2.5 px-3 border border-slate-300 text-right">Свободно</th>
                <th className="py-2.5 px-3 border border-slate-300 text-right">Загрузка</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {rows.map((r, i) => (
                <tr key={i} className="hover:bg-slate-50">
                  <td className="py-2 px-3 border border-slate-300 font-sans font-semibold">{r.block}</td>
                  <td className="py-2 px-3 border border-slate-300">{r.floor} этаж</td>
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
                <td colSpan={2} className="py-2.5 px-3 border border-slate-300 font-sans">ИТОГО ПО ОБЩЕЖИТИЮ</td>
                <td className="py-2.5 px-3 border border-slate-300 text-right">{totalRooms}</td>
                <td className="py-2.5 px-3 border border-slate-300 text-right">{totalCapacity}</td>
                <td className="py-2.5 px-3 border border-slate-300 text-right">{totalOccupied}</td>
                <td className="py-2.5 px-3 border border-slate-300 text-right text-emerald-700">{totalFree}</td>
                <td className="py-2.5 px-3 border border-slate-300 text-right">{totalRate}%</td>
              </tr>
            </tfoot>
          </table>

          <p className="text-[11px] text-slate-500 italic">
            Примечание: 1-й этаж в каждом корпусе является служебным (вестибюль, кабинет коменданта у главного входа, кухня, прачечная, читальный зал, санузлы, техпомещение) и не содержит жилых комнат.
          </p>

          <div className="pt-6 grid grid-cols-2 gap-8 text-xs">
            <div>
              <div className="text-slate-600 mb-6">Комендант общежития:</div>
              <div className="border-b border-slate-400 w-44"></div>
              <div className="text-[10px] text-slate-400 mt-1">Соколова А.В. / подпись</div>
            </div>
            <div className="text-right flex flex-col items-end">
              <div className="text-slate-600 mb-6">Начальник управления студгородком:</div>
              <div className="border-b border-slate-400 w-44"></div>
              <div className="text-[10px] text-slate-400 mt-1">подпись / расшифровка</div>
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
              <span>Печать / Сохранить PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div id="printable-document" className="p-6 bg-white border border-slate-300 rounded-xl mt-4 text-slate-900 space-y-5">
          <div className="text-center pb-4 border-b-2 border-slate-900">
            <div className="text-xs font-bold uppercase text-slate-950">
              СТУДЕНЧЕСКОЕ ОБЩЕЖИТИЕ № 1 · БУХГАЛТЕРИЯ И КОМЕНДАТУРА
            </div>
            <div className="text-base font-bold mt-2 uppercase tracking-wide">{title}</div>
            {subtitle && <div className="text-xs text-slate-600 mt-1">{subtitle}</div>}
            <div className="text-xs text-slate-500 mt-1 font-mono">
              Дата выгрузки: {formatToday()} г. · Строк в ведомости: {payments.length}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs border border-slate-300 rounded-lg p-3 bg-slate-50/60 font-mono tabular-nums">
            <div>
              <div className="text-slate-500 font-sans">Всего по ведомости:</div>
              <div className="font-bold text-sm text-slate-900">{totalAmount.toLocaleString('ru-RU')} ₽</div>
            </div>
            <div>
              <div className="text-slate-500 font-sans">Оплачено:</div>
              <div className="font-bold text-sm text-emerald-700">{paidSum.toLocaleString('ru-RU')} ₽</div>
            </div>
            <div>
              <div className="text-slate-500 font-sans">Задолженность:</div>
              <div className="font-bold text-sm text-red-700">{debtSum.toLocaleString('ru-RU')} ₽</div>
            </div>
          </div>

          <table className="w-full text-left text-[11px] border-collapse border border-slate-300">
            <thead className="bg-slate-100 text-slate-700 font-bold uppercase">
              <tr>
                <th className="py-2 px-2.5 border border-slate-300">№ Квитанции</th>
                <th className="py-2 px-2.5 border border-slate-300">Студент</th>
                <th className="py-2 px-2.5 border border-slate-300">Комн.</th>
                <th className="py-2 px-2.5 border border-slate-300">Период</th>
                <th className="py-2 px-2.5 border border-slate-300 text-right">Сумма</th>
                <th className="py-2 px-2.5 border border-slate-300">Статус</th>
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
                    {p.amount.toLocaleString('ru-RU')} ₽
                  </td>
                  <td className="py-1.5 px-2.5 border border-slate-300">{p.status}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="pt-4 flex justify-between text-xs text-slate-600">
            <span>Ответственный: Комендант Соколова А.В.</span>
            <span>Подпись: __________________</span>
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
  const handlePrint = () => window.print();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto print-modal-backdrop">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full p-6 my-8 print-modal-card">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 no-print">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-700" />
            <span className="font-bold text-sm text-slate-900">
              Ведомость контингента студентов общежития ({students.length} чел.)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Печать / Сохранить PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div id="printable-document" className="p-6 bg-white border border-slate-300 rounded-xl mt-4 text-slate-900 space-y-5">
          <div className="text-center pb-4 border-b-2 border-slate-900">
            <div className="text-xs font-bold uppercase text-slate-950">
              СТУДЕНЧЕСКОЕ ОБЩЕЖИТИЕ № 1 · ОТДЕЛ ЗАСЕЛЕНИЯ
            </div>
            <div className="text-base font-bold mt-2 uppercase tracking-wide">
              РЕЕСТР СТУДЕНТОВ ОБЩЕЖИТИЯ
            </div>
            <div className="text-xs text-slate-600 mt-1">
              Выборка: {filterSummary} · Всего записей: {students.length} · от {formatToday()} г.
            </div>
          </div>

          <table className="w-full text-left text-[11px] border-collapse border border-slate-300">
            <thead className="bg-slate-100 text-slate-700 font-bold uppercase">
              <tr>
                <th className="py-2 px-2 border border-slate-300">№</th>
                <th className="py-2 px-2 border border-slate-300">ФИО студента</th>
                <th className="py-2 px-2 border border-slate-300">Факультет / Курс</th>
                <th className="py-2 px-2 border border-slate-300">Комната</th>
                <th className="py-2 px-2 border border-slate-300">Контакты</th>
                <th className="py-2 px-2 border border-slate-300">Статус</th>
              </tr>
            </thead>
            <tbody>
              {students.map((st, idx) => {
                const room = rooms.find(r => r.id === st.roomId);
                return (
                  <tr key={st.id}>
                    <td className="py-1.5 px-2 border border-slate-300 font-mono text-slate-500">{idx + 1}</td>
                    <td className="py-1.5 px-2 border border-slate-300 font-medium">{st.fullName}</td>
                    <td className="py-1.5 px-2 border border-slate-300">{st.faculty} ({st.course} к.)</td>
                    <td className="py-1.5 px-2 border border-slate-300 font-mono">
                      {room ? `${room.roomNumber} (${room.block})` : '—'}
                    </td>
                    <td className="py-1.5 px-2 border border-slate-300 font-mono">{st.contacts}</td>
                    <td className="py-1.5 px-2 border border-slate-300">{st.status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="pt-4 flex justify-between text-xs text-slate-600">
            <span>Сформировано в ИСУ общежития</span>
            <span>Комендант Соколова А.В.: __________________</span>
          </div>
        </div>
      </div>
    </div>
  );
};
