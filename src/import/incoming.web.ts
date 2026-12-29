import { getDocumentAsync } from 'expo-document-picker';
import type { IncomingChat } from './incoming';
import type { ImportSource } from './types';

export type { IncomingChat } from './incoming';
export type { ImportSource } from './types';

export async function pickSource(): Promise<ImportSource | null> {
  const picked = await getDocumentAsync({ type: ['text/plain', '.txt'], base64: false });
  const asset = picked.assets?.[0];
  return asset ? { uri: asset.uri, name: asset.name || null } : null;
}

export function discardSource(source: ImportSource): void {
  if (source.uri.startsWith('blob:')) URL.revokeObjectURL(source.uri);
}

// O expo-sharing lança erro no navegador ao procurar compartilhamentos.
const NOTHING: IncomingChat = { source: null, error: null, isResolving: false, clear: () => {} };

export function useIncomingChat(): IncomingChat {
  return NOTHING;
}
