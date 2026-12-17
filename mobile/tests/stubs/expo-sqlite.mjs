import { DatabaseSync } from 'node:sqlite';

const database = new DatabaseSync(':memory:');
let failedWrites = 0;

export function failListeningWrites(count) { failedWrites = count; }

/** Exercise the real SQL and schema against SQLite without a native device. */
export async function openDatabaseAsync() {
  return {
    async execAsync(sql) { database.exec(sql); },
    async runAsync(sql, params = []) {
      if (sql.includes('INSERT INTO listening_stats') && failedWrites > 0) {
        failedWrites--;
        throw new Error('Temporary database failure');
      }
      return database.prepare(sql).run(...params);
    },
    async getFirstAsync(sql, params = []) { return database.prepare(sql).get(...params) ?? null; },
    async getAllAsync(sql, params = []) { return database.prepare(sql).all(...params); },
  };
}
