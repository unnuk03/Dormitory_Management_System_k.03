export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errorCode?: string;
  traceId?: string;
  errors?: Record<string, string[]>;
  [key: string]: unknown;
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body' | 'method' | 'credentials'> {
  method?: string;
  body?: unknown;
  timeoutMs?: number;
  /**
   * HTTP-статусы >= 400, которые вызывающий код обрабатывает как штатный JSON-ответ
   * (например, 503 для /api/health/db).
   */
  allowStatuses?: number[];
  /**
   * Пропустить автоматическую подстановку CSRF-токена (по умолчанию для GET/HEAD уже пропущено).
   */
  skipAntiforgery?: boolean;
}

export interface AntiforgeryTokenResponse {
  headerName: string;
  requestToken: string;
}

interface InMemoryAntiforgeryState {
  headerName: string;
  requestToken: string;
}

const DEFAULT_TIMEOUT_MS = 8000;
const ANTIFORGERY_ENDPOINT = '/api/antiforgery/token';
const DEFAULT_CSRF_HEADER = 'X-XSRF-TOKEN';
const UNSAFE_HTTP_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

let antiforgeryState: InMemoryAntiforgeryState | null = null;
let pendingAntiforgeryRequest: Promise<InMemoryAntiforgeryState> | null = null;

export class ApiClientError extends Error {
  readonly status: number;
  readonly errorCode: string | null;
  readonly isNetworkError: boolean;
  readonly isTimeout: boolean;
  readonly problemDetails: ProblemDetails | null;

  constructor(params: {
    message: string;
    status: number;
    errorCode?: string | null;
    isNetworkError?: boolean;
    isTimeout?: boolean;
    problemDetails?: ProblemDetails | null;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.status = params.status;
    this.errorCode = params.errorCode ?? null;
    this.isNetworkError = params.isNetworkError ?? false;
    this.isTimeout = params.isTimeout ?? false;
    this.problemDetails = params.problemDetails ?? null;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isProblemDetails(value: unknown): value is ProblemDetails {
  if (!isPlainObject(value)) {
    return false;
  }
  return (
    typeof value.title === 'string' ||
    typeof value.detail === 'string' ||
    typeof value.status === 'number' ||
    typeof value.errorCode === 'string' ||
    isPlainObject(value.errors)
  );
}

function getSafeUserMessage(status: number, problem: ProblemDetails | null): string {
  const errorCode = typeof problem?.errorCode === 'string' ? problem.errorCode : null;

  if (errorCode === 'CSRF_VALIDATION_FAILED') {
    return 'Сессия безопасности устарела. Обновите страницу или повторите запрос.';
  }
  if (errorCode === 'DATABASE_UNAVAILABLE' || errorCode === 'DATABASE_NOT_CONFIGURED') {
    return 'База данных временно недоступна.';
  }
  if (errorCode === 'INVALID_ARGUMENT') {
    return 'Переданы некорректные параметры запроса.';
  }
  if (errorCode === 'FORBIDDEN') {
    return 'Недостаточно прав для выполнения операции.';
  }

  if (status === 400 || status === 422) {
    return typeof problem?.detail === 'string' && problem.detail.trim().length > 0 && problem.detail.length <= 200
      ? problem.detail.trim()
      : 'Проверьте корректность введённых данных.';
  }
  if (status === 401) {
    return 'Требуется аутентификация в системе.';
  }
  if (status === 403) {
    return 'Недостаточно прав для доступа к ресурсу.';
  }
  if (status === 404) {
    return 'Запрошенный ресурс не найден.';
  }
  if (status === 409) {
    return typeof problem?.detail === 'string' && problem.detail.trim().length > 0 && problem.detail.length <= 200
      ? problem.detail.trim()
      : 'Операция конфликтует с текущим состоянием данных.';
  }
  if (status === 503) {
    return 'Сервис или база данных временно недоступны.';
  }
  if (status >= 500) {
    return 'Сервис временно недоступен. Повторите попытку позже.';
  }

  return 'Не удалось выполнить запрос к серверу.';
}

async function parseResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205) {
    return null;
  }

  const contentType = response.headers.get('content-type') ?? '';
  const text = await response.text();
  if (!text) {
    return null;
  }

  const looksLikeJson =
    contentType.includes('application/json') ||
    contentType.includes('application/problem+json') ||
    contentType.includes('+json');

  if (looksLikeJson) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return null;
    }
  }

  return null;
}

function buildAbortSignal(timeoutMs: number, externalSignal?: AbortSignal | null): {
  signal: AbortSignal;
  didTimeout: () => boolean;
  cleanup: () => void;
} {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timerId =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      if (timerId !== null) {
        clearTimeout(timerId);
      }
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}

function assertApiPath(url: string): void {
  if (!url.startsWith('/api')) {
    throw new ApiClientError({
      message: 'Разрешены только относительные запросы к /api.',
      status: 0,
    });
  }
}

async function executeFetch(url: string, init: RequestInit, timeoutMs: number): Promise<{ response: Response; data: unknown }> {
  const abort = buildAbortSignal(timeoutMs, init.signal);

  try {
    const response = await fetch(url, {
      ...init,
      credentials: 'include',
      signal: abort.signal,
    });
    const data = await parseResponseBody(response);
    return { response, data };
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw error;
    }

    const isTimeout = abort.didTimeout();
    if (error instanceof DOMException && error.name === 'AbortError' && !isTimeout) {
      throw error;
    }

    throw new ApiClientError({
      message: isTimeout
        ? 'Превышено время ожидания ответа сервера.'
        : 'Сервер недоступен. Проверьте, запущен ли backend API.',
      status: 0,
      isNetworkError: true,
      isTimeout,
    });
  } finally {
    abort.cleanup();
  }
}

export function getStoredAntiforgeryToken(): InMemoryAntiforgeryState | null {
  return antiforgeryState ? { ...antiforgeryState } : null;
}

export function clearAntiforgeryToken(): void {
  antiforgeryState = null;
}

export async function fetchAntiforgeryToken(options?: {
  forceRefresh?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<InMemoryAntiforgeryState> {
  if (!options?.forceRefresh && antiforgeryState?.requestToken) {
    return { ...antiforgeryState };
  }

  if (!options?.forceRefresh && pendingAntiforgeryRequest) {
    return pendingAntiforgeryRequest;
  }

  const requestPromise = (async (): Promise<InMemoryAntiforgeryState> => {
    const { response, data } = await executeFetch(
      ANTIFORGERY_ENDPOINT,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: options?.signal,
      },
      options?.timeoutMs ?? DEFAULT_TIMEOUT_MS
    );

    if (!response.ok) {
      const problem = isProblemDetails(data) ? data : null;
      throw new ApiClientError({
        message: getSafeUserMessage(response.status, problem),
        status: response.status,
        errorCode: typeof problem?.errorCode === 'string' ? problem.errorCode : null,
        problemDetails: problem,
      });
    }

    if (
      !isPlainObject(data) ||
      typeof data.requestToken !== 'string' ||
      data.requestToken.trim().length === 0
    ) {
      throw new ApiClientError({
        message: 'Не удалось получить токен безопасности от сервера.',
        status: response.status,
      });
    }

    const nextState: InMemoryAntiforgeryState = {
      headerName:
        typeof data.headerName === 'string' && data.headerName.trim().length > 0
          ? data.headerName.trim()
          : DEFAULT_CSRF_HEADER,
      requestToken: data.requestToken,
    };

    antiforgeryState = nextState;
    return { ...nextState };
  })();

  pendingAntiforgeryRequest = requestPromise;
  try {
    return await requestPromise;
  } finally {
    if (pendingAntiforgeryRequest === requestPromise) {
      pendingAntiforgeryRequest = null;
    }
  }
}

export async function apiRequest<TResponse>(
  url: string,
  options: ApiRequestOptions = {}
): Promise<TResponse> {
  assertApiPath(url);

  const method = (options.method ?? 'GET').toUpperCase();
  const isUnsafeMethod = UNSAFE_HTTP_METHODS.has(method);
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const allowStatuses = options.allowStatuses ?? [];

  const runOnce = async (forceCsrfRefresh: boolean): Promise<{ response: Response; data: unknown }> => {
    const headers = new Headers(options.headers);
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }

    let requestBody: BodyInit | undefined;
    if (options.body !== undefined && options.body !== null && method !== 'GET' && method !== 'HEAD') {
      if (options.body instanceof FormData || typeof options.body === 'string') {
        requestBody = options.body;
      } else {
        if (!headers.has('Content-Type')) {
          headers.set('Content-Type', 'application/json');
        }
        requestBody = JSON.stringify(options.body);
      }
    }

    if (isUnsafeMethod && !options.skipAntiforgery) {
      const csrf = await fetchAntiforgeryToken({
        forceRefresh: forceCsrfRefresh,
        signal: options.signal ?? undefined,
        timeoutMs,
      });
      headers.set(csrf.headerName, csrf.requestToken);
    }

    return executeFetch(
      url,
      {
        ...options,
        method,
        headers,
        body: requestBody,
      },
      timeoutMs
    );
  };

  let result = await runOnce(false);

  if (
    !result.response.ok &&
    isUnsafeMethod &&
    !options.skipAntiforgery &&
    result.response.status === 400 &&
    isProblemDetails(result.data) &&
    result.data.errorCode === 'CSRF_VALIDATION_FAILED'
  ) {
    clearAntiforgeryToken();
    result = await runOnce(true);
  }

  const { response, data } = result;
  if (response.ok || allowStatuses.includes(response.status)) {
    return data as TResponse;
  }

  const problem = isProblemDetails(data) ? data : null;
  throw new ApiClientError({
    message: getSafeUserMessage(response.status, problem),
    status: response.status,
    errorCode: typeof problem?.errorCode === 'string' ? problem.errorCode : null,
    problemDetails: problem,
  });
}

export const apiClient = {
  get: <TResponse>(url: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<TResponse>(url, { ...options, method: 'GET' }),

  head: (url: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<void>(url, { ...options, method: 'HEAD' }),

  post: <TResponse>(url: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<TResponse>(url, { ...options, method: 'POST', body }),

  put: <TResponse>(url: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<TResponse>(url, { ...options, method: 'PUT', body }),

  patch: <TResponse>(url: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<TResponse>(url, { ...options, method: 'PATCH', body }),

  delete: <TResponse>(url: string, options?: Omit<ApiRequestOptions, 'method'>) =>
    apiRequest<TResponse>(url, { ...options, method: 'DELETE' }),
};
