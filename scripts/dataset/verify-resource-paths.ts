import fs from "node:fs/promises";
import path from "node:path";

async function pathExists(p: string) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const repoRoot = process.cwd();
  const datasetRoot = path.join(repoRoot, "initial-dataset");
  const sqlPath = path.join(datasetRoot, "db", "init.sql");
  const uploadsDir = path.join(datasetRoot, "files", "public", "uploads");

  if (!(await pathExists(sqlPath))) throw new Error("initial-dataset/db/init.sql not found");
  if (!(await pathExists(uploadsDir))) throw new Error("initial-dataset/files/public/uploads not found");

  const sql = await fs.readFile(sqlPath, "utf8");
  const matches = sql.match(/\/uploads\/[A-Za-z0-9._-]+/g) ?? [];
  const refs = Array.from(new Set(matches)).sort();

  const missing: string[] = [];
  for (const ref of refs) {
    const name = ref.slice("/uploads/".length);
    const p = path.join(uploadsDir, name);
    if (!(await pathExists(p))) missing.push(ref);
  }

  if (missing.length) {
    console.error(`Missing ${missing.length} referenced upload files:`);
    for (const m of missing) console.error(`- ${m}`);
    process.exit(1);
  }

  const files = (await fs.readdir(uploadsDir)).filter((n) => n !== ".gitkeep");
  console.log(`OK: ${refs.length} referenced paths; ${files.length} files in uploads directory`);
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});

