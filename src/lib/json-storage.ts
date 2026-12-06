import fs from 'node:fs/promises';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');

// Per-file sequential lock map to prevent concurrent JSON write corruption
const fileLocks = new Map<string, Promise<unknown>>();

function withFileLock<T>(filename: string, task: () => Promise<T>): Promise<T> {
  const prev = fileLocks.get(filename) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(task);
  fileLocks.set(filename, next);
  return next;
}

function resolveDataPath(filename: string): string {
  const clean = path.basename(filename);
  return path.join(DATA_DIR, clean);
}

export async function readJSON<T>(filename: string, fallback: T): Promise<T> {
  const filePath = resolveDataPath(filename);
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      await writeJSON(filename, fallback);
      return fallback;
    }
    throw err;
  }
}

export async function writeJSON<T>(filename: string, data: T): Promise<void> {
  return withFileLock(filename, async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const filePath = resolveDataPath(filename);
    const tmpPath = `${filePath}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
    const serialized = JSON.stringify(data, null, 2);
    await fs.writeFile(tmpPath, serialized, 'utf-8');
    await fs.rename(tmpPath, filePath);
  });
}

export async function updateJSON<T>(
  filename: string,
  fallback: T,
  updater: (current: T) => T | Promise<T>,
): Promise<T> {
  return withFileLock(filename, async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const filePath = resolveDataPath(filename);
    let current: T;
    try {
      const raw = await fs.readFile(filePath, 'utf-8');
      current = JSON.parse(raw) as T;
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
        current = fallback;
      } else {
        throw err;
      }
    }
    const updated = await updater(current);
    const tmpPath = `${filePath}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(updated, null, 2), 'utf-8');
    await fs.rename(tmpPath, filePath);
    return updated;
  });
}
