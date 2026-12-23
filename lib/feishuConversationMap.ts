import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';

type Entry = { conversationId: string; expiresAt: number };
const dir = path.join(process.cwd(), 'logs');
const file = path.join(dir, 'feishu-conversation-map.json');
const temp = `${file}.tmp`;

function readMap(): Record<string, Entry> {
  try {
    if (!existsSync(file)) return {};
    const now = Date.now();
    return Object.fromEntries(
      Object.entries(JSON.parse(readFileSync(file, 'utf8')) as Record<string, Entry>)
        .filter(([, entry]) => entry?.conversationId && entry.expiresAt > now)
    );
  } catch {
    return {};
  }
}

function writeMap(map: Record<string, Entry>) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(temp, JSON.stringify(map), 'utf8');
  renameSync(temp, file);
}

export function mapFeishuMessage(messageId: string, conversationId: string) {
  const map = readMap();
  map[messageId] = { conversationId, expiresAt: Date.now() + 7 * 86_400_000 };
  writeMap(map);
}

export function getConversationForFeishuMessage(messageId?: string | null) {
  if (!messageId) return null;
  return readMap()[messageId]?.conversationId || null;
}
