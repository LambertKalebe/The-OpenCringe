# OpenCringe

App Android gratuito e de código aberto que lê uma conversa exportada do WhatsApp e mostra estatísticas e um índice de interesse.

- Tudo é calculado no celular. O APK não tem permissão de internet.
- O texto das mensagens não é salvo, só datas, tipos e contagens.
- Todas as regras de cálculo são abertas e aparecem no app.

> O nome é provisório.

## Instalar

Baixe o `opencringe.apk` da versão mais recente em [Releases](https://github.com/LambertKalebe/The-OpenCringe/releases) e abra no celular. O Android vai pedir para permitir a instalação de apps dessa origem.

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

## Publicar

Cada PR gera um APK de teste, que aparece no celular como "OpenCringe Teste". A versão oficial sai da branch `main` quando o número em `package.json` e `app.config.ts` muda.

A chave definitiva fica no ambiente `publicacao` do GitHub, que só aceita a `main`. O dono do repositório a cria uma única vez:

```sh
bash scripts/criar-chave.sh
```

O script guarda a chave no GitHub e gera uma cópia de segurança. Sem essa cópia, não há como atualizar o app se a chave se perder.

## Licença

[GPL-3.0](LICENSE)
