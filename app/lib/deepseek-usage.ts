import fs from 'node:fs';
import path from 'node:path';

type Usage = { prompt_tokens?: unknown; completion_tokens?: unknown; total_tokens?: unknown };

// Record billing counters only. Never log prompts, responses, or API credentials.
export function logDeepSeekUsage(route: string, usage: Usage | null | undefined) {
  const now = new Date();
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const promptTokens = Number(usage?.prompt_tokens);
  const completionTokens = Number(usage?.completion_tokens);
  const totalTokens = Number(usage?.total_tokens);
  const record = {
    timestamp: now.toISOString(),
    route,
    promptTokens: Number.isFinite(promptTokens) ? promptTokens : null,
    completionTokens: Number.isFinite(completionTokens) ? completionTokens : null,
    totalTokens: Number.isFinite(totalTokens) ? totalTokens : null,
  };
  try {
    const cwd = process.cwd();
    const siteRoot = path.basename(cwd) === 'standalone' && path.basename(path.dirname(cwd)) === '.next'
      ? path.resolve(cwd, '../..') : cwd;
    const directory = process.env.DEEPSEEK_USAGE_LOG_DIR || path.join(siteRoot, 'logs');
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    fs.appendFileSync(path.join(directory, `deepseek-usage-${day}.jsonl`), JSON.stringify(record) + '\n', { mode: 0o600 });
  } catch (error) {
    console.error('[DeepSeek usage] Could not write usage log:', error);
  }
  console.info('[DeepSeek usage]', JSON.stringify(record));
}
