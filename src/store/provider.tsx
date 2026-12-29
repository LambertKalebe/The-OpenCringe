import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { Dataset } from '@/core/types';

import { DEFAULT_SETTINGS } from './settings';
import { openStore } from './store';
import type { AnalysisStore, AnalysisSummary, Settings } from './types';

export interface LoadedAnalysis { summary: AnalysisSummary; dataset: Dataset }

interface StoreContext {
  analyses: AnalysisSummary[];
  settings: Settings;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  /** a última análise aberta fica na memória, com a mesma identidade entre telas */
  load(id: number): Promise<LoadedAnalysis | null>;
  save(title: string, dataset: Dataset): Promise<number>;
  replace(id: number, dataset: Dataset): Promise<void>;
  rename(id: number, title: string): Promise<void>;
  remove(id: number): Promise<void>;
  removeAll(): Promise<void>;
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
    const refresh = async () => setAnalyses(await store.list());
    return {
      analyses,
      settings,
      async updateSettings(patch) {
        const previous = settingsRef.current;
        const next = { ...previous, ...patch };
        settingsRef.current = next;
        setSettings(next);
        try {
          await store.saveSettings(next);
        } catch (error) {
          if (settingsRef.current === next) {
            settingsRef.current = previous;
            setSettings(previous);
          }
          throw error;
        }
      },
      async load(id) {
        if (opened.current?.summary.id === id) return opened.current;
        const found = await store.get(id);
        opened.current = found;
        return found;
      },
      async save(title, dataset) {
        const id = await store.save({ title, dataset });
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
        await store.removeAll();
        opened.current = null;
        settingsRef.current = DEFAULT_SETTINGS;
        setAnalyses([]);
        setSettings(DEFAULT_SETTINGS);
      },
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
