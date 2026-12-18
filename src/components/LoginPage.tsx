import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  LogIn,
  Mail,
  RefreshCw,
  ServerOff,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BackendStatusBadge } from './BackendStatusBadge';

const REGISTRATION_UNAVAILABLE_NOTICE =
  'К сожалению, проект находится на этапе разработки, поэтому самостоятельная регистрация новых пользователей пока недоступна. Пожалуйста, обратитесь к администратору системы для получения учётной записи.';

export const LoginPage: React.FC = () => {
  const { status, authError, isSubmitting, login, retrySessionCheck, clearAuthError } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localValidationError, setLocalValidationError] = useState<string | null>(null);
  const [showRegistrationNotice, setShowRegistrationNotice] = useState(false);

  const displayError = localValidationError || authError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) {
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setLocalValidationError('Введите email и пароль.');
      return;
    }

    setLocalValidationError(null);
    const success = await login(trimmedEmail, password);
    if (success) {
      setPassword('');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/80 text-slate-900 flex flex-col justify-between">
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-6">
          {/* Brand Header */}
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-blue-700 text-white flex items-center justify-center mx-auto shadow-md shadow-blue-700/20">
              <Building2 className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              ИС «Общежитие»
            </h1>
            <p className="text-xs text-slate-500">
              Информационная система общежития института · Вход в учётную запись
            </p>
          </div>

          {status === 'backend_unavailable' ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                  <ServerOff className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-slate-900">
                    Сервер авторизации недоступен
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {authError ||
                      'Не удалось подключиться к серверу API. Убедитесь, что backend запущен и подключён к PostgreSQL.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void retrySessionCheck()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors shadow-xs"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Повторить проверку</span>
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 pb-3 border-b border-slate-100">
                <ShieldCheck className="w-4 h-4 text-blue-700" />
                <span>Аутентификация через серверную сессию</span>
              </div>

              {displayError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span className="leading-snug">{displayError}</span>
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      disabled={isSubmitting}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (localValidationError) setLocalValidationError(null);
                        if (authError) clearAuthError();
                      }}
                      placeholder="name@dormitory.local"
                      className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none transition-all disabled:bg-slate-50 disabled:text-slate-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                    Пароль
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      disabled={isSubmitting}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (localValidationError) setLocalValidationError(null);
                        if (authError) clearAuthError();
                      }}
                      placeholder="Введите пароль"
                      className="w-full pl-9 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none transition-all disabled:bg-slate-50 disabled:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      disabled={isSubmitting}
                      aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Выполняется вход...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" />
                      <span>Войти в систему</span>
                    </>
                  )}
                </button>
              </form>

              <div className="pt-3 border-t border-slate-100 space-y-3">
                <button
                  type="button"
                  aria-expanded={showRegistrationNotice}
                  onClick={() => setShowRegistrationNotice((prev) => !prev)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-slate-500" />
                  <span>Регистрация</span>
                </button>

                {showRegistrationNotice && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950"
                  >
                    <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{REGISTRATION_UNAVAILABLE_NOTICE}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <footer className="border-t border-slate-200 bg-white py-4 px-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <span>Информационная система общежития института (Dormitory Management System)</span>
          <BackendStatusBadge />
        </div>
      </footer>
    </div>
  );
};
