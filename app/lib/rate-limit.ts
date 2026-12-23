import { NextRequest } from 'next/server';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

interface RateLimitConfig {
  limit: number;
  windowMs: number;
  scope?: string;
}

const stateDir = path.join(process.cwd(), 'logs');
const stateFile = path.join(stateDir, 'chat-rate-limit.json');
const stateTempFile = `${stateFile}.tmp`;

function loadTrackers() {
  try {
    if (!existsSync(stateFile)) return new Map<string, { count: number; expiresAt: number }>();
    const parsed = JSON.parse(readFileSync(stateFile, 'utf8')) as Record<string, { count: number; expiresAt: number }>;
    const now = Date.now();
    return new Map(Object.entries(parsed).filter(([, value]) => value?.expiresAt > now));
  } catch (error) {
    console.error('[Rate Limit] Failed to load persisted state:', error);
    return new Map<string, { count: number; expiresAt: number }>();
  }
}

const trackers = loadTrackers();
const LOGIN_FAILURE_LIMIT = 5;
const LOGIN_LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

function persistTrackers() {
  try {
    mkdirSync(stateDir, { recursive: true });
    writeFileSync(stateTempFile, JSON.stringify(Object.fromEntries(trackers)), 'utf8');
    renameSync(stateTempFile, stateFile);
  } catch (error) {
    console.error('[Rate Limit] Failed to persist state:', error);
  }
}

function pruneTrackers() {
  const now = Date.now();
  for (const [key, value] of trackers.entries()) {
    if (now > value.expiresAt) {
      trackers.delete(key);
    }
  }
}

function getClientIp(request: NextRequest) {
  // Nginx overwrites X-Real-IP; clients can prepend arbitrary X-Forwarded-For values.
  return request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown-ip';
}

function getLoginFailureKey(request: NextRequest, username: string) {
  const normalizedUsername = username.trim().toLowerCase() || '<invalid>';
  const usernameHash = createHash('sha256').update(normalizedUsername).digest('hex');
  return `login-failure:${getClientIp(request)}:${usernameHash}`;
}

export function getLoginLockout(request: NextRequest, username: string) {
  const key = getLoginFailureKey(request, username);
  const now = Date.now();
  const record = trackers.get(key);

  if (!record) return { success: true };
  if (now > record.expiresAt) {
    trackers.delete(key);
    persistTrackers();
    return { success: true };
  }
  if (record.count < LOGIN_FAILURE_LIMIT) return { success: true };

  return {
    success: false,
    retryAfter: Math.max(1, Math.ceil((record.expiresAt - now) / 1000)),
  };
}

export function recordLoginFailure(request: NextRequest, username: string) {
  const key = getLoginFailureKey(request, username);
  const now = Date.now();
  const existing = trackers.get(key);
  const record = !existing || now > existing.expiresAt
    ? { count: 1, expiresAt: now + LOGIN_LOCKOUT_WINDOW_MS }
    : existing;

  if (record === existing) record.count += 1;
  if (record.count >= LOGIN_FAILURE_LIMIT) {
    // The fifth failure starts a full lock period, rather than only using the
    // remainder of the original observation window.
    record.expiresAt = now + LOGIN_LOCKOUT_WINDOW_MS;
  }

  trackers.set(key, record);
  persistTrackers();

  return record.count >= LOGIN_FAILURE_LIMIT
    ? { success: false, retryAfter: Math.ceil(LOGIN_LOCKOUT_WINDOW_MS / 1000) }
    : { success: true };
}

export function clearLoginFailures(request: NextRequest, username: string) {
  if (trackers.delete(getLoginFailureKey(request, username))) {
    persistTrackers();
  }
}

export function rateLimit(request: NextRequest, config: RateLimitConfig = { limit: 5, windowMs: 60 * 1000 }) {
  // Prune if too large to prevent memory leaks
  if (trackers.size > 10000) {
    pruneTrackers();
    persistTrackers();
  }

  const ip = getClientIp(request);
  const key = `${config.scope || 'default'}:${ip}`;
  const now = Date.now();
  
  // Clean up expired entries
  const record = trackers.get(key);
  
  if (!record || now > record.expiresAt) {
    trackers.set(key, {
      count: 1,
      expiresAt: now + config.windowMs
    });
    persistTrackers();
    return { success: true };
  }
  
  if (record.count >= config.limit) {
    return { 
        success: false, 
        retryAfter: Math.ceil((record.expiresAt - now) / 1000) 
    };
  }
  
  record.count++;
  persistTrackers();
  return { success: true };
}
