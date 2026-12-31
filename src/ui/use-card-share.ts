import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { PixelRatio, Platform, type View } from 'react-native';
import { captureRef, releaseCapture } from 'react-native-view-shot';

import { t } from '@/strings';

const WIDTH = 1080;
const HEIGHT = 1920;

/** Largura em dp que rende exatamente 1080 px: a imagem sai nítida e só encolhe na tela. */
export const cardWidth = () => WIDTH / PixelRatio.get();

export function useCardShare() {
  const card = useRef<ComponentRef<typeof View>>(null);
  const file = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  // O outro app pode ler o arquivo depois de o menu fechar: apagar só na próxima imagem ou ao sair.
  useEffect(() => () => {
    if (file.current) releaseCapture(file.current);
    file.current = null;
  }, []);

  const share = async () => {
    setBusy(true);
    setFailure(null);
    try {
      if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) {
        setFailure(t.share.unavailable);
      } else {
        if (file.current) releaseCapture(file.current);
        file.current = null;
        const uri = await captureRef(card, { width: WIDTH, height: HEIGHT, format: 'png', result: 'tmpfile', fileName: 'opencringe-' });
        file.current = uri;
        await Sharing.shareAsync(uri.startsWith('file:') ? uri : `file://${uri}`, { mimeType: 'image/png', dialogTitle: t.share.dialog });
      }
    } catch {
      setFailure(t.share.failed);
    }
    setBusy(false);
  };
  return { card, share, busy, failure };
}
