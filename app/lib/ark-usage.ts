import { appendFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

export async function logArkUsage(route: string, usage: any): Promise<void> {
  if (!usage) return;
  const root = existsSync(path.resolve(process.cwd(), '.ark-chat.json'))
    ? process.cwd()
    : path.resolve(process.cwd(), '..', '..');
  const dir = path.join(root, 'logs');
  const date = new Date().toISOString().slice(0, 10);
  const row = {
    time: new Date().toISOString(),
    provider: 'ark',
    route,
    promptTokens: Number(usage.prompt_tokens || 0),
    completionTokens: Number(usage.completion_tokens || 0),
    totalTokens: Number(usage.total_tokens || 0),
  };
  try {
    await mkdir(dir, { recursive: true });
    await appendFile(path.join(dir, `ark-usage-${date}.jsonl`), JSON.stringify(row) + '\n');
  } catch (error) {
    console.error('[Ark Usage] Failed to save usage:', error);
  }
}
