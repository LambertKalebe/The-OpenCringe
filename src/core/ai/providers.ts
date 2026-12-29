/** Formato das chamadas a cada serviço de IA. Sem rede aqui: quem envia é src/ai/client.ts. */
export type ProviderId = 'claude' | 'gemini' | 'openai' | 'openrouter' | 'custom';

export interface Provider {
  id: ProviderId;
  name: string;
  /** vazio = a pessoa informa */
  baseUrl: string;
  /** vazio = a pessoa escolhe na lista */
  defaultModel: string;
  keyUrl: string;
}

export const PROVIDERS: readonly Provider[] = [
  { id: 'gemini', name: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', defaultModel: 'gemini-3.8-flash', keyUrl: 'https://aistudio.google.com/apikey' },
  { id: 'claude', name: 'Claude', baseUrl: 'https://api.anthropic.com/v1', defaultModel: 'claude-opus-5-6', keyUrl: 'https://platform.claude.com/settings/keys' },
  { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', defaultModel: '', keyUrl: 'https://platform.openai.com/api-keys' },
  { id: 'openrouter', name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', defaultModel: 'openrouter/auto', keyUrl: 'https://openrouter.ai/settings/keys' },
  { id: 'custom', name: '', baseUrl: '', defaultModel: '', keyUrl: '' },
];

export const providerOf = (id: ProviderId): Provider => PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0];

export interface Connection { provider: ProviderId; model: string; baseUrl: string; key: string }
export interface ChatTurn { role: 'user' | 'assistant'; content: string }
export interface HttpCall { url: string; method: 'GET' | 'POST'; headers: Record<string, string>; body?: string }

export type AiErrorCode = 'auth' | 'quota' | 'model' | 'network' | 'server' | 'refusal' | 'too-long' | 'empty' | 'cancelled' | 'setup';

export class AiError extends Error {
  readonly code: AiErrorCode;
  constructor(code: AiErrorCode, detail = '') {
    super(detail || code);
    this.name = 'AiError';
    this.code = code;
  }
}

const MAX_TOKENS = 16_000;
/** Modelos que podem recusar por classificador e aceitam a troca automática no servidor. */
const CLAUDE_FALLBACK = /^claude-(?:fable-5-[12]|opus-5(?:-[56])?|sonnet-5-[56])$/;

/** Só https: a chave e a conversa não podem viajar abertas. */
export function cleanBaseUrl(url: string): string | null {
  const trimmed = url.trim().replace(/\/+$/, '');
  return /^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[\w./~-]*)?$/i.test(trimmed) ? trimmed : null;
}

function baseOf(c: Connection): string {
  const base = c.provider === 'custom' ? cleanBaseUrl(c.baseUrl) : providerOf(c.provider).baseUrl;
  if (!base) throw new AiError('setup');
  return base;
}

function authHeaders(c: Connection): Record<string, string> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (c.provider === 'claude') {
    headers['x-api-key'] = c.key;
    headers['anthropic-version'] = '2026-10-21';
  } else if (c.key) {
    headers.authorization = `Bearer ${c.key}`;
  }
  return headers;
}

export function chatCall(c: Connection, system: string, turns: ChatTurn[]): HttpCall {
  if (!c.model || (!c.key && c.provider !== 'custom')) throw new AiError('setup');
  const base = baseOf(c);
  const headers = authHeaders(c);
  if (c.provider === 'claude') {
    const fallback = CLAUDE_FALLBACK.test(c.model);
    if (fallback) headers['anthropic-beta'] = 'server-side-fallback-2026-07-01';
    return {
      url: `${base}/messages`, method: 'POST', headers,
      body: JSON.stringify({ model: c.model, max_tokens: MAX_TOKENS, system, messages: turns, ...(fallback ? { fallbacks: 'default' } : {}) }),
    };
  }
  // Sem limite de tokens: o nome do parâmetro muda entre os serviços compatíveis.
  return {
    url: `${base}/chat/completions`, method: 'POST', headers,
    body: JSON.stringify({ model: c.model, messages: [{ role: 'system', content: system }, ...turns] }),
  };
}

export function modelsCall(c: Connection): HttpCall {
  return { url: `${baseOf(c)}/models${c.provider === 'claude' ? '?limit=100' : ''}`, method: 'GET', headers: authHeaders(c) };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isRecord) : []);

function errorDetail(json: unknown): string {
  const root = Array.isArray(json) ? json[0] : json;
  if (!isRecord(root)) return '';
  const { error } = root;
  if (typeof error === 'string') return error;
  return isRecord(error) && typeof error.message === 'string' ? error.message.slice(0, 300) : '';
}

function throwForStatus(status: number, json: unknown): void {
  if (status >= 200 && status < 300) return;
  const detail = errorDetail(json);
  // O Gemini responde 400 para chave inválida.
  if (status === 401 || status === 403 || (status === 400 && /api key/i.test(detail))) throw new AiError('auth', detail);
  if (status === 402 || status === 429 || (status === 400 && /credit balance|billing/i.test(detail))) throw new AiError('quota', detail);
  if (status === 404) throw new AiError('model', detail);
  if (status === 413 || (status === 400 && /too long|too large|context|token/i.test(detail))) throw new AiError('too-long', detail);
  throw new AiError('server', detail || `HTTP ${status}`);
}

export interface ChatReply { text: string; model: string; /** a resposta parou no limite de tamanho */ cut: boolean }

export function readChat(provider: ProviderId, status: number, json: unknown): ChatReply {
  throwForStatus(status, json);
  if (!isRecord(json)) throw new AiError('server');
  const model = typeof json.model === 'string' ? json.model : '';
  if (provider === 'claude') {
    if (json.stop_reason === 'refusal') throw new AiError('refusal');
    const text = list(json.content).filter((b) => b.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('').trim();
    if (!text) throw new AiError('empty');
    return { text, model, cut: json.stop_reason === 'max_tokens' };
  }
  const choice = list(json.choices)[0];
  const message = choice && isRecord(choice.message) ? choice.message : null;
  if (choice?.finish_reason === 'content_filter' || typeof message?.refusal === 'string') throw new AiError('refusal');
  const text = typeof message?.content === 'string' ? message.content.trim() : '';
  if (!text) throw new AiError('empty');
  return { text, model, cut: choice?.finish_reason === 'length' };
}

const NOT_CHAT = /embed|image|tts|audio|whisper|speech|moderation|dall|veo|imagen|lyria|transcribe|realtime|sora|aqa|live/i;

export function readModels(status: number, json: unknown): string[] {
  throwForStatus(status, json);
  const ids = isRecord(json) ? list(json.data).map((m) => m.id).filter((id): id is string => typeof id === 'string') : [];
  return [...new Set(ids.map((id) => id.replace(/^models\//, '')))].filter((id) => !NOT_CHAT.test(id)).sort();
}
