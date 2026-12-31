import { DAY_MS, createMonthReader, dayIndex, monthLabel, parseMonth } from '../dataset/calendar';
import { median } from '../metrics/rank';
import { GREEN_RULES, RED_RULES } from '../signals';
import type { Criteria, Dataset, EventRow, MarkKey, Metrics, Period, TermItem, TextRule } from '../types';
import { findAchievements } from './achievements';
import { findAwards } from './awards';
import { findBehaviour } from './behaviour';
import { scoreHarmony } from './harmony';
import { findStyle } from './style';
import type { Insights, PersonInsights, Pulse, Silence, TextFlag } from './types';

export type * from './types';

const MINUTE = 60_000;
/** minutos; a última faixa é o que passar disso */
export const REPLY_LIMITS = [1, 5, 30, 120] as const;
/** silêncio que conta como sumiço */
export const LONG_SILENCE_DAYS = 3;
const CHARS_PER_MINUTE = 180;
const WORDS_PER_MINUTE = 200;
const MILESTONES = [1, 100, 1000, 5000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000];

export interface InsightOptions {
  criteria: Criteria;
  period: Period | null;
  stopwords: Set<string>;
  disabledRules: readonly TextRule[];
}

function inPeriod(events: EventRow[], period: Period | null): EventRow[] {
  if (!period) return events;
  const read = createMonthReader();
  const from = parseMonth(period.from);
  const to = parseMonth(period.to);
  return events.filter((e) => {
    const m = read(e.ts);
    return m >= from && m <= to;
  });
}

const zeros = (n: number) => new Array<number>(n).fill(0);

/** Uma passada só pelas mensagens: tudo que depende da ordem delas. */
function walk(events: EventRow[], people: number, criteria: Criteria, isGroup: boolean) {
  const gapLimit = criteria.silenceHours * 60 * MINUTE;
  const buckets = Array.from({ length: people }, () => zeros(REPLY_LIMITS.length + 1));
  const monologue: PersonInsights['monologue'][] = new Array(people).fill(null);
  const comebacks = zeros(people);
  const early = zeros(people);
  const chars = zeros(people);
  const longSilences: Silence[] = [];
  const replies = isGroup ? Array.from({ length: people }, () => zeros(people)) : null;
  const months = new Map<number, { messages: number[]; starts: number[]; replies: number[][] }>();
  const readMonth = createMonthReader();
  const hours = Array.from({ length: people }, () => zeros(24));
  const milestones: Insights['milestones'] = [];
  let mark = 0;
  let turnStart = 0;
  let run = 0;

  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    const prev = i > 0 ? events[i - 1] : null;
    const gap = prev ? e.ts - prev.ts : Infinity;
    const m = readMonth(e.ts);
    let month = months.get(m);
    if (!month) months.set(m, (month = { messages: zeros(people), starts: zeros(people), replies: Array.from({ length: people }, () => []) }));
    month.messages[e.a]++;
    chars[e.a] += e.chars;
    const hour = Math.floor((e.ts - dayIndex(e.ts) * DAY_MS) / 3_600_000);
    hours[e.a][hour]++;
    if (hour >= 5 && hour < 9) early[e.a]++;

    if (gap >= gapLimit) month.starts[e.a]++;
    if (prev && gap >= LONG_SILENCE_DAYS * DAY_MS) {
      comebacks[e.a]++;
      longSilences.push({ from: prev.ts, to: e.ts, leftBy: prev.a, brokenBy: e.a });
    }
    if (!prev || prev.a !== e.a || gap >= gapLimit) {
      if (prev && prev.a !== e.a && gap < gapLimit) {
        const wait = (e.ts - turnStart) / MINUTE;
        const slot = REPLY_LIMITS.findIndex((limit) => wait <= limit);
        buckets[e.a][slot < 0 ? REPLY_LIMITS.length : slot]++;
        month.replies[e.a].push(wait);
        if (replies) replies[e.a][prev.a]++;
      }
      turnStart = e.ts;
      run = 0;
    }
    run++;
    if (run > (monologue[e.a]?.count ?? 1)) monologue[e.a] = { count: run, ts: e.ts };
    if (mark < MILESTONES.length && i + 1 === MILESTONES[mark]) {
      milestones.push({ n: MILESTONES[mark++], ts: e.ts, a: e.a });
    }
  }

  const pulse: Pulse[] = [];
  if (months.size > 0) {
    const keys = [...months.keys()];
    for (let m = keys[0]; m <= keys[keys.length - 1]; m++) {
      const found = months.get(m);
      pulse.push({
        month: monthLabel(m),
        messages: found?.messages ?? zeros(people),
        starts: found?.starts ?? zeros(people),
        replyMedian: found ? found.replies.map(median) : new Array(people).fill(null),
      });
    }
  }
  longSilences.sort((x, y) => (y.to - y.from) - (x.to - x.from));
  return { buckets, monologue, comebacks, early, chars, replies, pulse, hours, milestones, silences: { count: longSilences.length, longest: longSilences.slice(0, 5) } };
}

function nextMilestone(events: EventRow[]): Insights['next'] {
  const n = MILESTONES.find((m) => m > events.length);
  if (!n || events.length < 50) return null;
  const last = events[events.length - 1].ts;
  const window = Math.min(90, Math.max(1, (last - events[0].ts) / DAY_MS));
  let recent = 0;
  for (let i = events.length - 1; i >= 0 && events[i].ts > last - window * DAY_MS; i--) recent++;
  const days = Math.ceil((n - events.length) / (recent / window));
  // Previsões de muitos anos não dizem nada.
  return days <= 1825 ? { n, days } : null;
}

function countTerms(dataset: Dataset, period: Period | null, stop: Set<string>) {
  const words = dataset.participants.map(() => new Map<string, number>());
  const emojis = zeros(dataset.participants.length);
  for (const t of dataset.terms) {
    if (period && (t.month < period.from || t.month > period.to)) continue;
    if (t.type === 'emoji') emojis[t.a] += t.count;
    else if (!stop.has(t.term)) words[t.a].set(t.term, (words[t.a].get(t.term) ?? 0) + t.count);
  }
  return { words, emojis };
}

/** Palavras muito mais frequentes numa pessoa que no resto da conversa, com suavização para as raras. */
export function signatureWords(words: Map<string, number>[], limit = 8): TermItem[][] {
  const totals = words.map((m) => { let sum = 0; for (const n of m.values()) sum += n; return sum; });
  const all = totals.reduce((a, b) => a + b, 0);
  const overall = new Map<string, number>();
  for (const m of words) for (const [term, n] of m) overall.set(term, (overall.get(term) ?? 0) + n);
  return words.map((m, i) => {
    const others = all - totals[i];
    if (others === 0) return [];
    const found: (TermItem & { score: number })[] = [];
    for (const [term, count] of m) {
      if (count < 5) continue;
      const rest = (overall.get(term) ?? 0) - count;
      const lift = ((count + 0.5) / (totals[i] + 1)) / ((rest + 0.5) / (others + 1));
      if (lift >= 2) found.push({ term, count, score: Math.log(lift) * Math.sqrt(count) });
    }
    found.sort((x, y) => y.score - x.score || (x.term < y.term ? -1 : 1));
    return found.slice(0, limit).map(({ term, count }) => ({ term, count }));
  });
}

function countMarks(dataset: Dataset, period: Period | null): Partial<Record<MarkKey, number>>[] | null {
  if (!dataset.marks) return null;
  const out = dataset.participants.map((): Partial<Record<MarkKey, number>> => ({}));
  for (const m of dataset.marks) {
    if (period && (m.month < period.from || m.month > period.to)) continue;
    out[m.a][m.mark] = (out[m.a][m.mark] ?? 0) + m.count;
  }
  return out;
}

function findTextFlags(dataset: Dataset, marks: Partial<Record<MarkKey, number>>[] | null, total: number, { period, disabledRules }: InsightOptions): TextFlag[] {
  if (!marks) return [];
  const build = (kind: 'red' | 'green') => (rule: TextRule): TextFlag => {
    const counts = marks.map((m) => m[rule] ?? 0);
    const sum = counts.reduce((a, b) => a + b, 0);
    return {
      rule, kind, counts, total: sum, rate: total ? (sum * 1000) / total : 0,
      excerpts: dataset.excerpts.filter((e) => {
        if (e.rule !== rule) return false;
        if (!period) return true;
        const month = new Date(e.ts).toISOString().slice(0, 7);
        return month >= period.from && month <= period.to;
      }),
    };
  };
  const active = (rule: TextRule) => !disabledRules.includes(rule);
  return [...RED_RULES.filter(active).map(build('red')), ...GREEN_RULES.filter(active).map(build('green'))].filter((f) => f.total > 0);
}

export function computeInsights(dataset: Dataset, metrics: Metrics, opts: InsightOptions): Insights {
  const { criteria, period } = opts;
  const events = inPeriod(dataset.events, period);
  const count = dataset.participants.length;
  const walked = walk(events, count, criteria, metrics.isGroup);
  const terms = countTerms(dataset, period, opts.stopwords);
  const signatures = signatureWords(terms.words);
  const marks = countMarks(dataset, period);

  const people = metrics.people.map((p, i): PersonInsights => ({
    marks: marks?.[i] ?? null,
    style: null,
    replyBuckets: walked.buckets[i],
    signature: signatures[i],
    uniqueWords: terms.words[i].size,
    charsPerMessage: p.messages ? walked.chars[i] / p.messages : 0,
    typingMinutes: walked.chars[i] / CHARS_PER_MINUTE,
    emojis: terms.emojis[i],
    monologue: walked.monologue[i],
    earlyShare: p.messages ? walked.early[i] / p.messages : 0,
    comebacks: walked.comebacks[i],
  }));
  people.forEach((p, i) => { p.style = findStyle(metrics, metrics.people[i], p); });

  const harmony = metrics.isGroup || count !== 2 ? null : scoreHarmony(metrics, walked.hours, terms.words);
  const words = metrics.people.reduce((sum, p) => sum + p.words, 0);
  return {
    hasText: dataset.marks !== null,
    people,
    textFlags: findTextFlags(dataset, marks, metrics.total, opts),
    behaviour: findBehaviour(metrics, people, walked.pulse),
    harmony,
    awards: findAwards(metrics, people),
    achievements: findAchievements(metrics, people, harmony),
    pulse: walked.pulse,
    silences: walked.silences,
    milestones: walked.milestones,
    next: nextMilestone(events),
    replies: walked.replies,
    readingMinutes: words / WORDS_PER_MINUTE,
  };
}
