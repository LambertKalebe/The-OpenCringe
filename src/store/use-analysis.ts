import { useEffect, useState } from 'react';

import { computeInsights, type Insights } from '@/core/insights';
import { computeMetrics } from '@/core/metrics';
import { buildStopwords } from '@/core/text';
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

interface Result { metrics: Metrics; insights: Insights }

const cache = new WeakMap<Dataset, Map<string, Result>>();
const MAX_CACHED = 12;

export interface MetricsState {
  /** os do pedido atual, ou os anteriores enquanto `stale` */
  metrics: Metrics | null;
  insights: Insights | null;
  stale: boolean;
  error: boolean;
}

interface Done { dataset: Dataset; key: string; result: Result | null }

/** Calcula fora do primeiro desenho da tela, para o "carregando" aparecer antes. */
export function useMetrics(dataset: Dataset | null, period: Period | null): MetricsState {
  const { settings: { criteria, stopwords, disabledRules } } = useStore();
  const key = JSON.stringify([criteria, stopwords, period, disabledRules]);
  const [done, setDone] = useState<Done | null>(() => {
    const result = dataset ? cache.get(dataset)?.get(key) : undefined;
    return dataset && result ? { dataset, key, result } : null;
  });

  useEffect(() => {
    if (!dataset) return;
    const timer = setTimeout(() => {
      const saved = cache.get(dataset) ?? new Map<string, Result>();
      cache.set(dataset, saved);
      let result = saved.get(key) ?? null;
      if (!result) {
        try {
          const [c, s, p, off] = JSON.parse(key);
          const metrics = computeMetrics(dataset, { criteria: c, stopwords: s, period: p });
          result = { metrics, insights: computeInsights(dataset, metrics, { criteria: c, period: p, stopwords: buildStopwords(s), disabledRules: off }) };
          if (saved.size >= MAX_CACHED) saved.delete(saved.keys().next().value!);
          saved.set(key, result);
        } catch {
          result = null;
        }
      }
      setDone({ dataset, key, result });
    }, cache.get(dataset)?.has(key) ? 0 : 50);
    return () => clearTimeout(timer);
  }, [dataset, key]);

  const sameDataset = done !== null && done.dataset === dataset;
  const current = sameDataset && done.key === key;
  return {
    metrics: (sameDataset && done.result?.metrics) || null,
    insights: (sameDataset && done.result?.insights) || null,
    stale: !current,
    error: current && done.result === null,
  };
}
