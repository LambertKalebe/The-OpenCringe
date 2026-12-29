/** O Java gera "file:/data/..."; o resto do app espera "file:///data/...". */
export function normalizeFileUri(uri: string): string {
  return uri.replace(/^file:\/*/, 'file:///');
}

/** Caminho puro: o leitor de zip não decodifica "%20" nem acentos do URI. */
export function toNativePath(uri: string): string {
  if (!/^file:/.test(uri)) return uri;
  const path = normalizeFileUri(uri).slice('file://'.length);
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}
