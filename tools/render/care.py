# The things of Lucky's daily care: the bath (tub, foam, bubbles, sponge, mud, towel) and the nest (fillings, pillows, toys).
#   Blender -b -P care.py -- <out dir> <names or all> [size 1] [samples 64]
# Everything lies on Lucky's own sheet (bunny.py: 200×210, 1 unit = 50 of them) under his light, so a picture falls round
# him by its box. The tub and the nest are seen a little from above (tilt), so that their rims are ellipses; things for
# the head are seen level, as he is. `-back` goes behind him, `-front` over him; small things are centred on 0, 0.
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from world import *
import numpy as np, json, traceback
from math import sin, cos, pi, hypot, radians as rad
argv = sys.argv[sys.argv.index('--') + 1:]
OUT, NAMES = argv[0], argv[1] if len(argv) > 1 else 'all'
SIZE, SPP = float(argv[2]) if len(argv) > 2 else 1.0, int(argv[3]) if len(argv) > 3 else 64
os.makedirs(OUT, exist_ok=True)

# ---- the stage: the characters' own ----
SC = reset(); studio(SC); SC.cycles.transparent_max_bounces = 24; SC.cycles.max_bounces = 10
CAM = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); SC.collection.objects.link(CAM); SC.camera = CAM; CAM.data.type = 'ORTHO'; CAM.data.clip_end = 100
KEEP = set(bpy.data.objects)
# materials and shapes are the decorations' (decor.py)
exec(compile('# ---- stuff ----' + open(f'{HERE}/decor.py').read().split('# ---- stuff ----')[1].split('# ================= the first ones')[0], f'{HERE}/decor.py', 'exec'))
THINGS = {}
# box: the part of the sheet in the picture; tilt: how far from above; px: pixels for a unit; at0: centred on 0, 0
# (it stands at 100, 100, in the middle of the light); shrink: laid smaller than it was built (fine hair); sat: how much fresher the colours get; soft: a soft edge, units
def thing(box=(-40, -30, 240, 244), tilt=0, px=4, q=80, at0=False, sat=1.16, gain=1.0, soft=0, spp=1, shade=None, pxb=None, shrink=1):
    def deco(f): THINGS[f.__name__.strip('_').replace('_', '-')] = (f, dict(box=(60, 60, 140, 140) if at0 else box, tilt=rad(tilt), px=px, q=q, at0=at0, sat=sat, gain=gain, soft=soft, spp=spp, shade=shade, pxb=pxb or px, shrink=shrink)); return f
    return deco
def view(o):
    x0, y0, x1, y1 = o['box']; e = o['tilt']; up = Vector((0, sin(e), cos(e))); to = Vector((0, cos(e), -sin(e)))
    CAM.location = Vector((((x0 + x1) / 2 - 100) / SHEET, 0, 0)) + up * ((202 - (y0 + y1) / 2) / SHEET) - to * 18; CAM.rotation_euler = (pi / 2 - e, 0, 0); CAM.data.ortho_scale = max(x1 - x0, y1 - y0) / SHEET
    k = o['px'] * SIZE; SC.render.resolution_x, SC.render.resolution_y = round((x1 - x0) * k), round((y1 - y0) * k)

# ---- layers: part('front') begins one, each alone in its light (halves shut each other into black); a guide only hides what is behind it ----
PARTS, MARK = {}, [None, None]
def part(name): flush(); MARK[0] = name
def flush():
    if MARK[0] is not None: PARTS.setdefault(MARK[0], []).extend(o for o in bpy.data.objects if o not in MARK[1])
    MARK[1] = set(bpy.data.objects)
def blur(a, r):   # a soft average, r pixels round
    r = max(1, int(r)); k = np.hanning(2 * r + 3)[1:-1]; k /= k.sum(); f = lambda v: np.convolve(np.pad(v, r, 'edge'), k, 'valid')
    return np.apply_along_axis(f, 0, np.apply_along_axis(f, 1, a))
def shot(o, name):
    for k, l in PARTS.items():
        for ob in l:
            on = k == name; ob.hide_render = not on and k != 'guide'
            if ob.type != 'EMPTY':
                g = k == 'guide' and name != 'back'; ob.visible_camera = on or g; ob.is_holdout = g
    f = f'{OUT}/_{name}.png'; SC.cycles.samples = max(8, int(SPP * o['spp'])); SC.render.filepath = f; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f); w, h = im.size; a = np.array(im.pixels[:], np.float32).reshape(h, w, 4); bpy.data.images.remove(im); os.remove(f)
    l = a[..., :3] @ np.array([.30, .59, .11], np.float32); a[..., :3] = np.clip((l[..., None] + (a[..., :3] - l[..., None]) * o['sat']) * o['gain'], 0, 1)
    if o['soft']: s = blur(a[..., 3], o['soft'] * o['px'] * SIZE); a[..., 3] *= np.clip((s - .5) * 2, 0, 1) ** .8
    if o['shade'] and name == 'back':   # a soft shadow on the ground under it: (x, y, half width, half height, strength)
        cx, cy, rx, ry, p = o['shade']; x0, y0, x1, y1 = o['box']; k = o['px'] * SIZE; X = (np.arange(w) + .5) / k + x0; Y = y1 - (np.arange(h) + .5) / k
        d = np.clip(1 - np.hypot((X[None] - cx) / rx, (Y[:, None] - cy) / ry), 0, 1); g = p * np.clip(d * 1.9, 0, 1) ** 1.5; t = a[..., 3]; n = t + g * (1 - t)
        a[..., :3] = np.where(n[..., None] > 0, (a[..., :3] * t[..., None] + np.array([.16, .12, .15]) * (g * (1 - t))[..., None]) / np.maximum(n, 1e-4)[..., None], 0); a[..., 3] = n
    return a
def unseen(a, o, f, of):   # what the front picture surely covers is left out of the back one (4 units inside its edge)
    h, w = a.shape[:2]; k, kf = o['px'] * SIZE, of['px'] * SIZE; H, W = f.shape; m = blur((f > .98).astype(np.float32), 5 * kf) > .96
    Y = np.clip(((np.arange(h) + .5) / k * kf).astype(int), 0, H - 1); X = np.clip(((np.arange(w) + .5) / k * kf).astype(int), 0, W - 1); a[m[Y][:, X]] = 0; return a
def save(a, name, o, places):
    ys, xs = np.where(a[..., 3] > .012); k = o['px'] * SIZE; h, w = a.shape[:2]
    if not len(xs): print('EMPTY', name); return
    x0, x1, y0, y1 = max(0, xs.min() - 1), min(w, xs.max() + 2), max(0, ys.min() - 1), min(h, ys.max() + 2); c = a[y0:y1, x0:x1]; z = 100 if o['at0'] else 0
    if min(xs.min(), ys.min()) < 1 or xs.max() > w - 2 or ys.max() > h - 2: print('    cut by the edge of the picture:', name)
    im = bpy.data.images.new(name, x1 - x0, y1 - y0, alpha=True); im.pixels = c.ravel().tolist(); im.filepath_raw = f'{OUT}/{name}.webp'; im.file_format = 'WEBP'
    for q in range(o['q'], 40, -5):   # as good as fits
        im.save(quality=q)
        if os.path.getsize(im.filepath_raw) < 19900: break
    print('Time: made', name, q, os.path.getsize(im.filepath_raw)); bpy.data.images.remove(im)
    places[name] = [round(float(v) * o['shrink'], 2) for v in (x0 / k + o['box'][0] - z, (h - y1) / k + o['box'][1] - z, (x1 - x0) / k, (y1 - y0) / k)]
def clear():
    for o in list(bpy.data.objects):
        if o not in KEEP: bpy.data.objects.remove(o)
    PARTS.clear(); FACE.clear(); MARK[:] = [None, set(bpy.data.objects)]
    for l in (bpy.data.meshes, bpy.data.curves, bpy.data.metaballs, bpy.data.particles, bpy.data.materials): [l.remove(x) for x in list(l) if not x.users]

# ---- more shapes ----
def on(x, y): return (x - 100) / SHEET, (202 - y) / SHEET      # a point of the sheet, for things seen level
def Q(x, y, d=0): return P(100 + x, 100 + y, d)                # the same for what is centred on 0, 0
def baked(o):   # its modifiers and its place made real, ready for paint and fur
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(o.matrix_world); n = o.name
    if o.matrix_world.determinant() < 0: me.flip_normals()
    bpy.data.objects.remove(o)
    q = link(bpy.data.objects.new(n, me)); [setattr(p, 'use_smooth', True) for p in me.polygons]; return q
def plush(o, col, length=1.8, n=2600, kids=46, comb=(0, 0, -.35), clump=.25, rough=.05, seed=3, lens=None, thick=.5):   # short soft pile
    o = baked(o); me = o.data; me.materials.clear(); paint(o, col if callable(col) else (lambda c, k=srgb(col): k))
    if lens: weigh(o, 'len', lens)
    fur(o, length=length, count=n, kids=kids, comb=comb, clump=clump, rough=rough, seed=seed, len_group='len' if lens else None, thick=thick); return o
def sheet_xy(co): return co.x * SHEET + 100, 202 - co.z * SHEET, co.y * SHEET
def el(x, y, cx, cy, rx, ry): return hypot((x - cx) / rx, (y - cy) / ry)

# ---- soap ----
def named(m, n): m.name = n; return m
def foam_mat():
    if 'foam' in bpy.data.materials: return bpy.data.materials['foam']
    m = named(stuff('#FFFFFF', '#E9F0FA', 2.6, rough=.36, bump=0, sub=.45, coat=.35, lo=.25, hi=.55), 'foam'); t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Subsurface Radius'].default_value = (.10, .11, .14); co = t.nodes.new('ShaderNodeTexCoord'); last = None
    for sc_, st in ((17, .5), (38, .45)):   # small bubbles of two sizes, close together
        v, u, i = (t.nodes.new('ShaderNode' + k) for k in ('TexVoronoi', 'Bump', 'Invert')); v.feature = 'SMOOTH_F1'; v.inputs['Scale'].default_value = sc_; v.inputs['Smoothness'].default_value = .25; u.inputs['Strength'].default_value = st; u.inputs['Distance'].default_value = .55 / sc_
        t.links.new(co.outputs['Object'], v.inputs['Vector']); t.links.new(v.outputs['Distance'], i.inputs['Color']); t.links.new(i.outputs[0], u.inputs['Height'])
        if last: t.links.new(last.outputs[0], u.inputs['Normal'])
        last = u
    t.links.new(last.outputs[0], b.inputs['Normal']); return m
def film():   # a soap bubble: clear in the middle, all the colours of oil at its edge
    if 'film' in bpy.data.materials: return bpy.data.materials['film']
    m = bpy.data.materials.new('film'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = lambda k: t.nodes.new('ShaderNode' + k)
    lw, no, co, ad, r1, r2, tr, em, mx, out = (N(k) for k in ('LayerWeight', 'TexNoise', 'TexCoord', 'Math', 'ValToRGB', 'ValToRGB', 'BsdfTransparent', 'Emission', 'MixShader', 'OutputMaterial'))
    lw.inputs[0].default_value = .5; no.inputs['Scale'].default_value = 1.6; no.inputs['Detail'].default_value = 1; no.inputs['Distortion'].default_value = 1.6; ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .75
    t.links.new(co.outputs['Object'], no.inputs['Vector']); t.links.new(no.outputs[0], ad.inputs[0]); t.links.new(lw.outputs['Facing'], ad.inputs[2])
    e = r1.color_ramp.elements; cols = ['#18B4E8', '#7A5BFF', '#FF3FA4', '#FFB21E', '#28D68C', '#16A9F0', '#9A50FF', '#FF3C90']
    while len(e) < len(cols): e.new(.5)
    for i, c in enumerate(cols): e[i].position = .25 + 1.05 * i / len(cols); e[i].color = (*srgb(c), 1)
    f = r2.color_ramp.elements
    while len(f) < 5: f.new(.5)
    for i, (p, a) in enumerate(((0, .06), (.35, .13), (.60, .32), (.82, .66), (1, .90))): f[i].position = p; f[i].color = (a, a, a, 1)
    t.links.new(ad.outputs[0], r1.inputs[0]); t.links.new(lw.outputs['Facing'], r2.inputs[0]); t.links.new(r1.outputs[0], em.inputs[0]); em.inputs[1].default_value = 1.15
    t.links.new(r2.outputs[0], mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(em.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs[0]); return m
def shine(): return bpy.data.materials['shine'] if 'shine' in bpy.data.materials else named(mat('shine', (1, 1, 1), .5, emit=((1, 1, 1), 3.0)), 'shine')
def bubble(loc, r, seg=40):   # with a window's light on it
    b = ball('bubble', loc, (r, r, r), film(), seg); b.visible_shadow = False; b.rotation_euler = tuple(RND.uniform(0, 6) for _ in range(3)); out = [b]
    def patch(a0, a1, e0, e1, n=8):   # a piece of its skin: turned a (left to right), up e, in degrees
        vs = []
        for i in range(n + 1):
            for j in range(n + 1):
                u, v = i / n * 2 - 1, j / n * 2 - 1; u, v = u * (1 - .28 * v * v), v * (1 - .28 * u * u); a = rad((a0 + a1) / 2 + u * (a1 - a0) / 2); e = rad((e0 + e1) / 2 + v * (e1 - e0) / 2); q = r * 1.01; vs.append((loc[0] + q * sin(a) * cos(e), loc[1] - q * cos(a) * cos(e), loc[2] + q * sin(e)))
        p = mesh('shine', vs, [(i * (n + 1) + j, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1) for i in range(n) for j in range(n)], shine()); p.visible_shadow = False; p.visible_diffuse = False; out.append(p)
    patch(-52, -24, 28, 54); patch(30, 44, -44, -30); return out
def foam(name, balls, res=.035, dew=60, big=3, r=(.018, .05), R=(.07, .13), front=.35):   # balls: (x, y, z, r); dew: beads on its skin; big: soap bubbles on it
    o = blob(name, [(Vector(b[:3]), (b[3],) * 3) for b in balls], res); smooth(o, 3); o.data.materials.append(foam_mat())
    vs = [v for v in o.data.vertices if v.normal.y < front and v.normal.z > -.5]
    if dew:
        proto = ball('dew', (0, 0, 0), (1, 1, 1), foam_mat(), 14)
        for v in RND.sample(vs, min(dew, len(vs))): q = link(bpy.data.objects.new('dew', proto.data)); s = RND.uniform(*r) * RND.uniform(.6, 1); q.location = v.co + v.normal * s * .25; q.scale = (s,) * 3
        bpy.data.objects.remove(proto)
    vs = [v for v in vs if v.normal.y < -.2 and v.normal.z > -.1]
    for v in RND.sample(vs, min(big, len(vs))): s = RND.uniform(*R); bubble(tuple(v.co + v.normal * s * .45), s, 32)
    return o

# ================= the bath =================
TUB_H, TILT = 1.10, 15
@thing(tilt=TILT, px=3.6, pxb=3.2, q=74, gain=1.05, sat=1.26, shade=(104, 217, 128, 20, .42))
def tub():
    N = 32; ws = [wood(c, None, 2, scale=6) for c in ('#B8732F', '#C98440', '#A66325', '#C07A38')]; rr = lambda z: 1.83 + .33 * (z / TUB_H) ** .8
    def staves(front):
        for i in range(N):
            a = 2 * pi * (i + .5) / N
            if (sin(a) < 0) != front: continue
            d = pi / N * .955; top = TUB_H + RND.uniform(-.008, .008); zs = [0, .3, .6, .9, top]; vs, fs = [], []
            for z in zs:
                r = rr(z)
                for q, s in ((r - .13, -1), (r - .13, 1), (r, 1), (r, -1)): b = a + s * d; vs.append((q * cos(b), q * sin(b), z))
            for k in range(len(zs) - 1): fs += [(4 * k + j, 4 * k + (j + 1) % 4, 4 * k + 4 + (j + 1) % 4, 4 * k + 4 + j) for j in range(4)]
            fs += [(3, 2, 1, 0), tuple(4 * (len(zs) - 1) + j for j in range(4))]; o = mesh('stave', vs, fs, ws[(i * 7 + i // 3) % 4], False); b = o.modifiers.new('b', 'BEVEL'); b.width = .022; b.segments = 3; b.limit_method = 'ANGLE'; o.data.shade_smooth(); w = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
    def wreath(a0, a1, n, r0, r1, z0, z1, s0, s1, low=None):   # foam lying round him, not where he is
        out = []
        while len(out) < n:
            a = rad(RND.uniform(a0, a1)); r = RND.uniform(r0, r1); x, y = r * cos(a), r * sin(a)
            if (x / 1.18) ** 2 + (y / .92) ** 2 < 1: continue
            k = low(x) if low else 1; out.append((x, y, z0 + (z1 - z0) * RND.random() ** 1.5 * k, RND.uniform(s0, s1) * (.7 + .3 * k)))
        return out
    lining = lambda a0, a1: sheet('lining', lambda u, v: ((rr(v * 1.06) - .07) * cos(a0 + (a1 - a0) * u), (rr(v * 1.06) - .07) * sin(a0 + (a1 - a0) * u), v * 1.06), 60, 3, dark('#5A3414'), .02, 0)
    part('back'); staves(False); lining(0, pi)
    lathe('water', [(0, .86), (1.94, .86), (1.94, .87), (0, .87)], stuff('#8FD6E8', '#6CC0DC', 3, rough=.08, bump=.2, dist=.02, coat=.6), 72, 0)
    foam('foamB', wreath(4, 176, 95, .9, 1.78, .90, 1.36, .15, .30) + wreath(-12, 20, 14, 1.35, 1.75, .9, 1.25, .16, .28) + wreath(160, 192, 14, 1.35, 1.75, .9, 1.25, .16, .28), .045, 110, 7)
    part('front'); staves(True); lining(-pi, 0); br = brass('#C98A1E', emit=.02)
    for z0, z1 in ((.17, .30), (.74, .88)): sheet('hoop', lambda u, v: ((rr(z0 + (z1 - z0) * v) + .016) * cos(-pi + pi * u), (rr(z0 + (z1 - z0) * v) + .016) * sin(-pi + pi * u), z0 + (z1 - z0) * v), 90, 2, br, .03, 1)
    he = slab('heart', heart_pts(.155), .05, br, .018); move(he, (0, -rr(.52) - .03, .52), (4, 0, 0))
    ro = stuff('#E9D3A6', '#B99561', 40, rough=.9, bump=.6)
    for s in (-1, 1):   # rope handles
        a = rad(-90 + s * 47); c = Vector((cos(a), sin(a), 0)); t = Vector((-sin(a), cos(a), 0)); at = lambda z, k, o_: c * (rr(z) + o_) + t * k + Vector((0, 0, z))
        pipe('rope', [at(.62, -.21, -.02), at(.60, -.21, .06), at(.46, -.17, .10), at(.40, 0, .11), at(.46, .17, .10), at(.60, .21, .06), at(.62, .21, -.02)], .034, ro, 6)
        for k in (-.21, .21): ball('knob', tuple(at(.62, k, .04)), (.055, .055, .055), br, 18)
    low = lambda x: .30 + .70 * min(1, abs(x) / 1.3) ** 1.6
    f = wreath(-176, -4, 120, 1.22, 1.80, .88, 1.24, .13, .25, low)
    for a, n in ((-128, 7), (-62, 5), (-154, 4)):   # some of it goes over the edge
        for i in range(n): b = rad(a + RND.uniform(-6, 6) * (1 - i / n)); z = 1.12 - .085 * i; r = rr(z) + .02 + .03 * (i > 0); f.append((r * cos(b), r * sin(b), z, .13 - .012 * i + RND.uniform(-.01, .02)))
    foam('foamF', f, .04, 130, 8)

def heap(seed, w=20, h=15):   # a heap of foam, about 45 wide
    RND.seed(seed); b = []
    for i in range(34):
        x = RND.gauss(0, .42); x = max(-.95, min(.95, x)); k = 1 - abs(x) ** 1.6; y = 7 - h * 1.25 * k * RND.random() ** .8; r = RND.uniform(4.2, 7.5) * (.72 + .28 * k); b.append((*Q(x * w * .92, y, RND.uniform(-9, 9)), r / SHEET))
    foam('heap', b, .03, 46, 4, (.014, .04), (.05, .10))
for i_, a_ in enumerate(((11, 20, 14), (23, 21, 18), (37, 18, 20), (58, 22, 11))):
    f_ = lambda a=a_: (part(''), heap(*a)); f_.__name__ = f'foam{i_}'; thing(at0=True, q=76, gain=1.06)(f_)

@thing((30, -20, 170, 80), q=78, gain=1.06)
def foamhat():
    part(''); b = []
    for n, rx, y, r0, r1 in ((26, 35, 52, 6.5, 9.5), (19, 30, 43, 7.5, 10.5), (13, 21, 34, 8, 10.5), (7, 11, 25, 6.5, 9)):
        for i in range(n): a = 2 * pi * (i + RND.random() * .7) / n; b.append((*P(100 + rx * cos(a), y + RND.uniform(-2.5, 2.5) + 4 * abs(cos(a)), -6 + rx * .62 * sin(a)), RND.uniform(r0, r1) / SHEET))
    b += [(*P(101, 17, -5), 6.4 / SHEET), (*P(104, 11, -5), 5 / SHEET), (*P(108.5, 7, -5), 3.6 / SHEET), (*P(112.5, 6.5, -5), 2.4 / SHEET), (*P(114.5, 9, -5), 1.8 / SHEET), (*P(100, 36, -4), .5)]
    foam('hat', b, .032, 120, 7, (.014, .045), (.06, .13))

@thing(at0=True, q=86, sat=1.5)
def bubble0(): RND.seed(3); part(''); bubble(tuple(Q(0, 0)), 7 / SHEET, 96)
@thing(at0=True, q=86, sat=1.5)
def bubble1(): RND.seed(9); part(''); bubble(tuple(Q(0, 0)), 11 / SHEET, 96)

@thing(at0=True, q=80, sat=1.28, gain=1.04)
def sponge():
    part(''); n = 64; vs, fs, idx = [], [], {}   # a cube's skin made round
    def put(p):
        k = tuple(round(c, 5) for c in p)
        if k not in idx: idx[k] = len(vs); vs.append(p)
        return idx[k]
    for ax in range(3):
        for s in (-1, 1):
            g = lambda i, j: put(tuple({ax: s, (ax + 1) % 3: 2 * i / n - 1, (ax + 2) % 3: 2 * j / n - 1}[k] for k in range(3)))
            for i in range(n):
                for j in range(n): f = (g(i, j), g(i + 1, j), g(i + 1, j + 1), g(i, j + 1)); fs.append(f if s > 0 else f[::-1])
    v = np.array(vs); A = np.array([.36, .20, .235]); p = 5.0; v = v / (np.abs(v) ** p).sum(1)[:, None] ** (1 / p); nr = np.sign(v) * np.abs(v) ** (p - 1) / A; nr /= np.linalg.norm(nr, axis=1)[:, None]; v = v * A
    v[:, 2] *= 1 - .24 * np.exp(-(v[:, 0] / .15) ** 2)                                # a waist: it is soft
    rs = np.random.RandomState(4); NP = 640; pick = v[rs.choice(len(v), NP, False)]; rd = .008 + .030 * rs.random_sample(NP) ** 3.2; dk = np.zeros(len(v))
    for c, r in zip(pick, rd): d = np.linalg.norm(v - c, axis=1) / r; dk = np.maximum(dk, np.clip(1.15 - d, 0, 1) ** .6)
    w = v - nr * (dk * .030)[:, None] + nr * (np.array([noise.noise(Vector(q) * 7) for q in v]) * .012)[:, None]
    o = mesh('sponge', [tuple(q) for q in w], fs, skin(.8, .35, 0, 0, .5, 70)); y0, y1, y2 = map(srgb, ('#FFD400', '#FFBC00', '#C98206')); o.data.shade_smooth()
    s_ = o.modifiers.new('s', 'SUBSURF'); s_.levels = s_.render_levels = 1
    cc = [mix(mix(y0, y1, .5 + noise.noise(Vector(q) * 5) * .8), y2, float(k) * .7) for q, k in zip(v, dk)]; a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(cc): a.data[i].color = (*c, 1)
    move(o, tuple(Q(0, 1.5)), (16, -11, -20))
    foam('suds', [(*Q(x, y, d), r / SHEET) for x, y, d, r in ((-12, -9, -6, 5), (-7, -11, -8, 5.6), (-2, -11.5, -6, 4.6), (-15, -6, -8, 3.6), (-9, -7, -12, 4), (3, -11, -9, 3.2), (-4, -8, -12, 3), (10, 9, -14, 3.6), (14, 8, -12, 3), (7, 11, -14, 2.6))], .024, 26, 3, (.012, .028), (.035, .07))

def splat(seed, main, drops):   # wet mud: a thick pool with arms and a few drops flung off
    RND.seed(seed); part(''); m = stuff('#55290C', '#301405', 5, rough=.34, bump=.45, dist=.03, bscale=12, coat=.55, sub=.02); b = []
    for x, y, r in main: b.append((Q(x, y, RND.uniform(-1, 1)), (r / SHEET, r * .42 / SHEET, r * RND.uniform(.86, 1.1) / SHEET)))
    o = blob('mud', b, .018); smooth(o, 2); o.data.materials.append(m)
    for x, y, r in drops: ball('drop', tuple(Q(x, y, 0)), (r / SHEET, r * .5 / SHEET, r * RND.uniform(.9, 1.25) / SHEET), m, 24)
@thing(at0=True, q=78, sat=1.3, soft=.5)
def mud0(): splat(1, [(0, 0, 7), (-6, 2, 5.4), (6, -1, 5.6), (1, 5, 5), (-3, -5, 4.4), (10, 2, 3), (-10.5, 4, 3), (4, -6, 3.4), (-8, -2, 3.2), (2, 9, 2.6)], [(12.5, -6, 1.6), (-12, -4, 1.3), (8, 9, 1.7), (-5, 10.5, 1.1)])
@thing(at0=True, q=78, sat=1.3, soft=.5)
def mud1(): splat(2, [(0, -2, 6.4), (-7, -3, 4.8), (7, -3.5, 5), (3, 2, 5), (-2.5, 3, 4), (-3, 7.5, 2.6), (3.5, 7, 2.6), (4, 11, 2), (12, -5, 2.6), (-12, -1, 2.6), (0, -8, 3.2)], [(-9, 7, 1.5), (11, 5, 1.4), (-6, -10, 1.3)])
@thing(at0=True, q=78, sat=1.3, soft=.5)
def mud2(): splat(3, [(-4, 1, 6.4), (3, 0, 5.4), (8, 3, 4), (-9, -3, 4), (-1, -5, 4.2), (-7, 6, 3.6), (12, 5, 2.4), (5, -6, 2.8), (-13, -5, 2)], [(10, -5, 1.9), (1, 9, 1.6), (-13, 3, 1.2), (13.5, -1, 1.1)])

@thing((-30, -20, 230, 190), px=2.8, q=74)
def towel():
    part('guide'); blob('headG', [(P(100, 86, 2), (R(47), R(45), R(40))), (P(100, 66, 2), (R(36), R(34), R(24))), (P(70, 103, -12), (R(25), R(26), R(21))), (P(130, 103, -12), (R(25), R(26), R(21)))], .06)
    part(''); half = lambda l: l + [(200 - x, y, d) for x, y, d in l[-2::-1]]
    E = spline(half([(48, 156, -30), (45, 124, -32), (46, 92, -31), (54, 66, -28), (73, 49, -27), (100, 43, -29)]), 12); O = spline([(2, 146, 4), (4, 118, 6), (7, 88, 6), (22, 53, 6), (54, 25, 6), (97, 15, 6), (143, 24, 6), (177, 51, 6), (192, 87, 6), (197, 120, 6), (200, 153, 4)], 12); n = len(E) - 1
    from mathutils.kdtree import KDTree; cre = []
    AQ, AQ2, WH, RO = map(srgb, ('#3FB2BE', '#2A93A2', '#FFF6E6', '#EE5F88')); NV = 34; vs, fs = [], []
    for i in range(n + 1):
        e, o, u = np.array(E[i]), np.array(O[i]), i / n; dn = sstep(.32, 0, min(u, 1 - u)); s = 1 if u < .5 else -1; cu = cos(pi * u)
        for j in range(NV + 1):
            v = j / NV; t = min(1, v / .68); a = t * pi / 2; p = np.array([e[0] + (o[0] - e[0]) * sin(a) ** .92, e[1] + (o[1] - e[1]) * sin(a) ** .92, e[2] + (o[2] - e[2]) * (1 - cos(a)) - 7 * sin(pi * t) * (1 - .4 * dn)])
            if v > .68: k = (v - .68) / .32; p += np.array([cu * 26 * k * k, 8 * k * (1 - dn), 46 * k])
            w = 2.6 * noise.noise(Vector((u * 3.2, t * .9, 4))); fo = 1 - abs(sin(t * 6.6 + w + .6 * cu)) ** .75   # long soft folds that run round the face and open as they fall
            pl = sin(u * 58 + 2.5 * noise.noise(Vector((u * 5, 0, 2)))) * (1 - dn) * sin(pi * min(1, t)) ** .8; p[2] -= (5 + 11 * dn) * (fo - .35) * sin(pi * min(1, t * 1.02)) ** .7 + 1.5 * pl; cre.append((P(*p), sstep(.42, .0, fo) * sin(pi * min(1, t)) ** .5 * (.55 + .45 * dn))); p[0] += dn * 2.4 * sin(t * 12 + w * 2) * t; p[1] += dn * (3.4 * sin(t * 13.2 + w * 2 + 1) - 5 * t * (s > 0)); k2 = 2.2 * noise.noise(Vector((u * 7, 1, 1))) * t; p[0] -= cu * k2; p[1] -= k2 * (1 - dn)
            vs.append(P(*p)); cre[-1] = (vs[-1], cre[-1][1])
    for i in range(n):
        for j in range(NV): a = i * (NV + 1) + j; fs.append((a, a + 1, a + NV + 2, a + NV + 1))
    kd = KDTree(len(cre)); [kd.insert(q, i) for i, (q, _) in enumerate(cre)]; kd.balance(); DK = srgb('#12616E')
    o = mesh('towel', vs, fs, skin_mat('x')); so = o.modifiers.new('t', 'SOLIDIFY'); so.thickness = .06; so.offset = 0
    def col(co):
        x, y, d = sheet_xy(co); c = mix(AQ, AQ2, .5 + noise.noise(co * 3) * .7); yy = y + 1.5 * noise.noise(co * 4)
        for y0, y1, k in ((126, 129.5, WH), (132, 139, RO), (141.5, 145, WH)):
            if y0 < yy < y1: c = k
        return mix(c, DK if c not in (WH, RO) else tuple(q * .5 for q in c), cre[kd.find(co)[1]][1] * .62)   # deeper in the folds
    plush(o, col, 2.6, 9000, 34, (0, -.1, -.4), .75, .10, 7, thick=1.0)
    hem = pipe('hem', [P(x, y, d - 1.2) for x, y, d in E[::3]], .046, skin_mat('y'), 3); plush(hem, lambda co: WH, 2.2, 2600, 34, (0, -.1, -.3), .7, .10, 8, thick=.95)

# ================= the nest =================
NEST = [(1.45, .02), (1.86, .14), (2.10, .42), (2.20, .74), (2.17, .98), (2.04, 1.09), (1.90, 1.02), (1.80, .82), (1.66, .52), (1.35, .30), (.7, .24)]
PR = spline(NEST, 10)
def prof(t): i = max(0, min(len(PR) - 1.001, t * (len(PR) - 1))); a, b = PR[int(i)], PR[int(i) + 1]; f = i - int(i); return a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f
def round_(a, t, off=0):   # a point of the nest: turned a, along its wall t (outside foot 0 … rim .5 … inside 1), off its skin
    r, z = prof(t); r1, z1 = prof(t + .02); l = hypot(r1 - r, z1 - z) or 1; r += off * (z1 - z) / l; z -= off * (r1 - r) / l; return Vector((r * cos(a), r * sin(a), z))
def weave(back=True, front=True, name=None):
    RND.seed(12); tw = [stuff(c, None, 9, (1, 1, 1), rough=.72, bump=.4, dist=.01, lo=.3, hi=.7) for c in ('#94602A', '#BC8540', '#6E441E', '#A77034')]
    def twigs(name, a0, a1, t0, t1, n, r, ln, off, mats):
        L = [[] for _ in mats]
        for i in range(n):
            a = RND.uniform(a0, a1); t = RND.uniform(t0, t1); l = RND.uniform(*ln); dr = RND.uniform(-.10, .10); ph = RND.uniform(0, 6); o = RND.uniform(*off); K = 10
            L[RND.randrange(len(mats))].append([round_(a + (k / K - .5) * l, t + dr * (k / K - .5), o + .022 * sin(ph + k * 1.3)) for k in range(K + 1)])
        return [strands(name, l, r * RND.uniform(.85, 1.2), tw[m], .55) for l, m in zip(L, mats) if l]
    def side(front):
        s = -1 if front else 1; a0, a1 = (-pi - .10, .10) if front else (-.10, pi + .10); base = stuff('#7A4E28', '#52321A', 9, bump=.8, rough=.9)
        sheet('wall', lambda u, v: round_(a0 + (a1 - a0) * u, v * .99, -.03), 70, 40, base, .02, 0)
        twigs('tw', a0 + .12, a1 - .12, .02, .62, 190, .040, (.45, .95), (.0, .05), (0, 1, 2, 3)); twigs('rim', a0 + .1, a1 - .1, .36, .56, 80, .046, (.6, 1.2), (.02, .08), (1, 3, 0))
        if not front: twigs('in', a0 + .1, a1 - .1, .55, .98, 130, .034, (.4, .9), (.0, .05), (0, 2, 3, 1))
        H = []
        for i in range(150 if front else 170):
            a = RND.uniform(a0 + .05, a1 - .05); t = RND.uniform(.1, .62) if front else RND.uniform(.42, 1); c = round_(a, t, .06); H.append(straw(c, (-sin(a) + RND.uniform(-.4, .4), cos(a) + RND.uniform(-.4, .4), RND.uniform(-.35, .45)), RND.uniform(.3, .7), .12))
        hay('st', H, .013)
    if back: part(name or 'back'); side(False)
    if not front: return
    part(name or 'front'); side(True); g = [stuff(c, None, 6, sub=.15, rough=.6) for c in ('#7FA653', '#5E8B3E')]
    for a, t, r in ((-148, .40, 40), (-143, .34, 80), (-151, .30, 10), (-38, .42, -50), (-33, .34, -90), (-96, .30, 30), (-90, .26, 95)):
        c = round_(rad(a), t, .10); q = puff('leaf', [(0, 0), (.055, .08), (.05, .18), (0, .28), (-.05, .18), (-.055, .08)], .014, g[int(abs(a)) % 2], N=40, c=(0, .13)); move(q, c, (-14, r, a + 90))
    for a, t, s in ((-147, .36, .085), (-36, .38, .09), (-31, .30, .065), (-93, .30, .07)): c = round_(rad(a), t, .13); daisy(c, s, (68, 0, a + 90))
@thing(tilt=TILT, px=2.9, pxb=2.6, q=74, sat=1.28, shade=(104, 217, 130, 20, .42))
def nest(): weave()

# ---- what he puts into it: a soft bank round him, over the back wall and over the front rim ----
def bank(front, m, r=.17, z=1.03, R0=1.86, low=.0):   # what lies under the hay, the leaves
    s = -1 if front else 1
    def f(u, v): a = s * pi * u; b = 2 * pi * v; w = noise.noise(Vector((cos(a) * 3, sin(a) * 3, v * 2))) * .05; k = r + w; return ((R0 + k * 1.25 * cos(b)) * cos(a), (R0 + k * 1.25 * cos(b)) * sin(a), z + k * sin(b) - low * abs(sin(a)))
    return sheet('bank', f, 80, 18, m, .02, 0)
def spots(front, n, r0, r1, z0, z1, edge=.04):   # places on the bank, more of them at his sides
    out = []
    for i in range(n): u = RND.random(); a = (edge + (1 - 2 * edge) * u) * pi; q = RND.random(); r = r0 + (r1 - r0) * q; out.append((-a if front else a, r, z0 + (z1 - z0) * (1 - abs(2 * q - 1) ** 2) * RND.uniform(.75, 1.05), q))
    return out
def filling(f, pxb=2.3, sat=1.28):
    n = f.__name__
    def make(): weave(False, True, 'guide'); part('back'); f(False); part('front'); f(True)
    make.__name__ = n; px = {'hay_': 2.2, 'leaves_': 2.42, 'wool_': 2.35}[n]; thing(tilt=TILT, px=px, pxb=pxb, q=74, sat=sat, gain=1.03)(make); return f
@filling
def hay_(front):
    RND.seed(31 + front); bank(front, stuff('#B87C22', '#9A681A', 7, (1, 1, 3), bump=.4, dist=.04), .19, 1.13 if front else 1.06, 1.88, .05 if front else 0); L = []
    for a, r, z, q in spots(front, 300 if front else 230, 1.58 if front else 1.25, 2.20 if front else 2.05, 1.10 if front else 1.03, 1.36):
        k = .55 if RND.random() < .8 else 1.5; L.append(straw((r * cos(a), r * sin(a), z - (.05 * abs(sin(a)) if front else 0)), (-sin(a) + RND.uniform(-k, k), cos(a) + RND.uniform(-k, k), RND.uniform(-.25, .30)), RND.uniform(.34, .78), .14))
    for c in ((-2.72, -2.18, -1.80, -1.12, -.80, -.36) if front else ()):   # wisps that hang over the edge
        for i in range(RND.randrange(4, 9)): a = c + RND.gauss(0, .10); d = RND.gauss(0, .16); e = RND.uniform(.70, 1.06); L.append(spline([(r * cos(a + d * t), r * sin(a + d * t), z) for t, r, z in ((0, 1.90, 1.28), (.3, 2.16, 1.27), (.6, 2.36, 1.10), (1, 2.42 + RND.uniform(0, .05), e))], 3))
    hay('hay', L, .022)
def leaf(kind, m, curl=.18):   # a leaf 1 long that faces us, bent a little, its ribs pressed in
    if kind == 0: pts = [(0, 0), (.20, .16), (.30, .42), (.22, .74), (0, 1.02), (-.22, .74), (-.30, .42), (-.20, .16)]
    elif kind == 1: h = [(0, 0), (.14, .10), (.30, .12), (.24, .28), (.44, .42), (.28, .50), (.34, .72), (.16, .74), (.10, .94), (0, 1.04)]; pts = h + [(-x, z) for x, z in h[-2:0:-1]]   # an oak's
    else: h = [(0, .06), (.16, .02), (.13, .16), (.42, .14), (.34, .28), (.56, .50), (.34, .50), (.36, .62), (.19, .58), (.20, .82), (.10, .80), (0, 1.06)]; pts = h + [(-x, z) for x, z in h[-2:0:-1]]   # a maple's
    e = even(spline(pts, 5, True) if kind < 2 else corners(pts, .03, 2), 72); C = (0, .42); vs, fs = [], []; K = 7
    for i in range(K + 1):
        for x, z in e: t = i / K; x, z = C[0] + (x - C[0]) * t, C[1] + (z - C[1]) * t; vs.append((x, curl * ((z - .45) ** 2 * 1.3 - abs(x) * .55) - .010 * abs(sin((z - abs(x) * .75) * 21)) * min(1, abs(x) * 12), z))
    for i in range(K):
        for j in range(72): q = (j + 1) % 72; fs.append((i * 72 + j, (i + 1) * 72 + j, (i + 1) * 72 + q, i * 72 + q))
    o = mesh('leaf', vs, fs, m); s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = .012; return o
@filling
def leaves_(front):
    RND.seed(41 + front); bank(front, stuff('#8E4414', '#5C290C', 9, bump=1, dist=.04), .17, 1.11 if front else 1.05, 1.88, .05 if front else 0); cs = [('#D0480E', '#E87414'), ('#EA8E0C', '#F2B428'), ('#B02414', '#D24A1C'), ('#CC7010', '#A6480C'), ('#E2AC18', '#C98410'), ('#963C12', '#C0601A')]
    ps = [leaf(i % 3, stuff(a, b, 3.5, rough=.5, bump=.2, sub=.2, coat=.1), .14 + .12 * (i % 2)) for i, (a, b) in enumerate(cs * 2)]
    S = spots(front, 118 if front else 100, 1.60 if front else 1.30, 2.24 if front else 2.02, 1.12 if front else 1.05, 1.38)
    if front: S += [(-RND.uniform(.2, pi - .2), 2.40, RND.uniform(.72, 1.02), 1.4) for i in range(17)]
    for i, (a, r, z, q) in enumerate(S):
        p = ps[(i * 5 + i // 7) % len(ps)]; o = link(bpy.data.objects.new('leaf', p.data)); mo = o.modifiers.new('t', 'SOLIDIFY'); mo.thickness = .012; s = RND.uniform(.34, .54)
        M = Matrix.Rotation(a + (pi / 2 if front else -pi / 2) + RND.uniform(-.5, .5), 4, 'Z') @ Matrix.Rotation(rad(RND.uniform(-66, -14) if q < 1.2 else RND.uniform(-24, -4)), 4, 'X') @ Matrix.Rotation(RND.uniform(-pi, pi), 4, 'Y')
        o.matrix_world = Matrix.Translation(Vector((r * cos(a), r * sin(a), z))) @ M @ Matrix.Translation(Vector((0, 0, -.45 * s))) @ Matrix.Scale(s, 4)
    for p in ps: bpy.data.objects.remove(p)
@filling
def wool_(front):
    RND.seed(51 + front); W = [[], []]; a, k, left, jr, jz = .05, 0, 3, 0, 0
    while a < pi - .04:   # clouds of one colour and then the other, of different width
        q = RND.uniform(.15, .20); r = (RND.uniform(1.82, 1.92) if front else RND.uniform(1.55, 1.80)) + jr; z = (1.17 if front else 1.10) + RND.uniform(-.02, .05) + jz; s = -1 if front else 1; W[k].append((r * cos(a), s * r * sin(a), z, q))
        if RND.random() < .62: r2 = 2.18 if front else 1.70; W[k].append((r2 * cos(a + .04), s * r2 * sin(a + .04), z - .08 if front else z + .13, q * (.92 if front else .74)))
        a += q * .60; left -= 1
        if left <= 0: k = 1 - k; left = RND.randrange(4, 9) if k == 0 else RND.randrange(1, 4); jr = .09 * (1 if k else -.5) * RND.uniform(.4, 1); jz = (.07 if k else -.02) * RND.random(); a -= q * .7 * RND.random()
    for k, (l, c, c2) in enumerate(zip(W, ('#8E68DA', '#FFF0D2'), ('#6F48C4', '#E6C894'))):
        o = blob('wool', [(Vector(b[:3]), (b[3],) * 3) for b in l], .045); smooth(o, 2); a, b = srgb(c), srgb(c2)
        plush(o, lambda co: mix(a, b, .5 + noise.noise(co * 5) * 1.4), 4.6, 5200, 34, (0, 0, -.1), .72, .24, 5 + k, thick=1.4)

# ---- pillows: they lean on the left of the rim, x -14..46, y 118..178 ----
INK = '#5A3A3A'
from mathutils.bvhtree import BVHTree
FACE = {}
def skin_at(o, x, y, pile=2.6):   # how deep the front of a plush thing is at (x, y), its pile counted in
    if 'tree' not in FACE or FACE['of'] != o.name: FACE['of'] = o.name; FACE['tree'] = BVHTree.FromPolygons([v.co for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons])
    q = FACE['tree'].ray_cast(P(x, y, -200), Vector((0, 1, 0)))[0]; return (q.y * SHEET if q else 0) - pile
def stitch(lines, c=INK, r=.75, o=None): return strands('stitch', [[P(q[0], q[1], skin_at(o, q[0], q[1]) if o else q[2]) for q in spline(l, 5)] for l in lines], r / SHEET, stuff(c, None, 30, rough=.6, bump=0))
def asleep(x, y, o, s=1, sm=1, c=INK, gap=7.5):   # closed eyes and a small smile
    stitch([[(x + k * gap * s - 3.2 * s, y), (x + k * gap * s, y + 2.4 * s), (x + k * gap * s + 3.2 * s, y)] for k in (-1, 1)] + ([[(x - 2.6 * s, y + 5.6 * s), (x, y + 7.4 * s), (x + 2.6 * s, y + 5.6 * s)]] if sm else []), c, .72 * s, o)
    for k in (-1, 1): a, b = x + k * (gap + 4.2) * s, y + 5.2 * s; ball('cheek', P(a, b, skin_at(o, a, b, 2.1)), (2.3 * s / SHEET, .8 / SHEET, 1.7 * s / SHEET), stuff('#F58FA0', None, 9, rough=.9, bump=0), 16)
def egg(n, x, y, d, rx, ry, rd, rot=0): o = ball(n, P(x, y, d), (rx / SHEET, rd / SHEET, ry / SHEET), skin_mat('p'), 40); o.rotation_euler = (0, rad(rot), 0); return o
@thing((-30, 100, 64, 194), q=82, sat=1.34, gain=1.03)
def pillow_flower():
    part(''); cx, cy = 16, 148; a0, a1 = map(srgb, ('#EE5C94', '#D63A78'))
    for i in range(6):
        a = 2 * pi * i / 6 + .52; x, y = cx + 17.5 * cos(a), cy + 17.5 * sin(a); plush(egg('petal', x, y, 0, 12.6, 11.6, 8, -math.degrees(a)), lambda co, x=x, y=y: mix(a1, a0, sstep(9, 22, hypot(sheet_xy(co)[0] - cx, sheet_xy(co)[1] - cy))), 1.9, 1500, 44, seed=i)
    asleep(cx, cy - 2.5, plush(egg('eye', cx, cy, -5, 12.4, 12, 8), '#FFB624', 1.7, 1700, 44, seed=9), .78)
@thing((-30, 100, 64, 194), q=82, sat=1.34, gain=1.03)
def pillow_star():
    part(''); cx, cy = 16, 150; o = puff('star', corners([(x * .62, z * .62) for x, z in star_pts(5, 1, .56)], .13, 6), .21, skin_mat('p'), 1.9, .7, 160, rings=12, it=3); move(o, P(cx, cy, 0), (0, -9, 0)); y0, y1 = map(srgb, ('#FFAA14', '#EE8208'))
    o = plush(o, lambda co: mix(y0, y1, sstep(18, 31, hypot(sheet_xy(co)[0] - cx, sheet_xy(co)[1] - cy)) * .8), 1.8, 4200, 46); asleep(cx, cy - 3, o, .95)
@thing((-30, 100, 64, 194), q=82, sat=1.34, gain=1.03)
def pillow_moon():
    part(''); cx, cy = 21, 148; b = []
    for i in range(31): t = i / 30; a = rad(62 + 236 * t); w = 2.2 + 11.4 * sin(pi * t) ** .85; r = 27.5 - w; b.append((P(cx + r * cos(a), cy - r * sin(a), 0), (w / SHEET, w * .72 / SHEET, w / SHEET)))
    o = blob('moon', b, .028); smooth(o, 4); l0, l1 = map(srgb, ('#9F7CEB', '#7551CC')); o = plush(o, lambda co: mix(l0, l1, sstep(140, 176, sheet_xy(co)[1])), 1.8, 4200, 46)
    asleep(cx - 14.6, cy - 3.5, o, .8, gap=6.6); s = puff('st', corners([(x * .15, z * .15) for x, z in star_pts(5, 1, .52)], .03, 4), .06, skin_mat('p'), 2, .6, 80); move(s, P(cx + 15, cy + 2, -3), (0, 12, 0)); plush(s, '#FFB92A', 1.2, 700, 40); strands('thread', [[P(cx + 14.5, cy - 5.5, -3), P(cx + 12.5, cy - 20, -2)]], .008, stuff('#F7E4B8', None, 9, bump=0))

# ---- toys: they sit on the right of the rim, x 154..214, y 122..184 ----
def button(x, y, o, r=2.1):
    d = skin_at(o, x, y, 1.7); ball('button', P(x, y, d), (r / SHEET,) * 3, stuff('#241A1C', None, 9, rough=.12, coat=.8, bump=0), 24); ball('glint', P(x - r * .38, y - r * .42, d - r * .80), (r * .21 / SHEET,) * 3, shine(), 10)
def soft(n, balls, col, length=1.9, count=2000, seed=3, it=2, **k): o = blob(n, [(P(x, y, d), tuple(q / SHEET for q in ((r,) * 3 if not isinstance(r, tuple) else r))) for x, y, d, r in balls], .026); smooth(o, it); return plush(o, col, length, count, 46, seed=seed, **k)
def bow(x, y, d, c, s=1):
    m = cloth(c, sub=.1)
    for k in (-1, 1): b = ball('loop', P(x + k * 5 * s, y, d), (4.6 * s / SHEET, 1.9 * s / SHEET, 3.3 * s / SHEET), m, 24); b.rotation_euler = (0, rad(k * -16), 0); t = ball('end', P(x + k * 3.4 * s, y + 5.6 * s, d + .6), (1.9 * s / SHEET, .8 * s / SHEET, 4.4 * s / SHEET), m, 20); t.rotation_euler = (0, rad(k * -24), 0)
    ball('knot', P(x, y, d - 1.2 * s), (2.1 * s / SHEET,) * 3, m, 20)
@thing((138, 104, 232, 198), q=82, sat=1.28, gain=1.03)
def toy_bear():
    part(''); B, D, C = map(srgb, ('#A56F43', '#875430', '#F3DCB6')); cx = 184
    soft('body', [(cx, 166, 2, (15, 16, 13)), (cx, 157, 2, (11, 9, 10))], lambda co: mix(B, C, sstep(1.1, .85, el(*sheet_xy(co)[:2], cx, 168, 9.5, 10.5)) * (co.y < 0)), seed=1)
    for k in (-1, 1):
        soft('ear', [(cx + k * 13.5, 126.5, 2, (7.2, 4.2, 7.2))], lambda co, k=k: mix(B, C, sstep(1.1, .8, el(*sheet_xy(co)[:2], cx + k * 13.2, 127, 4.2, 4.2)) * (co.y < .02)), count=800, seed=4 + k)
        soft('arm', [(cx + k * 14.5, 159, -4, 5), (cx + k * 17.5, 164, -7, 5.2), (cx + k * 18.5, 168, -9, 5.4)], lambda co: B, count=900, seed=7 + k)
        soft('leg', [(cx + k * 12, 175, -8, 7), (cx + k * 14, 176, -14, 7.4)], lambda co, k=k: mix(B, C, sstep(1.1, .85, el(*sheet_xy(co)[:2], cx + k * 14, 176, 4.6, 4.8)) * (co.y < -.38)), count=1000, seed=10 + k)
    h = soft('head', [(cx, 140, -1, (17.5, 15.5, 15.5)), (cx, 146, -12, (8.5, 7, 6.6))], lambda co: mix(mix(B, D, sstep(134, 126, sheet_xy(co)[1]) * .4), C, sstep(1.12, .9, el(*sheet_xy(co)[:2], cx, 146, 8.6, 7)) * (co.y < -.12)), count=2600, seed=2)
    for k in (-1, 1): button(cx + k * 7.2, 137.6, h, 2.2)
    ball('nose', P(cx, 142.8, skin_at(h, cx, 142.8, 1.7)), (3.1 / SHEET, 1.8 / SHEET, 2.1 / SHEET), stuff('#4A2C24', None, 9, rough=.3, coat=.4, bump=0), 24); stitch([[(cx, 144.6), (cx, 147.4)], [(cx - 3.4, 147), (cx - 1.6, 148.9), (cx, 147.4), (cx + 1.6, 148.9), (cx + 3.4, 147)]], '#4A2C24', .62, h); bow(cx, 156.5, -13, '#E2557F', 1.05)
@thing((138, 104, 232, 198), q=82, sat=1.28, gain=1.03)
def toy_carrot():
    part(''); O, O2, G, G2 = map(srgb, ('#F26C12', '#D24E08', '#5BA32E', '#3C7C20')); cx = 184
    k = lambda y: abs(sin((y - 140) * .36)) ** .35
    o = soft('root', [(cx + (y - 160) * -.10, y, 0, (w, w * .8, 5)) for y, w in ((142, 14.5), (146, 16), (151, 16), (156, 15), (161, 13.6), (166, 11.6), (171, 9.4), (175.5, 7), (179, 4.6))], lambda co: mix(O2, O, k(sheet_xy(co)[1])), count=3800, seed=1, it=2)
    for x, y, r, h, d in ((-9, 133, -34, 9, 1), (9, 133, 34, 9, 1), (-4.5, 129, -14, 11.5, 3), (5, 129.5, 15, 11, 2), (0, 127, 0, 13, -1)): plush(egg('leaf', cx + 1.5 + x, y, d, 4.6, h, 3.4, r), lambda co: mix(G2, G, sstep(142, 120, sheet_xy(co)[1])), 1.8, 900, 44, seed=int(x) + 20)
    for q in (-1, 1): button(cx + 1 + q * 6.2, 149, o, 2.1); ball('cheek', P(cx + 1 + q * 10, 153.4, skin_at(o, cx + 1 + q * 10, 153.4, 2.1)), (2.3 / SHEET, .9 / SHEET, 1.7 / SHEET), stuff('#F9A08A', None, 9, rough=.9, bump=0), 16)
    stitch([[(cx + 1 - 3.4, 153), (cx + 1, 155.6), (cx + 1 + 3.4, 153)]], '#6E3214', .8, o); stitch([[(cx - 12, 159), (cx - 6, 160.4)], [(cx + 4.5, 166.5), (cx + 8, 165.6)], [(cx - 6.5, 171), (cx - 2.6, 171.8)]], '#C24E10', .6, o)
@thing((138, 104, 232, 198), q=82, sat=1.28, gain=1.03)
def toy_tali():
    part(''); W, C, K, B, PK = map(srgb, ('#FFFAF2', '#F0E2CF', '#2B2427', '#7A4A2E', '#F2A3A0')); cx = 184; cy = 143
    soft('body', [(cx, 169, 2, (13.5, 14, 11.5)), (cx, 160, 1, (9.5, 9, 9))], lambda co: mix(mix(W, C, sstep(166, 180, sheet_xy(co)[1]) * .5), K, sstep(1.1, .9, el(*sheet_xy(co)[:2], cx + 9.5, 167, 6.5, 6.5))), seed=1)
    for k in (-1, 1):
        o = puff('ear', [(0, -.02), (.10, .06), (.135, .18), (.10, .31), (.03, .40), (-.05, .36), (-.12, .24), (-.12, .10)], .035, skin_mat('p'), 2, .7, 70, (0, .16)); o.scale = (k, 1, 1); move(o, P(cx + k * 9.5, cy - 6.5, 1), (4, k * 27, 0))
        inner = lambda co, k=k: el(*sheet_xy(co)[:2], cx + k * 14, cy - 16, 3.5, 6.5); plush(o, lambda co, k=k: mix(K if k < 0 else W, PK, sstep(1.15, .7, inner(co)) * .85 * (co.y < 0)), 1.5, 900, 40, seed=5 + k)
        soft('paw', [(cx + k * 5, 168, -10, 4), (cx + k * 5.2, 174, -11.5, 4), (cx + k * 5.4, 179, -13.5, 4.6)], lambda co: W, count=800, seed=8 + k); soft('leg', [(cx + k * 13, 177, -5, 6), (cx + k * 14.5, 179.5, -10, 4.8)], lambda co: mix(W, C, .3), count=800, seed=12 + k)
    def hc(co):
        x, y, d = sheet_xy(co); c = mix(W, K, sstep(1.08, .92, min(el(x, y, cx + 9.6, cy - 2.5, 7.6, 9), el(x, y, cx + 13, cy + 3, 4, 5))) * (d < 8)); c = mix(c, K, sstep(1.1, .8, el(x, y, cx - 7, cy - 13.5, 5, 3.5))); c = mix(c, B, sstep(1.05, .7, el(x, y, cx + 8, cy - 8.5, 2.2, 1.6)) * (d < 0)); return mix(c, W, sstep(1.1, .85, el(x, y, cx, cy + 7, 6.5, 5.6)) * (d < 0))
    h = soft('head', [(cx, cy - 1, 0, (16.5, 14.5, 15)), (cx, cy + 6.5, -11, (6.8, 6.4, 5.4))], hc, count=2600, seed=2)
    for k in (-1, 1): button(cx + k * 7.8, cy + 1, h, 2.8)
    ball('nose', P(cx, cy + 4, skin_at(h, cx, cy + 4, 1.7)), (2.5 / SHEET, 1.6 / SHEET, 1.8 / SHEET), stuff('#241A1C', None, 9, rough=.2, coat=.6, bump=0), 24); stitch([[(cx, cy + 5.6), (cx, cy + 7.8)], [(cx - 3, cy + 7.4), (cx - 1.4, cy + 9), (cx, cy + 7.8), (cx + 1.4, cy + 9), (cx + 3, cy + 7.4)]], '#3A2A2C', .58, h)
    ring('collar', 9.2 / SHEET, 1.7 / SHEET, cloth('#E2557F'), P(cx, 156.6, -1), (8, 0, 0), (1, 1, 1.1)); ball('tag', P(cx, 159.6, -11.4), (2.3 / SHEET, 1 / SHEET, 2.3 / SHEET), brass(), 20)

# ---- combed out: tufts of his loose fur ----
def tuft(seed, l):   # soft little wads, each combed its own way: (x, y, half width, half height, turn, pull)
    RND.seed(seed); part(''); g = list(map(srgb, ('#D06C22', '#A9500F', '#EBA04A', '#FBDDB2')))
    for i, (x, y, a, b, t, (px, pz)) in enumerate(l):
        o = ball('fluff', tuple(Q(x, y, i - 1)), (a / SHEET, b / SHEET, b / SHEET), skin_mat('p'), 24); o.rotation_euler = (0, rad(t), 0)
        plush(o, lambda co, i=i: mix(g[i % 3], g[(i + 1) % 4], .5 + noise.noise(co * 16) * 1.3), 4.6, 330, 34, (px, 0, pz), .42, .30, seed + i, thick=.5)
@thing(at0=True, px=1.7, q=84, sat=1.34, shrink=.36, spp=2)
def fluff0(): tuft(3, [(-2.2, .8, 2.6, 1.1, -18, (-.7, -.1)), (1.8, -.6, 2.6, 1.2, -12, (.7, .35)), (.2, 1.4, 1.8, 1.0, 10, (.2, -.6))])
@thing(at0=True, px=1.7, q=84, sat=1.34, shrink=.36, spp=2)
def fluff1(): tuft(8, [(-1.6, -1.2, 2.2, 1.2, 24, (-.6, .5)), (1.6, .9, 2.8, 1.1, 30, (.7, -.5)), (-.6, 1.6, 1.6, .9, -20, (-.5, -.5))])

# ================= the work =================
places = {}
for name in (THINGS if NAMES == 'all' else NAMES.split(',')):
    try:
        f, o = THINGS[name]; clear(); RND.seed(5); f(); flush()
        cover = None
        for k in sorted((k for k in PARTS if k != 'guide'), reverse=True): n = name + ('-' + k if k else ''); o = {**THINGS[name][1]}; o['px'] = o['pxb'] if k == 'back' else o['px']; view(o); a = shot(o, k); a = unseen(a, o, *cover) if k == 'back' and cover and name in ('tub', 'nest') else a; save(a, n, o, places); cover = (a[..., 3], o)
    except Exception: traceback.print_exc()
json.dump(places, open(f'{OUT}/places-all.json', 'w'))
