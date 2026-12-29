import * as SecureStore from 'expo-secure-store';

import { PROVIDERS, type ProviderId } from '@/core/ai/providers';

const name = (id: ProviderId) => `ai-key-${id}`;

/** As chaves ficam cifradas pelo Android Keystore, fora do banco e fora do backup. */
export async function loadKey(id: ProviderId): Promise<string> {
  // Uma chave que o Android não consegue mais decifrar vale como ausente.
  return (await SecureStore.getItemAsync(name(id)).catch(() => null)) ?? '';
}

export async function saveKey(id: ProviderId, key: string): Promise<void> {
  if (key) await SecureStore.setItemAsync(name(id), key);
  else await SecureStore.deleteItemAsync(name(id));
}

export async function removeAllKeys(): Promise<void> {
  for (const { id } of PROVIDERS) await SecureStore.deleteItemAsync(name(id));
}
