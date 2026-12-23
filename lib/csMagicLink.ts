import crypto from 'crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { SignJWT, jwtVerify } from 'jose';

const SITE_ORIGIN = 'https://www.weilai.wang';
const TTL_MS = 30 * 60 * 1000;
const REUSE_WINDOW_MS = 2 * 60 * 1000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-placeholder-jwt-secret-change-me';
const secretKey = new TextEncoder().encode(JWT_SECRET);

type CodeEntry = {
  conversationId: string;
  adminUsername: string;
  expiresAt: number;
  usedAt?: number;
};

/** Prefer durable project logs/ (survives standalone rebuild); fallback to cwd/logs. */
function resolveLogsDir() {
  const cwd = process.cwd();
  if (cwd.replace(/\\/g, '/').endsWith('/.next/standalone')) {
    return path.join(cwd, '..', '..', 'logs');
  }
  return path.join(cwd, 'logs');
}

const dir = resolveLogsDir();
const file = path.join(dir, 'cs-magic-codes.json');
const temp = `${file}.tmp`;

function readStore(): Record<string, CodeEntry> {
  try {
    if (!existsSync(file)) return {};
    const now = Date.now();
    return Object.fromEntries(
      Object.entries(JSON.parse(readFileSync(file, 'utf8')) as Record<string, CodeEntry>).filter(
        ([, e]) => e?.conversationId && e.expiresAt > now
      )
    );
  } catch {
    return {};
  }
}

function writeStore(map: Record<string, CodeEntry>) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(temp, JSON.stringify(map), 'utf8');
  renameSync(temp, file);
}

function randomCode() {
  return crypto.randomBytes(16).toString('base64url');
}

export type CsMagicPayload = {
  code: string;
  conversationId: string;
  adminUsername: string;
};

/** Create a short opaque code bound to a conversation. */
export async function createCsMagicToken(conversationId: string, adminUsername?: string) {
  const store = readStore();
  let code = randomCode();
  while (store[code]) code = randomCode();
  store[code] = {
    conversationId,
    adminUsername: adminUsername || process.env.ADMIN_USERNAME || 'admin',
    expiresAt: Date.now() + TTL_MS,
  };
  writeStore(store);
  return code;
}

async function verifyLegacyJwt(token: string): Promise<CsMagicPayload | null> {
  if (!token || token.split('.').length < 3) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey);
    if ((payload as any).purpose !== 'cs_feishu_magic') return null;
    const conversationId = String((payload as any).conversationId || '');
    const adminUsername = String((payload as any).adminUsername || process.env.ADMIN_USERNAME || 'admin');
    if (!conversationId) return null;
    return { code: token, conversationId, adminUsername };
  } catch {
    return null;
  }
}

export async function verifyCsMagicToken(code: string): Promise<CsMagicPayload | null> {
  if (!code) return null;
  // Legacy long JWT links from first ship
  if (code.includes('.')) {
    return verifyLegacyJwt(code);
  }
  if (code.length < 8 || code.length > 64) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return null;
  const store = readStore();
  const entry = store[code];
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) return null;
  if (entry.usedAt && Date.now() - entry.usedAt > REUSE_WINDOW_MS) return null;
  return {
    code,
    conversationId: entry.conversationId,
    adminUsername: entry.adminUsername,
  };
}

export function markCsMagicUsed(code: string, conversationId: string) {
  if (code.includes('.')) return; // JWT one-shot not tracked in store
  const store = readStore();
  const entry = store[code];
  if (!entry) return;
  if (!entry.usedAt) {
    entry.usedAt = Date.now();
    store[code] = entry;
    writeStore(store);
  }
}

export async function buildCsDetailUrl(conversationId: string, adminUsername?: string) {
  const code = await createCsMagicToken(conversationId, adminUsername);
  return `${SITE_ORIGIN}/cs/g/${code}`;
}
