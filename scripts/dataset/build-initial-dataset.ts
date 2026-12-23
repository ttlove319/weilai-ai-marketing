import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

type ManifestEntry = {
  path: string;
  bytes: number;
  sha256: string;
};

const repoRoot = process.cwd();
const datasetRoot = path.join(repoRoot, "initial-dataset");

async function pathExists(p: string) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function listFilesRecursive(dir: string): Promise<string[]> {
  const out: string[] = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...(await listFilesRecursive(full)));
    } else if (ent.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function toPosixPath(p: string) {
  return p.split(path.sep).join("/");
}

async function sha256OfFile(filePath: string) {
  const buf = await fs.readFile(filePath);
  return crypto.createHash("sha256").update(buf).digest("hex");
}

async function optimizeBufferByExt(input: Buffer, ext: string) {
  const imagemin = (await import("imagemin")).default;
  const plugins: any[] = [];

  if (ext === ".jpg" || ext === ".jpeg") {
    const jpegtran = (await import("imagemin-jpegtran")).default;
    plugins.push(jpegtran());
  } else if (ext === ".png") {
    const optipng = (await import("imagemin-optipng")).default;
    plugins.push(optipng({ optimizationLevel: 3 }));
  } else if (ext === ".svg") {
    const svgo = (await import("imagemin-svgo")).default;
    plugins.push(svgo());
  } else {
    return input;
  }

  try {
    return await imagemin.buffer(input, { plugins });
  } catch {
    return input;
  }
}

async function copyDirWithOptionalOptimization(params: {
  srcDir: string;
  dstDir: string;
  optimize: boolean;
}) {
  const { srcDir, dstDir, optimize } = params;
  await fs.mkdir(dstDir, { recursive: true });

  const entries = await fs.readdir(srcDir, { withFileTypes: true });
  for (const ent of entries) {
    const src = path.join(srcDir, ent.name);
    const dst = path.join(dstDir, ent.name);
    if (ent.isDirectory()) {
      await copyDirWithOptionalOptimization({ srcDir: src, dstDir: dst, optimize });
      continue;
    }

    if (!ent.isFile()) continue;

    const ext = path.extname(ent.name).toLowerCase();
    const buf = await fs.readFile(src);
    const out = optimize ? await optimizeBufferByExt(buf, ext) : buf;
    await fs.mkdir(path.dirname(dst), { recursive: true });
    await fs.writeFile(dst, out);
  }
}

function buildBootstrapSql() {
  const lines = [
    "-- Initial dataset bootstrap (MySQL)",
    "SET @DB_NAME := 'ai_weilai_wang';",
    "SET @DB_USER := 'ai_weilai_wang';",
    "SET @DB_PASS := 'CHANGE_ME';",
    "SET @DB_HOST := '%';",
    "",
    "SET @stmt := CONCAT('CREATE DATABASE IF NOT EXISTS `', @DB_NAME, '` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');",
    "PREPARE s FROM @stmt; EXECUTE s; DEALLOCATE PREPARE s;",
    "",
    "SET @stmt := CONCAT(",
    "  'CREATE USER IF NOT EXISTS ''',",
    "  @DB_USER,",
    "  '''@''',",
    "  @DB_HOST,",
    "  ''' IDENTIFIED BY ''',",
    "  REPLACE(@DB_PASS, '''', '\\\\'''),",
    "  ''''",
    ");",
    "PREPARE s FROM @stmt; EXECUTE s; DEALLOCATE PREPARE s;",
    "",
    "SET @stmt := CONCAT('GRANT ALL PRIVILEGES ON `', @DB_NAME, '`.* TO ''', @DB_USER, '''@''', @DB_HOST, '''');",
    "PREPARE s FROM @stmt; EXECUTE s; DEALLOCATE PREPARE s;",
    "FLUSH PRIVILEGES;",
    "",
    "SET @stmt := CONCAT('USE `', @DB_NAME, '`');",
    "PREPARE s FROM @stmt; EXECUTE s; DEALLOCATE PREPARE s;",
    "",
  ];
  return lines.join("\n") + "\n";
}

function splitInitSqlToDdlDml(initSql: string) {
  const firstDropMatch = initSql.match(/^DROP TABLE IF EXISTS /m);
  if (!firstDropMatch || firstDropMatch.index == null) {
    return { ddl: initSql, dml: "" };
  }

  const footerMarker = "/*!40101 SET SQL_MODE=@OLD_SQL_MODE */";
  const footerIndex = initSql.lastIndexOf(footerMarker);
  const header = initSql.slice(0, firstDropMatch.index);
  const footer = footerIndex >= 0 ? initSql.slice(footerIndex) : "";
  const body = footerIndex >= 0 ? initSql.slice(firstDropMatch.index, footerIndex) : initSql.slice(firstDropMatch.index);

  const dropRe = /^DROP TABLE IF EXISTS `[^`]+`;\s*$/gm;
  const starts: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = dropRe.exec(body))) starts.push(m.index);
  starts.push(body.length);

  let ddlBody = "";
  let dmlBody = "";

  for (let i = 0; i < starts.length - 1; i++) {
    const seg = body.slice(starts[i], starts[i + 1]);
    const ddlSeg = seg
      .replace(/^LOCK TABLES .*?;\s*$/gm, "")
      .replace(/^UNLOCK TABLES;\s*$/gm, "")
      .replace(/^INSERT INTO[\s\S]*?;\s*$/gm, "")
      .trim();

    if (ddlSeg) ddlBody += ddlSeg + "\n\n";

    const lock = seg.match(/^LOCK TABLES .*?;\s*$/m)?.[0];
    const insert = seg.match(/^INSERT INTO[\s\S]*?;\s*$/m)?.[0];
    const unlock = seg.match(/^UNLOCK TABLES;\s*$/m)?.[0];
    if (lock && insert && unlock) {
      dmlBody += `${lock}\n${insert}\n${unlock}\n\n`;
    }
  }

  return {
    ddl: `${header}${ddlBody}${footer}`,
    dml: `${header}${dmlBody}${footer}`,
  };
}

async function main() {
  await fs.mkdir(datasetRoot, { recursive: true });
  await fs.rm(path.join(datasetRoot, "db"), { recursive: true, force: true });
  await fs.rm(path.join(datasetRoot, "files"), { recursive: true, force: true });
  await fs.rm(path.join(datasetRoot, "system"), { recursive: true, force: true });
  await fs.rm(path.join(datasetRoot, "manifest.json"), { force: true });

  const dbDir = path.join(datasetRoot, "db");
  const filesDir = path.join(datasetRoot, "files");
  const systemDir = path.join(datasetRoot, "system");
  await Promise.all([fs.mkdir(dbDir, { recursive: true }), fs.mkdir(filesDir, { recursive: true }), fs.mkdir(systemDir, { recursive: true })]);

  const initSqlPath = path.join(repoRoot, "database", "init.sql");
  if (!(await pathExists(initSqlPath))) {
    throw new Error("database/init.sql not found. Run node scripts/dump_db.js to generate it first.");
  }

  const backupSqlPath = path.join(repoRoot, "backup_db.sql");
  const ddlSqlPath = path.join(repoRoot, "database", "ddl.sql");
  const dmlSqlPath = path.join(repoRoot, "database", "dml.sql");

  const bootstrapSql = buildBootstrapSql();
  await fs.writeFile(path.join(dbDir, "bootstrap.sql"), bootstrapSql);

  const initSql = await fs.readFile(initSqlPath, "utf8");
  const initFull = `${bootstrapSql}\n${initSql}`;
  await fs.writeFile(path.join(dbDir, "init.full.sql"), initFull);

  await fs.copyFile(initSqlPath, path.join(dbDir, "init.sql"));
  if (await pathExists(ddlSqlPath)) await fs.copyFile(ddlSqlPath, path.join(dbDir, "ddl.sql"));
  if (await pathExists(dmlSqlPath)) await fs.copyFile(dmlSqlPath, path.join(dbDir, "dml.sql"));
  if (await pathExists(backupSqlPath)) await fs.copyFile(backupSqlPath, path.join(dbDir, "backup_db.sql"));

  const split = splitInitSqlToDdlDml(initSql);
  await fs.writeFile(path.join(dbDir, "ddl.sql"), split.ddl);
  await fs.writeFile(path.join(dbDir, "dml.sql"), split.dml);

  const publicDir = path.join(repoRoot, "public");
  const publicUploadsDir = path.join(publicDir, "uploads");
  if (await pathExists(publicUploadsDir)) {
    await copyDirWithOptionalOptimization({
      srcDir: publicUploadsDir,
      dstDir: path.join(filesDir, "public", "uploads"),
      optimize: true,
    });
  }
  await fs.mkdir(path.join(filesDir, "public", "uploads", "crawled"), { recursive: true });
  await fs.writeFile(path.join(filesDir, "public", "uploads", "crawled", ".gitkeep"), "\n");

  const publicRootFiles = await fs.readdir(publicDir, { withFileTypes: true });
  for (const ent of publicRootFiles) {
    if (!ent.isFile()) continue;
    const src = path.join(publicDir, ent.name);
    const dst = path.join(filesDir, "public", ent.name);
    const ext = path.extname(ent.name).toLowerCase();
    const buf = await fs.readFile(src);
    const out = await optimizeBufferByExt(buf, ext);
    await fs.mkdir(path.dirname(dst), { recursive: true });
    await fs.writeFile(dst, out);
  }

  const systemCopies: Array<{ src: string; dst: string }> = [];
  const envExample = path.join(repoRoot, ".env.example");
  if (await pathExists(envExample)) systemCopies.push({ src: envExample, dst: path.join(systemDir, ".env.example") });

  for (const name of ["deploy-production.sh", "nginx.conf", "nginx-fixed.conf", "nginx-optimized.conf"]) {
    const p = path.join(repoRoot, name);
    if (await pathExists(p)) systemCopies.push({ src: p, dst: path.join(systemDir, name) });
  }

  const scriptsDir = path.join(repoRoot, "scripts");
  for (const name of ["install_sql.js", "dump_db.js"]) {
    const p = path.join(scriptsDir, name);
    if (await pathExists(p)) systemCopies.push({ src: p, dst: path.join(systemDir, "scripts", name) });
  }

  for (const { src, dst } of systemCopies) {
    await fs.mkdir(path.dirname(dst), { recursive: true });
    await fs.copyFile(src, dst);
  }

  const files = await listFilesRecursive(datasetRoot);
  const entries: ManifestEntry[] = [];
  for (const file of files) {
    if (path.basename(file) === "manifest.json") continue;
    const stat = await fs.stat(file);
    entries.push({
      path: toPosixPath(path.relative(datasetRoot, file)),
      bytes: stat.size,
      sha256: await sha256OfFile(file),
    });
  }

  entries.sort((a, b) => a.path.localeCompare(b.path));

  const manifest = {
    formatVersion: 1,
    generatedAt: new Date().toISOString(),
    entries,
  };

  await fs.writeFile(path.join(datasetRoot, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
