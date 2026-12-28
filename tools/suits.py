"""The uniform of every ranger, one entry per ranger. How to read one (letters of colour: RAMP in suit_engine.py):

main     colour of the suit        F  helmet from the front, 15 rows from the top of the head to the chin, each row from the
helmet   its base colour              middle to the right (8 columns) or whole (15). '.' base, d darker, l lighter, k visor
S, B     helmet in 3/4 / back, when the front turned by the engine is not enough
T, TB    chest, from the neck (row 0) to the belt (row 14), middle to right (9 columns) or whole (17); TB for the back
only     'helmet': the rest of the sheet stays as it is in the ranger's folder
fit      False: the visor of F is already drawn in its place (rows 8 to 10); the others are brought to it (suit_engine.fit)
visor    letters of the visor for fit, when it is not black
out      {view: [(row, column, letters)]} horns, fins and ears outside the outline of the head, same rows and columns as
         S, F, B (may be negative); F and B: only the left half
rim      tone of the edge of those pieces, 0 to 3 (0: the darkest one; 2: the same as the top of the helmet)
shine    False: no soft reflection on a visor that is all black (glint in suit_engine.py)
crown    True: the shine on top of the head, which the map of the pink body takes for the chest, is helmet
round    True: the ears and the crest of the yellow and green bodies are cut, the head is round
emblem   letters of T that do not show on the back
sleeve sleeve2 legs gauntlet hand boot foot gcuff bcuff belt buckle holster hem   (sleeve2: the arm on the right of the picture)
"""
S = {}


def team(name, **base):
    def add(who, **k): S[name + '/' + who] = {**base, **k}
    return add


# ---------------------------------------------------------------- Zeo: a shape on each visor, white yoke with a gold V
ZT = 'wwwwwwwww/wwwwwwwww/wwwwwwwww/wwwwwwwGG/wwwwwwGGG/wwwwGGG../wwGGG..../GGG....../G........'
z = team('Zeo', fit=False, T=ZT, gcuff='Gu*', bcuff='Gu*', belt='h', buckle='G', holster='h')
z('Adam _ Green Ranger', main='n', F='......../......../......../......../......../......../......../wwwww.../kkkks.../kkkks.../kkkks.../ssss..../......../......../........')
z('Katherine _ Pink Ranger', main='p', F='......../......../......../......../......../......../......../wwww..../kkkks.../kkkks.../kkks..../sss...../......../......../........')
z('Rocky _ Blue Ranger', main='b', F='......../......../......../......../......../......../......../wwwwww../kkkkw.../kkkw..../kkw...../kw....../s......./......../........')
z('Tanya _ Yellow Ranger', main='y', F='......../......../......../......../......../......../wwww..../kkkks.../ssss..../......../kkkks.../ssss..../......../......../........')
z('Tommy _ Red Ranger', main='r', only='helmet', F='......../......../......../......../......../k......./kw....../kkkkw.../kkkw..../kkkw..../wkkw..../.ww...../......../......../........')  # the rest of his sheet was painted by hand
GZ = dict(fit=False, main='K', helmet='K', F='......../......../......../g......./g......./gg....../ggggg.../kkkkg.../gggkg.../kkkkg.../gggg..../d.d...../......../......../........',
          T='KKKKKgggg/ggKKggggg/ggggggggg/ggggggggg/ggggggggg/ggggggggg/gKggggggg/KKKgggg../KKKKgg.../KKKKK....', hand='K', gauntlet='K', foot='K', boot='K', gcuff='g', bcuff='g', belt='g', holster='K')
z('Jason _ Gold Ranger', **GZ); z('Trey _ Gold Ranger', **GZ)
# helmets from the drawings of the user, as in Wild Force
S['Zeo/Tommy _ Red Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e'},
    S='.............../.............../.......ddd7d.../.....dd..787d../....d..ll787l../....7777788877./.....788888887./......7888887../......7888887../.....788777887./.....777...777./.......dddddd../......l.ddd..../........lll....',
    F='.............../.............../....ddd7ddd..../...dd.787.dd.../..d.ll787ll.d../.7777788877777./..78888888887../...788888887.../...788888887.../..78887778887../..7777...7777../....ddddddd..../....l.ddd.l..../......lll......',
    B='...............')
S['Zeo/Adam _ Green Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e', '9': '#189018 #30c030 #58e870 #58e870', '6': '#06400c #085010 #0c6414 #0c6414'},
    S='.............../.............../.........999.../......96.966.9./.....966.966.9./....9999.999.9./....5557777777./....58q8888888./....58q8888888./.....588888888./.....55777775../.......dddddd../......l.ddd..../........lll....',
    F='.............../.............../......999....../....9696969..../...966969669.../...999.9.999.../..55777777755../..58q88888q85../..58q88888q85../...588888885.../...557777755.../....ddddddd..../....l.ddd.l..../......lll......',
    B='...............')
S['Zeo/Tanya _ Yellow Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e'},
    S='.............../.........lll.../......ddd.ldd../.....llll.l.ll./....5577777755./....58q8888888./....58q8888888./.....557777755./.....58q888888./.....58q88888../.....55777775../.......dddddd../......l.ddd..../........lll....',
    F='.............../......lll....../....dddlddd..../...lll.l.lll.../..55777777755../..58q88888q85../..58q88888q85../...557777755.../..58q88888q85../...588888885.../...557777755.../....ddddddd..../....l.ddd.l..../......lll......',
    B='...............')
S['Zeo/Katherine _ Pink Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e'},
    S='.............../.........lll.../.....lll..l.l../....lddd.l.dl../....l..d..ld.../.......77777.../.....778888877./....7q88888887./....7q88888887./.....788888887./......777777.../.......dddddd../......l.ddd..../........lll....',
    F='.............../......lll....../....ll.l.ll..../...ldd.l.ddl.../..l.dd.l.dd.l../.....77777...../...778888877.../..7q8888888q7../..7q8888888q7../...788888887.../....7777777..../....ddddddd..../....l.ddd.l..../......lll......',
    B='...............')
S['Zeo/Jason _ Gold Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e', '1': '#7a5404 #b88a10 #ecc02c #ecc02c', '2': '#a87808 #dcae20 #ffe468 #ffe468', '3': '#4a3204 #7a5608 #b08414 #b08414'},
    S='......l..l.l.../.....l...121l../......l..121.../....11....2..1./....1811222211./....1.88888881./....1111188811./....1888888881./.....111188811./.....188888881./......2222222../.......33333.../.......12221.../........121....',
    F='.....l.l.l...../....l.121.l..../.....l121l...../..11...2...11../..18112221181../..1.8888888.1../..11118881111../..18888888881../...111888111.../...188888881.../....2222222..../.....33333...../.....12221...../......121......',
    B='...............')
S['Zeo/Trey _ Gold Ranger'] = dict(S['Zeo/Jason _ Gold Ranger'])
S['Zeo/Rocky _ Blue Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14'},
    S='.............../.............../......lll.ll.../.....lddl.ld.../....ldddl.ldd../.....llll.lll../....7777777777./.....788888887./......7888887../.......78887.../........787..../.........7...../.......dddd..../........lll....',
    F='.............../.............../....lll.lll..../...lddl.lddl.../..ldddl.ldddl../...llll.llll.../..77777777777../...788888887.../....7888887..../.....78887...../......787....../....dd.7.dd..../.....ldddl...../......lll......',
    B='...............')
S['Zeo/Adam _ Green Ranger'].update(round=True)
S['Zeo/Tanya _ Yellow Ranger'].update(round=True)
# ---------------------------------------------------------------- Turbo: cars, headlamps on the brow
TF = 'KKK...../KKKK..../KKKK..../KKK...../kk.www../wwwwwww./kkkkkkw./kkkkkkw./kkkkkkw./kkkkkw../wwwwww../sss...../sKs...../ss....../........'
t = team('Turbo', B='.....KKKKK...../....KKKKKKK..../....KKKKKKK..../.....KKKKK...../......KKK......', F=TF, gcuff='K', belt='w', bcuff='K')
for who in ('Tommy _ Red Ranger', 'TJ _ Red Ranger'): t(who, main='r', T='KKKKg..../KKKKg..../KKKKg..../gggggg.../KKKKKg.../KKKKKg.../KKKKKg.../ggggg..../.g......./.g......./.g......./.g......./.g......./.g')
for who in ('Ashley _ Yellow Ranger', 'Tanya _ Yellow Ranger'): t(who, main='y', T='KKK....../KKK....../K......../w...www../www.wKww./KKwwKKKKK/KKKKKKKKK/KKKKwKKKw/wKwwwwww./www', F=TF.replace('kk.www', 'kwwww.'))
for who in ('Cassie _ Pink Ranger', 'Katherine _ Pink Ranger'): t(who, main='p', T='www....../ww......./........./wwwwwwwww/KKKKKKKKK/KKKKKKKKK/wwwwwwwww', F=TF.replace('kk.www', 'k.wwww'))
t('Justin _ Blue Ranger', main='b', T='ww......./w......../w......ww/ww...wwgg/gww.wgKKK/KgwwgKKKK/KKggKKKKK/KKKKKKKw./wwKKKww../..www', F='KK....../KKK...../KKK...../KK...../k..www../wwwwwww./kkkkkkw./kkkkkkw./kkkkkkw./kkkkkw../wwwwww../sss...../sKs...../ss....../........')
for who in ('Adam _ Green Ranger', 'Carlos _ Green Ranger'): t(who, main='n', T='ww......./wwwww..../..wwwwwww/ggggggggg/KKKKKKKKK/KKKKKKKKK/KKKKKKKg./ggggggg..', F=TF.replace('KKKK..../KKK.', 'KKKKK.../KKKK'))
t('Blue Senturion _ Blue Ranger', main='b', helmet='b', F='rrr...../rrrw..../sssss.../bbbbs.../gg.bbs../sssssss./kkkkkks./kkkkkks./kkkkkks./sssssss./ssssss../sKsKs.../sKsKs.../ssss..../........',
  T='sss..wwww/ss..wwwww/....wwwww/KKKK.wwww/KrKK..www/KKKK...../KyKK...../KKKK...../KnKK...../KKKK...../........./sssssss', emblem='Kryn', hand='s', gauntlet='w', foot='w', boot='w', gcuff='s', belt='s', buckle='g')
t('Phantom _ Black Ranger', main='K', F='......../......../s......./rs....../ssss..../kksssss./kkkkkks./kkkkkks./kkkkkk../kkkkk.../ss....../ss....../s......./......../........',
  T='...Kss.../..ssssss./ssssssKss/sssssssKs/srsssssK./rrrssss../srssss.../ssss...../ss......./s', emblem='r', hand='K', foot='K', gcuff='s', bcuff='s', belt='s', buckle='r', holster='K')
# ---------------------------------------------------------------- In Space: a black dome, five coloured squares on the chest
IT = 'yyy....../yyyy.wwww/yyyyywwww/.yyyyywww/..yyyy.../...yyy.../..........'
x5 = lambda: 'wwwwwwwwwwwwwwwww/wKKwyywrrwppwbbbw/wKKwyywrrwppwbbbw/wwwwwwwwwwwwwwwww'
IT = ('wwwwwwyyyyywwwwww/wwwwwyyy.yyywwwww/wwwwyyy...yyywwww/www..yyy.yyy..www/.......yyy......./........y......../' + x5())
IF = 'KKKKK.../KKKKKK../KKKKKK../KKKKKK../Kg...K../wwwwwww./kkkkkkw./kkkkkkw./kkkkkkw./wwwwwww./......../.sss..../.sss..../......../........'
BK = '..KKKKKKKKK../.KKKKKKKKKKK./KKKKKKKKKKKKK/KKKKKKKKKKKKK/KKKKKKKKKKKKK'
BK = '/'.join('.' + x + '.' for x in BK.split('/'))  # black dome from the back
i = team('In Space', B=BK, F=IF, T=IT, emblem='rpbKy', gcuff='w', belt='w')
for who, c in (('Andros _ Red Ranger', 'r'), ('Ashley _ Yellow Ranger', 'y'), ('Carlos _ Black Ranger', 'K'), ('Cassie _ Pink Ranger', 'p'), ('TJ _ Blue Ranger', 'b')): i(who, main=c)
i('Zhane _ Silver Ranger', main='s', F='KKK...../KKKK..../KKKK..../KKK...../gg....../ggggggg./kkkkkkg./kkkkkkg./kkkkkkg./ggggggg./......../.KKK..../.KKK..../......../........', T='KKKK...../KKKKKKKKK/gKKKKKKKK/ggKKKKKKK/.gggKKKKg/...ggggg./wwwwwwwww/KwywrwpwK/wwwwwwwww', hand='K', foot='K', gcuff='g', bcuff='g', belt='K')

# helmets from the drawings of the user, as in Wild Force
S['In Space/Andros _ Red Ranger'].update(fit=False, crown=True, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '9': '#50525c #868a94 #b4bac4 #b4bac4', '4': '#a01020 #e03040 #ff6878 #ff6878'},
    S='.....888888..../.....8888888.../..7..88888888../..77..8888888../..7777..88888../...77777......./....7777774777./..d.7888888888./.d..7888888888./....7788888888./...7777777777../.......99999.../........9999.../........999....',
    F='...888888888.../...888888888.../...888888888.../.7.888888888.7./.7..8888888..7./.77.........77./.7777774777777./.7888888888887./.7888888888887./.7788888888877./..77777777777../.....99999...../.....99999...../......999......',
    B='...888888888.../...888888888.../...777777777.../..77.......77../.7...........7.')
S['In Space/Ashley _ Yellow Ranger'].update(fit=False, crown=True, round=True, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '9': '#50525c #868a94 #b4bac4 #b4bac4', '4': '#a87808 #e0b800 #ffdc20 #ffdc20'},
    S='.....888888..../.....8888888.../..7..88888888../..77..8888888../..7777..88888../...77777......./....7777774777./..d.7888888888./.d..7888888888./....7788888888./...7777777777../.......99999.../........9999.../........999....',
    F='...888888888.../...888888888.../...888888888.../.7.888888888.7./.7..8888888..7./.77.........77./.7777774777777./.7888888888887./.7888888888887./.7788888888877./..77777777777../.....99999...../.....99999...../......999......',
    B='...888888888.../...888888888.../...777777777.../..77.......77../.7...........7.')
S['In Space/Cassie _ Pink Ranger'].update(fit=False, crown=True, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '9': '#50525c #868a94 #b4bac4 #b4bac4', '4': '#a02060 #e04888 #ff80b0 #ff80b0'},
    S='.....888888..../.....8888888.../..7..88888888../..77..8888888../..7777..88888../...77777......./....7777774777./..d.7888888888./.d..7888888888./....7788888888./...7777777777../.......99999.../........9999.../........999....',
    F='...888888888.../...888888888.../...888888888.../.7.888888888.7./.7..8888888..7./.77.........77./.7777774777777./.7888888888887./.7888888888887./.7788888888877./..77777777777../.....99999...../.....99999...../......999......',
    B='...888888888.../...888888888.../...777777777.../..77.......77../.7...........7.')
S['In Space/Carlos _ Black Ranger'].update(fit=False, crown=True, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '9': '#50525c #868a94 #b4bac4 #b4bac4'},
    S='.............../.....7........./..7..7........./..77..7......../..7777.77....7./...7777..7777../....7777777777./..l.7888888888./.l..7888888888./....7788888888./...7777777777../.......99999.../........9999.../........999....',
    F='.............../..7.........7../...7.......7.../.7.7.......7.7./.7..7.....7..7./.77..77777..77./.7777777777777./.7888888888887./.7888888888887./.7788888888877./..77777777777../.....99999...../.....99999...../......999......',
    B='...............')
S['In Space/TJ _ Blue Ranger'].update(fit=False, crown=True, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '9': '#50525c #868a94 #b4bac4 #b4bac4', '4': '#2060c0 #3c88f0 #70b8ff #70b8ff'},
    S='.....888888..../.....8888888.../..7..88888888../..77..8888888../..7777..88888../...77777......./....7777774777./..d.7888888888./.d..7888888888./....7788888888./...7777777777../.......99999.../........9999.../........999....',
    F='...888888888.../...888888888.../...888888888.../.7.888888888.7./.7..8888888..7./.77.........77./.7777774777777./.7888888888887./.7888888888887./.7788888888877./..77777777777../.....99999...../.....99999...../......999......',
    B='...888888888.../...888888888.../...777777777.../..77.......77../.7...........7.')
S['In Space/Zhane _ Silver Ranger'].update(fit=False, crown=True, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '9': '#50525c #868a94 #b4bac4 #b4bac4', '1': '#7a5404 #b88a10 #ecc02c #ecc02c'},
    S='.....888888..../.....8888888.../..1..88888888../..11..8888888../..1111..88888../...11111......./....1111111111./..d.1888888888./.d..1888888888./....1188888888./...1111111111../.......9...9.../........9..9.../.........99....',
    F='...888888888.../...888888888.../...888888888.../.1.888888888.1./.1..8888888..1./.11.........11./.1111111111111./.1888888888881./.1888888888881./.1188888888811./..11111111111../....9.....9..../.....9...9...../......999......',
    B='...888888888.../...888888888.../...111111111.../..11.......11../.1...........1.')

# ---------------------------------------------------------------- pieces used by many helmets and chests
V = 'wwwwwww./kkkkkkw./kkkkkkw./kkkkkkw./kkkkkw../wwwwww..'          # visor with a white edge
M = 'sss...../sss...../ss....../........'                              # silver mouthpiece


def hd(top, visor=V, mouth=M): return top + '/' + visor + '/' + mouth


def layers(*pieces):
    """17-column chest from pieces (row, column, 'rows/of/text'); a space leaves what is under it"""
    g = [['.'] * 17 for _ in range(15)]
    for r, c, t in pieces:
        for i, x in enumerate(t.split('/')):
            for j, k in enumerate(x):
                if k != ' ' and 0 <= r + i < 15 and 0 <= c + j < 17: g[r + i][c + j] = k
    return '/'.join(''.join(x) for x in g)


def sash(k, r0, c0, n, step=1): return [(r0 + i, c0 + i * step, k) for i in range(n)]


def both(r, c, t): return [(r, c, t), (r, 17 - c - max(map(len, t.split('/'))), '/'.join(x[::-1] for x in t.split('/')))]


# ---------------------------------------------------------------- Lost Galaxy: white chest with a black zigzag, one beast per helmet
LT = '........./...wwwwww/wwwwwwwww/wwwwwwwww/wwwwwwwww/wwwwwwwww/KwwwKwwwK/wKwKwKwKw/.wKwKwKwK/..K...K..'
l = team('Lost Galaxy', T=LT, gcuff='wK*', bcuff='wK*', belt='w')
l('Leo _ Red Ranger', main='r', F=hd('g..g..../g..gg.../g...g.../gg...g../.ggggg..'))
l('Damon _ Green Ranger', main='n', F=hd('g......./gg....../ggg.gg../gggggg../ggg.....', 'ggwwwww./gkkkkkw./kkkkkkw./kkkkkkw./kkkkkw../wwwwww..'))
l('Kai _ Blue Ranger', main='b', F=hd('ddd...../sss...../ssss..../sKsss.../ssssss..'))
l('Maya _ Yellow Ranger', main='y', F=hd('...dd.../..dKd.../..dd..../sss...../ssss....', V, 'ssss..../sKss..../sss...../........'))
for who in ('Kendrix _ Pink Ranger', 'Karone _ Pink Ranger'): l(who, main='p', F=hd('g..d..../g..dd.../g.gg..../.yygg.../ggggg...'))
l('Mike _ Magna Defender', main='K', F='gg.....g/gg....gg/ggg.ggg./gggggg../ggggg.../.geeeg../KgeeeeK./KKgggKK./sKKKKKK./ssss..../sKss..../ssss..../sss...../........', T='rrrrrr.../rrrrrrggg/ggrrrgKKg/KKgggKKKg/KKKKKKKgg/ggKKKKgg./gsgKKg.../gsggg..../ggg....../KgK....../KgK....../KgK....../ggg', TB='rrrrrrrrr/rrrrrrrrr/rrrrrrrrr/rrrrrrrrr/rrrrrrrr./rrrrrrr../rrrrrr.../rrrrrr.../rrrrr..../rrrrr..../rrrr', emblem='s', hand='K', gauntlet='g', foot='K', boot='g', gcuff='g', belt='g', holster='K')
# helmets from the drawings of the user, as in Wild Force
S['Lost Galaxy/Leo _ Red Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '6': '#50525c #6e727a #90949c #90949c', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e', '1': '#7a5404 #b87c14 #f0b83c #f0b83c', '2': '#0a3a14 #0e5a20 #14802c #14802c', '3': '#1c6a08 #3c9a08 #6cdc10 #6cdc10', '4': '#a8a008 #d8d010 #fff820 #fff820'},
    S='.............../......1.11...../...111.1..1.1../..l....11...1../......2343dd3../......llll.ll../....5557777777./....58q8888888./....58q8888888./.....588888888./......5777775../......d66666d../.......57775.../.......56665...',
    F='.............../......111....../...1.1...1.1.../....11...11..../...234ddd432.../...ll.lll.ll.../..55777777755../..58q88888q85../..58q88888q85../...588888885.../....5777775..../....d66666d..../.....57775...../.....56665.....',
    B='.............../......lll....../...11.....11.../....1.....1....')
S['Lost Galaxy/Damon _ Green Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '6': '#50525c #6e727a #90949c #90949c', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e', '4': '#a87808 #e0b800 #ffdc20 #ffdc20'},
    S='.............../....7777..l..../..776577.l.7.../..77755777.77../......44.d57.4./......ll.56765./....7777756757./....58q8886688./....58q8888888./.....588888888./......5777775../.......56665.../.......55655.../........555....',
    F='.............../....77.l.77..../...756.l.657.../...7577.7757.../...44d.5.d44.../...ll.565.ll.../..77775657777../..58q88688q85../..58q88888q85../...588888885.../....5777775..../.....56665...../.....55655...../......555......',
    B='.............../...777.l.777.../..7777.l.7777../...7.7...7.7...')
S['Lost Galaxy/Kai _ Blue Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '6': '#50525c #6e727a #90949c #90949c', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e', '4': '#a87808 #e0b800 #ffdc20 #ffdc20', '9': '#5c646e #8c96a2 #b6bec8 #b6bec8'},
    S='.............../.....lll......./...l..999..99../.....97779999../......44.d9d4../.....977799699./....9977799999./....58q8888888./....58q8888888./.....588888888./......5777775../......d66666d../.......57775.../.......56665...',
    F='.............../.....lll......./....999.999..../...977999999.../....44.9.44..../...977969779.../..99779997799../..58q88888q85../..58q88888q85../...588888885.../....5777775..../....d66666d..../.....57775...../.....56665.....',
    B='.............../.....lll......./....ddddddd..../..ld.......d...')
S['Lost Galaxy/Maya _ Yellow Ranger'].update(fit=False, rim=2, out={'S': [(0, 3, '8'), (1, 3, '88'), (0, 11, '8'), (1, 11, '88')], 'F': [(0, 2, '8'), (1, 2, '88'), (2, 2, '8')], 'B': [(0, 2, '8'), (1, 2, '88'), (2, 2, '8')]}, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '6': '#50525c #6e727a #90949c #90949c', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e'},
    S='.............../....8..888...8./.....8..888.8../.....88...8..../......8888l.88./....888.l.d..8./....5555775555./....58q8888888./....58q8888888./.....588888888./......5777775../......d66666d../.......57775.../.......56665...',
    F='.............../....8.888.8..../...88.888.88.../..888..8..888../...888.l.888.../..88.l.d.l.88../..55555755555../..58q88888q85../..58q88888q85../...588888885.../....5777775..../....d66666d..../.....57775...../.....56665.....',
    B='...............')
S['Lost Galaxy/Kendrix _ Pink Ranger'].update(fit=False, rim=2, out={'S': [(1, 11, '11'), (2, 12, '1')], 'F': [(0, 2, '1'), (1, 2, '11'), (2, 2, 'p1')], 'B': [(0, 2, '1'), (1, 2, '11'), (2, 2, 'p1')]}, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '6': '#50525c #6e727a #90949c #90949c', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e', '1': '#ca2a70 #ee4e94 #ffa4cc #ffa4cc'},
    S='.............../.....77l......./...ld.777.7.l../......l.77.7.../.....dd888.d8../.....lll..ld.../....5577775555./....58q8888888./....58q8888888./.....588888888./......5777775../......d66666d../.......57775.../.......56665...',
    F='.............../.......l......./...l77.l.77l.../...dl77.77ld.../...d878.878d.../...ll.ldl.ll.../..55777777755../..58q88888q85../..58q88888q85../...588888885.../....5777775..../....d66666d..../.....57775...../.....56665.....',
    B='.............../.....lllll...../....ll...ll....')
S['Lost Galaxy/Karone _ Pink Ranger'] = dict(S['Lost Galaxy/Kendrix _ Pink Ranger'])
S['Lost Galaxy/Mike _ Magna Defender'].update(fit=False, rim=2, out={'S': [(-1, 0, '2'), (0, -1, '21'), (1, -2, '21'), (2, -2, '211'), (3, -2, '211'), (4, -2, '32211'), (5, -1, '33222'), (6, 0, '33'), (-1, 13, '1'), (0, 13, '12'), (1, 14, '12'), (2, 14, '12'), (3, 13, '122'), (4, 13, '122'), (5, 13, '23')], 'F': [(-1, 1, '1'), (0, 0, '21'), (1, -1, '21'), (2, -1, '211'), (3, -1, '2211'), (4, -1, '32222'), (5, 0, '3322'), (6, 1, '33')], 'B': [(-1, 1, '1'), (0, 0, '21'), (1, -1, '21'), (2, -1, '211'), (3, -1, '2211'), (4, -1, '32222'), (5, 0, '3322'), (6, 1, '33')]}, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '6': '#50525c #6e727a #90949c #90949c', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e', '1': '#a87808 #dcae20 #ffe468 #ffe468', '2': '#7a5404 #b88a10 #ecc02c #ecc02c', '3': '#4a3204 #7a5608 #b08414 #b08414'},
    S='.............../......1211...../....l..1211..../....ll.1211..../.22.....2112.../.332....3123.../....1111132111./....18q8882888./....18q8888888./.....188888888./......1112111../.......2lll2.../.......2ll.2.../........2.2....',
    F='.............../.....31213...../....l31213l..../...ll31213ll.../..2..32123..2../..3..32123..3../..11111311111../..18q88288q81../..18q88888q81../...188888881.../....1112111..../.....2lll2...../.....2lll2...../.....2...2.....',
    B='.............../.............../....ll........./....ll........./..2.........2../..3.........3..')
# ---------------------------------------------------------------- Lightspeed Rescue: shield visor, white X on the chest
LV = 'w......./w......./w......./w......./w......./w......./ww....../wwwww.../kkkks.../kkkks.../kkks..../kks...../ss....../......../........'
LX = '........./....wwwww/...wwwwww/..wwwwww./.wwwwww../wwwww..../wwww...../www....../www....../wwww...../wwwww..../.wwwwww../..wwwwww./...wwwww.'
r = team('Lightspeed Rescue', fit=False, F=LV, T=LX, gcuff='g', belt='g', buckle='s')
r('Carter _ Red Ranger', main='r'); r('Chad _ Blue Ranger', main='b', F=LV.replace('w......./w......./w......./', 'w......./ww....../ww....../')); r('Joel _ Green Ranger', main='n', F=LV.replace('w......./w......./w......./', 'ww....../ww....../w......./'))
r('Kelsey _ Yellow Ranger', main='y', F=LV.replace('/ww....../', '/w......./')); r('Dana _ Pink Ranger', main='p', F=LV.replace('w......./w......./w......./', 'w......./w......./ww....../'))
r('Ryan _ Titanium Ranger', main='s', F='......../g......./g......./g......./g......./gg....../gg..gg../ggggg.../kggkg.../kkkkg.../kkkg..../ggg...../......../......../........', T='.....gggg/....ggggg/gg..ggggg/ggg...ggg/.ggg...../..ggg..../gggg...../ggg....../gg......./g......../g......../g......../g......../g', hand='K', gauntlet='s', foot='K', boot='s', gcuff='g', buckle='b', holster='K')
# ---------------------------------------------------------------- Time Force: arrow visor of the colour, white shoulder plates
def tf(x): return 'sKKK..../sKsKK.../sKsKKK../sKKsKKK./KKKKsKKK/KKKKKsKK/KKKsssKK/sssXXsKK/XXXXXsKK/XXXXsKKK/XXXsKKKK/sssKKKK./sssKKK../sss...../ss......'.replace('X', x)


TT = '........./....wwwww/...wwwwww/...wwKwww/..wKKwwww/..KK.wwww/.KK...www/KK......./K'
f = team('Time Force', fit=False, helmet='K', T=TT, belt='K', buckle='s', gcuff='s', bcuff='s', holster='s')
f('Wes _ Red Ranger', main='r', F=tf('r'), hand='r', gauntlet='w'); f('Eric _ Quantum Ranger', main='r', F=tf('r').replace('sKsK', 'ssKK'), T=TT.replace('K', 's').replace('w', 'K'), hand='r', gauntlet='K', boot='K', foot='K')
f('Lucas _ Blue Ranger', main='b', helmet='b', F=tf('k').replace('K', '.'), hand='b', gauntlet='s'); f('Katie _ Yellow Ranger', main='y', F=tf('y'), hand='y', gauntlet='s')
f('Trip _ Green Ranger', main='n', F=tf('n'), hand='n', gauntlet='s'); f('Jen _ Pink Ranger', main='p', F=tf('p'), hand='w', gauntlet='w')
# ---------------------------------------------------------------- Wild Force: gold sash and a beast on the visor
def wt(c, k='w'): return layers((0, 5, 'ggggggg'), *sash('gKgKg', 1, 1, 12), (2, 11, ' %s%s%s /%s%s%s%s%s/ %s%s%s ' % (k, k, k, k, c, c, c, k, k, k, k)))


WV = 'wwwwwww./kkwkkkw./kkkkkkw./kkkkkkw./kkwkkw../wwwwww..'
w = team('Wild Force', emblem='', gcuff='g', bcuff='g', belt='g', buckle='g')
w('Cole _ Red Ranger', main='r', T=wt('g'), F=hd('d..d..../.d..d.../d..d..d./.yyk.d../..yy....', WV))
w('Taylor _ Yellow Ranger', main='y', T=wt('K'), F=hd('......../.d....../wwd...../.wwww.../..kwww..', 'oowwwww./okkkkkw./kkkkkkw./kkkkkkw./kkkkkw../wwwwww..'))
w('Max _ Blue Ranger', main='b', T=wt('K'), F=hd('w......./ww....../w......./..kk..../.wkk....', 'w.w.w.w./wkwkwkw./kkkkkkw./kkkkkkw./kwkwkw../w.w.w...'))
w('Danny _ Black Ranger', main='K', T=wt('g'), F=hd('......g./.....gg./g...gg../ggggg.../.eeg....', 'ggwwwww./kkkkkkw./kkkkkkw./kkkkkkw./kkkkkw../wwwwww..'))
w('Alyssa _ White Ranger', main='w', T=wt('p'), F=hd('K.K...../..KK.K../K...KK../KK.b..K./..bb.K..', 'ppppppp./kkwkkkp./kkkkkkp./kkkkkkp./kkwkkp../pppppp..'), belt='g')
w('Merrick _ Lunar Wolf Ranger', main='s', F='...bb.s./b.bNb.s./bb.bb.../b......./.ee...../..eee.../wwwwwww./wkwkkkw./kkkkkkw./kwkkkw../wwwwww../NNN...../NN......', T=layers((0, 8, '\n'.join(['NNNNNNNNN'] * 15).replace('\n', '/')), (0, 5, 'ggggggg'), *sash('ggg', 1, 3, 10), (3, 11, ' g /gyg/ g ')), sleeve='s', sleeve2='N', legs='N', hand='s', gauntlet='N', foot='s', boot='s', gcuff='g', bcuff='g', belt='g', holster='s')
# Cole: helmet drawn by the user (gold wings, yellow eyes, fangs), fitted to the 15x15 of the sprite; numbers are its own colours
S['Wild Force/Cole _ Red Ranger'].update(fit=False, ramps={'0': '#30323a #55555e #808088 #808088', '1': '#a87808 #daa01c #ffcc50 #ffcc50', '2': '#7a5404 #a87808 #daa01c #daa01c', '3': '#543a04 #7a5404 #a87808 #a87808', '4': '#a87808 #e0b800 #ffe000 #ffe000', '5': '#6c6e7a #a4a4aa #e0e0e4 #e0e0e4', '6': '#50525c #86868e #c8c8cc #c8c8cc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #0a0a14 #101020 #101020', 'q': '#04040a #14152a #282a42 #282a42', '9': '#4b002e #4b002e #640814 #640814'},
    S='.........l...../...2221..ll1.../..222212..l12../..3ddd444dld4../......dlld.ll../......d...dd.../....5555..55.5./....5888788878./....58q8888888./.....588788878./......5555555../.............../.......000060../.......56665.../........5555...',
    F='.....lllll...../....21lll12..../...122d.d221.../...d44dld44d.../....lldldll..../....d.ddd.d..../..555.555.555../..58878887885../..58q88888q85../...587888785.../....5555555..../.............../....6000006..../.....56665...../.....55555.....',
    B='.....lllll...../....12lll21..../...122...221.../....22d.d22....')
# the rest of the team, from drawings of the same kind
S['Wild Force/Danny _ Black Ranger'].update(fit=False, rim=2, out={'S': [(-1, 2, '77'), (0, 1, '77'), (1, 1, '777'), (2, 1, '775'), (3, 1, '5'), (-1, 11, '7'), (0, 11, '77'), (1, 11, '775'), (2, 12, '75'), (3, 13, '5')], 'F': [(-1, 2, '7'), (0, 1, '77'), (1, 0, '777'), (2, 0, '7755'), (3, 1, '55')], 'B': [(-1, 2, '7'), (0, 1, '77'), (1, 0, '777'), (2, 0, '7755'), (3, 1, '55')]},
    ramps={'0': '#30323a #55555e #808088 #808088', '5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '6': '#50525c #86868e #b4b8c0 #b4b8c0', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0c0c12 #0c0c12', 'q': '#08080c #1a1a20 #34343e #34343e'},
    S='...7.........../...77.lll..7.../...75.d..ll75../..7755.77.l775./..5665..ll.d56./...6...l.llklk./....7777755555./....58q8888888./....58q8888888./.....58q88888../......7775577../.............../.......000060../.......56665.../........5555...',
    F='.............../....7.lll.7..../...77.lll.77.../..775.....577../..56.7lll7.65../...l..k.k..l.../..77775557777../..58q88888q85../..58q88888q85../...58q888q85.../....7755577..../.............../....6000006..../.....56665...../.....55555.....',
    B='.............../....7.....7..../...77.....77.../..776.ll..677../..66.l.....66..')
S['Wild Force/Taylor _ Yellow Ranger'].update(fit=False, ramps={'0': '#30323a #55555e #808088 #808088', '5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '6': '#50525c #86868e #b4b8c0 #b4b8c0', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0c0c12 #0c0c12', 'q': '#08080c #1a1a20 #3a3a42 #3a3a42', '1': '#a87808 #daa01c #ffd84a #ffd84a', '2': '#6e4204 #965e04 #c07c08 #c07c08'},
    S='.............../.....77.lll..../..77777..l.d7../..d.l7777.d.7../...l.88877278../....d.6662126../....7777762127./....58q8888288./....58q8888888./.....58q88888../......7777777../.............../.......000060../.......56665.../........5555...',
    F='.............../....7.lll.7..../...777.l.777.../...d77...77d.../..l.8872788.l../...d6621266d.../..77772127777../..58q88288q85../..58q88888q85../...58q888q85.../....7777777..../.............../....6000006..../.....56665...../.....55555.....',
    B='.............../......lll....../...7..d.d..7.../..77l.d.d.l77../...d...d...d...')
S['Wild Force/Max _ Blue Ranger'].update(fit=False, rim=2, out={'S': [(-1, 3, 'bb1'), (0, 4, 'bb11'), (1, 4, 'bbb117')], 'F': [(-1, 7, '1'), (0, 6, 'b1'), (1, 6, 'b1')], 'B': [(-1, 7, '1'), (0, 6, 'b1'), (1, 6, 'b1')]},
    ramps={'0': '#30323a #55555e #808088 #808088', '5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '6': '#50525c #86868e #b4b8c0 #b4b8c0', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #0a0a14 #101020 #101020', 'q': '#04040a #14152a #282a42 #282a42', '1': '#1650ac #3a7cd8 #6cb0f4 #6cb0f4', '4': '#a87808 #e0b800 #ffdc20 #ffdc20', '9': '#0a0e38 #10164c #1a2064 #1a2064'},
    S='.....11......../.....11177...../....d.11.77..../.....11...77.../....99944..76../....1.1.999..../....5575757575./....5878788878./....58q8888888./.....587888878./......7777777../.............../.......000060../.......56665.../........5555...',
    F='.......1......./.......1......./....1.717.1..../...11.777....../..994..7..499../...1.99799.1.../..57575757575../..58878787885../..58q88888q85../...578888875.../....7777777..../.............../....6000006..../.....56665...../.....55555.....',
    B='.......1......./.......1......./....1.d1d....../...11.d1d....../...1...d......./.......d.......')
S['Wild Force/Alyssa _ White Ranger'].update(fit=False, out={'S': [(0, 2, '777'), (1, 1, 'w667'), (2, 1, 'w66'), (3, 1, 'w'), (0, 11, '77'), (1, 11, '67'), (2, 12, 'w')], 'F': [(0, 2, '77'), (1, 1, '767'), (2, 1, 'w66'), (3, 1, 'w')], 'B': [(0, 2, '77'), (1, 1, '777'), (2, 1, 'ww')]},
    ramps={'0': '#30323a #55555e #808088 #808088', '5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '6': '#50525c #86868e #b4b8c0 #b4b8c0', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #0a0a14 #101020 #101020', 'q': '#04040a #14152a #282a42 #282a42', '2': '#782848 #a83c64 #d4608c #d4608c', '3': '#1c1e28 #30323e #444654 #444654', '4': '#b05874 #dc7c98 #f8a0b4 #f8a0b4'},
    S='.............../...66..4334..../..6006..43346../...00...l433.../.....34223..32./....ddd..3.3d../....7777773777./....5888788878./....58q8888888./.....588788878./......7777777../......0000000../.......000060../.......56665.../........5555...',
    F='.............../....6.333.6..../...604333406.../......434....../..34223.32243../..d..d3.3d..d../..77777377777../..58878887885../..58q88888q85../...587888785.../....7777777..../....0000000..../....6000006..../.....56665...../.....55555.....',
    B='.............../....6.333.6..../...66.434.66.../..dd.33433.dd../....3..3..3....')
S['Wild Force/Merrick _ Lunar Wolf Ranger'].update(fit=False, out={'S': [(-1, 2, '7'), (0, 2, '71'), (1, 2, '7711'), (2, 2, '5771'), (-1, 10, '1'), (0, 10, '11'), (1, 9, '1151'), (2, 12, '1')], 'F': [(-1, 2, '1'), (0, 2, '71'), (1, 2, '771'), (2, 2, '775')], 'B': [(-1, 2, '1'), (0, 2, '51'), (1, 2, '551'), (2, 2, '555')]},
    ramps={'0': '#30323a #55555e #808088 #808088', '5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '6': '#50525c #86868e #b4b8c0 #b4b8c0', '7': '#8c929c #bcc0c8 #eceef0 #eceef0', '8': '#04040a #0a0a14 #101020 #101020', 'q': '#04040a #14152a #282a42 #282a42', '1': '#101644 #1a246c #2a3c9c #2a3c9c', '2': '#5a0814 #a01020 #dc2030 #dc2030'},
    S='.............../...7..11111..../...5711155111../...6..5..111.../.....112225521./......1111551../..dd7777777777./....7888788878./..dd78q8888888./.....788788878./......7777777../......ddddddd../.......000060../.......56665.../........5555...',
    F='.............../....7115117..../...771151177.../..6...515...6../...122555221.../...d11.5.11d.../..77777d77777../..78878887887../..78q88888q87../...787888787.../....7777777..../....ddddddd..../....6000006..../.....56665...../.....55555.....',
    B='.............../....1111111..../...d11...11d.../..dd..l....dd..')
# ---------------------------------------------------------------- Alien Rangers: gold brow band, thin visor, white neck
AF = '......../..d...../..d...../..d...../ggggggg./gGGgggg./ggGgggg./kkkkkkw./kkkkkkw./wkkkkw../.wwww.../..d...../..d...../......../........'
AT = layers((0, 4, 'wwKKKKKww/ wwKKKww / wwwKwww /  wwwww  /  ggggg  /   ggg   /    g'), (4, 11, '   K/  KK/ KKK/  K /K  '))
a = team('Alien Rangers', F=AF, T=AT, emblem='gK', gcuff='g', bcuff='g', belt='g', buckle='g', holster='g')
a('Aurico _ Red Ranger', main='r', gauntlet='r', boot='r'); a('Cestro _ Blue Ranger', main='b', hand='b', gauntlet='K', foot='b', boot='K', F=AF.replace('gGGg', 'GGGG')); a('Corcus _ Black Ranger', main='K', hand='K', foot='K', T=AT.replace('....K', '....g').replace('KKK...', 'ggg...'), F=AF.replace('gGGg', 'GgGg'))
a('Delphine _ White Ranger', main='w', hand='w', foot='w', T=AT.replace('w', 's')); a('Tideus _ Yellow Ranger', main='y', hand='y', gauntlet='K', foot='y', boot='K', F=AF.replace('g', 'G').replace('GGG', 'gGg', 1))
# ---------------------------------------------------------------- Dino Thunder: dinosaur print in a gold ring, white diamonds
DE = [(3, 5, '  ggg  / gKKKg /gKgKgKg/gKgggKg/ gKgKg /  ggg  ')]
DT = layers(*both(0, 0, '   www/  wwww/ wwww/wwww/ww'), *DE)
ZV = 'w.w.w.w./kwkwkww./kkkkkkw./kkkkkkw./wkwkwkw./.w.w.w..'
d = team('Dino Thunder', T=DT, emblem='gK', gcuff='g', bcuff='g', belt='g', buckle='s', holster='s')
d('Conner _ Red Ranger', main='r', F=hd('......../..d...../...d..../..kkd.../...k....', ZV, '......../..d...../..d...../........'), hand='r', gauntlet='rw', foot='w', boot='rw')
d('Ethan _ Blue Ranger', main='b', F=hd('s......./s...ss../s..sss../s.kk..../sskk....', 'ssw.w.w./skwkwkw./kkkkkkw./kkkkkkw./kwkwkw../w.w.w...', 'ssss..../ssss..../sss...../........'), hand='b', gauntlet='bw', foot='w', boot='bw')
d('Kira _ Yellow Ranger', main='y', F=hd('d......./dd....../.dd...../..kk..../w..kk...', 'kwwwwww./kkkkkkkw/kkkkkkkw/kkkkkkw./kkkkkw../wwwww...', '......../..d...../..d...../........'), hand='y', gauntlet='yw', foot='w', boot='yw')
d('Tommy _ Black Ranger', main='K', F='s......./r......./r......./s.ee..../s..ee.../..g.g.g./gkgkgkg./kkkkkkg./kkkkkkg./gkgkgkg./.g.g.g../......../......../......../........', T=layers(*both(0, 0, 'ggggggg/ggggggg/gKKKgg/ggggg'), *DE), hand='K', gauntlet='Kg', foot='K', boot='Kg')
d('Trent _ White Ranger', main='w', F='K......./K......./K......./K......./e..KKKK./.KKeeeeK/eeeeeeK./KeeeeK../..KKK.../.K...K../.K..K.../..K...../......../......../........', T=layers(*both(0, 0, 'ggwKwKww/gwKwKwww/gwwKwwww/ggwwwwww/  ggwwwww/K   ggwww/KK    ggg/KK     gg/ KK/  K/K/KK/ KK')), hand='w', gauntlet='wK', boot='wK')
# helmets from the drawings of the user, as in Wild Force
S['Dino Thunder/Conner _ Red Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14'},
    S='.............../......d..l.d.../....lld....d.../.....d88d..d.../......dd.d.d.../...7..7...d..7./...778778...77./....7888877788./.....788888888./......78788878./.......7.7887../.......d..7.d../........d..d.../.........ll....',
    F='.............../....d..l..d..../...ld.....dl.../..d88d...d88d../...dd.d.d.dd.../.7.7...d...7.7./.77877...77877./.7888877788887./..78888888887../...787888787.../....7.787.7..../....d..7..d..../.....d...d...../......lll......',
    B='...............')
S['Dino Thunder/Ethan _ Blue Ranger'].update(fit=False, rim=2, out={'S': [(0, 2, '77'), (1, 1, '777'), (0, 12, '7'), (1, 12, '75')], 'F': [(0, 2, '77'), (1, 2, '777'), (2, 2, '5')], 'B': [(0, 2, '77'), (1, 2, '777'), (2, 2, '5')]}, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '6': '#50525c #6e727a #90949c #90949c'},
    S='.............../...77775...75../....56665.7..../.....dddd.75.../........dd75d../...7......d5d../...77.7777..77./....7878887788./.....788888888./......78877788./.......77...7../.......ld...d../........ld.d.../.........ll....',
    F='.............../..775.....577../..d55..5..55d../..dd...7...dd../....d.575.d..../.7...dd5dd...7./.7..777.777..7./.7878887888787./..78888888887../...788777887.../...777...777.../....ld...dl..../.....l...l...../......lll......',
    B='...............')
S['Dino Thunder/Kira _ Yellow Ranger'].update(fit=False, round=True, rim=2, out={'S': [(-3, 4, '44'), (-2, 4, 'yy44'), (-1, 4, '6yyy4'), (0, 4, '66yyy4')], 'F': [(-3, 7, '4'), (-2, 7, '4'), (-1, 6, 'y4'), (0, 6, 'y4')], 'B': [(-3, 7, '4'), (-2, 7, '4'), (-1, 6, 'y6'), (0, 6, 'y6')]}, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '4': '#cf9700 #ead018 #f6e886 #f6e886', '6': '#8a500c #a87408 #cf9700 #cf9700'},
    S='.............../....l....ld..../....dddd..ld.../......d7d..ld../.......ldd.ld../....77777..d.7./....7888877778./.....788888888./.....788888887./......7788887../........7777.../........d..d.../........d.d..../.........ll....',
    F='......dld....../......dld....../..l...dld...l../..dd..dld..dd../....d..d..d..../..777..d..777../..88877777888../..78888888887../..78888888887../...788888887.../....7777777..../.....d...d...../.....d...d...../......lll......',
    B='......ldd....../......ldd....../.......d.......')
S['Dino Thunder/Tommy _ Black Ranger'].update(fit=False, rim=2, out={'S': [(-2, 8, '9999'), (-1, 6, '99KKK9'), (0, 5, '99KKKK9')], 'F': [(-2, 6, '9K'), (-1, 6, '9K'), (0, 6, '9K')], 'B': [(-2, 6, '9K'), (-1, 6, '9K'), (0, 6, '9K')]}, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '1': '#7a5404 #b88a10 #ecc02c #ecc02c', '2': '#a87808 #dcae20 #ffe468 #ffe468', '3': '#4a3204 #7a5608 #9c7010 #9c7010', '4': '#7a0a14 #b01420 #e82434 #e82434', '6': '#6a1070 #a020a8 #e040e0 #e040e0', '9': '#2c2b32 #44434c #62616c #62616c'},
    S='......lll.ld.../....ll....94d../....ddd...94d../......66..94d../.......6..9dd../...1..1.1....1./...1118118..11./....1888811188./.....188888888./.....181888881./.....11.111111./........l...l../.........l.l.../..........l....',
    F='......9.d....../......94d....../....l.94d....../...66.94d.66.../....6.9dd.6..../.1..1..d..1..1./.11811...11811./.1888811188881./..18888888881../..18188888181../..11.11111.11../....l.....l..../.....l...l...../......lll......',
    B='...............')
S['Dino Thunder/Trent _ White Ranger'].update(fit=False, rim=2, out={'S': [(-3, 10, '8'), (-2, 10, '8'), (-1, 9, '78'), (0, 9, '78')], 'F': [(-3, 7, '8'), (-2, 7, '8'), (-1, 6, '78'), (0, 6, '78')], 'B': [(-3, 7, '8'), (-2, 7, '8'), (-1, 6, '78'), (0, 6, '78')]}, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '4': '#7a0a14 #b01420 #e02030 #e02030', '6': '#4a060c #6e0a12 #8a101a #8a101a'},
    S='.........78..../......5..78..../.......5.788.../.........588.../.........4588../....88.4...8.4./.....488.4.848./......44488844./.......4444446./......84444468./.....848.8884../.......54...4../.......5...5.../........555....',
    F='......787....../....5.787.5..../.....57875...../......787....../......484....../.8.4...8...4.8./.88.4..8..4.88./..4884...4884../...444888444.../....4444444..../...848444848.../...8.4.8.4.8.../....5.....5..../.....55555.....',
    B='...............')
# ---------------------------------------------------------------- SPD: half colour, half black with a white number, police badge
def sp(num): return layers((0, 9, '/'.join(['KKKKKKKK'] * 15)), (0, 8, '/'.join(['w'] * 15)), (1, 5, 'wwwwwww'), (4, 1, 'sss/sKs'), (4, 9, num))


SF = 'ss....../sK....../sK....../.s....../wwwww.../kkkwkkw./..wwkkkw/wwwkkkkr/kkkkkkkr/kkkkkkw./wwwwww../wwww..../wwww..../www...../........'
q = team('SPD', F=SF, gcuff='wK', bcuff='wK', belt='s', buckle='s', sleeve2='K', emblem='s', holster='s')
q('Jack _ Red Ranger', main='r', T=sp('  w/ ww/  w/  w/  w/  w/ www'), F=SF.replace('.s......', '.sk.....')); q('Sky _ Blue Ranger', main='b', T=sp('www/  w/  w/www/w  /w  /www')); q('Bridge _ Green Ranger', main='n', T=sp('www/  w/ ww/  w/  w/  w/www'), F=SF.replace('..wwkkkw', 'k.wwkkkw'))
q('Z _ Yellow Ranger', main='y', T=sp('w w/w w/www/  w/  w/  w/  w'), F=SF.replace('.s....../', '.sk.k.../')); q('Syd _ Pink Ranger', main='p', T=sp('www/w  /www/  w/  w/  w/www'), F=SF.replace('.s....../', '.skk.k../'))
q('Sam _ Omega Ranger', main='w', T=layers((0, 10, '/'.join(['KKKKKKK'] * 15)), (0, 3, 'gg       gg/ gg     gg /  gg   gg/   gg gg /   ggggg/    ggg/     gg/     gg/     gg/     gg/     gg/     gg'), (4, 1, 'sss')), F='ss....../sK....../ss....../......../g..K..gg/gg...gkg/.ggggkkg/kkgkkkkg/kkkkkkg./kkkkkg../ggggg.../wwww..../wwww..../www', gcuff='g', bcuff='g', belt='g', buckle='g')
q('Nova _ Nova Ranger', main='w', T=layers((0, 10, '/'.join(['bbbbbbb'] * 15)), (0, 3, 'ss       ss/ ss     ss /  ss   ss/   ss ss /   sssss/    sss/     ss/     ss/     ss/     ss/     ss'), (4, 1, 'sss')), sleeve2='b', F='ss....../sb....../ss....../......../b..b..bb/bb...bkb/.bbbbkkb/kkbkkkkb/kkkkkkb./kkkkkb../bbbbb.../ssss..../ssss..../sss', gcuff='b', bcuff='b')
q('Kat _ Kat Ranger', main='w', T=layers((0, 9, '/'.join(['oooooooo'] * 15)), (0, 8, '/'.join(['K'] * 15)), (4, 1, 'sss/sKs'), (5, 11, ' K K/KKKK/ KK')), sleeve2='o', F='ss...oo./sK..oKo./ss..oo../......../wwwww.../oookook./..ookkko/oookkkkr/kkkkkkkr/kkkkkko./oooooo../wwww..../wKww..../www', gcuff='oK', bcuff='oK')
q('Doggie _ Shadow Ranger', main='K', helmet='a', F='g...N.../s..NNN../g..NN.../....e.../.NeeeN../gNNNNNgg/kgkgkkkg/kkkkkkkg/gkkkkkg./.gggggg./ssss..../sgsg..../ssg...../ss', T=layers((0, 5, 'sKKKKKs/ggggggg'), *both(0, 0, 'ssss/sggs/ssss'), (4, 4, ' r ss ss /rr sssss / r s ss s/ r ss ss '), (8, 6, 's     s/s     s')), emblem='r', sleeve2='K', hand='K', gauntlet='K', foot='K', boot='K', gcuff='g', bcuff='g', belt='g', buckle='g', holster='s')
S['SPD/Doggie _ Shadow Ranger'].update(F='s......./sg....../g....K../K...KK../..ee..../KK....../KKKgKggg/gkkkkkkg/kgkkgkkg/kkkkkkg./gkkggg../ssss..../sgsg..../ssg...../ss')
# helmets from the drawings of the user, as in Wild Force (Nova: no drawing yet)
S['SPD/Doggie _ Shadow Ranger'].update(fit=False, rim=2, out={'S': [(-3, 3, '1'), (-2, 3, '71'), (-1, 3, '771'), (0, 3, '771'), (1, 3, '7'), (-2, 10, '4'), (-1, 10, '44'), (0, 10, '44')], 'F': [(-3, 3, '1'), (-2, 3, '14'), (-1, 3, '14'), (0, 3, '144'), (1, 3, '1')], 'B': [(-3, 3, '4'), (-2, 3, '47'), (-1, 3, '47'), (0, 3, '447'), (1, 3, '4')]}, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#5c7088 #8ca0b8 #b4c4d8 #b4c4d8', '8': '#04040a #08080e #0e0e14 #0e0e14', '9': '#50525c #868a94 #b4bac4 #b4bac4', '1': '#7c92b0 #b0c4dc #dce8f4 #dce8f4', '4': '#141e30 #223650 #345272 #345272', '6': '#20242e #343a48 #505868 #505868'},
    S='....11....d..../....71....dd.../....771...d..../....d871..777../...d8881..766../..1.88881.676../..77.88881..6../..187.88881111./..181.88888888./..181..8887778./...71..8877777./....71..877777./.....71..77777./......71.7777..',
    F='...1d.....d1.../...1d.....d1.../...1.d...d.1.../...1..777..1.../..81..767..18../.d881.676.188d./.1881..6..1881./.1888111118881./.1888888888881./..18887778881../..18877777881../...187777781.../....8777778..../.....17771.....',
    B='.............../.....lllll...../....ddddddd..../...ddddddddd.../..ddddddddddd../7.ddddddddddd.7/7.ddddddddddd.7/7.ddddddddddd.7/7.ddddddddddd.7/..ddddddddddd../...ddddddddd.../....ddddddd....')
S['SPD/Sky _ Blue Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '9': '#50525c #868a94 #b4bac4 #b4bac4'},
    S='.............../.............../...777....797../...7887...979../....7887...9.../....78887....../....7888878.87./.....788887778./.....788888888./......78888888./.......777777../.......99999.../........9999.../........999....',
    F='.............../.............../..78..797..87../..78..979..87../..788..9..887../..788.....887../..788.8.8.887../..78887778887../..78888888887../...788888887.../....7777777..../.....99999...../.....99999...../......999......',
    B='...............')
S['SPD/Z _ Yellow Ranger'].update(fit=False, round=True, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '9': '#50525c #868a94 #b4bac4 #b4bac4'},
    S='.............../.............../...777....989../...7887...998../....7887...9.../.55.78887....../..5.7888878.87./..55.788887778./...5.788888888./...55.78888888./....55.777777../.....5599999.../......559999.../........999....',
    F='.............../.............../..78..989..87../..78..998..87../..788..9..887../..788.....887../..788.8.8.887../..78887778887../..78888888887../...788888887.../....7777777..../.....99999...../.....99999...../......999......',
    B='...............')
S['SPD/Jack _ Red Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '9': '#50525c #868a94 #b4bac4 #b4bac4'},
    S='.............../.............../...777....979../...7887...797../....7887...9.../.55.78887.8.8../..5.788887.8.7./..55.788887778./...5.788888888./...55.78888888./....55.777777../.....5599999.../......559999.../........999....',
    F='.............../.............../..78..979..87../..78..797..87../..788..9..887../..788.8.8.887../..788..8..887../..78887778887../..78888888887../...788888887.../....7777777..../.....99999...../.....99999...../......999......',
    B='...............')
S['SPD/Syd _ Pink Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '9': '#50525c #868a94 #b4bac4 #b4bac4'},
    S='.............../.............../...777....789../...7887...897../....7887...9.../.55.78887....../..5.7888878.87./..55.788887778./...5.788888888./...55.78888888./....55.777777../.....5599999.../......559999.../........999....',
    F='.............../.............../..78..789..87../..78..897..87../..788..9..887../..788.....887../..788.8.8.887../..78887778887../..78888888887../...788888887.../....7777777..../.....99999...../.....99999...../......999......',
    B='...............')
S['SPD/Bridge _ Green Ranger'].update(fit=False, round=True, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '9': '#50525c #868a94 #b4bac4 #b4bac4'},
    S='.............../.............../...777....797../...7887...979../....7887...9.../.55.78887.8.8../..5.7888878887./..55.788887778./...5.788888888./...55.78888888./....55.777777../.....5599999.../......559999.../........999....',
    F='.............../.............../..78..797..87../..78..979..87../..788..9..887../..788.8.8.887../..788.888.887../..78887778887../..78888888887../...788888887.../....7777777..../.....99999...../.....99999...../......999......',
    B='...............')
S['SPD/Kat _ Kat Ranger'].update(fit=False, rim=2, out={'S': [(-2, 1, '7'), (-1, 1, '747'), (0, 1, '74777'), (1, 1, '7447'), (2, 1, '7'), (-1, 13, '7'), (0, 12, '77'), (1, 12, '77')], 'F': [(-1, 0, '47'), (0, 0, '4777'), (1, 1, '4777'), (2, 1, '47')], 'B': [(-1, 0, '77'), (0, 0, '7777'), (1, 1, '777'), (2, 1, '7')]}, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '9': '#50525c #868a94 #b4bac4 #b4bac4', '4': '#7a2c00 #c04800 #fc6c08 #fc6c08', '6': '#10121c #1e202c #2e3040 #2e3040'},
    S='.............../......5....5.../..44..5......5./..444.85....5../..444588.666.../..44458885666../...445888856.5./..44.588885558./..444.88888888./...444.8888888./....44..889998./.....44.599955./......4..5995../.........555...',
    F='.............../....5.....5..../.4..5.....5..4./.4.5.......5.4./.45.5.666.5.54./.4.85.666.58.4./.4.885.6.588.4./.4.888555888.4./.4.888888888.4./..4.8888888.4../..4..89998..4../...4.59995.4.../....5.999.5..../......555......',
    B='...............')
S['SPD/Sam _ Omega Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '9': '#50525c #868a94 #b4bac4 #b4bac4', '1': '#7a5404 #b88a10 #ecc02c #ecc02c', '2': '#a87808 #dcae20 #ffe468 #ffe468', '3': '#4a3204 #7a5608 #9c7010 #9c7010'},
    S='.............../.............../...111....333../....881...312../....18881.8212./.....18881.8.8./.....188881.81./.....188888118./......18888888./......18811881./.......1.9999../.......99999.../........9999.../........999....',
    F='.............../.............../..1...333...1../..81.83138.18../.1881.828.1881./.18881.2.18881./.188881.188881./..18888188881../..18888888881../..18811811881../...1.99999.1.../.....99999...../.....99999...../......999......',
    B='...............')
# ---------------------------------------------------------------- Mystic Force: collar with a gold edge, black sash and black braces
MT = layers((0, 0, '   ggggggggggg   /g..............KK/gg..gg.....ggKKKg/KKg...ggggg.KKKgg/gKKKg.....gKKKg  / ggKKKgggKKKgg   /   ggKKKKKgg     /     ggggg/'), *[(r, 3, 'KKg') for r in range(7, 15)], *[(r, 11, 'gKK') for r in range(7, 15)])
m = team('Mystic Force', T=MT, gcuff='gK', bcuff='gK', belt='g', buckle='g', holster='g')
MV = 'gg.ggg../kggkkkg./kkkkkkkg/kkkkkkkg/kkkkkkg./kkkkkg../k.kgg.../kg....../k......./k'
m('Nick _ Red Ranger', main='r', F='......../......../g......./g...g.../Kg..gg../ggg.ggg./kkggkkkg/kkkkkkkg/kkkkgkg./kkkgkg../kkkkkg../k.kkg.../k.gg..../k......./k', hand='r', foot='r', gcuff='g', bcuff='g')
m('Madison _ Blue Ranger', main='b', ramps={'b': '#0a2c6e #1650ac #3486dc #8cc4f8'}, F='......../......../g......./gg..g.../g.gg.g../' + MV, hand='b', foot='b')
m('Vida _ Pink Ranger', main='p', F='......../......../g......./gg.gg.../ggggg.../gg...gg./kkgkkkg./kkkkkkkg/kkkkkkkg/kkkkkkg./.kkkkg../kk.gg.../k.gg..../kg....../k', hand='p', foot='p')
m('Xander _ Green Ranger', main='n', F='......../....g.../....gg../g...gg../ggggg.../' + MV, hand='n', foot='n')
m('Chip _ Yellow Ranger', main='y', F='......../......../..d...../g..gg.../gggg..../gggGggG./kkGkkkG./kkkkkGG./kkkkkkG./kkkkGG../kkkkkG../k.ww..../k.w...../k.w...../k', hand='y', foot='y')
m('Udonna _ White Ranger', main='w', F='s..s..../ss.s..../s.ss..../ssss..g./s.s...g./gg...gg./kgggggg./kkkkkkg./kkkkkkg./kkkkkg../ggkgg.../sgg...../sg....../s......./........', T=MT.replace('K', 's'), hand='w', foot='w', gcuff='g', bcuff='g')
m('Daggeron _ Solaris Knight', main='g', helmet='N', F='g......./g...g.../g..gg.../gggg..../rgggggg./gggkkkg./kkkkkkkg/kgkkkkkg/kggkkkg./gggkkg../ggggkg../ggggg.../ggggg.../ggg...../gg', T=layers((0, 0, 'ggggggggggggggggg/gggNNgggggggNNggg/ggggNNgggggNNgggg/ggggggNNNNNgggggg/  gggggggggggg   /   NNgggggggNN   /   ggNNgNgNNgg   /    ggNNNNNgg    /    gggNNNggg    /    ggNgggNgg    /    ggNgggNgg    /    ggNgggNgg    ')), sleeve='N', legs='N', hand='g', gauntlet='g', foot='g', boot='g', gcuff='N', bcuff='N')
m('Leanbow _ Wolf Warrior', main='r', helmet='r', F='r.K.r.../rKK.r.../rKKKr.../grgg..../ggrrgg../grrggkg./ggkkkkkg/kkkkkekg/kkkkkgg./gkkggr../ssgr..../ssss..../ssss..../sss...../........', T=layers((0, 0, 'gggggKKKKKKKggggg/ggggggKKKKKgggggg/rggrrggKKKggrrggr/ rgrrrgggggrrrgr /   rrggggggrr    /   gggggggggg    /    ggrrrrrgg    /    grrrgrrrg    /    KrrrrrrrK    /    KKrrrrrKK    /    KKrrrrrKK    ')), sleeve='K', legs='K', hand='K', gauntlet='r', foot='K', boot='r', gcuff='g', bcuff='g')
# ---------------------------------------------------------------- Ninja Storm: mesh sleeves, gold brow, element on the chest
NF = '......../......../......../......../.g....../ggggggg./ggGgggg./kgggkkgg/kkkkkkkg/kkkkkkgg/wwwwwggg/....wgg./....wgg./wwwww.../........'


def nt(em, k='w'): return layers((0, 5, 'ggggggg'), *[(r, 1, 'g             g') for r in range(1, 5)], (3, 5, em.replace('#', k)))


n = team('Ninja Storm', sleeve='m', emblem='wgbs', gcuff='g', bcuff='g', belt='K', buckle='g', holster='K')
n('Shane _ Red Ranger', main='r', F=NF, T=nt('  ###  / # .## /#.##.##/##.#.##/#.#.#.#/ # # # /  ###  '), hand='r', foot='r')
n('Tori _ Blue Ranger', main='c', F=NF.replace('.g....../', 'ggg...../').replace('ggGgggg', 'gGGgggg'), T=nt('  ###  / #   # /#  .  #/### ###/# ### #/ # # # /  ###  ').replace('g', 'w'), hand='w', gauntlet='c', foot='w', boot='c')
n('Dustin _ Yellow Ranger', main='y', F=NF.replace('g', 'G').replace('.G....../', 'GG....../'), T=nt('  ###  / #  .# /# ### #/######.#/#### ##/ #  # # /  ###  '), hand='y', foot='y')
n('Hunter _ Crimson Ranger', main='R', F='s..s..../s.ss..../sss...../ss....../sg....../ggggggg./ggGkkkg./kkkkkkgg/kkkkkkkg/kkkkkkgg/wwwwwggg/....wgg./....wgg./wwwww.../........', T=layers((0, 0, 'ggs     ggg     sgg/gsg           gsg/ggg           ggg'), (3, 5, '  ggg  / g.g.g /g..g..g/ggg.ggg/g..g..g/ g.g.g /  ggg  ')), hand='R', foot='R', belt='g', legs='R')
n('Blake _ Navy Ranger', main='N', F='.....g../....gg../....gg../g...gg../ggg.gg../gGgggg../gGgkkkg./kkkkkkgg/kkkkkkkg/kkkkkkgg/.wwwgggg/....wgg./....wgg./.wwww.../........', T=layers((0, 0, 'ggg     ggg     ggg/ggg           ggg/ggg           ggg'), (3, 5, '  ggg  / ggg.g /ggg...g/gggg. g/ggg ggg/ g g g /  ggg  ')), hand='N', foot='N', belt='g')
n('Cam _ Green Samurai Ranger', main='n', F='g......./g......./g......./kg....../kg....../kkgggggg/gkkkkkkg/ggkkkkgg/.gkkkg../..gkg.../w.gkg.../.wgg..../.g....../g......./........', T=layers((0, 0, 'gggggg.....gggggg/gGgGgg.....ggGgGg/GgGggg..g..gggGgG/ggGgg...g...ggGgg/ ggGg..ggg..gGgg /  ggg.gg.gg.ggg  /   ggGGGGGGGgg   /   gGggggggGg    /   ggG.ggg.Ggg   /   gGg..g..gGg   /   ggG.....Ggg   /   gGg.....gGg   ')), hand='n', foot='n', belt='g', buckle='g', holster='g')
# helmets from the drawings of the user, as in Wild Force
S['Ninja Storm/Shane _ Red Ranger'].update(fit=False, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '1': '#7a5404 #b88a10 #ecc02c #ecc02c', '2': '#a87808 #dcae20 #ffe468 #ffe468', '3': '#4a3204 #7a5608 #9c7010 #9c7010'},
    S='.............../......d.....d../.......d...d.../.........333.../...22...32223../...12111323232./...11222322232./...11318333338./...13188833388./....1218888888./....1312777772./.....1312...21./......31.7..7../........7777...',
    F='.............../....d.....d..../....d.....d..../......333....../.2...32223...2./.21.1323231.12./.1222322232221./.1118333338111./..18883338881../..21888888812../..12177777121../...31.....13.../....7.....7..../.....77777.....',
    B='.............../.............../.............../.............../.1...........1./.1...........1./.1...........1./.1...........1./.3...........3.')
S['Ninja Storm/Tori _ Blue Ranger'].update(fit=False, rim=2, out={'S': [(-2, 5, '4'), (-1, 5, 'cc4'), (0, 4, 'cccc4')], 'F': [(-2, 7, '4'), (-1, 6, 'c4'), (0, 5, 'cc4')], 'B': [(-2, 7, '4'), (-1, 6, 'c4'), (0, 5, 'cc4')]}, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '1': '#7a5404 #b88a10 #ecc02c #ecc02c', '2': '#a87808 #dcae20 #ffe468 #ffe468', '3': '#4a3204 #7a5608 #9c7010 #9c7010', '4': '#25b8d8 #4cd0e4 #86e4f0 #86e4f0'},
    S='......lll....../....dd...ld..../......d...ld.../.......d.222.../...222..21312../...12111213121./...13222121212./...13188812188./...13218882888./....1318888882./.....1321lll2../......131...1../.......l...l.../........lll....',
    F='.......l......./....d..l..d..../....d..l..d..../.....d.2.d...../.2....212....2./.111.32123.111./.1222213122221./.1388121218831./..13888288831../..12188888121../...13lllll31.../....1.....1..../.....l...l...../......lll......',
    B='.............../.....ddddd...../....dd...dd..../...d.......d.../.1...........1./.1...........1./.1...........1.')
S['Ninja Storm/Dustin _ Yellow Ranger'].update(fit=False, round=True, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '1': '#4a2c04 #80560c #b88414 #b88414', '2': '#80560c #c09020 #eec850 #eec850', '3': '#3a2204 #5e3c06 #805808 #805808'},
    S='.............../....dd..ddd..../......d......../.......d.333.../...333.31213.3./...11333212123./...13122121211./...13188312138./...13188883888./....1318888881./....13121lll31./.....1313...3../......3.d..d.../.........dd....',
    F='.............../....d.ddd.d..../....d.....d..../.....d333d...../.3..3121213..3./.1333121213331./.1122121212211./.1388312138831./..13888388831../..12888888821../...131lll131.../....3.....3..../.....d...d...../......ddd......',
    B='.............../.....lllll...../....ddddddd....')
S['Ninja Storm/Blake _ Navy Ranger'].update(fit=False, rim=2, out={'S': [(-3, 7, '2'), (-2, 6, '12'), (-1, 5, '12'), (0, 5, '12'), (-3, 10, '2'), (-2, 10, '12'), (-1, 11, '12'), (0, 11, '12'), (1, 11, '12'), (2, 12, '12')], 'F': [(-3, 5, '2'), (-2, 4, '12'), (-1, 3, '12'), (0, 3, '12'), (1, 2, '12')], 'B': [(-3, 5, '2'), (-2, 4, '12'), (-1, 3, '12'), (0, 3, '12'), (1, 2, '1')]}, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '1': '#7a5404 #b88a10 #ecc02c #ecc02c', '2': '#a87808 #dcae20 #ffe468 #ffe468', '3': '#4a3204 #7a5608 #9c7010 #9c7010'},
    S='.....12....2.../.....12.ll.12../.....121...12../......121.112../...222.1233212./...12112321232./...13221313131./...13188311388./...13288833888./....1318888882./.....1312..d21./......312..d1../........l.dl.../.........lll...',
    F='...12.....21.../...12.lll.21.../...12..l..21.../...121...121.../.2..1233321..2./.212.32123.212./.1211313131121./.1388311138831./..28883338882../..12888888821../...12l.d.l21.../...31..d..13.../.....l.d.l...../......lll......',
    B='...............')
S['Ninja Storm/Hunter _ Crimson Ranger'].update(fit=False, rim=2, out={'S': [(-3, 7, '2'), (-3, 11, '2'), (-2, 7, '22221'), (-1, 9, '21'), (0, 9, '21')], 'F': [(-3, 4, '2'), (-2, 4, '1222'), (-1, 6, '12'), (0, 6, '12')], 'B': [(-3, 4, '2'), (-2, 4, '1221'), (-1, 6, '11'), (0, 6, '11')]}, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '1': '#7a5404 #b88a10 #ecc02c #ecc02c', '2': '#a87808 #dcae20 #ffe468 #ffe468', '3': '#4a3204 #7a5608 #9c7010 #9c7010'},
    S='.........21..../.........21..../.....dd..21..../.......d.212.../........1212.../...2221.121313./...13122213131./...13188111311./...13188883888./....1318888881./....13121ll.21./.....1313..d1../......31...d.../.........lll...',
    F='......121....../......121....../......121....../...d..121..d.../....d.121.d..../.2...12121...2./.1222131312221./.1388113118831./..13888388831../..21888888812../..1212l.l2121../...131.d.131.../....3..d..3..../......lll......',
    B='...............')
S['Ninja Storm/Cam _ Green Samurai Ranger'].update(fit=False, round=True, rim=2, out={'S': [(-3, 9, '2'), (-2, 9, '21'), (-1, 9, '21'), (0, 9, '121')], 'F': [(-3, 7, '2'), (-2, 7, '2'), (-1, 6, '12'), (0, 6, '12')], 'B': [(-2, 7, '2'), (-1, 7, '2'), (0, 7, '2')]}, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', '1': '#7a5404 #b88a10 #ecc02c #ecc02c', '2': '#a87808 #dcae20 #ffe468 #ffe468', '3': '#4a3204 #7a5608 #9c7010 #9c7010'},
    S='..........2..../..........2..../.........121.../.......2.121.2./..22...2118112./...12221181122./....1221181121./....1882181288./.....188888881./......1188881../.....2111881.../....21..181.1../.......l181l.../..........1....',
    F='.......2......./.......2......./......121....../....2.121.2..../.2..2118112..2./.2221118111222./.1222118112221./..18821812881../..12888888821../...118888811.../..21138883112../..1..11811..1../....l.181.l..../.....ll1ll.....',
    B='...............')
# ---------------------------------------------------------------- Operation Overdrive: headlamps, white centre with a compass, silver epaulettes
OT = layers(*[(r, 5, 'wwwwwww') for r in range(0, 15)], (0, 0, '     .......     /ss            ss/sss          sss/sss          sss'.replace('            ', '             ').replace('sss          sss', 'sss           sss')), (4, 5, ' ssss/s     s/s   r s/s  r   /s K    / ssss'))
OF = '......../..d...../..d...../..d...../......../sssswws./ssssssss/kkkkkkks/kkkkkkks/kkkkkks./sssssss./......../sss...../KKs...../sss'
o = team('Operation Overdrive', F=OF, T=OT, emblem='sKr', gcuff='s', bcuff='s', belt='s', buckle='s', holster='s')
o('Mack _ Red Ranger', main='r', F=OF.replace('sssswws.', 'wwssowo.'), gauntlet='r', boot='r'); o('Dax _ Blue Ranger', main='b', F=OF.replace('sssswws.', 'sKs.www.').replace('ssssssss', 'sKsKssss'), gauntlet='b', boot='b')
o('Ronny _ Yellow Ranger', main='y', F=OF.replace('..d...../......../sssswws.', '..d...../K......./.sswwws.').replace('ssssssss', 'ss.sssss'), hand='y', foot='y'); o('Rose _ Pink Ranger', main='p', F=OF.replace('sssswws.', 'KsKsww..'))
o('Will _ Black Ranger', main='K', F=OF.replace('sssswws.', 'sKsKyys.'))
o('Tyzonn _ Mercury Ranger', main='s', F='l......./l.d...../l.d...../l.d...oo/s..d.ooo/KsKooooo/ssoookko/ookkkkko/kkkkkkko/kkkkkoo./ooooo.../l.d...../KKd...../l.d...../........', T=layers(*[(r, 5, 'KKKKKKK') for r in range(0, 15)], *[(r, 4, 'o       o') for r in range(0, 15)], (0, 0, 'ssss         ssss/soso         osos/soso         osos/ssss         ssss'), (4, 5, ' ssss/swwwwws/swwrwws/sww wws/ sssss')), hand='s', gauntlet='w', foot='s', boot='w', gcuff='so', bcuff='so')
# ---------------------------------------------------------------- Jungle Fury: beasts, claw marks on the chest
JT = layers((0, 0, 'KKK  KKKKKKK  KKK/KKKs         sKKK/KKs           sKK/Ks             sK'), (3, 5, '  K  K / K  K  /KKKK K / K  KK /K KK  / KK    '), *both(8, 1, '  K/  KK/  KKs/  KKs/ sKKK/  KKs/  KK'))
JV = 'sss.sss./kssskkks/kkkkkkks/kkkkkkks/kkkkkks./sssssss.'
JM = 'd..d..../d..d..../ddd...../........'
j = team('Jungle Fury', T=JT, gcuff='Ks', bcuff='Ks', belt='K', buckle='s', holster='K')
j('Casey _ Red Ranger', main='r', F=hd('KK..lK../..K.lK../KK..l.../..K..l../KK...l..', JV, JM), hand='r', gauntlet='r', foot='r', boot='K'); j('Lily _ Yellow Ranger', main='y', F=hd('K...KK../K.KK.K../K.K...../K..KK.../K..K....', JV.replace('s', 'w'), JM), T=layers((0, 0, JT.replace('s', '.')), (2, 2, 'K  K/ K/K  K'), (2, 12, 'K  K/  K/K  K')) if False else JT.replace('s', '.'), hand='y', foot='y', boot='K', gcuff='K', bcuff='K')
j('Theo _ Blue Ranger', main='b', F=hd('.KK.sK../K..K.s../.KK.s.../K..K.s../.KK..s..', JV, JM), hand='b', foot='b', boot='K'); j('RJ _ Wolf Ranger', main='v', F=hd('...sKs../s..sKs../s..KKs../ss..K.../.ss..sss', JV, 'd..d..s./d..d.s../ddd...../........'), T=layers((0, 0, 'KKK KKKKKKKKK KKK/ssKssKKKKKKKssKss/K sssssssssssss K/KKs           sKK/KK             KK'), (4, 5, '  K  K / K  K  /KKKK K / K  KK /K KK  / KK    ')), hand='v', gauntlet='s', foot='v', boot='s', gcuff='s', bcuff='s', legs='K', belt='s')
j('Dominic _ Rhino Ranger', main='w', F=hd('o......./oo...K../oo..K.../ol..o.../oo.o.o..', 'oo..ooo./.ookkko./kkkkkkko/kkkkkkko/kkkkkko./oooooo..', 'd...K.../dd.K..../ddK...../........'), T=layers((0, 0, 'KKKK KKKKKKK KKKK/KKKKo KKKKK oKKKK/KKKo   oKo   oKKK/KKo           oKK'), (5, 10, ' K o/K o/o K'), *[(r, 4, 'o       o') for r in range(8, 15)]), hand='w', foot='K', boot='K', gcuff='Ko', bcuff='Ko', belt='K', buckle='o', sleeve='w')
j('Finn _ Shark Ranger', main='t', F=hd('l......./sl....../s.l...../..kk..../.skk....', 'w.w.w.ws/wkwkwkws/kkkkkkks/kkkkkkks/wkwkwks./w.w.w.s.', JM), hand='t', gauntlet='s', foot='t', boot='s'); j('Phant _ Elephant Ranger', main='n', F=hd('s...ddd./s..d..dd/ss.d...d/ss..d.dd/ss..d...', 'ss.ssss./sskkkks./sskkkkks/sskkkkks/sskkkks./ssssss..', 'ss.w..../ss.w..../ss....../s.......'), hand='n', gauntlet='s', foot='n', boot='s'); j('Swoop _ Bat Ranger', main='K', F=hd('....s.../...ss.../s..sss../ss.ee.../.ssse...', 'sssss.../kksssss./kkkkkkss/kkkkkkks/ksksks../sssss...', JM), T=JT.replace('K', 's'), hand='K', gauntlet='s', foot='K', boot='s', gcuff='s', bcuff='s', belt='s')
# ---------------------------------------------------------------- RPM: tyre track over the helmet, headlamps, number and seat belt on the chest


def rp(num, k='K'): return layers((0, 5, 'KKKKKKK'), *sash('wKKw', 1, 0, 14), (2, 9, num.replace('#', 'w')), *[(r, 0, ' ') for r in range(1)])


RF = 'K......./w......./K......./w..www../K.wyyw../wwwwwww./kkkkkkws/kkkkkkss/kkkkkkss/kkkkkws./wwwwww../.sss..../.sKs..../sss...../........'
u = team('RPM', F=RF, emblem='', gcuff='wK', bcuff='wK', belt='K', buckle='s', holster='s')
u('Scott _ Red Ranger', main='r', T=rp(' # / ##/  #/  #/  #')); u('Flynn _ Blue Ranger', main='b', T=rp('###/  #/###/#  /###'), F=RF.replace('w..www../K.wyyw..', 'w....ww./K..wyyw.'))
u('Summer _ Yellow Ranger', main='y', T=rp('###/  #/ ##/  #/###'), F=RF.replace('w..www../K.wyyw..', 'wo...oo./oo.wwww.')); u('Ziggy _ Green Ranger', main='n', T=rp('# #/# #/###/  #/  #'), F=RF.replace('w..www../K.wyyw..', 'ww.ww.../KwwyywW.'.replace('W', 'w')).replace('wwwwww../.sss....', 'w.w.w.../.sss....'))
u('Dillon _ Black Ranger', main='K', T=rp('###/#  /###/  #/###').replace('K', 's'), F=RF.replace('K', 's').replace('w..www../s.wyyw..', 'w.r.rr../s.rrr...'), gcuff='ws', bcuff='ws')
RW = 'l......./l..#..../l..##.../l.##..../.##...##/#######./kkkkkkk#/kkkkkkk#/kkkkkk##/#kkkk##./.####.../.sss..../.sKs..../sss...../........'
RT = layers((0, 0, 'KKKK#########KKKK/KK###.......###KK/K##...........##K/##....KKKKK....##/#....KK###KK....#/ ...KK#.#.#KK... / ...K##.#.##K... / ...KK#.#.#KK... / ....KK###KK.... / .....KKKKK..... '), *[(r, 6, 'K...K') for r in range(10, 15)])
u('Gem _ Gold Ranger', main='g', F=RW.replace('#', 'K'), T=RT.replace('#', 'w'), hand='K', gauntlet='g', foot='K', boot='g', belt='K', buckle='g', gcuff='K', bcuff='K'); u('Gemma _ Silver Ranger', main='s', F=RW.replace('#', 'K'), T=RT.replace('#', 'w'), hand='K', gauntlet='s', foot='K', boot='s', belt='K', gcuff='K', bcuff='K')
# ---------------------------------------------------------------- Samurai: the visor is the character of each element, black sash, black trousers
SK = {'Jayden _ Red Ranger': ('r', '......../......../k......./k...kk../k..kk.../k..k..../kk....../kkk...../kkkk..../.kkkk.../..kkkk../s..kkkk./ss..kk../sss...../........'),
      'Kevin _ Blue Ranger': ('b', '......../......../k......./k...kk../kkkkk.../k.kk..../k.k...../k.kk..../k..kk.../k...kk../kk...kk./k......./sss...../sss...../........'),
      'Mia _ Pink Ranger': ('p', '......../......../......../kkkkkk../k......./k......./kkkkkkk./k......./kk....../kkk...../.kkk..../s.kkkk../ss.kkkk./sss.kk../........'),
      'Mike _ Green Ranger': ('n', '......../......../k......./k......./kkkkkkk./kk....../kkk...../k.kk..../k..kk.../k...kk../k....kk./k......./sss...../sss...../........'),
      'Emily _ Yellow Ranger': ('y', '......../......../k......./k......./k......./kkkkkk../k......./k......./k......./kkkkkkk./kkkkkkk./......../sss...../sss...../........'),
      'Antonio _ Gold Ranger': ('g', '......../......../k...kk../k..kk.../k..k..../k......./kkkkkkk./kkkkkkk./.kk...../.kk...k./..kk..k./s..kkkk./ss..kk../sss...../........')}
SK['Lauren _ Red Ranger'] = SK['Jayden _ Red Ranger']
SA = layers((0, 5, 'wwKKKww/ wwKww '), *[(r + 1, 9 - r + (r > 6), t) for r, t in enumerate(['gKKKKKg'] * 9)], (10, 1, 'gKKKKg'), (3, 11, 'ggg/gKg/ggg'))
for who, (c, F) in SK.items():
    base = dict(fit=False, main=c, F=F, legs='K', gauntlet=c, hand='K', foot='K', boot='K', gcuff='gK', bcuff='g', belt='K', buckle='g', holster='K', hem=c)
    if 'Lauren' not in who: S['Samurai/' + who] = dict(base, T=SA)
    S['Super Samurai/' + who] = dict(base, T=layers((0, 0, SA), *both(0, 0, 'gwwwwgg/gwwwwg/gwwwwg/ gwwwg/ gwwwg/ gwwwg/ gwwg/ gwwg/ gwg/ gg')), gcuff='gw', bcuff='gw', belt='w')
# helmets from the drawings of the user, as in Wild Force; the same ones in Super Samurai
SH = {
      'Jayden _ Red Ranger': dict(ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e'},
          S='........7....../........7885.../.......78885.../........7885.../........7885.../....7777.885.7./...78q88788578./....78q8888588./.....788888588./.......7788887./....7777877875./....888875...../.....55......../.............../...............',
          F='.......7......./......787....../.....78887...../.....78887...../......787....../..777.787.777../.78q8778778q87./.78q8878788q87./..78887878887../....7788877..../...788777887.../...887...788.../....7.....7..../.............../...............'),
      'Kevin _ Blue Ranger': dict(ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e'},
          S='........7....../........7887.../.......78887.../........7887.../...7777.7885.7./...78q87788578./....78q8788588./.....788888887./......7788887../......7888887../.....788778787./....78887787.../....7777.787.../..........7..../...............',
          F='.......7......./......787....../.....78887...../.....78887...../.777..787..777./.78q8778778q87./.788q87878q887./..78888888887../...788888887.../....7888887..../...788787887.../..78877877887../..777.787.777../.......7......./...............'),
      'Mike _ Green Ranger': dict(round=True, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e'},
          S='.......777...../.......78887.../........78887../........78887../.........7887../....7777778877./....78qq888888./.....78qq88888./......77788877./......7788888../....7788878877./....7887.7887../.....77..7887../..........77.../...............',
          F='.....77777...../.....78887...../.....78887...../.....78887...../.....78887...../.7777788877777./.78q8888888q87./..78q88888q87../..77778887777../....7888887..../..77878887877../..887.787.788../..77..787..77../......777....../...............'),
      'Emily _ Yellow Ranger': dict(round=True, ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e'},
          S='.............../........787..../........7887.../.........7887../.........7887../......77778877./.....78q888888./.....7q8888888./......77778877./....777..7887../....788777887../.....77888888../.......555555../........dd...../...............',
          F='.......7......./......787....../.....78887...../.....78887...../.....78887...../..77778887777../.78q8888888q87./.7q888888888q7./..77778887777../..77.78887.77../..88778887788../...788888887.../...555555555.../.....d...d...../...............'),
      'Mia _ Pink Ranger': dict(ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e'},
          S='.............../.............../....7........7./....787......7./....7887777778./....77q8888888./....7..778887../....78q8888888./.....78q888888./......7778887../.....77887787../....78887....../....7777......./.............../...............',
          F='.............../.............../..7.........7../.787.......787./.7887777777887./.77q8888888q77./.7..7788877..7./.78q8888888q87./..78q88888q87../...777888777.../..77887778877../..78887.78887../..7777...7777../.............../...............'),
      'Antonio _ Gold Ranger': dict(ramps={'5': '#6c6e7a #a4a4aa #d4d6dc #d4d6dc', '7': '#b0b0b8 #e6e6ea #ffffff #ffffff', '8': '#04040a #08080e #0e0e14 #0e0e14', 'q': '#08080c #1a1a20 #34343e #34343e'},
          S='.........7...../.........7...../.....77..787.7./.....788778778./......78878878./.......7778877./.....778q88888./...7788q888888./....7788888887./......77888887./......7887777../....78887...7../.....777......./.............../...............',
          F='.......7......./.......7......./..7...787...7../..787.787.787../..78877877887../...777888777.../..778q888q877../7788q88888q8877/..78888888887../...778888877.../...788777887.../...887...788.../....7.....7..../.............../...............'),
      }
SH['Lauren _ Red Ranger'] = SH['Jayden _ Red Ranger']
for who in S:
    if who.split('/')[0] in ('Samurai', 'Super Samurai'): S[who].update(SH[who.split('/')[1]], B='...............')
# ---------------------------------------------------------------- Megaforce: beast crest, black breast with a gold emblem
MG = layers((0, 0, 'KKKKKgggggggKKKKK/KKKKKKKKKKKKKKKKK/wKKKKKKKKKKKKKKKw/wwKKKKKKKKKKKKKww/  wKKKKKKKKKKKw  /   wwKKKKKKKww   /     wwKKKww     /       www       '), (1, 5, 'g  g  g/gg g gg/ ggggg /  ggg  /   g   '))
G = team('Megaforce', T=MG, emblem='g', gcuff='gK', bcuff='gK', belt='g', buckle='g', holster='K')
G('Troy _ Red Ranger', main='r', F=hd('s......./ss....../sss..s../.ksss.../ssss....', 'sswwwww./kswkkkw./kkkkkkw./kkkkkkw./kkkkkw../wwwwww..')); G('Emma _ Pink Ranger', main='p', F=hd('s......./s..s..../ss.ss.../sssk..../oss.....', 'oowwwww./okkkkkw./kkkkkkw./kkkkkkw./kkkkkw../wwwwww..'))
G('Noah _ Blue Ranger', main='b', F=hd('ss....../ss....../.ss...../s.kk..../ss......', 'w.w.w.w./wkwkwkw./kkkkkkw./kkkkkkw./wkwkww../.w.w....')); G('Gia _ Yellow Ranger', main='y', F=hd('K..K..../..KK.K../s..K..K./ss.k..../sss..K..', 'sswwwww./kwkwkkw./kkkkkkw./kkkkkkw./kkwkkw../wwwwww..'))
G('Jake _ Black Ranger', main='K', F=hd('s......./s.s...../ss.ss.../.see..../ss......', 'sswwwww./kwkkwkw./kkkkkkw./kkkkkkw./kkkkkw../wwwwww..'), T=MG.replace('K', 's').replace('g', 'y').replace('s', 'K'))
G('Robo Knight _ Silver Ranger', main='s', helmet='K', F='g......./gg....../rg..s.../ggg.ss../KKg..ss./ssssssss/#kkkkkks/kkkkkkks/kkkkkk#s/ssssssss/sKKKKKs./ssKKKs../KsssK.../KKsK..../KKK', T=layers((0, 0, 'aaaaaKKKKKKKaaaaa/aaaaKKgggggKKaaaa/aaaKKgg.g.ggKKaaa/aaaKgggrgrgggKaaa/ aaKggKgggKggKaa /  aKKggKKKggKKa  /   sKKgggggKKs   /   ssKKKKKKKss   /    sssKKKsss    /    KKsssssKK    /    KKKsssKKK    /    KKKsssKKK    ')), sleeve='K', legs='K', hand='a', gauntlet='s', foot='a', boot='s', gcuff='g', bcuff='g', belt='g', buckle='r')
# ---------------------------------------------------------------- Super Megaforce: pirates; open coat over black, gold edge, white collar
PT = layers((0, 4, 'wwwKKKwww/gwwwKwwwg/ gwwwwwg'), *[(r, 5 if r < 9 else 6, 'gKKKKKg' if r < 9 else 'gKKKg') for r in range(3, 15)], *both(0, 0, 'ggg/  gg'), (5, 6, 'ggggg'), (8, 6, 'ggggg'))
PF = 'l......./gg....../g.gg..../.g..gg../g.g...gg/ggggggg./kkkkkkg./kkkkkkg./kkkkkkg./kkkkkg../gggggg../sss...../sss...../ss....../........'
pz = team('Super Megaforce', F=PF, T=PT, gcuff='gK', bcuff='gK', belt='K', buckle='g', holster='K', boot='K', foot='K')
pz('Troy _ Red Ranger', main='r'); pz('Noah _ Blue Ranger', main='b', F=PF.replace('g.g...gg', 'gg..ggg.')); pz('Gia _ Yellow Ranger', main='y', F=PF.replace('g', 'K').replace('l.......', 'K.......')); pz('Jake _ Green Ranger', main='n', F=PF.replace('.g..gg..', 'ggg.gg..')); pz('Emma _ Pink Ranger', main='p', F=PF.replace('g.gg....', 'ggg.....'))
pz('Orion _ Silver Ranger', main='s', F='g......./g......./ggg...../g......./g.g..ggg/gggggggg/kkkkkkgg/kkkkkkkg/kkkkkkg./gkkkkg../gggggg../sKs...../sKs...../ss....../........', T=layers(*[(r, 6, 'KKKKK') for r in range(15)], *[(r, 5, 'g     g') for r in range(15)], *both(0, 0, 'ggggg/KKKKg/ggggg'), (4, 6, '  g  /ggggg/  g  /g g g/ggggg'), ), hand='K', gauntlet='s')
# ---------------------------------------------------------------- Dino Charge: the helmet is an open jaw, teeth all round the visor; one silver shoulder
def dc(eye='yy', crest='......../......../........', teeth='w', snout='d..d....'): return crest + '/' + ('..' + eye).ljust(8, '.') + '/' + snout + '/t.t.t.t./tktktkt./kkkkkkkt/kkkkkkk./kkkkkkkt/tktktkt./t.t.t.../......../..d...../........'.replace('t', teeth)


CT = layers((0, 0, 'ssssKKwwwwwwKKKKK/sggsKKKKKKKKKKKKK/sgssgKKKKKKKKKK  /ssssg.gKgKgKg    /    g.g.g.g.g    /    .........    '), (4, 6, ' ggg /gKgKg/gKKKg/gKgKg/ ggg '), *both(6, 2, 'KKg/KKKg/KKg/KKKg/KKg/KKKg/KKg/KKKg/KKg'))
CH = {'Tyler _ Red Ranger': dict(main='r', F=dc()), 'Chase _ Black Ranger': dict(main='K', F=dc('yy', 'd.d...../.d.d..../d.d.....'), T=CT.replace('K', 's')), 'Koda _ Blue Ranger': dict(main='b', F=dc('.yy', 's......./ss..s.../.s.s.s..')),
      'Riley _ Green Ranger': dict(main='n', F=dc('yy', '......../.d.d..../..d.d...', snout='d.d.d...')), 'Shelby _ Pink Ranger': dict(main='p', F=dc('.yy', 's......./s...s.../ss..ss..', snout='ss......')), 'Ivan _ Gold Ranger': dict(main='g', F=dc('ee', 'K......./KK..KK../K..KK...', 'w', 'KK......'), belt='K', T=CT.replace('g', 'b').replace('KKb', 'KKg')),
      'Phillip _ Graphite Ranger': dict(main='s', helmet='s', F=dc('ee', 'KKK...../KKKK..../KK......'), ramps={'s': '#16191c #30363a #565f65 #8b969d'}), 'Kendall _ Purple Ranger': dict(main='v', F=dc('yy', 'l......./l..l..../.l..l...')), 'James _ Aqua Ranger': dict(main='t', F=dc('yy', 's......./.s....../s.s.....')),
      'Zenowing _ Silver Ranger': dict(main='s', F=dc('ee', 'v......./vv..v.../v..vv...'), T=CT.replace('g', 'v'), belt='v')}
for who, k in CH.items():
    base = dict(dict(T=CT, emblem='', hand='w', gauntlet='K', foot='w', boot='K', gcuff='g', bcuff='g', belt='K', buckle='g', holster='K'), **k)
    if who[:5] not in ('James', 'Zenow'): S['Dino Charge/' + who] = base
    S['Dino Super Charge/' + who] = base
# ---------------------------------------------------------------- Dino Fury: knights; slit helm with a crest, ribs of armour across the chest
FF = 's......./ss....../.ss...../s.yy.../ss.y..../sssssss./kksssks./kkkkkks./skkskks./kkkkks../ssssss../sKsK..../sKsK..../sss...../........'
FT = layers((0, 0, 'KKKKKgggggggKKKKK/KKKKggKKKKKggKKKK/KKg ggKKKKKgg gKK/Kg   ggKKKgg   gK/      ggKgg      '), (5, 3, 'sssss sssss/ KKKKsKKKK / ssss ssss /  KKKsKKK  /  sss sss  /   KKsKK   /   ss ss   '))
y = team('Dino Fury', F=FF, T=FT, hand='K', gauntlet='s', foot='K', boot='s', gcuff='g', bcuff='g', belt='K', buckle='g', holster='K')
y('Zayto _ Red Ranger', main='r'); y('Ollie _ Blue Ranger', main='b', F=FF.replace('s......./ss....../.ss.....', 's...s.../ss..ss../.ss..s..')); y('Amelia _ Pink Ranger', main='p', F=FF.replace('s......./ss....../.ss.....', '......../sss...../.sss....')); y('Izzy _ Green Ranger', main='n', F=FF.replace('s......./ss....../.ss.....', '..ss..../s..s..../ss......')); y('Javi _ Black Ranger', main='K', F=FF.replace('s......./ss....../.ss.....', 's..s..../ss..s.../ss......'), T=FT.replace('K', 'a').replace('a', 'K'))
y('Aiyon _ Gold Ranger', main='g', F=FF.replace('s', 'K').replace('yy', 'ee').replace('.y', '.e'), T=FT.replace('g', 'w').replace('sssss', 'KKKKK'), gauntlet='g', boot='g', gcuff='K', bcuff='K')
# ---------------------------------------------------------------- Cosmic Fury: the same helms with gold, a night sky with stars across the chest
QT = layers((0, 0, 'ggggggggggggggggg/.gNNNNNNNNNNNNNg./  gNNwNNNNNwNg   /   gNNNNwNNNg    /    gNNNNNNg     /    gNwNNNg      /     gNNNg       /     gNNg        /      gg         '), *both(6, 2, 'Ng/NNg/Nwg/NNg/wNg/NNg/NNg/NwNg/NNNg'))
QF = FF.replace('s', 'g').replace('gKgK', 'sKsK').replace('ggg...../........', 'sss...../........')
c = team('Cosmic Fury', F=QF, T=QT, hand='w', gauntlet=None, foot='w', gcuff='gN', bcuff='gN', belt='g', buckle='w', holster='N')
c('Amelia _ Red Ranger', main='r', F=QF.replace('g......./gg....../.gg.....', '......../ggg...../.ggg....')); c('Ollie _ Blue Ranger', main='b', F=QF.replace('g......./gg....../.gg.....', 'g...g.../gg..gg../.gg..g..')); c('Izzy _ Green Ranger', main='n', F=QF.replace('g......./gg....../.gg.....', '..gg..../g..g..../gg......')); c('Javi _ Black Ranger', main='K', F=QF.replace('g......./gg....../.gg.....', 'g..g..../gg..g.../gg......'), T=QT.replace('N', 'v'), gcuff='gv', bcuff='gv')
c('Aiyon _ Gold Ranger', main='g', F=QF.replace('g', 'K').replace('yy', 'ee').replace('.y', '.e'), T=QT.replace('g', 'K'), gcuff='KN', bcuff='KN', belt='K', buckle='g')
c('Fern _ Orange Ranger', main='o', F=QF.replace('g......./gg....../.gg.....', 'gg....../.g..g.../gg.gg...')); c('Zayto _ Zenith Ranger', main='w', F=QF.replace('g......./gg....../.gg.....', 'g......./gg..r.../ggg.rr..'), T=QT.replace('N', 'r').replace('w', 'y'), gcuff='gr', bcuff='gr')
c('Heckyl _ Dark Ranger', main='K', ramps={'K': '#06080e #10161f #222c3a #3e4c60'}, F=dc('ee', 'c......./cc....../.cc.....', 'c', 's.s.....'), T=layers((0, 0, 'ssssKKKKKKKKKssss/scsscKKKKKKKcsscs/sssscKKKKKKKcssss/   ccKKKKKKKcc   /    ccKKKKKcc    /     cccKccc     /    s  ccc  s    /   sss  c  sss   /    sss   sss    '), *both(9, 3, 'ss/ss/ss')), hand='K', gauntlet='s', foot='K', boot='s', gcuff='c', bcuff='c', belt='c', holster='K')
# ---------------------------------------------------------------- Ninja Steel: star blade over the visor, crossed gi, scarf
NS = 's......./s......./ss....../sKs...../ssss...s/ssssssss/kssssskk/kkkkkkks/kkkkkks./kkkkss../ssss..../.d.d..../.d.d..../......../........'
NT = layers((0, 4, 'sKwwKwwKs/ gKwwwKg / .gKwKg. /  ..gKKg  /   ..gKKg /    ..gKKg/     ..gKK/       .gK'), *both(0, 0, 'KKKs/KKs/Ks'), (3, 3, ' s /sKs/ s '), *[(r, 6, 's') for r in range(9, 15)], *[(r, 7, 'K') for r in range(8, 15)])
for tm in ('Ninja Steel', 'Super Ninja Steel'):
    x = team(tm, F=NS, T=NT, emblem='s', hand='K', gauntlet='s', foot='K', boot='s', gcuff='K', bcuff='K', belt='K', buckle='s', holster='K')
    x('Brody _ Red Ranger', main='r', F=NS.replace('s......./s......./ss......', 'g......./gg....../sg......')); x('Preston _ Blue Ranger', main='b', F=NS.replace('ssss...s', 'ss.s..ss')); x('Calvin _ Yellow Ranger', main='y', F=NS.replace('sKs.....', 'sKss....')); x('Sarah _ Pink Ranger', main='p', F=NS.replace('s......./s......./ss......', '......../s......./ss.s....')); x('Hayley _ White Ranger', main='w', F=NS.replace('.d.d', '.K.K'), T=NT.replace('w', 's'))
    x('Levi _ Gold Ranger', main='g', F='wwww..../wwwww.../w.w.w.../gK....../KKK...KK/KKKKKKKK/sKKKKKkk/kkkkkkkK/kkkkkkK./kkkkKK../KKKK..../......../sss...../sss...../........', T=layers((0, 0, 'KKKKKwwwwwwwKKKKK/KgggKKwwwwwKKgggK/Kgg  gKwwwKg  ggK/K     gKwKg     K/       gKg       '), *[(r, 8, 'K') for r in range(5, 15)], (5, 3, ' w /wKw/ w '), *both(7, 2, 'KK/K/KK/K/KK/K')), hand='K', gauntlet='g', boot='g')
# ---------------------------------------------------------------- Beast Morphers: goggles, leather jacket with a zip, black panels
BF = '......../..d...../..d...../..dss.../.ssKKss./ssKKKKKs/#kkkkkks/kkkkkkks/skkkkks./.sssss../.d....../ssss..../sKsK..../sss...../........'
BT = layers((0, 0, 'KKKKKsKKKKKsKKKKK/KKs  sKKsKKs  sKK/Ks    ssKss    sK'), *[(r, 8, 's') for r in range(3, 15)], (4, 2, 'sss /sKs /sss '), *both(5, 1, ' s/KKs/KKKs/KKKs/KKKs/KKs/KKs/KKs/KKKs/KKKs'))
e = team('Beast Morphers', F=BF, T=BT, hand='K', foot='K', gcuff='sK', bcuff='sK', belt='K', buckle='s', holster='s')
e('Devon _ Red Ranger', main='r', F=BF.replace('..d...../..d...../..dss...', 'K.dK..../.K.dK.../K.dss...')); e('Ravi _ Blue Ranger', main='b', F=BF.replace('..d...../..d...../..dss...', 'ddd...../..ddd.../d..ss...').replace('.ssKKss.', 'sssKKsss')); e('Zoey _ Yellow Ranger', main='y', F=BF.replace('......../..d...../..d.....', '..ww..../..wp..../..wp....'))
BB = 'K......./KK..g.../K..gg.../.ggg..../KKg.KKK./KKKKooKK/Koooooo./ooooookK/Kooook../KKKKK.../.d....../ssss..../sKsK..../sss...../........'
e('Nate _ Gold Ranger', main='g', visor='o', F=BB, T=layers((0, 0, 'ggKKKKKKKKKKKKKgg/gKKKKKKKKKKKKKKKg/ KKoKKKgggKKKoKK / KKKKKggKggKKKKK /  KKKggKKKggKKK  /   KKKgggggKKK   /    KKKKKKKKK    /     KKKKKKK     '), *[(r, 6, 'KsKsK') for r in range(8, 15)]), gcuff='Ko', bcuff='Ko', buckle='g')
e('Steel _ Silver Ranger', main='s', visor='o', F=BB.replace('g', 'w').replace('K......./KK..w...', 'K..ww.../KK..ww..'), T=layers((0, 0, 'ssKKKKKKKKKKKKKss/sKKKKKKKKKKKKKKKs/ KKoKKKsssKKKoKK / KKKKKssKssKKKKK /  KKKssKKKssKKK  /   KKKsssssKKK   /    KKKKKKKKK    /     KKKKKKK     '), *[(r, 6, 'KoKoK') for r in range(8, 15)]), gcuff='Ko', bcuff='Ko', buckle='o', helmet='s')
# ---------------------------------------------------------------- the shine on the head of the pink body is helmet (crown)
for who in S:
    if who.endswith(' _ Pink Ranger'): S[who] = dict(S[who], crown=True)
