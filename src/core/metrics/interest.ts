import type { Band, Criteria, Interest, InterestMissing, Signal, SignalKey } from '../types';
import { SIGNAL_KEYS } from './criteria';

export const MINIMUMS = { days: 14, conversations: 10, messages: 20, replies: 10 } as const;

export interface SignalInputs {
  startShare: number;
  replyMedianMinutes: number;
  weekShare: number;
  medianWordsPerTurn: number;
  questionShare: number;
}

const clamp = (v: number) => Math.min(100, Math.max(0, v));

export function scoreSpeed(minutes: number): number {
  return minutes <= 2 ? 100 : clamp(100 * (1 - Math.log(minutes / 2) / Math.log(180)));
}

export function bandOf(score: number): Band {
  if (score >= 75) return 'muito-presente';
  if (score >= 50) return 'presente';
  return score >= 25 ? 'morno' : 'distante';
}

export function scoreInterest(input: SignalInputs, weights: Criteria['weights']): Extract<Interest, { status: 'ok' }> {
  const measured: Record<SignalKey, [raw: number, score: number]> = {
    initiative: [input.startShare, clamp((100 * input.startShare) / 0.6)],
    speed: [input.replyMedianMinutes, scoreSpeed(input.replyMedianMinutes)],
    consistency: [input.weekShare, clamp(100 * input.weekShare)],
    length: [input.medianWordsPerTurn, clamp((100 * Math.log(1 + input.medianWordsPerTurn)) / Math.log(21))],
    questions: [input.questionShare, clamp((100 * input.questionShare) / 0.25)],
  };
  const signals: Signal[] = SIGNAL_KEYS.map((key) => ({
    key, raw: measured[key][0], score: measured[key][1], weight: weights[key],
  }));
  const score = Math.round(signals.reduce((sum, s) => sum + s.score * s.weight, 0) / 100);
  return { status: 'ok', score, band: bandOf(score), signals };
}

/** Itens abaixo do mínimo; `messages` e `replies` são os da pessoa com menos. */
export function missingData(have: Record<InterestMissing['what'], number>): InterestMissing[] {
  const missing: InterestMissing[] = [];
  for (const what of ['days', 'conversations', 'messages', 'replies'] as const) {
    if (have[what] < MINIMUMS[what]) missing.push({ what, have: have[what], need: MINIMUMS[what] });
  }
  return missing;
}
