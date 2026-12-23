import { cpSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const standaloneRoot = path.join(projectRoot, '.next', 'standalone');

const copies = [
  [path.join(projectRoot, '.next', 'static'), path.join(standaloneRoot, '.next', 'static')],
  [path.join(projectRoot, 'public'), path.join(standaloneRoot, 'public')],
];

for (const [source, destination] of copies) {
  if (!existsSync(source)) {
    throw new Error(`Standalone asset source does not exist: ${source}`);
  }
  mkdirSync(path.dirname(destination), { recursive: true });
  cpSync(source, destination, { recursive: true, force: true });
  console.log(`[postbuild] Copied ${path.relative(projectRoot, source)} -> ${path.relative(projectRoot, destination)}`);
}
