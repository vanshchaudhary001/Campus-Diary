import { z } from 'zod';
import crypto from 'node:crypto';
import type {
  EvidenceField,
  ExtractedNoticeItem,
  NoticeExtractionResult,
  PriorityLevel,
} from '@campuspilot/shared';

/** Hard cap on extracted items. Excess items are dropped and explicitly reported. */
export const MAX_EXTRACTED_ITEMS = 20;

export class ExtractionError extends Error {
  constructor(
    public code:
      | 'AI_NOT_CONFIGURED'
      | 'PROVIDER_UNAVAILABLE'
      | 'INVALID_MODEL_OUTPUT'
      | 'FIXTURE_NO_MATCH'
      | 'IMAGE_UNSUPPORTED'
      | 'EMPTY_NOTICE'
      | 'RATE_LIMITED',
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ExtractionError';
  }
}

const TaskCategoryEnum = z.enum([
  'assignment',
  'exam_prep',
  'project',
  'club',
  'personal',
  'other',
]);
const EventCategoryEnum = z.enum(['class', 'exam', 'club', 'meeting', 'personal', 'other']);
const AllCategoryEnum = z.enum([
  'assignment',
  'exam_prep',
  'project',
  'club',
  'personal',
  'other',
  'class',
  'exam',
  'meeting',
]);

const IsoWithOffset = z.string().refine(
  (value) => {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value)) {
      return false;
    }
    return !Number.isNaN(new Date(value).getTime());
  },
  { message: 'Must be an ISO-8601 timestamp with an explicit offset' }
);

const LocalDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD');

const EvidenceSchema = z.object({
  field: z.string().max(60),
  quote: z.string().max(500),
  basis: z.enum(['stated', 'inferred', 'suggested', 'missing']),
});

/**
 * Lenient shape check for whatever the model returned. Field semantics are
 * validated separately in `normalizeExtraction`, so one bad field downgrades a
 * single item instead of failing the whole notice.
 */
export const ModelExtractionSchema = z.object({
  schemaVersion: z.number().optional(),
  noticeSummary: z.string().max(2000).optional(),
  language: z.enum(['en', 'hi', 'mixed', 'unknown']).optional(),
  items: z.array(z.record(z.unknown())).max(200).default([]),
  warnings: z.array(z.string().max(500)).default([]),
});

type RawItem = Record<string, unknown>;

function asString(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function asIso(value: unknown): string | null {
  const str = asString(value, 64);
  if (!str) return null;
  const parsed = IsoWithOffset.safeParse(str);
  return parsed.success ? new Date(str).toISOString() : null;
}

function asLocalDate(value: unknown): string | null {
  const str = asString(value, 10);
  if (!str) return null;
  return LocalDate.safeParse(str).success ? str : null;
}

function asPositiveInt(value: unknown, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  if (rounded < 1 || rounded > max) return null;
  return rounded;
}

function asPriority(value: unknown): PriorityLevel | null {
  if (value === 'low' || value === 'normal' || value === 'high' || value === 'urgent') return value;
  return null;
}

function normalizeEvidence(value: unknown): EvidenceField[] {
  if (!Array.isArray(value)) return [];
  const out: EvidenceField[] = [];
  for (const entry of value.slice(0, 12)) {
    const parsed = EvidenceSchema.safeParse(entry);
    if (parsed.success) out.push(parsed.data);
  }
  return out;
}

/**
 * Turns untrusted model JSON into the app's extraction contract.
 * Never invents a value: an unusable field becomes null plus a review warning.
 */
export function normalizeExtraction(raw: unknown): {
  noticeSummary: string;
  language: 'en' | 'hi' | 'mixed' | 'unknown';
  items: ExtractedNoticeItem[];
  warnings: string[];
} {
  const parsed = ModelExtractionSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ExtractionError(
      'INVALID_MODEL_OUTPUT',
      'The AI response did not match the expected JSON object shape.',
      parsed.error.issues
    );
  }

  const model = parsed.data;
  const warnings: string[] = [...model.warnings];

  const rawItems = model.items as RawItem[];
  if (rawItems.length > MAX_EXTRACTED_ITEMS) {
    warnings.push(
      `The notice produced ${rawItems.length} candidate items; only the first ${MAX_EXTRACTED_ITEMS} were kept. Split the notice if you need the rest.`
    );
  }

  const items: ExtractedNoticeItem[] = [];

  for (const rawItem of rawItems.slice(0, MAX_EXTRACTED_ITEMS)) {
    const kind = rawItem.kind === 'event' ? 'event' : rawItem.kind === 'task' ? 'task' : null;
    if (!kind) {
      warnings.push('Skipped one candidate item because its kind was neither "task" nor "event".');
      continue;
    }

    const title = asString(rawItem.title, 200);
    if (!title) {
      warnings.push('Skipped one candidate item because it had no usable title.');
      continue;
    }

    const itemWarnings = Array.isArray(rawItem.warnings)
      ? (rawItem.warnings as unknown[])
          .filter((w): w is string => typeof w === 'string')
          .slice(0, 10)
          .map((w) => w.slice(0, 500))
      : [];

    const certainty: 'high' | 'medium' | 'low' =
      rawItem.certainty === 'high' || rawItem.certainty === 'medium' || rawItem.certainty === 'low'
        ? rawItem.certainty
        : 'low';

    const categoryRaw = asString(rawItem.category, 40)?.toLowerCase() ?? null;
    const categoryParsed = AllCategoryEnum.safeParse(categoryRaw ?? undefined);

    const base = {
      id: crypto.randomUUID(),
      title,
      description: asString(rawItem.description, 2000),
      courseOrOrganization: asString(rawItem.courseOrOrganization, 100),
      location: asString(rawItem.location, 200),
      certainty,
      evidence: normalizeEvidence(rawItem.evidence),
      warnings: itemWarnings,
      isSelected: true,
    };

    if (kind === 'task') {
      const dueAt = asIso(rawItem.dueAt);
      let dueLocalDate = asLocalDate(rawItem.dueLocalDate);
      let duePrecision: 'datetime' | 'date' | 'unknown' = 'unknown';

      if (dueAt) {
        duePrecision = 'datetime';
        if (!dueLocalDate) dueLocalDate = null;
      } else if (dueLocalDate) {
        duePrecision = 'date';
      }

      if (dueAt === null && asString(rawItem.dueAt, 64)) {
        itemWarnings.push('The model supplied an unparseable due timestamp; it was cleared for review.');
      }
      if (dueLocalDate === null && asString(rawItem.dueLocalDate, 10)) {
        itemWarnings.push('The model supplied an unparseable due date; it was cleared for review.');
      }
      if (duePrecision !== 'datetime' && duePrecision !== 'date') {
        itemWarnings.push('No reliable deadline was stated — saved as an undated task until you confirm one.');
      }

      const rawEstimate = rawItem.estimatedMinutes;
      const estimatedMinutes = asPositiveInt(rawEstimate, 10080);
      if (estimatedMinutes === null && rawEstimate !== null && rawEstimate !== undefined) {
        itemWarnings.push('The suggested effort was outside 1–10080 minutes; it was cleared for review.');
      }

      const category = TaskCategoryEnum.safeParse(
        categoryParsed.success && !['class', 'exam', 'meeting'].includes(categoryParsed.data)
          ? categoryParsed.data
          : undefined
      );

      items.push({
        ...base,
        kind: 'task',
        category: category.success ? category.data : 'other',
        dueLocalDate,
        dueAt,
        duePrecision,
        startAt: null,
        endAt: null,
        estimatedMinutes,
        prioritySuggestion: asPriority(rawItem.prioritySuggestion),
      });
    } else {
      let startAt = asIso(rawItem.startAt);
      let endAt = asIso(rawItem.endAt);

      if (startAt === null && asString(rawItem.startAt, 64)) {
        itemWarnings.push('The model supplied an unparseable start time; it was cleared for review.');
      }
      if (endAt === null && asString(rawItem.endAt, 64)) {
        itemWarnings.push('The model supplied an unparseable end time; it was cleared for review.');
      }

      if (startAt && endAt && new Date(endAt) <= new Date(startAt)) {
        itemWarnings.push('The end time was not after the start time; both were cleared for review.');
        startAt = null;
        endAt = null;
      }

      if (!startAt || !endAt) {
        itemWarnings.push(
          'This event needs a confirmed start and end time before it can be saved to your calendar.'
        );
      }

      const category = EventCategoryEnum.safeParse(
        categoryParsed.success && !['assignment', 'exam_prep', 'project'].includes(categoryParsed.data)
          ? categoryParsed.data
          : undefined
      );

      items.push({
        ...base,
        kind: 'event',
        category: category.success ? category.data : 'other',
        dueLocalDate: null,
        dueAt: null,
        duePrecision: 'unknown',
        startAt,
        endAt,
        estimatedMinutes: null,
        prioritySuggestion: null,
      });
    }
  }

  if (items.length === 0) {
    warnings.push(
      'No actionable obligations were found in this notice. You can still create a task manually.'
    );
  }

  return {
    noticeSummary: asString(model.noticeSummary, 2000) ?? 'Notice processed.',
    language: model.language ?? 'unknown',
    items,
    warnings,
  };
}

export function buildResult(input: {
  normalized: ReturnType<typeof normalizeExtraction>;
  mode: NoticeExtractionResult['mode'];
  provider: NoticeExtractionResult['provider'];
  model: string | null;
  rawInputExcerpt: string;
  extraWarnings?: string[];
}): NoticeExtractionResult {
  return {
    schemaVersion: 1,
    noticeSummary: input.normalized.noticeSummary,
    language: input.normalized.language,
    items: input.normalized.items,
    warnings: [...input.normalized.warnings, ...(input.extraWarnings ?? [])],
    mode: input.mode,
    provider: input.provider,
    model: input.model,
    rawInputExcerpt: input.rawInputExcerpt,
  };
}
