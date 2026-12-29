import type { NativeIntent } from 'expo-router';

/**
 * O expo-sharing abre o app em `opencringe://expo-sharing`, que não é uma tela.
 * Com o app já aberto, `null` mantém a tela atual; quem leva à importação é o IncomingGate.
 */
export const redirectSystemPath: NonNullable<NativeIntent['redirectSystemPath']> = ({ path, initial }) => {
  if (!path.includes('expo-sharing')) return path;
  return initial ? '/' : null;
};
