import crypto from 'node:crypto';
import type { NoticeExtractionResult } from '@campuspilot/shared';
import { ExtractionError, buildResult } from './normalize.js';
import { FixtureExtractionProvider } from './fixtureProvider.js';
import { GeminiExtractionProvider, readGeminiConfig } from './geminiProvider.js';
import { CovexCodeExtractionProvider } from './covexcodeProvider.js';
import { readCovexCodeConfig } from '../covexcodeClient.js';
import { validateImage, type ValidatedImage } from './imageGuard.js';

export type RequestedMode = 'live' | 'fixture' | 'auto';

export interface ExtractionRequest {
  text: string;
  imageBase64?: string;
  imageMimeType?: string | null;
  referenceDate: string;
  timezone: string;
  courseContext?: string;
  requestedMode?: RequestedMode;
}

export interface ExtractionResultWithMeta {
  result: NoticeExtractionResult;
  /** Stable hash of the source, used for duplicate detection. */
  contentHash: string;
  image: ValidatedImage | null;
}

export const MAX_NOTICE_CHARS = 20000;

/**
 * Chooses between live Gemini and the offline fixture provider.
 *
 * There is deliberately NO silent fallback: if live mode is requested and the
 * provider fails, the caller receives a typed error so the UI can offer the
 * honest alternatives (fixture sample, or manual entry). Fixture output is never
 * presented as AI output.
 */
export class ExtractionService {
  private fixtureProvider = new FixtureExtractionProvider();

  resolveMode(requested: RequestedMode | undefined): 'live' | 'fixture' {
    if (requested === 'live') return 'live';
    if (requested === 'fixture') return 'fixture';
    // 'auto' (or unspecified) follows the deployment default.
    return process.env.AI_MODE === 'live' ? 'live' : 'fixture';
  }

  isLiveConfigured(): boolean {
    return readCovexCodeConfig() !== null || readGeminiConfig() !== null;
  }

  async extractNotice(request: ExtractionRequest): Promise<ExtractionResultWithMeta> {
    const text = request.text ?? '';

    if (text.length > MAX_NOTICE_CHARS) {
      throw new ExtractionError(
        'EMPTY_NOTICE',
        `Notice text is limited to ${MAX_NOTICE_CHARS.toLocaleString()} characters. This one is ${text.length.toLocaleString()}.`
      );
    }

    const image = request.imageBase64
      ? validateImage({
          base64: request.imageBase64,
          declaredMimeType: request.imageMimeType,
          crypto,
        })
      : null;

    if (!text.trim() && !image) {
      throw new ExtractionError('EMPTY_NOTICE', 'Add some notice text or an image before extracting.');
    }

    const mode = this.resolveMode(request.requestedMode);
    const contentHash = image
      ? crypto.createHash('sha256').update(`image:${image.sha256}`).digest('hex')
      : crypto.createHash('sha256').update(text.replace(/\r\n/g, '\n').trim()).digest('hex');

    if (mode === 'fixture') {
      const result = this.fixtureProvider.extract(text, request.referenceDate, Boolean(image));
      return { result, contentHash, image };
    }

    const covexConfig = readCovexCodeConfig();
    const geminiConfig = readGeminiConfig();

    if (!covexConfig && !geminiConfig) {
      throw new ExtractionError(
        'AI_NOT_CONFIGURED',
        'Live AI is not configured on this server. Set COVEXCODE_API_KEY or GEMINI_API_KEY in .env and restart, or use the offline demo sample.'
      );
    }

    let result: NoticeExtractionResult;
    try {
      if (covexConfig && !image) {
        const provider = new CovexCodeExtractionProvider(covexConfig);
        result = await provider.extract({
          text,
          referenceDate: request.referenceDate,
          timezone: request.timezone,
          courseContext: request.courseContext,
        });
      } else if (geminiConfig) {
        const provider = new GeminiExtractionProvider(geminiConfig);
        result = await provider.extract({
          text,
          image: image ? { mimeType: image.mimeType, base64: image.base64 } : undefined,
          referenceDate: request.referenceDate,
          timezone: request.timezone,
          courseContext: request.courseContext,
        });
      } else {
        throw new ExtractionError(
          'IMAGE_UNSUPPORTED',
          'The configured CovexCode model (DeepSeek) supports text notices. For screenshots, please paste the text or configure Gemini vision.'
        );
      }
    } catch (err) {
      if (err instanceof ExtractionError) throw err;
      throw new ExtractionError(
        'PROVIDER_UNAVAILABLE',
        `The AI provider failed: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    }

    return { result, contentHash, image };
  }

  /** Used by /api/health to report configuration without exposing secrets. */
  describeMode() {
    const covexConfig = readCovexCodeConfig();
    const geminiConfig = readGeminiConfig();
    const configured = Boolean(covexConfig || geminiConfig);
    const envMode = process.env.AI_MODE === 'live' ? 'live' : 'demo';
    const provider = covexConfig ? 'covexcode' : geminiConfig ? 'gemini' : 'fixture';
    const model = covexConfig?.model ?? geminiConfig?.model ?? null;
    return {
      envMode,
      liveConfigured: configured,
      provider,
      model: configured ? model : null,
    };
  }
}

export { ExtractionError } from './normalize.js';
export { buildResult };
