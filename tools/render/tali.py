# Tali in three dimensions: a tiny smooth chihuahua, white with black patches, bat ears. In layers, like Lucky.
#   Blender -b -P tali.py -- <out dir> [all|layers|<layer>] [px per unit] [samples] [fur amount 0..1]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
argv = sys.argv[sys.argv.index('--') + 1:]
OUT, WHAT = argv[0], argv[1] if len(argv) > 1 else 'all'
PX, SPP, AMT = float(argv[2]) if len(argv) > 2 else 2.0, int(argv[3]) if len(argv) > 3 else 48, float(argv[4]) if len(argv) > 4 else 0.35
os.makedirs(OUT, exist_ok=True)
WHITE, CREAM, BLACK, BROWN, PINK = map(srgb, ['#FFFBF4', '#F6E6D2', '#221C1F', '#6A3F27', '#F2A3A0'])
def sheet(co): return co.x * SHEET + 100, 202 - co.z * SHEET, co.y * SHEET
def ell(x, y, cx, cy, rx, ry): return math.hypot((x - cx) / rx, (y - cy) / ry)
sc = reset(); sheet_camera(sc, PX); studio(sc, key=470, fill=270)
parts = {}
def nz(co, k=2.2, a=0.14): return noise.noise(co * k) * a

# ---- the head: an apple dome, a small muzzle ----
head = blob('head', [
    (P(100, 84, 2), (R(39), R(38), R(33))), (P(100, 100, -4), (R(36), R(32), R(24))),
    (P(74, 108, -10), (R(15), R(18), R(13))), (P(126, 108, -10), (R(15), R(18), R(13))),
    (P(100, 113, -34), (R(14), R(18), R(10))), (P(100, 109, -46), (R(10), R(9), R(8))), (P(100, 122, -34), (R(10), R(12), R(5))),
], res=0.045)
smooth(head, 5)
def patch(x, y, co): return min(ell(x, y, 125, 84, 25, 28), ell(x, y, 140, 100, 12, 16)) + nz(co)
def head_col(co):
    x, y, d = sheet(co)
    c = mix(WHITE, CREAM, sstep(40, 62, abs(x - 100)) * .5)
    c = mix(c, BLACK, sstep(1.04, 0.92, patch(x, y, co)) * (d < 25))
    c = mix(c, WHITE, sstep(1.1, 0.8, ell(x, y, 100, 112, 17, 14) + nz(co)) * (d < 0))
    c = mix(c, WHITE, sstep(1.0, 0.7, ell(x, y, 99, 84, 6.5, 30)) * (d < 0))
    c = mix(c, BROWN, sstep(1.0, 0.6, ell(x, y, 121, 73, 5, 4)) * (d < 0) * 0.9)   # the brow dot of a tricolour face
    c = mix(c, BLACK, sstep(1.0, 0.7, ell(x, y, 88, 62, 6, 5) + nz(co)))
    return c
paint(head, head_col)
def head_len(co, n):
    x, y, d = sheet(co); eye = min(ell(x, y, 81, 95, 14, 13), ell(x, y, 119, 95, 14, 13))
    return (0.55 + 0.6 * sstep(.8, 1.2, ell(x, y, 100, 94, 42, 36))) * (0.3 + .7 * sstep(.8, 1.5, eye if d < 0 else 2)) * (0.45 + .55 * sstep(.8, 1.6, ell(x, y, 100, 112, 15, 12) if d < 0 else 2))
weigh(head, 'len', head_len)
fur(head, length=4.2, count=int(9000 * AMT) + 1500, kids=int(110 * AMT) + 20, comb=(0, .2, -.75), clump=.08, rough=.015, len_group='len', seed=3, thick=.5)
parts['head'] = [head]

def ear(name, side, dark):
    me = bpy.data.meshes.new(name); NU, NV = 24, 12; vs, fs = [], []
    for i in range(NU + 1):
        u = i / NU
        w = (15.5 * (1 - u) ** .62 + 1.2) * (1 + .22 * math.sin(math.pi * u))
        cx, cy = 71 - 17 * u - 3 * u * u, 74 - 60 * u
        for j in range(NV + 1):
            v = j / NV * 2 - 1; x = cx + v * w
            vs.append(P(x if side < 0 else 200 - x, cy + 5 * v * (1 - u), 4 - 8 * (1 - v * v) * -1 * (1 - .5 * u) - 6 * v * v))
    for i in range(NU):
        for j in range(NV):
            a = i * (NV + 1) + j; f = [a, a + 1, a + NV + 2, a + NV + 1]; fs.append(f if side < 0 else f[::-1])
    me.from_pydata(vs, [], fs); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    a1 = o.modifiers.new('t', 'SOLIDIFY'); a1.thickness = R(2.6); a1.offset = 0
    a2 = o.modifiers.new('sub', 'SUBSURF'); a2.levels = a2.render_levels = 1
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    for k in ('t', 'sub'): bpy.ops.object.modifier_apply(modifier=k)
    o.select_set(False)
    for p in o.data.polygons: p.use_smooth = True
    def uv(co):
        x, y, d = sheet(co); x = x if side < 0 else 200 - x; u = max(0, min(1, (74 - y) / 60))
        return u, (x - (71 - 17 * u - 3 * u * u)) / ((15.5 * (1 - u) ** .62 + 1.2) * (1 + .22 * math.sin(math.pi * u)))
    def inner(co):
        u, v = uv(co); return sstep(.82, .5, abs(v)) * sstep(.97, .82, u)
    paint(o, lambda co: mix(BLACK if dark else WHITE, mix(PINK, CREAM, .25), inner(co) * .92))
    weigh(o, 'len', lambda co, n: (1 - .8 * inner(co)) * (.6 + .5 * sstep(.6, 1, abs(uv(co)[1]))))
    fur(o, length=4.2, count=int(3600 * AMT) + 700, kids=int(90 * AMT) + 20, comb=(side * -.1, 0, .9), clump=.1, rough=.02, len_group='len', seed=11 + side, thick=.5)
    return o
parts['ear-l'] = [ear('earL', -1, True)]; parts['ear-r'] = [ear('earR', 1, False)]

# ---- sitting: a small chest, haunches, four thin paws, a sickle tail ----
body = blob('body', [
    (P(100, 150, 6), (R(27), R(30), R(26))), (P(100, 168, 10), (R(33), R(36), R(24))), (P(100, 142, -16), (R(18), R(13), R(17))),
    (P(75, 176, -2), (R(15), R(24), R(17))), (P(125, 176, -2), (R(15), R(24), R(17))),
], res=0.05)
smooth(body, 5)
def body_col(co):
    x, y, d = sheet(co); c = mix(WHITE, CREAM, sstep(150, 190, y) * .35)
    c = mix(c, BLACK, sstep(1.05, .9, ell(x, y, 124, 157, 15, 15) + nz(co))); return mix(c, BLACK, sstep(1.05, .85, ell(x, y, 76, 172, 6.5, 6) + nz(co)))
paint(body, body_col)
fur(body, length=5.2, count=int(8000 * AMT) + 1400, kids=int(110 * AMT) + 20, comb=(0, .05, -.95), clump=.1, rough=.02, seed=21, thick=.5)
legs = []
for i, (cx, d, top) in enumerate(((90, -26, 158), (110, -26, 158), (72, -30, 192), (128, -30, 192))):
    front = i < 2
    l = blob(f'leg{i}', ([(P(cx, top, d), (R(7), R(8), R(14))), (P(cx, 178, d - 1), (R(6), R(6.5), R(16)))] if front else []) +
             [(P(cx + k * 4.6, 197 - (1 - abs(k)) * .6, d - 9), (R(4.4), R(7.5), R(4.6))) for k in (-1, 0, 1)] + [(P(cx, 196, d), (R(8), R(12), R(5)))], res=0.04)
    smooth(l, 2); paint(l, lambda co: mix(WHITE, CREAM, .1))
    fur(l, length=2.8, count=int(2200 * AMT) + 500, kids=int(80 * AMT) + 18, comb=(0, -.2, -.9), clump=.08, rough=.015, seed=31 + i, thick=.5); legs.append(l)
parts['body'] = [body]; parts['legs'] = legs
tail = blob('tail', [(P(136 + 22 * math.sin(t * 1.7), 176 - 58 * t, 26 - 10 * t), (R(6.5 - 2 * t), R(6.5 - 2 * t), R(8))) for t in [i / 9 for i in range(10)]], res=0.04)
paint(tail, lambda co: mix(WHITE, BLACK, sstep(132, 124, sheet(co)[1])))
fur(tail, length=5.5, count=int(1800 * AMT) + 400, kids=int(90 * AMT) + 20, comb=(.15, 0, .8), clump=.18, rough=.03, seed=51, thick=.5)
parts['tail'] = [tail]

every = [o for l in parts.values() for o in l]
if WHAT == 'all': layer(sc, f'{OUT}/all.png', every, every, SPP)
else:
    import json; places = {}
    for k in (parts if WHAT == 'layers' else WHAT.split(',')):
        layer(sc, f'{OUT}/{k}.png', parts[k], every, SPP); cut(f'{OUT}/{k}.png', k, OUT, places, PX)
    json.dump(places, open(f'{OUT}/places-{WHAT.replace(",", "_")}.json', 'w'))
