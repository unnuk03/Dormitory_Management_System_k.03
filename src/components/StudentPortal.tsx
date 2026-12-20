/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  UserCircle2, 
  Bed, 
  Wrench, 
  CreditCard, 
  Plus, 
  Printer, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Phone, 
  MapPin, 
  ShieldCheck, 
  FileCheck,
  QrCode,
  Calendar,
  Building2,
  X
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { useLanguage } from '../i18n/LanguageContext';
import {
  DEFAULT_MONTHLY_TARIFF_TJS,
  formatCurrencyReceiptTJS,
  formatCurrencyTJS,
} from '../utils/currency';
import { RequestType, RequestPriority, Payment } from '../types/dormitory';
import { CertificateModal } from './PrintableForms';

export const StudentPortal: React.FC = () => {
  const { 
    currentUser, 
    students, 
    rooms, 
    requests, 
    payments, 
    createRequest,
    commandantUser,
    setCurrentTab,
    openFloorMapAt
  } = useDormitory();
  const {
    dict,
    t,
    language,
    translateStudentStatus,
    translateRoomType,
    translateRequestType,
    translateRequestStatus,
    translatePaymentStatus,
  } = useLanguage();

  // Find linked student record without falling back to another student
  const student = currentUser.studentId != null
    ? (students.find(s => s.id === currentUser.studentId) || null)
    : null;
  const room = student ? rooms.find(r => r.id === student.roomId) : undefined;

  // Roommates
  const roommates = room 
    ? students.filter(s => s.roomId === room.id && s.id !== student?.id && s.status === 'Проживает')
    : [];

  // My requests & payments
  const myRequests = requests.filter(r => r.studentId === student?.id);
  const myPayments = payments.filter(p => p.studentId === student?.id);

  // New Request Modal State
  const [isNewRequestOpen, setIsNewRequestOpen] = useState(false);
  const [requestType, setRequestType] = useState<RequestType>('Сантехника');
  const [priority, setPriority] = useState<RequestPriority>('Обычный');
  const [description, setDescription] = useState('');

  // Receipt & Certificate Modal State
  const [viewingReceipt, setViewingReceipt] = useState<Payment | null>(null);
  const [isCertificateOpen, setIsCertificateOpen] = useState(false);

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || !student) return;

    createRequest({
      requestType,
      priority,
      description,
      roomNumber: room ? room.roomNumber : 'Не назначена',
      studentId: student.id,
      studentName: student.fullName,
      assignedUser: 'Не назначен',
    });

    setDescription('');
    setIsNewRequestOpen(false);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!student) {
    return (
      <div className="bg-white rounded-2xl border border-amber-200 p-8 text-center max-w-xl mx-auto my-8 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-3">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">{dict.common.studentProfileNotLinked}</h3>
        <p className="text-xs text-slate-600 mt-2 leading-relaxed">
          {t('studentPortal.unlinkedBody', { name: currentUser.fullName })}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* Student ID Card Badge & Room Dossier */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Digital Student Dormitory Pass */}
        <div className="bg-gradient-to-br from-blue-900 to-indigo-950 text-white rounded-2xl p-6 shadow-md border border-blue-800/50 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-200">
                <Building2 className="w-4 h-4 text-blue-400" />
                <span>{dict.studentPortal.passTitle}</span>
              </div>
              <span className="text-[10px] font-mono bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded border border-blue-400/30">
                2026/2027
              </span>
            </div>

            <div className="mt-5 flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-white/10 border-2 border-white/20 shrink-0">
                {student.avatar ? (
                  <img src={student.avatar} alt={student.fullName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xl font-bold">
                    {student.fullName[0]}
                  </div>
                )}
              </div>
              <div>
                <h3 className="font-bold text-sm text-white leading-tight">
                  {student.fullName}
                </h3>
                <div className="text-xs text-blue-200 mt-1">
                  {student.faculty}
                </div>
                <div className="text-[11px] text-blue-300">
                  {t('common.courseFull', { n: student.course })} · ID: {student.id}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-blue-300 uppercase tracking-wider">{dict.studentPortal.assignedRoomLabel}</div>
              <div className="text-lg font-bold text-white font-mono mt-0.5">
                {room ? `${t('common.roomPrefix', { number: room.roomNumber })} (${room.block})` : dict.studentPortal.awaitingSettlement}
              </div>
            </div>

            {/* QR Simulation */}
            <div className="w-12 h-12 bg-white rounded-lg p-1 text-slate-900 flex items-center justify-center" title={dict.studentPortal.qrTitle}>
              <QrCode className="w-10 h-10" />
            </div>
          </div>
        </div>

        {/* Room Info & Roommates */}
        <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs">
                  <Bed className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    {room ? t('common.roomFull', { number: room.roomNumber }) : dict.studentPortal.roomNotAssigned}
                  </h3>
                  <div className="text-[11px] text-slate-500">
                    {room
                      ? `${room.block}, ${t('common.floorFull', { n: room.floor })}${room.type ? ` · ${translateRoomType(room.type)}` : ''}`
                      : dict.studentPortal.underReview}
                  </div>
                </div>
              </div>

              {room && (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => openFloorMapAt(room.block, room.floor, room.id)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{dict.studentPortal.onFloorMap}</span>
                  </button>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {t('studentPortal.occupiedRatio', { occupied: room.capacity - room.freeSpaces, capacity: room.capacity })}
                  </span>
                </div>
              )}
            </div>

            {/* Roommates List */}
            <div className="mt-4">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                {t('studentPortal.roommatesTitle', { count: roommates.length })}
              </h4>
              
              {roommates.length === 0 ? (
                <div className="p-4 bg-slate-50 rounded-xl text-xs text-slate-500 text-center">
                  {dict.studentPortal.noRoommates}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {roommates.map(mate => (
                    <div key={mate.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full overflow-hidden bg-blue-100 border border-slate-200 shrink-0 flex items-center justify-center font-bold text-xs text-blue-800">
                        {mate.avatar ? (
                          <img src={mate.avatar} alt={mate.fullName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          mate.fullName[0]
                        )}
                      </div>
                      <div>
                        <div className="font-semibold text-xs text-slate-900">{mate.fullName}</div>
                        <div className="text-[11px] text-slate-500">{mate.faculty} · {t('common.courseShort', { n: mate.course })}</div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Phone className="w-2.5 h-2.5" />
                          <span>{mate.contacts}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Quick Notice */}
          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
            <span>{dict.studentPortal.settlementDateLabel} <strong>{student.settlementDate || '01.09.2026'}</strong></span>
            <span className="text-blue-600 font-medium">{dict.studentPortal.statusLabel} {translateStudentStatus(student.status)}</span>
          </div>
        </div>

      </div>

      {/* Direct Commandant Contacts for Student Communication */}
      <div className="bg-gradient-to-r from-blue-50/80 via-indigo-50/50 to-slate-50 border border-blue-200/80 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="w-11 h-11 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm font-bold text-sm">
            {commandantUser?.fullName ? commandantUser.fullName[0] : 'К'}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-sm text-slate-900">
                {commandantUser?.fullName || dict.common.commandantFull}
              </span>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full border border-emerald-300">
                {commandantUser?.statusNotice || dict.studentPortal.commandantOnline}
              </span>
            </div>
            <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
              <span className="flex items-center gap-1 font-mono font-medium text-blue-700">
                <Phone className="w-3.5 h-3.5" />
                {commandantUser?.phone || '+992 (92) 777-12-34'}
              </span>
              <span>·</span>
              <span className="flex items-center gap-1 text-slate-600">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {commandantUser?.office || dict.home.officeDefault}
              </span>
              <span>·</span>
              <span className="flex items-center gap-1 text-slate-500">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {commandantUser?.officeHours || dict.home.hoursDefault}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            onClick={() => setIsCertificateOpen(true)}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 hover:border-blue-400 text-slate-700 text-xs font-semibold shadow-xs transition-colors whitespace-nowrap"
          >
            <FileCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>{dict.studentPortal.certificateBtn}</span>
          </button>
          <button
            onClick={() => setCurrentTab('student_duties')}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 hover:border-blue-400 text-slate-700 text-xs font-semibold shadow-xs transition-colors whitespace-nowrap"
          >
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
            <span>{dict.studentPortal.dutiesBtn}</span>
          </button>
          <button
            onClick={() => setIsNewRequestOpen(true)}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors whitespace-nowrap"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>{dict.studentPortal.submitRequestBtn}</span>
          </button>
        </div>
      </div>

      {/* Grid: My Requests & My Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Service Requests */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-blue-600" />
              <h3 className="font-bold text-sm text-slate-900">{t('studentPortal.myRequestsTitle', { count: myRequests.length })}</h3>
            </div>
            <button
              onClick={() => setIsNewRequestOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{dict.studentPortal.submitRequestBtn}</span>
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {myRequests.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-xs">
                {dict.studentPortal.noRequests}
              </div>
            ) : (
              myRequests.map(req => (
                <div key={req.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      #{req.id} · {translateRequestType(req.requestType)}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      req.status === 'Выполнена' 
                        ? 'bg-emerald-100 text-emerald-800' 
                        : req.status === 'В работе' 
                          ? 'bg-blue-100 text-blue-800' 
                          : 'bg-amber-100 text-amber-800'
                    }`}>
                      {translateRequestStatus(req.status)}
                    </span>
                  </div>

                  <p className="text-slate-700 font-medium">{req.description}</p>

                  <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-200/60">
                    <span>{t('studentPortal.submittedAt', { date: req.createdAt })}</span>
                    <span>{t('studentPortal.masterLabel', { name: req.assignedUser === 'Не назначен' ? dict.common.notAssigned : req.assignedUser })}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Payments & Receipts */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              <h3 className="font-bold text-sm text-slate-900">{t('studentPortal.myPaymentsTitle', { count: myPayments.length })}</h3>
            </div>
            <div className="text-xs text-slate-500 font-medium">
              {t('studentPortal.tariffLabel', { amount: formatCurrencyTJS(DEFAULT_MONTHLY_TARIFF_TJS, language) })}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {myPayments.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-xs">
                {dict.studentPortal.noPayments}
              </div>
            ) : (
              myPayments.map(p => (
                <div key={p.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900 flex items-center gap-2">
                      <span>{p.period}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        p.status === 'Оплачено' 
                          ? 'bg-emerald-100 text-emerald-800' 
                          : p.status === 'Задолженность'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}>
                        {translatePaymentStatus(p.status)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {t('common.roomPrefix', { number: p.receiptNumber })} · {t('common.fromDate', { date: p.date })}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-slate-900 text-sm">
                      {formatCurrencyTJS(p.amount, language)}
                    </span>
                    <button
                      onClick={() => setViewingReceipt(p)}
                      title={dict.studentPortal.viewReceiptTitle}
                      className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-colors"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

      {/* New Request Modal */}
      {isNewRequestOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                {t('studentPortal.requestModalTitle', { room: room ? t('common.roomPrefix', { number: room.roomNumber }) : '' })}
              </h3>
              <button onClick={() => setIsNewRequestOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitRequest} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{dict.requests.fieldCategory}</label>
                <select
                  value={requestType}
                  onChange={(e) => setRequestType(e.target.value as any)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-medium"
                >
                  <option value="Сантехника">{dict.requestTypes.plumbing}</option>
                  <option value="Электрика">{dict.requestTypes.electric}</option>
                  <option value="Мебель">{dict.requestTypes.furniture}</option>
                  <option value="Интернет / Сеть">{dict.requestTypes.internet}</option>
                  <option value="Бытовые вопросы">{dict.requestTypes.household}</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">{dict.requests.fieldPriority}</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-medium"
                >
                  <option value="Обычный">{dict.priorities.normal}</option>
                  <option value="Срочный">{dict.priorities.urgent}</option>
                  <option value="Аварийный">{dict.priorities.emergency}</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">{dict.requests.fieldDesc}</label>
                <textarea
                  rows={3}
                  required
                  minLength={3}
                  maxLength={1000}
                  placeholder={dict.requests.fieldDescPlaceholder}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                ></textarea>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsNewRequestOpen(false)}
                  className="px-4 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                >
                  {dict.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm transition-colors"
                >
                  {dict.studentPortal.requestSubmitBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {viewingReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto print-modal-backdrop">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 my-8 print-modal-card">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 no-print">
              <span className="font-bold text-sm text-slate-900">
                {dict.studentPortal.receiptModalTitle}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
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

            <div id="printable-receipt" className="p-6 bg-white border border-slate-300 rounded-xl mt-4 text-slate-900 space-y-4">
              <div className="text-center pb-4 border-b-2 border-slate-900">
                <div className="text-[11px] uppercase tracking-widest text-slate-600">
                  {dict.common.instituteFull}
                </div>
                <div className="text-sm font-bold mt-1 text-slate-950 uppercase">
                  {dict.common.dormitoryNumber}
                </div>
                <div className="text-base font-bold uppercase tracking-wider text-slate-900 mt-3">
                  {t('billing.receiptNumber', { number: viewingReceipt.receiptNumber })}
                </div>
                <div className="text-xs text-slate-500">
                  {t('common.fromDate', { date: viewingReceipt.date })}
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-200">
                  <span className="text-slate-600">{dict.studentPortal.receiptPayer}</span>
                  <span className="font-bold text-slate-900">{viewingReceipt.studentName}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-200">
                  <span className="text-slate-600">{dict.studentPortal.receiptRoom}</span>
                  <span className="font-semibold text-slate-900">{t('common.roomPrefix', { number: viewingReceipt.roomNumber })}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-200">
                  <span className="text-slate-600">{dict.studentPortal.receiptPeriod}</span>
                  <span className="text-slate-900">{viewingReceipt.period}</span>
                </div>
                <div className="flex justify-between py-2 border-b-2 border-slate-900 text-sm">
                  <span className="font-bold text-slate-900">{dict.studentPortal.receiptAmount}</span>
                  <span className="font-mono font-bold text-slate-950">
                    {formatCurrencyReceiptTJS(viewingReceipt.amount, language)}
                  </span>
                </div>
              </div>

              <div className="pt-4 flex justify-between items-center text-xs">
                <div className="text-slate-500">
                  {dict.studentPortal.statusLabel}{' '}
                  <strong className={viewingReceipt.status === 'Оплачено' ? 'text-emerald-700' : viewingReceipt.status === 'Задолженность' ? 'text-red-700' : 'text-amber-700'}>
                    {translatePaymentStatus(viewingReceipt.status)}
                  </strong>
                </div>
                <div className={`border px-3 py-1 rounded font-bold uppercase text-[10px] tracking-widest ${
                  viewingReceipt.status === 'Оплачено'
                    ? 'border-emerald-600 text-emerald-700'
                    : 'border-amber-600 text-amber-700'
                }`}>
                  {viewingReceipt.status === 'Оплачено' ? `✓ ${dict.studentPortal.stampPaid}` : dict.studentPortal.stampUnpaid}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Certificate Modal */}
      {isCertificateOpen && student && (
        <CertificateModal
          student={student}
          room={room}
          commandantName={commandantUser?.fullName || dict.common.commandantShort}
          onClose={() => setIsCertificateOpen(false)}
        />
      )}

    </div>
  );
};
