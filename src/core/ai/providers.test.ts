import { describe, expect, it } from 'vitest';
import { AiError, chatCall, cleanBaseUrl, modelsCall, readChat, readModels, type Connection } from './providers';

const c = (patch: Partial<Connection> = {}): Connection => ({ provider: 'claude', model: 'claude-opus-5-6', baseUrl: '', key: 'k', ...patch });
const code = (fn: () => unknown) => {
  try { fn(); } catch (e) { return (e as AiError).code; }
  return null;
};

describe('chamadas', () => {
  it('Claude usa o próprio formato', () => {
    const call = chatCall(c(), 'sis', [{ role: 'user', content: 'oi' }]);
    expect(call.url).toBe('https://api.anthropic.com/v1/messages');
    expect(call.headers).toMatchObject({ 'x-api-key': 'k', 'anthropic-beta': 'server-side-fallback-2026-07-01' });
    expect(JSON.parse(call.body ?? '')).toMatchObject({ system: 'sis', fallbacks: 'default', messages: [{ role: 'user', content: 'oi' }] });
    expect(JSON.parse(chatCall(c({ model: 'claude-haiku-5-5' }), 's', []).body ?? '')).not.toHaveProperty('fallbacks');
  });
  it('os outros usam o formato compatível', () => {
    const call = chatCall(c({ provider: 'gemini', model: 'm' }), 'sis', [{ role: 'user', content: 'oi' }]);
    expect(call.url).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
    expect(call.headers.authorization).toBe('Bearer k');
    expect(JSON.parse(call.body ?? '').messages[0]).toEqual({ role: 'system', content: 'sis' });
  });
  it('endereço próprio só com https', () => {
    expect(cleanBaseUrl(' https://ia.exemplo.com/v1/ ')).toBe('https://ia.exemplo.com/v1');
    expect(cleanBaseUrl('http://ia.exemplo.com')).toBeNull();
    expect(cleanBaseUrl('https://a@b.com')).toBeNull();
    expect(code(() => modelsCall(c({ provider: 'custom', baseUrl: 'http://x' })))).toBe('setup');
    expect(code(() => chatCall(c({ key: '' }), '', []))).toBe('setup');
  });
});

describe('respostas', () => {
  it('lê o texto e avisa quando foi cortado', () => {
    expect(readChat('claude', 200, { model: 'x', stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: ' oi ' }] })).toEqual({ text: 'oi', model: 'x', cut: false });
    expect(readChat('openai', 200, { choices: [{ finish_reason: 'length', message: { content: 'oi' } }] })).toMatchObject({ text: 'oi', cut: true });
  });
  it.each([
    [401, {}, 'auth'], [400, [{ error: { message: 'API key not valid' } }], 'auth'], [429, {}, 'quota'],
    [400, { error: { message: 'Your credit balance is too low' } }, 'quota'], [404, {}, 'model'], [500, null, 'server'], [529, {}, 'server'], [413, {}, 'too-long'],
  ])('HTTP %i', (status, json, expected) => {
    expect(code(() => readChat('gemini', status, json))).toBe(expected);
  });
  it('recusa e resposta vazia', () => {
    expect(code(() => readChat('claude', 200, { stop_reason: 'refusal', content: [] }))).toBe('refusal');
    expect(code(() => readChat('openai', 200, { choices: [] }))).toBe('empty');
  });
  it('lista modelos de conversa', () => {
    expect(readModels(200, { data: [{ id: 'models/gemini-b' }, { id: 'text-embedding-1' }, { id: 'a' }] })).toEqual(['a', 'gemini-b']);
  });
});
