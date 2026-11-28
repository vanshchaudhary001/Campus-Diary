import { ExtractionError } from './normalize.js';

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB decoded
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

/**
 * Detects the real image type from magic bytes. Extensions and client-declared
 * MIME types are never trusted on their own.
 */
export function detectImageType(buffer: Buffer): AllowedImageType | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export interface ValidatedImage {
  mimeType: AllowedImageType;
  base64: string;
  bytes: number;
  sha256: string;
}

/**
 * Validates an uploaded image before it can reach any provider.
 * Rejects SVG/HTML/executables and anything whose declared type disagrees with
 * its actual bytes.
 */
export function validateImage(input: {
  base64: string;
  declaredMimeType?: string | null;
  crypto: typeof import('node:crypto');
}): ValidatedImage {
  const raw = input.base64?.trim();
  if (!raw) {
    throw new ExtractionError('IMAGE_UNSUPPORTED', 'The uploaded image was empty.');
  }

  // Accept both raw base64 and a data: URL.
  const base64 = raw.startsWith('data:') ? raw.slice(raw.indexOf(',') + 1) : raw;

  let buffer: Buffer;
  try {
    buffer = Buffer.from(base64, 'base64');
  } catch {
    throw new ExtractionError('IMAGE_UNSUPPORTED', 'The uploaded image could not be decoded.');
  }

  if (buffer.length === 0) {
    throw new ExtractionError('IMAGE_UNSUPPORTED', 'The uploaded image was empty.');
  }

  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new ExtractionError(
      'IMAGE_UNSUPPORTED',
      `Images must be 8 MB or smaller. This one is ${(buffer.length / 1024 / 1024).toFixed(1)} MB.`
    );
  }

  const detected = detectImageType(buffer);
  if (!detected) {
    throw new ExtractionError(
      'IMAGE_UNSUPPORTED',
      'Only JPEG, PNG or WebP images are accepted. The uploaded file is not one of those formats.'
    );
  }

  if (input.declaredMimeType && input.declaredMimeType !== detected) {
    throw new ExtractionError(
      'IMAGE_UNSUPPORTED',
      `The file says it is ${input.declaredMimeType} but its contents are ${detected}. Upload rejected.`
    );
  }

  return {
    mimeType: detected,
    base64: buffer.toString('base64'),
    bytes: buffer.length,
    sha256: input.crypto.createHash('sha256').update(buffer).digest('hex'),
  };
}
