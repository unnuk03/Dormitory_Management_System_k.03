/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  ScrollText, 
  Search, 
  Filter, 
  Clock, 
  User, 
  ShieldCheck, 
  Download,
  AlertCircle
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';

export const AuditLogs: React.FC = () => {
  const { logs } = useDormitory();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.username.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = categoryFilter === 'all' || log.category === categoryFilter;

    return matchesSearch && matchesCategory;
  });

  const handleExportLogs = () => {
    const lines = filteredLogs.map(l => `[${l.timestamp}] (${l.role} - ${l.username}): ${l.action}`);
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dormitory_audit_log_${new Date().toISOString().slice(0, 10)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Журнал системного аудита (Log)</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Хронологическая фиксация действий пользователей: заселение, выселение, смена статуса заявок, проведение оплат
          </p>
        </div>

        <button
          onClick={handleExportLogs}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors self-start sm:self-auto"
        >
          <Download className="w-4 h-4 text-slate-500" />
          <span>Скачать журнал (TXT)</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Поиск по тексту действия или имени пользователя..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none"
            />
          </div>

          <div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 focus:border-blue-500 outline-none bg-white text-slate-700 font-medium"
            >
              <option value="all">Все категории событий</option>
              <option value="students">Студенты и заселение</option>
              <option value="rooms">Номерной фонд</option>
              <option value="requests">Сервисные заявки</option>
              <option value="payments">Оплата и финансы</option>
              <option value="system">Системные события</option>
            </select>
          </div>

        </div>
      </div>

      {/* Logs Timeline List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="divide-y divide-slate-100">
          {filteredLogs.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              Записей аудита не найдено.
            </div>
          ) : (
            filteredLogs.map(log => {
              const getCategoryBadge = () => {
                switch (log.category) {
                  case 'students':
                    return <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">Студенты</span>;
                  case 'rooms':
                    return <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">Комнаты</span>;
                  case 'requests':
                    return <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">Заявки</span>;
                  case 'payments':
                    return <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">Оплата</span>;
                  default:
                    return <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">Система</span>;
                }
              };

              return (
                <div key={log.id} className="p-4 flex items-start gap-3 hover:bg-slate-50/70 transition-colors text-xs">
                  <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 text-slate-500 mt-0.5">
                    <Clock className="w-4 h-4" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {getCategoryBadge()}
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {log.timestamp}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="font-semibold text-slate-800">
                        {log.username}
                      </span>
                      <span className="text-slate-400 font-normal">
                        ({log.role})
                      </span>
                    </div>

                    <div className="mt-1 text-slate-800 font-medium leading-relaxed">
                      {log.action}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

    </div>
  );
};
