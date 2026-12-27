"""Builds the recorded sound effects of the game:  python tools/make_sfx.py <folder with the unpacked packs> [names...]
Needs numpy and ffmpeg. The packs are the CC0 ones of OpenGameArt listed in art/sfx/CREDITOS.md, one folder each (named as in
its address). Every effect is a few layers (a hit, a low push, a sparkle), then the SAME room and levelling for all of them,
so they sound like one set. Output: art/sfx/efeitos.js (all the short ones) and art/sfx/<loop>.js, mp3 in base64 inside a
script (so it also works from file://). js/sfx.js plays them."""
import base64, json, os, subprocess, sys, tempfile
import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'art', 'sfx')
SRC = sys.argv[1] if len(sys.argv) > 1 else '.'
ONLY = set(sys.argv[2:])
rng = np.random.default_rng(7)
P = {'hp': '37-hitspunches/hits/hit%s.mp3.flac', 'a': '100-cc0-sfx/%s.ogg', 'b': '100-cc0-sfx-2/sfx100v2_%s.ogg', 'br': '75-cc0-breaking-falling-hit-sfx/bfh1_%s.ogg',
     'bg': '25-cc0-bang-firework-sfx/%s.ogg', 'fs': 'fire-staff-sound-effects/LEGIT_FIR_Fire_Staff %s-Audio.wav', 'sw': '20-sword-sound-effects-attacks-and-clashes/%s.ogg',
     'im': '10-impactshield-blocks/impact.%s.ogg', 'sh': 'swishes-sound-pack/swish-%s.wav', 'st': 'metal-footsteps-on-concrete/metal_steps_%s.wav', 'sf': '50-cc0-sci-fi-sfx/%s.ogg',
     'cr': '80-cc0-creature-sfx/%s.ogg', 'bs': 'battle-sound-effects/%s.wav', 'el': 'electricity-sound-effects-0/%s.wav', 'sp': 'spell-sounds/%s.ogg', 'mg': 'magic-spell-sfx/%s.ogg', 'lp': '30-cc0-sfx-loops/%s.ogg', '': '%s'}
cache = {}


def src(key, ch=1):
    k = (key, ch)
    if k not in cache:
        a, _, b = key.partition(':')
        f = os.path.join(SRC, P[a] % b)
        if not os.path.isfile(f): sys.exit('falta: ' + f)
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True).stdout
        cache[k] = np.frombuffer(raw, np.float32).reshape(-1, ch).astype(np.float64)
    return cache[k]


def band(x, lo=0, hi=0):  # smooth filter in the frequency domain
    n = len(x) + 2048
    F = np.fft.rfft(x, n, axis=0); f = np.fft.rfftfreq(n, 1 / SR)[:, None] + 1e-6
    if lo: F *= 1 / np.sqrt(1 + (lo / f) ** 4)
    if hi: F *= 1 / np.sqrt(1 + (f / hi) ** 4)
    return np.fft.irfft(F, n, axis=0)[:len(x)]


def onset(x, thr=.12):  # the first moment that matters: a hit must sound the instant it lands
    e = np.abs(x).max(axis=1); i = np.argmax(e > thr * e.max())
    return max(0, i - int(.003 * SR))


def lay(key, g=1., t0=None, t1=None, at=0., rate=1., lo=0, hi=0, fin=0., fout=.08, early=None, dur=None, rev=False):
    """One layer. t0/t1 seconds of the source (None: from its attack), at: when it enters, early: start that long before its loudest moment."""
    x = src(key)
    if t0 is not None or t1 is not None: x = x[int((t0 or 0) * SR):int(t1 * SR) if t1 else None]
    if t0 is None: x = x[onset(x):]
    if early is not None:
        w = 441; e = np.convolve(np.abs(x[:, 0]), np.ones(w) / w, 'same'); x = x[max(0, int(np.argmax(e) - early * SR)):]
    if rate != 1: q = np.arange(0, len(x) - 1, rate); x = np.interp(q, np.arange(len(x)), x[:, 0])[:, None]
    if dur: x = x[:int(dur * SR)]
    if rev: x = x[::-1]
    x = band(x, lo, hi) if lo or hi else x.copy()
    x /= np.abs(x).max() + 1e-9
    n = min(len(x), int(fout * SR)); x[len(x) - n:] *= np.cos(np.linspace(0, np.pi / 2, n))[:, None] ** 2
    if fin: n = min(len(x), int(fin * SR)); x[:n] *= np.linspace(0, 1, n)[:, None] ** 1.5
    return int(at * SR), x * g


def sub(f0, f1, dur, g=1., at=0.):  # the low push under the big ones
    t = np.arange(int(dur * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t * 5 / dur)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4 / dur) * np.minimum(1, t / .004)
    return int(at * SR), x[:, None] * g


def room(sec=1.1):  # the room of the whole game: a wide dark street
    n = int(sec * SR); t = np.arange(n) / SR
    x = rng.standard_normal((n, 1)) * np.exp(-t * 5.5 / sec)[:, None]; x[:int(.011 * SR)] = 0
    for d, g in ((.013, 6), (.027, 4.5), (.041, 3.5), (.067, 2.5)): x[int(d * SR)] += g
    x = band(x, 180, 3800); return x / np.sqrt((x ** 2).sum())


ROOM = room()


def mix(layers, wet=.1, drive=1.2, level=-15., top=.92):
    n = max(a + len(x) for a, x in layers); y = np.zeros((n + (len(ROOM) if wet else 0), 1))
    for a, x in layers: y[a:a + len(x)] += x
    if wet:
        m = len(y) + len(ROOM); y = y + wet * np.fft.irfft(np.fft.rfft(y, m, axis=0) * np.fft.rfft(ROOM, m, axis=0), m, axis=0)[:len(y)]
    y = band(y, 32)
    y = np.tanh(y / np.abs(y).max() * drive) / np.tanh(drive)
    # levelling: the loudest 60 ms at the same strength for the same kind of effect
    w = int(.06 * SR); e = np.sqrt(np.convolve(y[:, 0] ** 2, np.ones(w) / w, 'valid').max() if len(y) > w else (y ** 2).mean())
    y *= 10 ** (level / 20) / e
    pk = np.abs(y).max()
    if pk > top: k = y / top; y = top * np.tanh(k * 1.02)  # soft ceiling
    z = np.where(np.abs(y[:, 0]) > .0025)[0]; y = y[:z[-1] + 1 if len(z) else 1]
    f = min(len(y), int(.03 * SR)); y[len(y) - f:] *= np.linspace(1, 0, f)[:, None]
    return y


L = lay


def recipes():
    R = {}
    # --- bodies ---
    R['hit'] = [mix([L('hp:' + a, 1, dur=.32), L('hp:' + b, .35, dur=.25, hi=300)], .05, 1.6, -15) for a, b in (('10', '22'), ('12', '33'), ('13', '35'), ('14', '21'), ('17', '22'), ('11', '33'))]
    R['hit2'] = [mix([L('hp:' + a, 1, dur=.5), L(b, .5, hi=2400, dur=.3), sub(120, 42, .28, .8)], .13, 1.9, -12.5) for a, b in (('19', 'a:slam_02'), ('23', 'b:wood_hit_01'), ('24', 'a:slam_03'), ('34', 'a:slam_02'), ('37', 'b:hit_01'))]
    R['swing'] = [mix([L(a, 1, 0, rate=r), L('b:air_03', .16, 0, rate=q, lo=1500)], .03, 1.1, -20) for a, r, q in (('sh:3', .8, .9), ('sh:4', .85, 1), ('sh:7', .8, 1.1), ('sh:9', .8, .85), ('bs:swish_2', 1.2, 1), ('bs:swish_4', 1.25, .95))]
    R['slash'] = [mix([L('sw:' + a, .8, early=.03, rate=.88, dur=.45), L('sh:' + b, .5, 0, rate=1), L('hp:' + c, .55, dur=.25)], .1, 1.4, -15) for a, b, c in (('sword.2', '4', '12'), ('sword.3', '9', '18'), ('sword.4', '7', '13'), ('sword.7', '3', '11'), ('sword.8', '9', '15'))]
    R['block'] = [mix([L('im:' + a, 1, early=.01, dur=.35), L('sw:sword_clash.' + b, .45, early=.005, dur=.4), sub(170, 80, .12, .35)], .1, 1.3, -15.5) for a, b in (('2', '2'), ('7', '4'), ('3', '3'), ('1', '6'))]
    R['guardbreak'] = [mix([L('br:glass_breaking_03', .5, rate=.8), L('a:slam_01', .9), L('im:4', .8, early=.01), sub(150, 40, .35, .8)], .18, 1.6, -12.5)]
    R['guard'] = [mix([L('a:paper_0%d' % i, .8, early=.05, dur=.25), L('st:0%d' % i, .5)], .03, 1, -24) for i in (1, 2, 4)]
    R['step'] = [mix([L('st:%02d' % i, 1, hi=2600), L('b:footstep_0%d' % (1 + i % 2), .3, early=.03, dur=.15)], .04, 1, -21) for i in (1, 3, 5, 9, 11, 18)]
    R['bigstep'] = [mix([L('a:slam_02', .7, rate=r), L('a:metal_08', .5, rate=r * .9), sub(80, 30, .55, 1.1), L(':muffled-distant-explosion/nenadsimic__muffled distant explosion.ogg', .8, dur=.8, rate=r)], .22, 1.6, -12) for r in (.7, .62, .78)]
    R['land'] = [mix([L(a, .9, hi=2500, dur=.3), L('st:' + b, .5), sub(95, 45, .14, .5)], .06, 1.2, -18) for a, b in (('a:slam_03', '10'), ('b:door_03', '11'), ('b:wood_hit_02', '25'))]
    R['jump'] = [mix([L('sh:' + a, .9, 0, rate=1.05), L('b:air_03', .3, 0, rate=r), L('st:0' + str(i), .3)], .05, 1.1, -20) for a, r, i in (('9', .8, 2), ('7', .72, 6))]
    R['hurt'] = [mix([L('el:spark', .8, early=.01, rate=r), L('br:metal_falling_0' + m, .4, rate=.9), L('b:metal_05', .2)], .08, 1.3, -18) for r, m in ((1, '3'), (.85, '5'), (1.15, '4'))]  # the suit gives off sparks
    R['ko'] = [mix([L('hp:' + h, .9, dur=.5), L('bg:' + b, .8, dur=.9), L('a:slam_03', .5, at=.42, hi=1500), sub(130, 34, .5, .8)], .2, 1.7, -13) for h, b in (('20', 'bang_07'), ('21', 'bang_01'), ('36', 'bang_09'))]
    # --- fire, lightning, explosions ---
    CH, MU = ':chunky-explosion/Chunky Explosion.mp3', ':muffled-distant-explosion/nenadsimic__muffled distant explosion.ogg'
    R['boom'] = [mix([L('bg:' + b, .8), L(CH, .8, rate=r, dur=2.0, fout=1.2), L(MU, .7, dur=1.1, fout=.5), sub(110, 28, .7, .7)], .16, 2, -11) for b, r in (('cannon_01', 1), ('bang_03', .9), ('bang_02', 1.12), ('fw_06', .82))]
    R['fire'] = [mix([L('fs:' + a, 1, t0, t1, fout=.4, fin=.01), sub(90, 45, .4, .3)], .1, 1.4, -14) for a, t0, t1 in (('1', 0, 1.1), ('3', 0, 1.5), ('16', 0, 1.4), ('12', 1.72, 2.9))]
    E2 = 'sp:electricspell2'
    R['zap'] = [mix([L(E2, 1, a, a + 1.3, early=.02, fout=.7, dur=1.1), L('el:spark', .6, early=.01, rate=r), L('sp:electricspell', .35, s, s + .5, fout=.3), sub(140, 40, .3, .6)], .14, 1.9, -13) for a, r, s in ((3.2, 1, .5), (9.0, .8, 7.8), (12.1, 1.2, 11.5), (16.5, .9, 13.2))]
    TH, T1 = ':rain-long-thunder/rain-thunder.ogg', 'b:thunder_01'
    R['thunder'] = [mix([L(TH, 1, 21.2, 27.5, fout=3.5, hi=4500), sub(60, 28, 1.6, .5, .05)], .15, 1.7, -14), mix([L(T1, 1, .6, 4.6, fout=2), L(E2, .3, 9.0, 10.2, hi=2500, fout=.6), sub(60, 26, 1.4, .5, .1)], .2, 1.5, -15), mix([L(T1, 1, 0, 4.6, rate=.78, fout=2, fin=.3)], .3, 1.3, -17)]
    R['quake'] = [mix([L(MU, 1, dur=1.6, fout=.8), L('a:slam_03', .8, rate=.7), L('br:rock_falling_0' + a, .4, at=.08), L('br:rock_breaking_01', .35, at=.02, rate=.75), sub(90, 26, .9, 1)], .2, 2, -11) for a in ('1', '3')]
    R['tornado'] = [mix([L('fs:15', 1, 0, 2.9, lo=160, fout=1, fin=.08), L('sh:9', .5, 0, at=.1, rate=.5), L('sh:9', .5, 0, at=.45, rate=.55), L('b:air_01', .22, 0, rate=.8, fout=.8)], .15, 1.3, -15)]
    R['arrow'] = [mix([L('bs:Bow', .9), L('b:air_02', .3, rate=1.1, dur=.6, fout=.4), L('mg:magical_4_1', .25, .2, 1.4, fout=.8)], .12, 1.2, -17)]
    # --- the power of the rangers ---
    TP = 'sp:teleport'
    R['morph'] = [mix([L(TP, .9, a, b, fin=.03, fout=.5), L(E2, .7, 12.1, 13.3, early=.01, fout=.6, dur=.9), L('mg:magical_3_1', .5, 0, 1.8, rate=1, fout=.8), L('fs:20', .35, 0, 1.4, fout=.8, at=.05), sub(130, 36, .6, .9)], .2, 1.6, -13) for a, b in ((4.9, 7.3), (2.75, 4.3))]
    R['special'] = [mix([L('fs:' + a, .9, 0, 1.6, fout=.7), L(':teleport-spell/teleport.wav', .6, 0, fout=.4), L('mg:magical_1', .3, 0, fout=.5), sub(60, 120, .5, .5)], .16, 1.5, -13.5) for a in ('3', '17')]
    DD = ':doomsday-laser-cannon-sound-effect/doomsday_laser_cannon_midium_.wav'
    R['super'] = [mix([L(CH, .55, at=.0, dur=.8, rate=1.3, rev=True, fin=.3, fout=.03), L(DD, 1, 4.95, 8.4, at=.42, fout=1.8), L(E2, .5, 9.0, 10.3, early=.01, at=.45, fout=.7), L('fs:20', .5, 0, 1.4, at=.45, fout=.6), L('mg:magical_3_1', .4, 0, at=.3, fout=.8), sub(120, 27, 1.1, .8, .43)], .22, 1.8, -11.5)]
    R['shout'] = [mix([L('a:gong_01', .4, rate=.55, fout=.8), L(MU, .9, dur=1.6, fout=.8), L('bg:cannon_04', .6, rate=.8), L(TP, .5, 4.9, 7.0, fout=.8), sub(100, 30, .9, .9)], .28, 1.7, -12.5)]
    R['warp'] = [mix([L(':teleport-spell/teleport.wav', .9, 0, 1.2, rate=1.15, fout=.5), L('sf:teleport_01', .35, 0, at=.05), L('el:spark', .2, at=.18)], .14, 1.2, -16), mix([L(':teleport-spell/teleport.wav', .9, 0, 1.2, rate=1.3, fout=.4), L('sf:teleport_01', .35, 0, at=.02, rate=1.2)], .14, 1.2, -16)]
    R['roar'] = [mix([L(':cc0-deep-monster-roar/monster_roar.wav', 1, .15, 3.6, rate=r, fout=1.5), L('cr:monster_07', .4, rate=.8), L('cr:monster_04', .4, rate=.9, at=.15)], .22, 1.8, -12.5) for r in (1.15, 1.35)]
    R['bossko'] = [mix([L(CH, 1, rate=.7, dur=4, fout=2.5), L('bg:cannon_01', .7), L('bg:bang_03', .6, at=.55, rate=.8), L('bg:bang_09', .5, at=1.05, rate=.75), L(':cc0-deep-monster-roar/monster_roar.wav', .5, .15, 4, at=.1, fout=2), L(E2, .4, 9, 10.3, early=.01, fout=.7), sub(100, 24, 1.8, 1)], .25, 2, -11)]
    # --- things and menus ---
    R['break'] = [mix([L('br:wood_breaking_03', .8), L('br:' + a, .7), L('b:wood_03', .5), sub(120, 55, .15, .5)], .1, 1.5, -14.5) for a in ('falling_01', 'falling_05', 'breaking_01')]
    R['pickup'] = [mix([L('sp:healing', .9, 11.55, 12.75, rate=1.25, fin=.01, fout=.4), L('a:bell_01', .15, rate=.8, dur=.6)], .14, 1.1, -18)]
    R['power'] = [mix([L('mg:magical_1', .9, 0, fout=.6), L(TP, .35, 2.75, 4.0, fout=.6), sub(70, 110, .4, .35)], .16, 1.2, -17)]
    R['coin'] = [mix([L('a:bell_02', .7, rate=.75), L('a:bell_01', .6, rate=.95, at=.06, dur=.8, fout=.6)], .1, 1, -20)]
    R['select'] = [mix([L('b:switch_02', .8, hi=5000), L('sf:beep_01', .25, rate=1.1, dur=.12, fout=.08)], .04, 1, -22)]
    R['confirm'] = [mix([L('b:switch_01', .6), L('sf:beep_02', .4, rate=.95), L('a:slam_04', .5, hi=900), L('mg:magical_4_1', .3, .1, .9, fout=.5)], .12, 1.2, -18)]
    R['back'] = [mix([L('b:switch_01', .7, rate=.75, hi=4000), L('sf:terminal_06', .3, rate=.62)], .06, 1, -21)]
    R['pause'] = [mix([L('a:door_close_04', .8, hi=1800), L('b:switch_02', .4, rate=.8), sub(110, 50, .2, .5)], .16, 1.2, -18)]
    R['go'] = [mix([L('sh:9', .6, 0, rate=.6), L('bg:cannon_04', .45, at=.1, rate=.9), L('mg:magical_1', .5, 0, at=.08, fout=.6), sub(110, 40, .4, .6, .1)], .18, 1.3, -15.5)]
    return R


def loop(layers, sec, xf=1.5, level=-26.):
    """A bed that goes round without a seam: its end fades into its beginning, with a bit more on both sides for the mp3."""
    n, m = int(sec * SR), int(xf * SR); y = np.zeros((n, 2))
    for key, g, t0, dur, lo, hi in layers:
        x = src(key, 2)[int(t0 * SR):int((t0 + dur) * SR)]
        if lo or hi: x = band(x, lo, hi)
        x = x / (np.sqrt((x ** 2).mean()) + 1e-9)
        k = min(m, len(x) // 4); w = np.sin(np.linspace(0, np.pi / 2, k))[:, None]
        body = x[:len(x) - k].copy(); body[:k] = body[:k] * w + x[len(x) - k:] * w[::-1]  # seamless itself, whatever its length
        r = np.tile(body, (int(np.ceil((n + m) / len(body))), 1))[:n + m].copy()
        w = np.sin(np.linspace(0, np.pi / 2, m))[:, None]; r[:m] = r[:m] * w + r[n:n + m] * w[::-1]
        y += g * r[:n]
    y *= 10 ** (level / 20) / np.sqrt((y ** 2).mean())
    y = .9 * np.tanh(y / .9)
    e = int(.2 * SR); return np.concatenate([y[-e:], y, y[:e]]), .1, .1 + sec


def loops():
    CW = ':scifi-city-ambient-loop/busy_cyberworld.ogg'
    return {
        'cidade': lambda: loop([(':high-traffic-road-sounds/gatve Varniu_2.ogg', 1, 36, 20, 60, 5000), (CW, .35, 2, 20, 120, 0), (':crickets-ambient-noise-loopable/crickets-oneloop.mp3', .1, 0, 20, 0, 6500)], 18),
        'vento': lambda: loop([(':wind-whoosh-loop/wind woosh loop.ogg', 1, 0, 5.9, 60, 0), ('fs:22', .25, 0, 11.5, 200, 2500)], 16),
        'chuva': lambda: loop([(':amb-rain-loop-1/amb_rain_loop_1.ogg', 1, 10, 22, 0, 0), ('b:loop_water_02', .3, 0, 8.7, 200, 4000), (':rain-long-thunder/rain-thunder.ogg', .5, 2, 17, 90, 0)], 18),
        'fogo': lambda: loop([('fs:22', 1, .2, 11.4, 45, 0), ('fs:23', .6, .2, 13.5, 250, 0), (':fire-crackling/fire-1.ogg', .4, 0, 3.55, 60, 0)], 16),
        'fabrica': lambda: loop([('b:loop_machine_01', 1, 0, 7.5, 45, 0), ('lp:machine_06', .3, 0, 3.1, 90, 3500), ('b:loop_machine_04', .25, 0, 4.5, 60, 2500), (':loopable-dungeon-ambience/dungeon_ambient_1.ogg', .4, 30, 17, 60, 0)], 16),
        'tecno': lambda: loop([(CW, .8, 4, 20, 60, 0), (':seamless-energy-emission-loop/movingshield_sound.ogg', .6, 0, 5.2, 40, 0), ('sf:loop_ambient_01', .5, 0, 6.2, 60, 0), (':loopable-dungeon-ambience/dungeon_ambient_1.ogg', .4, 40, 20, 60, 0)], 18),
        'parque': lambda: loop([(':park-ambiences/ambience_preview.ogg', 1, 6, 28, 220, 0), (':wind-whoosh-loop/wind woosh loop.ogg', .3, 0, 5.9, 60, 0)], 24),
        'estudio': lambda: loop([(':sci-fi-ambience-sfx/SFX SCI FI Hum.mp3', .5, 0, 15, 45, 0), ('b:loop_machine_01', .5, 0, 7.5, 60, 0), (CW, .35, 6, 16, 250, 0)], 14),
    }


def mp3(x, kbps):
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, 'x.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '%dk' % kbps, '-map_metadata', '-1', f], input=x.astype(np.float32).tobytes(), check=True)
        return open(f, 'rb').read()


def main():
    os.makedirs(OUT, exist_ok=True)
    b64 = lambda b: base64.b64encode(b).decode()
    head = '// GENERATED by tools/make_sfx.py. Do not edit by hand. Sounds: art/sfx/CREDITOS.md\n'
    if not ONLY or 'efeitos' in ONLY:
        R = recipes(); D = {k: [b64(mp3(x, 80)) for x in v] for k, v in R.items()}
        with open(os.path.join(OUT, 'efeitos.js'), 'w', newline='\n') as f: f.write(head + 'G.SFX.efeitos = ' + json.dumps(D, indent=0) + ';\n')
        for k, v in R.items(): print('%-10s %d  %s' % (k, len(v), ' '.join('%.2fs/%.2f' % (len(x) / SR, np.abs(x).max()) for x in v)))
    for k, fn in loops().items():
        if ONLY and k not in ONLY: continue
        x, a, b = fn()
        with open(os.path.join(OUT, k + '.js'), 'w', newline='\n') as f: f.write(head + 'G.SFX.%s = ' % k + json.dumps({'a': a, 'b': round(b, 4), 'd': b64(mp3(x, 96))}) + ';\n')
        print('%-10s %.1fs' % (k, b - a))


if __name__ == '__main__': main()
