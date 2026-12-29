#!/usr/bin/env bash
# Cria a chave definitiva do OpenCringe e a guarda no GitHub, sem mostrá-la na tela.
# Rode uma única vez, no Google Cloud Shell ou em um computador com Java.
set -euo pipefail
umask 077

REPO=${REPO:-LambertKalebe/The-OpenCringe}
AMBIENTE=publicacao
PASTA="$HOME/opencringe-chave"
CHAVE="$PASTA/opencringe.jks"
SENHA="$PASTA/senha.txt"
COPIA="$HOME/opencringe-chave.tar.gz"

erro() { echo "Erro: $*" >&2; exit 1; }

command -v keytool >/dev/null || erro "falta o Java (keytool)."
command -v openssl >/dev/null || erro "falta o openssl."

TMP=$(mktemp -d)
# O acesso ao GitHub fica só nesta pasta temporária, apagada no fim.
export GH_CONFIG_DIR="$TMP/gh" GIT_CONFIG_GLOBAL="$TMP/gitconfig"
unset GH_TOKEN GITHUB_TOKEN
trap 'rm -rf "$TMP"' EXIT

if ! command -v gh >/dev/null; then
  [ "$(uname -s)" = Linux ] || erro "instale o GitHub CLI: https://cli.github.com"
  case "$(uname -m)" in
    x86_64) arch=amd64 soma=a757f1ba6db18f4de8cbadb244843a5f89bc75b5e7c6fc127d2bd77fbd12ed62 ;;
    aarch64 | arm64) arch=arm64 soma=705a23b70b0f1b7ba4c302fdcef392ce3edaacfa7ce8e85e4d93d72ea800a538 ;;
    *) erro "instale o GitHub CLI: https://cli.github.com" ;;
  esac
  echo "Baixando o GitHub CLI..."
  versao=2.94.0
  arquivo="gh_${versao}_linux_$arch.tar.gz"
  curl -fsSL "https://github.com/cli/cli/releases/download/v$versao/$arquivo" -o "$TMP/$arquivo"
  echo "$soma  $TMP/$arquivo" | sha256sum -c --quiet - || erro "o download do GitHub CLI veio corrompido."
  tar -xzf "$TMP/$arquivo" -C "$TMP"
  PATH="$TMP/${arquivo%.tar.gz}/bin:$PATH"
fi

echo "Entre no GitHub: abra o endereço que aparecer e digite o código."
gh auth login --hostname github.com --git-protocol https --web --insecure-storage

[ "$(gh api "repos/$REPO" --jq .permissions.admin)" = true ] || erro "esta conta não administra $REPO."

# Trocar a chave impediria quem já instalou de atualizar o app.
for lugar in "environments/$AMBIENTE" actions; do
  if gh api "repos/$REPO/$lugar/secrets" --jq '.secrets[].name' 2>/dev/null | grep -qx RELEASE_KEYSTORE_BASE64; then
    erro "o GitHub já tem uma chave definitiva. Nada foi alterado."
  fi
done

mkdir -p "$PASTA"
if [ -f "$CHAVE" ] && [ -f "$SENHA" ]; then
  echo "Usando a chave que já está em $PASTA."
else
  [ ! -e "$CHAVE" ] || erro "$CHAVE existe, mas falta a senha. Nada foi alterado."
  openssl rand -hex 24 | tr -d '\n' > "$SENHA"
  SENHA_CHAVE=$(cat "$SENHA") keytool -genkeypair -keystore "$CHAVE" -storetype PKCS12 -alias opencringe \
    -keyalg RSA -keysize 4096 -validity 20000 -dname "CN=OpenCringe" -storepass:env SENHA_CHAVE 2>/dev/null \
    || { rm -f "$CHAVE" "$SENHA"; erro "não foi possível criar a chave."; }
fi
tar -czf "$COPIA" -C "$HOME" opencringe-chave

echo "Guardando a chave no GitHub..."
gh api -X PUT "repos/$REPO/environments/$AMBIENTE" --input - >/dev/null <<'JSON'
{"deployment_branch_policy": {"protected_branches": false, "custom_branch_policies": true}}
JSON
if ! gh api "repos/$REPO/environments/$AMBIENTE/deployment-branch-policies" --jq '.branch_policies[].name' | grep -qx main; then
  gh api -X POST "repos/$REPO/environments/$AMBIENTE/deployment-branch-policies" -f name=main >/dev/null
fi
gh secret set RELEASE_STORE_PASSWORD --repo "$REPO" --env "$AMBIENTE" < "$SENHA"
base64 < "$CHAVE" | tr -d '\n' | gh secret set RELEASE_KEYSTORE_BASE64 --repo "$REPO" --env "$AMBIENTE"

gh workflow run android.yml --repo "$REPO" --ref main

echo
echo "Pronto. A chave está no GitHub e a versão oficial começou a ser gerada."
echo "Guarde a cópia de segurança em um lugar só seu: $COPIA"
echo "Ela contém a chave e a senha. Não envie para ninguém, nem pelo chat."
if command -v cloudshell >/dev/null; then cloudshell download "$COPIA" || true; fi
