import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Apaga o que sobrou no cache de um compartilhamento anterior. */
export function clearShared(): void {
  for (const name of ['opencringe-backup.json', 'opencringe-dados.csv']) {
    try {
      const file = new File(Paths.cache, name);
      if (file.exists) file.delete();
    } catch {
      // O sistema limpa o cache depois.
    }
  }
}

export async function shareText(name: 'opencringe-backup.json' | 'opencringe-dados.csv', content: string, mimeType: string): Promise<void> {
  clearShared();
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}

export async function pickText(): Promise<string | null> {
  const picked = await getDocumentAsync({ type: ['application/json', 'text/plain', 'application/octet-stream'], copyToCacheDirectory: true });
  const asset = picked.assets?.[0];
  if (!asset) return null;
  const file = new File(asset.uri);
  try {
    return await file.text();
  } finally {
    if (file.exists) file.delete();
  }
}
