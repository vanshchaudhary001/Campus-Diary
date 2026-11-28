import { z } from 'zod';

export const TaskCategorySchema = z.enum([
  'assignment',
  'exam_prep',
  'project',
  'club',
  'personal',
  'other',
]);

export const EventCategorySchema = z.enum([
  'class',
  'exam',
  'club',
  'meeting',
  'personal',
  'other',
]);

export const PriorityLevelSchema = z.enum(['low', 'normal', 'high', 'urgent']);

export const TaskStatusSchema = z.enum(['todo', 'in_progress', 'done', 'cancelled']);

export const DuePrecisionSchema = z.enum(['datetime', 'date', 'unknown']);

export const CreateTaskSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().max(2000).nullable().optional(),
  courseOrOrganization: z.string().max(100).nullable().optional(),
  category: TaskCategorySchema.default('assignment'),
  priority: PriorityLevelSchema.default('normal'),
  status: TaskStatusSchema.default('todo'),
  dueAt: z.string().datetime().nullable().optional(),
  dueLocalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format must be YYYY-MM-DD').nullable().optional(),
  duePrecision: DuePrecisionSchema.default('unknown'),
  estimatedMinutes: z.number().int().min(1).max(10080).default(60),
  completedMinutes: z.number().int().min(0).default(0),
  sourceNoticeId: z.string().uuid().nullable().optional(),
  sourceItemId: z.string().nullable().optional(),
  tags: z.array(z.string()).default([]),
});

export const UpdateTaskSchema = CreateTaskSchema.partial();

export const BaseEventSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().max(2000).nullable().optional(),
  category: EventCategorySchema.default('class'),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  timezone: z.string().default('Asia/Kolkata'),
  location: z.string().max(200).nullable().optional(),
  sourceNoticeId: z.string().uuid().nullable().optional(),
  locked: z.boolean().default(true),
  status: z.enum(['confirmed', 'cancelled']).default('confirmed'),
});

export const CreateEventSchema = BaseEventSchema.refine(
  (data) => new Date(data.endAt) > new Date(data.startAt),
  {
    message: 'End time must be after start time',
    path: ['endAt'],
  }
);

export const UpdateEventSchema = BaseEventSchema.partial();

export const EvidenceFieldSchema = z.object({
  field: z.string(),
  quote: z.string(),
  basis: z.enum(['stated', 'inferred', 'suggested', 'missing']),
});

export const ExtractedItemSchema = z.object({
  id: z.string().optional(),
  kind: z.enum(['task', 'event']),
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  category: z.string(),
  courseOrOrganization: z.string().nullable().optional(),
  dueLocalDate: z.string().nullable().optional(),
  dueAt: z.string().nullable().optional(),
  duePrecision: DuePrecisionSchema.default('unknown'),
  startAt: z.string().nullable().optional(),
  endAt: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  estimatedMinutes: z.number().int().nullable().optional(),
  prioritySuggestion: PriorityLevelSchema.nullable().optional(),
  certainty: z.enum(['high', 'medium', 'low']).default('medium'),
  evidence: z.array(EvidenceFieldSchema).default([]),
  warnings: z.array(z.string()).default([]),
  isSelected: z.boolean().default(true),
});

export const MAX_NOTICE_CHARS = 20000;
export const MAX_IMAGE_BASE64_CHARS = 12_000_000; // ~8 MB decoded, base64-inflated

export const NoticeExtractRequestSchema = z.object({
  text: z.string().max(MAX_NOTICE_CHARS, `Notice text is limited to ${MAX_NOTICE_CHARS} characters`).optional(),
  imageBase64: z.string().max(MAX_IMAGE_BASE64_CHARS, 'Image is too large').optional(),
  imageMimeType: z.string().max(60).nullable().optional(),
  fileLabel: z.string().max(200).optional(),
  referenceDate: z.string().datetime({ offset: true }).optional(),
  referenceTimezone: z.string().max(60).default('Asia/Kolkata'),
  courseContext: z.string().max(100).optional(),
  mode: z.enum(['live', 'fixture', 'auto']).optional(),
});

export const NoticeConfirmRequestSchema = z.object({
  items: z.array(ExtractedItemSchema).max(20, 'At most 20 items can be confirmed at once'),
  idempotencyKey: z.string().max(120).optional(),
});

export const GeneratePlanRequestSchema = z.object({
  horizonDays: z.number().int().min(1).max(14).default(7),
  startDate: z.string().datetime().optional(),
  maxDailyFocusMinutes: z.number().int().min(30).max(720).optional(),
  minChunkMinutes: z.number().int().min(15).max(120).optional(),
  maxChunkMinutes: z.number().int().min(30).max(240).optional(),
  breakMinutes: z.number().int().min(5).max(60).optional(),
});

export const ApplyPlanRequestSchema = z.object({
  planId: z.string().uuid(),
  inputRevision: z.string(),
});
