import { decodeDataset, encodeDataset } from '@/core/dataset/codec';

import { describe, parseSettings, settingsToRows } from './settings';
import type { AnalysisStore, AnalysisSummary, Report } from './types';

/** Versão em memória, só para desenvolver no navegador: some ao recarregar. */
export async function openStore(): Promise<AnalysisStore> {
  const rows = new Map<number, { summary: AnalysisSummary; data: string }>();
  let settings: Record<string, string> = {};
  let reports: Report[] = [];
  let nextId = 1;

  return {
    async list() {
      return [...rows.values()].map((r) => r.summary).sort((a, b) => b.updatedAt - a.updatedAt || b.id - a.id);
    },
    async get(id) {
      const row = rows.get(id);
      return row ? { summary: row.summary, dataset: decodeDataset(row.data) } : null;
    },
    async save({ title, dataset, createdAt, updatedAt }) {
      const id = nextId++;
      const now = Date.now();
      rows.set(id, { summary: { id, title, createdAt: createdAt ?? now, updatedAt: updatedAt ?? now, ...describe(dataset) }, data: encodeDataset(dataset) });
      return id;
    },
    async replace(id, dataset) {
      const row = rows.get(id);
      if (!row) throw new Error('Análise não encontrada');
      rows.set(id, { summary: { ...row.summary, updatedAt: Date.now(), ...describe(dataset) }, data: encodeDataset(dataset) });
    },
    async rename(id, title) {
      const row = rows.get(id);
      if (row) rows.set(id, { ...row, summary: { ...row.summary, title } });
    },
    async remove(id) {
      rows.delete(id);
      reports = reports.filter((r) => r.analysisId !== id);
    },
    async removeAll() {
      rows.clear();
      reports = [];
      settings = {};
    },
    async reports(analysisId) {
      return reports.filter((r) => r.analysisId === analysisId);
    },
    async saveReport(report) {
      const id = nextId++;
      reports = [{ ...report, id }, ...reports];
      return id;
    },
    async removeReport(id) {
      reports = reports.filter((r) => r.id !== id);
    },
    async loadSettings() {
      return parseSettings(settings);
    },
    async saveSettings(next) {
      settings = Object.fromEntries(settingsToRows(next));
    },
  };
}
