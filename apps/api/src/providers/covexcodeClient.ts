import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export interface CovexCodeConfig {
  endpoint: string;
  model: string;
  apiKey: string;
  timeoutMs: number;
}

/**
 * Reads CovexCode configuration from process.env, falling back to ~/.covexcode/config.toml
 */
export function readCovexCodeConfig(): CovexCodeConfig | null {
  if (process.env.AI_MODE === 'demo' || process.env.NODE_ENV === 'test') {
    return null;
  }

  // 1. Try environment variables
  let apiKey = process.env.COVEXCODE_API_KEY?.trim() || process.env.BOXCODE_API_KEY?.trim();
  let endpoint = process.env.COVEXCODE_ENDPOINT?.trim() || process.env.BOXCODE_ENDPOINT?.trim();
  let model = process.env.COVEXCODE_MODEL?.trim() || process.env.BOXCODE_MODEL?.trim();

  // 2. Fall back to ~/.covexcode/config.toml if available
  if (!apiKey) {
    try {
      const configPath = path.join(os.homedir(), '.covexcode', 'config.toml');
      if (fs.existsSync(configPath)) {
        const content = fs.readFileSync(configPath, 'utf8');
        const keyMatch = content.match(/api_key\s*=\s*["']([^"']+)["']/);
        const epMatch = content.match(/endpoint\s*=\s*["']([^"']+)["']/);
        const modelMatch = content.match(/model\s*=\s*["']([^"']+)["']/);
        if (keyMatch) apiKey = keyMatch[1].trim();
        if (epMatch) endpoint = epMatch[1].trim();
        if (modelMatch) model = modelMatch[1].trim();
      }
    } catch {
      /* ignore file read error */
    }
  }

  if (!apiKey) return null;

  return {
    apiKey,
    endpoint: (endpoint || 'https://llm.covexcode.com/v1').replace(/\/+$/, ''),
    model: model || 'deepseek-v4-flash',
    timeoutMs: Number(process.env.COVEXCODE_TIMEOUT_MS) || 30000,
  };
}

/**
 * Executes a JSON chat completion against the OpenAI-compatible CovexCode endpoint.
 */
export async function covexcodeGenerateJson(args: {
  system: string;
  user: string;
  maxOutputTokens?: number;
}): Promise<unknown> {
  const config = readCovexCodeConfig();
  if (!config) {
    throw new Error('CovexCode is not configured');
  }

  const response = await fetch(`${config.endpoint}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      messages: [
        { role: 'system', content: args.system },
        { role: 'user', content: args.user },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
      max_tokens: args.maxOutputTokens ?? 2000,
    }),
    signal: AbortSignal.timeout(config.timeoutMs),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    throw new Error(`CovexCode responded with HTTP ${response.status}: ${errorBody}`);
  }

  const payload = (await response.json()) as any;
  const content = payload?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('CovexCode returned an empty response');
  }

  try {
    return JSON.parse(content);
  } catch (err) {
    throw new Error('CovexCode returned malformed JSON');
  }
}
