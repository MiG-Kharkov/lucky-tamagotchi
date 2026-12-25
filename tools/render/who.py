# The bunnies of "Who's who?": 4 furs × 2 kinds of ears × 3 marks, and three things to put on them, all on one canvas.
#   Blender -b -P who.py -- <out dir> <names or all> [scale 2] [samples 48]
# The canvas is the characters' sheet (kit.py) from x 0…200, y -30…210, written as 300×360 webp.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import icons as I, numpy as np
argv = sys.argv[sys.argv.index('--') + 1:]; OUT, WHAT = argv[0], argv[1] if len(argv) > 1 else 'all'
K, SPP, Q = int(argv[2]) if len(argv) > 2 else 2, int(argv[3]) if len(argv) > 3 else 48, 84
os.makedirs(OUT, exist_ok=True); W, H = 300, 360
def sheet(co): return co.x * SHEET + 100, 202 - co.z * SHEET, co.y * SHEET
def ell(x, y, cx, cy, rx, ry): return math.hypot((x - cx) / rx, (y - cy) / ry)

sc = reset(); studio(sc); cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 240 / SHEET; cam.location = P(100, 90, -900); cam.rotation_euler = (math.pi / 2, 0, 0); sc.render.resolution_x, sc.render.resolution_y = W * K, H * K; sc.cycles.samples = SPP

# base, its shade at the edges, light parts, spots, the stripe
FURS = {k: tuple(srgb(c) for c in v) for k, v in {
    'ginger': ('#E2873A', '#A9541C', '#FCE3C4', '#8A3B10', '#FFF8EC'), 'white': ('#FFFEFC', '#BDB4CC', '#FFFFFF', '#665B6E', '#8F84A2'),
    'grey': ('#9196A4', '#5F6373', '#D5D8E1', '#3B3E4A', '#FFFFFF'), 'brown': ('#5F3E2C', '#38241A', '#C2A084', '#EFD6B8', '#FFF5E6')}.items()}
PINK = srgb('#F29AA0')
def tint(o, fn):   # a new coat: fn(point, how far it turns away from us 0…1) -> colour
    me = o.data; a = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); cols = [fn(v.co, 1 - max(0, -v.normal.y)) for v in me.vertices]
    a.data.foreach_set('color', np.array([(*cols[l.vertex_index], 1) for l in me.loops], np.float32).ravel().clip(0, 1)); me.color_attributes.active_color = a; me.color_attributes.render_color_index = 0; me.update()

head = blob('head', [(P(100, 88, 2), (R(47), R(44), R(40))), (P(100, 68, 2), (R(37), R(33), R(24))), (P(69, 104, -10), (R(24), R(25), R(21))), (P(131, 104, -10), (R(24), R(25), R(21))), (P(100, 108, -34), (R(19), R(16), R(13))), (P(91, 111, -42), (R(11), R(9.5), R(9))), (P(109, 111, -42), (R(11), R(9.5), R(9))), (P(100, 120, -33), (R(11), R(10), R(7)))], res=.055); smooth(head, 6)
def head_len(co, n):
    x, y, d = sheet(co); e = min(ell(x, y, 78, 89, 15, 15), ell(x, y, 122, 89, 15, 15)); return (.7 + .4 * sstep(.7, 1.15, ell(x, y, 100, 92, 52, 42))) * (.3 + .7 * sstep(.7, 1.6, ell(x, y, 100, 108, 23, 15) if d < 0 else 2)) * (.3 + .7 * sstep(.8, 1.4, e if d < 0 else 2))
body = blob('body', [(P(100, 152, 8), (R(42), R(40), R(38))), (P(100, 168, 4), (R(47), R(42), R(29))), (P(100, 164, -24), (R(27), R(22), R(24))), (P(64, 175, -10), (R(23), R(28), R(23))), (P(136, 175, -10), (R(23), R(28), R(23)))], res=.06); smooth(body, 6)
COATS = [(head, 5, 3600, 46, (0, .15, -.55), head_len, 3), (body, 6, 4000, 46, (0, .05, -.85), None, 21)]
limbs = []
for i, cx in enumerate((62, 138)): f = blob(f'foot{i}', [(P(cx, 192, -30), (R(16), R(22), R(9)))] + [(P(cx + k * 9.5, 193 - (1 - abs(k)) * 1.2, -50), (R(7.4), R(10), R(8.6))) for k in (-1, 0, 1)], res=.05); smooth(f, 3); limbs.append(f); COATS.append((f, 3.2, 1200, 34, (0, -.6, -.2), None, 31 + i))
for i, cx in enumerate((85, 115)): f = blob(f'paw{i}', [(P(cx, 166, -40), (R(9), R(10), R(12))), (P(cx, 174, -46), (R(9), R(11), R(10))), (P(cx, 181, -50), (R(10), R(12), R(7)))], res=.05); smooth(f, 3); limbs.append(f); COATS.append((f, 3.2, 900, 34, (0, -.2, -.9), None, 41 + i))

# an ear is a soft leaf along a line; u runs from its root to its tip, v across
UP = (lambda u: (73 - 9 * u - 4 * u * u, 58 - 80 * u, 4 + 2 * u), lambda u: 6 + 10.5 * max(0, math.sin(math.pi * min(1, .14 + u * .80))) ** .8)
LOP = (lambda u: (61 - 20 * math.sin(min(1, u * 1.9) * math.pi / 2) - 1.5 * u + 5 * max(0, u - .55), 62 + 84 * u - 4 * (1 - u) ** 2, -2 - 12 * math.sin(u * math.pi * .75)), lambda u: 7.5 + 12.5 * max(0, math.sin(math.pi * min(1, .13 + u * .80))) ** .8)
def ear(name, side, kind):
    line, wide = kind; NU, NV, vs, fs, uv = 26, 12, [], [], []; up = kind is UP
    for i in range(NU + 1):
        u = i / NU; w = wide(u) * (1 if u < .86 else max(.10, 1 - ((u - .86) / .14) ** 2) ** .6); cx, cy, d = line(u)
        for j in range(NV + 1): v = j / NV * 2 - 1; x = cx + v * w; vs.append(P(200 - x if side > 0 else x, cy, d + (-7 * v * v if up else -6.5 * v * v - 3 * v)))
    for i in range(NU):
        for j in range(NV): a = i * (NV + 1) + j; f = [a, a + 1, a + NV + 2, a + NV + 1]; fs.append(f if (side < 0) != up else f[::-1])
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = R(4.5); m.offset = 0; m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 1; I.apply(o)
    for p in o.data.polygons: p.use_smooth = True
    def inner(co):
        x, y, d = sheet(co); x = 200 - x if side > 0 else x; y0, y1 = line(0)[1], line(1)[1]; u = max(0, min(1, (y - y0) / (y1 - y0))); v = (x - line(u)[0]) / wide(u); return sstep(.66, .34, abs(v)) * sstep(.12, .3, u) * sstep(.98, .8, u), u
    o['side'] = side; COATS.append((o, 4.5, 1500, 40, (0, .05, .9 if up else -1.1), lambda co, n: 1 - .75 * inner(co)[0], 11 + side)); return o, inner
EARS = {'up': [ear('upL', -1, UP), ear('upR', 1, UP)], 'lop': [ear('lopL', -1, LOP), ear('lopR', 1, LOP)]}
for o, l, n, kids, comb, ln, seed in COATS:
    if ln: weigh(o, 'len', ln)
    tint(o, lambda co, e: (1, 1, 1)); fur(o, length=l, count=n, kids=kids, comb=comb, clump=.08, rough=.012, len_group='len' if ln else None, seed=seed, thick=.7)
bpy.context.view_layer.update()

# the face: the same on everybody
def on(x, y):   # the point of the head seen at the sheet's (x, y)
    p = P(x, y, -400); h, q, n, _ = head.ray_cast(p, Vector((0, 1, 0))); return q
dark, face = I.M('#120A0E', .22, 0, 0, emit=None), []; dark.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .25
for x in (78, 122):
    q = on(x, 89); face += [I.ball('eye', q + Vector((0, -.015, 0)), (R(12), R(6), R(13.2)), dark), I.ball('hl', q + Vector((-R(3.6), -R(6.0), R(5))), (R(3.8), R(1.5), R(4)), I.glow('#FFFFFF', 2)), I.ball('hl', q + Vector((R(4), -R(5.4), -R(5))), (R(1.9), R(1), R(1.9)), I.glow('#FFFFFF', 1.4))]
q = on(100, 104); face.append(I.ball('nose', q + Vector((0, -.05, 0)), (R(5.6), R(3.4), R(3.9)), I.M('#F27C93', .25, .8))); lip = I.M('#6E3B40', .6, 0, emit=None)
for k in (-1, 1): face.append(I.pipe('lip', [on(100, 109) + Vector((0, -.05, 0)), on(100 + k * 3, 113.5) + Vector((0, -.06, 0)), on(100 + k * 9, 113) + Vector((0, -.06, 0))], R(1.0), lip))

SPOTS = {'head': [(72, 62, 17, 14), (137, 108, 12, 12)], 'body': [(63, 160, 15, 13), (139, 172, 13, 16), (106, 148, 11, 8)]}
def coat(name, mark, ears):
    base, deep, light, spot, stripe = FURS[name]; nz = lambda co: noise.noise(co * 2.4) * .12
    def common(co, e, part):
        x, y, d = sheet(co); c = mix(base, deep, sstep(.35, .95, e) * .8)
        if part == 'head':
            c = mix(c, light, sstep(1.25, .85, ell(x, y, 100, 112, 21, 12) + nz(co)) * (d < 0) * .95); ey = min(ell(x, y, 78, 89, 16, 16.5), ell(x, y, 122, 89, 16, 16.5)); c = mix(c, light, sstep(1.2, .95, ey) * (d < 0) * .55); c = mix(c, PINK, sstep(1.1, .4, min(ell(x, y, 63, 109, 9, 7), ell(x, y, 137, 109, 9, 7))) * .35)
        if part == 'body': c = mix(c, light, sstep(1.2, .7, ell(x, y, 100, 172, 24, 22) + nz(co)) * (d < 0) * .45)
        if mark == 'spots' and d < 12:
            for sx, sy, rx, ry in SPOTS.get(part, []): c = mix(c, mix(spot, deep, sstep(.5, 1, e) * .25) if name != 'brown' else spot, sstep(1.06, .94, ell(x, y, sx, sy, rx, ry) + nz(co)))
        if mark == 'stripe':
            if part == 'head': c = mix(c, stripe, sstep(1.0, .8, abs(x - 100) / (6.2 + 5 * sstep(86, 52, y))) * sstep(108, 100, y) * (d < 6))
            if part == 'body': c = mix(c, stripe, sstep(9.4, 7.8, abs(y - 153 + ((x - 100) / 42) ** 2 * 5)))
        return c
    tint(head, lambda co, e: common(co, e, 'head')); tint(body, lambda co, e: common(co, e, 'body'))
    for o in limbs: tint(o, lambda co, e: mix(mix(base, light, .45), deep, sstep(.5, 1, e) * .5))
    for o, inner in EARS[ears]:
        def f(co, e):
            i, u = inner(co); c = mix(base, deep, sstep(.35, .95, e) * .7 + .12); return mix(mix(c, spot, sstep(.60, .70, u) * (mark == 'spots' and o['side'] < 0)), mix(PINK, light, .2), i * .85)
        tint(o, f)

# ---- what they put on ----
def bow_():
    m = I.M('#FF4F93', .32, .7); return [I.bow('bow', m, R(41), P(100, 140, -62), tails=False)]
def hat_():
    m, r = I.M('#7A4FE0', .4, .5), I.M('#FFD040', .3, .7); o = [I.lathe('brim', [(0, 0), (.86, 0), (1.0, .06), (1.02, .13), (.92, .12), (.6, .08), (0, .08)], m, 64, 4), I.lathe('crown', [(0, .05), (.60, .05), (.58, .6), (.66, 1.18), (.62, 1.24), (0, 1.25)], m, 64, 3), I.lathe('band', [(0, .08), (.625, .08), (.615, .32), (0, .32)], r, 64, 0)]; return [I.group(o, P(101, 51, -26), (14, 5, 0), R(23))]
def glasses_():
    m, o = I.M('#F0303E', .2, 1), []
    for k in (-1, 1): o += [I.ring('rim', R(17), R(3.1), m, P(100 + k * 22, 90, -60), (90, 0, 0)), I.ball('lens', P(100 + k * 22, 90, -59), (R(16), R(1.2), R(16)), mat_lens())]; o.append(I.pipe('arm', [P(100 + k * 39, 88, -60), P(100 + k * 45, 86, -52)], R(2.3), m))
    o.append(I.pipe('bridge', [P(94.5, 88, -60), P(100, 85.5, -62), P(105.5, 88, -60)], R(2.3), m)); return o
def mat_lens(): from world import mat; return mat('lens', srgb('#E8F4FF'), .05, coat=.4, alpha=.05)
THINGS = {'thing-bow': bow_, 'thing-hat': hat_, 'thing-glasses': glasses_}

def shoot(name):
    f = f'{OUT}/{name}'; sc.render.filepath = f + '.png'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f + '.png'); a = np.array(im.pixels[:], np.float32).reshape(H, K, W, K, 4); bpy.data.images.remove(im); os.remove(f + '.png')
    a[..., :3] *= a[..., 3:]; a = a.mean((1, 3)); al = a[..., 3:]; a[..., :3] = np.where(al > .002, a[..., :3] / np.maximum(al, .002), 0); a[..., 3][a[..., 3] < .01] = 0
    o = bpy.data.images.new(name, W, H, alpha=True); o.pixels = a.ravel().tolist(); o.filepath_raw = f + '.webp'; o.file_format = 'WEBP'; o.save(quality=Q); bpy.data.images.remove(o)
def show(objs):
    for o in bpy.data.objects:
        if o.type not in ('MESH', 'CURVE'): continue
        o.hide_render = o not in objs
        for m in o.modifiers:
            if m.type == 'PARTICLE_SYSTEM': m.show_render = m.show_viewport = o in objs
names = [f'{f}-{e}-{m}' for e in EARS for f in FURS for m in ('plain', 'spots', 'stripe')] + list(THINGS) if WHAT == 'all' else WHAT.split(',')
for n in names:
    if n in THINGS:
        was = set(bpy.data.objects); THINGS[n](); new = [o for o in bpy.data.objects if o not in was]; show(new)
        v = sc.view_settings; v.view_transform, v.look, v.exposure = 'Khronos PBR Neutral', 'None', -.35; shoot(n)   # clean bright colours, as the icons have
        v.view_transform, v.look, v.exposure = 'AgX', 'AgX - Medium High Contrast', .45
        for o in new: bpy.data.objects.remove(o)
    else: f, e, m = n.split('-'); coat(f, m, e); show([head, body, *limbs, *face, *[o for o, _ in EARS[e]]]); shoot(n)
import json; json.dump({f[:-5]: [W, H] for f in sorted(os.listdir(OUT)) if f.endswith('.webp')}, open(f'{OUT}/places.json', 'w'))
