import {
  DAY_MS, createMonthReader, dayIndex, monthIndex, monthLabel, monthStart, parseMonth, weekIndex, weekday,
} from '../dataset/calendar';
import { buildStopwords } from '../text';
import type { Criteria, Dataset, EventRow, Metrics, Period, PersonMetrics, StopwordPrefs } from '../types';
import { missingData, scoreInterest } from './interest';
import { median, topTerms } from './rank';

export {
  DOUBLE_MINUTES_MIN, SIGNAL_KEYS, SILENCE_HOURS_MAX, SILENCE_HOURS_MIN, isValidCriteria, normaliseWeights,
} from './criteria';
export { MINIMUMS, bandOf } from './interest';

const TOP_WORDS = 50;
const TOP_EMOJIS = 20;
const MINUTE_MS = 60_000;

export interface MetricsOptions { criteria: Criteria; stopwords: StopwordPrefs; period: Period | null }

/** Todos os meses entre a primeira e a última mensagem, inclusive os vazios. */
export function listMonths(dataset: Dataset): string[] {
  const { events } = dataset;
  if (events.length === 0) return [];
  const months: string[] = [];
  const last = monthIndex(events[events.length - 1].ts);
  for (let m = monthIndex(events[0].ts); m <= last; m++) months.push(monthLabel(m));
  return months;
}

const emptyKinds = (): Record<EventRow['kind'], number> => ({
  text: 0, image: 0, video: 0, audio: 0, sticker: 0, gif: 0, document: 0,
  contact: 0, location: 0, poll: 0, media: 0, deleted: 0,
});

interface Tally {
  messages: number;
  kinds: Record<EventRow['kind'], number>;
  withLinks: number;
  words: number;
  longest: PersonMetrics['longest'];
  night: number;
  laughs: number;
  weeks: number;
  lastWeek: number;
  starts: number;
  lateReplies: number;
  ends: number;
  doubles: number;
  unanswered: number;
  turns: number;
  questionTurns: number;
  replyMinutes: number[];
  turnWords: number[];
}

const newTally = (): Tally => ({
  messages: 0, kinds: emptyKinds(), withLinks: 0, words: 0, longest: null, night: 0, laughs: 0,
  weeks: 0, lastWeek: NaN, starts: 0, lateReplies: 0, ends: 0, doubles: 0, unanswered: 0,
  turns: 0, questionTurns: 0, replyMinutes: [], turnWords: [],
});

type InPeriod = (ts: number) => boolean;

function periodFilter(period: Period | null): InPeriod {
  if (!period) return () => true;
  const from = monthStart(parseMonth(period.from));
  const to = monthStart(parseMonth(period.to) + 1);
  return (ts) => ts >= from && ts < to;
}

/**
 * Conversas e turnos. Percorre a lista inteira, mesmo com período, para que o
 * corte do filtro não crie inícios falsos; só a contagem respeita o período.
 */
function tallyConversations(
  events: EventRow[], tallies: Tally[], criteria: Criteria, isGroup: boolean, inPeriod: InPeriod,
): number {
  const silence = criteria.silenceHours * 60 * MINUTE_MS;
  const double = criteria.doubleMinutes * MINUTE_MS;
  let conversations = 0;
  let turn: { a: number; ts: number; question: boolean; words: number } | null = null;

  const closeTurn = () => {
    if (!turn || !inPeriod(turn.ts)) return;
    const t = tallies[turn.a];
    t.turns++;
    if (turn.question) t.questionTurns++;
    if (turn.words > 0) t.turnWords.push(turn.words);
  };

  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    const prev = i > 0 ? events[i - 1] : null;
    const gap = prev ? e.ts - prev.ts : Infinity;
    const opens = gap >= silence;
    const counts = inPeriod(e.ts);
    const me = tallies[e.a];

    if (opens) {
      if (prev && inPeriod(prev.ts)) tallies[prev.a].ends++;
      if (counts) conversations++;
      const pending = !isGroup && turn !== null && turn.question;
      if (pending && turn && turn.a !== e.a) {
        if (counts) {
          me.lateReplies++;
          me.replyMinutes.push((e.ts - turn.ts) / MINUTE_MS);
        }
      } else {
        if (counts) me.starts++;
        // A pergunta pertence ao período do turno em que foi feita.
        if (pending && turn && inPeriod(turn.ts)) tallies[turn.a].unanswered++;
      }
    } else if (turn && turn.a !== e.a) {
      if (counts) me.replyMinutes.push((e.ts - turn.ts) / MINUTE_MS);
    } else if (counts && gap >= double) {
      me.doubles++;
    }

    if (!turn || opens || turn.a !== e.a) {
      closeTurn();
      turn = { a: e.a, ts: e.ts, question: e.question, words: e.words };
    } else {
      turn.question = turn.question || e.question;
      turn.words += e.words;
    }
  }
  closeTurn();
  const last = events.length > 0 ? events[events.length - 1] : null;
  if (last && inPeriod(last.ts)) tallies[last.a].ends++;
  return conversations;
}

type Activity = Pick<Metrics, 'range' | 'activeDays' | 'heatmap' | 'streak' | 'busiestDay' | 'longestSilence'>;

/** Contagens que dependem só das mensagens do período. */
function tallyMessages(
  events: EventRow[], tallies: Tally[], inPeriod: InPeriod, onMonth: (month: number, a: number) => void,
): Activity {
  const out: Activity = {
    range: null, activeDays: 0, streak: null, busiestDay: null, longestSilence: null,
    heatmap: Array.from({ length: 7 }, () => new Array<number>(24).fill(0)),
  };
  const readMonth = createMonthReader();
  let day = NaN;
  let dayCount = 0;
  let dayAuthor = -1;
  let dayShared = false;
  let runDays = 0;
  let runEnd = NaN;

  const closeDay = () => {
    if (dayCount === 0) return;
    out.activeDays++;
    if (!out.busiestDay || dayCount > out.busiestDay.count) out.busiestDay = { day: day * DAY_MS, count: dayCount };
    if (!dayShared) return;
    runDays = runEnd === day - 1 ? runDays + 1 : 1;
    runEnd = day;
    if (!out.streak || runDays > out.streak.days) {
      out.streak = { days: runDays, from: (day - runDays + 1) * DAY_MS, to: day * DAY_MS };
    }
  };

  for (const e of events) {
    if (!inPeriod(e.ts)) continue;
    const t = tallies[e.a];
    t.messages++;
    t.kinds[e.kind]++;
    t.words += e.words;
    if (e.links > 0) t.withLinks++;
    if (e.laugh) t.laughs++;
    if (e.chars > 0 && (!t.longest || e.chars > t.longest.chars)) {
      t.longest = { ts: e.ts, chars: e.chars, words: e.words };
    }

    const d = dayIndex(e.ts);
    const hour = Math.floor((e.ts - d * DAY_MS) / 3_600_000);
    if (hour < 5) t.night++;
    out.heatmap[weekday(d)][hour]++;
    const week = weekIndex(d);
    if (week !== t.lastWeek) {
      t.lastWeek = week;
      t.weeks++;
    }
    onMonth(readMonth(e.ts), e.a);

    if (d !== day) {
      closeDay();
      day = d;
      dayCount = 0;
      dayAuthor = e.a;
      dayShared = false;
    }
    dayCount++;
    if (e.a !== dayAuthor) dayShared = true;

    if (!out.range) {
      out.range = { from: e.ts, to: e.ts };
    } else {
      const s = out.longestSilence;
      if (!s || e.ts - out.range.to > s.to - s.from) out.longestSilence = { from: out.range.to, to: e.ts };
      out.range.to = e.ts;
    }
  }
  closeDay();
  return out;
}

function rankTerms(dataset: Dataset, stopwords: StopwordPrefs, period: Period | null) {
  const stop = buildStopwords(stopwords);
  const words = dataset.participants.map(() => new Map<string, number>());
  const emojis = dataset.participants.map(() => new Map<string, number>());
  for (const t of dataset.terms) {
    if (period && (t.month < period.from || t.month > period.to)) continue;
    if (t.type === 'word' && stop.has(t.term)) continue;
    const map = (t.type === 'word' ? words : emojis)[t.a];
    map.set(t.term, (map.get(t.term) ?? 0) + t.count);
  }
  return {
    words: words.map((m) => topTerms(m, TOP_WORDS)),
    emojis: emojis.map((m) => topTerms(m, TOP_EMOJIS)),
  };
}

export function computeMetrics(dataset: Dataset, opts: MetricsOptions): Metrics {
  const { events, participants } = dataset;
  const { criteria, period } = opts;
  const isGroup = participants.length > 2;
  const inPeriod = periodFilter(period);
  const tallies = participants.map(newTally);

  const months = listMonths(dataset).filter((m) => !period || (m >= period.from && m <= period.to));
  const monthly = months.map((month) => ({ month, counts: participants.map(() => 0) }));
  const firstMonth = months.length > 0 ? parseMonth(months[0]) : 0;

  const conversations = tallyConversations(events, tallies, criteria, isGroup, inPeriod);
  const activity = tallyMessages(events, tallies, inPeriod, (m, a) => { monthly[m - firstMonth].counts[a]++; });
  const top = rankTerms(dataset, opts.stopwords, period);

  const { range } = activity;
  const days = range ? dayIndex(range.to) - dayIndex(range.from) + 1 : 0;
  const weeks = range ? weekIndex(dayIndex(range.to)) - weekIndex(dayIndex(range.from)) + 1 : 0;
  const total = tallies.reduce((s, t) => s + t.messages, 0);
  const allStarts = tallies.reduce((s, t) => s + t.starts, 0);
  const ratio = (part: number, whole: number) => (whole === 0 ? 0 : part / whole);

  // Com uma pessoa só, a outra conta como zero e o interesse fica insuficiente.
  const smaller = (pick: (t: Tally) => number) =>
    tallies.length < 2 ? 0 : Math.min(pick(tallies[0]), pick(tallies[1]));
  const missing = missingData({
    days, conversations, messages: smaller((t) => t.messages), replies: smaller((t) => t.replyMinutes.length),
  });

  const people = participants.map((p, i): PersonMetrics => {
    const t = tallies[i];
    const startShare = ratio(t.starts, allStarts);
    const questionShare = ratio(t.questionTurns, t.turns);
    const weekShare = ratio(t.weeks, weeks);
    const replyMedianMinutes = median(t.replyMinutes);
    const medianWordsPerTurn = median(t.turnWords);
    let interest: PersonMetrics['interest'] = null;
    if (!isGroup) {
      interest = missing.length > 0 || replyMedianMinutes === null
        ? { status: 'insufficient', missing: missing.map((m) => ({ ...m })) }
        : scoreInterest(
          { startShare, replyMedianMinutes, weekShare, medianWordsPerTurn: medianWordsPerTurn ?? 0, questionShare },
          criteria.weights,
        );
    }
    return {
      id: p.id, name: p.name,
      messages: t.messages, share: ratio(t.messages, total), kinds: t.kinds, withLinks: t.withLinks,
      words: t.words, longest: t.longest,
      starts: t.starts, startShare, lateReplies: t.lateReplies,
      replyMedianMinutes, repliesMeasured: t.replyMinutes.length,
      doubles: isGroup ? null : t.doubles, unanswered: isGroup ? null : t.unanswered,
      ends: t.ends, nightShare: ratio(t.night, t.messages), laughs: t.laughs,
      turns: t.turns, questionTurns: t.questionTurns, questionShare, medianWordsPerTurn, weekShare,
      topWords: top.words[i], topEmojis: top.emojis[i], interest,
    };
  });

  return { isGroup, days, total, conversations, people, monthly, ...activity };
}
