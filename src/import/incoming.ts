import { useMemo } from 'react';
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { useIncomingShare } from 'expo-sharing';
import { normalizeFileUri } from './paths';
import { chooseShared, SHARE_ERRORS, type ShareError } from './shared-choice';
import type { ImportSource } from './types';

export type { ImportSource } from './types';

export interface IncomingChat {
  source: ImportSource | null;
  error: ShareError | null;
  isResolving: boolean;
  /** esquece o compartilhamento e apaga as cópias dele no cache */
  clear: () => void;
}

/**
 * O seletor copia o arquivo para cache/DocumentPicker, porque o leitor de zip
 * não abre content://. Depois de ler, chame discardSource().
 */
export async function pickSource(): Promise<ImportSource | null> {
  const picked = await getDocumentAsync({
    type: ['text/plain', 'application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  const asset = picked.assets?.[0];
  return asset ? { uri: asset.uri, name: asset.name || null } : null;
}

/** Apaga a cópia feita por pickSource(). Ignora qualquer outro arquivo. */
export function discardSource(source: ImportSource): void {
  const uri = normalizeFileUri(source.uri);
  const folder = `${normalizeFileUri(Paths.cache.uri).replace(/\/+$/, '')}/DocumentPicker/`;
  if (!uri.startsWith(folder) || uri.includes('..')) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Já apagado, ou o sistema limpa o cache depois.
  }
}

function sizeOf(uri: string): number {
  try {
    const file = new File(uri);
    return file.exists ? file.size : 0;
  } catch {
    return 0;
  }
}

export function useIncomingChat(): IncomingChat {
  const { sharedPayloads, resolvedSharedPayloads, isResolving, error, clearSharedPayloads } = useIncomingShare();
  const choice = useMemo(() => chooseShared(resolvedSharedPayloads, sizeOf), [resolvedSharedPayloads]);

  const pending = sharedPayloads.length > 0 && resolvedSharedPayloads.length === 0 && !error;
  let message = choice.error;
  if (error) {
    // Resolver um link exige internet, que o app não tem: também é um texto compartilhado.
    const onlyText = sharedPayloads.every((p) => p.shareType === 'text' || p.shareType === 'url');
    message = sharedPayloads.length > 0 && onlyText ? SHARE_ERRORS.text : SHARE_ERRORS.copyFailed;
  }
  return { source: choice.source, error: message, isResolving: isResolving || pending, clear: clearSharedPayloads };
}
