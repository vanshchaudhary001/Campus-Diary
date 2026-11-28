export type TaskCategory =
  | 'assignment'
  | 'exam_prep'
  | 'project'
  | 'club'
  | 'personal'
  | 'other';

export type EventCategory =
  | 'class'
  | 'exam'
  | 'club'
  | 'meeting'
  | 'personal'
  | 'other';

export type PriorityLevel = 'low' | 'normal' | 'high' | 'urgent';

export type TaskStatus = 'todo' | 'in_progress' | 'done' | 'cancelled';

export type DuePrecision = 'datetime' | 'date' | 'unknown';

export interface Task {
  id: string;
  profileId: string;
  title: string;
  description: string | null;
  courseOrOrganization: string | null;
  category: TaskCategory;
  priority: PriorityLevel;
  status: TaskStatus;
  dueAt: string | null; // ISO UTC
  dueLocalDate: string | null; // YYYY-MM-DD
  duePrecision: DuePrecision;
  estimatedMinutes: number;
  completedMinutes: number;
  sourceNoticeId: string | null;
  sourceItemId: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Event {
  id: string;
  profileId: string;
  title: string;
  description: string | null;
  category: EventCategory;
  startAt: string; // ISO UTC
  endAt: string; // ISO UTC
  timezone: string;
  location: string | null;
  sourceNoticeId: string | null;
  locked: boolean;
  status: 'confirmed' | 'cancelled';
  sourceItemId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EvidenceField {
  field: string;
  quote: string;
  basis: 'stated' | 'inferred' | 'suggested' | 'missing';
}

export interface ExtractedNoticeItem {
  id: string;
  kind: 'task' | 'event';
  title: string;
  description: string | null;
  category: TaskCategory | EventCategory;
  courseOrOrganization: string | null;
  dueLocalDate: string | null;
  dueAt: string | null;
  duePrecision: DuePrecision;
  startAt: string | null;
  endAt: string | null;
  location: string | null;
  estimatedMinutes: number | null;
  prioritySuggestion: PriorityLevel | null;
  certainty: 'high' | 'medium' | 'low';
  evidence: EvidenceField[];
  warnings: string[];
  isSelected?: boolean;
  isPotentialDuplicate?: boolean;
  duplicateReason?: string;
  duplicateStrength?: 'strong' | 'possible';
  existingEntityId?: string | null;
}

export interface NoticeExtractionResult {
  schemaVersion: number;
  noticeSummary: string;
  language: 'en' | 'hi' | 'mixed' | 'unknown';
  items: ExtractedNoticeItem[];
  warnings: string[];
  mode: 'live' | 'fixture' | 'manual';
  provider: 'gemini' | 'covexcode' | 'fixture' | 'manual';
  model: string | null;
  rawInputExcerpt: string;
}

export interface Notice {
  id: string;
  profileId: string;
  inputType: 'text' | 'image';
  fileLabel: string | null;
  rawText: string;
  contentHash: string;
  extractionMode: 'live' | 'fixture' | 'manual';
  provider: string;
  state: 'draft' | 'confirmed' | 'failed';
  items: ExtractedNoticeItem[];
  warnings: string[];
  createdAt: string;
}

export interface DayAvailability {
  dayOfWeek: number; // 0=Sunday, 1=Monday ... 6=Saturday
  enabled: boolean;
  windows: Array<{ startHour: number; startMinute: number; endHour: number; endMinute: number }>;
}

export interface ProfilePreferences {
  id: string;
  displayName: string;
  timezone: string;
  availability: DayAvailability[];
  minChunkMinutes: number;
  maxChunkMinutes: number;
  breakMinutes: number;
  maxDailyFocusedMinutes: number;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
}

export interface TimeInterval {
  start: Date;
  end: Date;
}

export interface ProposedSession {
  id: string;
  planId: string;
  taskId: string;
  taskTitle: string;
  courseOrOrganization: string | null;
  startAt: string; // ISO UTC
  endAt: string; // ISO UTC
  minutes: number;
  status: 'planned' | 'completed' | 'skipped' | 'cancelled';
  locked: boolean;
  explanation: string;
}

export type ConflictType =
  | 'FIXED_EVENT_OVERLAP'
  | 'LOCKED_SESSION_CONFLICT'
  | 'INSUFFICIENT_CAPACITY_BEFORE_DUE'
  | 'DEADLINE_PASSED'
  | 'DAILY_CAP_REACHED'
  | 'HORIZON_LIMITED'
  | 'NO_AVAILABILITY';

export type RiskReasonCode =
  | 'FIXED_EVENT_OVERLAP'
  | 'LOCKED_SESSION_CONFLICT'
  | 'INSUFFICIENT_CAPACITY_BEFORE_DUE'
  | 'DEADLINE_PASSED'
  | 'HORIZON_LIMITED'
  | 'MISSING_ESTIMATE'
  | 'UNKNOWN_DEADLINE'
  | 'DAILY_CAP_REACHED'
  | 'NO_AVAILABILITY';

export interface Conflict {
  id: string;
  type: ConflictType;
  severity: 'high' | 'medium' | 'warning';
  title: string;
  description: string;
  entitiesInvolved: Array<{ kind: 'task' | 'event' | 'session'; id: string; title: string }>;
  suggestedAction: string;
  overlapMinutes?: number;
}

export interface TaskAllocationSummary {
  taskId: string;
  taskTitle: string;
  remainingMinutes: number;
  scheduledMinutes: number;
  /** Minutes already committed by locked/completed sessions kept from earlier plans. */
  preservedMinutes: number;
  unscheduledMinutes: number;
  status: 'fully_scheduled' | 'partially_scheduled' | 'unscheduled' | 'overdue';
  riskCode?: RiskReasonCode;
  riskReason?: string;
}

/** A session kept from a previously applied plan (locked, or already completed). */
export interface PreservedSession {
  id: string;
  taskId: string;
  taskTitle: string;
  courseOrOrganization?: string | null;
  startAt: string;
  endAt: string;
  minutes: number;
  status: 'planned' | 'completed' | 'skipped' | 'cancelled';
  locked: boolean;
}

export interface PlanResult {
  id: string;
  profileId: string;
  horizonStart: string;
  horizonEnd: string;
  horizonDays: number;
  timezone: string;
  inputRevision: string;
  state: 'preview' | 'applied' | 'archived';
  sessions: ProposedSession[];
  preservedSessions: PreservedSession[];
  conflicts: Conflict[];
  taskSummaries: TaskAllocationSummary[];
  totalRemainingMinutes: number;
  totalScheduledMinutes: number;
  totalPreservedMinutes: number;
  totalUnscheduledMinutes: number;
  generatedAt: string;
}

export interface DashboardMetrics {
  dueTodayCount: number;
  nextSevenDaysCount: number;
  pendingReviewCount: number;
  scheduleConflictsCount: number;
  urgentTasks: Task[];
  todayTimeline: Array<{
    kind: 'event' | 'session';
    id: string;
    title: string;
    category: string;
    startAt: string;
    endAt: string;
    location: string | null;
    status: string;
  }>;
  weeklyWorkloadMinutes: Array<{ date: string; dayName: string; minutes: number }>;
}
