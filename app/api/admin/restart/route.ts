export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import { existsSync } from 'fs';
import path from 'path';

const sh = promisify(exec);
const cwd = process.cwd();

export async function POST() {
  try {
    const outputs: string[] = [];

    // Clear caches
    try {
      const { stdout, stderr } = await sh(
        'rm -rf .next/cache node_modules/.cache || true',
        { cwd }
      );
      outputs.push(stdout, stderr);
    } catch (e) {}

    // Package manager cache clean
    try {
      const yarnLock = existsSync(path.join(cwd, 'yarn.lock'));
      const pnpmLock = existsSync(path.join(cwd, 'pnpm-lock.yaml'));
      const npmLock = existsSync(path.join(cwd, 'package-lock.json'));
      if (yarnLock) {
        const { stdout, stderr } = await sh('yarn cache clean || true', { cwd });
        outputs.push(stdout, stderr);
      } else if (pnpmLock) {
        const { stdout, stderr } = await sh('pnpm store prune || true', { cwd });
        outputs.push(stdout, stderr);
      } else if (npmLock) {
        const { stdout, stderr } = await sh('npm cache clean --force || true', { cwd });
        outputs.push(stdout, stderr);
      }
    } catch (e) {}

    // Restart PM2 process
    try {
      const { stdout, stderr } = await sh('pm2 restart ai-web-portal --update-env && pm2 save', { cwd });
      outputs.push(stdout, stderr);
    } catch {
      // Fallback: restart all
      try {
        const { stdout, stderr } = await sh('pm2 restart all && pm2 save', { cwd });
        outputs.push(stdout, stderr);
      } catch (e) {
        // Try nginx reload
        try {
          const { stdout, stderr } = await sh('systemctl reload nginx || systemctl restart nginx', { cwd });
          outputs.push(stdout, stderr);
        } catch (e2) {}
      }
    }

    return NextResponse.json({ ok: true, logs: outputs.join('\n') });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, error: String(error?.message ?? error) },
      { status: 500 }
    );
  }
}

