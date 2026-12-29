import type { Criteria, Dataset, StopwordPrefs } from '@/core/types';

export interface AnalysisSummary {
  id: number;
  title: string;
  createdAt: number;
  updatedAt: number;
  names: string[];
  total: number;
  range: { from: number; to: number } | null;
}

export type ThemeMode = 'system' | 'light' | 'dark';

export interface Settings {
  criteria: Criteria;
  stopwords: StopwordPrefs;
  hideNames: boolean;
  theme: ThemeMode;
  onboarded: boolean;
}

export interface AnalysisStore {
  /** mais recente primeiro */
  list(): Promise<AnalysisSummary[]>;
  get(id: number): Promise<{ summary: AnalysisSummary; dataset: Dataset } | null>;
  save(input: { title: string; dataset: Dataset }): Promise<number>;
  replace(id: number, dataset: Dataset): Promise<void>;
  rename(id: number, title: string): Promise<void>;
  remove(id: number): Promise<void>;
  /** apaga análises e configurações */
  removeAll(): Promise<void>;
  loadSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<void>;
}
