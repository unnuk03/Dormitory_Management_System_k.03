/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Printer, 
  X, 
  Download,
  FileCheck2,
  FileText
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { useLanguage } from '../i18n/LanguageContext';
import {
  DEFAULT_MONTHLY_TARIFF_TJS,
  formatCurrencyReceiptTJS,
  formatCurrencyTJS,
} from '../utils/currency';
import { Payment, PaymentStatus } from '../types/dormitory';
import { Pagination } from './Pagination';
import { BillingReportModal } from './PrintableForms';

export const BillingManager: React.FC = () => {
  const {
    payments,
    students,
    rooms,
    addPayment,
    updatePaymentStatus,
    generateMonthlyBills,
    activeRole,
    currentUser,
    showToast
  } = useDormitory();
  const {
    dict,
    t,
    language,
    translatePaymentStatus,
    translatePaymentMethod,
  } = useLanguage();

  const isStudent = activeRole === 'Студент';
  const studentProfile = isStudent && currentUser.studentId != null
    ? (students.find(s => s.id === currentUser.studentId) || null)
    : null;

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('all');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkPeriod, setBulkPeriod] = useState('Ноябрь 2026');
  const [bulkAmount, setBulkAmount] = useState<number>(DEFAULT_MONTHLY_TARIFF_TJS);
  const [viewingReceipt, setViewingReceipt] = useState<Payment | null>(null);
  const [reportMode, setReportMode] = useState<'all' | 'debtors' | null>(null);

  // Form state
  const [selectedStudentId, setSelectedStudentId] = useState<number | ''>('');
  const [amount, setAmount] = useState<number>(DEFAULT_MONTHLY_TARIFF_TJS);
  const [period, setPeriod] = useState<string>('Октябрь 2026');
  const [status, setStatus] = useState<PaymentStatus>('Оплачено');
  const [paymentMethod, setPaymentMethod] = useState<Payment['paymentMethod']>('Онлайн');

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, periodFilter]);

  // Source list: if student, ONLY their own payments
  const sourcePayments = useMemo(() => {
    if (isStudent) {
      return studentProfile ? payments.filter(p => p.studentId === studentProfile.id) : [];
    }
    return payments;
  }, [isStudent, studentProfile, payments]);

  const filteredPayments = useMemo(() => {
    return sourcePayments.filter(p => {
      const matchesSearch = 
        p.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.receiptNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.period.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      const matchesPeriod = periodFilter === 'all' || p.period === periodFilter;
      return matchesSearch && matchesStatus && matchesPeriod;
    });
  }, [sourcePayments, searchQuery, statusFilter, periodFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredPayments.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedPayments = filteredPayments.slice((safePage - 1) * pageSize, safePage * pageSize);

  const totalCollected = sourcePayments
    .filter(p => p.status === 'Оплачено')
    .reduce((sum, p) => sum + p.amount, 0);

  const totalArrears = sourcePayments
    .filter(p => p.status === 'Задолженность')
    .reduce((sum, p) => sum + p.amount, 0);

  const debtorsPayments = sourcePayments.filter(p => p.status === 'Задолженность');

  const availablePeriods = useMemo(() => {
    return Array.from(new Set(sourcePayments.map(p => p.period)));
  }, [sourcePayments]);

  const handleCreatePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) {
      showToast('Выберите студента для формирования квитанции', 'error');
      return;
    }

    const student = students.find(s => s.id === Number(selectedStudentId));
    if (!student) {
      showToast('Выбранный студент не найден в реестре', 'error');
      return;
    }

    if (!period.trim()) {
      showToast('Пожалуйста, укажите период оплаты', 'error');
      return;
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      showToast('Сумма к оплате должна быть положительным числом', 'error');
      return;
    }

    const room = rooms.find(r => r.id === student.roomId && !r.isServiceRoom);
    if (!room) {
      showToast('Невозможно создать платёж: у студента не назначена жилая комната', 'error');
      return;
    }

    const created = addPayment({
      studentId: student.id,
      studentName: student.fullName,
      roomNumber: room.roomNumber,
      amount: numericAmount,
      period: period.trim(),
      date: new Date().toISOString().split('T')[0],
      status,
      paymentMethod,
    });

    if (created) {
      setIsAddModalOpen(false);
      setSelectedStudentId('');
    }
  };

  const handleExportCSV = () => {
    const headers = dict.billing.csvHeaders;
    const rows = filteredPayments.map(p => [
      `"${p.receiptNumber}"`,
      `"${p.studentName}"`,
      `"${p.roomNumber}"`,
      `"${p.period}"`,
      p.amount,
      `"${p.date}"`,
      `"${p.paymentMethod ? translatePaymentMethod(p.paymentMethod) : '—'}"`,
      `"${translatePaymentStatus(p.status)}"`,
    ]);
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `billing_dormitory_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  if (isStudent && !studentProfile) {
    return (
      <div className="bg-white rounded-2xl border border-amber-200 p-8 text-center max-w-xl mx-auto my-8 shadow-sm">
        <h3 className="text-base font-bold text-slate-900">{dict.common.studentProfileNotLinked}</h3>
        <p className="text-xs text-slate-600 mt-2 leading-relaxed">
          {t('billing.unlinkedBody', { name: currentUser.fullName })}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            {isStudent ? dict.billing.titleStudent : dict.billing.titleStaff}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            {isStudent 
              ? dict.billing.subtitleStudent
              : t('billing.subtitleStaff', { total: sourcePayments.length, debts: debtorsPayments.length })}
          </p>
        </div>

        {!isStudent && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setReportMode('debtors')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <FileText className="w-4 h-4" />
              <span>{t('billing.debtorsReportBtn', { count: debtorsPayments.length })}</span>
            </button>

            <button
              onClick={() => setReportMode('all')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4 text-slate-500" />
              <span>{dict.billing.printReportBtn}</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 text-slate-500" />
              <span>{dict.billing.csvBtn}</span>
            </button>

            <button
              onClick={() => setIsBulkModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <FileCheck2 className="w-4 h-4 text-emerald-600" />
              <span>{dict.billing.bulkBillingBtn}</span>
            </button>

            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{dict.billing.acceptPaymentBtn}</span>
            </button>
          </div>
        )}
      </div>

      {/* KPI Overview Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            {isStudent ? dict.billing.kpiPaidStudent : dict.billing.kpiPaidStaff}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-600 mt-1">
            {formatCurrencyTJS(totalCollected, language)}
          </div>
          <div className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
            {t('billing.kpiPaidCount', { count: sourcePayments.filter(p => p.status === 'Оплачено').length })}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            {isStudent ? dict.billing.kpiDebtStudent : dict.billing.kpiDebtStaff}
          </div>
          <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${totalArrears > 0 ? 'text-red-600' : 'text-slate-700'}`}>
            {formatCurrencyTJS(totalArrears, language)}
          </div>
          <div className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
            {t('billing.kpiDebtCount', { count: debtorsPayments.length })}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">{dict.billing.kpiTariffTitle}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatCurrencyTJS(DEFAULT_MONTHLY_TARIFF_TJS, language)}{' '}
            <span className="text-xs font-normal text-slate-500">{dict.common.perMonth}</span>
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            {dict.billing.kpiTariffDesc}
          </div>
        </div>
      </div>

      {/* Filters and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={dict.billing.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none"
            />
          </div>

          <div>
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700 font-medium"
            >
              <option value="all">{dict.billing.allPeriods}</option>
              {availablePeriods.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700 font-medium"
            >
              <option value="all">{dict.billing.allStatuses}</option>
              <option value="Оплачено">{dict.billing.statusOnlyPaid}</option>
              <option value="Ожидает оплаты">{dict.billing.statusOnlyPending}</option>
              <option value="Задолженность">{dict.billing.statusOnlyDebt}</option>
            </select>
          </div>

        </div>
      </div>

      {/* Payments Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4">{dict.billing.colReceipt}</th>
                <th className="py-3 px-4">{dict.billing.colStudent}</th>
                <th className="py-3 px-4">{dict.billing.colRoom}</th>
                <th className="py-3 px-4">{dict.billing.colPeriod}</th>
                <th className="py-3 px-4">{dict.billing.colAmount}</th>
                <th className="py-3 px-4">{dict.billing.colDate}</th>
                <th className="py-3 px-4">{dict.billing.colMethod}</th>
                <th className="py-3 px-4">{dict.billing.colStatus}</th>
                <th className="py-3 px-4 text-right">{dict.billing.colAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {paginatedPayments.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    {dict.billing.empty}
                  </td>
                </tr>
              ) : (
                paginatedPayments.map(payment => {
                  const isPaid = payment.status === 'Оплачено';
                  const isDebt = payment.status === 'Задолженность';

                  return (
                    <tr key={payment.id} className="hover:bg-slate-50/80 transition-colors">
                      
                      <td className="py-2.5 px-4 font-mono font-bold text-blue-700">
                        {payment.receiptNumber}
                      </td>

                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-slate-900">{payment.studentName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {t('billing.residentId', { id: payment.studentId })}
                        </div>
                      </td>

                      <td className="py-2.5 px-4">
                        <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                          {t('common.roomPrefix', { number: payment.roomNumber })}
                        </span>
                      </td>

                      <td className="py-2.5 px-4 font-medium text-slate-800">
                        {payment.period}
                      </td>

                      <td className="py-2.5 px-4 font-mono font-bold text-slate-900 tabular-nums">
                        {formatCurrencyTJS(payment.amount, language)}
                      </td>

                      <td className="py-2.5 px-4 text-slate-500 font-mono text-[11px] tabular-nums">
                        {payment.date}
                      </td>

                      <td className="py-2.5 px-4 text-slate-600">
                        {translatePaymentMethod(payment.paymentMethod)}
                      </td>

                      <td className="py-2.5 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                          isPaid
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : isDebt
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          {translatePaymentStatus(payment.status)}
                        </span>
                      </td>

                      <td className="py-2.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setViewingReceipt(payment)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5 text-blue-600" />
                            <span>{dict.common.print}</span>
                          </button>

                          {!isStudent && !isPaid && (
                            <button
                              onClick={() => updatePaymentStatus(payment.id, 'Оплачено', 'Касса вуза')}
                              className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs transition-colors"
                            >
                              {dict.billing.payBtn}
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

        <Pagination
          totalItems={filteredPayments.length}
          currentPage={safePage}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      {/* Modal: Create Payment Document */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                {dict.billing.modalAddTitle}
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePayment} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{dict.billing.fieldPayer}</label>
                <select
                  required
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-medium"
                >
                  <option value="">{dict.requests.selectStudent}</option>
                  {students
                    .filter(s => s.status === 'Проживает' && s.roomId != null && rooms.some(room => room.id === s.roomId && !room.isServiceRoom))
                    .map(s => {
                      const r = rooms.find(room => room.id === s.roomId);
                      return (
                        <option key={s.id} value={s.id}>
                          {s.fullName} ({r ? t('common.roomShort', { number: r.roomNumber }) : dict.common.notAssignedFemale})
                        </option>
                      );
                    })}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.billing.fieldAmount}</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={1000000}
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-bold text-slate-900 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.billing.fieldPeriod}</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.billing.fieldStatus}</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-semibold"
                  >
                    <option value="Оплачено">{dict.statuses.paymentPaid}</option>
                    <option value="Ожидает оплаты">{dict.statuses.paymentPending}</option>
                    <option value="Задолженность">{dict.statuses.paymentDebt}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.billing.fieldMethod}</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-medium"
                  >
                    <option value="Онлайн">{dict.billing.methodOnlineFull}</option>
                    <option value="Банковский перевод">{dict.billing.methodBankFull}</option>
                    <option value="Касса вуза">{dict.billing.methodCashierFull}</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                >
                  {dict.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-semibold shadow-xs transition-colors"
                >
                  {dict.billing.createBillBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Official Printable Receipt Preview Modal */}
      {viewingReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto print-modal-backdrop">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 my-8 print-modal-card">
            
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 no-print">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-blue-700" />
                <span className="font-bold text-sm text-slate-900">
                  {dict.billing.receiptModalTitle}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  <span>{dict.billing.printReceiptBtn}</span>
                </button>
                <button
                  onClick={() => setViewingReceipt(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div id="printable-receipt" className="p-6 bg-white border border-slate-300 rounded-xl mt-4 text-slate-900 space-y-5">
              
              <div className="text-center pb-4 border-b-2 border-slate-900">
                <div className="text-[11px] uppercase tracking-widest text-slate-600">
                  {dict.common.ministryLine}
                </div>
                <div className="text-sm font-bold mt-1 text-slate-950">
                  {dict.common.instituteFull}
                </div>
                <div className="text-xs text-slate-600">
                  {dict.billing.receiptDormLine}
                </div>
                <div className="text-base font-bold uppercase tracking-wider text-slate-900 mt-4">
                  {t('billing.receiptNumber', { number: viewingReceipt.receiptNumber })}
                </div>
                <div className="text-xs text-slate-500 font-mono">
                  {t('common.fromDate', { date: viewingReceipt.date })}
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-200">
                  <span className="text-slate-600">{dict.billing.receiptPayer}</span>
                  <span className="font-bold text-slate-900">{viewingReceipt.studentName}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-200">
                  <span className="text-slate-600">{dict.billing.receiptRoom}</span>
                  <span className="font-semibold text-slate-900 font-mono">
                    {t('common.roomFull', { number: viewingReceipt.roomNumber })}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-200">
                  <span className="text-slate-600">{dict.billing.receiptPurpose}</span>
                  <span className="text-slate-900">
                    {t('billing.receiptPurposeValue', { period: viewingReceipt.period })}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-200">
                  <span className="text-slate-600">{dict.billing.receiptMethod}</span>
                  <span className="text-slate-900">
                    {translatePaymentMethod(viewingReceipt.paymentMethod || 'Онлайн')}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b-2 border-slate-900 text-sm">
                  <span className="font-bold text-slate-900">{dict.billing.receiptTotal}</span>
                  <span className="font-mono font-bold text-slate-950">
                    {formatCurrencyReceiptTJS(viewingReceipt.amount, language)}
                  </span>
                </div>
              </div>

              <div className="pt-6 grid grid-cols-2 gap-6 text-xs">
                <div>
                  <div className="text-slate-500 mb-8">{dict.billing.receiptPayerSign}</div>
                  <div className="border-b border-slate-400 w-36"></div>
                  <div className="text-[10px] text-slate-400 mt-1">{dict.common.signatureFull}</div>
                </div>

                <div className="text-right flex flex-col items-end">
                  <div className="text-slate-500 mb-8">{dict.billing.receiptAdminSign}</div>
                  <div className="border-b border-slate-400 w-44"></div>
                  <div className="text-[10px] text-slate-400 mt-1">{dict.common.commandantShort} / {dict.common.signatureLabel}</div>
                  
                  <div className={`mt-4 px-3 py-1.5 border-2 rounded-lg text-center font-bold tracking-widest text-[11px] uppercase ${
                    viewingReceipt.status === 'Оплачено'
                      ? 'border-emerald-600 text-emerald-700'
                      : 'border-amber-600 text-amber-700'
                  }`}>
                    {viewingReceipt.status === 'Оплачено' ? `✓ ${dict.billing.stampPaid}` : dict.billing.stampUnpaid}
                  </div>
                </div>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* Printable Financial / Debtors Report */}
      {reportMode && (
        <BillingReportModal
          payments={reportMode === 'debtors' ? debtorsPayments : filteredPayments}
          title={
            reportMode === 'debtors'
              ? dict.billing.reportDebtorsTitle
              : dict.billing.reportAllTitle
          }
          subtitle={
            reportMode === 'debtors'
              ? dict.billing.reportDebtorsSubtitle
              : t('billing.reportAllSubtitle', {
                  period: periodFilter === 'all' ? dict.billing.allPeriods : periodFilter,
                })
          }
          onClose={() => setReportMode(null)}
        />
      )}

      {/* Bulk Monthly Billing Modal */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                {dict.billing.bulkModalTitle}
              </h3>
              <button onClick={() => setIsBulkModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!bulkPeriod.trim()) {
                  showToast(dict.billing.errBulkPeriod, 'error');
                  return;
                }
                const numericBulkAmount = Number(bulkAmount);
                if (!Number.isFinite(numericBulkAmount) || numericBulkAmount <= 0) {
                  showToast(dict.billing.errBulkAmount, 'error');
                  return;
                }
                const createdCount = generateMonthlyBills(bulkPeriod.trim(), numericBulkAmount);
                if (createdCount > 0) {
                  setIsBulkModalOpen(false);
                }
              }}
              className="mt-4 space-y-4 text-xs"
            >
              <p className="text-slate-600 leading-relaxed">
                {t('billing.bulkDescription', {
                  count: students.filter(s => s.status === 'Проживает').length,
                })}
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.billing.bulkPeriodLabel}</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={bulkPeriod}
                    onChange={(e) => setBulkPeriod(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-medium"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">{dict.billing.bulkTariffLabel}</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={1000000}
                    step="any"
                    value={bulkAmount}
                    onChange={(e) => setBulkAmount(Number(e.target.value))}
                    className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-mono font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsBulkModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                >
                  {dict.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  {dict.billing.bulkSubmit}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
