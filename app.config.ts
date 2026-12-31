import type { ExpoConfig } from 'expo/config';
import type { WithAndroidWidgetsParams } from 'react-native-android-widget';

// A internet só serve à IA com chave própria, que é opcional. OFFLINE=1 gera o APK
// "sem internet": o Android nega a rede e a tela da IA esconde o que depende dela.
const offline = process.env.OFFLINE === '1';

// O APK de teste de um PR é outro app para o Android: convive com a versão oficial.
const isTest = process.env.APP_VARIANT === 'teste';

const blockedPermissions = [
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.WRITE_EXTERNAL_STORAGE',
  'android.permission.VIBRATE',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.ACCESS_WIFI_STATE',
  ...(offline ? ['android.permission.INTERNET'] : []),
];

const config: ExpoConfig = {
  name: isTest ? 'OpenCringe Teste' : 'OpenCringe',
  slug: 'opencringe',
  version: '1.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: isTest ? 'opencringe-teste' : 'opencringe',
  userInterfaceStyle: 'automatic',
  platforms: ['android', 'web'],
  android: {
    package: `io.github.lambertkalebe.opencringe${isTest ? '.teste' : ''}`,
    versionCode: Number(process.env.VERSION_CODE ?? '1'),
    allowBackup: false,
    blockedPermissions,
    adaptiveIcon: {
      backgroundColor: '#17122B',
      foregroundImage: './assets/images/icon-foreground.png',
      monochromeImage: './assets/images/icon-monochrome.png',
    },
  },
  extra: { online: !offline },
  web: { output: 'single' },
  plugins: [
    'expo-router',
    'expo-sqlite',
    'expo-localization',
    // allowBackup é false: não há cópia automática para o Google da qual tirar as chaves.
    ['expo-secure-store', { configureAndroidBackup: false }],
    'expo-local-authentication',
    [
      'react-native-android-widget',
      {
        widgets: [
          { name: 'Resumo', label: 'OpenCringe: mensagens', description: 'Total de mensagens e maior sequência de uma conversa', minWidth: '250dp', minHeight: '110dp', targetCellWidth: 4, targetCellHeight: 2, resizeMode: 'horizontal|vertical' },
          { name: 'Sequencia', label: 'OpenCringe: sequência', description: 'Maior sequência de dias com conversa', minWidth: '110dp', minHeight: '110dp', targetCellWidth: 2, targetCellHeight: 2, resizeMode: 'horizontal|vertical' },
        ],
      } satisfies WithAndroidWidgetsParams,
    ],
    ['expo-splash-screen', { backgroundColor: '#17122B', image: './assets/images/splash.png', imageWidth: 140 }],
    [
      'expo-sharing',
      {
        android: {
          enabled: true,
          singleShareMimeTypes: ['text/*', 'application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
          multipleShareMimeTypes: ['*/*'],
        },
      },
    ],
    ['expo-build-properties', { android: { buildArchs: ['arm64-v8a', 'armeabi-v7a'] } }],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
};

export default config;
