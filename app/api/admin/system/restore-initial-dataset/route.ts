import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs/promises';
import { spawn } from 'child_process';
import bcrypt from 'bcryptjs';
import { prisma } from '@/app/lib/prisma';
import { requirePermission } from '@/app/lib/rbac';
import { revalidatePath } from 'next/cache';

function parseDatabaseUrl(databaseUrl: string) {
  const u = new URL(databaseUrl);
  const dbName = u.pathname.replace(/^\//, '');
  return {
    host: u.hostname,
    port: u.port ? Number(u.port) : 3306,
    user: decodeURIComponent(u.username || ''),
    pass: decodeURIComponent(u.password || ''),
    name: decodeURIComponent(dbName || ''),
  };
}

async function findSqlFile(): Promise<string | null> {
  const candidates = [
    path.join(process.cwd(), 'initial-dataset', 'db', 'init.sql'),
    path.join(process.cwd(), 'initial-dataset', 'db', 'init.full.sql'),
    path.join(process.cwd(), 'database', 'init.sql'),
  ];
  for (const p of candidates) {
    try {
      await fs.access(p);
      return p;
    } catch {}
  }
  return null;
}

async function copyDir(src: string, dest: string) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const ent of entries) {
    const from = path.join(src, ent.name);
    const to = path.join(dest, ent.name);
    if (ent.isDirectory()) {
      await copyDir(from, to);
    } else if (ent.isFile()) {
      await fs.copyFile(from, to);
    }
  }
}

async function restoreAssets(): Promise<boolean> {
  const srcPublic = path.join(process.cwd(), 'initial-dataset', 'files', 'public');
  const dstPublic = path.join(process.cwd(), 'public');
  try {
    await fs.access(srcPublic);
  } catch {
    return false;
  }
  await copyDir(srcPublic, dstPublic);
  return true;
}

async function runScript(args: string[], env: NodeJS.ProcessEnv) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: process.cwd(),
      env,
      shell: false,
    });

    let stderr = '';
    child.stderr.on('data', (d) => {
      stderr += String(d);
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr || `restore failed with code ${code}`));
    });
  });
}

export async function POST(req: Request) {
  try {
    try {
      await requirePermission('system:manage');
    } catch (e: any) {
      return NextResponse.json({ success: false, message: e.message }, { status: 403 });
    }

    const payload = await req.json().catch(() => ({}));
    const confirm = String(payload?.confirm || '');
    if (confirm !== 'IMPORT_ALL') {
      return NextResponse.json(
        { success: false, message: '确认码不正确，请输入 IMPORT_ALL 以继续' },
        { status: 400 },
      );
    }

    const mode = payload?.mode === 'assets' || payload?.mode === 'db' ? payload.mode : 'all';
    const databaseUrl = process.env.DATABASE_URL || '';
    if (!databaseUrl) {
      return NextResponse.json({ success: false, message: '缺少 DATABASE_URL' }, { status: 500 });
    }

    const sqlFile = await findSqlFile();
    if ((mode === 'all' || mode === 'db') && !sqlFile) {
      return NextResponse.json({ success: false, message: '未找到初始数据 SQL 文件' }, { status: 404 });
    }

    let assetsCopied = false;
    let dbRestored = false;

    if (mode === 'all' || mode === 'assets') {
      assetsCopied = await restoreAssets();
    }

    if (mode === 'all' || mode === 'db') {
      const db = parseDatabaseUrl(databaseUrl);
      if (!db.host || !db.user || !db.name) {
        return NextResponse.json({ success: false, message: 'DATABASE_URL 无法解析' }, { status: 500 });
      }

      const env: NodeJS.ProcessEnv = {
        ...process.env,
        DB_HOST: db.host,
        DB_PORT: String(db.port),
        DB_USER: db.user,
        DB_PASS: db.pass,
        DB_NAME: db.name,
        SQL_FILE: sqlFile || '',
      };

      await runScript([path.join(process.cwd(), 'scripts', 'install_sql.js')], env);
      dbRestored = true;

      const newAdminUsername = typeof payload?.adminUsername === 'string' ? payload.adminUsername : '';
      const usernameToUnlock = newAdminUsername || 'admin';
      await prisma.adminuser.updateMany({
        where: { username: usernameToUnlock },
        data: { status: 'active', updatedAt: new Date() },
      });

      const newAdminPassword = typeof payload?.adminPassword === 'string' ? payload.adminPassword : '';
      if (newAdminPassword && usernameToUnlock) {
        const hashed = await bcrypt.hash(newAdminPassword, 10);
        const role = await prisma.adminrole.findFirst({
          where: { name: '超级管理员' },
          select: { id: true },
        });
        await prisma.adminuser.upsert({
          where: { username: usernameToUnlock },
          update: { password: hashed, status: 'active', roleId: role?.id ?? null, updatedAt: new Date() },
          create: {
            username: usernameToUnlock,
            password: hashed,
            name: '超级管理员',
            status: 'active',
            roleId: role?.id ?? null,
            updatedAt: new Date(),
          },
        });
      }

      revalidatePath('/', 'layout');
    }

    return NextResponse.json({
      success: true,
      message: '初始数据导入完成',
      dbRestored,
      assetsCopied,
      sqlFile: sqlFile ? path.relative(process.cwd(), sqlFile) : null,
    });
  } catch (e: any) {
    return NextResponse.json(
      { success: false, message: String(e?.message || e) },
      { status: 500 },
    );
  }
}
