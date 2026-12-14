import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 12;

export function hashPassword(plain) {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export function comparePassword(plain, hash) {
  if (hash.startsWith('sha256-bcrypt:')) return bcrypt.compare(createHash('sha256').update(plain, 'utf8').digest('base64'), hash.slice(14));
  return bcrypt.compare(plain, hash);
}

export async function hashRegistrationPassword(plain) {
  const digest = createHash('sha256').update(plain, 'utf8').digest('base64');
  return 'sha256-bcrypt:' + await bcrypt.hash(digest, SALT_ROUNDS);
}
