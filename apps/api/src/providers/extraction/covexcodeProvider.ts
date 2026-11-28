import {
  EXTRACTION_SYSTEM_PROMPT,
  PROMPT_VERSION,
  buildContextBlock,
} from './prompt.js';
import {
  ExtractionError,
  ModelExtractionSchema,
  buildResult,
  normalizeExtraction,
} from './normalize.js';
import { readCovexCodeConfig, type CovexCodeConfig } from '../covexcodeClient.js';
import type { NoticeExtractionResult } from '@campuspilot/shared';

export interface CovexCodeInput {
  text: string;
  referenceDate: string;
  timezone: string;
  courseContext?: string;
}

export class CovexCodeExtractionProvider {
  constructor(private config: CovexCodeConfig) {}

  get providerName() {
    return 'covexcode' as const;
  }

  async extract(input: CovexCodeInput): Promise<NoticeExtractionResult> {
    const contextBlock = buildContextBlock(input);
    const userPrompt = `${contextBlock}\n\nNotice text to parse:\n"""\n${input.text}\n"""`;

    let response: Response;
    try {
      response = await fetch(`${this.config.endpoint}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          model: this.config.model,
          messages: [
            { role: 'system', content: EXTRACTION_SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.1,
          max_tokens: 3000,
        }),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
    } catch (err: any) {
      if (err?.name === 'TimeoutError' || err?.message?.includes('timeout')) {
        throw new ExtractionError(
          'PROVIDER_UNAVAILABLE',
          'CovexCode took too long to respond. The notice was not saved.'
        );
      }
      throw new ExtractionError(
        'PROVIDER_UNAVAILABLE',
        `Could not reach CovexCode endpoint (${this.config.endpoint}).`
      );
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      if (response.status === 429) {
        throw new ExtractionError(
          'RATE_LIMITED',
          'CovexCode token quota exhausted for today. The server-side cap resets at UTC midnight.'
        );
      }
      if (response.status === 401 || response.status === 403) {
        throw new ExtractionError(
          'AI_NOT_CONFIGURED',
          'CovexCode API key was refused by the server. Please check your credentials.'
        );
      }
      throw new ExtractionError(
        'PROVIDER_UNAVAILABLE',
        `CovexCode returned HTTP ${response.status}: ${errorText.slice(0, 200)}`
      );
    }

    let payload: any;
    try {
      payload = await response.json();
    } catch {
      throw new ExtractionError('INVALID_MODEL_OUTPUT', 'CovexCode did not return valid JSON.');
    }

    const content = payload?.choices?.[0]?.message?.content;
    if (!content) {
      throw new ExtractionError('INVALID_MODEL_OUTPUT', 'CovexCode returned an empty completion.');
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(content);
    } catch {
      throw new ExtractionError('INVALID_MODEL_OUTPUT', 'CovexCode completion was not valid JSON.');
    }

    const parse = ModelExtractionSchema.safeParse(parsedJson);
    if (!parse.success) {
      throw new ExtractionError(
        'INVALID_MODEL_OUTPUT',
        `CovexCode output did not match the expected extraction schema: ${parse.error.issues[0]?.message}`
      );
    }

    const normalized = normalizeExtraction(parse.data);

    return buildResult({
      normalized,
      mode: 'live',
      provider: 'covexcode',
      model: this.config.model,
      rawInputExcerpt: input.text.slice(0, 300),
    });
  }
}
