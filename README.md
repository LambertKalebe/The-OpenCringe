# OpenCringe

App Android gratuito e de código aberto que lê uma conversa exportada do WhatsApp e mostra estatísticas e um índice de interesse.

- Tudo é calculado no celular. O APK não tem permissão de internet.
- O texto das mensagens não é salvo, só datas, tipos e contagens.
- Todas as regras de cálculo são abertas e aparecem no app.

> Em desenvolvimento. O nome é provisório.

## Instalar

Baixe o `.apk` mais recente em [Releases](https://github.com/LambertKalebe/The-OpenCringe/releases) e abra no celular. O Android vai pedir para permitir a instalação de apps dessa origem.

## Desenvolver

Requer Node 24 e, para compilar, JDK 17 e o Android SDK.

```sh
npm install
npm test
npm run typecheck
npm run lint
ALLOW_INTERNET=1 npx expo run:android
```

`ALLOW_INTERNET=1` libera a rede só para o build de desenvolvimento, que precisa falar com o Metro.

Nunca coloque uma conversa real no repositório. Use só exemplos inventados nos testes.

## Chave de assinatura

Sem configuração, o APK usa a chave pública de teste do Expo. Para a chave definitiva, cadastre nos Secrets do repositório: `RELEASE_KEYSTORE_BASE64`, `RELEASE_STORE_PASSWORD`, `RELEASE_KEY_ALIAS` e `RELEASE_KEY_PASSWORD`. Trocar de chave obriga a desinstalar a versão anterior.

## Licença

[GPL-3.0](LICENSE)
