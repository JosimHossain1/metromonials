import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function findSeedDataDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'data'),
    path.resolve(__dirname, '../../data'),
    path.resolve(__dirname, '../../../data'),
    path.resolve(__dirname, '../../../../data'),
  ];
  for (const dir of candidates) {
    if (existsSync(path.join(dir, 'users.json'))) {
      return dir;
    }
  }
  return path.resolve(process.cwd(), 'data');
}

const SEED_DATA_DIR = findSeedDataDir();
const RUNTIME_DATA_DIR = IS_SERVERLESS ? '/tmp/metromonial-data' : SEED_DATA_DIR;

// Per-file sequential lock map to prevent concurrent JSON write corruption
const fileLocks = new Map<string, Promise<unknown>>();

function withFileLock<T>(filename: string, task: () => Promise<T>): Promise<T> {
  const prev = fileLocks.get(filename) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(task);
  fileLocks.set(filename, next);
  return next;
}

function resolveRuntimePath(filename: string): string {
  const clean = path.basename(filename);
  return path.join(RUNTIME_DATA_DIR, clean);
}

async function ensureSeededInRuntime(filename: string): Promise<string> {
  const clean = path.basename(filename);
  const runtimePath = path.join(RUNTIME_DATA_DIR, clean);

  if (!IS_SERVERLESS) return runtimePath;

  await fs.mkdir(RUNTIME_DATA_DIR, { recursive: true });
  if (!existsSync(runtimePath)) {
    const seedPath = path.join(SEED_DATA_DIR, clean);
    if (existsSync(seedPath)) {
      await fs.copyFile(seedPath, runtimePath);
    }
  }
  return runtimePath;
}

export async function readJSON<T>(filename: string, fallback: T): Promise<T> {
  const filePath = await ensureSeededInRuntime(filename);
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
    await fs.mkdir(RUNTIME_DATA_DIR, { recursive: true });
    const filePath = resolveRuntimePath(filename);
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
    const filePath = await ensureSeededInRuntime(filename);
    await fs.mkdir(RUNTIME_DATA_DIR, { recursive: true });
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
