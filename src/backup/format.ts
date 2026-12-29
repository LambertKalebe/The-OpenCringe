import { decodeDataset, encodeDataset } from '@/core/dataset/codec';
import type { Dataset } from '@/core/types';
import { parseSettings, settingsToRows } from '@/store/settings';
import type { Report, Settings } from '@/store/types';

const APP = 'opencringe-backup';
const VERSION = 1;

export type BackupReport = Omit<Report, 'id' | 'analysisId'>;
export interface BackupItem { title: string; createdAt: number; updatedAt: number; dataset: Dataset; reports: BackupReport[] }
export interface Backup { settings: Settings; items: BackupItem[] }

/** Nunca leva a chave da IA, que nem passa por aqui. */
export function writeBackup({ settings, items }: Backup): string {
  return JSON.stringify({
    app: APP, v: VERSION,
    settings: Object.fromEntries(settingsToRows(settings)),
    items: items.map((i) => ({ title: i.title, createdAt: i.createdAt, updatedAt: i.updatedAt, data: encodeDataset(i.dataset), reports: i.reports })),
  });
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Lança erro se qualquer parte estiver estragada: melhor não restaurar do que restaurar pela metade. */
export function readBackup(text: string): Backup {
  const raw: unknown = JSON.parse(text);
  if (!isRecord(raw) || raw.app !== APP || raw.v !== VERSION || !Array.isArray(raw.items)) throw new Error('Não é um backup do OpenCringe');
  const rows = isRecord(raw.settings) ? raw.settings : {};
  const settings = parseSettings(Object.fromEntries(Object.entries(rows).filter((e): e is [string, string] => typeof e[1] === 'string')));
  return {
    // O número da análise do widget e o bloqueio valem só no aparelho de origem.
    settings: { ...settings, widgetAnalysis: null, lock: false, onboarded: true },
    items: raw.items.map((item: unknown) => {
      if (!isRecord(item) || typeof item.title !== 'string' || typeof item.data !== 'string') throw new Error('Análise inválida no backup');
      const reports = Array.isArray(item.reports) ? item.reports : [];
      return {
        title: item.title.slice(0, 80) || '?',
        createdAt: Number.isSafeInteger(item.createdAt) ? (item.createdAt as number) : Date.now(),
        updatedAt: Number.isSafeInteger(item.updatedAt) ? (item.updatedAt as number) : Date.now(),
        dataset: decodeDataset(item.data),
        reports: reports.map((r: unknown): BackupReport => {
          if (!isRecord(r) || typeof r.text !== 'string') throw new Error('Relatório inválido no backup');
          return {
            createdAt: Number(r.createdAt) || Date.now(), task: r.task as BackupReport['task'],
            question: String(r.question ?? ''), model: String(r.model ?? ''), text: r.text,
          };
        }),
      };
    }),
  };
}
