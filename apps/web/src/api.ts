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

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });

  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error?.message || `Request failed with status ${res.status}`);
  }
  return json.data;
}

export const api = {
  getHealth: () => request<any>('/health'),

  getDashboard: () => request<DashboardMetrics>('/v1/dashboard'),

  getTasks: (filters?: { status?: string; category?: string }) => {
    const params = new URLSearchParams(filters as any);
    return request<Task[]>(`/v1/tasks?${params.toString()}`);
  },

  createTask: (data: Partial<Task>) =>
    request<Task>('/v1/tasks', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateTask: (id: string, updates: Partial<Task>) =>
    request<Task>(`/v1/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  toggleTask: (id: string) =>
    request<Task>(`/v1/tasks/${id}/toggle`, {
      method: 'POST',
    }),

  deleteTask: (id: string) =>
    request<{ success: boolean }>(`/v1/tasks/${id}`, {
      method: 'DELETE',
    }),

  getEvents: (range?: { from?: string; to?: string }) => {
    const params = new URLSearchParams(range);
    return request<Event[]>(`/v1/events?${params.toString()}`);
  },

  createEvent: (data: Partial<Event>) =>
    request<Event>('/v1/events', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteEvent: (id: string) =>
    request<{ success: boolean }>(`/v1/events/${id}`, {
      method: 'DELETE',
    }),

  extractNotice: (text: string, mode?: 'live' | 'fixture', courseContext?: string) =>
    request<NoticeExtractionResult & { noticeId: string; isDuplicateNotice: boolean }>('/v1/notices/extract', {
      method: 'POST',
      body: JSON.stringify({
        text,
        mode,
        courseContext,
        referenceDate: new Date().toISOString(),
        referenceTimezone: 'Asia/Kolkata',
      }),
    }),

  confirmNotice: (noticeId: string, items: ExtractedNoticeItem[]) =>
    request<{ success: boolean; savedTasksCount: number; savedEventsCount: number }>(`/v1/notices/${noticeId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),

  getNotices: () => request<any[]>('/v1/notices'),

  previewPlan: (options?: { horizonDays?: number; maxDailyFocusMinutes?: number }) =>
    request<PlanResult>('/v1/plans/preview', {
      method: 'POST',
      body: JSON.stringify(options || {}),
    }),

  applyPlan: (planId: string, inputRevision: string, sessions: any[]) =>
    request<{ success: boolean; appliedSessionsCount: number }>('/v1/plans/apply', {
      method: 'POST',
      body: JSON.stringify({ planId, inputRevision, sessions }),
    }),

  getCurrentPlan: () => request<any>('/v1/plans/current'),

  getConflicts: () => request<{ conflicts: Conflict[]; totalConflicts: number }>('/v1/conflicts'),

  queryCopilot: (query: string) =>
    request<{ answer: string; citations: string[] }>('/v1/copilot/query', {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),

  resetDemo: () =>
    request<{ success: boolean; message: string }>('/v1/demo/reset', {
      method: 'POST',
    }),
};
