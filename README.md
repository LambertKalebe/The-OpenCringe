# OpenCringe

App Android gratuito e de código aberto que lê uma conversa exportada do WhatsApp e mostra estatísticas, sinais e um índice de interesse. Em português e inglês.

- Todas as contas são feitas no celular, com regras abertas que aparecem no app.
- Red flags e green flags por padrões de texto, com o trecho que ativou cada uma.
- Estilo de conversa, sintonia, prêmios, conquistas, retrospectiva, quiz, busca de palavras e comparação entre conversas.
- Imagens para compartilhar, widgets na tela inicial, backup e bloqueio por biometria.
- IA opcional, para quem quiser uma leitura escrita.

## Privacidade

- O app não tem servidor, conta, anúncio nem coleta de dados.
- Do texto das mensagens ficam guardados, só no aparelho, até 12 trechos curtos por pessoa em cada sinal e a frequência das palavras. Dá para desligar os trechos ao importar. A amostra para a IA só é guardada se você pedir.
- A IA vem desligada. Você vê o texto exato antes de qualquer envio e escolhe entre copiá-lo para outro app ou enviá-lo direto a um serviço com a sua própria chave. A chave fica cifrada no aparelho.
- O app só usa a internet para essa segunda opção. Quem não quer nem a permissão pode instalar o `opencringe-sem-internet.apk`.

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
npx expo run:android
```

`OFFLINE=1` no `expo prebuild` e no Gradle gera o APK sem permissão de internet.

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
