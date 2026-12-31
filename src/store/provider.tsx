import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { removeAllKeys } from '@/ai/key';
import type { Dataset } from '@/core/types';
import { setLanguage } from '@/strings';
import { syncWidget } from '@/widget/sync';

import { DEFAULT_SETTINGS } from './settings';
import { openStore } from './store';
import type { AnalysisStore, AnalysisSummary, Report, Settings } from './types';

export interface LoadedAnalysis { summary: AnalysisSummary; dataset: Dataset }

interface StoreContext {
  analyses: AnalysisSummary[];
  settings: Settings;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  /** a última análise aberta fica na memória, com a mesma identidade entre telas */
  load(id: number): Promise<LoadedAnalysis | null>;
  save(title: string, dataset: Dataset, dates?: { createdAt: number; updatedAt: number }): Promise<number>;
  replace(id: number, dataset: Dataset): Promise<void>;
  rename(id: number, title: string): Promise<void>;
  remove(id: number): Promise<void>;
  removeAll(): Promise<void>;
  reports(analysisId: number): Promise<Report[]>;
  saveReport(report: Omit<Report, 'id'>): Promise<number>;
  removeReport(id: number): Promise<void>;
}

type Status = 'loading' | 'error' | 'ready';

const Context = createContext<StoreContext | null>(null);
const StatusContext = createContext<{ status: Status; retry(): void }>({ status: 'loading', retry: () => undefined });

export function StoreProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<AnalysisStore | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [analyses, setAnalyses] = useState<AnalysisSummary[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const settingsRef = useRef(settings);
  const opened = useRef<LoadedAnalysis | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const next = await openStore();
        const [list, saved] = await Promise.all([next.list(), next.loadSettings()]);
        if (!alive) return;
        settingsRef.current = saved;
        setLanguage(saved.language);
        setAnalyses(list);
        setSettings(saved);
        setStore(next);
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => { alive = false; };
  }, [attempt]);

  const value = useMemo<StoreContext | null>(() => {
    if (!store) return null;
    const refresh = async () => {
      setAnalyses(await store.list());
      syncWidget();
    };
    return {
      analyses,
      settings,
      async updateSettings(patch) {
        const previous = settingsRef.current;
        const next = { ...previous, ...patch };
        settingsRef.current = next;
        setLanguage(next.language);
        setSettings(next);
        try {
          await store.saveSettings(next);
        } catch (error) {
          if (settingsRef.current === next) {
            settingsRef.current = previous;
            setLanguage(previous.language);
            setSettings(previous);
          }
          throw error;
        }
        if ('widgetAnalysis' in patch || 'language' in patch || 'hideNames' in patch || 'lock' in patch) syncWidget();
      },
      async load(id) {
        if (opened.current?.summary.id === id) return opened.current;
        const found = await store.get(id);
        opened.current = found;
        return found;
      },
      async save(title, dataset, dates) {
        const id = await store.save({ title, dataset, ...dates });
        await refresh();
        return id;
      },
      async replace(id, dataset) {
        await store.replace(id, dataset);
        opened.current = null;
        await refresh();
      },
      async rename(id, title) {
        await store.rename(id, title);
        opened.current = null;
        await refresh();
      },
      async remove(id) {
        await store.remove(id);
        opened.current = null;
        await refresh();
      },
      async removeAll() {
        await removeAllKeys();
        await store.removeAll();
        opened.current = null;
        settingsRef.current = DEFAULT_SETTINGS;
        setAnalyses([]);
        setLanguage(DEFAULT_SETTINGS.language);
        setSettings(DEFAULT_SETTINGS);
        syncWidget();
      },
      reports: store.reports,
      saveReport: store.saveReport,
      removeReport: store.removeReport,
    };
  }, [store, analyses, settings]);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);
  const status: Status = store ? 'ready' : failed ? 'error' : 'loading';

  return (
    <StatusContext value={{ status, retry }}>
      <Context value={value}>{children}</Context>
    </StatusContext>
  );
}

export const useStoreStatus = () => use(StatusContext);

export function useStore(): StoreContext {
  const store = use(Context);
  if (!store) throw new Error('useStore antes de o banco abrir');
  return store;
}

/** Antes de o banco abrir, vale o padrão. */
export const useThemeMode = () => use(Context)?.settings.theme ?? 'system';

export const useLanguageMode = () => use(Context)?.settings.language ?? 'system';
