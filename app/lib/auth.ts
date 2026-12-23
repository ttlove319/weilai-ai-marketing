import bcrypt from 'bcryptjs';

export async function hashPassword(password: string) {
  return await bcrypt.hash(password, 10);
}

export async function verifyPassword(plain: string, hashed: string) {
  // Handle legacy plain text passwords
  if (!hashed.startsWith('$2')) {
    return plain === hashed;
  }
  return await bcrypt.compare(plain, hashed);
}
