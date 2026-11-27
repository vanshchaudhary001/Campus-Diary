import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

const DB_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

const DB_PATH = process.env.DATABASE_PATH || path.join(DB_DIR, 'campuspilot.db');

let instance: DatabaseSync | null = null;

export function getDatabase(): DatabaseSync {
  if (!instance) {
    instance = new DatabaseSync(DB_PATH);
    // Enable WAL mode & foreign keys for high performance and integrity
    instance.exec('PRAGMA foreign_keys = ON;');
  }
  return instance;
}

export function closeDatabase(): void {
  if (instance) {
    instance.close();
    instance = null;
  }
}
