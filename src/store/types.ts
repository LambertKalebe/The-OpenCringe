import type { AiTask, AiTone } from '@/core/ai/prompt';
import type { ProviderId } from '@/core/ai/providers';
import type { Criteria, Dataset, StopwordPrefs, TextRule } from '@/core/types';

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

export type LanguageMode = 'system' | 'pt' | 'en';
export type CardTheme = 'night' | 'paper' | 'mint';

/** A chave do serviço não fica aqui: ela vai para o cofre do Android (src/ai/key.ts). */
export interface AiSettings {
  provider: ProviderId;
  /** modelo escolhido em cada serviço */
  models: Partial<Record<ProviderId, string>>;
  baseUrl: string;
  tone: AiTone;
  hideNames: boolean;
}

export interface Report {
  id: number;
  analysisId: number;
  createdAt: number;
  task: AiTask;
  question: string;
  model: string;
  text: string;
}

export interface Settings {
  criteria: Criteria;
  stopwords: StopwordPrefs;
  hideNames: boolean;
  theme: ThemeMode;
  onboarded: boolean;
  language: LanguageMode;
  /** pede a biometria ou a senha do aparelho ao abrir */
  lock: boolean;
  /** guarda os trechos que motivaram cada sinal */
  keepExcerpts: boolean;
  /** guarda uma amostra do texto para a IA */
  keepSample: boolean;
  disabledRules: TextRule[];
  cardTheme: CardTheme;
  ai: AiSettings;
  /** análise mostrada no widget; null = a mais recente */
  widgetAnalysis: number | null;
}

export interface AnalysisStore {
  /** mais recente primeiro */
  list(): Promise<AnalysisSummary[]>;
  get(id: number): Promise<{ summary: AnalysisSummary; dataset: Dataset } | null>;
  save(input: { title: string; dataset: Dataset; createdAt?: number; updatedAt?: number }): Promise<number>;
  replace(id: number, dataset: Dataset): Promise<void>;
  rename(id: number, title: string): Promise<void>;
  remove(id: number): Promise<void>;
  /** apaga análises e configurações */
  removeAll(): Promise<void>;
  /** mais recente primeiro */
  reports(analysisId: number): Promise<Report[]>;
  saveReport(report: Omit<Report, 'id'>): Promise<number>;
  removeReport(id: number): Promise<void>;
  loadSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<void>;
}
