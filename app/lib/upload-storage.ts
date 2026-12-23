import path from 'path';

// Next.js standalone runs with .next/standalone as its working directory.
// Uploaded files must live outside that generated directory so builds preserve them.
const runtimeRoot = process.cwd().endsWith(path.join('.next', 'standalone'))
  ? path.resolve(process.cwd(), '..', '..')
  : process.cwd();

export const uploadDirectory = path.join(runtimeRoot, 'public', 'uploads');

export function resolveUploadPath(segments: string[]): string | null {
  const fullPath = path.resolve(uploadDirectory, ...segments);
  return fullPath.startsWith(`${uploadDirectory}${path.sep}`) ? fullPath : null;
}
