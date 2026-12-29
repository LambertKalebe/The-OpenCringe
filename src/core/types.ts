/**
 * Contrato entre o leitor de conversas, o motor de métricas e as telas.
 *
 * Datas: o WhatsApp exporta a hora local sem fuso. Todo `ts` aqui é
 * Date.UTC(ano, mês, dia, hora, min, seg) desses números, e deve ser lido só
 * com getUTC*. Nunca use o fuso do aparelho.
 */

export type MessageKind =
  | 'text' | 'image' | 'video' | 'audio' | 'sticker' | 'gif' | 'document'
  | 'contact' | 'location' | 'poll'
  /** mídia cujo tipo o arquivo não informa */
  | 'media'
  | 'deleted'
  /** chamada: não conta como mensagem */
  | 'call'
  /** aviso do WhatsApp: não conta como mensagem */
  | 'system';

export type DateOrder = 'DMY' | 'MDY' | 'YMD';

export interface ParsedMessage {
  ts: number;
  /** null em avisos do sistema */
  author: string | null;
  kind: MessageKind;
  /** texto digitado (ou legenda), sem o aviso de mídia e sem a marca de editada */
  text: string;
  /** o arquivo diz que a mensagem foi editada */
  edited?: true;
}

export interface ParseResult {
  messages: ParsedMessage[];
  /** autores na ordem em que aparecem, com o total de mensagens válidas */
  authors: { name: string; messages: number }[];
  dateOrder: DateOrder;
  /** true quando nada no arquivo decide entre dia/mês e mês/dia */
  dateAmbiguous: boolean;
  /** true quando há um aviso que só existe em grupo; false não garante que seja uma conversa a dois */
  groupNotice: boolean;
  /** linhas não vazias que não foram entendidas (antes do primeiro cabeçalho ou com data impossível) */
  unrecognizedLines: number;
}

// ---------------------------------------------------------------- dados salvos

export interface Participant { id: number; name: string }

/** Uma mensagem válida, sem o texto. `a` é o índice em participants. */
export interface EventRow {
  ts: number;
  a: number;
  kind: Exclude<MessageKind, 'call' | 'system'>;
  words: number;
  chars: number;
  /** tem "?" fora de links */
  question: boolean;
  links: number;
  laugh: boolean;
}

export interface TermCount { month: string; a: number; type: 'word' | 'emoji'; term: string; count: number }

/** Sinais de alerta procurados no texto. Os identificadores ficam nos dados salvos: não renomeie. */
export type RedRule = 'control' | 'guilt' | 'belittle' | 'dismiss' | 'threat' | 'cold' | 'excuse';
export type GreenRule = 'support' | 'care' | 'repair' | 'gratitude' | 'affection' | 'plans' | 'praise';
export type TextRule = RedRule | GreenRule;
/** Contagens tiradas do texto na importação. */
export type MarkKey = TextRule | 'swear' | 'shout' | 'dry' | 'greeting' | 'edited';

export interface MarkCount { month: string; a: number; mark: MarkKey; count: number }

/** Trecho curto que motivou um sinal. Só existe se a pessoa deixou guardar trechos. */
export interface Excerpt { rule: TextRule; ts: number; a: number; text: string }

export interface SampleLine { ts: number; a: number; text: string }

/**
 * O que fica no aparelho. O texto das mensagens não entra, fora duas exceções
 * que a pessoa controla na importação: `excerpts` e `sample`.
 */
export interface Dataset {
  participants: Participant[];
  /** participants[me], ou null */
  me: number | null;
  /** grupo, mesmo que só duas pessoas tenham escrito */
  isGroup: boolean;
  /** em ordem de tempo; empates mantêm a ordem do arquivo */
  events: EventRow[];
  terms: TermCount[];
  /** null em análises salvas pela versão 1.0, que não procurava sinais */
  marks: MarkCount[] | null;
  excerpts: Excerpt[];
  /** amostra da conversa para a IA; vazia, a não ser que a pessoa peça */
  sample: SampleLine[];
  calls: number;
  unrecognizedLines: number;
}

// ---------------------------------------------------------------- critérios

export type SignalKey = 'initiative' | 'speed' | 'consistency' | 'length' | 'questions';

export interface Criteria {
  /** silêncio que encerra a conversa, em horas (2 a 24) */
  silenceHours: number;
  /** espera para mensagem dupla, em minutos (15 até menos que o silêncio) */
  doubleMinutes: number;
  /** soma 100 */
  weights: Record<SignalKey, number>;
}

export const DEFAULT_CRITERIA: Criteria = {
  silenceHours: 6,
  doubleMinutes: 60,
  weights: { initiative: 25, speed: 25, consistency: 20, length: 15, questions: 15 },
};

export interface StopwordPrefs { added: string[]; removed: string[] }

/** meses inteiros 'AAAA-MM', inclusive nas duas pontas */
export interface Period { from: string; to: string }

// ---------------------------------------------------------------- resultados

export interface TermItem { term: string; count: number }

export interface Signal {
  key: SignalKey;
  /** valor medido: fração 0..1 (initiative, consistency, questions), minutos (speed), palavras (length) */
  raw: number;
  /** 0 a 100, sem arredondar */
  score: number;
  weight: number;
}

export type Band = 'distante' | 'morno' | 'presente' | 'muito-presente';

export type Interest =
  | { status: 'ok'; score: number; band: Band; signals: Signal[] }
  | { status: 'insufficient'; missing: InterestMissing[] };

export interface InterestMissing {
  what: 'days' | 'conversations' | 'messages' | 'replies';
  have: number;
  need: number;
}

export interface PersonMetrics {
  id: number;
  name: string;
  messages: number;
  /** 0..1 */
  share: number;
  kinds: Record<EventRow['kind'], number>;
  /** mensagens com pelo menos um link */
  withLinks: number;
  words: number;
  longest: { ts: number; chars: number; words: number } | null;
  /** iniciativas; respostas tardias não contam */
  starts: number;
  /** starts / soma de starts de todos; 0 se ninguém iniciou */
  startShare: number;
  lateReplies: number;
  replyMedianMinutes: number | null;
  repliesMeasured: number;
  /** null em grupos */
  doubles: number | null;
  /** perguntas desta pessoa que ficaram sem resposta; null em grupos */
  unanswered: number | null;
  ends: number;
  /** 0..1 das mensagens desta pessoa, entre 0h00 e 4h59 */
  nightShare: number;
  laughs: number;
  turns: number;
  questionTurns: number;
  /** questionTurns / turns */
  questionShare: number;
  medianWordsPerTurn: number | null;
  /** fração das semanas do período com mensagem desta pessoa */
  weekShare: number;
  topWords: TermItem[];
  topEmojis: TermItem[];
  /** null em grupos */
  interest: Interest | null;
}

export interface Metrics {
  isGroup: boolean;
  /** primeira e última mensagem dentro do período; null se não houver mensagens */
  range: { from: number; to: number } | null;
  /** dias de calendário entre a primeira e a última, inclusive */
  days: number;
  activeDays: number;
  total: number;
  conversations: number;
  people: PersonMetrics[];
  /** [dia da semana, 0 = domingo][hora] */
  heatmap: number[][];
  /** todos os meses do período, inclusive os vazios; counts segue people */
  monthly: { month: string; counts: number[] }[];
  streak: { days: number; from: number; to: number } | null;
  busiestDay: { day: number; count: number } | null;
  longestSilence: { from: number; to: number } | null;
}
