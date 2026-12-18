import { apiClient, ApiClientError } from './client';

export interface ApiHealthResponse {
  status: string;
  service: string;
  environment: string;
  timestampUtc: string;
}

export interface DatabaseHealthResponse {
  status: string;
  database: string;
  reachable: boolean;
  errorCode: string | null;
  message: string | null;
  checkedAtUtc: string;
}

export type BackendConnectionState =
  | 'checking'
  | 'healthy'
  | 'database_unavailable'
  | 'api_unavailable';

export interface BackendHealthSnapshot {
  state: BackendConnectionState;
  apiReachable: boolean;
  databaseReachable: boolean;
  checkedAtUtc: string;
  summaryText: string;
}

function isValidApiHealth(value: unknown): value is ApiHealthResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Partial<ApiHealthResponse>;
  return (
    typeof candidate.status === 'string' &&
    candidate.service === 'Dormitory.Api' &&
    typeof candidate.timestampUtc === 'string'
  );
}

function isValidDatabaseHealth(value: unknown): value is DatabaseHealthResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Partial<DatabaseHealthResponse>;
  return (
    typeof candidate.status === 'string' &&
    typeof candidate.database === 'string' &&
    typeof candidate.reachable === 'boolean'
  );
}

export async function checkApiHealth(signal?: AbortSignal): Promise<ApiHealthResponse> {
  const data = await apiClient.get<unknown>('/api/health', {
    signal,
    timeoutMs: 4000,
  });

  if (!isValidApiHealth(data)) {
    throw new ApiClientError({
      message: 'Сервер API вернул некорректный ответ.',
      status: 502,
      isNetworkError: true,
    });
  }

  return data;
}

export async function checkDatabaseHealth(signal?: AbortSignal): Promise<DatabaseHealthResponse> {
  const data = await apiClient.get<unknown>('/api/health/db', {
    signal,
    timeoutMs: 5000,
    allowStatuses: [503],
  });

  if (!isValidDatabaseHealth(data)) {
    throw new ApiClientError({
      message: 'Не удалось определить состояние базы данных.',
      status: 502,
      isNetworkError: true,
    });
  }

  return data;
}

export async function checkBackendHealth(signal?: AbortSignal): Promise<BackendHealthSnapshot> {
  const nowIso = new Date().toISOString();

  try {
    const apiHealth = await checkApiHealth(signal);
    if (apiHealth.status.toLowerCase() !== 'healthy') {
      return {
        state: 'api_unavailable',
        apiReachable: false,
        databaseReachable: false,
        checkedAtUtc: apiHealth.timestampUtc || nowIso,
        summaryText: 'Сервер API недоступен (работает локальный режим)',
      };
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }

    return {
      state: 'api_unavailable',
      apiReachable: false,
      databaseReachable: false,
      checkedAtUtc: nowIso,
      summaryText: 'Сервер API недоступен (работает локальный режим)',
    };
  }

  try {
    const dbHealth = await checkDatabaseHealth(signal);
    if (dbHealth.reachable && dbHealth.status.toLowerCase() === 'healthy') {
      return {
        state: 'healthy',
        apiReachable: true,
        databaseReachable: true,
        checkedAtUtc: dbHealth.checkedAtUtc || nowIso,
        summaryText: 'API и PostgreSQL доступны',
      };
    }

    return {
      state: 'database_unavailable',
      apiReachable: true,
      databaseReachable: false,
      checkedAtUtc: dbHealth.checkedAtUtc || nowIso,
      summaryText: 'API доступен, но PostgreSQL недоступна',
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }

    return {
      state: 'database_unavailable',
      apiReachable: true,
      databaseReachable: false,
      checkedAtUtc: nowIso,
      summaryText: 'API доступен, но статус PostgreSQL не подтверждён',
    };
  }
}
