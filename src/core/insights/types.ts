import type { Excerpt, MarkKey, SignalKey, TermItem, TextRule } from '../types';

/** Sinais tirados só dos números, sem ler o texto. */
export type RedBehaviour = 'oneSidedStarts' | 'oneSidedTalk' | 'slowing' | 'fading' | 'unanswered' | 'dryReplies' | 'vanishing';
export type GreenBehaviour = 'balancedTalk' | 'balancedStarts' | 'fastBoth' | 'growing' | 'curious' | 'laughing' | 'steady';

export interface TextFlag {
  rule: TextRule;
  kind: 'red' | 'green';
  /** vezes por pessoa, na ordem de people */
  counts: number[];
  total: number;
  /** ocorrências a cada mil mensagens */
  rate: number;
  excerpts: Excerpt[];
}

export interface BehaviourFlag {
  key: RedBehaviour | GreenBehaviour;
  kind: 'red' | 'green';
  /** índice em people, ou null quando vale para a conversa */
  person: number | null;
  /** número que motivou o sinal; a unidade depende de `key` */
  value: number;
  other?: number;
}

export type AxisKey = 'pace' | 'depth' | 'initiative' | 'curiosity' | 'humour' | 'warmth';
export type Archetype =
  | 'lightning' | 'novelist' | 'machinegun' | 'detective' | 'comedian' | 'podcaster' | 'collector' | 'owl'
  | 'spark' | 'sweetheart' | 'minimalist' | 'ghost' | 'emojist' | 'journalist' | 'steady';

export interface Style {
  main: Archetype;
  second: Archetype | null;
  /** 0 a 100; warmth é null em análises sem sinais */
  axes: Record<AxisKey, number | null>;
}

export type HarmonyKey = 'talk' | 'starts' | 'speed' | 'length' | 'hours' | 'words';
export type Harmony =
  | { status: 'ok'; score: number; parts: { key: HarmonyKey; score: number }[] }
  | { status: 'insufficient' };

export type AwardKey =
  | 'talkative' | 'starter' | 'fastest' | 'closer' | 'owl' | 'early' | 'funny' | 'curious' | 'novelist' | 'photographer'
  | 'podcaster' | 'stickers' | 'emojis' | 'linker' | 'regretful' | 'sweet' | 'polite' | 'swearer' | 'shouter' | 'silent' | 'monologue';
export interface Award { key: AwardKey; person: number; value: number }

export type AchievementKey = 'messages1k' | 'messages10k' | 'messages100k' | 'streak7' | 'streak30' | 'streak100' | 'year' | 'years3' | 'day500' | 'comeback' | 'allHours' | 'balanced' | 'laughs1k' | 'polyglot';
export interface Achievement { key: AchievementKey; done: boolean; /** 0 a 1 */ progress: number }

export interface Pulse {
  month: string;
  /** por pessoa */
  messages: number[];
  starts: number[];
  replyMedian: (number | null)[];
}

export interface Silence { from: number; to: number; leftBy: number; brokenBy: number }

export interface PersonInsights {
  marks: Partial<Record<MarkKey, number>> | null;
  style: Style | null;
  /** respostas em cada faixa de REPLY_LIMITS, mais a última aberta */
  replyBuckets: number[];
  /** palavras que esta pessoa usa bem mais que as outras */
  signature: TermItem[];
  uniqueWords: number;
  charsPerMessage: number;
  /** minutos estimados digitando */
  typingMinutes: number;
  emojis: number;
  /** maior sequência de mensagens sem ninguém no meio */
  monologue: { count: number; ts: number } | null;
  /** mensagens entre 5h e 8h59 */
  earlyShare: number;
  /** silêncios longos que esta pessoa quebrou */
  comebacks: number;
}

export interface Insights {
  /** false em análises da versão 1.0: é preciso importar de novo para ver os sinais do texto */
  hasText: boolean;
  people: PersonInsights[];
  textFlags: TextFlag[];
  behaviour: BehaviourFlag[];
  harmony: Harmony | null;
  awards: Award[];
  achievements: Achievement[];
  pulse: Pulse[];
  silences: { count: number; longest: Silence[] };
  milestones: { n: number; ts: number; a: number }[];
  /** próxima marca redonda, no ritmo dos últimos 90 dias */
  next: { n: number; days: number } | null;
  /** quem escreve logo depois de quem: replies[de][para]; só em grupos */
  replies: number[][] | null;
  readingMinutes: number;
}

export type { SignalKey };
