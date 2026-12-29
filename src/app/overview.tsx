import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { computeInsights } from '@/core/insights';
import { computeMetrics } from '@/core/metrics';
import { median } from '@/core/metrics/rank';
import { buildStopwords } from '@/core/text';
import { useStore } from '@/store/provider';
import { t } from '@/strings';
import { formatDecimal, formatInt, formatMinutes } from '@/strings/format';
import { Bars } from '@/ui/charts/bars';
import { Panel } from '@/ui/controls';
import { Loading, Message, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { useColors } from '@/ui/theme';

interface Line { id: number; title: string; total: number; perDay: number; reply: number | null; harmony: number | null; streak: number }

const pause = () => new Promise((resolve) => setTimeout(resolve, 20));

export default function Overview() {
  const router = useRouter();
  const colors = useColors();
  const { analyses, load, settings: { criteria, stopwords, disabledRules } } = useStore();
  const [lines, setLines] = useState<Line[]>([]);
  const [done, setDone] = useState(0);
  const enough = analyses.length > 1;

  useEffect(() => {
    if (!enough) return;
    let alive = true;
    const words = buildStopwords(stopwords);
    (async () => {
      const next: Line[] = [];
      for (const [i, { id, title }] of analyses.entries()) {
        // Uma por vez, com folga para a tela responder.
        await pause();
        if (!alive) return;
        try {
          const found = await load(id);
          if (found) {
            const { dataset } = found;
            const metrics = computeMetrics(dataset, { criteria, stopwords, period: null });
            const { harmony } = computeInsights(dataset, metrics, { criteria, period: null, stopwords: words, disabledRules });
            next.push({
              id, title, total: metrics.total, perDay: metrics.days ? metrics.total / metrics.days : 0, streak: metrics.streak?.days ?? 0,
              reply: median(metrics.people.flatMap((p, a) => (a === dataset.me ? [] : p.replyMedianMinutes ?? []))),
              harmony: harmony?.status === 'ok' ? harmony.score : null,
            });
          }
        } catch {
          // Uma análise estragada não derruba as outras; a contagem aparece no fim.
        }
        if (alive) setDone(i + 1);
      }
      if (alive) setLines(next);
    })();
    return () => { alive = false; };
  }, [enough, analyses, load, criteria, stopwords, disabledRules]);

  if (!enough) return <Screen title={t.overview.title}><Message title={t.overview.title} body={t.overview.empty} action={t.common.goHome} onAction={() => router.dismissTo('/')} /></Screen>;
  if (done < analyses.length) return <Screen title={t.overview.title}><Loading label={t.overview.progress(Math.min(done + 1, analyses.length), analyses.length)} hint={t.common.computingHint} /></Screen>;

  const failed = analyses.length - lines.length;
  const chart = (title: string, pick: (l: Line) => number | null, format: (v: number) => string, lowest = false, hint?: string) => {
    const items = lines.map((l) => ({ l, v: pick(l) })).filter((x): x is { l: Line; v: number } => x.v !== null).sort((a, b) => (lowest ? a.v - b.v : b.v - a.v));
    return items.length ? (
      <Panel>
        <AppText variant="heading">{title}</AppText>
        {hint ? <AppText variant="small" tone="muted">{hint}</AppText> : null}
        <Bars dot={false} label={title} items={items.map(({ l, v }) => ({ key: l.id, name: l.title, value: v, label: format(v), color: colors.accent }))} />
      </Panel>
    ) : null;
  };

  return (
    <Screen title={t.overview.title}>
      <AppText variant="hero" adjustsFontSizeToFit numberOfLines={1}>{formatInt(lines.reduce((sum, l) => sum + l.total, 0))}</AppText>
      <AppText variant="heading" accessibilityRole="text">{t.overview.total}</AppText>
      {failed > 0 ? <AppText variant="small" tone="danger">{t.overview.failed(failed)}</AppText> : null}
      {chart(t.overview.messages, (l) => l.total, formatInt)}
      {chart(t.overview.perDay, (l) => l.perDay, formatDecimal)}
      {chart(t.overview.reply, (l) => l.reply, formatMinutes, true, t.overview.replyHint)}
      {chart(t.overview.harmony, (l) => l.harmony, formatInt)}
      {chart(t.overview.streak, (l) => l.streak, t.overview.days)}
    </Screen>
  );
}
