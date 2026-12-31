import { createContext, use, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Text, View, type TextStyle } from 'react-native';

import type { Award, Insights, PersonInsights } from '@/core/insights';
import type { Metrics } from '@/core/types';
import { t } from '@/strings';
import { formatDate, formatDecimal, formatInt, formatMinutes, formatPercent, onWeekdays } from '@/strings/format';

import { Mascot, Zigzag } from './mascot';
import type { Colors } from './theme';

export const SHARE_CARDS = ['summary', 'starts', 'replies', 'time', 'interest', 'harmony', 'style', 'words', 'flags', 'awards', 'milestones'] as const;
export type ShareCardKind = typeof SHARE_CARDS[number];

export interface SharePerson { id: number; /** posição em metrics.people */ index: number; name: string; color: string; metrics: Metrics['people'][number]; insights: PersonInsights }

const Palette = createContext<Colors>(null as never);

interface Props {
  kind: ShareCardKind;
  palette: Colors;
  metrics: Metrics;
  insights: Insights;
  /** já em ordem e com o nome que deve aparecer */
  people: SharePerson[];
  /** null quando os nomes estão ocultos */
  title: string | null;
  period: string;
  custom: boolean;
  /** largura em dp; tudo é proporcional a 360 */
  width: number;
  ref?: Ref<ComponentRef<typeof View>>;
}

const MAX_GROUP = 5;

/** Com cores próprias e sem seguir a fonte do sistema: a imagem tem tamanho fixo. */
export function ShareCard({ kind, palette, metrics, insights, people, title, period, custom, width, ref }: Props) {
  const u = width / 360;
  const T = { u };
  const heading = {
    summary: t.share.summaryTitle, interest: t.share.interestTitle, starts: t.share.startsTitle, words: t.share.wordsTitle, replies: t.share.repliesTitle,
    time: t.share.timeTitle, style: t.share.styleTitle, harmony: t.share.harmonyTitle, flags: t.share.flagsTitle, awards: t.share.awardsTitle, milestones: t.share.milestonesTitle,
  }[kind];
  return (
    <Palette value={palette}>
    <View ref={ref} collapsable={false} style={{ width, height: (width * 16) / 9, backgroundColor: palette.background, padding: 26 * u, paddingTop: 34 * u, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', right: -70 * u, top: -58 * u, width: 230 * u, height: 210 * u, borderRadius: 105 * u, backgroundColor: palette.surface }} />
      <View style={{ position: 'absolute', right: 24 * u, top: 30 * u }}><Mascot size={74 * u} color={palette.accent} ink={palette.scheme === 'dark' ? undefined : palette.surface} /></View>
      <View style={{ minHeight: 84 * u, paddingRight: 96 * u, justifyContent: 'center' }}>
        {title ? <Txt {...T} size={14} color={palette.accentText} bold lines={1}>{title}</Txt> : null}
        <Txt {...T} size={27} bold lines={3} style={{ lineHeight: 30 * u, letterSpacing: -0.7 * u }}>{heading}</Txt>
      </View>
      <Txt {...T} size={13} color={palette.muted} style={{ marginTop: 6 * u }}>{period}</Txt>
      <View style={{ marginTop: 14 * u }}><Zigzag width={308 * u} height={10 * u} step={11 * u} stroke={2.6 * u} color={palette.accent} /></View>
      <View style={{ flex: 1, justifyContent: 'center', gap: (kind === 'words' && people.length > 2 ? 10 : 22) * u }}>
        {kind === 'summary' ? <Summary u={u} metrics={metrics} people={people} /> : null}
        {kind === 'interest' ? <InterestBody u={u} people={people} /> : null}
        {kind === 'starts' ? <Shares u={u} people={people} pick={(p) => p.metrics.startShare} count={(p) => `${formatInt(p.metrics.starts)} ${t.share.conversations}`} /> : null}
        {kind === 'words' ? <Words u={u} people={people} /> : null}
        {kind === 'replies' ? <Replies u={u} people={people} /> : null}
        {kind === 'time' ? <Hours u={u} metrics={metrics} /> : null}
        {kind === 'style' ? <Styles u={u} people={people} /> : null}
        {kind === 'harmony' ? <HarmonyBody u={u} insights={insights} /> : null}
        {kind === 'flags' ? <Flags u={u} insights={insights} /> : null}
        {kind === 'awards' ? <Awards u={u} awards={insights.awards} people={people} /> : null}
        {kind === 'milestones' ? <Milestones u={u} metrics={metrics} insights={insights} people={people} /> : null}
      </View>
      {kind === 'interest' || kind === 'harmony' || kind === 'flags' ? (
        <Txt {...T} size={12} color={palette.muted} style={{ marginBottom: 10 * u }}>{kind === 'flags' ? t.share.flagsNote : t.share.behaviour}</Txt>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 * u }}>
        <Txt {...T} size={11} color={palette.muted} style={{ flexShrink: 1 }}>{t.share.footer}</Txt>
        {custom ? (
          <View style={{ backgroundColor: palette.raised, borderRadius: 8 * u, paddingHorizontal: 8 * u, paddingVertical: 4 * u }}>
            <Txt {...T} size={11} bold>{t.share.customCriteria}</Txt>
          </View>
        ) : null}
      </View>
    </View>
    </Palette>
  );
}

function Txt({ u, size, color, bold, lines, style, children }: {
  u: number; size: number; color?: string; bold?: boolean; lines?: number; style?: TextStyle; children: ReactNode;
}) {
  const palette = use(Palette);
  return (
    <Text allowFontScaling={false} numberOfLines={lines} style={[{ fontSize: size * u, lineHeight: size * 1.25 * u, color: color ?? palette.text, fontWeight: bold ? '800' : '400' }, style]}>
      {children}
    </Text>
  );
}

function Name({ u, person, right, size = 14 }: { u: number; person: SharePerson; right?: boolean; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * u, justifyContent: right ? 'flex-end' : 'flex-start' }}>
      <View style={{ width: 11 * u, height: 11 * u, borderRadius: 6 * u, borderBottomLeftRadius: u, backgroundColor: person.color }} />
      <Txt u={u} size={size} bold lines={1} style={{ flexShrink: 1 }}>{person.name}</Txt>
    </View>
  );
}

function Track({ u, value, color, height = 12 }: { u: number; value: number; color: string; height?: number }) {
  const palette = use(Palette);
  return (
    <View style={{ height: height * u, borderRadius: 4 * u, backgroundColor: palette.raised }}>
      <View style={{ height: height * u, borderRadius: 4 * u, width: `${Math.min(100, value * 100)}%`, backgroundColor: color }} />
    </View>
  );
}

function Shares({ u, people, pick, count, limit = MAX_GROUP }: { u: number; people: SharePerson[]; limit?: number; pick(p: SharePerson): number; count(p: SharePerson): string }) {
  const palette = use(Palette);
  if (people.length === 2) {
    return (
      <View style={{ gap: 12 * u }}>
        <View style={{ flexDirection: 'row', gap: 14 * u }}>
          {people.map((p, i) => (
            <View key={p.id} style={{ flex: 1, alignItems: i ? 'flex-end' : 'flex-start' }}>
              <Txt u={u} size={54} bold style={{ letterSpacing: -2.5 * u }}>{formatPercent(pick(p))}</Txt>
              <Name u={u} person={p} right={i === 1} />
              <Txt u={u} size={12} color={palette.muted}>{count(p)}</Txt>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 3 * u, height: 20 * u }}>
          {people.filter((p) => pick(p) > 0).map((p) => (
            <View key={p.id} style={{ flexGrow: pick(p), flexBasis: 0, minWidth: 4 * u, borderRadius: 5 * u, backgroundColor: p.color }} />
          ))}
        </View>
      </View>
    );
  }
  const shown = [...people].sort((a, b) => pick(b) - pick(a)).slice(0, limit);
  const max = pick(shown[0]) || 1;
  return (
    <View style={{ gap: 12 * u }}>
      {shown.map((p) => (
        <View key={p.id} style={{ gap: 4 * u }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * u }}>
            <View style={{ flex: 1 }}><Name u={u} person={p} size={15} /></View>
            <Txt u={u} size={20} bold>{formatPercent(pick(p))}</Txt>
          </View>
          <Track u={u} value={pick(p) / max} color={p.color} />
        </View>
      ))}
    </View>
  );
}

function Summary({ u, metrics, people }: { u: number; metrics: Metrics; people: SharePerson[] }) {
  const palette = use(Palette);
  const stats = [
    [formatInt(metrics.conversations), t.share.conversations],
    [formatDecimal(metrics.days ? metrics.total / metrics.days : 0), t.share.perDay],
    [formatInt(metrics.streak?.days ?? 0), t.share.streak],
  ];
  return (
    <>
      <View>
        <Txt u={u} size={metrics.total >= 100_000 ? 62 : 76} bold lines={1} style={{ letterSpacing: -4 * u, lineHeight: 80 * u }}>{formatInt(metrics.total)}</Txt>
        <Txt u={u} size={18} bold>{t.cards.total.unit(metrics.total)}</Txt>
      </View>
      {people.length > 1 ? <Shares u={u} people={people} limit={3} pick={(p) => p.metrics.share} count={(p) => t.common.messages(p.metrics.messages)} /> : null}
      <View style={{ flexDirection: 'row', gap: 10 * u }}>
        {stats.map(([value, label]) => (
          <View key={label} style={{ flex: 1 }}>
            <Txt u={u} size={24} bold lines={1}>{value}</Txt>
            <Txt u={u} size={12} color={palette.muted}>{label}</Txt>
          </View>
        ))}
      </View>
    </>
  );
}

function InterestBody({ u, people }: { u: number; people: SharePerson[] }) {
  const palette = use(Palette);
  return people.map((p) => {
    const { interest } = p.metrics;
    if (interest?.status !== 'ok') return null;
    return (
      <View key={p.id} style={{ gap: 8 * u, backgroundColor: palette.surface, borderRadius: 20 * u, borderBottomLeftRadius: 5 * u, padding: 16 * u }}>
        <Name u={u} person={p} size={15} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 * u }}>
          <Txt u={u} size={60} bold style={{ letterSpacing: -3 * u, lineHeight: 62 * u }}>{interest.score}</Txt>
          <View style={{ paddingBottom: 7 * u }}>
            <Txt u={u} size={18} bold>{t.interest.bands[interest.band]}</Txt>
            <Txt u={u} size={12} color={palette.muted}>{t.interest.outOf}</Txt>
          </View>
        </View>
        <Track u={u} value={interest.score / 100} color={p.color} height={10} />
      </View>
    );
  });
}

function Words({ u, people }: { u: number; people: SharePerson[] }) {
  const palette = use(Palette);
  return people.slice(0, 3).map((p) => (
    <View key={p.id} style={{ gap: (people.length > 2 ? 4 : 7) * u, backgroundColor: palette.surface, borderRadius: 20 * u, borderBottomLeftRadius: 5 * u, padding: (people.length > 2 ? 12 : 15) * u }}>
      <Name u={u} person={p} />
      {p.metrics.topWords.length ? (
        <Txt u={u} size={people.length > 2 ? 16 : 21} bold lines={people.length > 2 ? 2 : 3}>{p.metrics.topWords.slice(0, 5).map((w) => w.term).join('  ·  ')}</Txt>
      ) : <Txt u={u} size={13} color={palette.muted}>{t.compare.none}</Txt>}
      {p.metrics.topEmojis.length ? (
        <Txt u={u} size={people.length > 2 ? 20 : 28} lines={1}>{p.metrics.topEmojis.slice(0, 5).map((e) => e.term).join(' ')}</Txt>
      ) : null}
    </View>
  ));
}

function Box({ u, small, children }: { u: number; small?: boolean; children: ReactNode }) {
  const palette = use(Palette);
  return <View style={{ gap: (small ? 3 : 7) * u, backgroundColor: palette.surface, borderRadius: 20 * u, borderBottomLeftRadius: 5 * u, padding: (small ? 11 : 15) * u }}>{children}</View>;
}

function Replies({ u, people }: { u: number; people: SharePerson[] }) {
  const palette = use(Palette);
  const shown = people.filter((p) => p.metrics.replyMedianMinutes !== null).sort((a, b) => (a.metrics.replyMedianMinutes ?? 0) - (b.metrics.replyMedianMinutes ?? 0)).slice(0, MAX_GROUP);
  const size = shown.length > 2 ? 24 : 46;
  return (
    <>
      {shown.map((p) => (
        <View key={p.id} style={{ gap: 2 * u }}>
          <Name u={u} person={p} size={16} />
          <Txt u={u} size={size} bold lines={1} style={{ letterSpacing: -u }}>{formatMinutes(p.metrics.replyMedianMinutes ?? 0)}</Txt>
        </View>
      ))}
      <Txt u={u} size={13} color={palette.muted}>{t.share.repliesUnit}</Txt>
    </>
  );
}

function Hours({ u, metrics }: { u: number; metrics: Metrics }) {
  const palette = use(Palette);
  const hours = Array.from({ length: 24 }, (_, h) => metrics.heatmap.reduce((sum, d) => sum + d[h], 0));
  const days = metrics.heatmap.map((d) => d.reduce((a, b) => a + b, 0));
  const max = Math.max(...hours);
  const peak = hours.indexOf(max);
  const night = metrics.total ? hours.slice(0, 5).reduce((a, b) => a + b, 0) / metrics.total : 0;
  return (
    <>
      <View>
        <Txt u={u} size={84} bold style={{ letterSpacing: -4 * u, lineHeight: 88 * u }}>{`${peak}h`}</Txt>
        <Txt u={u} size={16} bold>{t.share.peak(onWeekdays()[days.indexOf(Math.max(...days))])}</Txt>
      </View>
      <View style={{ gap: 5 * u }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 * u, height: 150 * u }}>
          {hours.map((n, h) => (
            <View key={h} style={{ flex: 1, height: Math.max(3, max ? (n / max) * 150 : 0) * u, borderRadius: 3 * u, backgroundColor: h === peak ? palette.accent : palette.heat[1] }} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {['0h', '6h', '12h', '18h', '23h'].map((label) => <Txt key={label} u={u} size={11} color={palette.muted}>{label}</Txt>)}
        </View>
      </View>
      <Txt u={u} size={15}><Txt u={u} size={15} bold>{formatPercent(night)}</Txt> {t.share.night}</Txt>
    </>
  );
}

function Styles({ u, people }: { u: number; people: SharePerson[] }) {
  const palette = use(Palette);
  const shown = people.filter((p) => p.insights.style).slice(0, MAX_GROUP);
  const small = shown.length > 2;
  return shown.map((p) => {
    const style = p.insights.style;
    if (!style) return null;
    const main = t.style.archetypes[style.main];
    return (
      <Box key={p.id} u={u} small={small}>
        <Name u={u} person={p} />
        <Txt u={u} size={small ? 20 : 34} bold lines={1}>{main.name}</Txt>
        <Txt u={u} size={small ? 12 : 15} color={palette.muted} lines={2}>{main.body}</Txt>
        {style.second && !small ? <Txt u={u} size={13}>{t.style.also(t.style.archetypes[style.second].name)}</Txt> : null}
      </Box>
    );
  });
}

function HarmonyBody({ u, insights: { harmony } }: { u: number; insights: Insights }) {
  const palette = use(Palette);
  if (harmony?.status !== 'ok') return null;
  return (
    <>
      <View>
        <Txt u={u} size={96} bold style={{ letterSpacing: -5 * u, lineHeight: 100 * u }}>{harmony.score}</Txt>
        <Txt u={u} size={17} bold>{t.harmony.result(harmony.score)}</Txt>
      </View>
      <View style={{ gap: 9 * u }}>
        {harmony.parts.map((p) => (
          <View key={p.key} style={{ gap: 3 * u }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt u={u} size={13}>{t.harmony.parts[p.key]}</Txt>
              <Txt u={u} size={13} bold>{Math.round(p.score)}</Txt>
            </View>
            <Track u={u} value={p.score / 100} color={palette.accent} height={8} />
          </View>
        ))}
      </View>
    </>
  );
}

/** Só totais da conversa: a imagem não aponta quem escreveu nem mostra trechos. */
function Flags({ u, insights: { textFlags } }: { u: number; insights: Insights }) {
  const palette = use(Palette);
  return (['green', 'red'] as const).map((kind) => {
    const flags = textFlags.filter((f) => f.kind === kind);
    const total = flags.reduce((sum, f) => sum + f.total, 0);
    return (
      <Box key={kind} u={u}>
        <Txt u={u} size={28} bold color={kind === 'green' ? palette.second : palette.danger}>{kind === 'green' ? t.share.greenOf(total) : t.share.redOf(total)}</Txt>
        {flags.slice(0, 4).map((f) => (
          <View key={f.rule} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 * u }}>
            <Txt u={u} size={15} lines={1} style={{ flexShrink: 1 }}>{t.signals.rules[f.rule].name}</Txt>
            <Txt u={u} size={15} bold>{formatInt(f.total)}</Txt>
          </View>
        ))}
      </Box>
    );
  });
}

/** Uns prêmios são mais divertidos que outros: estes vêm primeiro na imagem. */
const FUN: Award['key'][] = ['monologue', 'fastest', 'owl', 'swearer', 'regretful', 'podcaster', 'sweet', 'funny', 'shouter', 'silent', 'stickers', 'emojis', 'starter', 'talkative'];

function Awards({ u, awards, people }: { u: number; awards: Award[]; people: SharePerson[] }) {
  const palette = use(Palette);
  const rank = (a: Award) => (FUN.includes(a.key) ? FUN.indexOf(a.key) : FUN.length);
  return (
    <View style={{ gap: 14 * u }}>
      {[...awards].sort((a, b) => rank(a) - rank(b)).slice(0, 6).map((a) => {
        const award = t.awards.list[a.key];
        const winner = people.find((p) => p.index === a.person);
        return winner ? (
          <View key={a.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * u }}>
            <Txt u={u} size={30} style={{ width: 40 * u, lineHeight: 38 * u }}>{award.icon}</Txt>
            <View style={{ flex: 1 }}>
              <Txt u={u} size={16} bold lines={1}>{award.name}</Txt>
              <Name u={u} person={winner} size={13} />
              <Txt u={u} size={12} color={palette.muted} lines={1}>{award.value(a.value)}</Txt>
            </View>
          </View>
        ) : null;
      })}
    </View>
  );
}

function Milestones({ u, metrics, insights, people }: { u: number; metrics: Metrics; insights: Insights; people: SharePerson[] }) {
  const palette = use(Palette);
  return (
    <>
      {metrics.range ? <Txt u={u} size={22} bold>{t.share.since(formatDate(metrics.range.from))}</Txt> : null}
      <View style={{ gap: 14 * u }}>
        {insights.milestones.slice(-5).map((m) => {
          const who = people.find((p) => p.index === m.a);
          return (
            <View key={m.n} style={{ borderLeftWidth: 4 * u, borderLeftColor: palette.accent, paddingLeft: 12 * u }}>
              <Txt u={u} size={21} bold lines={1}>{t.extra.milestones.row(m.n)}</Txt>
              <Txt u={u} size={13} color={palette.muted} lines={1}>{t.extra.milestones.by(who?.name ?? '?', formatDate(m.ts))}</Txt>
            </View>
          );
        })}
      </View>
    </>
  );
}
