const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const { spawn } = require('child_process');

function parseDatabaseUrl(databaseUrl) {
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

async function access(p) {
  try {
    await fsp.access(p);
    return true;
  } catch {
    return false;
  }
}

async function findSqlFile() {
  if (process.env.SQL_FILE && await access(path.resolve(process.env.SQL_FILE))) {
    return path.resolve(process.env.SQL_FILE);
  }

  const candidates = [
    path.join(process.cwd(), 'initial-dataset', 'db', 'init.full.sql'), // 优先 full
    path.join(process.cwd(), 'initial-dataset', 'db', 'init.sql'),
    path.join(process.cwd(), 'database', 'init.sql'),
  ];
  for (const p of candidates) {
    if (await access(p)) return p;
  }
  return null;
}

async function copyDir(src, dest) {
  await fsp.mkdir(dest, { recursive: true });
  const entries = await fsp.readdir(src, { withFileTypes: true });
  for (const ent of entries) {
    const from = path.join(src, ent.name);
    const to = path.join(dest, ent.name);
    if (ent.isDirectory()) {
      await copyDir(from, to);
    } else if (ent.isFile()) {
      await fsp.copyFile(from, to);
    }
  }
}

async function runNodeScript(scriptPath, env) {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath], {
      cwd: process.cwd(),
      env,
      shell: false,
      stdio: 'inherit',
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`script failed with code ${code}`));
    });
  });
}

async function resetAdmin(env) {
  const username = env.RESET_ADMIN_USERNAME || '';
  const password = env.RESET_ADMIN_PASSWORD || '';
  if (!username || !password) return false;

  const bcrypt = require('bcryptjs');
  const mysql = require('mysql2/promise');
  const hashed = await bcrypt.hash(password, 10);

  const conn = await mysql.createConnection({
    host: env.DB_HOST,
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER,
    password: env.DB_PASS,
    multipleStatements: true,
  });

  try {
    await conn.query(`USE \`${env.DB_NAME}\`;`);
    await conn.query(
      'UPDATE `adminuser` SET `password` = ?, `status` = "active", `updatedAt` = NOW(3) WHERE `username` = ?;',
      [hashed, username],
    );
  } finally {
    await conn.end();
  }
  return true;
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL || '';
  if (!databaseUrl) {
    throw new Error('Missing DATABASE_URL');
  }

  const sqlFile = await findSqlFile();
  if (!sqlFile) {
    throw new Error('No SQL file found. Expected initial-dataset/db/init.sql or database/init.sql');
  }

  const db = parseDatabaseUrl(databaseUrl);
  if (!db.host || !db.user || !db.name) {
    throw new Error('DATABASE_URL parse failed');
  }

  const env = {
    ...process.env,
    DB_HOST: db.host,
    DB_PORT: String(db.port),
    DB_USER: db.user,
    DB_PASS: db.pass,
    DB_NAME: db.name,
    SQL_FILE: sqlFile,
  };

  console.log(`Using SQL: ${path.relative(process.cwd(), sqlFile)}`);
  await runNodeScript(path.join(process.cwd(), 'scripts', 'install_sql.js'), env);

  const srcPublic = path.join(process.cwd(), 'initial-dataset', 'files', 'public');
  const dstPublic = path.join(process.cwd(), 'public');
  if (await access(srcPublic)) {
    console.log('Copying initial public assets...');
    await copyDir(srcPublic, dstPublic);
  }

  const reset = await resetAdmin(env);
  if (reset) {
    console.log(`Admin password reset: ${env.RESET_ADMIN_USERNAME}`);
  }

  console.log('Restore complete.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

