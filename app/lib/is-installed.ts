import fs from 'fs';
import path from 'path';

/**
 * Checks if the system is installed by looking for the install.lock file.
 * This should only be called from server components or API routes.
 */
export function isInstalled(): boolean {
  try {
    const lockFile = path.resolve(process.cwd(), 'install.lock');
    return fs.existsSync(lockFile);
  } catch (error) {
    return false;
  }
}
