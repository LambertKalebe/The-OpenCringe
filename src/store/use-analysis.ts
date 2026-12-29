import { useEffect, useState } from 'react';

import { computeMetrics } from '@/core/metrics';
import type { Dataset, Metrics, Period } from '@/core/types';

import { useStore, type LoadedAnalysis } from './provider';

type AnalysisState = { status: 'loading' | 'missing' | 'error' } | ({ status: 'ready' } & LoadedAnalysis);

export function useAnalysis(id: number): AnalysisState & { retry(): void } {
  const { load } = useStore();
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ id: number; attempt: number; state: AnalysisState } | null>(null);

  useEffect(() => {
    let alive = true;
    load(id).then(
      (found) => { if (alive) setLoaded({ id, attempt, state: found ? { status: 'ready', ...found } : { status: 'missing' } }); },
      () => { if (alive) setLoaded({ id, attempt, state: { status: 'error' } }); },
    );
    return () => { alive = false; };
  }, [load, id, attempt]);

  const state: AnalysisState = loaded && loaded.id === id && loaded.attempt === attempt ? loaded.state : { status: 'loading' };
  return { ...state, retry: () => setAttempt((n) => n + 1) };
}

const cache = new WeakMap<Dataset, Map<string, Metrics>>();
const MAX_CACHED = 12;

export interface MetricsState {
  /** os do pedido atual, ou os anteriores enquanto `stale` */
  metrics: Metrics | null;
  stale: boolean;
  error: boolean;
}

interface Done { dataset: Dataset; key: string; metrics: Metrics | null }

/** Calcula fora do primeiro desenho da tela, para o "carregando" aparecer antes. */
export function useMetrics(dataset: Dataset | null, period: Period | null): MetricsState {
  const { settings: { criteria, stopwords } } = useStore();
  const key = JSON.stringify([criteria, stopwords, period]);
  const [done, setDone] = useState<Done | null>(() => {
    const metrics = dataset ? cache.get(dataset)?.get(key) : undefined;
    return dataset && metrics ? { dataset, key, metrics } : null;
  });

  useEffect(() => {
    if (!dataset) return;
    const timer = setTimeout(() => {
      const saved = cache.get(dataset) ?? new Map<string, Metrics>();
      cache.set(dataset, saved);
      let metrics = saved.get(key) ?? null;
      if (!metrics) {
        try {
          const [c, s, p] = JSON.parse(key);
          metrics = computeMetrics(dataset, { criteria: c, stopwords: s, period: p });
          if (saved.size >= MAX_CACHED) saved.delete(saved.keys().next().value!);
          saved.set(key, metrics);
        } catch {
          metrics = null;
        }
      }
      setDone({ dataset, key, metrics });
    }, cache.get(dataset)?.has(key) ? 0 : 50);
    return () => clearTimeout(timer);
  }, [dataset, key]);

  const sameDataset = done !== null && done.dataset === dataset;
  const current = sameDataset && done.key === key;
  return {
    metrics: sameDataset ? done.metrics : null,
    stale: !current,
    error: current && done.metrics === null,
  };
}
