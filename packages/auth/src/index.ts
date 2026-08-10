import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';

/**
 * Hash string value using bcrypt.
 */
export async function hashValue(value: string, saltRounds = 12): Promise<string> {
  return bcrypt.hash(value, saltRounds);
}

/**
 * Compare plain value with a bcrypt hash.
 */
export async function compareValue(value: string, hashedValue: string): Promise<boolean> {
  return bcrypt.compare(value, hashedValue);
}

/**
 * Sign JWT token.
 */
export function signToken(
  payload: string | Buffer | object,
  secret: string,
  expiresIn: string | number
): string {
  return jwt.sign(payload, secret, { expiresIn: expiresIn as any });
}

/**
 * Verify JWT token.
 */
export function verifyToken<T>(token: string, secret: string): T {
  return jwt.verify(token, secret) as T;
}
