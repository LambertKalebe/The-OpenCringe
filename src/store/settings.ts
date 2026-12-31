import { isValidCriteria } from '@/core/metrics';
import type { AiTone } from '@/core/ai/prompt';
import { PROVIDERS } from '@/core/ai/providers';
import { ALL_RULES } from '@/core/signals';
import { DEFAULT_CRITERIA, type Criteria, type Dataset, type SignalKey } from '@/core/types';

import type { AiSettings, CardTheme, LanguageMode, Settings, ThemeMode } from './types';

export const DEFAULT_SETTINGS: Settings = {
  criteria: DEFAULT_CRITERIA,
  stopwords: { added: [], removed: [] },
  hideNames: true,
  theme: 'system',
  onboarded: false,
  language: 'system',
  lock: false,
  keepExcerpts: true,
  keepSample: false,
  disabledRules: [],
  cardTheme: 'night',
  ai: { provider: 'gemini', models: {}, baseUrl: '', tone: 'direct', hideNames: true },
  widgetAnalysis: null,
};

const SIGNALS = Object.keys(DEFAULT_CRITERIA.weights) as SignalKey[];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const words = (v: unknown): string[] => (Array.isArray(v) ? v.filter((w): w is string => typeof w === 'string') : []);

function readCriteria(v: unknown): Criteria {
  if (!isRecord(v) || !isRecord(v.weights)) return DEFAULT_CRITERIA;
  const { weights } = v;
  if (!SIGNALS.every((k) => typeof weights[k] === 'number')) return DEFAULT_CRITERIA;
  const criteria: Criteria = {
    silenceHours: Number(v.silenceHours),
    doubleMinutes: Number(v.doubleMinutes),
    weights: Object.fromEntries(SIGNALS.map((k) => [k, weights[k]])) as Criteria['weights'],
  };
  return isValidCriteria(criteria) ? criteria : DEFAULT_CRITERIA;
}

const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T => (options.includes(v as T) ? (v as T) : fallback);

function readAi(v: unknown): AiSettings {
  const base = DEFAULT_SETTINGS.ai;
  if (!isRecord(v)) return base;
  const models: AiSettings['models'] = {};
  if (isRecord(v.models)) for (const { id } of PROVIDERS) if (typeof v.models[id] === 'string') models[id] = v.models[id];
  return {
    provider: oneOf(v.provider, PROVIDERS.map((p) => p.id), base.provider),
    models,
    baseUrl: typeof v.baseUrl === 'string' ? v.baseUrl : '',
    tone: oneOf<AiTone>(v.tone, ['direct', 'gentle', 'funny'], base.tone),
    hideNames: v.hideNames !== false,
  };
}

/** Cada valor estragado volta ao padrão sem derrubar os outros. */
export function parseSettings(raw: Record<string, string>): Settings {
  const read = (key: keyof Settings): unknown => {
    try {
      return raw[key] === undefined ? undefined : JSON.parse(raw[key]);
    } catch {
      return undefined;
    }
  };
  const stopwords = read('stopwords');
  const theme = read('theme');
  const hideNames = read('hideNames');
  return {
    criteria: readCriteria(read('criteria')),
    stopwords: isRecord(stopwords) ? { added: words(stopwords.added), removed: words(stopwords.removed) } : DEFAULT_SETTINGS.stopwords,
    hideNames: typeof hideNames === 'boolean' ? hideNames : DEFAULT_SETTINGS.hideNames,
    theme: theme === 'light' || theme === 'dark' ? (theme satisfies ThemeMode) : 'system',
    onboarded: read('onboarded') === true,
    language: oneOf<LanguageMode>(read('language'), ['system', 'pt', 'en'], 'system'),
    lock: read('lock') === true,
    keepExcerpts: read('keepExcerpts') !== false,
    keepSample: read('keepSample') === true,
    disabledRules: words(read('disabledRules')).filter((r) => (ALL_RULES as readonly string[]).includes(r)) as Settings['disabledRules'],
    cardTheme: oneOf<CardTheme>(read('cardTheme'), ['night', 'paper', 'mint'], 'night'),
    ai: readAi(read('ai')),
    widgetAnalysis: Number.isSafeInteger(read('widgetAnalysis')) ? (read('widgetAnalysis') as number) : null,
  };
}

export function settingsToRows(settings: Settings): [string, string][] {
  return Object.entries(settings).map(([key, value]) => [key, JSON.stringify(value)]);
}

export function isDefaultCriteria(c: Criteria): boolean {
  return c.silenceHours === DEFAULT_CRITERIA.silenceHours && c.doubleMinutes === DEFAULT_CRITERIA.doubleMinutes
    && SIGNALS.every((k) => c.weights[k] === DEFAULT_CRITERIA.weights[k]);
}

export function describe(dataset: Dataset) {
  const { events, participants } = dataset;
  return {
    names: participants.map((p) => p.name),
    total: events.length,
    range: events.length ? { from: events[0].ts, to: events[events.length - 1].ts } : null,
  };
}
