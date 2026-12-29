import type { ResolvedSharePayload } from 'expo-sharing';
import { normalizeFileUri } from './paths';
import { hasChatPrefix } from './title';
import type { ImportSource } from './types';

export const SHARE_ERRORS = {
  text: 'Você compartilhou um texto. No WhatsApp, use "Exportar conversa" e escolha o OpenCringe.',
  noChat: 'Nenhuma conversa foi encontrada no que você compartilhou. Envie o .txt ou .zip exportado pelo WhatsApp.',
  copyFailed: 'Não foi possível receber o arquivo. Confira o espaço livre no aparelho e tente de novo.',
};

export type SharedFile = Pick<ResolvedSharePayload, 'contentUri' | 'contentMimeType' | 'originalName' | 'shareType'>;

function rank(file: SharedFile): number {
  const name = file.originalName ?? '';
  const mime = file.contentMimeType ?? '';
  const isText = /\.txt$/i.test(name) || (mime === 'text/plain' && !/\.[a-z0-9]{1,5}$/i.test(name));
  const isZip = /\.zip$/i.test(name) || /^application\/(?:x-)?zip/.test(mime);
  if (isText || isZip) return hasChatPrefix(name) || /^_chat\.txt$/i.test(name) ? 4 : isText ? 3 : 2;
  // Alguns aparelhos mandam o arquivo sem tipo e sem extensão.
  return mime === 'application/octet-stream' && !name.includes('.') ? 1 : 0;
}

/** `sizeOf` devolve 0 para arquivo ausente: o expo-sharing informa o caminho mesmo se a cópia falhar. */
export function chooseShared(
  files: readonly SharedFile[],
  sizeOf: (uri: string) => number,
): { source: ImportSource | null; error: string | null } {
  if (files.length === 0) return { source: null, error: null };
  const candidates = files
    .filter((f) => f.contentUri && f.shareType !== 'text' && f.shareType !== 'url' && rank(f) > 0)
    .map((f) => {
      const uri = normalizeFileUri(f.contentUri ?? '');
      return { uri, name: f.originalName, rank: rank(f), size: sizeOf(uri) };
    });
  const best = candidates
    .filter((c) => c.size > 0)
    .sort((a, b) => b.rank - a.rank || b.size - a.size)[0];
  if (best) return { source: { uri: best.uri, name: best.name }, error: null };
  if (candidates.length > 0) return { source: null, error: SHARE_ERRORS.copyFailed };
  const onlyText = files.every((f) => f.shareType === 'text' || f.shareType === 'url');
  return { source: null, error: onlyText ? SHARE_ERRORS.text : SHARE_ERRORS.noChat };
}
