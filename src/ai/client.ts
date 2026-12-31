import {
  AiError, chatCall, modelsCall, readChat, readModels, type ChatReply, type ChatTurn, type Connection, type HttpCall,
} from '@/core/ai/providers';

const TIMEOUT = 180_000;

/**
 * O único lugar do app que usa a rede (network.test.ts confere). Os SDKs oficiais
 * não aceitam React Native, por isso o fetch direto.
 */
async function send(call: HttpCall, signal?: AbortSignal): Promise<{ status: number; json: unknown }> {
  const abort = new AbortController();
  const stop = () => abort.abort();
  signal?.addEventListener('abort', stop);
  const timer = setTimeout(stop, TIMEOUT);
  try {
    if (signal?.aborted) throw new AiError('cancelled');
    const response = await fetch(call.url, { method: call.method, headers: call.headers, body: call.body, signal: abort.signal });
    const json: unknown = await response.json().catch(() => null);
    return { status: response.status, json };
  } catch (error) {
    if (signal?.aborted) throw new AiError('cancelled');
    if (error instanceof AiError) throw error;
    throw new AiError('network');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

export async function askAi(connection: Connection, system: string, turns: ChatTurn[], signal?: AbortSignal): Promise<ChatReply> {
  const { status, json } = await send(chatCall(connection, system, turns), signal);
  if (signal?.aborted) throw new AiError('cancelled');
  return readChat(connection.provider, status, json);
}

export async function listModels(connection: Connection, signal?: AbortSignal): Promise<string[]> {
  const { status, json } = await send(modelsCall(connection), signal);
  return readModels(status, json);
}
