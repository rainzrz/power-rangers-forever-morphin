"""The list the Android app reads to update itself:  git add ... && python tools/make_update.py && git commit
Run it before every commit that goes to the site (main), after the git add. It writes atualizacao.txt (the files the game loads,
with the ids git gave them) and adds it to the commit. Without it the phones keep the version they have."""
import os, subprocess
from build_apk import ROOT, file_list

OUT = os.path.join(ROOT, 'atualizacao.txt')
new = file_list()
old = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
if new.split('\n', 1)[1] == old.partition('\n')[2]: print('Nada mudou no jogo.')
else:
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f: f.write(new)
    print('atualizacao.txt:', new.count('\n') - 1, 'arquivos')
subprocess.run(['git', 'add', 'atualizacao.txt'], cwd=ROOT, check=True)
