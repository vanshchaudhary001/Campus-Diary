import { covexcodeGenerateJson, readCovexCodeConfig } from './covexcodeClient.js';
import { geminiGenerateJson, readGeminiConfig } from './geminiClient.js';

export function isAiConfigured(): boolean {
  return readCovexCodeConfig() !== null || readGeminiConfig() !== null;
}

export function getAiProviderInfo(): { provider: 'covexcode' | 'gemini' | 'none'; model: string | null } {
  const covex = readCovexCodeConfig();
  if (covex) return { provider: 'covexcode', model: covex.model };
  const gemini = readGeminiConfig();
  if (gemini) return { provider: 'gemini', model: gemini.model };
  return { provider: 'none', model: null };
}

/**
 * Universal JSON generation helper that prefers CovexCode (DeepSeek) if configured,
 * falling back to Gemini if available, or throwing if unconfigured.
 */
export async function generateAiJson(args: {
  system: string;
  user: string;
  maxOutputTokens?: number;
}): Promise<unknown> {
  const covex = readCovexCodeConfig();
  if (covex) {
    return covexcodeGenerateJson(args);
  }
  const gemini = readGeminiConfig();
  if (gemini) {
    return geminiGenerateJson(args);
  }
  throw new Error('No AI provider configured');
}
