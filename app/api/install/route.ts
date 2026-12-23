import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { spawn } from 'child_process';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

export async function GET() {
  const lockFile = path.join(process.cwd(), 'install.lock');
  try {
    await fs.access(lockFile);
    return NextResponse.json({ installed: true });
  } catch {
    return NextResponse.json({ installed: false });
  }
}

export async function POST(request: Request) {
  // 1. Check if already installed
  const lockFile = path.join(process.cwd(), 'install.lock');
  try {
    await fs.access(lockFile);
    return NextResponse.json({ error: '系统已安装，请勿重复操作。如需重新安装，请先删除 install.lock 文件。' }, { status: 400 });
  } catch {
    // File doesn't exist, proceed
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return NextResponse.json({ error: '无效的请求数据' }, { status: 400 });
  }

  const { 
    db_host, db_port, db_user, db_pass, db_name,
    site_name, site_url,
    admin_user, admin_pass, admin_email 
  } = body;

  if (!admin_user) {
    return NextResponse.json({ error: '管理员用户名不能为空' }, { status: 400 });
  }

  const databaseUrl = `mysql://${encodeURIComponent(db_user)}:${encodeURIComponent(db_pass)}@${db_host}:${db_port}/${encodeURIComponent(db_name)}`;
  
  // Set env for current process (needed for PrismaClient later)
  process.env.DATABASE_URL = databaseUrl;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (msg: string) => {
        controller.enqueue(encoder.encode(msg + '\n'));
      };

      const runCommand = (command: string, args: string[], env: NodeJS.ProcessEnv) => {
        return new Promise<void>((resolve, reject) => {
          const child = spawn(command, args, { 
            env: { ...process.env, ...env },
            shell: true 
          });

          child.stdout.on('data', (data) => {
            const lines = data.toString().split('\n');
            lines.forEach((line: string) => {
              if (line.trim()) send(`[INFO] ${line.trim()}`);
            });
          });

          child.stderr.on('data', (data) => {
             const lines = data.toString().split('\n');
             lines.forEach((line: string) => {
               if (line.trim()) send(`[LOG] ${line.trim()}`);
             });
          });

          child.on('close', (code) => {
            if (code === 0) {
              resolve();
            } else {
              reject(new Error(`Command failed with code ${code}`));
            }
          });
          
          child.on('error', (err) => {
             reject(err);
          });
        });
      };

      try {
        send('--- 开始安装系统 ---');
        
        // 1. Environment Check
        send('正在检查运行环境...');
        
        try {
            await runCommand('node', ['-v'], process.env);
        } catch (e) {
            send('[WARN] 无法获取 Node 版本');
        }

        // Check if data files exist
        const contentPath = path.join(process.cwd(), 'app', 'data', 'content.json');
        const settingsPath = path.join(process.cwd(), 'app', 'data', 'settings.json');
        
        try {
            await fs.access(contentPath);
            send('[INFO] 发现内容数据文件 content.json');
        } catch {
            send('[WARN] 未找到 content.json，将使用空数据初始化');
        }

        try {
            await fs.access(settingsPath);
            send('[INFO] 发现配置数据文件 settings.json');
        } catch {
            send('[WARN] 未找到 settings.json，将使用默认配置');
        }

        // 2. Database Connection Check & Push
        send(`正在连接数据库 ${db_host}:${db_port}...`);
        
        // Force refresh environment variables for the child process
        const childEnv = {
          ...process.env,
          DATABASE_URL: databaseUrl,
          DB_HOST: db_host,
          DB_PORT: db_port,
          DB_USER: db_user,
          DB_PASS: db_pass,
          DB_NAME: db_name
        };

        // Check for database/init.sql
        const initSqlPath = path.join(process.cwd(), 'database', 'init.sql');
        let useSqlBackup = false;
        try {
            await fs.access(initSqlPath);
            useSqlBackup = true;
            send('发现完整数据库备份 (database/init.sql)，将使用此备份进行安装...');
        } catch {
            send('未发现数据库备份，将使用标准流程 (Schema Sync)...');
        }

        if (useSqlBackup) {
             send('正在导入数据库备份 (此过程可能需要几秒钟)...');
             await runCommand('node', ['scripts/install_sql.js'], childEnv);
             send('数据库备份导入完成。');
             
             // Apply any schema updates that might be newer than the backup
             send('正在同步最新数据库结构 (db push)...');
             await runCommand('npx', ['prisma', 'db', 'push', '--accept-data-loss'], childEnv);

             // Still run generate to ensure Prisma Client is ready
             if (process.platform !== 'win32') {
                 send('正在生成 Prisma Client (generate)...');
                 try {
                    await runCommand('npx', ['prisma', 'generate'], childEnv);
                 } catch (e) {
                    send('[WARN] Prisma Client 生成失败 (非致命错误): ' + (e as Error).message);
                 }
             } else {
                 send('检测到 Windows 环境，跳过 Prisma Client 生成 (避免文件锁定)。');
             }

        } else {
            send('正在同步数据库结构 (db push)...');
            // Use full path or npx directly. npx should work if in path.
            // On windows, npx might be npx.cmd, but shell: true handles it.
            await runCommand('npx', ['prisma', 'db', 'push', '--accept-data-loss'], childEnv);
            
            if (process.platform !== 'win32') {
                send('正在生成 Prisma Client (generate)...');
                try {
                    await runCommand('npx', ['prisma', 'generate'], childEnv);
                } catch (e) {
                     send('[WARN] Prisma Client 生成失败 (非致命错误): ' + (e as Error).message);
                }
            } else {
                 send('检测到 Windows 环境，跳过 Prisma Client 生成 (避免文件锁定)。');
            }
            
            send('数据库结构同步完成。');

            // 3. Seed
            send('正在初始化基础数据 (db seed)...');
            await runCommand('npx', ['prisma', 'db', 'seed'], childEnv);
            send('基础数据初始化完成。');
        }
        
        // 4. Create/Update Super Admin (Unified Flow)
        send('正在设置管理员账号...');
        const prisma = new PrismaClient({
          datasources: {
            db: {
              url: databaseUrl,
            },
          },
        });
        try {
          const hashedPassword = await bcrypt.hash(admin_pass, 10);
          
          // Create Role
          let adminRole = await prisma.adminrole.findUnique({ where: { name: '超级管理员' } });
          if (!adminRole) {
            adminRole = await prisma.adminrole.create({
              data: {
                name: '超级管理员',
                description: '拥有系统所有权限',
                updatedAt: new Date(),
              }
            });
          }

          // Create User
          await prisma.adminuser.upsert({
            where: { username: admin_user },
            update: {
              password: hashedPassword,
              email: admin_email,
              roleId: adminRole.id,
              status: 'active',
              updatedAt: new Date(),
            },
            create: {
              username: admin_user,
              password: hashedPassword,
              name: '超级管理员',
              email: admin_email,
              roleId: adminRole.id,
              status: 'active',
              updatedAt: new Date(),
            }
          });

          // Update Settings
          await prisma.settings.updateMany({
            data: {
              siteName: site_name,
              siteUrl: site_url,
              adminPassword: hashedPassword
            }
          });
          
          send('管理员账号创建成功。');
        } catch (dbErr: any) {
          console.error('Database operation failed details:', dbErr);
          throw new Error(`数据库操作失败: ${dbErr.message || dbErr} (Code: ${dbErr.code || 'UNKNOWN'})`);
        } finally {
          await prisma.$disconnect();
        }

        // 5. Write Config Files
        send('正在写入配置文件...');
        
        // Write lock file
        await fs.writeFile(lockFile, `Installed at ${new Date().toISOString()}`);
        
        // Write .env
        const envContent = `
DATABASE_URL="${databaseUrl}"
JWT_SECRET="${Buffer.from(Math.random().toString()).toString('base64')}"
NEXT_PUBLIC_SITE_NAME="${site_name}"
NEXT_PUBLIC_SITE_URL="${site_url || ''}"
ADMIN_USERNAME="${admin_user}"
`.trim();

        await fs.writeFile(path.join(process.cwd(), '.env'), envContent);
        send('配置文件写入完成。');
        
        send('SUCCESS: 安装成功！');
        controller.close();

      } catch (error: any) {
        send(`ERROR: ${error.message}`);
        console.error('Installation error:', error);
        controller.close();
      }
    }
  });

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Transfer-Encoding': 'chunked',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
