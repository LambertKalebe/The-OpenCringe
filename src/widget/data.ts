import { computeMetrics } from '@/core/metrics';
import type { AnalysisStore, Settings } from '@/store/types';

export type WidgetData =
  | { state: 'empty' | 'locked' }
  | { state: 'ready'; /** null quando os nomes estão ocultos */ title: string | null; total: number; days: number; streak: number };

/** Com o bloqueio ligado, nenhum número da conversa sai para a tela inicial. */
export async function readWidget(store: Pick<AnalysisStore, 'list' | 'get'>, settings: Settings): Promise<WidgetData> {
  if (settings.lock) return { state: 'locked' };
  const list = await store.list();
  const chosen = list.find((a) => a.id === settings.widgetAnalysis) ?? list[0];
  const found = chosen ? await store.get(chosen.id) : null;
  if (!found) return { state: 'empty' };
  const metrics = computeMetrics(found.dataset, { criteria: settings.criteria, stopwords: settings.stopwords, period: null });
  return { state: 'ready', title: settings.hideNames ? null : found.summary.title, total: metrics.total, days: metrics.days, streak: metrics.streak?.days ?? 0 };
}
