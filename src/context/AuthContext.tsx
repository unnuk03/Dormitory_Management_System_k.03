import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ApiClientError } from '../api/client';
import {
  AuthenticatedUser,
  fetchCurrentUser,
  initializeAntiforgery,
  loginWithCredentials,
  logoutCurrentSession,
} from '../api/auth';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'backend_unavailable';

interface AuthContextValue {
  status: AuthStatus;
  user: AuthenticatedUser | null;
  authError: string | null;
  isSubmitting: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  retrySessionCheck: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isBackendUnavailableError(error: unknown): boolean {
  if (!(error instanceof ApiClientError)) {
    return false;
  }
  return (
    error.isNetworkError ||
    error.isTimeout ||
    error.status === 0 ||
    error.status === 502 ||
    error.status === 503 ||
    error.status === 504 ||
    error.errorCode === 'API_UNAVAILABLE'
  );
}

function getSafeAuthErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    if (isBackendUnavailableError(error)) {
      return 'Сервер авторизации временно недоступен. Проверьте подключение к backend API.';
    }
    if (error.status === 401 || error.errorCode === 'INVALID_CREDENTIALS') {
      return 'Неверный email или пароль.';
    }
    if (error.status === 403 || error.errorCode === 'INVALID_ROLE_CONFIGURATION') {
      return 'Учётная запись не имеет корректной системной роли. Обратитесь к администратору.';
    }
    if (error.status === 400) {
      return error.errorCode === 'CSRF_VALIDATION_FAILED'
        ? 'Сессия безопасности устарела. Повторите попытку входа.'
        : 'Проверьте корректность email и пароля.';
    }
  }
  return 'Не удалось выполнить вход. Повторите попытку позже.';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const checkSession = useCallback(async () => {
    setStatus('loading');
    setAuthError(null);

    try {
      await initializeAntiforgery();
      const currentUser = await fetchCurrentUser();
      setUser(currentUser);
      setStatus('authenticated');
    } catch (error) {
      setUser(null);

      if (isBackendUnavailableError(error)) {
        setStatus('backend_unavailable');
        setAuthError(
          'Не удалось подключиться к серверу авторизации. Проверьте доступность backend API и повторите проверку.'
        );
        return;
      }

      if (error instanceof ApiClientError && error.status === 401) {
        setStatus('unauthenticated');
        setAuthError(null);
        return;
      }

      if (error instanceof ApiClientError && (error.status === 403 || error.errorCode === 'INVALID_ROLE_CONFIGURATION')) {
        setStatus('unauthenticated');
        setAuthError('Учётная запись не имеет допустимой системной роли. Доступ запрещён.');
        return;
      }

      setStatus('unauthenticated');
      setAuthError('Не удалось проверить текущую сессию. Выполните вход повторно.');
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    if (submittingRef.current) {
      return false;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setAuthError(null);

    try {
      const authenticatedUser = await loginWithCredentials(email, password);
      setUser(authenticatedUser);
      setStatus('authenticated');
      return true;
    } catch (error) {
      setUser(null);
      if (isBackendUnavailableError(error)) {
        setAuthError(getSafeAuthErrorMessage(error));
      } else {
        setAuthError(getSafeAuthErrorMessage(error));
      }
      return false;
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    if (submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      await logoutCurrentSession();
    } catch {
      // При сетевом сбое локальная сессия всё равно очищается
    } finally {
      setUser(null);
      setAuthError(null);
      setStatus('unauthenticated');
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        authError,
        isSubmitting,
        login,
        logout,
        retrySessionCheck: checkSession,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
