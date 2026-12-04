/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  CreditCard, 
  Plus, 
  Search, 
  Filter, 
  Printer, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  X, 
  Download,
  Building,
  FileCheck2,
  Calendar
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { Payment, PaymentStatus } from '../types/dormitory';

export const BillingManager: React.FC = () => {
  const { 
    payments, 
    students, 
    rooms, 
    addPayment, 
    updatePaymentStatus, 
    activeRole,
    currentUser
  } = useDormitory();

  const isStudent = activeRole === 'Студент';
  const studentProfile = isStudent 
    ? (students.find(s => s.id === currentUser.studentId) || students[0]) 
    : null;

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [viewingReceipt, setViewingReceipt] = useState<Payment | null>(null);

  // Form state
  const [selectedStudentId, setSelectedStudentId] = useState<number | ''>('');
  const [amount, setAmount] = useState<number>(3500);
  const [period, setPeriod] = useState<string>('Октябрь 2026');
  const [status, setStatus] = useState<PaymentStatus>('Оплачено');
  const [paymentMethod, setPaymentMethod] = useState<Payment['paymentMethod']>('Онлайн');

  // Source list: if student, ONLY their own payments
  const sourcePayments = isStudent && studentProfile
    ? payments.filter(p => p.studentId === studentProfile.id)
    : payments;

  const filteredPayments = sourcePayments.filter(p => {
    const matchesSearch = 
      p.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.receiptNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.period.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalCollected = sourcePayments
    .filter(p => p.status === 'Оплачено')
    .reduce((sum, p) => sum + p.amount, 0);

  const totalArrears = sourcePayments
    .filter(p => p.status === 'Задолженность')
    .reduce((sum, p) => sum + p.amount, 0);

  const handleCreatePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) {
      alert('Выберите студента');
      return;
    }

    const student = students.find(s => s.id === Number(selectedStudentId));
    if (!student) return;

    const room = rooms.find(r => r.id === student.roomId);
    const roomNumber = room ? room.roomNumber : 'Не назначена';

    addPayment({
      studentId: student.id,
      studentName: student.fullName,
      roomNumber,
      amount: Number(amount),
      period,
      date: new Date().toISOString().split('T')[0],
      status,
      paymentMethod,
    });

    setIsAddModalOpen(false);
    setSelectedStudentId('');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            {isStudent ? 'Мои счета и квитанции' : 'Учет оплат и квитанции'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isStudent 
              ? 'История начислений за проживание в общежитии, оплаченные счета и печать квитанций' 
              : 'Контроль расчетов за проживание в общежитии, формирование квитанций и учет задолженностей'}
          </p>
        </div>

        {!isStudent && (
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Принять оплату / Начислить</span>
          </button>
        )}
      </div>

      {/* KPI Overview Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            {isStudent ? 'Оплачено мной' : 'Всего оплачено'}
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-600 mt-1">
            {totalCollected.toLocaleString('ru-RU')} ₽
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            {sourcePayments.filter(p => p.status === 'Оплачено').length} закрытых квитанций
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            {isStudent ? 'Моя задолженность' : 'Общая задолженность'}
          </div>
          <div className={`text-2xl font-bold font-mono mt-1 ${totalArrears > 0 ? 'text-red-600' : 'text-slate-700'}`}>
            {totalArrears.toLocaleString('ru-RU')} ₽
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            {sourcePayments.filter(p => p.status === 'Задолженность').length} неоплаченных счетов
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Базовый тариф</div>
          <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
            3 500 ₽ <span className="text-xs font-normal text-slate-500">/ мес</span>
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Включает коммунальные услуги и интернет
          </div>
        </div>
      </div>

      {/* Filters and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Поиск по ФИО студента, номеру квитанции, комнате, периоду..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none"
            />
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700 font-medium"
            >
              <option value="all">Все статусы оплат</option>
              <option value="Оплачено">Только оплаченные</option>
              <option value="Ожидает оплаты">Ожидающие оплаты</option>
              <option value="Задолженность">Задолженности</option>
            </select>
          </div>

        </div>
      </div>

      {/* Payments Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4">№ Квитанции</th>
                <th className="py-3 px-4">Студент / Жилец</th>
                <th className="py-3 px-4">Комната</th>
                <th className="py-3 px-4">Период</th>
                <th className="py-3 px-4">Сумма</th>
                <th className="py-3 px-4">Дата</th>
                <th className="py-3 px-4">Способ</th>
                <th className="py-3 px-4">Статус</th>
                <th className="py-3 px-4 text-right">Квитанция</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    Платежных документов не найдено.
                  </td>
                </tr>
              ) : (
                filteredPayments.map(payment => {
                  const isPaid = payment.status === 'Оплачено';
                  const isDebt = payment.status === 'Задолженность';

                  return (
                    <tr key={payment.id} className="hover:bg-slate-50/80 transition-colors">
                      
                      <td className="py-3.5 px-4 font-mono font-bold text-blue-700">
                        {payment.receiptNumber}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{payment.studentName}</div>
                        <div className="text-[10px] text-slate-400">ID жильца: {payment.studentId}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                          № {payment.roomNumber}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-medium text-slate-800">
                        {payment.period}
                      </td>

                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 tabular-nums">
                        {payment.amount.toLocaleString('ru-RU')} ₽
                      </td>

                      <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">
                        {payment.date}
                      </td>

                      <td className="py-3.5 px-4 text-slate-600">
                        {payment.paymentMethod || '—'}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          isPaid
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : isDebt
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            isPaid ? 'bg-emerald-500' : isDebt ? 'bg-red-500' : 'bg-amber-500'
                          }`}></span>
                          {payment.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setViewingReceipt(payment)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5 text-blue-600" />
                            <span>Печать</span>
                          </button>

                          {activeRole !== 'Студент' && !isPaid && (
                            <button
                              onClick={() => updatePaymentStatus(payment.id, 'Оплачено', 'Касса вуза')}
                              className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs transition-colors"
                            >
                              Оплатить
                            </button>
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

      {/* Modal: Create Payment Document */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                Формирование счета на оплату
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePayment} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Студент (плательщик) *</label>
                <select
                  required
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(Number(e.target.value))}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-medium"
                >
                  <option value="">-- Выберите студента --</option>
                  {students.map(s => {
                    const r = rooms.find(room => room.id === s.roomId);
                    return (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({r ? `комн. ${r.roomNumber}` : 'без комнаты'})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Сумма к оплате (₽) *</label>
                  <input
                    type="number"
                    required
                    min={100}
                    step={100}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-bold text-slate-900 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Период оплаты</label>
                  <input
                    type="text"
                    required
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Статус платежа</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-semibold"
                  >
                    <option value="Оплачено">Оплачено</option>
                    <option value="Ожидает оплаты">Ожидает оплаты</option>
                    <option value="Задолженность">Задолженность</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Способ оплаты</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-medium"
                  >
                    <option value="Онлайн">Онлайн (банковская карта)</option>
                    <option value="Банковский перевод">Банковский перевод</option>
                    <option value="Касса вуза">Касса института</option>
                  </select>
                </div>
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
                  Сформировать счет
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Official Printable Receipt Preview Modal */}
      {viewingReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 animate-in fade-in zoom-in-95 duration-150 my-8">
            
            {/* Modal Controls Bar */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 no-print">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-blue-700" />
                <span className="font-bold text-sm text-slate-900">
                  Официальная квитанция на оплату услуг общежития
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  <span>Печать квитанции</span>
                </button>
                <button
                  onClick={() => setViewingReceipt(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Document Body */}
            <div id="printable-receipt" className="p-6 bg-white border border-slate-300 rounded-xl mt-4 font-serif text-slate-900 space-y-5">
              
              {/* Receipt Header */}
              <div className="text-center pb-4 border-b-2 border-slate-900">
                <div className="text-[11px] uppercase tracking-widest text-slate-600 font-sans">
                  МИНИСТЕРСТВО НАУКИ И ВЫСШЕГО ОБРАЗОВАНИЯ РОССИЙСКОЙ ФЕДЕРАЦИИ
                </div>
                <div className="text-sm font-bold mt-1 text-slate-950 font-sans">
                  ИНСТИТУТ ИНФОРМАЦИОННЫХ ТЕХНОЛОГИЙ И ТЕЛЕКОММУНИКАЦИЙ
                </div>
                <div className="text-xs text-slate-600 font-sans">
                  Студенческое общежитие № 1 · г. Москва, Университетский проспект, д. 7
                </div>
                <div className="text-base font-bold uppercase tracking-wider text-slate-900 mt-4 font-sans">
                  КВИТАНЦИЯ № {viewingReceipt.receiptNumber}
                </div>
                <div className="text-xs text-slate-500 font-sans">
                  от {viewingReceipt.date} г.
                </div>
              </div>

              {/* Data Table */}
              <div className="space-y-2 text-xs font-sans">
                <div className="flex justify-between py-1.5 border-b border-slate-200">
                  <span className="text-slate-600">Плательщик (студент):</span>
                  <span className="font-bold text-slate-900">{viewingReceipt.studentName}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-200">
                  <span className="text-slate-600">Назначенная комната:</span>
                  <span className="font-semibold text-slate-900">Комната № {viewingReceipt.roomNumber}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-200">
                  <span className="text-slate-600">Назначение платежа:</span>
                  <span className="text-slate-900">Проживание и коммунальные услуги ({viewingReceipt.period})</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-200">
                  <span className="text-slate-600">Способ оплаты:</span>
                  <span className="text-slate-900">{viewingReceipt.paymentMethod || 'Онлайн-платеж'}</span>
                </div>
                <div className="flex justify-between py-2 border-b-2 border-slate-900 text-sm">
                  <span className="font-bold text-slate-900">ИТОГО К ОПЛАТЕ:</span>
                  <span className="font-mono font-bold text-slate-950">
                    {viewingReceipt.amount.toLocaleString('ru-RU')},00 руб.
                  </span>
                </div>
              </div>

              {/* Stamp and Signatures */}
              <div className="pt-6 grid grid-cols-2 gap-6 text-xs font-sans">
                <div>
                  <div className="text-slate-500 mb-8">Плательщик (подпись жильца):</div>
                  <div className="border-b border-slate-400 w-36"></div>
                  <div className="text-[10px] text-slate-400 mt-1">подпись / расшифровка</div>
                </div>

                <div className="text-right flex flex-col items-end">
                  <div className="text-slate-500 mb-8">Комендант / Бухгалтерия общежития:</div>
                  <div className="border-b border-slate-400 w-44"></div>
                  <div className="text-[10px] text-slate-400 mt-1">Соколова А.В. / подпись</div>
                  
                  {/* Digital Stamp Seal */}
                  <div className="mt-4 px-3 py-1.5 border-2 border-emerald-600 text-emerald-700 rounded-lg text-center font-bold tracking-widest text-[11px] uppercase">
                    ✓ {viewingReceipt.status === 'Оплачено' ? 'ОПЛАЧЕНО ПОЛНОСТЬЮ' : 'К ОПЛАТЕ'}
                  </div>
                </div>
              </div>

            </div>

          </div>
        </div>
      )}

    </div>
  );
};
