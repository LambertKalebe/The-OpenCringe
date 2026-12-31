import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { decodeDataset, encodeDataset } from '@/core/dataset/codec';

import { describe, parseSettings, settingsToRows } from './settings';
import type { AnalysisStore, AnalysisSummary, Report } from './types';

const DB_NAME = 'opencringe.db';
const SCHEMA_VERSION = 2;

interface Row {
  id: number;
  title: string;
  created_at: number;
  updated_at: number;
  names: string;
  total: number;
  range_from: number | null;
  range_to: number | null;
}

const COLUMNS = 'id, title, created_at, updated_at, names, total, range_from, range_to';

function readNames(json: string): string[] {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value.map(String) : [];
  } catch {
    return [];
  }
}

const toSummary = (r: Row): AnalysisSummary => ({
  id: r.id,
  title: r.title,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  names: readNames(r.names),
  total: r.total,
  range: r.range_from !== null && r.range_to !== null ? { from: r.range_from, to: r.range_to } : null,
});

async function migrate(db: SQLiteDatabase): Promise<void> {
  // secure_delete zera o conteúdo apagado; sem WAL, não sobra cópia em outro arquivo.
  await db.execAsync('PRAGMA journal_mode = DELETE; PRAGMA secure_delete = ON; PRAGMA foreign_keys = ON;');
  const version = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (version > SCHEMA_VERSION) throw new Error(`Banco de uma versão mais nova (${version})`);
  if (version < 1) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        CREATE TABLE analyses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL,
          names TEXT NOT NULL,
          total INTEGER NOT NULL,
          range_from INTEGER,
          range_to INTEGER
        );
        CREATE TABLE datasets (
          analysis_id INTEGER PRIMARY KEY REFERENCES analyses(id) ON DELETE CASCADE,
          data TEXT NOT NULL
        );
        CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        PRAGMA user_version = 1;
      `);
    });
  }
  if (version < 2) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        CREATE TABLE reports (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          analysis_id INTEGER NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
          created_at INTEGER NOT NULL,
          task TEXT NOT NULL,
          question TEXT NOT NULL,
          model TEXT NOT NULL,
          text TEXT NOT NULL
        );
        CREATE INDEX reports_by_analysis ON reports (analysis_id);
        PRAGMA user_version = 2;
      `);
    });
  }
}

export async function openStore(): Promise<AnalysisStore> {
  const db = await openDatabaseAsync(DB_NAME);
  try {
    await migrate(db);
  } catch (error) {
    await db.closeAsync().catch(() => undefined);
    throw error;
  }

  // Transações dividem a mesma conexão: uma escrita por vez.
  let queue: Promise<unknown> = Promise.resolve();
  function write<T>(task: () => Promise<T>): Promise<T> {
    const next = queue.then(task, task);
    queue = next.catch(() => undefined);
    return next;
  }

  return {
    async list() {
      await queue;
      const rows = await db.getAllAsync<Row>(`SELECT ${COLUMNS} FROM analyses ORDER BY updated_at DESC, id DESC`);
      return rows.map(toSummary);
    },

    async get(id) {
      await queue;
      const row = await db.getFirstAsync<Row & { data: string }>(
        `SELECT ${COLUMNS}, data FROM analyses JOIN datasets ON analysis_id = id WHERE id = ?`, id,
      );
      return row ? { summary: toSummary(row), dataset: decodeDataset(row.data) } : null;
    },

    save({ title, dataset, createdAt, updatedAt }) {
      const { names, total, range } = describe(dataset);
      const data = encodeDataset(dataset);
      const now = Date.now();
      return write(async () => {
        let id = 0;
        await db.withTransactionAsync(async () => {
          const result = await db.runAsync(
            'INSERT INTO analyses (title, created_at, updated_at, names, total, range_from, range_to) VALUES (?, ?, ?, ?, ?, ?, ?)',
            title, createdAt ?? now, updatedAt ?? now, JSON.stringify(names), total, range?.from ?? null, range?.to ?? null,
          );
          id = result.lastInsertRowId;
          await db.runAsync('INSERT INTO datasets (analysis_id, data) VALUES (?, ?)', id, data);
        });
        return id;
      });
    },

    replace(id, dataset) {
      const { names, total, range } = describe(dataset);
      const data = encodeDataset(dataset);
      return write(() => db.withTransactionAsync(async () => {
        const result = await db.runAsync(
          'UPDATE analyses SET updated_at = ?, names = ?, total = ?, range_from = ?, range_to = ? WHERE id = ?',
          Date.now(), JSON.stringify(names), total, range?.from ?? null, range?.to ?? null, id,
        );
        if (result.changes === 0) throw new Error('Análise não encontrada');
        await db.runAsync('UPDATE datasets SET data = ? WHERE analysis_id = ?', data, id);
      }));
    },

    rename(id, title) {
      return write(async () => { await db.runAsync('UPDATE analyses SET title = ? WHERE id = ?', title, id); });
    },

    remove(id) {
      return write(async () => { await db.runAsync('DELETE FROM analyses WHERE id = ?', id); });
    },

    removeAll() {
      return write(async () => {
        await db.withTransactionAsync(async () => {
          await db.execAsync('DELETE FROM reports; DELETE FROM datasets; DELETE FROM analyses; DELETE FROM settings; DELETE FROM sqlite_sequence;');
        });
        await db.execAsync('VACUUM');
      });
    },

    async reports(analysisId) {
      await queue;
      const rows = await db.getAllAsync<{ id: number; analysis_id: number; created_at: number; task: Report['task']; question: string; model: string; text: string }>(
        'SELECT * FROM reports WHERE analysis_id = ? ORDER BY id DESC', analysisId,
      );
      return rows.map(({ analysis_id, created_at, ...r }) => ({ ...r, analysisId: analysis_id, createdAt: created_at }));
    },

    saveReport(r) {
      return write(async () => (await db.runAsync(
        'INSERT INTO reports (analysis_id, created_at, task, question, model, text) VALUES (?, ?, ?, ?, ?, ?)',
        r.analysisId, r.createdAt, r.task, r.question, r.model, r.text,
      )).lastInsertRowId);
    },

    removeReport(id) {
      return write(async () => { await db.runAsync('DELETE FROM reports WHERE id = ?', id); });
    },

    async loadSettings() {
      await queue;
      const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
      return parseSettings(Object.fromEntries(rows.map((r) => [r.key, r.value])));
    },

    saveSettings(settings) {
      return write(() => db.withTransactionAsync(async () => {
        const statement = await db.prepareAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
        try {
          for (const row of settingsToRows(settings)) await statement.executeAsync(row);
        } finally {
          await statement.finalizeAsync();
        }
      }));
    },
  };
}
