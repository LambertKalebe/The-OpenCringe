"""Teste do APK de verdade em um emulador. Uso: python3 e2e/smoke.py caminho.apk

Usa conversas inventadas. Confere o que o navegador não cobre: compartilhamento do
Android, zip, SQLite, imagem do card, limpeza do cache e exclusão de dados.
"""
import base64, datetime, os, random, re, struct, subprocess, sys, tempfile, time, zipfile
import xml.etree.ElementTree as ET

PKG = 'io.github.lambertkalebe.opencringe'
DATA = f'/data/data/{PKG}'
shots = 0


def adb(*args, check=True, binary=False):
    r = subprocess.run(['adb', *args], capture_output=True, timeout=300)
    if check and r.returncode:
        raise RuntimeError(f'adb {args}: {r.stderr.decode()} {r.stdout.decode()}')
    return r.stdout if binary else r.stdout.decode('utf-8', 'replace')


def sh(cmd, check=True):
    return adb('shell', cmd, check=check)


def nodes():
    for _ in range(3):
        sh('uiautomator dump /data/local/tmp/ui.xml', check=False)
        try:
            root = ET.fromstring(sh('cat /data/local/tmp/ui.xml', check=False))
        except ET.ParseError:
            time.sleep(1)
            continue
        out = []
        for n in root.iter('node'):
            x1, y1, x2, y2 = map(int, re.findall(r'\d+', n.get('bounds')))
            out.append((n.get('text') or '', n.get('content-desc') or '', (x1 + x2) // 2, (y1 + y2) // 2))
        # O emulador lento às vezes acusa o próprio sistema de não responder.
        dialog = [n for n in out if "isn't responding" in n[0]]
        later = [n for n in out if n[0] == 'Wait']
        if dialog and later and 'OpenCringe' not in dialog[0][0]:
            sh(f'input tap {later[0][2]} {later[0][3]}')
            time.sleep(2)
            continue
        return out
    return []


def find(label, exact=False):
    for text, desc, x, y in nodes():
        if label in ((text, desc) if exact else text + '\n' + desc):
            return x, y
    return None


def wait(label, seconds=60, exact=False):
    end = time.time() + seconds
    while time.time() < end:
        at = find(label, exact)
        if at:
            print('ok   vi', repr(label), flush=True)
            return at
        time.sleep(1)
    shot('falha')
    print([n[:2] for n in nodes() if n[0] or n[1]])
    pids = {m.group(1) for m in re.finditer(rf'Start proc (\d+):{PKG}', adb('logcat', '-d'))}
    print('processos do app:', pids)
    log = [l for l in adb('logcat', '-b', 'all', '-d').splitlines() if 'uiautomator' not in l and 'Accessibility' not in l and 'jni_lib' not in l]
    mine = [l for l in log if PKG in l or (l.split()[2:3] and l.split()[2] in pids)]
    print('\n'.join(mine[:60] + ['...'] + mine[-60:]))
    blocks = adb('logcat', '-b', 'crash', '-d').split('*** *** ***')
    print('\n'.join(b[:5000] for b in blocks if PKG in b))
    raise SystemExit(f'FALHA: não apareceu {label!r}')


def tap(label, seconds=60, exact=False):
    x, y = wait(label, seconds, exact)
    sh(f'input tap {x} {y}')
    time.sleep(1.5)


def scroll_to(label, exact=False):
    last = None
    for _ in range(40):
        at = find(label, exact)
        # Perto da borda de baixo, o toque cairia na barra de gestos. No fim da lista a posição não muda mais.
        if at and (at[1] < 2100 or at == last):
            return
        last = at
        sh('input swipe 500 1500 500 700 300')
        time.sleep(1)


def chooser(what):
    """Confere que o menu de compartilhar do Android abriu."""
    time.sleep(6)
    top = sh('dumpsys activity activities | grep -m1 topResumedActivity')
    shot(what)
    check('hooser' in top or 'esolver' in top, f'o menu do Android abriu: {top.strip()}')


def shot(name):
    """Guarda a tela e a escreve no log, reduzida, para dar para ver sem baixar o artefato."""
    global shots
    shots += 1
    os.makedirs('telas', exist_ok=True)
    path = f'telas/{shots:02d}-{name}.png'
    with open(path, 'wb') as f:
        f.write(adb('exec-out', 'screencap', '-p', binary=True))
    if os.environ.get('TELAS_NO_LOG'):
        small = path.replace('.png', '.jpg')
        from PIL import Image
        image = Image.open(path).convert('RGB')
        image.resize((400, image.height * 400 // image.width)).save(small, quality=60)
        print(f'TELA {name} {base64.b64encode(open(small, "rb").read()).decode()}', flush=True)


def check(ok, what):
    print('ok  ' if ok else 'FALHA', what, flush=True)
    if not ok:
        shot('falha')
        raise SystemExit(1)


def chat(count, seed=7):
    rng = random.Random(seed)
    at = datetime.datetime(2026, 1, 5, 9, 0)
    lines = [f'{at:%d/%m/%Y %H:%M} - As mensagens e as chamadas são protegidas com a criptografia de ponta a ponta.']
    texts = ['bom dia! tudo bem?', 'tudo sim, e contigo?', 'kkkkk adorei 😂', 'vamos no cinema sábado?', 'pode ser, depois do almoço', '<Mídia oculta>', 'que ótimo ❤️', 'desculpa a demora', 'se você sair eu termino com você']
    for _ in range(count):
        at += datetime.timedelta(minutes=rng.choice([1, 2, 3, 5, 8, 20, 90, 700]))
        lines.append(f'{at:%d/%m/%Y %H:%M} - {rng.choice(["Marina Teste", "Téo Teste"])}: {rng.choice(texts)}')
    return '\n'.join(lines) + '\n'


def send(path, mime):
    """Compartilha um arquivo como outro app faria, por um content:// com permissão de leitura."""
    name = os.path.basename(path)
    adb('push', path, f'/sdcard/Download/{name}')
    sh('content call --uri content://media --method scan_volume --arg external_primary', check=False)
    rows = sh('content query --uri content://media/external/file --projection _id:_display_name')
    ids = [re.search(r'_id=(\d+)', r).group(1) for r in rows.splitlines() if f'_display_name={name}' in r]
    check(bool(ids), f'{name} está no aparelho')
    uri = f'content://media/external/file/{ids[-1]}'
    # Como "shell": o Android não deixa o root repassar permissão de leitura.
    print(sh(f'su shell am start -W -a android.intent.action.SEND -t {mime} -d {uri} --eu android.intent.extra.STREAM {uri} '
             f'--grant-read-uri-permission -n {PKG}/.MainActivity'), flush=True)


def leftovers():
    return sh(f"find {DATA}/cache -type f \\( -name '*.txt' -o -name '*.zip' \\)", check=False).strip()


def main():
    apk = sys.argv[1]
    tmp = tempfile.mkdtemp()
    # Logo depois de ligar, o emulador derruba a conexão por alguns segundos.
    for _ in range(10):
        adb('wait-for-device')
        adb('root', check=False)
        time.sleep(3)
        adb('wait-for-device')
        if sh('id -u', check=False).strip() == '0':
            break
    sh('settings put global window_animation_scale 0; settings put global transition_animation_scale 0; settings put global animator_duration_scale 0; settings put global hide_error_dialogs 1')
    print(adb('install', '-r', apk))
    adb('logcat', '-c')

    print(sh(f'am start -W -n {PKG}/.MainActivity'))
    # O emulador vem em inglês: o app começa nesse idioma e troca para português nas configurações.
    wait('Start', 90, exact=True)
    shot('boas-vindas-ingles')
    tap('Start', exact=True)
    tap('Settings', exact=True)
    scroll_to('Português', exact=True)
    tap('Português', exact=True)
    wait('Configurações')
    shot('idioma-trocado')
    if not find('Nenhuma conversa por aqui'):
        sh('input keyevent 4')
    wait('Nenhuma conversa por aqui')
    shot('inicio-vazio')
    check(sh(f'dumpsys appwidget | grep -c {PKG}', check=False).strip() not in ('', '0'), 'os widgets estão disponíveis no Android')

    small = os.path.join(tmp, 'Conversa do WhatsApp com Marina.zip')
    with zipfile.ZipFile(small, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('IMG-20260105-WA0001.jpg', os.urandom(3_000_000))
        z.writestr('Conversa do WhatsApp com Marina.txt', chat(3000))
    send(small, 'application/zip')
    wait('Conferência')
    wait('3.000 mensagens')
    shot('conferencia')
    tap('Ver análise', exact=True)
    wait('Mais desta conversa')
    shot('painel')
    for tab in ['Sinais', 'Estilo', 'Dinâmica', 'Tempo', 'Linguagem']:
        tap(tab, exact=True)
        time.sleep(1)
        shot(tab.lower())
    check(leftovers() == '', 'a cópia da conversa foi apagada do cache')

    sh(f'input swipe 200 {find("Linguagem", True)[1]} 1000 {find("Linguagem", True)[1]} 200')
    time.sleep(1)
    tap('Resumo', exact=True)
    tap('Retrospectiva', exact=True)
    wait('Compartilhar este')
    tap('Próximo', exact=True)
    shot('retrospectiva')
    tap('Fechar', exact=True)
    tap('Perguntar à IA', exact=True)
    scroll_to('Conferir o texto', exact=True)
    tap('Conferir o texto', exact=True)
    scroll_to('É isto que vai sair do aparelho')
    shot('ia')
    scroll_to('Copiar pedido', exact=True)
    sh('input keyevent 4')
    tap('Quiz', exact=True)
    tap('Começar', exact=True)
    wait('Pergunta 1 de')
    shot('quiz')
    sh('input keyevent 4')
    tap('Buscar palavra', exact=True)
    field = wait('Palavra ou emoji')
    sh(f'input tap {field[0]} {field[1] + 120}; input text cinema')
    wait('cinema” apareceu')
    shot('busca')
    sh('input keyevent 4')
    time.sleep(1)
    if find('Buscar palavra', exact=True) and find('Palavra ou emoji'):
        sh('input keyevent 4')  # O primeiro "voltar" só fechou o teclado.

    tap('Compartilhar', exact=True)
    wait('Compartilhar imagem')
    shot('compartilhar')
    tap('Compartilhar imagem', exact=True)
    chooser('menu-compartilhar')
    png = sh(f"find {DATA}/cache -name 'opencringe-*.png'").split()
    check(len(png) > 0, 'a imagem foi criada')
    head = adb('exec-out', f'head -c 24 {png[0]}', binary=True)
    check(struct.unpack('>II', head[16:24]) == (1080, 1920), 'a imagem tem 1080 x 1920')
    sh(f'cp {png[0]} /data/local/tmp/card.png')
    os.makedirs('telas', exist_ok=True)
    adb('pull', '/data/local/tmp/card.png', 'telas/card.png')

    sh(f'am force-stop {PKG}')
    sh(f'monkey -p {PKG} -c android.intent.category.LAUNCHER 1')
    wait('Suas análises', 120)
    wait('Marina')
    check(True, 'a análise continua salva depois de fechar o app')

    big = os.path.join(tmp, 'Conversa do WhatsApp com Marina.txt')
    with open(big, 'w') as f:
        f.write(chat(100_000, 8))
    started = time.time()
    send(big, 'text/plain')
    wait('100.000 mensagens', 180)
    print(f'TEMPO leitura de 100 mil mensagens: {time.time() - started:.1f} s (emulador, com o envio do arquivo)')
    wait('Você já tem uma análise com esse nome')
    shot('atualizar')
    started = time.time()
    tap('Ver análise', exact=True)
    tap('Substituir', exact=True)
    wait('Mais desta conversa', 120)
    print(f'TEMPO salvar e calcular: {time.time() - started:.1f} s')

    sh('input keyevent 4')
    wait('Suas análises')
    tap('Configurações', exact=True)
    scroll_to('Criar backup', exact=True)
    tap('Criar backup', exact=True)
    chooser('menu-backup')
    sh('input keyevent 4')
    time.sleep(1)
    scroll_to('Apagar todos os dados')
    tap('Apagar todos os dados')
    shot('apagar')
    tap('Apagar tudo', exact=True)
    time.sleep(3)
    shot('depois-de-apagar')
    sh(f'am force-stop {PKG}')
    hits = sh(f"grep -rl 'Marina' {DATA}/files {DATA}/databases {DATA}/cache 2>/dev/null", check=False).strip()
    check(hits == '', f'nada da conversa sobrou no aparelho {hits}')
    check('FATAL EXCEPTION' not in adb('logcat', '-d'), 'sem travamentos no log')
    print('TUDO CERTO')


main()
