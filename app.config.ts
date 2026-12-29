import type { ExpoConfig } from 'expo/config';

// O app publicado não pode acessar a internet. Só builds de desenvolvimento,
// que precisam falar com o Metro, liberam a permissão com ALLOW_INTERNET=1.
const allowInternet = process.env.ALLOW_INTERNET === '1';

// O APK de teste de um PR é outro app para o Android: convive com a versão oficial.
const isTest = process.env.APP_VARIANT === 'teste';

const blockedPermissions = [
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.WRITE_EXTERNAL_STORAGE',
  'android.permission.VIBRATE',
  ...(allowInternet
    ? []
    : ['android.permission.INTERNET', 'android.permission.ACCESS_NETWORK_STATE', 'android.permission.ACCESS_WIFI_STATE']),
];

const config: ExpoConfig = {
  name: isTest ? 'OpenCringe Teste' : 'OpenCringe',
  slug: 'opencringe',
  version: '1.0.0',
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
  web: { output: 'single' },
  plugins: [
    'expo-router',
    'expo-sqlite',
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
