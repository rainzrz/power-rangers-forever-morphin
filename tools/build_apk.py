"""Builds the Android app (the whole game inside, plays offline):  python tools/build_apk.py [--debug] [--version 1.0]
Needs a JDK and the Android SDK (build-tools and a platform) in ANDROID_HOME or %LOCALAPPDATA%/Android/Sdk. No Gradle.
The signing key is ~/.android/forever-morphin.jks, made on the first run. KEEP IT: a new version only installs over the
old one if it is signed with the same key. It never goes to git. Output: build/forever-morphin[-debug].apk"""
import argparse, glob, hashlib, os, re, secrets, shutil, subprocess, sys, time, urllib.parse, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AND, OUT = os.path.join(ROOT, 'tools', 'android'), os.path.join(ROOT, 'build')
STORED = ('.mp3', '.ogg', '.m4a', '.png', '.jpg', '.jpeg', '.gif', '.webp')  # compressed already


def game_files():
    """Only what the game loads (art/ also has the sources of the sprites, over 1 GB)."""
    os.chdir(ROOT)
    files = {'index.html', *glob.glob('js/**/*.js', recursive=True), *glob.glob('vendor/**/*.js', recursive=True), *glob.glob('art/*.js'),
             *glob.glob('art/elenco/**/*.*', recursive=True), *glob.glob('art/packs/**/*.js', recursive=True), *glob.glob('art/sfx/*.js'), 'art/Soundtracks/temas.js'}
    files = {f.replace('\\', '/') for f in files if not f.endswith('.json')}
    missing = set()
    for f in sorted(f for f in files if f.endswith(('.js', '.html')) and not f.startswith('vendor')):
        text = open(f, encoding='utf-8').read()
        for m in re.finditer(r'''"([^"\n]{1,300}?\.EXT)(?:\?[^"\n]*)?"|'([^'\n]{1,300}?\.EXT)(?:\?[^'\n]*)?'|`([^`\n]{1,300}?\.EXT)`'''.replace('EXT', '(?:png|jpe?g|gif|webp|mp3|ogg|wav|m4a)'), text, re.I):
            s = m[1] or m[2] or m[3]
            if s.startswith(('data:', 'http', '/')): continue
            hit = next((p for b in ('', 'art/', 'art/Soundtracks/', 'art/Soundtracks/Temas/') for p in [b + urllib.parse.unquote(s)] if os.path.isfile(p)), None)
            if hit: files.add(hit)
            else: missing.add(f + ': ' + s)
    for d in re.findall(r'"src":\s*"([^"]+)"', open('art/elenco.js', encoding='utf-8').read()):  # js/cast.js asks for these by folder
        p = 'art/' + d + '/_painel.png'
        if os.path.isfile(p): files.add(p)
    if missing: sys.exit('Arquivos citados que nao existem:\n' + '\n'.join(sorted(missing)))
    return sorted(files)


def file_list(built=False):
    """The list of the game files for the app that updates itself (Updater.java). Ids: the ones git has (what the site gives out);
    built=True, for the APK: the files as they are on the disk when they have changes that are not in git."""
    files = game_files()
    git = lambda *c, **k: subprocess.run(['git', '-c', 'core.quotepath=off', *c], cwd=ROOT, check=True, capture_output=True, **k).stdout
    ids = {}
    for l in git('ls-files', '-s', '-z').decode('utf-8').split('\0'):
        if l: ids[l.split('\t', 1)[1]] = l.split()[1]
    odd = [f for f in files if f not in ids]
    changed = [f for f in git('diff', '--name-only', '-z').decode('utf-8').split('\0') if f in ids and f in set(files)]
    if odd and not built: sys.exit('Fora do git (o site nao vai ter):\n' + '\n'.join(odd))
    if changed and not built: print('Aviso: mudancas fora do "git add" nao entram na lista:', *changed, sep='\n  ')
    size = {}
    for f in odd + changed if built else []:
        with open(os.path.join(ROOT, f), 'rb') as h: b = h.read()
        ids[f] = hashlib.sha1(b'blob %d\0' % len(b) + b).hexdigest(); size[ids[f]] = len(b)
    for l in git('cat-file', '--batch-check', input='\n'.join(sorted({ids[f] for f in files} - set(size))).encode() + b'\n').decode().splitlines():
        size[l.split()[0]] = int(l.split()[2])
    return 'v %d %d\n' % (time.time(), len(files)) + ''.join('%s %d %s\n' % (ids[f], size[ids[f]], f) for f in files)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--debug', action='store_true')
    ap.add_argument('--version', default='1.0')
    a = ap.parse_args()
    sdk = os.environ.get('ANDROID_HOME') or os.path.join(os.environ.get('LOCALAPPDATA', ''), 'Android', 'Sdk')
    bt, plat = (max(glob.glob(os.path.join(sdk, d, '*')), key=lambda p: [int(n) for n in re.findall(r'\d+', os.path.basename(p))], default=None) for d in ('build-tools', 'platforms'))
    if not bt or not plat: sys.exit('Android SDK nao encontrado em ' + sdk)
    exe = '.exe' if os.name == 'nt' else ''
    jdk = os.path.join(os.environ['JAVA_HOME'], 'bin', '') if os.environ.get('JAVA_HOME') else ''
    run = lambda *c, **k: subprocess.run([str(x) for x in c], check=True, **k)
    tool = lambda n: os.path.join(bt, n + exe)
    jar = lambda n: [jdk + 'java', '-cp', os.path.join(bt, 'lib', n + '.jar')]

    files = game_files()
    print(len(files), 'arquivos do jogo,', round(sum(map(os.path.getsize, files)) / 1e6), 'MB')
    tmp = os.path.join(OUT, 'tmp')
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(os.path.join(tmp, 'classes'))
    api, raw = os.path.join(plat, 'android.jar'), os.path.join(tmp, 'raw.apk')
    run(tool('aapt2'), 'compile', '--dir', os.path.join(AND, 'res'), '-o', os.path.join(tmp, 'res.zip'))
    run(tool('aapt2'), 'link', '-o', raw, '-I', api, '--manifest', os.path.join(AND, 'AndroidManifest.xml'), '--min-sdk-version', 26, '--target-sdk-version', 35,
        '--version-code', int(time.time() // 60), '--version-name', a.version, *(['--debug-mode'] if a.debug else []), os.path.join(tmp, 'res.zip'))
    run(jdk + 'javac', '-nowarn', '-Xlint:-options', '-encoding', 'utf-8', '--release', 11, '-cp', api, '-d', os.path.join(tmp, 'classes'), *glob.glob(os.path.join(AND, 'src', '**', '*.java'), recursive=True))
    run(*jar('d8'), 'com.android.tools.r8.D8', '--release', '--min-api', 26, '--lib', api, '--output', tmp, *glob.glob(os.path.join(tmp, 'classes', '**', '*.class'), recursive=True))
    with zipfile.ZipFile(raw, 'a', zipfile.ZIP_DEFLATED) as z:
        z.write(os.path.join(tmp, 'classes.dex'), 'classes.dex')
        for f in files: z.write(f, 'assets/www/' + f, zipfile.ZIP_STORED if f.lower().endswith(STORED) else zipfile.ZIP_DEFLATED)
        z.writestr('assets/www/atualizacao.txt', file_list(built=True), zipfile.ZIP_DEFLATED)

    key = os.path.join(os.path.expanduser('~'), '.android', 'forever-morphin.jks')
    if not os.path.exists(key):
        os.makedirs(os.path.dirname(key), exist_ok=True)
        with open(key + '.senha', 'w') as f: f.write(secrets.token_urlsafe(24))
        run(jdk + 'keytool', '-genkeypair', '-keystore', key, '-storepass:file', key + '.senha', '-alias', 'game', '-keyalg', 'RSA', '-keysize', 3072, '-validity', 20000, '-dname', 'CN=Forever Morphin')
        print('Chave de assinatura criada (guarde uma copia dela e do .senha):', key)
    apk = os.path.join(OUT, 'forever-morphin%s.apk' % ('-debug' if a.debug else ''))
    run(tool('zipalign'), '-f', '-p', 4, raw, os.path.join(tmp, 'aligned.apk'))
    run(*jar('apksigner'), 'com.android.apksigner.ApkSignerTool', 'sign', '--ks', key, '--ks-pass', 'file:' + key + '.senha', '--v4-signing-enabled', 'false', '--out', apk, os.path.join(tmp, 'aligned.apk'))
    run(*jar('apksigner'), 'com.android.apksigner.ApkSignerTool', 'verify', apk)
    shutil.rmtree(tmp)
    print(apk, round(os.path.getsize(apk) / 1e6), 'MB')


if __name__ == '__main__': main()
