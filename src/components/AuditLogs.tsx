/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Clock, 
  Download
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { useLanguage } from '../i18n/LanguageContext';
import { Pagination } from './Pagination';

export const AuditLogs: React.FC = () => {
  const { logs } = useDormitory();
  const { dict, translateAuditCategory, translateRole } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryFilter]);

  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.username.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = categoryFilter === 'all' || log.category === categoryFilter;

    return matchesSearch && matchesCategory;
  });

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedLogs = filteredLogs.slice((safePage - 1) * pageSize, safePage * pageSize);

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
    <div className="space-y-5">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">{dict.audit.title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {dict.audit.subtitle}
          </p>
        </div>

        <button
          onClick={handleExportLogs}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors self-start sm:self-auto"
        >
          <Download className="w-4 h-4 text-slate-500" />
          <span>{dict.audit.downloadTxt}</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={dict.audit.searchPlaceholder}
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
              <option value="all">{dict.audit.allCategories}</option>
              <option value="students">{dict.audit.catStudents}</option>
              <option value="rooms">{dict.audit.catRooms}</option>
              <option value="requests">{dict.audit.catRequests}</option>
              <option value="payments">{dict.audit.catPayments}</option>
              <option value="users">{dict.audit.catUsers}</option>
              <option value="system">{dict.audit.catSystem}</option>
            </select>
          </div>

        </div>
      </div>

      {/* Logs Timeline List */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="divide-y divide-slate-100">
          {paginatedLogs.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              {dict.audit.empty}
            </div>
          ) : (
            paginatedLogs.map(log => {
              const getCategoryLabel = () => {
                const label = translateAuditCategory(log.category);
                switch (log.category) {
                  case 'students':
                    return <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">{label}</span>;
                  case 'rooms':
                    return <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">{label}</span>;
                  case 'requests':
                    return <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">{label}</span>;
                  case 'payments':
                    return <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">{label}</span>;
                  case 'users':
                    return <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">{label}</span>;
                  default:
                    return <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">{label}</span>;
                }
              };

              return (
                <div key={log.id} className="p-3.5 flex items-start gap-3 hover:bg-slate-50/70 transition-colors text-xs">
                  <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 text-slate-500 mt-0.5">
                    <Clock className="w-3.5 h-3.5" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {getCategoryLabel()}
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {log.timestamp}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-800">
                        {log.username}
                      </span>
                      <span className="text-slate-400 font-normal">
                        ({translateRole(log.role)})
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

        <Pagination
          totalItems={filteredLogs.length}
          currentPage={safePage}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
        />
      </div>

    </div>
  );
};
