import type { ProviderId } from '@/core/ai/providers';

/** No navegador, só para desenvolver: some ao recarregar. */
const keys = new Map<ProviderId, string>();

export const loadKey = async (id: ProviderId): Promise<string> => keys.get(id) ?? '';
export const saveKey = async (id: ProviderId, key: string): Promise<void> => { keys.set(id, key); };
export const removeAllKeys = async (): Promise<void> => { keys.clear(); };
