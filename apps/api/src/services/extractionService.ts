/**
 * Backwards-compatible re-export.
 *
 * The extraction implementation moved to `apps/api/src/providers/extraction`
 * so the provider abstraction, prompt version and validators live together.
 * Existing imports of `services/extractionService.js` keep working.
 */
export {
  ExtractionService,
  ExtractionError,
  buildResult,
  MAX_NOTICE_CHARS,
  type ExtractionRequest,
  type ExtractionResultWithMeta,
  type RequestedMode,
} from '../providers/extraction/index.js';
