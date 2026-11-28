import { readGeminiConfig, type GeminiConfig } from './extraction/geminiProvider.js';

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

export { readGeminiConfig };
export type { GeminiConfig };

/**
 * Small text/JSON generator shared by the copilot, advisor and analytics
 * endpoints. Server-side only; the key never reaches the browser.
 *
 * Throws on any failure so callers can fall back to deterministic output that is
 * honestly labelled as such.
 */
export async function geminiGenerateJson(args: {
  system: string;
  user: string;
  maxOutputTokens?: number;
}): Promise<unknown> {
  const config = readGeminiConfig();
  if (!config) {
    throw new Error('Gemini is not configured');
  }

  const url = `${GEMINI_ENDPOINT}/${encodeURIComponent(config.model)}:generateContent`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': config.apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: args.system }] },
      contents: [{ role: 'user', parts: [{ text: args.user }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: args.maxOutputTokens ?? 900,
        responseMimeType: 'application/json',
      },
    }),
    signal: AbortSignal.timeout(config.timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Gemini responded with HTTP ${response.status}`);
  }

  const payload = (await response.json()) as any;
  const parts = payload?.candidates?.[0]?.content?.parts;
  const text = Array.isArray(parts)
    ? parts.map((p: any) => (typeof p?.text === 'string' ? p.text : '')).join('')
    : '';

  if (!text.trim()) throw new Error('Gemini returned an empty response');

  const cleaned = text.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
  return JSON.parse(cleaned);
}
