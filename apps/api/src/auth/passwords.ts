import crypto from 'node:crypto';

/**
 * Derives a cryptographic hash of a password using Node's built-in scrypt KDF.
 * Generates a per-user 16-byte random salt if not provided.
 */
export async function hashPassword(
  password: string,
  salt?: string
): Promise<{ hash: string; salt: string }> {
  const userSalt = salt || crypto.randomBytes(16).toString('hex');
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, userSalt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      resolve({
        hash: derivedKey.toString('hex'),
        salt: userSalt,
      });
    });
  });
}

/**
 * Constant-time password verification preventing timing-attack leaks.
 */
export async function verifyPassword(
  password: string,
  hash: string,
  salt: string
): Promise<boolean> {
  const computed = await hashPassword(password, salt);
  const hashBuffer = Buffer.from(hash, 'hex');
  const computedBuffer = Buffer.from(computed.hash, 'hex');
  if (hashBuffer.length !== computedBuffer.length) {
    return false;
  }
  return crypto.timingSafeEqual(hashBuffer, computedBuffer);
}
