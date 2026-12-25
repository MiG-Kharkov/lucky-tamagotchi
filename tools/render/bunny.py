# Lucky in three dimensions: a ginger lop. Rendered in layers (tail, body, head, ears, paws) that fall on the places
# the game's drawing had them, so everything he wears and every move he makes still fits.
#   Blender -b -P bunny.py -- <out dir> [all|<layer>] [px per unit] [samples] [fur amount 0..1]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, WHAT = argv[0], argv[1] if len(argv) > 1 else 'all'
PX, SPP, AMT = float(argv[2]) if len(argv) > 2 else 2.0, int(argv[3]) if len(argv) > 3 else 48, float(argv[4]) if len(argv) > 4 else 0.35
os.makedirs(OUT, exist_ok=True)

GINGER, DEEP, GOLD, CREAM, WHITE, PINK = map(srgb, ['#DB8238', '#B65F24', '#EFAE62', '#FCE6CB', '#FFF9F1', '#F2A3A0'])
def sheet(co): return co.x * SHEET + 100, 202 - co.z * SHEET, co.y * SHEET   # x, y, depth on the sheet
def ell(x, y, cx, cy, rx, ry): return math.hypot((x - cx) / rx, (y - cy) / ry)

sc = reset(); sheet_camera(sc, PX); studio(sc)
parts = {}

# ---- the head ----
head = blob('head', [
    (P(100, 86, 2), (R(47), R(45), R(40))),
    (P(100, 66, 2), (R(36), R(34), R(24))),
    (P(70, 103, -12), (R(25), R(26), R(21))), (P(130, 103, -12), (R(25), R(26), R(21))),
    (P(100, 107, -34), (R(20), R(18), R(14))),
    (P(91, 111, -44), (R(11), R(10), R(9))), (P(109, 111, -44), (R(11), R(10), R(9))),
    (P(100, 121, -34), (R(12), R(12), R(7))),
], res=0.05)
smooth(head, 6)
def head_col(co):
    x, y, d = sheet(co)
    n = noise.noise(co * 2.2) * 0.12
    c = mix(GINGER, DEEP, sstep(70, 48, y) * 0.55)
    c = mix(c, GOLD, sstep(1.25, 0.6, ell(x, y, 100, 74, 30, 26) + n) * 0.6)           # the forehead catches gold
    eye = min(ell(x, y, 79, 90, 15, 14), ell(x, y, 121, 90, 15, 14))
    c = mix(c, CREAM, sstep(1.22, 0.95, eye + n) * 0.7)                              # pale rings round the eyes
    c = mix(c, WHITE, sstep(1.2, 0.8, ell(x, y, 100, 112, 23, 14) + n) * (d < 0))      # the muzzle
    c = mix(c, WHITE, sstep(1.0, 0.45, ell(x, y, 100, 92, 6, 22) + n) * 0.85 * (d < 0))
    c = mix(c, CREAM, sstep(116, 128, y) * 0.8)
    return c
paint(head, head_col)
def head_len(co, n):
    x, y, d = sheet(co)
    l = 0.62 + 0.5 * sstep(0.7, 1.15, ell(x, y, 100, 92, 52, 42))                      # longer at the cheeks' edge
    l *= 0.28 + 0.72 * sstep(0.7, 1.7, ell(x, y, 100, 106, 24, 17) if d < 0 else 2)    # velvet on the muzzle
    eye = min(ell(x, y, 79, 90, 14, 13), ell(x, y, 121, 90, 14, 13))
    return l * (0.35 + 0.65 * sstep(0.8, 1.5, eye if d < 0 else 2))
weigh(head, 'len', head_len)
fur(head, length=7, count=int(9000 * AMT) + 1500, kids=int(110 * AMT) + 20, comb=(0, 0.15, -0.55), clump=0.12, rough=0.02, len_group='len', seed=3)
# the tuft between the ears
tuft = blob('tuft', [(P(100, 50, -6), (R(15), R(12), R(7)))], res=0.05)
paint(tuft, lambda co: mix(GOLD, GINGER, noise.noise(co * 3) + 0.5))
fur(tuft, length=11, count=int(900 * AMT) + 150, kids=int(90 * AMT) + 20, comb=(0, -0.5, 0.35), clump=0.75, rough=0.05, seed=5)
parts['head'] = [head, tuft]

# ---- the ears: long soft leaves that hang from the crown, open a little to the front ----
def ear(name, side):
    me = bpy.data.meshes.new(name); NU, NV = 26, 12; vs, fs = [], []
    for i in range(NU + 1):
        u = i / NU
        w = (7.5 + 12.5 * math.sin(math.pi * min(1, 0.13 + u * 0.80)) ** 0.8) * (1 if u < .88 else max(.12, 1 - ((u - .88) / .12) ** 2)) * (.55 + .45 * sstep(0, .22, u))
        cx = 61 - 19 * math.sin(min(1, u * 1.9) * math.pi / 2) - 1.5 * u + 5 * max(0, u - .55)
        cy = 62 + 90 * u - 4 * (1 - u) ** 2
        dep = -2 - 12 * math.sin(u * math.pi * .75)
        for j in range(NV + 1):
            v = j / NV * 2 - 1
            x = cx + v * w; vs.append(P(200 - x if side > 0 else x, cy, dep - 6.5 * v * v - 3 * v))
    for i in range(NU):
        for j in range(NV):
            a = i * (NV + 1) + j; f = [a, a + 1, a + NV + 2, a + NV + 1]
            fs.append(f if side < 0 else f[::-1])
    me.from_pydata(vs, [], fs); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = R(4.5); m.offset = 0
    m2 = o.modifiers.new('sub', 'SUBSURF'); m2.levels = m2.render_levels = 1
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    for k in ('t', 'sub'): bpy.ops.object.modifier_apply(modifier=k)
    o.select_set(False)
    for p in o.data.polygons: p.use_smooth = True
    def axis(co):
        x, y, d = sheet(co); x = 200 - x if side > 0 else x
        u = (y - 60) / 90; cx = 61 - 19 * math.sin(min(1, max(0, u) * 1.9) * math.pi / 2) - 1.5 * u + 5 * max(0, u - .55)
        w = 7.5 + 12.5 * math.sin(math.pi * min(1, 0.13 + max(0, min(1, u)) * 0.80)) ** 0.8
        return u, (x - cx) / w
    def col(co):
        u, v = axis(co)
        c = mix(GINGER, DEEP, sstep(0.45, 1.0, u) * 0.75 + 0.1)
        inner = sstep(0.62, 0.2, abs(v)) * sstep(0.2, 0.42, u) * sstep(1.0, 0.8, u)
        return mix(c, mix(PINK, CREAM, 0.35), inner * 0.8)
    paint(o, col)
    def ln(co, n):
        u, v = axis(co)
        inner = sstep(0.62, 0.2, abs(v)) * sstep(0.2, 0.42, u) * sstep(1.0, 0.8, u)
        return (0.55 + 0.45 * sstep(0.5, 1.0, abs(v)) + 0.25 * sstep(.75, 1, u)) * (1 - 0.72 * inner)
    weigh(o, 'len', ln)
    fur(o, length=6, count=int(4200 * AMT) + 700, kids=int(90 * AMT) + 20, comb=(0, 0.1, -1.1), clump=0.3, rough=0.03, len_group='len', seed=11 + side)
    return o
parts['ear-l'] = [ear('earL', -1)]; parts['ear-r'] = [ear('earR', 1)]

# ---- the body: a pear with a ruff, round haunches, big hind feet ----
body = blob('body', [
    (P(100, 150, 8), (R(44), R(42), R(40))),
    (P(100, 168, 4), (R(49), R(44), R(29))),
    (P(100, 137, -22), (R(27), R(18), R(17))),
    (P(100, 164, -26), (R(27), R(20), R(25))),
    (P(62, 174, -10), (R(24), R(30), R(23))), (P(138, 174, -10), (R(24), R(30), R(23))),
], res=0.055)
smooth(body, 6)
def body_col(co):
    x, y, d = sheet(co); n = noise.noise(co * 2.0) * 0.16
    c = mix(GINGER, GOLD, sstep(150, 125, y) * 0.35)
    c = mix(c, DEEP, sstep(35, 58, abs(x - 100)) * sstep(135, 175, y) * 0.45)
    c = mix(c, CREAM, sstep(1.25, 0.8, ell(x, y, 100, 163, 31, 33) + n) * (d < 4))
    c = mix(c, WHITE, sstep(1.1, 0.6, ell(x, y, 100, 142, 24, 18) + n) * (d < 4))
    return c
paint(body, body_col)
weigh(body, 'len', lambda co, n: 0.72 + 0.4 * sstep(1.2, 0.5, ell(*sheet(co)[:2], 100, 140, 26, 18)) * (sheet(co)[2] < 0))
fur(body, length=8.5, count=int(10000 * AMT) + 1700, kids=int(110 * AMT) + 20, comb=(0, 0.05, -0.85), clump=0.16, rough=0.025, len_group='len', seed=21)
feet = []
for i, cx in enumerate((62, 138)):
    f = blob(f'foot{i}', [(P(cx, 192, -30), (R(16), R(25), R(9)))] + [(P(cx + k * 9.5, 192.5 - (1 - abs(k)) * 1.2, -52), (R(7.4), R(10), R(8.6))) for k in (-1, 0, 1)], res=0.045)
    smooth(f, 3)
    paint(f, lambda co: WHITE)
    fur(f, length=4, count=int(2600 * AMT) + 500, kids=int(80 * AMT) + 18, comb=(0, -0.9, 0.1), clump=0.06, rough=0.012, seed=31 + i)
    feet.append(f)
parts['body'] = [body]; parts['feet'] = feet

# ---- the front paws, held together before him ----
for i, (cx, nm) in enumerate(((84, 'paw-l'), (116, 'paw-r'))):
    a = blob(nm, [(P(cx, 164, -40), (R(9), R(10), R(12))), (P(cx, 174, -46), (R(9), R(11), R(10))), (P(cx, 181, -50), (R(10), R(12), R(7)))], res=0.045)
    smooth(a, 3)
    paint(a, lambda co: mix(GOLD, WHITE, sstep(158, 170, sheet(co)[1])))
    fur(a, length=4, count=int(2000 * AMT) + 400, kids=int(80 * AMT) + 18, comb=(0, -0.2, -0.9), clump=0.08, rough=0.012, seed=41 + i)
    parts[nm] = [a]
tail = blob('tail', [(P(156, 176, 34), (R(12), R(12), R(12)))], res=0.05)
paint(tail, lambda co: WHITE); fur(tail, length=11, count=int(1500 * AMT) + 300, kids=int(100 * AMT) + 20, comb=(0.25, 0, 0.1), clump=0.45, rough=0.06, seed=51)
parts['tail'] = [tail]

every = [o for l in parts.values() for o in l]
for o in every:
    for m in o.data.materials: pass
if WHAT == 'all':
    layer(sc, f'{OUT}/all.png', every, every, SPP)
else:
    import json
    places = {}
    for k in (parts if WHAT == 'layers' else WHAT.split(',')):
        layer(sc, f'{OUT}/{k}.png', parts[k], every, SPP)
        cut(f'{OUT}/{k}.png', k, OUT, places, PX, fade_top=15 if k.startswith('ear') else 0)
    json.dump(places, open(f'{OUT}/places-{WHAT.replace(",", "_")}.json', 'w'))
