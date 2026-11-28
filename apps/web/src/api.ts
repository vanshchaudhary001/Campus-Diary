import {
  Task,
  Event,
  DashboardMetrics,
  NoticeExtractionResult,
  ExtractedNoticeItem,
  PlanResult,
  Conflict,
} from '@campuspilot/shared';

const BASE_URL = '/api';

export class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number,
    public fieldErrors?: Array<{ field: string; message: string }>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const TOKEN_KEY = 'campuspilot_auth_token';

export function getStoredToken(): string | null {
  try {
    return typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (typeof window !== 'undefined') {
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
      } else {
        localStorage.removeItem(TOKEN_KEY);
      }
    }
  } catch {}
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (options?.headers) {
    if (options.headers instanceof Headers) {
      options.headers.forEach((val, key) => {
        headers[key] = val;
      });
    } else if (Array.isArray(options.headers)) {
      for (const [k, v] of options.headers) {
        headers[k] = v;
      }
    } else {
      Object.assign(headers, options.headers);
    }
  }

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${url}`, {
      credentials: 'include',
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      'Could not reach the Campus Diary server. Check that it is running.',
      'NETWORK_ERROR',
      0
    );
  }

  const json = await res.json().catch(() => null);

  if (!res.ok) {
    throw new ApiError(
      json?.error?.message || `Request failed with status ${res.status}`,
      json?.error?.code || 'REQUEST_FAILED',
      res.status,
      json?.error?.fieldErrors
    );
  }

  return json?.data !== undefined ? json.data : json;
}

export interface ExtractNoticeOptions {
  mode?: 'live' | 'fixture' | 'auto';
  courseContext?: string;
  imageBase64?: string;
  imageMimeType?: string;
  fileLabel?: string;
}

export const api = {
  getHealth: () =>
    request<{
      status: string;
      database: string;
      ai: { mode: string; liveConfigured: boolean; model: string | null; provider: string };
    }>('/health'),

  getDashboard: () => request<DashboardMetrics>('/v1/dashboard'),

  getTasks: (filters?: { status?: string; category?: string }) => {
    const params = new URLSearchParams(filters as any);
    const qs = params.toString();
    return request<Task[]>(`/v1/tasks${qs ? `?${qs}` : ''}`);
  },

  createTask: (data: Partial<Task>) =>
    request<Task>('/v1/tasks', { method: 'POST', body: JSON.stringify(data) }),

  updateTask: (id: string, updates: Partial<Task>) =>
    request<Task>(`/v1/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(updates) }),

  toggleTask: (id: string) => request<Task>(`/v1/tasks/${id}/toggle`, { method: 'POST' }),

  deleteTask: (id: string) => request<{ success: boolean }>(`/v1/tasks/${id}`, { method: 'DELETE' }),

  getEvents: (range?: { from?: string; to?: string }) => {
    const params = new URLSearchParams(range as any);
    const qs = params.toString();
    return request<Event[]>(`/v1/events${qs ? `?${qs}` : ''}`);
  },

  createEvent: (data: Partial<Event>) =>
    request<Event>('/v1/events', { method: 'POST', body: JSON.stringify(data) }),

  updateEvent: (id: string, updates: Partial<Event>) =>
    request<Event>(`/v1/events/${id}`, { method: 'PATCH', body: JSON.stringify(updates) }),

  deleteEvent: (id: string) => request<{ success: boolean }>(`/v1/events/${id}`, { method: 'DELETE' }),

  // ---- Notices -------------------------------------------------------------
  getNoticeSamples: () => request<Array<{ id: string; label: string; text: string }>>('/v1/notices/samples'),

  extractNotice: (options: ExtractNoticeOptions & { text?: string }) =>
    request<
      NoticeExtractionResult & {
        noticeId: string;
        isDuplicateNotice: boolean;
        previousNoticeId: string | null;
        imageByteSize: number | null;
      }
    >('/v1/notices/extract', {
      method: 'POST',
      body: JSON.stringify({
        text: options.text,
        mode: options.mode,
        courseContext: options.courseContext,
        imageBase64: options.imageBase64,
        imageMimeType: options.imageMimeType,
        fileLabel: options.fileLabel,
        referenceDate: new Date().toISOString(),
        referenceTimezone: 'Asia/Kolkata',
      }),
    }),

  confirmNotice: (noticeId: string, items: ExtractedNoticeItem[]) =>
    request<{
      success: boolean;
      savedTasksCount: number;
      savedEventsCount: number;
      alreadyConfirmed?: boolean;
      skippedDuplicateTitles?: string[];
      savedTasks?: Task[];
      savedEvents?: Event[];
    }>(`/v1/notices/${noticeId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),

  getNotices: () =>
    request<
      Array<{
        id: string;
        inputType: string;
        fileLabel: string | null;
        excerpt: string | null;
        extractionMode: string;
        provider: string;
        model: string | null;
        state: string;
        itemCount: number;
        warnings: string[];
        createdAt: string;
        confirmedAt: string | null;
        sourceDeletedAt: string | null;
      }>
    >('/v1/notices'),

  getNotice: (id: string) => request<any>(`/v1/notices/${id}`),

  deleteNoticeSource: (id: string) =>
    request<{ success: boolean; message: string }>(`/v1/notices/${id}/source`, { method: 'DELETE' }),

  // ---- Plans ---------------------------------------------------------------
  previewPlan: (options?: {
    horizonDays?: number;
    maxDailyFocusMinutes?: number;
    minChunkMinutes?: number;
    maxChunkMinutes?: number;
    breakMinutes?: number;
  }) =>
    request<PlanResult>('/v1/plans/preview', {
      method: 'POST',
      body: JSON.stringify(options || {}),
    }),

  applyPlan: (planId: string, inputRevision: string) =>
    request<{ success: boolean; appliedSessionsCount: number; alreadyApplied?: boolean; message?: string }>(
      '/v1/plans/apply',
      { method: 'POST', body: JSON.stringify({ planId, inputRevision }) }
    ),

  getCurrentPlan: () => request<any>('/v1/plans/current'),

  setSessionStatus: (sessionId: string, status: 'completed' | 'skipped' | 'planned') =>
    request<{ success: boolean; alreadyCompleted?: boolean }>(
      `/v1/plans/sessions/${sessionId}/status`,
      { method: 'POST', body: JSON.stringify({ status }) }
    ),

  setSessionLock: (sessionId: string, locked: boolean) =>
    request<{ success: boolean; locked: boolean }>(`/v1/plans/sessions/${sessionId}/lock`, {
      method: 'PATCH',
      body: JSON.stringify({ locked }),
    }),

  getConflicts: () => request<{ conflicts: Conflict[]; totalConflicts: number }>('/v1/conflicts'),

  getAnalytics: () => request<any>('/v1/analytics'),

  getAiWorkloadForecast: () => request<any>('/v1/analytics/ai-insights'),

  getNotifications: () => request<any[]>('/v1/notifications'),

  recordFocusSession: (taskId: string, minutesSpent: number, notes?: string) =>
    request<any>('/v1/focus/record', {
      method: 'POST',
      body: JSON.stringify({ taskId, minutesSpent, notes }),
    }),

  getPreferences: () => request<any>('/v1/preferences'),

  updatePreferences: (data: any) =>
    request<any>('/v1/preferences', { method: 'PATCH', body: JSON.stringify(data) }),

  getStrategicAdvice: () =>
    request<{
      strategySummary: string;
      actionablePointers: string[];
      riskMitigation: string;
      suggestedSequence: string[];
      source: 'gemini' | 'deterministic';
      sourceNote: string;
    }>('/v1/plans/advise', { method: 'POST' }),

  getIcsExportUrl: () => `${BASE_URL}/v1/events/export.ics`,

  queryCopilot: (query: string) =>
    request<{
      answer: string;
      citations: string[];
      source: 'gemini' | 'deterministic';
      sourceNote: string;
    }>('/v1/copilot/query', { method: 'POST', body: JSON.stringify({ query }) }),

  resetDemo: () =>
    request<{ success: boolean; message: string }>('/v1/demo/reset', { method: 'POST' }),

  // --- Auth endpoints ---
  register: async (data: { email: string; password: string; displayName: string; university?: string; semester?: string }) => {
    const res = await request<{ user: any; token: string }>('/v1/auth/register', { method: 'POST', body: JSON.stringify(data) });
    if (res?.token) setStoredToken(res.token);
    return res;
  },

  login: async (data: { email: string; password: string; rememberMe?: boolean }) => {
    const res = await request<{ user: any; token: string }>('/v1/auth/login', { method: 'POST', body: JSON.stringify(data) });
    if (res?.token) setStoredToken(res.token);
    return res;
  },

  logout: async () => {
    setStoredToken(null);
    return request<{ ok: boolean; message: string }>('/v1/auth/logout', { method: 'POST' });
  },

  getMe: () =>
    request<{ user: any; profile: any }>('/v1/auth/me'),

  loginDemo: async () => {
    const res = await request<{ user: any; token: string; message: string }>('/v1/auth/demo', { method: 'POST' });
    if (res?.token) setStoredToken(res.token);
    return res;
  },

  forgotPassword: (email: string) =>
    request<{ ok: boolean; message: string; simulatedResetUrl?: string; token?: string }>('/v1/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, newPassword: string) =>
    request<{ ok: boolean; message: string }>('/v1/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    }),
};
