const { withAppBuildGradle } = require('expo/config-plugins');

// Usa a chave definitiva quando RELEASE_KEYSTORE aponta para um arquivo.
// Sem ela, fica a chave pública de teste que já vem no modelo do Expo.
const CONFIG = `
        if (System.getenv('RELEASE_KEYSTORE')) {
            release {
                storeFile file(System.getenv('RELEASE_KEYSTORE'))
                storePassword System.getenv('RELEASE_STORE_PASSWORD')
                keyAlias System.getenv('RELEASE_KEY_ALIAS')
                keyPassword System.getenv('RELEASE_KEY_PASSWORD')
            }
        }`;

module.exports = (config) =>
  withAppBuildGradle(config, (mod) => {
    let gradle = mod.modResults.contents;
    if (gradle.includes('RELEASE_KEYSTORE')) return mod;
    const before = gradle;
    gradle = gradle.replace(/signingConfigs \{/, (m) => m + CONFIG);
    gradle = gradle.replace(
      /(buildTypes \{[\s\S]*?release \{[\s\S]*?)signingConfig signingConfigs\.debug/,
      "$1signingConfig System.getenv('RELEASE_KEYSTORE') ? signingConfigs.release : signingConfigs.debug",
    );
    if (gradle === before || !gradle.includes('? signingConfigs.release')) {
      throw new Error('with-release-signing: o build.gradle mudou e o plugin precisa ser atualizado.');
    }
    mod.modResults.contents = gradle;
    return mod;
  });
