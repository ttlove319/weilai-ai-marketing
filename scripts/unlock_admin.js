const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

function applyArgs() {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--url' && args[i + 1]) {
      process.env.DATABASE_URL = args[i + 1];
      i++;
      continue;
    }
    if ((a === '--username' || a === '--user') && args[i + 1]) {
      process.env.ADMIN_USERNAME = args[i + 1];
      i++;
      continue;
    }
  }
}

function tryLoadDotenv(dotenvPath) {
  try {
    require('dotenv').config({ path: dotenvPath });
    return true;
  } catch {
    return false;
  }
}

function loadDatabaseUrlFromEnvFiles() {
  if (process.env.DATABASE_URL) return null;

  const cwd = process.cwd();
  const candidates = [
    path.join(cwd, '.env'),
    path.join(cwd, '.env.local'),
    path.join(cwd, '.env.production'),
  ].filter((p) => fs.existsSync(p));

  const siteId = process.env.SITE_ID || '';
  const sitesDir = path.join(cwd, 'sites');
  if (fs.existsSync(sitesDir) && fs.statSync(sitesDir).isDirectory()) {
    if (siteId) {
      const p = path.join(sitesDir, siteId, '.env');
      if (fs.existsSync(p)) candidates.unshift(p);
    } else {
      const p = path.join(sitesDir, 'default', '.env');
      if (fs.existsSync(p)) candidates.unshift(p);
    }
  }

  for (const p of candidates) {
    tryLoadDotenv(p);
    if (process.env.DATABASE_URL) return p;
  }

  return candidates[0] || null;
}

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

async function main() {
  applyArgs();
  const envPathUsed = loadDatabaseUrlFromEnvFiles();
  const databaseUrl = process.env.DATABASE_URL || '';
  if (!databaseUrl) {
    const hint =
      `Missing DATABASE_URL.\n` +
      `Fix one of:\n` +
      `1) Create a .env with DATABASE_URL in current folder (or sites/<SITE_ID>/.env)\n` +
      `2) Set env var then run:\n` +
      `   PowerShell:  $env:DATABASE_URL='mysql://user:pass@127.0.0.1:3306/db'; node scripts/unlock_admin.js\n`;
    throw new Error(hint);
  }

  const username = process.env.ADMIN_USERNAME || 'admin';
  const db = parseDatabaseUrl(databaseUrl);
  if (!db.host || !db.user || !db.name) throw new Error('DATABASE_URL parse failed');

  const conn = await mysql.createConnection({
    host: db.host,
    port: db.port || 3306,
    user: db.user,
    password: db.pass,
    multipleStatements: true,
  });

  try {
    await conn.query(`USE \`${db.name}\`;`);
    const [result] = await conn.query(
      'UPDATE `adminuser` SET `status`="active", `updatedAt`=NOW(3) WHERE `username`=?;',
      [username],
    );
    if (envPathUsed) {
      console.log(`Loaded env: ${envPathUsed}`);
    }
    console.log(`Unlocked admin: ${username}`);
    console.log(result);
  } finally {
    await conn.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
