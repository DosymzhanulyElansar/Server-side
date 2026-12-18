// History stored in data/history.json with fs/promises only (no sync calls).
// All operations go through one promise queue, so two simultaneous requests
// never read-modify-write the file at the same time and no record is lost.

import { readFile, writeFile, rename, mkdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export class StorageError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'StorageError';
  }
}

// Resolved on every call, so tests can point HISTORY_FILE to a temporary file.
function filePath() {
  return process.env.HISTORY_FILE ? path.resolve(process.env.HISTORY_FILE) : path.join(ROOT, 'data', 'history.json');
}

let queue = Promise.resolve();
function enqueue(task) {
  const run = queue.then(task);
  queue = run.catch(() => {}); // a failed task must not block the next ones
  return run;
}

async function load() {
  let text;
  try {
    text = await readFile(filePath(), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return []; // missing file means empty history
    throw new StorageError('Cannot read the history file', { cause: err });
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new StorageError('The history file is corrupted', { cause: err });
  }
  if (!Array.isArray(data)) throw new StorageError('The history file must contain a JSON array');
  return data;
}

async function save(records) {
  const target = filePath();
  await mkdir(path.dirname(target), { recursive: true });
  const tmp = `${target}.tmp`;
  await writeFile(tmp, JSON.stringify(records, null, 2) + '\n', 'utf8');
  await rename(tmp, target); // atomic replace: a crash never leaves a half-written file
}

/** Creates the file with the given records when it does not exist yet. */
export function ensureFile(initialRecords = []) {
  return enqueue(async () => {
    try {
      await access(filePath());
    } catch {
      await save(initialRecords);
    }
  });
}

/** Newest first. Without a limit, returns everything. */
export function getHistory(limit) {
  return enqueue(async () => {
    const records = (await load()).reverse();
    return limit === undefined ? records : records.slice(0, limit);
  });
}

export function addRecord({ input, result, createdAt = new Date().toISOString() }) {
  return enqueue(async () => {
    const records = await load(); // throws on a corrupted file instead of overwriting it
    const record = { id: crypto.randomUUID(), input, result, createdAt };
    records.push(record);
    await save(records);
    return record;
  });
}

export function clearHistory() {
  return enqueue(() => save([]));
}
