import Constants from 'expo-constants';

/** false no APK "sem internet": o Android nem dá a permissão de rede, e a parte da IA que usa rede some. */
export const ONLINE: boolean = Constants.expoConfig?.extra?.online !== false;
