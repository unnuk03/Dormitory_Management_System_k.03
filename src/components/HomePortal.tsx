/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Building2, 
  Megaphone, 
  Pin, 
  Phone, 
  Mail, 
  MapPin, 
  Clock, 
  Plus, 
  Trash2, 
  X, 
  UserCircle2, 
  ArrowRight,
  AlertTriangle,
  BookOpen
} from 'lucide-react';
import { useDormitory } from '../context/DormitoryContext';
import { Announcement } from '../types/dormitory';
import heroBannerImg from '../assets/images/dormitory_campus_hero_1797255232710.jpg';

export const HomePortal: React.FC = () => {
  const { 
    announcements, 
    addAnnouncement, 
    deleteAnnouncement, 
    commandantUser, 
    activeRole, 
    currentUser,
    setCurrentTab 
  } = useDormitory();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState<Announcement['category']>('Важное');
  const [isPinned, setIsPinned] = useState(false);

  const canManageAnnouncements = activeRole === 'Администратор' || activeRole === 'Комендант';

  const handleCreateAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;

    addAnnouncement({
      title: newTitle.trim(),
      content: newContent.trim(),
      category: newCategory,
      author: `${activeRole === 'Комендант' ? 'Комендант' : 'Администратор'} ${currentUser.fullName}`,
      isPinned,
    });

    setNewTitle('');
    setNewContent('');
    setIsPinned(false);
    setIsAddModalOpen(false);
  };

  return (
    <div className="space-y-6">
      
      {/* Hero Welcome Banner */}
      <div className="relative rounded-2xl overflow-hidden shadow-sm border border-slate-200 bg-slate-900 text-white">
        <img 
          src={heroBannerImg} 
          alt="Общежитие института"
          className="w-full h-64 sm:h-80 object-cover object-center opacity-70"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/45 to-slate-950/10 flex flex-col justify-end p-6 sm:p-8">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-300 mb-2">
              <Building2 className="w-4 h-4" />
              <span>Политехнический институт · Студенческий городок</span>
              <span>·</span>
              <span>2026/2027 учебный год</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mb-2">
              Портал студенческого общежития
            </h1>
            <p className="text-sm text-slate-200 line-clamp-2 max-w-2xl leading-relaxed">
              Официальный информационный ресурс общежития: новости, актуальные объявления комендатуры, регламент проживания и прямая связь с администрацией.
            </p>
          </div>

          {/* Quick CTA depending on role */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {activeRole === 'Студент' ? (
              <>
                <button
                  onClick={() => setCurrentTab('student_portal')}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <UserCircle2 className="w-4 h-4" />
                  <span>Мой личный кабинет и пропуск</span>
                </button>
                <button
                  onClick={() => setCurrentTab('requests')}
                  className="px-4 py-2 rounded-lg bg-white/20 hover:bg-white/30 backdrop-blur-md text-white text-xs font-medium transition-colors"
                >
                  Подать заявку на ремонт
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setCurrentTab('dashboard')}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <span>Перейти в панель сводки (KPI)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setCurrentTab('floormap')}
                  className="px-4 py-2 rounded-lg bg-white/20 hover:bg-white/30 backdrop-blur-md text-white text-xs font-medium transition-colors"
                >
                  Карта этажей и расселение
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Grid: Announcements (Left 2 cols) & Commandant Contacts + Rules (Right 1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Announcements Board */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Доска объявлений общежития
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Официальные уведомления комендатуры, санитарные дни и график мероприятий
                  </p>
                </div>
              </div>

              {canManageAnnouncements && (
                <button
                  onClick={() => setIsAddModalOpen(true)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Опубликовать объявление</span>
                </button>
              )}
            </div>

            {/* Announcements List */}
            <div className="mt-5 space-y-3.5">
              {announcements.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  На данный момент нет опубликованных объявлений.
                </div>
              ) : (
                announcements.map(ann => {
                  const getCategoryStyle = () => {
                    switch (ann.category) {
                      case 'Санитарный день':
                        return 'bg-amber-50 text-amber-800 border-amber-200';
                      case 'Ремонт':
                        return 'bg-blue-50 text-blue-800 border-blue-200';
                      case 'Событие':
                        return 'bg-indigo-50 text-indigo-800 border-indigo-200';
                      default:
                        return 'bg-red-50 text-red-800 border-red-200';
                    }
                  };

                  return (
                    <div 
                      key={ann.id}
                      className={`p-4 rounded-xl border transition-all ${
                        ann.isPinned 
                          ? 'bg-blue-50/40 border-blue-200 shadow-sm' 
                          : 'bg-slate-50/70 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {ann.isPinned && (
                              <span className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded">
                                <Pin className="w-2.5 h-2.5" />
                                Закреплено
                              </span>
                            )}
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${getCategoryStyle()}`}>
                              {ann.category}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono">
                              {ann.date}
                            </span>
                          </div>

                          <h3 className="font-bold text-sm text-slate-900 mt-1">
                            {ann.title}
                          </h3>
                        </div>

                        {canManageAnnouncements && (
                          confirmDeleteId === ann.id ? (
                            <div className="flex items-center gap-1 text-[11px] shrink-0">
                              <button
                                onClick={() => {
                                  deleteAnnouncement(ann.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold hover:bg-red-700"
                              >
                                Удалить
                              </button>
                              <button
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 hover:bg-slate-300"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setConfirmDeleteId(ann.id)}
                              title="Удалить объявление"
                              className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>

                      <p className="mt-2 text-xs text-slate-700 leading-relaxed">
                        {ann.content}
                      </p>

                      <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px] text-slate-400">
                        <span>Автор публикации: <strong className="text-slate-600">{ann.author}</strong></span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Commandant Contacts & Dormitory Rules */}
        <div className="space-y-6">
          
          {/* Card: Commandant Contacts (Required: Студенты видят контакты коменданта) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Phone className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Комендант общежития</h3>
                <p className="text-[11px] text-slate-500">Служба размещения и бытового порядка</p>
              </div>
            </div>

            {/* Commandant Profile */}
            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
              <div className="w-12 h-12 rounded-full overflow-hidden bg-blue-700 text-white border border-blue-200 shrink-0 flex items-center justify-center font-bold text-sm">
                {commandantUser?.avatar ? (
                  <img 
                    src={commandantUser.avatar} 
                    alt="Комендант"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  (commandantUser?.fullName || 'АС')
                    .split(' ')
                    .slice(0, 2)
                    .map(part => part[0])
                    .join('')
                )}
              </div>
              <div>
                <div className="font-bold text-xs text-slate-900">
                  {commandantUser?.fullName || 'Соколова Анна Васильевна'}
                </div>
                <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                  ● {commandantUser?.statusNotice || 'На рабочем месте'}
                </div>
              </div>
            </div>

            {/* Direct Contact details */}
            <div className="space-y-2.5 text-xs">
              <div className="flex items-start gap-2.5 text-slate-700">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-900">Место приёма:</div>
                  <div className="text-slate-600">
                    {commandantUser?.office || 'Кабинет коменданта (1 этаж, рядом с главным входом)'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-slate-700">
                <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-900">Часы приёма:</div>
                  <div className="text-slate-600">{commandantUser?.officeHours || 'Пн–Пт: 08:30 – 17:30 (Обед: 13:00 – 14:00)'}</div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-slate-700">
                <Phone className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-900">Рабочий телефон:</div>
                  <a 
                    href={`tel:${commandantUser?.phone || '+992927771234'}`} 
                    className="text-blue-600 font-mono font-bold hover:underline"
                  >
                    {commandantUser?.phone || '+992 (92) 777-12-34'}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-slate-700">
                <Mail className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-900">Электронная почта:</div>
                  <a 
                    href={`mailto:${commandantUser?.email || 'komendant@dorm.univ.ru'}`}
                    className="text-slate-600 hover:text-blue-600 hover:underline"
                  >
                    {commandantUser?.email || 'komendant@dorm.univ.ru'}
                  </a>
                </div>
              </div>
            </div>

            {/* Emergency Hotline */}
            <div className="p-3 bg-red-50 rounded-xl border border-red-200 text-xs text-red-900">
              <div className="font-bold flex items-center gap-1.5 text-red-800">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Круглосуточная дежурная вахта:</span>
              </div>
              <div className="mt-1 font-mono font-bold text-red-950">
                +992 (92) 800-01-02 · Вахта Корпуса А
              </div>
              <div className="text-[10px] text-red-700 mt-0.5">
                При авариях водопровода, отключении света или ЧС звоните немедленно!
              </div>
            </div>
          </div>

          {/* Card: Dormitory Rules & Regs */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
              <BookOpen className="w-4 h-4 text-blue-700" />
              <h3 className="text-sm font-bold text-slate-900">Памятка жильца общежития</h3>
            </div>

            <ul className="space-y-2 text-xs text-slate-700 leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 shrink-0"></span>
                <span><strong>Вход в здание:</strong> открыт с 06:00 до 23:00. После 23:00 вход строго по записи у дежурного вахтера.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 shrink-0"></span>
                <span><strong>Тихий час:</strong> с 22:00 до 07:00 запрещен шум, громкая музыка и шумные собрания.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 shrink-0"></span>
                <span><strong>Оплата за проживание:</strong> начисляется до 10-го числа каждого месяца в бухгалтерии или онлайн.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-red-600 mt-1.5 shrink-0"></span>
                <span><strong>Пожарная безопасность:</strong> курение и использование самодельных кипятильников/плиток в комнатах строго запрещено.</span>
              </li>
            </ul>
          </div>

        </div>

      </div>

      {/* Modal: Publish Announcement (Admin & Commandant only) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                Публикация объявления для жильцов
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAnnouncement} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Заголовок объявления *</label>
                <input
                  type="text"
                  required
                  placeholder="Например: Санитарный день в эту субботу"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Категория</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as any)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none bg-white font-medium"
                >
                  <option value="Важное">Важное оповещение</option>
                  <option value="Санитарный день">Санитарный день / Уборка</option>
                  <option value="Ремонт">Ремонтные работы / Отключение</option>
                  <option value="Событие">Событие / Мероприятие</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Текст сообщения *</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Подробная информация для жильцов общежития..."
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:border-blue-500 outline-none leading-relaxed"
                ></textarea>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="pinAnnouncement"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="pinAnnouncement" className="text-slate-700 font-medium cursor-pointer">
                  Закрепить наверху доски объявлений
                </label>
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
                  Опубликовать
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
