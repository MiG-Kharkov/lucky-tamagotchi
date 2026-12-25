# What Lucky wears on his face, neck and body, and what he holds: one function each, sewn on his own model (bunny.py).
#   Blender -b -P wear_body.py -- <out dir> <ids, all, clothes or props> [px per unit 4] [samples 64]
# Everything is in the units of his 200×210 sheet: x to the right, y down, d away from us (his chest is about d -40).
# L('neck') starts a layer: the picture is <id>-neck.webp; for a thing he holds L('') → prop-<id>.webp and
# L('__pp-net') → a part that moves. What of him lies over a thing is taken out of its picture: with his own pictures
# (`cut`: the chin over a scarf, the feet over a shirt, hair by hair), or with his bare skin standing in the scene as a
# hole (`hold`: the paws round a pearl). `cast`: what only throws a shadow. `on`: where the thing's own soft shadow falls.
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from world import *
import numpy as np, json, traceback
from math import sin, cos, pi, hypot, radians as rad, atan2
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, NAMES = argv[0], argv[1] if len(argv) > 1 else 'all'
PX, SPP = float(argv[2]) if len(argv) > 2 else 4.0, int(argv[3]) if len(argv) > 3 else 64
os.makedirs(OUT, exist_ok=True)
ROOT = os.path.join(HERE, '../..')
ITEMS = {}
def wear(looks=None, **o):    # looks: the same thing in several colours, {suffix: arguments}; px, spp: times more; cut, hold, cast, on: by layer
    o.setdefault('px', .8)
    def deco(f):
        n = f.__name__.rstrip('_')
        for k, a in (looks or {'': ()}).items(): ITEMS[n + k] = (f, a, o)
        return f
    return deco
def prop(looks=None, **o):
    o.setdefault('px', .75)
    def deco(f):
        n = 'prop-' + f.__name__.rstrip('_')
        for k, a in (looks or {'': ()}).items(): ITEMS[n + k] = (f, a, o)
        return f
    return deco

# ================= the stage: he himself, from his own script =================
def model(script):
    src = open(os.path.join(HERE, script)).read().split('every = [o for')[0]; keep = sys.argv
    import kit; hair, kit.fur = kit.fur, lambda *a, **k: None      # his skin is enough here
    sys.argv = ['x', '--', OUT, 'all', str(PX), '8', '0']; ns = {'__file__': os.path.join(HERE, script), '__name__': 'guide'}
    exec(compile(src, script, 'exec'), ns); sys.argv = keep; kit.fur = hair; return ns['sc'], ns['parts']
def tree(objs):
    vs, fs = [], []
    for o in objs: n = len(vs); vs += [o.matrix_world @ v.co for v in o.data.vertices]; fs += [[n + i for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(vs, fs)
class S: pass
def begin(who):
    sc, parts = model('bunny.py' if who == 'lucky' else 'tali.py'); S.who, S.sc, S.parts, S.T, S.bare, S.hole = who, sc, {}, {}, {}, {}
    for k, l in parts.items():
        g = 'ears' if k.startswith('ear') else 'paws' if k.startswith('paw') else k
        S.parts.setdefault(g, []).extend(l); S.parts[k] = l
    for k, l in S.parts.items():
        S.T[k] = tree(l); S.bare[k], S.hole[k] = [], []
        for o in l:
            q = link(bpy.data.objects.new(k + '_bare', o.data)); q.visible_camera = False; S.bare[k].append(q)
            q = link(bpy.data.objects.new(k + '_hole', o.data)); q.is_holdout = True; d = q.modifiers.new('d', 'DISPLACE'); d.strength = R(3); d.mid_level = 0; S.hole[k].append(q)
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.data.energy *= {'key': 1.35, 'fill': .55, 'ground': .6, 'rim': 1.0}[o.name.split('.')[0]]     # a little more shape than his fur needs
    sc.view_settings.view_transform = 'Khronos PBR Neutral'; sc.view_settings.look = 'None'; sc.view_settings.exposure = -.10
    sc.cycles.film_transparent_glass = True; sc.cycles.max_bounces = 8; sc.cycles.transparent_max_bounces = 24; sc.cycles.samples = SPP
    # metal and gloss need something to show: for them the room is bright above and warm and dim below; the rest sees the even studio
    t = sc.world.node_tree; bg = t.nodes['Background']; bg.inputs[1].default_value = .52; N = lambda n: t.nodes.new('ShaderNode' + n)
    co, se, r, lp, mx = N('TexCoord'), N('SeparateXYZ'), N('ValToRGB'), N('LightPath'), N('Mix'); mx.data_type = 'RGBA'; mr = N('MapRange'); mr.inputs['From Min'].default_value = -1
    t.links.new(co.outputs['Generated'], se.inputs[0]); t.links.new(se.outputs[2], mr.inputs[0]); t.links.new(mr.outputs[0], r.inputs[0]); e = r.color_ramp.elements
    e[0].position, e[0].color = .2, (.30, .20, .20, 1); e[1].position, e[1].color = .82, (1.25, 1.25, 1.25, 1); m = e.new(.5); m.color = (.55, .50, .55, 1)
    t.links.new(lp.outputs['Is Glossy Ray'], mx.inputs['Factor']); mx.inputs[6].default_value = (.97, .96, .98, 1); t.links.new(r.outputs[0], mx.inputs[7]); t.links.new(mx.outputs[2], bg.inputs[0])
    S.keep = set(bpy.data.objects); S.cam = sc.camera
    if who == 'lucky': S.rad = radii()

# how far his skin is from his middle at each height and turn (0 is the front, 90 his left, our right), smoothed: cloth
# lies on the round of him, not in the dents
def radii():
    ys, n = range(96, 206), 72; t = np.zeros((len(ys), n))
    for i, y in enumerate(ys):
        for j in range(n):
            a = 2 * pi * j / n; h = S.T['body'].ray_cast(P(100, y, 5), Vector((sin(a), -cos(a), 0))); t[i, j] = h[3] * SHEET if h[0] is not None else np.nan
    for i in range(len(ys)):
        if np.isnan(t[i]).any(): t[i] = t[i - 1] if i else 10
    for _ in range(3): t = np.maximum(t, (np.roll(t, 1, 1) + np.roll(t, -1, 1)) / 2)   # over the hollows
    for _ in range(2): t = (np.roll(t, 1, 1) + 2 * t + np.roll(t, -1, 1)) / 4; t[1:-1] = (t[:-2] + 2 * t[1:-1] + t[2:]) / 4
    return t
def skin(y, a, off=0):         # a point round him: height, turn in degrees, how far off the skin
    t = S.rad; i = min(max(y - 96, 0), len(t) - 1.001); j = (a % 360) / 5; i0, j0 = int(i), int(j) % 72; u, v = i - i0, j - int(j); j1 = (j0 + 1) % 72
    r = (t[i0, j0] * (1 - v) + t[i0, j1] * v) * (1 - u) + (t[i0 + 1, j0] * (1 - v) + t[i0 + 1, j1] * v) * u + off
    return P(100 + r * sin(rad(a)), y, 5 - r * cos(rad(a)))
def front(x, y, off=0, on='head'):     # the nearest skin to us at this place of the sheet
    t = S.T[on] if isinstance(on, str) else on; h = t.ray_cast(P(x, y, -300), Vector((0, 1, 0)))
    if h[0] is None: q = t.find_nearest(P(x, y, 0)); return q[0] + q[1] * R(off)
    return h[0] + h[1] * R(off)
def depth(x, y, off=0, on='head'): return front(x, y, 0, on).y * SHEET - off

# ================= pictures =================
DEF = {   # layer: cut by these pictures of his, holes, shadows from, its soft edge falls on
    'back': ((), (), ('body',), ()), 'body': (('feet',), (), ('head', 'ears', 'paws'), ('body',)), 'under': ((), (), (), ('head',)), 'over': ((), ('ears',), (), ('head', 'ear-l', 'ear-r')),
    'neck': (('head', 'ear-l', 'ear-r'), (), ('paws', 'head'), ('body',)), '': ((), (), (), ()),
}
LAY = {}
def L(name):
    if LAY: flush()
    S.lay = name; LAY.setdefault(name, [])
def flush():
    for o in bpy.data.objects:
        if o not in S.keep and not any(o in l for l in LAY.values()): LAY[S.lay].append(o)
def flat_alpha(names, box, px):      # where his pictures are, on the sheet
    x0, y0, w, h = box; W, H = round(w * px), round(h * px); out = np.zeros((H, W), np.float32); pl = json.load(open(f'{ROOT}/img/{S.who}/places.json'))
    for n in names:
        k = f'_{S.who}_{n}'
        if k not in FLAT:
            im = bpy.data.images.load(os.path.abspath(f'{ROOT}/img/{S.who}/{n}.webp')); iw, ih = im.size; FLAT[k] = np.array(im.pixels[:], np.float32).reshape(ih, iw, 4)[::-1, :, 3].copy(); bpy.data.images.remove(im)
        a = FLAT[k]; X, Y, pw, ph = pl[n]; ih, iw = a.shape
        xs, ys = ((np.arange(W) + .5) / px + x0 - X) * iw / pw, ((np.arange(H) + .5) / px + y0 - Y) * ih / ph; okx, oky = (xs >= 0) & (xs < iw), (ys >= 0) & (ys < ih)
        g = np.zeros((H, W), np.float32); g[np.ix_(oky, okx)] = a[np.ix_(ys[oky].astype(int), xs[okx].astype(int))]; out = np.maximum(out, g)
    return out
FLAT = {}
def blur(a, s):
    k = int(s * 3) + 1; g = np.exp(-(np.arange(-k, k + 1) / s) ** 2 / 2); g /= g.sum(); a = np.pad(a, k)
    a = np.apply_along_axis(lambda r: np.convolve(r, g, 'same'), 1, a); a = np.apply_along_axis(lambda r: np.convolve(r, g, 'same'), 0, a); return a[k:-k, k:-k]
def still(c, al, r=3):      # takes the grain out of what is half clear (gauze, glass), but keeps its edges and veins
    mid = (al > .02) & (al < .97)
    if not mid.any(): return c, al
    l = c.mean(-1) * al; W = np.zeros_like(al); A = np.zeros_like(al); C = np.zeros_like(c); q = np.pad(al, r); p = np.pad(l, r); k = np.pad(c, ((r, r), (r, r), (0, 0))); h, w = al.shape
    for i in range(2 * r + 1):
        for j in range(2 * r + 1):
            a2, l2 = q[i:i + h, j:j + w], p[i:i + h, j:j + w]; g = np.exp(-((i - r) ** 2 + (j - r) ** 2) / (r * r) - ((a2 - al) / .16) ** 2 - ((l2 - l) / .14) ** 2); W += g; A += g * a2; C += (g * (a2 + .001))[..., None] * k[i:i + h, j:j + w, :]
    n = A / W; return np.where(mid[..., None], C / (A + .001 * W)[..., None], c), np.where(mid, n, al)
def bounds(objs):
    dg = bpy.context.evaluated_depsgraph_get(); lo, hi = np.full(3, 1e9), np.full(3, -1e9)
    for i in dg.object_instances:
        o = i.object
        if o.original not in objs or o.type not in ('MESH', 'CURVE'): continue
        me = o.to_mesh(); n = len(me.vertices)
        if n: a = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', a); m = np.array(i.matrix_world); a = a.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]; lo, hi = np.minimum(lo, a.min(0)), np.maximum(hi, a.max(0))
        o.to_mesh_clear()
    return lo[0] * SHEET + 100, 202 - hi[2] * SHEET, hi[0] * SHEET + 100, 202 - lo[2] * SHEET
def shoot(name, lay, objs, o, places):
    sc = S.sc; px = PX * o.get('px', 1); cut_, hold, cast, on = (o.get(k, {}).get(lay, d) for k, d in zip(('cut', 'hold', 'cast', 'on'), DEF.get(lay, DEF[''])))
    for g, w in ((S.parts, ()), (S.bare, cast), (S.hole, hold)):
        for l in g.values():
            for b in l: b.hide_render = True
        for k in w:
            for b in g[k]: b.hide_render = False
    for l in LAY.values():
        for b in l: b.hide_render = b not in objs
    x0, y0, x1, y1 = bounds(objs); m = 7 if on else 2; x0, y0 = max(-140, x0 - m), y0 - m; w, h = min(x1 + m, 340) - x0, min(y1 + m, 230) - y0; W, H = math.ceil(w * px), math.ceil(h * px); w, h = W / px, H / px
    sc.camera.data.ortho_scale = max(w, h) / SHEET; sc.camera.location = P(x0 + w / 2, y0 + h / 2, -900); sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.cycles.samples = int(SPP * o.get('spp', 1)); f = f'{OUT}/{name}'; sc.render.filepath = f + '.png'; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f + '.png'); a = np.array(im.pixels[:], np.float32).reshape(H, W, 4)[::-1].copy(); bpy.data.images.remove(im); os.remove(f + '.png')
    c, al = a[..., :3], a[..., 3]; l = c @ np.array([.213, .715, .072], np.float32); c = np.clip(l[..., None] + (c - l[..., None]) * o.get('sat', 1.12), 0, 1)
    c, al = still(c, al); c = np.clip(c, 0, 1)
    if cut_: al = al * (1 - flat_alpha(cut_, (x0, y0, w, h), px))
    if lay == 'back' or o.get('behind'):     # what his body and head always hide needn't be kept: smaller files (his ears move, so they don't count)
        al = al * (1 - np.clip((blur(flat_alpha(('body', 'head'), (x0, y0, w, h), px), 2.6 * px) - .9) / .09, 0, 1))
    s = o.get('shade', .5)
    if on and s:     # its own soft shadow on his fur
        t = blur(np.roll(al, (round(1.6 * px), round(.5 * px)), (0, 1)), 1.9 * px) * s * flat_alpha(on, (x0, y0, w, h), px) * ((1 - flat_alpha(cut_, (x0, y0, w, h), px)) if cut_ else 1); g = al + t * (1 - al)
        c = (c * al[..., None] + np.array([.29, .13, .07], np.float32) * (t * (1 - al))[..., None]) / np.maximum(g, .002)[..., None]; al = g
    al = np.where(al < .012, 0, np.where(al < .985, np.round(al * o.get('steps', 24)) / o.get('steps', 24), 1)); ys, xs = np.where(al > 0)
    if not len(xs): print('EMPTY', name); return
    i0, i1, j0, j1 = max(0, ys.min() - 1), min(H, ys.max() + 2), max(0, xs.min() - 1), min(W, xs.max() + 2)
    b = np.dstack([c, al]).astype(np.float32)[i0:i1, j0:j1][::-1]; q = bpy.data.images.new(name, j1 - j0, i1 - i0, alpha=True); q.pixels = b.ravel().tolist(); q.filepath_raw = f + '.webp'; q.file_format = 'WEBP'; q.save(quality=o.get('quality', 80)); bpy.data.images.remove(q)
    places[name] = [round(x0 + j0 / px, 2), round(y0 + i0 / px, 2), round((j1 - j0) / px, 2), round((i1 - i0) / px, 2)]
def clear():
    for o in list(bpy.data.objects):
        if o not in S.keep: bpy.data.objects.remove(o)
    LAY.clear(); MATS.clear()
    for l in (bpy.data.meshes, bpy.data.curves, bpy.data.materials):
        for x in list(l):
            if not x.users: l.remove(x)

# ================= stuff =================
MATS = {}
def M(c, rough=.36, coat=.4, sub=.06, sheen=0, metal=0, glow=.05, bump=0, scale=60, **k):   # one material per look; bump: a nap or a grain
    key = (c, rough, coat, sub, sheen, metal, glow, bump, scale, str(k))
    if key not in MATS:
        m = MATS[key] = mat('m', srgb(c), rough, sub=sub, coat=coat, metal=metal, emit=(srgb(c), glow), **k); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Coat Roughness'].default_value = .1
        if sheen: b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Sheen Roughness'].default_value = .4; b.inputs['Sheen Tint'].default_value = (*mix(srgb(c), (1, 1, 1), .55), 1)
        if bump: nap(m, scale, bump)
    return MATS[key]
def nap(m, scale=60, strength=.3, dist=.02, detail=3):
    t = m.node_tree; b = t.nodes['Principled BSDF']; n, u, co = (t.nodes.new('ShaderNode' + x) for x in ('TexNoise', 'Bump', 'TexCoord')); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    u.inputs['Strength'].default_value = strength; u.inputs['Distance'].default_value = dist; t.links.new(co.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal']); return m
def wool(c, **k): return M(c, rough=.9, coat=0, sub=.1, sheen=.5, bump=.5, scale=130, **k)
def cloth(c, **k): return M(c, rough=.8, coat=0, sub=.05, sheen=.35, bump=.18, scale=170, **k)
def felt(c, **k): return M(c, rough=.95, coat=0, sub=.08, sheen=.6, bump=.6, scale=90, **k)
def satin(c, **k): return M(c, rough=.33, coat=.12, sub=.02, sheen=.25, **k)
def shiny(c, **k): return M(c, rough=.2, coat=1, **k)
def leather(c, **k): return M(c, rough=.5, coat=.25, sub=0, bump=.35, scale=70, **k)
def gold(c='#FFC83A', rough=.2): return M(c, rough=rough, coat=.4, sub=0, metal=.85, glow=.14)
def steel(c='#C9CEDA', rough=.24): return M(c, rough=rough, coat=.3, sub=0, metal=.85, glow=.06)
def light(c, p=1.0): return M(c, rough=.5, coat=0, sub=0, glow=p)
def nodes(m): t = m.node_tree; return t, t.nodes['Principled BSDF'], t.nodes['Material Output'], (lambda n: t.nodes.new('ShaderNode' + n))
def tinted(**k):       # takes its colours from the vertices ('Col')
    m = M('#FFFFFF', glow=0, **k)
    if 'at' not in m.node_tree.nodes: t, b, o, N = nodes(m); a = N('VertexColor'); a.name = 'at'; a.layer_name = 'Col'; t.links.new(a.outputs[0], b.inputs['Base Color']); t.links.new(a.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .06
    return m
def thin(m, a, edge=None):       # lets what is behind through: a is how much of it is there; edge: more of it where it turns away
    m = m.copy(); t, b, o, N = nodes(m); mx, tr = N('MixShader'), N('BsdfTransparent'); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(b.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0]); mx.inputs[0].default_value = a
    if edge is not None:
        l = N('LayerWeight'); l.inputs[0].default_value = .35; r = N('MapRange'); r.inputs['To Min'].default_value = a; r.inputs['To Max'].default_value = edge; t.links.new(l.outputs['Facing'], r.inputs[0]); t.links.new(r.outputs[0], mx.inputs[0])
    return m
def lens(c='#DDF3FF', a=.08, edge=.5): return thin(mat('lens', srgb(c), .04, coat=1, emit=(srgb(c), .4)), a, edge)
def glitter(m, scale=34, tilt=.9, metal=.6):   # small flakes, each turned its own way
    m = m.copy(); t, b, o, N = nodes(m); v, co, g, ad, sc_, sb, no = N('TexVoronoi'), N('TexCoord'), N('NewGeometry'), N('VectorMath'), N('VectorMath'), N('VectorMath'), N('VectorMath'); v.inputs['Scale'].default_value = scale
    sb.operation = 'SUBTRACT'; sb.inputs[1].default_value = (.5, .5, .5); sc_.operation = 'SCALE'; sc_.inputs['Scale'].default_value = tilt * 2; no.operation = 'NORMALIZE'
    for x, y in ((co.outputs['Object'], v.inputs['Vector']), (v.outputs['Color'], sb.inputs[0]), (sb.outputs[0], sc_.inputs[0]), (sc_.outputs[0], ad.inputs[0]), (g.outputs['Normal'], ad.inputs[1]), (ad.outputs[0], no.inputs[0]), (no.outputs[0], b.inputs['Normal'])): t.links.new(x, y)
    b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = .25; return m
def ramp(m, stops, axis='y', lo=0, hi=210):   # colours along the sheet's x or y: [(place 0..1, colour)…]
    m = m.copy(); t, b, o, N = nodes(m); g, s, mr, r = N('NewGeometry'), N('SeparateXYZ'), N('MapRange'), N('ValToRGB'); t.links.new(g.outputs['Position'], s.inputs[0]); a, z = (P(lo, 0), P(hi, 0)) if axis == 'x' else (P(0, lo), P(0, hi)); i = 0 if axis == 'x' else 2
    t.links.new(s.outputs[i], mr.inputs[0]); mr.inputs['From Min'].default_value = a[i]; mr.inputs['From Max'].default_value = z[i]; t.links.new(mr.outputs[0], r.inputs[0]); cr = r.color_ramp
    while len(cr.elements) < len(stops): cr.elements.new(.5)
    for e, (p, c) in zip(cr.elements, stops): e.position = p
    for e, (p, c) in zip(cr.elements, stops): e.color = (*srgb(c), 1)
    t.links.new(r.outputs[0], b.inputs['Base Color']); t.links.new(r.outputs[0], b.inputs['Emission Color']); return m
def holed(m, hs):      # clean round holes in cloth: [(x, y, rx, ry)…]
    m = m.copy(); t, b, o, N = nodes(m); g, s = N('NewGeometry'), N('SeparateXYZ'); t.links.new(g.outputs['Position'], s.inputs[0]); last = None
    def op(k, x, y=None, z=None):
        n = N('Math'); n.operation = k
        for i, q in enumerate((x, y, z)):
            if q is None: continue
            if hasattr(q, 'links'): t.links.new(q, n.inputs[i])
            else: n.inputs[i].default_value = q
        return n.outputs[0]
    for x, y, rx, ry in hs:
        c = P(x, y); q = op('ADD', op('POWER', op('DIVIDE', op('SUBTRACT', s.outputs[0], c.x), R(rx)), 2), op('POWER', op('DIVIDE', op('SUBTRACT', s.outputs[2], c.z), R(ry)), 2)); f = op('GREATER_THAN', q, 1); last = f if last is None else op('MULTIPLY', last, f)
    mx, tr = N('MixShader'), N('BsdfTransparent'); t.links.new(last, mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(b.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0]); return m

# ================= shapes, all in the sheet's units =================
def spline(pts, n=6, closed=False):   # a smooth line through the points (any number of coordinates)
    p = [np.array(a, float) for a in pts]; N = len(p); out = []; g = (lambda i: p[i % N]) if closed else (lambda i: p[max(0, min(N - 1, i))])
    for i in range(N if closed else N - 1):
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for k in range(n): t = k / n; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [tuple(q) for q in (out if closed else out + [p[-1]])]
def corners(pts, r=2, n=7):   # a polygon with its corners rounded
    out = []; N = len(pts)
    for i in range(N):
        b = Vector(pts[i][:2]); a, c = Vector(pts[i - 1][:2]) - b, Vector(pts[(i + 1) % N][:2]) - b; q = pts[i][2] if len(pts[i]) > 2 else r
        p0, p1 = b + a.normalized() * min(q, a.length * .48), b + c.normalized() * min(q, c.length * .48)
        for k in range(n + 1): t = k / n; out.append(tuple(p0 * (1 - t) ** 2 + b * 2 * t * (1 - t) + p1 * t * t))
    return out
def even(pts, N, closed=True):   # N points at even steps along a line
    p = np.array(list(pts) + ([pts[0]] if closed else []), float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; t = np.linspace(0, d[-1], N, endpoint=not closed)
    return [tuple(q) for q in np.stack([np.interp(t, d, p[:, i]) for i in range(p.shape[1])], 1)]
def length(p): p = np.array(p, float); return float(np.linalg.norm(np.diff(p, axis=0), axis=1).sum())
def star(x, y, r, r2, n=5, turn=-90): return [(x + (r if i % 2 == 0 else r2) * cos(rad(turn) + pi * i / n), y + (r if i % 2 == 0 else r2) * sin(rad(turn) + pi * i / n)) for i in range(2 * n)]
def heart(x, y, s, n=90): return [(x + s * sin(t) ** 3, y - s * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t) + 2.2) / 15.5) for t in [2 * pi * i / n for i in range(n)]]
def oval(x, y, a, b, n=64, f=0, t=360): return [(x + a * cos(rad(f + (t - f) * i / n)), y + b * sin(rad(f + (t - f) * i / n))) for i in range(n if t - f == 360 else n + 1)]
def rrect(x, y, w, h, r, n=8): return corners([(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)], r, n)
def rope(name, pts, r, m, closed=False, flat=False):   # a round thread through the points (x, y, d); r: one or one for each point
    p = [P(*q) for q in pts]; cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 4; cu.use_fill_caps = True; s = cu.splines.new('POLY'); s.points.add(len(p) - 1); s.use_smooth = True; s.use_cyclic_u = closed
    rs = r if isinstance(r, (list, tuple)) else [r] * len(p)
    if len(rs) != len(p): rs = np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(rs)), rs)
    for i, q in enumerate(p): s.points[i].co = (*q, 1); s.points[i].radius = max(.0002, R(rs[i]))
    o = link(bpy.data.objects.new(name, cu)); cu.materials.append(m); return o
def threads(name, lines, r, m, tip=1.0):   # many thin ones in one thing
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = R(r); cu.bevel_resolution = 1; cu.use_fill_caps = True; cu.materials.append(m)
    for l in lines:
        s = cu.splines.new('POLY'); s.points.add(len(l) - 1); s.use_smooth = True
        for i, q in enumerate(l): s.points[i].co = (*P(*q), 1); s.points[i].radius = 1 + (tip - 1) * i / (len(l) - 1)
    return link(bpy.data.objects.new(name, cu))
def orb(x, y, d, r, m, seg=32): r = r if isinstance(r, tuple) else (r,) * 3; return ball('orb', P(x, y, d), tuple(R(q) for q in (r[0], r[2], r[1])), m, seg)   # r: (across, up, deep)
def put(o, at=None, rot=(0, 0, 0), s=1):
    if at is not None: o.location = P(*at)
    o.rotation_euler = tuple(rad(a) for a in rot); o.scale = tuple(a * s for a in o.scale); return o
def group(objs, at, rot=(0, 0, 0), s=1, c=(100, 202, 0)):   # built round the point c, then moved as one
    e = link(bpy.data.objects.new('g', None)); e.location = P(*c); bpy.context.view_layer.update()
    for o in objs:
        if o.parent is None: o.parent = e; o.matrix_parent_inverse = e.matrix_world.inverted()
    return put(e, at, rot, s)
def made(f, *a, **k): b = set(bpy.data.objects); f(*a, **k); return [o for o in bpy.data.objects if o not in b and o.parent is None]
def apply(o):
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
    if o.type == 'CURVE': bpy.ops.object.convert(target='MESH'); o = bpy.context.object
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    return o
def lathe(name, prof, m, seg=56, smooth_=5, lobes=None):   # (radius, height) from the bottom up, round its own upright axis; put() it
    pr = [(max(0, r), z) for r, z in (spline(prof, smooth_) if smooth_ else prof)]; vs, fs = [], []
    for r, z in pr:
        for j in range(seg): a = 2 * pi * j / seg; q = r * (lobes(a, z) if lobes else 1); vs.append((R(q * cos(a)), R(q * sin(a)), R(z)))
    for i in range(len(pr) - 1):
        for j in range(seg): k = (j + 1) % seg; fs.append((i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j))
    fs += [tuple(range(seg))[::-1], tuple(range((len(pr) - 1) * seg, len(pr) * seg))]; return mesh(name, vs, fs, m)
def sew(name, fn, NU, NV, m, th=1.0, closed=False, uv=(1, 1), col=None, sub=1):   # cloth: fn(u, v) → a point of the world, u and v 0…1
    vs, fs = [], []; nu = NU if closed else NU + 1
    for i in range(nu):
        for j in range(NV + 1): vs.append(fn(i / NU, j / NV))
    for i in range(NU):
        for j in range(NV): a, b = i * (NV + 1) + j, ((i + 1) % nu) * (NV + 1) + j; fs.append((a, a + 1, b + 1, b))
    o = mesh(name, vs, fs, m)
    if col:
        a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for i in range(nu):
            for j in range(NV + 1): a.data[i * (NV + 1) + j].color = (*col(i / NU, j / NV), 1)
    if th: s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = R(th); s.offset = 0
    if sub: b = o.modifiers.new('b', 'SUBSURF'); b.levels = b.render_levels = sub
    return o
def puff(name, pts, d, h, m, k=2.0, back=.5, N=150, c=None, rings=12, it=2, f=None):   # an outline (x, y) blown up like a cushion; d: its depth or a function of (x, y); f(x, y, s) adds to its front
    p = even(pts, N); cx, cy = c or tuple(np.mean(p, 0)); dd = d if callable(d) else (lambda x, y: d); vs, fs = [], []; tot = 2 * rings
    for i in range(tot + 1):
        a = pi * i / tot; s = sin(a); y = (1 - s ** k) ** (1 / k) if s < 1 else 0; y = -h * y if i < rings else h * back * y
        for q in p: X, Y = cx + (q[0] - cx) * s, cy + (q[1] - cy) * s; vs.append(P(X, Y, dd(X, Y) + y - (f(X, Y, s) if f and i < rings else 0)))
    for i in range(tot):
        for j in range(N): q = (j + 1) % N; fs.append((i * N + j, i * N + q, (i + 1) * N + q, (i + 1) * N + j))
    o = mesh(name, vs, fs, m); w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .0004
    if it: s = o.modifiers.new('s', 'SMOOTH'); s.iterations = it; s.factor = .5
    return o
def slab(name, pts, d, th, m, bevel=.8, holes=()):   # an outline (x, y) cut from a board, with round edges; its middle at depth d
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = R(max(.05, th / 2 - bevel)); cu.bevel_depth = R(bevel); cu.offset = -R(bevel); cu.bevel_resolution = 4; cx, cy = np.mean(np.array(pts), 0)[:2]
    for l in (pts, *holes):
        s = cu.splines.new('POLY'); s.points.add(len(l) - 1); s.use_cyclic_u = True
        for i, q in enumerate(l): s.points[i].co = (R(q[0] - cx), -R(q[1] - cy), 0, 1)
    o = link(bpy.data.objects.new(name, cu)); cu.materials.append(m); o.rotation_euler = (pi / 2, 0, 0); o.location = P(cx, cy, d); return o
def glass(name, pts, d, bulge, m, c=None, rings=10, N=90):   # a pane in the outline, bulging to us
    p = even(pts, N); cx, cy = c or tuple(np.mean(p, 0)); dd = d if callable(d) else (lambda x, y: d); vs = [P(cx, cy, dd(cx, cy) - bulge)]; fs = []
    for i in range(1, rings + 1):
        s = i / rings
        for q in p: X, Y = cx + (q[0] - cx) * s, cy + (q[1] - cy) * s; vs.append(P(X, Y, dd(X, Y) - bulge * (1 - s * s)))
    for j in range(N): q = (j + 1) % N; fs.append((0, 1 + j, 1 + q)); fs += [(1 + i * N + j, 1 + (i + 1) * N + j, 1 + (i + 1) * N + q, 1 + i * N + q) for i in range(rings - 1)]
    return mesh(name, vs, fs, m)
def gleam(x, y, r, d, f=200, t=262, w=2.2, a=.8, m=None):   # a window's light on glass: a thin moon, upper left
    n = 18; vs, fs = [], []; dd = d if callable(d) else (lambda X, Y: d)
    for i in range(n + 1):
        u = i / n; g = rad(f + (t - f) * u); h = w * sin(pi * u) ** .7 / 2
        for k in (-1, 1): X, Y = x + (r + k * h) * cos(g), y + (r + k * h) * sin(g); vs.append(P(X, Y, dd(X, Y)))
        if i: b = 2 * i; fs.append((b - 2, b - 1, b + 1, b))
    return mesh('gleam', vs, fs, m or thin(mat('gleam', (1, 1, 1), .5, emit=((1, 1, 1), 1.1)), a))
def bits(name, xf, m, cols=None, seg=8, box=False):   # many small plump grains in one thing: [(middle, half axes ×3)…] in the world's units
    n = seg; ring = n // 2; t = [(0, 0, 1)] + [(sin(pi * i / ring) * cos(2 * pi * j / n), sin(pi * i / ring) * sin(2 * pi * j / n), cos(pi * i / ring)) for i in range(1, ring) for j in range(n)] + [(0, 0, -1)]
    t = np.array(t)
    if box: t = np.sign(t) * np.abs(t) ** .55
    f = [(0, 1 + j, 1 + (j + 1) % n) for j in range(n)] + [(1 + i * n + j, 1 + (i + 1) * n + j, 1 + (i + 1) * n + (j + 1) % n, 1 + i * n + (j + 1) % n) for i in range(ring - 2) for j in range(n)] + [(1 + (ring - 2) * n + j, len(t) - 1, 1 + (ring - 2) * n + (j + 1) % n) for j in range(n)]
    vs, fs = [], []
    for i, (c, x, y, z) in enumerate(xf): vs.append(t @ np.array([x, y, z]) + np.array(c)); k = i * len(t); fs += [tuple(q + k for q in p) for p in f]
    o = mesh(name, np.concatenate(vs).tolist(), fs, m)
    if cols is not None:
        a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.repeat(np.array([(*c, 1) for c in cols], np.float32), len(t), 0).ravel())
    return o
def frame(fn, u, v, e=.004):   # the point, along u, along v, outwards
    p = fn(u, v); a = fn(min(1, u + e), v) - fn(max(0, u - e), v); b = fn(u, min(1, v + e)) - fn(u, max(0, v - e)); a.normalize(); b.normalize(); n = b.cross(a); n.normalize(); return p, a, b, n
def knit(name, fn, nu, nv, col, wide, long, flip=1, plump=.62, closed=False):   # stocking stitch along u: rows of small V's; col(u, v) → colour; wide, long: one stitch's size
    xf, cs = [], []
    for i in range(nu):
        for j in range(nv):
            u = (i + .5) / nu
            for k in (-1, 1):
                v = (j + .5 + k * .25) / nv; p, a, b, n = frame(fn, u, v); n *= flip; dr = (a * long * .92 + b * k * -wide * .30); s = dr.cross(n).normalized()
                xf.append((p + n * R(wide * .12), dr * (1 / SHEET) * .80, s * R(wide * .30), n * R(wide * plump * .5))); c = col(u, v); g = 1 + .10 * (random.random() - .5); cs.append(tuple(min(1, q * g) for q in c))
    m = tinted(rough=.9, coat=0, sub=.1, sheen=.5, bump=.45, scale=150); sew(name + '_in', lambda u, v: (lambda q: q[0] - q[3] * flip * R(wide * .18))(frame(fn, u, v)), min(nu, 60), nv * 2, tinted(rough=.95, coat=0), th=.6, col=lambda u, v: tuple(q * .55 for q in col(min(.999, u), min(.999, v))), sub=0)
    return bits(name, xf, m, cs)
def stitches(name, pts, m, long=2.4, gap=1.7, r=.42, out=None):   # a seam: short threads along a line of the world's points (or of the sheet's)
    w = [Vector(q) if isinstance(q, Vector) else P(*q) for q in pts]; n = max(2, int(length([tuple(q * SHEET) for q in w]) / (long + gap))); e = [Vector(q) for q in even([tuple(q) for q in w], 2 * n + 1, False)]; xf = []
    for i in range(n):
        a, b = e[2 * i], e[2 * i + 1]; x = (b - a) * .5 * (long / (long + gap)) * 2; y = Vector((0, -1, 0)); s = x.cross(y)
        if s.length < 1e-6: continue
        s.normalize(); y = s.cross(x).normalized(); xf.append(((a + b) / 2, x * .62, s * R(r), y * R(r)))
    return bits(name, xf, m)
def strap(path, w, off, on='body', crown=.8, N=None):   # the surface of a band laid on him along (x, y) points, w wide: fn(u along, v across), and how many steps
    q = np.array(even(spline(path, 6), N or max(8, int(length(path) / 3)), False)); t = np.gradient(q, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; n = np.stack([-t[:, 1], t[:, 0]], 1); W = w if callable(w) else (lambda u: w)
    ds = np.array([on(*k) if callable(on) else front(*k, off, on).y * SHEET for k in q]); ds = np.convolve(np.pad(ds, 2, 'edge'), np.ones(5) / 5, 'valid')
    def fn(u, v):
        i = u * (len(q) - 1); a = int(min(i, len(q) - 2)); f = i - a; g = lambda z: z[a] * (1 - f) + z[a + 1] * f; c, s, k = g(q), g(n), (v - .5) * W(u); return P(c[0] + s[0] * k, c[1] + s[1] * k, g(ds) - crown * (1 - (2 * v - 1) ** 2))
    return fn, len(q) - 1
def ribbon(name, path, w, off, m, on='body', th=1.2, crown=.8, N=None): fn, n = strap(path, w, off, on, crown, N); return sew(name, fn, n, 6, m, th=th)
def ring(name, prof, m, y=145, dip=8, off=3.5, NU=96, NV=16, wave=None, fr=0, to=360, th=0):   # a roll round his neck: prof(v) → (out, down); lower in front by `dip`
    def fn(u, v):
        a = fr + (to - fr) * u; g = (1 - cos(rad(a))) / 2; e, z = prof(v); yy = y - dip * g + z + (wave(a, v)[1] if wave else 0); return skin(y - dip * g + z * .35, a, off + e + (wave(a, v)[0] if wave else 0)) + Vector((0, 0, P(0, yy).z - P(0, y - dip * g + z * .35).z))
    return sew(name, fn, NU, NV, m, th=th, closed=to - fr == 360) if m else fn
def roll(t, w, turn=-90): return lambda v: (t * cos(2 * pi * v + rad(turn)), w * sin(2 * pi * v + rad(turn)))   # an oval section: t deep, w high
def flower(x, y, d, r, c, m2='#FFE27A', n=5, face=None, tilt=0, spin=None, cup=.35, mm=None, w=.62):   # petals round a yellow middle; face: the way it looks (world)
    f = (face or Vector((0, -1, 0))).normalized(); up = Vector((0, 0, 1)); a = up.cross(f).normalized() * -1; b = f.cross(a) * -1; o = P(x, y, d); m = mm or M(c, rough=.55, coat=.05, sub=.25, sheen=.3); sp = random.random() * 70 if spin is None else spin; vs = []
    for i in range(n):
        g = rad(sp + 360 * i / n); e = a * cos(g) + b * sin(g); s = f.cross(e); q = (e + f * cup).normalized(); z = q.cross(s).normalized(); vs.append((o + e * R(r * .56) + f * R(r * cup * .5), q * R(r * .50), s * R(r * w * .72), z * R(r * .15)))
    bits('petals', vs, m, seg=16); k = o + f * R(r * .18); bits('mid', [(k, a * R(r * .27), b * R(r * .27), f * R(r * .2))], M(m2, rough=.7, coat=0, sub=.1, bump=.6, scale=160), seg=14)
def dots(name, t, at, r, m, th=.35):   # flat round spots on a shape: t is its tree
    xf = []
    for x, y in at:
        h = t.ray_cast(P(x, y, -300), Vector((0, 1, 0)))
        if h[0] is None: continue
        n = h[1]; a = n.cross(Vector((0, 0, 1))).normalized(); b = n.cross(a); xf.append((h[0], a * R(r), b * R(r), n * R(th)))
    return bits(name, xf, m, seg=16)
def solid(o): dg = bpy.context.evaluated_depsgraph_get(); bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); t = BVHTree.FromPolygons([o.matrix_world @ v.co for v in me.vertices], [p.vertices[:] for p in me.polygons]); e.to_mesh_clear(); return t

# ================= the face =================
EL, ER = 79.6, 120.4
def G(x, y=0): return -60 + 15 * ((x - 100) / 44) ** 2        # the plane of a pair of glasses, bent round his face
def arms(m, x=19, y=87, r=1.5):      # what goes back over his cheeks, under the ears
    for s in (-1, 1): rope('arm', spline([(100 + s * (20.4 + x), y, G(80 - x) + .5), (100 + s * (24 + x), y - 1, -30), (100 + s * (29 + x), y - 2, -10), (100 + s * (31 + x), y, 8)], 6), r, m)
def bridge(m, x, y, r=1.6, up=3): rope('bridge', spline([(100 - x, y, G(100 - x)), (100 - x * .5, y - up, -61), (100 + x * .5, y - up, -61), (100 + x, y, G(100 + x))], 6), r, m)
def pair(shape, r, m, pane, cx=(EL, ER), light=13, w=2.4, bulge=2.2, a=.8):   # two rims after a line, two panes, a light on each
    for c in cx:
        l = even(shape(c), 130); rope('rim', [(x, y, G(x)) for x, y in l], r, m, closed=True); glass('pane', l, lambda x, y: G(x) + .6, bulge, pane)
        if light: gleam(c, 90, light, lambda x, y: G(x) - 3.4, w=w, a=a)

@wear()
def glasses():
    L('over'); m = glitter(shiny('#FF3E8E'), 26, .5, .15); pair(lambda c: corners(star(c, 91.5, 23.4, 14.6), 5), 2.9, m, lens('#FF9BD0', .12, .5), cx=(78.2, 121.8), light=12); bridge(m, 3.2, 86.5, 2.3, 2); arms(m, 21, 86)
@wear()
def bigGlasses():
    L('over'); m = ramp(shiny('#4A2B45'), [(0, '#6B3F62'), (.5, '#3E2440'), (1, '#2C1A30')], 'y', 70, 110); pair(lambda c: oval(c, 90, 18.6, 18.2), 2.7, m, lens(), cx=(78.8, 121.2), light=14, w=3); bridge(m, 3.6, 86, 2.2, 3); arms(m, 19, 86, 2)
    for x in (62.6, 137.4): orb(x, 84.5, G(x) - 2.4, (1.2, 1.2, .8), gold())
@wear()
def heartGlasses():
    L('over'); m = shiny('#F0246E'); pair(lambda c: heart(c, 92, 20.4), 2.2, m, lens('#FF5FA2', .26, .6), cx=(78.8, 121.2), light=12.5); bridge(m, 3.2, 84, 1.9, 1.5); arms(m, 19, 84)
def tache(cs=('#4A2A19', '#5E3823', '#38200F')):
    rnd = random.Random(4)
    for s in (-1, 1):
        mid = spline([(100 + s * 1.2, 107.6), (100 + s * 10, 106.6), (100 + s * 20, 110.5), (100 + s * 29, 111.6), (100 + s * 36, 107), (100 + s * 37.5, 101.5)], 8); wd = lambda u: 5.6 * sin(pi * min(1, .16 + u * .84)) ** .8 + .3
        n = len(mid); D = [depth(x, min(y, 118), 4.5) for x, y in mid]; D = np.convolve(np.pad(D, 3, 'edge'), np.ones(7) / 7, 'valid'); ls = [[] for _ in cs]
        for i in range(520):
            k, z = rnd.uniform(-1, 1), rnd.uniform(0, 1); u0, u1 = rnd.uniform(0, .45), rnd.uniform(.62, 1); l = []
            for j in range(9):
                u = u0 + (u1 - u0) * j / 8; q = u * (n - 1); a = int(min(q, n - 2)); f = q - a; x, y, d = (mid[a][0] * (1 - f) + mid[a + 1][0] * f, mid[a][1] * (1 - f) + mid[a + 1][1] * f, D[a] * (1 - f) + D[a + 1] * f); w = wd(u); l.append((x - s * k * w * .25, y + k * w, d - 3.4 * z * (1 - k * k) ** .5 * min(1, w / 4)))
            ls[i % len(cs)].append(l)
        for l, c in zip(ls, cs): threads('hair', l, .34, M(c, rough=.38, coat=.2, sub=0), tip=.3)
        rope('core', [(x, y, d + .4) for (x, y), d in zip(mid, D)], [max(.3, wd(i / (n - 1)) * .8) for i in range(n)], M(cs[2], rough=.8, coat=0))
@wear(shade=.6)
def moustache(): L('over'); tache()
def nose_(): orb(100, 103, -58, 10.2, shiny('#F5283C', sub=.15), 48)
@wear()
def clownNose(): L('over'); nose_()
def on_head(x, y): return depth(x, y, 4.4)
@wear(shade=.6)
def eyepatch():
    L('over'); m = felt('#2B2630', glow=.03); D = lambda x, y: -52 + ((x - 118) / 17) ** 2 * 4 + ((y - 90) / 17) ** 2 * 2
    puff('patch', [(x, y + (2.2 if y < 90 else 0)) for x, y in oval(120.5, 91, 17, 15.5)], D, 2.6, m, k=3); stitches('s', [(x, y, D(x, y) - 2.5) for x, y in [(120.5 + 14 * cos(rad(a)), 91 + 12.4 * sin(rad(a)) + (2.2 if sin(rad(a)) < 0 else 0)) for a in range(0, 361, 6)]], cloth('#FFFFFF'), 2.2, 1.6, .42)
    w = felt('#FFFDF6'); F = lambda x, y: D(x, y) - 2.2                      # a bunny with two bones under it, cut from white felt
    puff('skull', oval(120.5, 91, 5.4, 4.8), F, 1.4, w); [puff('e', [(120.5 + k * 2.6 + q * cos(rad(k * 12)) - z * sin(rad(k * 12)), 84.2 + z * cos(rad(k * 12)) + q * sin(rad(k * 12))) for q, z in oval(0, 0, 1.6, 4.4, 40)], F, 1.2, w) for k in (-1, 1)]
    for k in (-1, 1): rope('bone', [(120.5 - k * 7, 96.2, F(114, 96) - .6), (120.5 + k * 7, 100.6, F(127, 100) - .6)], 1.0, w); [orb(120.5 + e * k * 7.2, 98.4 + e * 2.2 + g, F(120 + e * 7, 98) - .6, 1.35, w, 14) for e in (-1, 1) for g in (-1, 1)]
    for k in (-1, 1): orb(120.5 + k * 2.1, 91, F(120, 91) - 1.6, (1.05, 1.3, .5), M('#2B2630', .5, 0), 14)
    s = leather('#35303B'); ribbon('band', [(52, 66), (66, 73), (84, 79), (106, 86)], 4.2, 4, s, 'head', .9); ribbon('band2', [(134, 94), (142, 97.5), (152, 102)], 4.2, 4, s, 'head', .9)
@wear(spp=1.5)
def snorkel():
    L('over'); o = shiny('#FF7E1F'); k = M('#2A2F3A', .45, .3); Y = lambda x: 4.2 * max(0, 1 - ((x - 100) / 11) ** 2)
    out = [(x, y - (Y(x) if y > 92 else 0)) for x, y in even(rrect(100, 90, 88, 37, 16), 160)]; rope('skirt', [(x, y, G(x) + 1.6) for x, y in out], 4.2, M('#FF9A3D', .5, .2, sub=.2), closed=True); rope('rim', [(100 + (x - 100) * .985, 90 + (y - 90) * .96, G(x) - 1.6) for x, y in out], 2.4, o, closed=True)
    glass('pane', out, lambda x, y: G(x) - .4, 2.6, lens('#9FDCFF', .16, .5)); gleam(82, 92, 17, lambda x, y: G(x) - 4.4, 205, 262, 3.4); gleam(124, 92, 17, lambda x, y: G(x) - 4.4, 205, 262, 2.8, .6)
    ribbon('strap', [(48, 86), (56, 88)], 9, 6, k, 'head'); ribbon('strap2', [(144, 88), (152, 86)], 9, 6, k, 'head')
    y = shiny('#FFCB1F'); p = spline([(136, 121, -60), (146, 119, -60), (156, 111, -56), (161, 98, -52), (162, 80, -46), (162, 55, -40), (160, 33, -34)], 8); rope('tube', p, 4.6, y); rope('tip', spline([(160.2, 36, -34.4), (159, 24, -32), (156.5, 15, -30)], 6), 5.4, shiny('#FF4F9A')); orb(133, 121.5, -60, (4.4, 4, 3.4), k); rope('clip', [(148, 88, -50), (163, 87, -48)], 3, k); rope('ringk', [(162, 90, -49), (162, 84, -47)], 5.6, k)
@wear(shade=.6)
def aviator():
    L('over'); b = gold('#D9A24A', .28); l = leather('#8A5230'); ribbon('band', [(50, 80), (64, 81), (100, 76), (136, 81), (150, 80)], 10, 4, l, 'head', 1.4)
    for e in (-1, 1): stitches('st', [front(x, 80.2 - 4 * (1 - abs(x - 100) / 36) + e * 3.8, 6.2) for x in range(58, 143, 4)], cloth('#F2D9B0'), 2, 1.6, .36)
    for c in (78.6, 121.4):
        ci = lambda r: [(x, y) for x, y in oval(c, 90, r, r)]; rope('pad', [(x, y, G(x) + 2.4) for x, y in ci(18)], 4.2, l, closed=True); rope('rim', [(x, y, G(x) - 1) for x, y in ci(16.4)], 2.3, b, closed=True); rope('rim2', [(x, y, G(x) - 2.6) for x, y in ci(14.6)], .8, gold('#FFE08A'), closed=True)
        glass('pane', ci(15.6), lambda x, y: G(x) - .6, 2.6, lens('#A8E4FF', .15, .5)); gleam(c, 90, 11.5, lambda x, y: G(x) - 4.6, w=2.8)
        for a in (30, 90, 150, 210, 270, 330): orb(c + 18.8 * cos(rad(a)), 90 + 18.8 * sin(rad(a)), G(c + 18.8 * cos(rad(a))) - 2, .95, b, 12)
    rope('bridge', spline([(95.5, 87, -61), (100, 85.6, -62.5), (104.5, 87, -61)], 5), 2.2, b)
@wear()
def monocle():
    L('over'); g = gold('#FFC530', .16); c = ER + .2; rope('rim', [(x, y, G(x) - 1) for x, y in oval(c, 90, 16, 15.8)], 2.3, g, closed=True); rope('knurl', [(x, y, G(x) - 3) for x, y in oval(c, 90, 16, 15.8)], .7, gold('#FFE9A0'), closed=True); glass('pane', oval(c, 90, 15, 15), lambda x, y: G(x), 2.6, lens('#E2F4FF', .10, .5)); gleam(c, 90, 11.8, lambda x, y: G(x) - 4, w=2.8)
    orb(134.2, 98, G(134) - 2, 1.9, g, 16); p = even(spline([(134.5, 99.5, -54), (138, 112, -52), (135, 126, -54), (126, 138, -58), (116, 146, -60)], 10), 34, False); xf = []
    orb(115, 147, -60, (2.6, 2.6, 1.6), g, 20); orb(115, 147, -62, 1.2, shiny('#E8305A'), 14)
    for i, q in enumerate(p[:-1]):
        a = (Vector(P(*p[i + 1])) - P(*q)); a.normalize(); s = a.cross(Vector((0, -1, 0))).normalized(); n = Vector((0, -1, 0)); s, n = (s, n) if i % 2 else (n, s); xf.append((q, a, s, n))
    for q, a, s, n in xf:     # small links, every other one on its edge
        c0 = P(*q); cu = [c0 + a * R(1.55) * cos(t) + s * R(1.0) * sin(t) for t in [2 * pi * i / 12 for i in range(12)]]; rope('link', [((v.x * SHEET + 100), 202 - v.z * SHEET, v.y * SHEET) for v in cu], .42, g, closed=True)

def ninja(c, tails, thread=None):     # a band with two holes for his eyes, tied behind; the tails fly
    cs = ['#FF6B8B', '#FFA24C', '#FFE066', '#6FD68A', '#6FB8FF', '#A98BFF']; rb = c == 'rainbow'; dark = not rb and sum(srgb(c)) < .3; th = cloth(thread or ('#8F86A0' if dark else '#FFFFFF'))
    top = lambda x: 74.5 - 7 * max(0, 1 - ((x - 100) / 54) ** 2) + 1.4 * math.exp(-((x - 100) / 9) ** 2); bot = lambda x: 97.5 + 10.5 * sstep(3, 19, abs(x - 100)) - 3 * sstep(30, 52, abs(x - 100)); hs = [(EL, 90, 14.6, 13.9), (ER, 90, 14.6, 13.9)]
    D = lambda x, y: min(depth(x, y, 3.6), 5) - (.7 * sin(y * .62 + 2.2 * sin(x * .11)) + .5 * sin(x * .5 + y * .2)) * sstep(18, 40, abs(x - 100)); fn = lambda u, v: (lambda x: P(x, top(x) + (bot(x) - top(x)) * v, D(x, top(x) + (bot(x) - top(x)) * v)))(46 + 108 * u)
    a = mat('band', srgb('#FFFFFF' if rb else c), .8, sub=.05, emit=(srgb('#FFFFFF' if rb else c), .05)); nap(a, 170, .2); a.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = .35
    if rb: a = ramp(a, [(i / 5, q) for i, q in enumerate(cs)], 'x', 54, 146)
    sew('band', fn, 72, 16, holed(a, hs), th=1.4); b = mat('hem', srgb('#FFFFFF' if rb else c), .8, emit=(srgb('#FFFFFF' if rb else c), .10))
    if rb: b = ramp(b, [(i / 5, q) for i, q in enumerate(cs)], 'x', 54, 146)
    for x, y, rx, ry in hs: rope('hem', [(p, q, D(p, q) - .7) for p, q in oval(x, y, rx + .3, ry + .3, 72)], 1.05, b, closed=True); stitches('hs', [(p, q, D(p, q) - 1.2) for p, q in oval(x, y, rx + 2.6, ry + 2.6, 72)][:73] , th, 1.9, 1.7, .3)
    for f, o in ((top, 2.2), (bot, -2.0)): stitches('st', [(x, f(x) + o, D(x, f(x) + o) - 1.1) for x in range(58, 143, 2)], th, 2.2, 1.8, .32)
    if tails is not None: L(tails)
    t = cloth(cs[5] if rb else c); t2 = cloth(cs[4] if rb else c)
    for p, w, q in (([(146, 76, 6), (162, 66, 10), (180, 55, 14), (197, 57, 12), (207, 50, 12)], 8.5, t), ([(146, 80, 9), (166, 74, 13), (184, 72, 15), (198, 81, 13), (206, 92, 13)], 8, t2)):
        s = spline(p, 8); n = len(s) - 1; fn2 = lambda u, v, s=s, n=n, w=w: (lambda c, d: P(c[0] - d[1] * (v - .5) * w * (.75 + .4 * u), c[1] + d[0] * (v - .5) * w * (.75 + .4 * u) + (4 * (v - .5) if u > .99 else 0), c[2] + 2.6 * sin(u * 8 + v * 2) + (.5 + 1.0 * u) * sin(v * 9 + u * 6)))(np.array(s[int(u * n)]), (lambda e: e / np.linalg.norm(e[:2]))(np.array(s[min(n, int(u * n) + 1)]) - np.array(s[max(0, int(u * n) - 1)])))
        sew('tail', fn2, n, 12, q, th=1.1)
@wear(shade=.6)
def mask(): L('under'); ninja('#EA3F90', 'over')

# ================= the neck =================
PINKS = lambda u: srgb('#FFC3DD') if int(u) % 6 in (4, 5) else srgb('#F5468F')
RAINBOW = ['#FF5A7E', '#FF9A3D', '#FFDB4D', '#5FD07D', '#55AEFF', '#9F80FF']
def scarf_(col, tailcol, tassel):       # a knitted roll with one end hanging at his side
    f = ring('scarf', roll(4.6, 8.2), None, y=147, dip=9, off=3.4, wave=lambda a, v: (.9 * sin(rad(a) * 5 + 1) * sin(2 * pi * v), .8 * sin(rad(a) * 3))); knit('scarf', f, 74, 9, lambda u, v: col(u), 4.2, 4.1)
    t, n = strap([(125, 148), (133, 160), (140, 174), (144, 190)], 15, 5.5, 'body', crown=1.8); knit('tail', t, 12, 4, lambda u, v: tailcol(u), 4.0, 4.2)
    k = lambda u, v: P(123.5 + 7.2 * sin(2 * pi * v) * .8 + (u - .5) * 3, 137.5 + 17 * u, depth(124, 145, 11, 'body') - 3.6 * cos(2 * pi * v) - 2 * sin(pi * u)); knit('knot', k, 5, 7, lambda u, v: tailcol(.02), 3.4, 3.8, flip=-1)
    e = [t(1, (i + .5) / 8) for i in range(8)]; rnd = random.Random(2)
    for i, q in enumerate(e): x, y, d = q.x * SHEET + 100, 202 - q.z * SHEET, q.y * SHEET; rope('fr', spline([(x, y - 1.5, d), (x + .6, y + 3, d - 1), (x + rnd.uniform(-1, 1.6), y + 8 + rnd.uniform(-1, 1), d - .5)], 4), [.95, .9, 1.05], tassel(i))
@wear(shade=.6)
def scarf(): L('neck'); scarf_(lambda u: PINKS(u * 74), lambda u: PINKS(u * 12 + 3), lambda i: wool('#F5468F'))
@wear(shade=.6)
def rainbowScarf(): L('neck'); scarf_(lambda u: srgb(RAINBOW[int(((u * 74) + 38) // 3) % 6]), lambda u: srgb(RAINBOW[int(u * 12 // 2) % 6]), lambda i: wool(RAINBOW[i % 6]))
def band_(m, y=143, dip=8, w=4, t=1.3, off=3.6): return ring('band', roll(t, w), m, y=y, dip=dip, off=off)
@wear(shade=.6)
def bowtie():
    L('neck'); v = satin('#7F5CF5'); band_(satin('#5F3FD6'), 141, 7, 3)
    d0 = depth(100, 144, 11, 'body'); spots = []
    for s in (-1, 1):
        o = puff('loop', corners([(100 + s * 1, 141), (100 + s * 14, 131.5, 4), (100 + s * 27, 129, 5), (100 + s * 29.5, 143, 8), (100 + s * 27, 157, 5), (100 + s * 14, 154.5, 4), (100 + s * 1, 145)], 2), lambda x, y: d0 + .10 * abs(x - 100), 6.4, v, k=2.4, c=(100 + s * 16, 143), f=lambda x, y, z: 1.5 * cos((y - 143) * 1.05) * max(0, 1 - abs(x - 100) / 21) - 1.2 * max(0, 1 - abs(x - 100) / 30) * (abs(y - 143) < 1.5)); t = solid(o); dots('d', t, [(100 + s * x, y) for x, y in ((12, 137.5), (12, 149), (18, 143), (24, 136), (24, 150), (18.5, 132.8), (18.5, 153.4), (27.3, 143))], 1.75, satin('#FFFFFF'))
    puff('knot', rrect(100, 143, 9.5, 12, 4), d0 - 3, 4.6, satin('#6A47E8'), f=lambda x, y, z: .5 * cos((x - 100) * 1.5))
def lei_(cs, r=8.6, leaves=True, y=147, dip=9, step=17.5):
    f = ring('l', roll(0, 0), None, y=y, dip=dip, off=6); rope('thread', [(q.x * SHEET + 100, 202 - q.z * SHEET, q.y * SHEET + 2) for q in [f(i / 60, 0) for i in range(60)]], 1.2, M('#4FA644', .6, 0), closed=True); random.seed(5); n = 13
    for i in range(-5, 6):
        a = i * step; q = f((a % 360) / 360, 0); c = P(100, y - 4, 5); o = (q - c).normalized(); x, yy, d = q.x * SHEET + 100, 202 - q.z * SHEET, q.y * SHEET; o = (o + Vector((0, -.5, .28))).normalized()
        if leaves:
            for k in (-1, 1): e = Vector((k * .62, -.2, -.75 if i % 2 else .6)).normalized(); z = e.cross(o).normalized(); bits('leaf', [(q + e * R(7.0) - o * R(1.5), e * R(5.6), z * R(2.7), o * R(.6))], M('#5DB84C', .5, .2, sub=.2), seg=14)
        flower(x, yy, d - 1.5, r, cs[i % len(cs)], face=o)
@wear(shade=.6)
def lei(): L('neck'); lei_(['#FF6CB0', '#FFC82E', '#FF4F97', '#A57BFF'])
def bell_(x, y, d, r):
    g = gold('#FFC22E', .16); orb(x, y, d, r, g, 48); rope('rim', [(x + (r + .35) * cos(t), y + .8 + .9 * sin(t) * -1, d + (r + .35) * sin(t) * -1) for t in [2 * pi * i / 60 for i in range(60)]], .95, gold('#FFDB70'), closed=True); k = M('#4A2A08', .6, 0, glow=0)
    rope('slit', [(x + q, y + r * .52 + abs(q) * -.03, d - (max(0, r * r - q * q - (r * .52) ** 2)) ** .5 + .15) for q in np.linspace(-r * .52, r * .52, 14)], .75, k); [orb(x + s * r * .55, y + r * .5, d - r * .66, 1.35, k, 14) for s in (-1, 1)]; rope('loop', [(x + 2.6 * cos(t), y - r - .6 + 2.6 * sin(t), d) for t in [2 * pi * i / 24 for i in range(24)]], .9, g, closed=True)
@wear(shade=.6)
def bell():
    L('neck'); b = band_(leather('#2F86F2', glow=.08), 143, 8, 5, 1.8); f = ring('x', roll(2.1, 4.2), None, y=143, dip=8, off=3.6)
    for v in (.04, .46): stitches('st', [f((a % 360) / 360, v) for a in range(-80, 81, 4)], cloth('#FFFFFF'), 2.2, 1.7, .36)
    for a in (-62, -44, -26, 26, 44, 62): q = f((a % 360) / 360, .25); orb(q.x * SHEET + 100, 202 - q.z * SHEET, q.y * SHEET, 1.7, gold(), 16)
    bell_(100, 151.5, depth(100, 149, 11, 'body'), 9.6)
@wear(shade=.6)
def medal():
    L('neck'); d = depth(100, 146, 8, 'body'); b = satin('#3C8DF5'); w = satin('#FFFFFF')
    for s in (-1, 1):
        p = [(100 + s * 34, 128), (100 + s * 22, 134), (100 + s * 10, 140.5), (100 + s * 2, 145)]; ribbon('rb', p, 9, 4.5 + (s > 0), b, th=.9, crown=.4); ribbon('rw', p, 2.6, 5.3 + (s > 0), w, th=.5, crown=.4)
    g = gold('#FFC22E', .18); y = 152.5; put(lathe('disc', [(0, -1.6), (11.6, -1.6), (12.6, 0), (12.2, 1.6), (10.8, 1.9), (10.2, 1.1), (0, 1.0)], g, smooth_=0), (100, y, d - 3), (90, 0, 0)); rope('beads', [(x, q, d - 4.4) for x, q in oval(100, y, 10.4, 10.4)], .5, gold('#FFE48F'), closed=True)
    puff('star', corners(star(100, y + .4, 8.4, 4.1), 1), d - 4, 2.2, satin('#FFFFFF'), k=1.3); rope('ring', [(x, q, d - 2.5) for x, q in oval(100, y - 13.4, 2.8, 2.8, 24)], 1, g, closed=True)
@wear(shade=.6, spp=1.4)
def binoculars():
    L('neck'); l = leather('#8A5230'); ring('strap', roll(.8, 2.2), l, y=143, dip=8, off=4); d = depth(100, 148, 12, 'body'); k = M('#31353F', .55, .25, bump=.5, scale=110); e = M('#454B58', .35, .5); y = 151
    for s in (-1, 1):
        c = 100 + s * 11.6; ribbon('s', [(100 + s * 20, 139.5), (100 + s * 17, 145)], 3.4, 6, l, th=1); put(lathe('b', [(0, 0), (8.6, 0), (9.6, 3), (9.6, 13), (10.4, 14), (10.6, 18), (9.6, 19.4), (8.6, 19.2), (8.2, 17.6), (8.2, 15.5), (0, 15.5)], k, smooth_=0), (c, y, d), (90, 0, 0)); rope('r', [(x, q, d - 18.6) for x, q in oval(c, y, 9.5, 9.5)], 1.05, e, closed=True)
        glass('pane', oval(c, y, 8.6, 8.6), d - 15.6, 2.4, ramp(shiny('#4DB4F0', sub=0), [(0, '#8BE0FF'), (.5, '#3D9BE8'), (1, '#5B62D8')], 'y', y - 8, y + 8)); gleam(c, y, 5.4, d - 19, w=2.2, a=.95); orb(c + 3, y + 3.4, d - 18.4, (1.3, 1.3, .3), M('#FFFFFF', glow=.8), 12)
    puff('hinge', rrect(100, y - .5, 7, 11, 2), d - 12, 3.2, e); put(lathe('knob', [(0, 0), (2.7, 0), (2.7, 5), (0, 5)], gold('#D9A24A', .3), smooth_=0, lobes=lambda a, z: 1 + .06 * cos(a * 14)), (100, y - 5, d - 15), (0, 0, 0))

# ================= the body =================
def coat(top, hem, off, m, th=1.2, NU=120, NV=30, col=None):   # cloth all round him: top and hem: the height at each turn; off(a, v): how far from his skin
    return sew('coat', lambda u, v: skin(top(360 * u) + (hem(360 * u) - top(360 * u)) * v, 360 * u, off(360 * u, v)), NU, NV, m, th=th, closed=True, col=col)
def collar(y, rise): return lambda a: y - rise * (1 - cos(rad(a))) / 2
def hem(y, up=7): return lambda a: y - up * (1 - cos(rad(a))) / 2 * (1 if cos(rad(a)) > 0 else 1)       # lower in front, as a round thing is seen
def low(x, up=7, r=66): return -up * (1 - max(0, 1 - ((x - 100) / r) ** 2) ** .5) / 2       # the same along the sheet's x
def folds(a, v, k=1.0): return k * (v ** 1.4 * (1.5 * sin(rad(a) * 9 + 1.2 * sin(v * 3)) + .9 * sin(rad(a) * 17 + 2)) + .5 * sin(v * 9 + rad(a) * 3) * v)
def seam(t, pts, m, off=.4, **k): stitches('seam', [front(x, y, off, t) for x, y in pts], m, **k)
def sleeve(m, cuff, r=13.5, trim=None):     # a short puffed sleeve; his paw, drawn over it, comes out of it
    for s in (-1, 1):
        rope('sleeve', spline([(100 + s * 38, 143, -14), (100 + s * 30, 148, -30), (100 + s * 20, 154, -42), (100 + s * 16, 160, -50)], 8), [9, r + 1.5, r + 1, r - .5], m); a = Vector((-s * .3, -.5, -.8)).normalized()
        o = P(100 + s * 16.4, 159.5, -49); e = a.cross(Vector((1, 0, 0))).normalized(); f = a.cross(e); rope('cuff', [((q.x * SHEET + 100), 202 - q.z * SHEET, q.y * SHEET) for q in [o + e * R((r + .6) * cos(t)) + f * R((r + .6) * sin(t)) for t in [2 * pi * i / 48 for i in range(48)]]], 1.7, cuff, closed=True)
def cross(t, at, cell, off=.35):         # cross-stitch: at: [(x, y, colour)…] on a cloth's tree; each one is a real little X
    by = {}
    for x, y, c in at:
        h = t.ray_cast(P(x, y, -300), Vector((0, 1, 0)))
        if h[0] is None: continue
        n = h[1]; a = Vector((0, 0, 1)).cross(n).normalized() * -1; b = n.cross(a).normalized(); p = h[0] + n * R(off)
        for k in (-1, 1): e = (a + b * k).normalized(); by.setdefault(c, []).append((p + n * R(.12 * (k + 1)), e * R(cell * .66), e.cross(n) * R(cell * .19), n * R(cell * .17)))
    for c, l in by.items(): bits('x', l, M(c, rough=.55, coat=.1, sub=0, sheen=.2, glow=.10), seg=6)
RED_, BLACK_ = '#D8182C', '#1D1A20'
def motif(dx, dy, r):        # an eight-pointed star in a rhomb, as on the old shirts
    m, a, b = abs(dx) + abs(dy), abs(dx), abs(dy)
    if m == r: return BLACK_
    if m == r - 1: return RED_
    if m < r - 2: return BLACK_ if m == 0 else RED_ if (a == b or a == 0 or b == 0 or m <= 2) else None
    return RED_ if m == r + 2 or (m == r + 3 and (a <= 1 or b <= 1)) else None
def band_grid(n, r, half):     # n cells along, half cells to each side: the motif over and over, with a border
    out = []
    for j in range(n):
        for i in range(-half, half + 1):
            p = 2 * r + 2; c = motif(i, (j + p // 2) % p - p // 2, r)
            if abs(i) == half: c = RED_ if j % 2 else BLACK_
            if abs(i) == half - 1: c = None
            if c: out.append((i, j, c))
    return out

@wear(shade=.4, px=.75, quality=72)
def vyshyvanka():
    L('body'); lin = mat('linen', srgb('#FFFCF3'), .85, sub=.05, emit=((1, .98, .93), .12)); nap(lin, 210, .35); lin.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = .3
    o = coat(collar(137, 8), hem(190, 9), lambda a, v: 7 + folds(a, v, .55) - 2.2 * sstep(.06, 0, v), lin, th=1.4); t = solid(o); c = 1.55
    cross(t, [(100 + i * c, 139.5 + j * c, q) for i, j, q in band_grid(32, 5, 8)], c)                                     # the breast
    for s in (-1, 1): cross(t, [(100 + s * (22.5 + i * c), 139 + j * c, q) for i, j, q in band_grid(32, 3, 4)], c)
    ys = lambda x: 176 + 0 * x                                                                                            # the hem, all the way round
    cross(t, [(100 + (j - 45) * c, ys(0) + 2 + low((j - 45) * c + 100, 9) + i * c, q) for i, j, q in band_grid(91, 4, 6) if abs((j - 45) * c) > 15], c)
    sleeve(lin, M(RED_, .6, 0, sheen=.3), 13.2)
    k = M(RED_, .6, 0, sheen=.3, glow=.1); f = ring('neck', roll(1.3, 2.6), k, y=138, dip=8, off=5.6); d = depth(100, 146, 10, 'body') - 1
    for s in (-1, 1): rope('cord', spline([(100 + s * 1.5, 138.5, d + 1), (100 + s * 4, 142, d - 1), (100 + s * 3.6, 147, d - 1.6)], 6), .8, k); orb(100 + s * 3.6, 148, d - 1.6, 1.7, k, 14); threads('tassel', [[(100 + s * 3.6 + .9 * cos(i), 148.6, d - 1.6 + .9 * sin(i)), (100 + s * 3.6 + 1.9 * cos(i), 154.5, d - 1.8 + 1.4 * sin(i))] for i in range(14)], .42, k)
@wear(shade=.45)
def jersey():
    L('body'); g = cloth('#17A356'); w = cloth('#FFFFFF', glow=.1); og = cloth('#FF8A2B')
    o = coat(collar(138, 8), hem(190, 9), lambda a, v: 7 + folds(a, v, .6) - 2 * sstep(.06, 0, v), g); t = solid(o)
    for y, m, r in ((188.8, w, 1.9), (184.6, og, 1.1)): rope('hem', [((q.x * SHEET + 100), 202 - q.z * SHEET, q.y * SHEET) for q in [skin(hem(y, 9)(a), a, 7.4 + folds(a, .95, .6)) for a in range(0, 360, 3)]], r, m, closed=True)
    ring('neck', roll(1.5, 2.9), w, y=139, dip=8, off=5.4); f = ring('x', roll(1.7, 0), None, y=139.6, dip=8, off=5.4); stitches('s', [f((a % 360) / 360, .25) for a in range(-80, 81, 3)], og, 2.6, 1.6, .5)
    sleeve(g, w, 13.2); d = depth(100, 146, 8.6, 'body')
    for a in (-90, 30, 150): x, y = 100 + 5.2 * cos(rad(a)), 146.6 + 5.2 * sin(rad(a)); q = [(x + 4.9 * (-sin(rad(a)) * hx + cos(rad(a)) * hy), y + 4.9 * (cos(rad(a)) * hx + sin(rad(a)) * hy)) for hx, hy in [((p - 0), (r + .1)) for p, r in [(sin(t) ** 3 * 1.05, (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t) + 2.2) / 15.5) for t in [2 * pi * i / 60 for i in range(60)]]]]; puff('leaf', q, d - .6, 1.7, w, N=80, rings=8)
    rope('stem', spline([(100, 147, d - 1), (101, 152, d - 1.2), (104, 156, d - 1)], 5), 1.1, w)
    for s in (-1, 1): p = [(100 + s * 47, y) for y in range(158, 180, 2)]; seam(t, p, w, long=3, gap=1.4, r=.9)
@wear(shade=.45)
def overalls():
    L('body'); j = M('#3F7FD6', rough=.85, coat=0, sub=0, sheen=.35, bump=.6, scale=190); dk = M('#2C62B4', rough=.85, coat=0, sub=0, sheen=.3, bump=.6, scale=190); th = cloth('#FFB04A', glow=.12); g = gold()
    bib = lambda a: (lambda x: 146 + 17 * sstep(36, 58, x) + 0 * x)(min(abs(a), 360 - abs(a))); o = coat(bib, hem(193, 8), lambda a, v: 6.8 + folds(a, v, .5) - 1.6 * sstep(.05, 0, v), j, th=1.8, NU=160); t = solid(o)
    seam(t, [(x, 148.6) for x in range(74, 127, 2)], th); seam(t, [(x, 189 + low(x, 8)) for x in range(40, 161, 2)], th)
    for s in (-1, 1):
        ribbon('strap', [(100 + s * 33, 130), (100 + s * 28, 138), (100 + s * 23.5, 148.5)], 8, 8.2, j, th=1.5, crown=.5); fn, n = strap([(100 + s * 33, 130), (100 + s * 28, 138), (100 + s * 23.5, 148)], 5.6, 9.4, 'body', .5)
        for v in (0, 1): stitches('q', [fn(i / 10, v) for i in range(11)], th, 2.1, 1.5, .36)
        h = front(100 + s * 23.5, 149.4, 2.4, t); x, y, d = h.x * SHEET + 100, 202 - h.z * SHEET, h.y * SHEET; put(lathe('btn', [(0, 0), (4, 0), (4.4, .8), (3.4, 1.5), (2.6, 1.1), (0, 1.2)], g, smooth_=0), (x, y, d), (90, 0, 0)); orb(x, y, d - 1.2, 1.2, gold('#FFE48F'), 14)
        seam(t, spline([(100 + s * 40, 160.5), (100 + s * 42, 167), (100 + s * 53, 170.5)], 6), th); seam(t, [(100 + s * 54, y) for y in range(163, 187, 2)], th); orb(*(lambda h: (h.x * SHEET + 100, 202 - h.z * SHEET, h.y * SHEET))(front(100 + s * 40, 161, .6, t)), 1.4, g, 14)
    d = front(100, 156, 0, t).y * SHEET; p = corners([(85, 155), (115, 155), (114, 175), (100, 180), (86, 175)], 3); puff('pocket', p, lambda x, y: front(x, y, 0, t).y * SHEET + .4, 2.4, dk, k=5, back=.1, N=110); stitches('ps', [(x, 157.2, d - 3) for x in range(87, 114, 2)], th, 2.1, 1.5, .36)
    og = M('#FF8420', .4, .3, sub=.2); rope('carrot', [(100.5, 162, d - 3.4), (100.2, 154, d - 4), (99.6, 147.4, d - 4.4), (99.4, 145.4, d - 4.4)], [4, 5, 4.6, 2.4], og); [rope('gr', [(99.6 + s * 2.2 - .6, y, d - 9.0 + abs(s) * .6), (99.6 + s * 2.2 + 1.4, y + .3, d - 9.0 + abs(s) * .6)], .4, M('#D9630D', .6, 0)) for s, y in ((-1, 149.6), (.7, 151.8), (-.4, 153.6))]
    for x, y, r in ((-6, 137.8, 1.7), (-2.4, 134.6, 1.9), (2, 135, 1.9), (6.2, 138.4, 1.7)): rope('gn', spline([(99.4, 146.4, d - 4.4), (99.4 + x * .5, 142, d - 5), (99.4 + x, y, d - 5.4)], 5), [.9, 1.7, r, .5], M('#4DAA3C' if x < 0 else '#6CC64C', .5, .2))
def frill(y, r0, r1, drop, n, amp, m, ph=0, NU=360, NV=14, lift=0, edge=None):    # one round of gauze, gathered at the waist: round flutes, lower in front
    def fn(u, v):
        a = 360 * u; q = v ** .8; z = sin(rad(a) * n + ph); w = amp * v ** 1.3 * z; p = skin(y - 2.5 * (1 - cos(rad(a))), a, r0 + (r1 - r0) * q + w * .42)
        return p + Vector((0, 0, -R(drop * v ** 1.2 * (1 + .12 * cos(rad(a))) - lift * sin(pi * v) + w * .45)))
    o = sew('frill', fn, NU, NV, m, th=0, closed=True, sub=1)
    if edge: rope('edge', [(p.x * SHEET + 100, 202 - p.z * SHEET, p.y * SHEET - .2) for p in [fn(i / 540, 1) for i in range(540)]], .6, edge, closed=True)
    return fn
@wear(shade=.45, spp=1.3)
def tutu():
    L('body'); g = lambda c, a: thin(M(c, rough=.6, coat=0, sub=0, sheen=.6, glow=.16), a, min(1, a + .35)); fs = []
    for i, (c, e, a, r, d, y) in enumerate((('#FF6DB2', '#FF4C9E', .86, 19, 24, 168), ('#FF8FC6', '#FF63AC', .72, 23, 19.5, 167), ('#FFB2D8', '#FF85BF', .62, 25, 14, 166), ('#FFD0E8', '#FFA6D2', .58, 24, 8, 165))): fs.append(frill(y, 5.5, r, d, 19 + i * 2, 2.6, g(c, a), ph=i * 1.7, lift=3, edge=satin(e, glow=.15)))
    random.seed(3); xf = []        # sequins, on the gauze itself
    for i in range(190):
        fn = random.choice(fs[1:]); a, v = random.uniform(-105, 105), random.uniform(.25, .92); p = fn((a % 360) / 360, v); s = R(random.uniform(.45, .95)); n = Vector((random.gauss(0, .5), -1, random.gauss(0, .5))).normalized(); e = n.cross(Vector((0, 0, 1))).normalized(); xf.append((p + Vector((0, -R(1.2), R(.4))), e * s, n.cross(e) * s, n * s * .3))
    bits('seq', xf, M('#FFF4FA', rough=.12, coat=1, sub=0, metal=.5, glow=.5), seg=8)
    b = satin('#F2388C'); ring('waist', roll(1.8, 4.2), b, y=161, dip=4, off=6)
    for s in (-1, 1): d = front(100 + s * 40, 163, 9, 'body').y * SHEET; put_bow(100 + s * 40, 163.5, d - 3, 7.5, satin('#FF4F9F'))
def put_bow(x, y, d, r, m, knot=None):
    for s in (-1, 1): puff('bl', corners([(x, y - 1), (x + s * r * .8, y - r * .8, 2), (x + s * r * 1.35, y - r * .5, 2.5), (x + s * r * 1.35, y + r * .5, 2.5), (x + s * r * .8, y + r * .8, 2), (x, y + 1)], 1), d, r * .42, m, N=80, rings=8, k=2.4, f=lambda X, Y, z: .5 * cos((Y - y) * 1.8) * max(0, 1 - abs(X - x) / r)); puff('tl', corners([(x, y), (x + s * r * .55, y + r * 1.6), (x + s * r * .95, y + r * 1.35), (x + s * r * .4, y)], .5), d + 1, .9, m, N=60, rings=6)
    orb(x, y, d - r * .2, (r * .3, r * .36, r * .34), knot or m, 20)

def cape_(m, y0=121, w0=36, w1=97, len_=84, deep=9, n=17, seed=0, lining=None, col=None):    # a cloak behind him: full folds, the hem in waves
    def fn(u, v):
        k = 2 * u - 1; f = sin(k * n * pi / 2 + seed + .8 * sin(k * 3)); w = w0 + (w1 - w0) * v ** .62; return P(100 + k * w + 1.6 * f * v, y0 + v * len_ - 5 * v * k * k * (1 - .4 * v) - 1.8 * f * v * v, 26 + 12 * v - deep * f * v ** .8 - 5 * v * abs(k) ** 3)
    o = sew('cape', fn, 260, 40, m, th=1.2, col=col); return fn
def clasp(y, m, r=7.4, kind='star', gem='#FF4F97'):
    d = depth(100, y, 9, 'body'); g = gold('#FFC22E', .18); put(lathe('disc', [(0, -1), (r - .6, -1), (r, 0), (r - .5, 1.4), (r - 1.8, 1.7), (r - 2.2, .9), (0, .9)], g, smooth_=0), (100, y, d - 1.5), (90, 0, 0))
    if kind == 'star': puff('star', corners(star(100, y + .3, r * .74, r * .36), .7), d - 2.4, 1.8, satin('#FFFFFF'), k=1.3, N=100)
    else: put(lathe('gem', [(0, 0), (r * .62, 0), (r * .62, .6), (r * .36, 2.8), (0, 3)], shiny(gem, sub=.1), seg=8, smooth_=0), (100, y, d - 2.2), (90, 22, 0))
def hemline(fn, m, r=1.1, v=.985, sides=True):
    p = [(q.x * SHEET + 100, 202 - q.z * SHEET, q.y * SHEET - .8) for q in ([fn(.004, i / 40) for i in range(41)] + [fn(i / 260, v) for i in range(1, 260)] + [fn(.996, 1 - i / 40) for i in range(41)] if sides else [fn(i / 260, v) for i in range(261)])]; rope('hem', p, r, m)
@wear(shade=.55)
def cape():
    L('back'); f = cape_(satin('#EE2F86')); hemline(f, gold('#FFCB45', .3), .9); L('neck'); ring('col', roll(2.6, 4.6), satin('#F0408F'), y=143, dip=9, off=4, wave=lambda a, v: (.7 * sin(rad(a) * 14), .5 * sin(rad(a) * 9))); clasp(148, None, 7.6, 'star')
@prop(px=.66, behind=True)
def heroCape(): L('__pp-cape'); f = cape_(satin('#E8232F'), seed=1.2); hemline(f, satin('#FFC93A', glow=.15), 1.0)
AUR = [(0, '#3FF0B0'), (.3, '#46D8E8'), (.55, '#5E9BFF'), (.8, '#A678FF'), (1, '#E27BFF')]
@wear(shade=.55)
def auroraCape():
    L('back'); m = M('#FFFFFF', rough=.32, coat=.3, sub=0, sheen=.4, glow=.34); f = cape_(glitter(ramp(m, AUR, 'x', 4, 196), 60, .28, .1), seed=.5); hemline(f, light('#D8FFF2', .7), .9); random.seed(8)
    for i in range(46):
        u, v = random.random(), random.uniform(.25, .95); p = f(u, v); s = random.uniform(.8, 2.4); x, y, d = p.x * SHEET + 100, 202 - p.z * SHEET, p.y * SHEET - 2.4; slab('st', corners(star(x, y, s * 1.5, s * .55, 4), .2, 3), d, .5, light('#FFFFFF', 1.0), .1)
    L('neck'); ring('col', roll(2.8, 4.8), glitter(ramp(M('#FFFFFF', rough=.35, coat=.3, sub=0, sheen=.5, glow=.25), AUR, 'x', 60, 140), 60, .28, .1), y=143, dip=9, off=4, wave=lambda a, v: (.7 * sin(rad(a) * 14), .5 * sin(rad(a) * 9)))
    d = depth(100, 148, 11, 'body'); puff('star', corners(star(100, 148.6, 10.4, 5.2), 1.6), d - 1, 4.2, gold('#FFD75A', .2), k=1.35)
@wear(shade=.5)
def grandMaster():
    v = M('#7A35D0', rough=.75, coat=0, sub=0, sheen=.9, bump=.15, scale=140, glow=.06); g = gold('#FFC530', .28)
    L('back'); f = cape_(v, w1=101, len_=85, seed=2.2, deep=9); hemline(f, g, 1.7)
    for u in [i / 36 for i in range(1, 36)]: p = f(u, .925); puff('di', [(p.x * SHEET + 100 + a, 202 - p.z * SHEET + b) for a, b in ((0, -2.1), (1.5, 0), (0, 2.1), (-1.5, 0))], p.y * SHEET - 1.4, .9, g, N=24, rings=4)
    L('body')           # a robe that crosses on his breast, a wide sash under the paws
    o = coat(collar(137, 9), hem(191, 8), lambda a, x: 7 + folds(a, x, .7), v, th=1.6); t = solid(o)
    for s in (1, -1): p = [(100 + s * 30, 131), (100 + s * 20, 139), (100 + s * 4, 150), (100 - s * 14, 163)]; ribbon('edge', p, 8.6, 1.4 + (s < 0) * 1.6, g, on=t, th=1.6, crown=.8); fn, n = strap(p, 4.6, 2.6 + (s < 0) * 1.6, t, .4); sew('e2', fn, n, 4, satin('#FF5FA2'), th=.6)
    rope('hem', [((q.x * SHEET + 100), 202 - q.z * SHEET, q.y * SHEET) for q in [skin(hem(189.5, 8)(a), a, 7.6 + folds(a, .96, .7)) for a in range(0, 360, 3)]], 2.0, g, closed=True); sleeve(v, g, 14)
    ring('sash', lambda x: (1.6 * cos(2 * pi * x - pi / 2) + .35 * sin(x * 24), 6.5 * sin(2 * pi * x - pi / 2)), satin('#FF5FA2'), y=166, dip=6, off=8.4)
    L('neck'); ring('chain', roll(1.8, 3.4), g, y=142, dip=9, off=5.4); f = ring('c', roll(1.8, 0), None, y=142.4, dip=9, off=5.8)
    for a in range(-80, 81, 10):
        if abs(a) > 8: q = f((a % 360) / 360, .25); orb(q.x * SHEET + 100, 202 - q.z * SHEET, q.y * SHEET - .4, 1.7, shiny('#FF4F97' if a % 20 else '#FFFFFF', sub=.1), 16)
    d = depth(100, 149, 13, 'body'); y = 150; put(lathe('disc', [(0, -1.4), (12, -1.4), (13, 0), (12.6, 1.8), (10.8, 2.4), (10, 1.2), (0, 1.2)], g, smooth_=0), (100, y, d - 2), (90, 0, 0)); put(lathe('en', [(0, 0), (10, 0), (9.6, .8), (0, 1.1)], shiny('#F5368A', sub=.1), smooth_=0), (100, y, d - 3.2), (90, 0, 0)); puff('star', corners(star(100, y + .5, 8.2, 4), 1), d - 4.2, 2.4, gold('#FFE27A', .16), k=1.3)
    for i in range(16): orb(100 + 11.6 * cos(2 * pi * i / 16), y + 11.6 * sin(2 * pi * i / 16), d - 4.2, .8, gold('#FFE9A0'), 10)

@wear(shade=.45)
def dinoSuit():
    gr = M('#5CC24E', rough=.95, coat=0, sub=.08, sheen=.7, bump=.9, scale=70); lt = M('#CDEFA9', rough=.95, coat=0, sub=.1, sheen=.6, bump=.7, scale=80); og = felt('#FF9430'); th = cloth('#3F9A35')
    def spike(x, y, d, a, h, w): q = lambda p, z: (x + p * cos(rad(a)) + z * sin(rad(a)), y + p * sin(rad(a)) - z * cos(rad(a))); puff('sp', corners([q(-w / 2, 0), (*q(0, h), 1.6), q(w / 2, 0)], .6), d, 2.6, og, N=70, rings=8, k=2.6, back=1)
    L('back'); tl = spline([(140, 186, 34), (160, 192, 38), (178, 188, 38), (191, 172, 34), (197, 150, 30), (195, 132, 26)], 9); rope('tail', tl, [17, 16.5, 14, 10.5, 7, 3.6, 1.6], gr); n = len(tl)
    for u, h, w in ((.30, 11, 13), (.45, 11, 12.5), (.60, 10, 11), (.74, 8.5, 9), (.87, 7, 7.5)):
        i = int(u * (n - 1)); t = np.array(tl[i + 1]) - np.array(tl[i - 1]); a = math.degrees(atan2(t[1], t[0])); r = np.interp(u, np.linspace(0, 1, 7), [17, 16.5, 14, 10.5, 7, 3.6, 1.6]); x, y = tl[i][0] - sin(rad(a)) * r * .8, tl[i][1] + cos(rad(a)) * r * .8; spike(x, y, 34, a + 180, h, w)
    for i, (x, y, a) in enumerate(((40, 193, -112), (33, 178, -92), (35, 162, -74))): spike(x, y, 12, a, 19, 18)
    L('body'); o = coat(collar(137, 8), hem(194, 7), lambda a, v: 7.6 + folds(a, v, .35) - 2 * sstep(.05, 0, v), gr, th=2); t = solid(o)
    p = oval(100, 163, 28, 27, 90); puff('belly', p, lambda x, y: front(x, y, 0, t).y * SHEET + 1, 3, lt, k=5, back=.1, N=130, rings=14, f=lambda x, y, s: -.9 * (abs(((y - 137) / 7.2) % 1 - .5) < .07)); stitches('bs', [front(x, y, .5, t) for x, y in oval(100, 163, 29.6, 28.6, 90)], th, 2.4, 1.8, .45); random.seed(2)
    for x, y, r in ((62, 162, 4), (52, 172, 3), (66, 173, 2.6), (139, 164, 4), (150, 173, 3), (136, 175, 2.4)): puff('spot', oval(x, y, r, r * .9, 40), lambda X, Y: front(X, Y, .2, t).y * SHEET, 1.1, M('#3FA338', rough=.95, coat=0, sheen=.6, bump=.8, scale=80), N=40, rings=6)
    sleeve(gr, lt, 13.6); ring('neck', roll(2, 3), lt, y=138, dip=8, off=5.4)

# ---- wings: outlines from a root, blown a little; s: 0 at the root, 1 at the edge ----
def wing(root, pts, d, m, N=200, rings=36, bow=9, col=None, back=14, n=10):
    p = even(spline(pts, 10, True), N); vs, cs = [], []; f = lambda x, y, s: d + back * s - bow * sin(pi * s)
    for i in range(rings + 1):
        s = i / rings
        for j, (x, y) in enumerate(p):
            X, Y = root[0] + (x - root[0]) * s, root[1] + (y - root[1]) * s; vs.append(P(X, Y, f(X, Y, s) + .9 * sin(j / N * 2 * pi * n) * s)); cs.append(col(j / N, s, X, Y) if col else (1, 1, 1))
    fs = [(i * N + j, i * N + (j + 1) % N, (i + 1) * N + (j + 1) % N, (i + 1) * N + j) for i in range(rings) for j in range(N)]; o = mesh('wing', vs, fs, m)
    if col: a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.array([(*c, 1) for c in cs], np.float32).ravel())
    return p, f
def both(f): f(1); f(-1)
def mir(s, l): return [(100 + s * (x - 100), y) for x, y in l]
def fairy_(up, low, c1, c2):       # gauze with a pearly edge and fine veins
    def side(s):
        for pts, c, root in ((low, c2, (112, 150)), (up, c1, (112, 138))):
            rt = mir(s, [root])[0]; m = thin(ramp(M('#FFFFFF', rough=.18, coat=.8, sub=0, sheen=.5, glow=.30), c, 'x', *((100, 212) if s > 0 else (100, -12))), .44, .8); p, f = wing(rt, mir(s, pts), 12 if c is c2 else 8, m, bow=7)
            pl = M('#FFFFFF', rough=.25, coat=.8, sub=0, glow=.45); rope('edge', [(x, y, f(x, y, 1) - .4) for x, y in p], 1.25, pl, closed=True); k = len(p); vein = thin(M('#FFFFFF', rough=.3, glow=.6), .75); ends = []
            for i in range(0, k, k // 14):
                x, y = p[i]; q = [(rt[0] + (x - rt[0]) * z, rt[1] + (y - rt[1]) * z + 5 * sin(pi * z) * (1 if i % 2 else -.6), f(0, 0, z) - .8) for z in [j / 14 for j in range(15)]]; rope('vein', q, [.75, .5, .25], vein)
            for z in (.45, .72): rope('v2', [(rt[0] + (x - rt[0]) * (z + .03 * cos(i * .44)), rt[1] + (y - rt[1]) * (z + .03 * cos(i * .44)), f(0, 0, z) - .8) for i, (x, y) in enumerate(p)], .3, vein, closed=True)
            random.seed(11 + len(pts)); xf = []
            for i in range(80): x, y = random.choice(p); z = random.uniform(.25, .97); r = R(random.choice((.5, .6, .8, 1.4))); xf.append((P(rt[0] + (x - rt[0]) * z, rt[1] + (y - rt[1]) * z, f(0, 0, z) - 1.6), Vector((r, 0, 0)), Vector((0, 0, r)), Vector((0, r * .4, 0))))
            bits('sparks', xf, light('#FFFFFF', 1.1), seg=6)
    both(side)
UPW = [(112, 138), (128, 108), (152, 74), (180, 44), (206, 30), (216, 48), (212, 82), (198, 114), (174, 138), (140, 148)]
LOW = [(112, 150), (140, 150), (172, 148), (200, 154), (213, 172), (206, 194), (184, 203), (158, 194), (132, 172)]
AQUA, LILA = [(0, '#E9FBFF'), (.45, '#A8E6FF'), (1, '#8FB8FF')], [(0, '#FFF0FB'), (.45, '#F6B8F2'), (1, '#BFA0FF')]
@wear(px=.6, spp=2, shade=0, steps=14, quality=72)
def fairy(): L('back'); fairy_(UPW, LOW, AQUA, LILA)
@prop(px=.56, spp=2, steps=14, quality=72, behind=True)
def fairyWings(): L('__zf2-wings'); fairy_(UPW, LOW, [(0, '#F4FFF4'), (.45, '#B6F5D8'), (1, '#86D8F5')], [(0, '#FFF6E0'), (.45, '#FFC6E4'), (1, '#D9A2FF')])
@wear(px=.62, shade=0, quality=72)
def dragon():
    L('back'); sk = M('#8E57F5', rough=.5, coat=.3, sub=.15, sheen=.3, bump=.35, scale=26, glow=.08); bn = M('#6A35D6', rough=.4, coat=.5, sub=.05, bump=.2, scale=40); cl = M('#FFE9B8', .3, .8, sub=.2)
    def side(s):
        tips = [(212, 62), (217, 104), (206, 146), (178, 168)]; w = (178, 42); pts = [(114, 150), (120, 122), (146, 78), w, (196, 48), tips[0], (207, 84), tips[1], (204, 126), tips[2], (190, 152), tips[3], (146, 156)]
        p = []; seq = [(114, 150), (128, 104), w, tips[0], tips[1], tips[2], tips[3], (116, 156)]
        for i in range(len(seq) - 1):      # scallops between the fingers
            a, b = np.array(seq[i], float), np.array(seq[i + 1], float); dip = (0, 0, 0, .13, .13, .14, .10)[i]; c = np.array([128, 122.]); m_ = (a + b) / 2 + (c - (a + b) / 2) * dip
            if i == 2: p += [q_ for q_ in spline([w, ((w[0] + tips[0][0]) / 2 + 6, (w[1] + tips[0][1]) / 2 - 4), tips[0]], 6)[:-1]]; continue
            p += [tuple(a * (1 - t) ** 2 + 2 * t * (1 - t) * (2 * m_ - (a + b) / 2) + b * t * t) if dip else tuple(a * (1 - t) + b * t) for t in [j / 12 for j in range(12)]]
        N = 220; q = even(mir(s, p), N); rt = mir(s, [(122, 128)])[0]; vs = []; f = lambda x, y, z: 12 + 10 * z - 5 * sin(pi * z); K = 26
        c1, c2 = srgb('#B07CFF'), srgb('#6F3BE0')
        for i in range(K + 1):
            z = i / K
            for j, (x, y) in enumerate(q): X, Y = rt[0] + (x - rt[0]) * z, rt[1] + (y - rt[1]) * z; vs.append(P(X, Y, f(X, Y, z) + 2.2 * z * cos(atan2(Y - 42, abs(X - 100) - 78) * 9)))
        o = mesh('skin', vs, [(i * N + j, i * N + (j + 1) % N, (i + 1) * N + (j + 1) % N, (i + 1) * N + j) for i in range(K) for j in range(N)], ramp(sk, [(0, '#7A42EA'), (.5, '#9D66FF'), (1, '#CB9BFF')], 'x', *((104, 214) if s > 0 else (96, -14)))); sm = o.modifiers.new('t', 'SOLIDIFY'); sm.thickness = R(1.6)
        W = mir(s, [w])[0]; rope('arm', [(*q_, 8) for q_ in spline(mir(s, [(112, 142), (126, 108), (150, 70), w]), 8)], [5.4, 4.2, 3.6, 3.6], bn)
        for x, y in mir(s, tips): e = spline([(W[0], W[1], 8), ((W[0] + x) / 2 + s * 6, (W[1] + y) / 2 - 4, 12), (x, y, 18)], 10); rope('fin', e, [3.0, 1.9, .9], bn)
        for a, l in ((-70, 13), (-30, 11)): rope('claw', [(W[0], W[1], 8), (W[0] + s * l * .6 * cos(rad(a)), W[1] + l * .6 * sin(rad(a)), 7), (W[0] + s * l * cos(rad(a + 14)), W[1] + l * sin(rad(a + 14)), 7)], [3, 2, .5], cl)
        orb(W[0], W[1], 7, 4.2, bn, 24)
    both(side)
@wear(px=.62, shade=0, quality=72)
def butterfly():
    L('back'); V_, O_, Y_, K_, Pi = map(srgb, ('#5B2BB0', '#FF8E1F', '#FFD04A', '#8B4FE0', '#FF62AC')); wt = M('#FFFFFF', rough=.6, coat=0, sheen=.4, glow=.25); m = tinted(rough=.7, coat=0, sub=.05, sheen=.7, bump=.25, scale=120)
    UP = [(112, 138), (122, 104), (146, 62), (178, 32), (206, 28), (217, 52), (213, 88), (200, 120), (176, 142), (140, 150)]; LO = [(112, 150), (142, 152), (176, 150), (202, 160), (212, 180), (202, 200), (180, 206), (156, 198), (132, 174)]
    def side(s):
        for pts, a, b, root, nv, d in ((LO, Pi, srgb('#FFB1D6'), (112, 152), 7, 13), (UP, O_, Y_, (112, 138), 8, 8)):
            def col(u, z, x, y, a=a, b=b, nv=nv):
                edge = .80 + .035 * cos(u * 2 * pi * 11); c = mix(b, a, sstep(.15, .75, z)); g = abs(((u * nv * 2.2) % 1) - .5); c = mix(c, K_, sstep(.10, .05, g * z * 1.3) * sstep(.12, .3, z)); return mix(c, V_, sstep(edge - .02, edge + .02, z))
            rt = mir(s, [root])[0]; p, f = wing(rt, mir(s, pts), d, m, N=260, rings=60, col=col, bow=6, n=4); rope('edge', [(x, y, f(x, y, 1) - .3) for x, y in p], 1.3, M('#4A2196', rough=.6, coat=.1, sheen=.4), closed=True); k = len(p)
            for i in range(0, k, k // 15):
                x, y = p[i]; r = 2.5 if (i // (k // 15)) % 2 else 1.7
                if hypot(x - rt[0], y - rt[1]) > 46: X, Y = rt[0] + (x - rt[0]) * .905, rt[1] + (y - rt[1]) * .905; puff('dot', oval(X, Y, r, r, 30), f(0, 0, .905) - .4, 1, wt, N=30, rings=5)
            e = (184, 74, 9) if pts is UP else (178, 178, 7.5); x, y = mir(s, [e[:2]])[0]; z = .62; [puff('eye', oval(x, y, e[2] * k_, e[2] * k_, 50), f(0, 0, z) - .6 - 1.0 * i, 1, M(c, rough=.7, coat=0, sheen=.6), N=50, rings=6) for i, (k_, c) in enumerate(((1, '#5B2BB0'), (.74, '#FFFFFF' if pts is UP else '#FFE27A'), (.42, '#4FC3FF' if pts is UP else '#FF4F97')))]
    both(side)

# ================= what he holds or wears for a moment: these lie over the whole of him =================
ALLHIM = ('body', 'feet', 'head', 'ear-l', 'ear-r', 'paw-l', 'paw-r'); EARS, PAWS = ('ear-l', 'ear-r'), ('paw-l', 'paw-r')
HUG = dict(on={'': ('body', 'feet') + PAWS}, shade=.45)        # held out in front of his two paws
STICK = dict(cut={'': PAWS}, on={'': ALLHIM}, shade=.35)                                                   # behind his paws
NECK = dict(cut={'': ('head',) + EARS + PAWS}, on={'': ('body',)}, shade=.55, cast={'': ('head', 'paws')})
FACE = dict(hold={'': ('ears',)}, on={'': ('head',) + EARS}, shade=.5)
BODY = dict(cut={'': ('head', 'feet') + EARS + PAWS}, on={'': ('body',)}, shade=.45, cast={'': ('head', 'ears', 'paws')})
WOOD_ = '#C48A50'
def wood(c=WOOD_, **k):
    m = M(c, rough=.5, coat=.3, sub=0, **k).copy(); t, b, o, N = nodes(m); w, co, mp, r = N('TexNoise'), N('TexCoord'), N('Mapping'), N('ValToRGB'); mp.inputs['Scale'].default_value = (14, 14, 1.6); w.inputs['Scale'].default_value = 3; t.links.new(co.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], w.inputs['Vector']); t.links.new(w.outputs[0], r.inputs[0]); e = r.color_ramp.elements
    e[0].position, e[0].color = .35, (*mix(srgb(c), (0, 0, 0), .42), 1); e[1].position, e[1].color = .65, (*srgb(c), 1); t.links.new(r.outputs[0], b.inputs['Base Color']); return m
def halo(x, y, d, r, c, a=.5, n=14):      # a soft glow: thin discs, one over another
    for i in range(n): slab('halo', oval(x, y, r * (1 - i / n) , r * (1 - i / n), 48), d - i * .05, .1, thin(light(c, 1.0), a / n * 1.6), .01)
def drop3(p): return p.x * SHEET + 100, 202 - p.z * SHEET, p.y * SHEET
def turn(f, at_, rot, s=1, *a, **k): return group(made(f, *a, **k), at_, rot, s, c=(0, 0, 0))     # a thing built round (0, 0, 0), then turned and laid in its place

@prop(**FACE)
def shades():
    L(''); m = shiny('#241A2B'); sh = lambda c: corners([(c - 18.5, 79.5, 4), (c + 18.5, 79.5, 4), (c + 16, 97, 9), (c + 7, 103.5, 9), (c - 7, 103.5, 9), (c - 16, 97, 9)], 6); pair(sh, 2.3, m, lens('#2A1736', .84, .95), cx=(78.6, 121.4), light=0)
    for c in (78.6, 121.4): gleam(c + 1, 93, 15, lambda x, y: G(x) - 3.4, 208, 250, 3.4, .75); gleam(c + 1, 93, 10.5, lambda x, y: G(x) - 3.5, 214, 246, 1.6, .55)
    p = shiny('#FF4F9A'); rope('brow', spline([(x, 78.4 - 1.6 * (1 - abs(x - 100) / 42), G(x) - 1.5) for x in (57.5, 70, 85, 100, 115, 130, 142.5)], 6), 2.5, p); arms(m, 18, 81, 2)
@prop(**FACE)
def specs(): L(''); m = shiny('#8A2C4E'); pair(lambda c: oval(c, 90, 16.4, 16), 1.7, m, lens(), light=12, w=2.6); bridge(m, 4.4, 86, 1.3, 3); arms(m, 16.5, 87, 1.2)
MASKS = {'': ('#2E2A33',), **{'_' + c[1:].lower() if c[0] == '#' else '_' + c: (c,) for c in ('#FF5FA2', '#FF3B4E', '#FF9F43', '#FFD23F', '#3CBF6B', '#4D9BFF', '#9B6BFF', 'rainbow')}}
@prop(looks=MASKS, px=.62, quality=76, cut={'': EARS}, on={'': ('head',) + EARS}, shade=.5)
def mask_(c): L(''); ninja(c, None, '#C8901A' if c == '#FFD23F' else None)
@prop(**FACE)
def clownNose_(): L(''); nose_()
@prop(**{**FACE, 'shade': .55})
def reefEyepatch(): L(''); patch_('#5A2348', '#FFD6EC')
def patch_(c, th):
    m = felt(c, glow=.05); D = lambda x, y: -52 + ((x - 118) / 17) ** 2 * 4 + ((y - 90) / 17) ** 2 * 2; puff('patch', oval(120.5, 90.5, 17, 15.5), D, 2.6, m, k=3); s = leather('#3A1830'); t = cloth(th)
    stitches('s', [(x, y, D(x, y) - 2.5) for x, y in oval(120.5, 90.5, 14, 12.4, 60, 0, 361)], t, 2.2, 1.6, .42); f = lambda x, y: D(x, y) - 3
    b = [(120.5 + 8.2 * (cos(q) - .0) - 1.5 - sin(q) ** 2 * 1.4, 90.5 + 4.9 * sin(q) * cos(q / 2)) for q in [2 * pi * i / 60 for i in range(60)]]; puff('fish', b, lambda x, y: f(x, y) + .8, 1.3, t, N=60, rings=7); orb(116.4, 89.6, f(116, 90) - .7, (.9, .9, .5), M(c, .6, 0), 12); puff('fin', corners([(127, 90.5), (132, 86), (131, 90.5), (132, 95)], .8), lambda x, y: f(x, y) + .8, 1.1, t, N=40, rings=6)
    ribbon('band', [(52, 66), (66, 73), (84, 79), (106, 86)], 4, 4, s, 'head', .9); ribbon('band2', [(134, 94), (142, 97.5), (152, 102)], 4, 4, s, 'head', .9)

# ---- long things, held between the paws, leaning to our right (k = -1: to the left) ----
def rod_(k=1, c='#C48A50', reel=True, bob=True, fish=False, grip='#2F3440'):
    X = lambda l: [(100 + k * (x - 100), y, d) for x, y, d in l]; p = spline(X([(108, 190, -44), (128, 168, -50), (160, 129, -54), (190, 88, -54), (207, 62, -52)]), 10); rope('rod', p, [2.5, 2.3, 1.8, 1.2, .8], wood(c)); rope('grip', p[:17], 3.4, M(grip, .7, .1, bump=.6, scale=110)); g = gold('#E8C06A', .25)
    if reel: x, y, d = p[17]; put(lathe('reel', [(0, -3), (6, -3), (6.4, -2), (4.2, -1.6), (4.2, 1.6), (6.4, 2), (6, 3), (0, 3)], steel(), smooth_=0), (x + k * 3, y + 6.5, d - 3), (90, 0, 0)); rope('crank', X([]) or [(x + k * 3, y + 6.5, d - 6.4), (x + k * 9, y + 9, d - 6.4)], 1, steel()); orb(x + k * 9.4, y + 9.4, d - 7, 1.8, shiny('#E8413A'), 16)
    for q in (24, 31, 38): x, y, d = p[min(q, len(p) - 1)]; rope('eye', [(x + 1.9 * cos(t) - .6 * k, y + 2.4 + 1.9 * sin(t), d - .8) for t in [2 * pi * i / 18 for i in range(18)]], .42, g, closed=True)
    x, y, d = p[-1]; e = X([(208, 64, -52), (212, 90, -52), (210, 118, -52), (207, 138 if bob else 150, -52)]); rope('line', spline(e, 6), .32, M('#FFFFFF', .4, .2, glow=.5))
    if bob: bx, by = e[-1][:2]; orb(bx, by + 3, d, 5.2, shiny('#FFFFFF', glow=.12), 32); vs = made(lambda: orb(bx, by + 2.7, d, 5.35, shiny('#F2303C'), 32))[0]; [setattr(v, 'co', v.co if v.co.z > 0 else Vector((v.co.x * .9, v.co.y * .9, 0))) for v in vs.data.vertices]; rope('pin', [(bx, by - 6, d), (bx, by - 1, d)], 1, shiny('#F2303C')); rope('hook', spline([(bx, by + 8, d), (bx, by + 13, d), (bx - 2.5, by + 15.5, d), (bx - 4.4, by + 13, d)], 6), .55, steel())
def fish_(L_=11, c='#4FA8F0', c2='#FFE9C2'):     # a small round fish, looking to the left, round (0, 0, 0)
    puff('b', [(L_ * cos(t) * (1 if cos(t) < 0 else .95), L_ * .62 * sin(t)) for t in [2 * pi * i / 60 for i in range(60)]], 0, L_ * .42, ramp(shiny(c), [(0, '#2F7FD8'), (.5, c), (.8, c2)], 'y', -L_ * .6, L_ * .6), k=2.1, back=1); m = shiny('#FF9A4A', sub=.2)
    puff('t', corners([(L_ * .8, 0), (L_ * 1.5, -L_ * .55), (L_ * 1.32, 0), (L_ * 1.5, L_ * .55)], 1.2), 0, 1.3, m, N=60, rings=6, back=1); puff('f', corners([(-L_ * .3, -L_ * .5), (L_ * .3, -L_ * .95), (L_ * .4, -L_ * .45)], 1.2), 0, 1.3, m, N=50, rings=6, back=1); puff('s', corners([(0, 0), (L_ * .42, L_ * .1), (L_ * .3, L_ * .5)], 1), -L_ * .44, .8, m, N=40, rings=5)
    orb(-L_ * .55, -L_ * .12, -L_ * .33, (L_ * .17, L_ * .17, L_ * .1), M('#FFFFFF', .2, 1), 20); orb(-L_ * .58, -L_ * .12, -L_ * .41, (L_ * .10, L_ * .10, L_ * .05), M('#20151A', .1, 1), 16)
    for i in range(3): rope('sc', [(L_ * (-.12 + i * .24) + L_ * .1 * cos(a), L_ * .3 * sin(a), -L_ * (.42 - i * .05)) for a in [rad(-60 + 12 * j) for j in range(11)]], .32, M('#CFE9FF', .3, .5))
@prop(**STICK)
def rod(): L(''); rod_()
@prop(**STICK)
def auroraRod(): L(''); rod_(-1, '#B77A48', grip='#B23A48')
@prop(**STICK)
def skyRod(): L(''); rod_(1, '#A8643A', reel=True, grip='#3A5E9E')
@prop(**HUG)
def auroraFishHand(): L(''); turn(fish_, (98, 167, -64), (0, 24, 0), 1.0, 17)
@prop(**STICK)
def marsh():      # three marshmallows on a stick, one of them toasted
    L(''); rope('stick', [(106, 192, -44), (132, 158, -52), (186, 88, -54)], [1.7, 1.6, 1.2], wood('#B98048')); a = np.array([186 - 132, 88 - 158.]); a /= np.linalg.norm(a)
    for i, c in enumerate(('#FFFDF8', '#FFB9D3', '#FFF6E6')):
        x, y = np.array([160, 121.7]) + a * (3 + i * 13.5); m = M(c, rough=.75, coat=0, sub=.35, glow=.14, bump=.2, scale=40)
        put(lathe('m', [(0, -5.6), (6.4, -5.8), (8.2, -4.2), (8.3, 0), (8.2, 4.2), (6.4, 5.8), (0, 5.6)], ramp(m, [(0, '#C9803F'), (.42, '#F3D3A4'), (.75, '#FFF6E6')], 'y', y - 9, y + 9) if i == 2 else m), (x, y, -54), (0, math.degrees(atan2(a[0], -a[1])), 0))
@prop(on={'': ALLHIM}, cut={'': PAWS}, shade=.3)
def balloonUp():
    L(''); rope('string', spline([(104, 190, -44), (118, 168, -50), (150, 132, -54), (164, 92, -54), (160, 48, -52)], 10), .55, M('#FFFFFF', .6, 0, glow=.3)); r = shiny('#F2303C', sub=.25, glow=.10); put(lathe('b', [(0, -26), (1.4, -25.5), (4, -21), (13, -9), (19.5, 5), (18, 17), (10, 24), (0, 26)], r, seg=64), (160.4, 18, -52)); put(lathe('k', [(0, 2.4), (1.6, 1.6), (3.6, -1.6), (3, -2.2), (0, -1)], r), (160.4, 46, -52)); gleam(160.4, 16, 13.5, -76, 200, 255, 5, .75); orb(167, 27, -70, (1.6, 2.2, .4), thin(light('#FFFFFF', .8), .5), 14)
@prop(on={'': ALLHIM}, shade=.25)
def reefJelly():
    L(''); pk = '#F59BEA'; rope('string', spline([(158, 166, -52), (153, 130, -54), (156, 92, -54), (166, 52, -52)], 10), 1.0, M('#E88AE0', .5, .2, sub=.3)); c = (166, 22); m = thin(ramp(shiny(pk, sub=.3, glow=.22), [(0, '#FFD3FA'), (.5, '#F59BEA'), (1, '#C27BF2')], 'y', -8, 44), .82, 1)
    vs = lathe('bell', [(0, 26), (13, 24), (24, 15), (29, 2), (29.5, -9), (27, -13), (24, -11), (20, -4), (0, -2)][::-1], m, seg=72, lobes=lambda a, z: 1 + (.035 * cos(a * 9) if z < 0 else 0)); put(vs, (*c, -52)); random.seed(4)
    for i, x in enumerate((-19, -11, -3.6, 3.6, 11, 19)): rope('t', spline([(c[0] + x, 32, -54), (c[0] + x * 1.1 + 3, 42, -54), (c[0] + x * .9 - 3, 53, -54), (c[0] + x * 1.1 + 2, 62 + (i % 3) * 5, -53)], 7), [2.2, 1.8, 1.4, .6], thin(M('#C99BFF' if i % 2 else '#FFB4EE', .3, .7, sub=.3, glow=.2), .85))
    gleam(c[0], 22, 21, -82, 200, 252, 4.6, .7); k = M('#4B1F55', .15, 1); [orb(c[0] + s * 8.6, 23, -80.5, (2.5, 3, 1.4), k, 20) for s in (-1, 1)]; [orb(c[0] + s * 8.6 - .8, 21.8, -82, (.8, .8, .4), light('#FFFFFF', 1.2), 10) for s in (-1, 1)]; rope('smile', spline([(c[0] - 4, 28.4, -80.6), (c[0], 31, -81), (c[0] + 4, 28.4, -80.6)], 6), .75, k); [orb(c[0] + s * 14, 28, -76.6, (2.8, 1.7, .6), thin(M('#FF5FA2', .6, 0, glow=.3), .5), 14) for s in (-1, 1)]
@prop(on={'__pp-net': ()})
def net():
    L('__pp-net'); rope('stick', [(150, 177, -56), (184, 70, -56)], [2.7, 2.2], wood()); rope('grip', [(150, 177, -56), (156, 158, -56)], 3.2, M('#E8413A', .6, .2, bump=.5, scale=100)); c = (190, 48); a = 17; e = lambda t, z=0: (c[0] + 22 * cos(t) * (1 - z), c[1] + 17 * sin(t) * (1 - z), -56); rope('hoop', [e(2 * pi * i / 60) for i in range(60)], 1.7, shiny('#FFFFFF', glow=.15), closed=True)
    w = M('#FFFFFF', .6, 0, glow=.35); L_ = []; bag = lambda t, z: (c[0] + 21 * cos(t) * (1 - z ** 2.4 * .82) + 7 * z, c[1] + 16 * sin(t) * (1 - z ** 2) + 30 * z, -56 + 13 * sin(t) * -0 - 14 * z * (1 - z))
    for k in (-1, 1): L_ += [[bag(2 * pi * i / 22 + k * z * 1.5, z) for z in [j / 16 for j in range(17)]] for i in range(22)]
    threads('mesh', L_, .36, w); rope('foot', [(c[0] + 7 + 3.6 * cos(t), c[1] + 30.5 + 1.6 * sin(t), -56) for t in [2 * pi * i / 16 for i in range(16)]], .7, w, closed=True)
@prop(px=.75, on={'': ALLHIM}, cut={'': PAWS}, shade=.3)
def umbrella():
    L(''); rope('stick', spline([(128, -28, -60), (143, 72, -60), (156, 158, -58), (155, 176, -56), (146, 183, -54), (136, 181, -52), (131, 173, -50)], 10), [1.5, 1.6, 1.8, 2.4, 2.8, 2.8, 2.8], wood('#A8683C')); c = (128, 14); n = 8; pk, wt = srgb('#FF4F97'), srgb('#FFFFFF')
    def fn(u, v): t = 2 * pi * u; r = 84 * sin(v * pi * .47) / sin(pi * .47); sc = 1 - abs(sin(t * n / 2)) ; rib = .06 * sc * v; lo = 7.5 * v ** 5 * abs(sin(t * n / 2)); return P(c[0] + r * cos(t) * (1 + rib * .5), c[1] - 54 * cos(v * pi * .47) / 1 + 5 - lo + 9 * sin(t) * v * -1, -60 + r * sin(t) * -.9)
    o = sew('top', fn, 160, 26, tinted(rough=.4, coat=.25, sub=.05, sheen=.3), th=1, closed=True, col=lambda u, v: pk if int(((u + 1 / 16) % 1) * 8) % 2 else srgb('#FF86BA')); t = solid(o); at_ = [(128 + r * cos(rad(a)), 14 - 26 + r * .42 * sin(rad(a)) - (62 - r) * .3) for r, k, f in ((56, 7, 0), (32, 5, 20)) for a in [f + 180 + 180 * i / (k - 1) for i in range(k)]]; dots('dots', t, [(x, y) for x, y in at_] + [(100, 2), (128, 4), (156, 2), (72, 4), (184, 4), (114, -14), (142, -14)], 4.4, cloth('#FFFFFF', glow=.12), th=.5)
    rope('tip', [(128, -33, -60), (128, -41, -60)], [2.6, 1.6], gold()); orb(128, -42, -60, 2.8, gold(), 20)
    for i in range(8): a = 2 * pi * (i) / 8; q = fn(i / 8, 1); orb(*drop3(q), 1.8, gold(), 14)
@prop(px=.48, quality=70, on={'': ALLHIM}, shade=.25)
def jungleLiana():
    L(''); p = lambda k, r=2.7: [(156 + 6 * sin(y * .021) + r * cos(y * .10 + k), y, -56 + r * sin(y * .10 + k)) for y in range(-300, 174, 4)]; [rope('v', p(k), 2.9, wood(c)) for k, c in ((0, '#7DA242'), (2.1, '#6B8E37'), (4.2, '#8FB454'))]; random.seed(3)
    for i, y in enumerate(range(150, -300, -34)):
        s = 1 if i % 2 else -1; x = 156 + 6 * sin(y * .021); m = M('#58BE4C' if i % 3 else '#3FA340', .4, .4, sub=.2); puff('leaf', [(x + s * (3 + 25 * u), y - 12 * u + k * 8.6 * sin(pi * min(1, u ** .75)) ** .9) for k, l in ((-1, range(0, 21)), (1, range(20, -1, -1))) for u in [j / 20 for j in l]], lambda X, Y: -62 + abs(X - x - 14) * .12, 1.5, m, N=70, rings=6); rope('rib', [(x + s * 4, y - .5, -64), (x + s * 26, y - 11, -62)], [.7, .3], M('#C8EFA0', .5, .1))
        if i % 3 == 1: flower(x - s * 9, y + 12, -62, 11, '#FF5F8F', n=5)
@prop(px=.75, on={'': ALLHIM}, cut={'': PAWS}, shade=.25)
def skyRope():
    L(''); q = spline([(106, 190, -46), (122, 168, -50), (152, 128, -54), (162, 60, -54), (158, 0, -54), (148, -60, -54)], 14); [rope('r', [(x + 1.7 * cos(i * .42 + k), y + .8 * sin(i * .42 + k), d + 1.7 * sin(i * .42 + k)) for i, (x, y, d) in enumerate(even(q, 150, False))], 1.75, wood(c)) for k, c in ((0, '#C9A06A'), (2.1, '#B78C55'), (4.2, '#DDB980'))]

# ---- round things, hugged ----
def bead(x, y, d, r, c='#FFF3FA'): orb(x, y, d, r, ramp(shiny(c, sub=.2, glow=.12), [(0, '#FFFFFF'), (.5, '#FFE9F6'), (1, '#CDB9F0')], 'y', y - r, y + r), 40)
@prop(**HUG)
def pearl(): L(''); bead(100, 170, -52, 16); gleam(100, 170, 10.4, -69, 200, 255, 3.6, .9)
@prop(**HUG)
def coconut():
    L(''); br = M('#6E4526', .95, 0, bump=1, scale=60); c = (100, 172, -52); put(lathe('nut', [(0, -18), (9, -16.5), (16, -9), (18.5, 0), (17.6, 7), (16.4, 7.6), (15.4, 6), (15, 0), (0, -2)], br, lobes=lambda a, z: 1 + .012 * sin(a * 23 + z)), c, (32, 0, 0)); put(lathe('meat', [(0, 4.6), (15.2, 4.6), (16.6, 6.6), (17, 7.9), (15.6, 8.4), (14.2, 6), (0, 5.4)], M('#FFFDF6', .5, .3, sub=.2, glow=.12), smooth_=0), c, (32, 0, 0)); put(lathe('milk', [(0, 5.9), (14.4, 5.9), (0, 6.1)], shiny('#FFFFFF', glow=.25), smooth_=0), c, (32, 0, 0)); random.seed(2)
    xf = [[(100 + 18.6 * cos(a) * k, 176 + 14 * sin(a) * k, -56 - 14 * (1 - k)), (100 + 20.4 * cos(a) * k, 176 + 16.4 * sin(a) * k, -57 - 14 * (1 - k))] for a, k in [(random.uniform(.2, 2.9), random.uniform(.5, 1)) for _ in range(120)]]; threads('fib', xf, .3, M('#A47A4C', .9, 0))
    st = [(104, 170, -55), (111, 142, -58), (114, 134, -58), (123, 129, -58)]; rope('straw', spline(st, 8), 1.9, shiny('#FF4F97')); [rope('sw', [(104 + 7 * u + 1.9 * cos(t), 170 - 28 * u + .5 * sin(t), -55 - 3 * u - 1.9 * abs(sin(t)) - .2) for t in [0, .8, 1.57, 2.3, 3.14]], .6, shiny('#FFFFFF')) for u in (.35, .52, .69, .86)]; flower(86, 160, -66, 6.4, '#FF8FC0')
@prop(**HUG)
def cherry():
    L(''); r = shiny('#DE1836', sub=.15, glow=.08)
    for x, y, q in ((90.5, 177, 10.6), (109.5, 179, 10.2)): orb(x, y, -56, q, r, 40); gleam(x, y, q * .62, -56 - q - 1, 200, 258, 2.8, .85)
    g = M('#6FA83C', .5, .2); rope('s1', spline([(91, 168, -57), (92, 158, -57), (100, 144, -56)], 7), [1.1, 1, 1.5], g); rope('s2', spline([(109, 170, -57), (108, 158, -57), (100, 144, -56)], 7), [1.1, 1, 1.5], g); leaf_(100, 144, 24, -14, 11, -58, '#4DAE3E')
def leaf_(x, y, l, a, w, d, c, rib='#B9E58E', bend=2.5):   # a leaf from its stalk at (x, y), pointing by a degrees
    f = lambda u, k: (x + cos(rad(a)) * l * u - sin(rad(a)) * k, y + sin(rad(a)) * l * u + cos(rad(a)) * k); pts = [f(u, k * w / 2 * sin(pi * min(1, u ** .72)) ** .85) for k, r in ((-1, range(0, 19)), (1, range(17, 0, -1))) for u in [j / 18 for j in r]]
    puff('leaf', pts, d, 1.5, M(c, .4, .4, sub=.2), N=70, rings=6); rope('rib', [(*f(.02, 0), d - 1.5), (*f(.5, 0), d - 2), (*f(.95, 0), d - 1)], [.6, .45, .2], M(rib, .5, .1)); [rope('v', [(*f(u, 0), d - 1.8), (*f(u + .16, k * w * .3), d - 1.4)], .28, M(rib, .5, .1)) for u in (.25, .45, .65) for k in (-1, 1)]
@prop(**HUG)
def cheese():
    L(''); m = M('#FFC636', .45, .3, sub=.25, glow=.06); hs = [((90, 172), 3.6), ((103, 176), 4.6), ((112, 166), 2.8), ((99, 165.5), 2.2), ((116, 179), 2.6)]; o = slab('w', corners([(77, 162), (123, 156), (125, 188), (78, 188)], 2.5), -56, 13, m, 1.8, [oval(*c, r, r * .95, 30)[::-1] for c, r in hs]); slab('top', corners([(77, 162), (106, 146), (123, 156)], 2.4), -54, 9, M('#FFDB6E', .5, .2, sub=.25, glow=.1), 1.5); slab('in', corners([(79, 163), (121, 158), (123, 186), (80, 186)], 2), -52, 8, M('#E39A1C', .6, 0, sub=.2), 1)
def conch(r=20):       # a spiral shell round (0, 0, 0), its mouth to us, the tip up left
    c = ramp(M('#FFFFFF', .35, .6, sub=.2, glow=.08), [(0, '#F4B896'), (.35, '#FFF3E6'), (.6, '#F2B79A'), (1, '#FFF1E4')], 'y', -r, r); p = []; rs = []
    for i in range(140): t = i / 139; a = t * 2 * pi * 4.2; q = r * .5 * (t ** 1.5); p.append((q * cos(a) * 1.0 - (1 - t) * r * .0, -r * .95 + r * 1.35 * t ** 1.25 + q * .28 * sin(a), -q * sin(a))); rs.append(.6 + r * .43 * t ** 1.45)
    rope('whorl', p, rs, c); x, y, d = p[-1]; puff('lip', [(x - r * .1 + r * .50 * cos(t) , y + r * .16 + r * .66 * sin(t)) for t in [2 * pi * i / 60 for i in range(60)]], d - r * .34, r * .16, M('#FFF0E2', .3, .7, sub=.2), k=2.6); puff('mouth', [(x - r * .1 + r * .33 * cos(t), y + r * .17 + r * .50 * sin(t)) for t in [2 * pi * i / 60 for i in range(60)]], d - r * .48, r * .08, ramp(shiny('#F58C86', sub=.2), [(0, '#FFB9A8'), (1, '#E2607A')], 'y', -r, r), k=2.6)
    for i in range(5): t = .58 + i * .085; j = int(t * 139); a = p[j]; put(lathe('kn', [(0, 0), (r * .09, 0), (0, r * .17)], c, seg=14, smooth_=0), (a[0] + (rs[j] * .7), a[1] - rs[j] * .75, a[2] - rs[j] * .3), (0, 35, 0))
@prop(on={'': ALLHIM}, shade=.4)
def shell(): L(''); turn(conch, (36, 84, -56), (0, -28, 0), 1.05)
@prop(**HUG)
def shellHand(): L(''); turn(conch, (100, 170, -54), (0, -28, 0), 1.0)
@prop(on={'': ALLHIM}, shade=.45)
def shield():
    L(''); p = corners([(104, 142, 5), (118, 145, 6), (132, 140, 3), (146, 145, 6), (160, 142, 5), (159, 172, 14), (132, 199, 5), (105, 172, 14)], 4); puff('rim', p, -66, 4.6, gold('#FFC63A', .25), k=4); q = [(132 + (x - 132) * .84, 168 + (y - 168) * .84) for x, y in p]; o = puff('face', q, -69, 3, tinted(rough=.25, coat=.8), k=3.4)
    a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); r, b = srgb('#E8303C'), srgb('#3C82EC')
    for i, v in enumerate(o.data.vertices): x, y, d = drop3(v.co); a.data[i].color = (*(r if (x < 132) == (y < 168) else b), 1)
    puff('carrot', corners([(124.5, 160, 4), (132, 157, 5), (139.5, 160, 4), (132.6, 184, 2)], 3), -72.4, 2.4, M('#FFA02E', .4, .5)); [puff('g', [(132 + 6 * u * sin(t_) + k * 2.6 * sin(pi * u) * cos(t_), 157.5 - 11 * u * cos(t_) + k * 2.6 * sin(pi * u) * sin(t_)) for k, l in ((-1, range(0, 11)), (1, range(9, 0, -1))) for u in [j / 10 for j in l]], -72.6, 1.6, M('#7CD85A', .4, .4), N=40, rings=5) for t_ in (-.7, 0, .7)]; g = gold('#FFE08A')
    for x, y in ((108.6, 147), (132, 145.4), (155.4, 147), (155, 172), (132, 194.4), (109, 172)): orb(x, y, -70.6, 1.7, g, 14)
@prop(**HUG)
def lolly():
    L(''); rope('stick', [(100, 201, -50), (100, 160, -52)], 2, M('#FFFFFF', .5, .2, glow=.1)); cs = ['#FF4F97', '#FFFFFF', '#FFC93A', '#FFFFFF', '#46B8F0', '#FFFFFF']; N = 240
    for k, c in enumerate(cs):     # six bands wound into each other
        pts = [((2.2 + 15.6 * t) * cos(t * 2 * pi * 1.9 + k * pi / 3), (2.2 + 15.6 * t) * sin(t * 2 * pi * 1.9 + k * pi / 3)) for t in [i / 70 for i in range(71)]]; rope('sw', [(100 + x, 157 + y, -56 + hypot(x, y) * .10) for x, y in pts], [1.4, 1.9, 2.3, 2.6, 2.9, 2.9, 2.2], shiny(c, sub=.15, glow=.08))
    orb(100, 157, -57, 2.9, shiny('#FF4F97'), 20); rope('rim', [(100 + 18.6 * cos(t), 157 + 18.6 * sin(t), -54) for t in [2 * pi * i / 60 for i in range(60)]], 2, shiny('#FFD9EA'), closed=True); gleam(100, 157, 13.6, -62, 200, 255, 3, .7); put_bow(100, 180, -56, 7, satin('#8F6CF2'))

# ---- at his feet, round his tummy ----
@prop(on={'': ('feet', 'body')}, shade=.4)
def sled():
    L(''); r = shiny('#E8303A'); w = wood('#D29A5C'); s = steel()
    for k in (-1, 1): X = lambda l: [(100 + k * (x - 100), y, d) for x, y, d in l]; rope('run', spline(X([(172, 220, 20), (168, 221, -40), (163, 219, -76), (160, 209, -92), (162, 197, -92), (168, 192, -84)]), 8), 3, s); rope('post', X([(163, 217, -66), (156, 204, -66)]), 2.8, r)
    for i in range(5): x = 100 + (i - 2) * 25.5; slab('plank', rrect(x, 205.5, 23.6, 6.6, 2.6), -72, 9, w, 1.2); orb(x - 7, 205.5, -77, 1.1, s, 12); orb(x + 7, 205.5, -77, 1.1, s, 12)
    slab('bar', rrect(100, 213.6, 128, 5, 2.4), -72, 6, r, 1.2); rope('cord', spline([(40, 197, -92), (62, 212, -96), (100, 219, -98), (138, 212, -96), (160, 197, -92)], 10), 1.2, wool('#FFD04A')); put_bow(100, 218, -100, 5, satin('#3E8EF0'))
@prop(cut={'': ('feet',) + PAWS}, on={'': ('body',)}, shade=.4)
def broom():
    L(''); rope('stick', [(60, 187, -44), (212, 178, -44)], [2.6, 2.2], wood('#B5763F')); random.seed(6); hs = [[], [], []]
    for i in range(420): t = random.uniform(-1, 1); z = random.uniform(-1, 1); hs[i % 3].append([(52, 187 + t * 4, -44 + z * 4), (34, 188 + t * 11, -44 + z * 9), (14, 188.5 + t * 14, -44 + z * 10), (random.uniform(-8, -2), 190 + t * 17, -44 + z * 10)])
    for l, c in zip(hs, ('#E8B84E', '#D39A34', '#F5D07A')): threads('straw', l, .62, M(c, .7, 0, sub=.1), tip=.6)
    for x, c in ((47, '#E8303A'), (42, '#FFFFFF'), (37, '#E8303A')): rope('tie', [(x, 187.4 + (6 + (47 - x) * .5) * cos(t), -44 + (6 + (47 - x) * .5) * sin(t)) for t in [2 * pi * i / 40 for i in range(40)]], 1.5, wool(c), closed=True)
    put(lathe('neck', [(3, 0), (5.4, 0), (5, 9), (3, 11)], gold('#D9A24A', .3), smooth_=0), (50, 187.4, -44), (0, 90, 0))
@prop(hold={'__pp-ring': ('body', 'ears', 'head', 'feet')}, on={'__pp-ring': ()}, spp=.7)
def ring_():
    L('__pp-ring'); g = gold('#FFC62E', .16); e = lambda t, r=79: (100 + r * cos(t), 158 + 15 * sin(t), -r * sin(t)); rope('hoop', [e(2 * pi * i / 160) for i in range(160)], 3.8, g, closed=True); w = shiny('#FF5FA2')
    for i in range(12): t = 2 * pi * i / 12; q = [e(t + j * .012) for j in range(-7, 8)]; rope('wrap', q, 4.15, w)
@prop(hold={'': ('body', 'ears', 'head', 'feet')}, on={'': ('paw-l', 'paw-r', 'body')}, shade=.4)
def beachPierBuoy():
    L(''); e = lambda t: (100 + 67 * cos(t), 164 + 14 * sin(t), -62 * sin(t) + 2); rd, wt = M('#E8382F', .45, .4, bump=.12, scale=90), M('#FFFFFF', .45, .4, bump=.12, scale=90, glow=.1)
    for i in range(8): t0 = 2 * pi * (i + .0) / 8 + .2; rope('seg', [e(t0 + j / 14 * 2 * pi / 8) for j in range(15)], 11.6, rd if i % 2 else wt)
    for i in range(8): t = 2 * pi * i / 8 + .2; c = e(t); rope('band', [e(t - .03), e(t + .03)], 12.1, M('#D9C49A', .8, 0, bump=.6, scale=120))
    rope('line', [(lambda q, s: (q[0], q[1] + 10.4 + 3.2 * s, q[2] - 6))(e(2 * pi * i / 160 + .2), abs(sin(i / 160 * 8 * pi))) for i in range(160)], 1.1, M('#F2DFB8', .8, 0), closed=True)

# ================= the things of the zones =================
CARROT = '#FF8420'
def carrot3(l, r, m=None):       # hangs from (0, 0, 0) down to its tip, its greens above
    n = [.12, .27, .42, .58, .72]; put(lathe('carrot', [(0, -l), (r * .16, -l * .985), (r * .42, -l * .72), (r * .78, -l * .36), (r, -l * .08), (r * .82, l * .02), (r * .3, l * .035), (0, l * .03)], m or ramp(M(CARROT, .4, .35, sub=.2), [(0, '#FF9A35'), (1, '#F8700F')], 'y', 40, 210), smooth_=9, lobes=lambda a, z: 1 - sum(.06 * math.exp(-((z + l * q) / (l * .012)) ** 2) * (cos(a + 1.57 - i * 1.4) > -.2) for i, q in enumerate(n))), (0, 0, 0))
    for i, (x, y) in enumerate(((-.8, 1.25), (.75, 1.3), (-.38, 1.7), (.4, 1.62), (0, 1.95))): rope('g', spline([(0, 1, 0), (x * r * .5, -y * r * .5, 0), (x * r, -y * r * .85, 0), (x * r * 1.25, -y * r * 1.1, 0)], 6), [r * .10, r * .16, r * .24, r * .10], M(('#4FA83A', '#6CC64C', '#58B544')[i % 3], .5, .2, sub=.15))
@prop(on={'': ALLHIM}, cut={'': PAWS}, shade=.35)
def giantCarrot(): L(''); turn(carrot3, (173, 73, -52), (0, 33, 0), 1, 136, 17)
@prop(**HUG)
def beachPierCarrot(): L(''); turn(carrot3, (108, 152, -54), (0, 14, 0), 1, 46, 11)
@prop(on={'': ALLHIM}, cut={'': PAWS}, shade=.4)
def wateringCan():
    L(''); b = shiny('#3FA9EA'); d = M('#2C86C8', .25, 1); p = (152, 164, -56)
    def can():
        put(lathe('can', [(0, -19), (17, -19), (18, -18), (18.4, -15), (17, 12), (17.6, 14), (16.6, 15), (15.4, 13), (15.4, 8), (0, 8)], b, smooth_=0), (0, 0, 0)); [rope('hoop', [(r * cos(t), y, r * sin(t)) for t in [2 * pi * i / 48 for i in range(48)]], .9, d, closed=True) for r, y in ((18.4, 12), (17.6, -8))]
        rope('spout', spline([(14, 12, 0), (27, 4, 0), (38, -14, 0), (44, -22, 0)], 8), [5.4, 4, 3, 2.7], b); put(lathe('rose', [(0, 0), (3, 0), (8.4, 6), (8.6, 7.4), (0, 8.4)], d, smooth_=0), (43, -21, 0), (0, 40, 0)); rope('top', spline([(-13, -14, 0), (-8, -28, 0), (6, -29, 0), (12, -14, 0)], 8), 2.2, d); rope('back', spline([(-16, -9, 0), (-30, -8, 0), (-32, 6, 0), (-18, 12, 0)], 8), 2.4, d)
        for a in range(5): puff('petal', oval(4.6 * cos(rad(72 * a - 90)), 1 + 4.6 * sin(rad(72 * a - 90)), 3.3, 3.3, 24), -17, 1.4, shiny('#FFFFFF'), N=24, rings=5)
        orb(0, 1, -18.4, (2.6, 2.6, 1.4), shiny('#FFD23F'), 16)
    turn(can, p, (0, 12, 0), .95)
@prop(**HUG)
def egg():
    L(''); put(lathe('egg', [(0, -17), (7, -16), (13, -9), (14.6, -1), (12.4, 9), (7.4, 16.4), (2.6, 19.2), (0, 19.6)], M('#F6D9B4', .45, .3, sub=.3, glow=.08), lobes=None), (100, 170, -52)); random.seed(4); xf = []
    for i in range(46): t, z = random.uniform(-1.2, 1.2), random.uniform(-14, 15); r = 14.6 * max(0, 1 - (abs(z + 2) / 18.6) ** 2.2) ** .5; s = R(random.uniform(.25, .75)); n = Vector((sin(t), -cos(t), 0)); xf.append((P(100 + r * sin(t), 170 - z, -52 - r * cos(t)), Vector((cos(t), sin(t), 0)) * s, Vector((0, 0, s)), n * s * .3))
    bits('fr', xf, M('#C98D5E', .6, 0), seg=8)
@prop(**HUG)
def jungleBanana():
    L(''); y = M('#FFD42E', .4, .4, sub=.2, glow=.06); p = spline([(84, 150, -56), (86, 168, -58), (98, 184, -58), (118, 190, -56)], 10); rope('b', p, [2.2, 5.6, 7.4, 8, 7.4, 5.2, 2], y); rope('edge', [(x - 1.5, y_ + .5, d - 6.8) for x, y_, d in p[5:-5]], .5, M('#F2B90C', .5, .2)); rope('st', [(84, 151, -56), (82.6, 143, -56)], [2.4, 2], M('#9FA83A', .6, .1)); orb(119.4, 190, -56, (2, 2, 2), M('#6B4A22', .8, 0), 14)
@prop(**{**NECK, 'spp': .8})
def reefPearls():
    L(''); f = ring('p', roll(0, 0), None, y=149, dip=11, off=5)
    for i in range(-8, 9): q = f(((i * 9.6) % 360) / 360, 0); x, y, d = drop3(q); r = 5.4 - abs(i) * .16; bead(x, y, d, r); orb(x - r * .34, y - r * .36, d - r * .82, (r * .24, r * .2, .3), light('#FFFFFF', 1.1), 10)
@prop(**NECK)
def jungleLei(): L(''); lei_(['#FFFFFF', '#FF4A6C', '#FFC82E', '#FF77AC'], 8.2, y=145, dip=9, step=17)
@prop(**HUG)
def dinoAmmo():       # a stone snail as old as the dinosaurs
    L(''); c = (100, 170); m = ramp(M('#E8C591', .7, .15, sub=.05, bump=.4, scale=60), [(0, '#F6DCB0'), (.5, '#DDB279'), (1, '#B98550')], 'y', 150, 190); p, rs = [], []
    for i in range(200): t = i / 199; a = t * 2 * pi * 3.1 + 2.4; q = 1.0 + 13.6 * t ** 1.25; p.append((c[0] + q * cos(a), c[1] + q * sin(a), -50 - 3 * (1 - t))); rs.append((1.0 + 5.4 * t ** 1.2) * (1 + .09 * sin(t ** .8 * 150)))
    rope('sp', p, rs, m); puff('stone', oval(100, 170, 18.4, 17.6), -48, 5, M('#8F6640', .9, 0, bump=.7, scale=40)); x, y, d = p[-1]; orb(x, y, d - 1, (5.6, 4.4, 5.8), M('#7A5230', .8, 0), 20)
@prop(px=.5, quality=70, on={'': ALLHIM}, cut={'': PAWS}, shade=.3)
def skyBalloonRide():      # the whole balloon, he looks over the basket's edge
    L(''); cs = ['#FF6E8C', '#FFDC6B', '#62BEFF', '#FFFFFF']; put(lathe('env', [(17, -78), (24, -68), (46, -40), (62, -4), (64, 24), (52, 54), (28, 73), (0, 80)], tinted(rough=.42, coat=.15, sub=.1, sheen=.3), seg=144, smooth_=6, lobes=lambda a, z: 1 - .045 * abs(cos(a * 8)) ** 6), (100, -46, -60)); o = bpy.data.objects['env']
    a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(o.data.vertices): t = (atan2(v.co.x, -v.co.y) / (2 * pi) + 1 + 1 / 32) % 1; a.data[i].color = (*srgb(cs[int(t * 16) % 4]), 1)
    rope('mouth', [(100 + 17.4 * cos(t), 32, -60 + 17.4 * sin(t)) for t in [2 * pi * i / 40 for i in range(40)]], 2.6, satin('#E2456F'), closed=True); rope('belt', [(100 + 64.6 * cos(t), -60, -60 + 64.6 * sin(t)) for t in [2 * pi * i / 80 for i in range(80)]], 1.6, satin('#FFFFFF', glow=.15), closed=True); rp = M('#B98A55', .8, 0)
    for s in (-1, 1): rope('rope', [(100 + s * 15, 34, -66), (100 + s * 63, 158, -76)], 1.2, rp); rope('rope', [(100 + s * 13, 34, -54), (100 + s * 72, 158, -40)], 1.0, rp); put_bow(100 + s * 64, 160, -84, 6, satin('#FF5F87'))
    x0, x1, y0, y1 = 30, 170, 164, 212; b = [M(c, .6, .15, sub=.05) for c in ('#D79B5E', '#C08246')]; nx, ny = 26, 9; w, h = (x1 - x0) / nx, (y1 - y0) / ny; xf = [[], []]; D = lambda x: -58 - 18 * max(0, 1 - ((x - 100) / 74) ** 2) ** .5; sh = lambda x, y: 100 + (x - 100) * (1 - .10 * (y - y0) / (y1 - y0))
    for i in range(nx):
        for j in range(ny): x, y = x0 + (i + .5) * w, y0 + (j + .5) * h; k = (i + j) % 2; xf[k].append((P(sh(x, y), y, D(x) - (2.0 if k else .6)), Vector((R(w * .60), 0, 0)), Vector((0, 0, R(h * .52))), Vector((0, R(1.7), 0))))
    for k in (0, 1): bits('wick', xf[k], b[k], box=True)
    sew('in', lambda u, v: P(sh(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v), y0 + (y1 - y0) * v, D(x0 + (x1 - x0) * u) + 1), 30, 6, M('#7E4F28', .9, 0), th=1); br = leather('#9A5A32')
    for y, r in ((162, 5), (212, 3.2)): rope('rim', [(sh(x, y), y, D(x) - 1) for x in np.linspace(x0 - 2, x1 + 2, 50)], r, br)
    for x in np.linspace(38, 162, 26): orb(x, 162, D(x) - 5.6, (.7, 2.2, .7), cloth('#F6D9A8'), 8)
@prop(on={'': ('feet', 'body')}, shade=.35, spp=.8)
def skyCloudSeat():
    L(''); b = [(P(100, 211, -50), (R(66), R(8.5), R(14)))] + [(P(x, y, d), (R(r * 1.12), R(r), R(r))) for x, y, r, d in ((24, 208, 11.5, -52), (41, 201, 14.5, -56), (62, 206, 13, -64), (82, 209, 13.5, -70), (102, 206, 14, -72), (122, 209, 13, -70), (140, 205, 14, -64), (159, 201, 15, -56), (177, 208, 11, -52), (52, 215, 9, -66), (92, 217, 8.5, -72), (131, 216, 9, -70), (166, 214, 8.5, -58))]
    o = blob('cloud', b, res=.05); smooth(o, 2); m = ramp(M('#FFFFFF', .95, 0, sub=.3, glow=.16, bump=.35, scale=14), [(0, '#FFFFFF'), (.45, '#F4F9FF'), (1, '#A9CBF2')], 'y', 188, 226); o.data.materials.clear(); o.data.materials.append(m)
AURP = [('#7B5CFF', '#3FE6A6', '#B8FFE0'), ('#5C6BFF', '#FF6FC8', '#FFD6F1'), ('#4E7BFF', '#A77BFF', '#EADCFF'), ('#5C5CFF', '#3FD8F0', '#D4FBFF')]
@prop(looks={'': AURP[0], **{f'_{i}': p for i, p in enumerate(AURP)}}, **{**NECK, 'spp': 1.2})
def auroraScarf(a, b, c):      # a piece of the northern lights, light as gauze
    L(''); st = [(0, a), (.35, b), (.6, c), (.8, b), (1, a)]; mk = lambda q, ax, lo, hi, al: thin(glitter(ramp(M('#FFFFFF', .35, .5, sub=.1, sheen=.5, glow=.55), q, ax, lo, hi), 70, .3, .05), al, 1)
    for t, w, off, dy, al in ((4.6, 9, 4, 0, .92), (2.6, 5, 7, -3, .55)): ring('roll', roll(t, w), mk(st, 'x', 58, 142, al), y=147 + dy, dip=9, off=off, wave=lambda A, v: (.9 * sin(rad(A) * 11 + 6 * v) * sin(2 * pi * v), 1.2 * sin(rad(A) * 4)), th=.6)
    for p, w, k in (([(126, 148), (136, 160), (139, 174), (150, 194)], 15, 0), ([(122, 148), (130, 163), (133, 178), (136, 200)], 12, 2.5)): fn, n = strap(p, w, 6 + k, 'body', 1.6, 24); sew('tail', lambda u, v: fn(u, v) + Vector((0, -R(1.6 * sin(v * 9 + u * 6) * u), 0)), n, 14, mk([(0, c), (.4, b), (1, a)], 'y', 146, 200, .9), th=.6)
    orb(124, 147.5, depth(124, 146, 12, 'body'), (6, 7.5, 4.6), mk([(0, c), (1, b)], 'y', 140, 156, .97), 28); random.seed(3)
    for i in range(26): q = ring('q', roll(5.2, 8.4), None, y=147, dip=9, off=4)(random.uniform(-.21, .21) % 1, random.uniform(.05, .5)); x, y, d = drop3(q); s = random.uniform(.6, 1.7); slab('st', corners(star(x, y, s * 1.5, s * .5, 4), .2, 3), d - 1.4, .4, light('#FFFFFF', 1.2), .1)
@prop(**{**HUG, 'spp': 1.6})
def fairyJar():
    L(''); c = (100, 168); halo(*c, -34, 31, '#FFF07A', .55); g = thin(M('#E4FAFF', .04, 1, sub=0, glow=.35), .14, .85); put(lathe('jar', [(0, -19), (12, -19), (15, -17), (15.6, -13), (15.6, 9), (14, 13), (11.4, 14.6), (11.4, 17)], g), (*c, -52)); w = M('#D2A16A', .8, 0, bump=.8, scale=50); put(lathe('cork', [(0, 15), (11, 15), (12, 21.4), (11, 22.6), (0, 22.6)], w, smooth_=0), (*c, -52)); rope('tie', [(100 + 12 * cos(t), 152.4, -52 + 12 * sin(t)) for t in [2 * pi * i / 40 for i in range(40)]], 1, wool('#FF5FA2'), closed=True); put_bow(100, 152.6, -65, 4.6, satin('#FF5FA2'))
    halo(100, 170, -60, 13, '#FFF59A', .9); orb(100, 170, -62, (3.6, 4.8, 3.6), light('#FFF9C8', 1.5), 24); orb(100, 164.6, -62, 2.6, M('#4A3326', .5, .3), 20)
    for s in (-1, 1): bits('wing', [(P(100 + s * 5, 166, -62), Vector((R(4.6) * s, 0, R(1.8))), Vector((R(-.7) * s, 0, R(2))), Vector((0, R(.4), 0)))], thin(M('#FFFFFF', .3, .5, glow=.5), .7), seg=14); rope('an', [(100 + s * 1, 162.6, -62.6), (100 + s * 2.6, 159.4, -62.8)], .35, M('#4A3326', .5, 0)); orb(100 + s * .95, 164.6, -64.4, .55, light('#FFFFFF', 1), 8)
    gleam(100, 168, 12, -69, 165, 215, 2.6, .8)
    for x, y, r in ((90, 160, .8), (110, 163, .9), (108, 178, .8), (92, 177, 1), (100, 157, .6)): orb(x, y, -60, r, light('#FFFBD0', 1.5), 8)
def dish(x, y, d, r, tip, rim, m=None):        # a round plate seen a little from above
    w = m or shiny('#FFFFFF', glow=.10, sub=.05); put(lathe('dish', [(0, -2.4), (r * .5, -2.4), (r * .6, -1), (r * .96, 1.8), (r, 2.4), (r * .97, 2.9), (r * .6, .6), (0, .2)], w, smooth_=0, seg=80), (x, y, d), (tip, 0, 0)); a = rad(tip)
    for q, t, c in rim: rope('rim', [(x + r * q * cos(k), y - (2.6 if q > .9 else 1.4) * cos(a) + r * q * sin(k) * sin(a), d - r * q * sin(k) * cos(a) - .3) for k in [2 * pi * i / 80 for i in range(80)]], t, c, closed=True)
@prop(on={'': ('body', 'feet', 'paw-l', 'paw-r')}, shade=.4)
def villagePlate():
    L(''); b = shiny('#3F86E8'); dish(100, 176, -76, 31, 28, ((.97, .9, b), (.80, .5, shiny('#8FBCF5')))); dg = M('#FFF0CF', .55, .15, sub=.35, glow=.10)
    for i, (x, y, d, a) in enumerate(((84, 175, -78, -14), (100, 178, -90, 4), (116, 175, -78, 16), (92, 167, -70, -8), (109, 167, -70, 10))):      # varenyky with a pinched edge
        def v(): puff('v', [(9.6 * cos(t), -7.4 * sin(t) if sin(t) > 0 else -2.0 * sin(t)) for t in [2 * pi * k / 60 for k in range(60)]], 0, 4.6, dg, c=(0, -1.5), k=2.2, back=1); rope('pinch', [(10.2 * cos(t), -8 * sin(t) + .5 * cos(t * 26), -.6 + .9 * sin(t * 26)) for t in [pi * k / 70 for k in range(71)]], 1.25, dg)
        turn(v, (x, y - 1, d), (-20, a, 0), .92)
    for x, y, d in ((86, 182, -96), (113, 183, -96), (104, 170, -84)): orb(x, y, d, 3.1, shiny('#D4172F'), 24); gleam(x, y, 1.9, d - 3.4, 200, 260, 1, .8)
    put(lathe('cream', [(0, -1), (6.5, -.6), (7.4, 1.5), (4.6, 4.6), (2, 5.4), (0, 7.4)], M('#FFFFFF', .4, .4, sub=.3, glow=.2), lobes=lambda a, z: 1 + .05 * sin(a * 5 + z)), (98, 166, -84), (10, 0, 0))
@prop(**HUG)
def villageBucket():
    L(''); c = (100, 174, -52); w = [wood('#C08A50'), wood('#AC7740')]; n = 18
    for i in range(n): a = 2 * pi * (i + .5) / n; e = Vector((sin(a), -cos(a), 0)); f = Vector((cos(a), sin(a), 0)); xf = [(P(*c) + e * R(17.4) + Vector((0, 0, R(0))), f * R(3.3), Vector((0, 0, R(17.5))) + e * R(2.2), e * R(1.6))]; bits('stave', xf, w[i % 2], box=True, seg=10)
    s = steel('#8F97A6'); [rope('hoop', [(c[0] + r * cos(t), y, c[2] + r * sin(t)) for t in [2 * pi * i / 60 for i in range(60)]], 1.4, s, closed=True) for r, y in ((20.4, 163), (18.2, 184))]; put(lathe('water', [(0, 12.4), (18.4, 12.4), (0, 13)], shiny('#58BFFF', glow=.25), smooth_=0), c, (14, 0, 0)); rope('h', spline([(80, 160, -52), (84, 146, -54), (100, 140, -55), (116, 146, -54), (120, 160, -52)], 8), 1.2, s); rope('hold', [(94, 141.2, -55), (106, 141.2, -55)], 2.6, wood('#8E5A30'))
def sun_head(x, y, d, r, n=17):         # a sunflower that looks at us
    for ring_, k, c, l, tl in ((0, 1.0, '#F59E12', 1.02, -.10), (1, .98, '#FFC822', 1.0, -.22)):
        xf = []; q = M(c, .5, .1, sub=.25, sheen=.3, glow=.06)
        for i in range(n): a = 2 * pi * (i + ring_ * .5) / n; e = Vector((cos(a), 0, sin(a))); s = Vector((-sin(a), 0, cos(a))); f = Vector((0, -1, 0)); u = (e + f * -tl * -1).normalized(); xf.append((P(x, y, d - ring_ * 2.4) + e * R(r * 1.0) , u * R(r * .52), s * R(r * .20), f * R(r * .05)))
        bits('pet', xf, q, seg=14)
    put(lathe('disc', [(r * .70, -1), (r * .68, r * .10), (r * .5, r * .17), (r * .3, r * .15), (0, r * .10)], M('#5A3116', .9, 0, bump=.5, scale=60), seg=60), (x, y, d - 2), (90, 0, 0)); xf = [[], [], []]; N = 260
    for i in range(N): t = (i / N) ** .5; a = i * 2.39996; q = r * .67 * t; h = r * (.10 + .09 * math.exp(-((t - .72) / .25) ** 2)); s = R(r * .034 * (.7 + .5 * t)); f = Vector((.35 * cos(a) * t, -1, .35 * sin(a) * t)).normalized(); e = f.cross(Vector((0, 0, 1))).normalized(); xf[0 if t < .42 else 1 if t < .82 else 2].append((P(x + q * cos(a), y - q * sin(a), d - 2 - h), e * s, f.cross(e) * s, f * s * 1.5))
    for l, c in zip(xf, ('#8E9B3A', '#7A4520', '#C98A35')): bits('seeds', l, M(c, .6, .1, glow=.05), seg=6)
@prop(on={'': ALLHIM}, cut={'': PAWS}, shade=.35)
def villageSunflower(): L(''); rope('stem', spline([(106, 200, -44), (118, 178, -50), (134, 156, -54), (146, 134, -54)], 8), 2.5, M('#4E9A3E', .6, .1, sub=.1)); leaf_(124, 170, 26, 18, 15, -60, '#5DB84C'); sun_head(147, 126, -58, 21)
@prop(px=0.6, on={'': ('head', 'ear-l', 'ear-r', 'body', 'paw-r')}, shade=.4)
def villageSunFace(): L(''); rope('stem', spline([(108, 142, -60), (122, 162, -58), (134, 184, -52)], 8), 3.4, M('#4E9A3E', .6, .1, sub=.1)); leaf_(126, 168, 30, 8, 17, -62, '#5DB84C'); sun_head(100, 98, -66, 39, 19)
@prop(on={'': ALLHIM}, cut={'': PAWS}, shade=.35)
def villageBrush():
    L(''); a = np.array([(106, 192), (150, 126.)]); rope('h', [(106, 192, -44), (128, 159, -52), (146, 132, -54)], [2.6, 3.4, 3], wood('#B8773E')); g = np.array([44, -66.]); g /= np.linalg.norm(g); n = np.array([-g[1], g[0]]); c = np.array([148, 129.]); random.seed(2); hs = [[], []]
    rope('ferr', [(*(c - g * 3), -54), (*(c + g * 7), -54)], 6.6, steel('#B9BECC'))
    for i in range(330): t, z = random.uniform(-1, 1), random.uniform(-1, 1); l = 27 + 3 * random.random(); q = lambda u, w: c + g * (6 + l * u) + n * t * w; hs[i % 2].append([(*q(0, 5.6), -54 + z * 4), (*q(.45, 8.6), -54 + z * 6), (*q(1, 9.6), -54 + z * 6)])
    threads('br', hs[0], .55, M('#F3E3C2', .8, 0), tip=.8); threads('br', hs[1], .55, M('#E4CC9C', .8, 0), tip=.8); w = shiny('#FFFFFF', glow=.22, sub=.2); q = c + g * 29; puff('paint', [(*(q + g * (8.5 * cos(t) + 1.2 * sin(t * 5)) + n * 11 * sin(t)),) for t in [2 * pi * i / 50 for i in range(50)]], -57, 7, w); rope('dr', [(*(q + n * 7), -62), (q[0] + n[0] * 7 + .4, q[1] + n[1] * 7 + 13, -62)], [2.4, 1.3, 2.4], w)
@prop(px=0.64, on={'': ALLHIM}, shade=.4)
def villageWhite():      # splashes of whitewash, all over him
    L(''); random.seed(9); w = shiny('#FFFFFF', glow=.20, sub=.15)
    for x, y, r in ((66, 60, 9), (132, 56, 8), (46, 120, 10), (156, 128, 9), (90, 160, 10), (126, 178, 9), (103, 46, 7), (68, 184, 8), (114, 124, 4.6), (30, 96, 5), (172, 96, 5)):
        k = random.random() * 6; puff('spl', [(x + r * (1 + .13 * sin(3 * t + k) + .08 * sin(5 * t + 2 * k)) * cos(t), y + r * .9 * (1 + .13 * sin(3 * t + k) + .08 * sin(5 * t + 2 * k)) * sin(t)) for t in [2 * pi * i / 60 for i in range(60)]], -80, r * .32, w, N=70, rings=8, k=2.6); a = random.random() * 6; [orb(x + r * q * cos(a + j), y + r * q * sin(a + j), -80, (r * z,) * 2 + (r * z * .5,), w, 16) for j, q, z in ((0, 1.5, .2), (1.1, 1.65, .13), (3.4, 1.45, .16))]
        if r > 7.5: [(rope('dr', [(x + r * q, y + r * .4, -80), (x + r * q, y + r * .95, -80), (x + r * q, y + r * l, -80)], [r * .30, r * .19, r * .17], w), orb(x + r * q, y + r * l, -80, (r * .2, r * .25, r * .17), w, 18)) for q, l in ((.25, 1.55), (-.3, 1.25))]
@prop(**BODY)
def beachPierSwimsuit():
    L(''); rd, wt = srgb('#E93A35'), srgb('#FFFFFF'); ty = lambda a: (lambda x: 152 - 6 * sstep(26, 14, x) * (x < 60) + 8 * sstep(38, 60, x))(min(abs(a), 360 - abs(a))); o = coat(ty, lambda a: 192, lambda a, v: 6.8 - 1.8 * sstep(.06, 0, v), tinted(rough=.8, coat=0, sub=.05, sheen=.4, bump=.3, scale=170), th=1.4, NV=120, col=None); y_ = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(o.data.vertices): y_.data[i].color = (*(rd if ((202 - v.co.z * SHEET) - 140) % 13 < 6.5 else wt), 1)
    w = satin('#FFFFFF', glow=.1)
    for s in (-1, 1): p = [(100 + s * 35, 128), (100 + s * 27, 139), (100 + s * 20, 150)]; ribbon('strap', p, 8.4, 6.6, cloth('#E93A35'), th=1.4, crown=.6); orb(*drop3(front(100 + s * 20.4, 149.6, 9, 'body')), (2.8, 2.8, 1), gold(), 20)
    rope('top', [drop3(skin(ty(a), a, 6)) for a in range(0, 360, 3)], 1.5, w, closed=True); rope('hem', [drop3(skin(191.6, a, 7)) for a in range(0, 360, 3)], 1.7, w, closed=True)
@prop(hold={'': ('paws',)}, on={'': ('paw-l', 'paw-r', 'body')}, shade=.4)
def beachPierArmbands():
    L(''); o = shiny('#FF8420', sub=.2, glow=.08); y = shiny('#FFC24A', sub=.2)
    for s in (-1, 1): c = 100 + s * 16; e = lambda q, r: [(c + (r) * cos(t), q + 2.4 * sin(t), -46 + (r + 2) * -sin(t)) for t in [2 * pi * i / 60 for i in range(60)]]; rope('b', e(163, 12.6), 5.6, o, closed=True); rope('b2', e(171, 13), 5.6, o, closed=True); rope('m', e(167, 17.4), .9, y, closed=True); rope('v', [(c + s * 4, 158, -63), (c + s * 4, 153.4, -64)], [1.7, 1.3], shiny('#FFFFFF'))
@prop(on={'': ('head', 'ear-r', 'body')}, shade=.4)
def beachPierSpyglass():
    L(''); g = gold('#F0B040', .2); b = leather('#8A4A28')
    def t():
        for z0, z1, r, m in ((0, 24, 7.4, b), (22, 44, 8.8, g), (42, 62, 10.4, b)): put(lathe('t', [(0, z0), (r, z0), (r, z1), (0, z1)], m, smooth_=0), (0, 0, 0))
        for z, r in ((0, 8.8), (23, 9.4), (43, 11), (61, 12.4)): put(lathe('r', [(0, z - 1.8), (r - .6, z - 1.8), (r, z - 1), (r, z + 1), (r - .6, z + 1.8), (0, z + 1.8)], g, smooth_=0), (0, 0, 0))
    turn(t, (119, 91, -62), (8, 68, 0))
@prop(**HUG)
def beachPierNote():
    L(''); m = M('#F7E3B4', .8, 0, sub=.15, bump=.3, scale=30, glow=.05); fn = lambda u, v: P(100 + (u - .5) * 34 + 1.2 * sin(v * 6), 148 + 38 * v, -58 - 2 * sin(u * 5 + v * 3)); sew('p', fn, 24, 24, m, th=.8); [rope('roll', [(82, y, -61), (118, y + s, -61)], 3.4, M('#E8CD92', .8, 0, bump=.3, scale=30)) for y, s in ((147, .8), (187, -.8))]; k = M('#8A5A32', .7, 0)
    for i in range(4): stitches('w', [(88 + j, 156 + i * 6.2 + .5 * sin(j), -61.6) for j in range(0, 24 - 7 * (i == 3))], k, 4.2, 1.8, .55)
    put(lathe('seal', [(0, 0), (5, 0), (5.4, .8), (4.2, 1.6), (0, 1.4)], shiny('#E0283A'), lobes=lambda a, z: 1 + .05 * sin(a * 7)), (111, 179, -62), (90, 0, 0)); puff('h', heart(111, 179.4, 2.4), -63.6, .8, shiny('#FF8093'), N=40, rings=5)
@prop(**HUG)
def beachPierMap():
    L(''); a, b = M('#F3DDA6', .8, 0, sub=.1, bump=.3, scale=30, glow=.05), M('#E6C98A', .8, 0, sub=.1, bump=.3, scale=30); Z = lambda x: -60 - 3.6 * abs(((x - 76) / 16) % 2 - 1); [sew('f', lambda u, v, i=i: P(76 + 16 * (i + u), 149 + 34 * v + 2.2 * (abs(((i + u)) % 2 - 1)), Z(76 + 16 * (i + u))), 6, 10, a if i % 2 else b, th=.7) for i in range(3)]; z = lambda x, y: Z(x) - 1
    puff('isle', [(98 + (15 + 2.4 * sin(3 * t)) * cos(t), 166 + (10 + 1.6 * sin(4 * t)) * sin(t)) for t in [2 * pi * i / 60 for i in range(60)]], lambda x, y: z(x, y) + .6, .8, M('#8CCB6A', .8, 0), N=70, rings=6); stitches('way', [(x, y, z(x, y) - 1) for x, y in spline([(86, 172), (92, 164), (100, 168), (107, 161)], 8)], M('#7A4A28', .7, 0), 2.6, 1.8, .7)
    for s in (-1, 1): rope('x', [(108.5 - 3.2, 160 - 3.2 * s, z(108, 160) - 1.6), (108.5 + 3.2, 160 + 3.2 * s, z(108, 160) - 1.6)], 1.1, M('#E0283A', .5, .2)); 
    [rope('palm', spline([(88, 162, z(88, 162) - 1), (88 + s * 3, 158, z(88, 160) - 1.4), (88 + s * 5.4, 160.6, z(88, 160) - 1)], 5), .9, M('#3E9B4A', .6, 0)) for s in (-1, 1)]
@prop(on={'': ('head', 'body')}, cut={'': PAWS}, shade=.4, spp=1.4)
def beachPierBottle():
    L(''); g = thin(M('#7FE0BE', .05, 1, sub=0, glow=.25), .5, .95); y0 = 122; put(lathe('b', [(0, -62), (11, -62), (13.4, -60), (14, -56), (14, -26), (12.6, -20), (7, -13), (5.6, -9), (5.6, -2), (6.6, -1.4), (6.6, .4), (5.2, .8), (4.2, 0)], g), (100, y0, -66)); put(lathe('p', [(0, -54), (7, -54), (7, -26), (0, -26)], M('#FFF2D2', .8, 0, sub=.1, glow=.1), smooth_=0), (101, y0, -64), (0, 5, 0)); rope('rb', [(101 + 7.6 * cos(t) + 3.4, y0 + 40, -64 + 7.6 * sin(t)) for t in [2 * pi * i / 40 for i in range(40)]], 1.4, satin('#FF5FA2'), closed=True); gleam(100, y0 + 41, 10.8, -81, 150, 215, 2.6, .8)
@prop(**HUG)
def candyFactoryBerry():
    L(''); c = (100, 172, -52); r = ramp(shiny('#F52C4C', sub=.2), [(0, '#FF5468'), (1, '#D8142F')], 'y', 152, 180); put(lathe('b', [(0, -19), (6, -16), (13.6, -4), (16.4, 6), (13.6, 13), (6, 15), (0, 14)], r), c); put(lathe('ch', [(0, -20), (6.8, -17), (14.8, -4.4), (17, 2), (16.8, 4), (0, 4)], shiny('#5A2D16', glow=.03), lobes=lambda a, z: 1 + .02 * sin(a * 6) * (z > 0)), c); random.seed(6); xf = []
    for i in range(16): t = -1.25 + (i % 8) * .36 + (i // 8) * .18; z = 7.4 + (i // 8) * 3.6; q = 16.2 - (z - 6) * .34; xf.append((P(100 + q * sin(t), 172 - z, -52 - q * cos(t)), Vector((cos(t), sin(t), 0)) * R(.6), Vector((0, 0, R(1.0))), Vector((sin(t), -cos(t), 0)) * R(.3)))
    bits('seed', xf, M('#FFE27A', .5, .2, glow=.15)); [leaf_(100, 157.6, 12.5, a, 6.6, -58 - (abs(a + 90) < 60) * 2, '#55B843') for a in (-172, -140, -105, -72, -38, -8)]; rope('st', [(100, 157, -54), (102, 149, -54)], 1.5, M('#55B843', .5, .2)); rope('dz', spline([(88 + i * 2.7, 172 + (5 if i % 2 else -3) + 1.4 * (i - 4) ** 2 * -.12, -52 - (17.4 ** 2 - min(17, abs(88 + i * 2.7 - 100) + 2) ** 2) ** .5) for i in range(10)], 5), .75, shiny('#FFFFFF', glow=.1))
def boat_(hull, rim, inner, y=172):       # a boat with him in it: its near side, his paws over the edge
    def fn(u, v): x = 100 + (u - .5) * (160 - 56 * v ** 2.2); q = (u - .5) * 2; return P(x, y - 7 * q ** 4 + v * 40 * (1 - .20 * q * q), -52 - 24 * (1 - q * q) ** .5 * (1 - .45 * v))
    sew('hull', fn, 70, 24, hull, th=3); rope('rim', [drop3(fn(i / 80, 0) + Vector((0, -R(1), 0))) for i in range(81)], 3.4, rim); return fn
@prop(px=0.64, cut={'': PAWS}, on={'': ('body', 'feet') + EARS}, shade=.35)
def candyFactoryBoat():
    L(''); c = shiny('#5C2E17', sub=.05, glow=.03); f = boat_(c, shiny('#8E5230'), None)
    for v in (.36, .68): rope('l', [drop3(f(i / 80, v) + Vector((0, -R(1.6), 0))) for i in range(1, 80)], 1.0, shiny('#7A4526'))
    for u in (.2, .35, .5, .65, .8): rope('bar', [drop3(f(u + (.5 - u) * .1 * v, v) + Vector((0, -R(1.6), 0))) for v in [j / 10 for j in range(1, 10)]], 1.0, shiny('#7A4526'))
    random.seed(4); cs = ['#FF5FA2', '#FFD23F', '#6FD3FF', '#7BD88F', '#B78CFF', '#FFFFFF']; [rope('sp', [(lambda q, a: (q[0] - 2.6 * cos(a), q[1] - 2.6 * sin(a), q[2] - 2.2))(q, a), (lambda q, a: (q[0] + 2.6 * cos(a), q[1] + 2.6 * sin(a), q[2] - 2.2))(q, a)], 1.1, shiny(cs[i % 6], glow=.1)) for i in range(26) for q, a in [(drop3(f(random.uniform(.05, .95), random.uniform(.10, .9))), random.random() * 3)]]
    rope('mast', [(170, 172, -58), (170, 122, -58)], 2.4, shiny('#FFFFFF')); [rope('mw', [(170 - 2.5, 126 + i * 7 + 2.6, -60), (170 + 2.5, 126 + i * 7, -60)], .9, shiny('#FF4F97')) for i in range(6)]; sew('flag', lambda u, v: P(171 + 24 * u, 122 + 8 * u + 16 * v * (1 - u), -58 - 2 * sin(u * 6)), 14, 8, satin('#FF5FA2'), th=.8); orb(170, 120, -58, 3, shiny('#FFD23F'), 20)
@prop(px=0.64, cut={'': PAWS}, on={'': ('body', 'feet') + EARS}, shade=.35)
def gardenPondBoat():
    L(''); f = boat_(M('#E8432F', .4, .5), M('#FFF7EA', .4, .5, glow=.1), None); [rope('l', [drop3(f(i / 80, v) + Vector((0, -R(1.5), 0))) for i in range(1, 80)], .7, M('#B62C1C', .5, .3)) for v in (.3, .56, .8)]; rope('w', [drop3(f(i / 80, .15) + Vector((0, -R(1.6), 0))) for i in range(1, 80)], 1.6, M('#FFF7EA', .4, .5, glow=.1)); w = wood('#C08648')
    for s in (-1, 1): rope('oar', [(100 + s * 46, 184, -84), (100 + s * 82, 160, -78), (100 + s * 100, 148, -74)], [2.4, 2.2, 2.2], w); puff('blade', [(100 + s * (108 + 13 * cos(t) * .95 - 5.4 * sin(t) * .35 * 0) , 142.6 - (13 * cos(t)) * .62 + 5.6 * sin(t)) for t in [2 * pi * i / 50 for i in range(50)]], -74, 1.8, M('#FFFDF6', .5, .3)); rope('lock', [(100 + s * 66 + 3.8 * cos(t), 170 + 3.8 * sin(t), -84) for t in [2 * pi * i / 24 for i in range(24)]], 1.1, steel(), closed=True)
@prop(**{**HUG, 'spp': 1.4})
def candyFactoryGummyPaw():
    L(''); c = '#FF3E62'; m = thin(M(c, .12, 1, sub=.5, glow=.22), .90, 1); o = blob('bear', [(P(x, y, d), (R(a), R(b), R(e))) for x, y, d, a, b, e in ((100, 176, -52, 12, 13, 9), (100, 157, -53, 11, 10, 9), (92, 149, -52, 4.4, 4.4, 3.6), (108, 149, -52, 4.4, 4.4, 3.6), (89, 172, -58, 4.4, 6.4, 4.4), (111, 172, -58, 4.4, 6.4, 4.4), (92, 188, -58, 6, 5, 6), (108, 188, -58, 6, 5, 6), (100, 160, -61, 4.6, 3.6, 3.4))], res=.04); smooth(o, 4); o.data.materials.clear(); o.data.materials.append(m); k = M('#8A1230', .3, .6); [orb(100 + s * 4.4, 155, -62, (1.4, 1.7, .8), k, 14) for s in (-1, 1)]; orb(100, 159, -65, (1.8, 1.3, .8), k, 14); rope('s', spline([(97, 162, -64.4), (100, 163.8, -64.8), (103, 162, -64.4)], 5), .5, k); gleam(100, 156, 7.4, -66, 200, 262, 1.8, .7)
@prop(**HUG)
def candyFactoryCone():
    L(''); w = M('#E9B063', .6, .15, sub=.15); put(lathe('cone', [(0, -40), (1.6, -39), (13.6, -4), (14, -2), (12.6, -1), (0, -1)], w, smooth_=0), (100, 160, -54)); lines = [[(100 + (13.8 * u + .4) * cos(a + k * 1.5 * (1 - u)), 199 - 36 * u, -54 + (13.8 * u + .4) * sin(a + k * 1.5 * (1 - u))) for u in [j / 16 for j in range(1, 17)]] for a in [2 * pi * i / 12 for i in range(12)] for k in (-1, 1)]; threads('waf', lines, .55, M('#C98A3C', .6, .1)); m = M('#FF9A3C', .6, .1, sub=.3, bump=.6, scale=36, glow=.08); orb(100, 153, -54, 15.4, m, 48); rope('fr', [(100 + 14.6 * cos(t), 160 + 1.5 * sin(t * 9), -54 + 14.6 * sin(t)) for t in [2 * pi * i / 80 for i in range(80)]], 3, m, closed=True); random.seed(5); cs = ['#FF5FA2', '#FFFFFF', '#6FD3FF', '#FFE066']
    for i in range(16): t, z = random.uniform(-1.1, 1.1), random.uniform(-.3, .8); q = 15.8 * (1 - z * z) ** .5; x, y, d = 100 + q * sin(t), 153 - 15.8 * z, -54 - q * cos(t); a = random.random() * 3; rope('sp', [(x - 1.7 * cos(a), y - 1.7 * sin(a), d), (x + 1.7 * cos(a), y + 1.7 * sin(a), d)], .75, shiny(cs[i % 4]))
    for i, (x, l) in enumerate(((-7, 13), (6, 14), (-1, 19))): rope('gr', spline([(100, 139, -54), (100 + x * .4, 139 - l * .5, -54), (100 + x, 139 - l, -54)], 6), [1.4, 2.2, 3, 1.4], M(('#4FA83A', '#6CC64C', '#58B544')[i], .5, .2))
@prop(on={'': ALLHIM}, cut={'': PAWS}, shade=.35)
def castleGardenRake():
    L(''); rope('h', [(154, 200, -56), (163, 128, -56), (174, 46, -54)], [2.6, 2.5, 2.2], wood('#C48A50')); rope('grip', [(173, 54, -54), (174.4, 43, -54)], 3.2, M('#3E9B5A', .6, .2)); r = M('#3E9B5A', .4, .5); rope('bar', [(122, 199, -58), (184, 204, -58)], 3.1, r); [rope('t', [(125 + i * 9.3, 200 + i * .75, -58), (124.4 + i * 9.3, 211 + i * .75, -61)], [1.7, 1.1], steel()) for i in range(7)]; rope('col', [(153, 203, -56), (155, 192, -56)], 3.8, steel())
@prop(on={'': ALLHIM}, shade=.35)
def dojoHallSticks():
    L('')
    for s in (-1, 1): p = [(100 + s * 38, 188, -58), (100 + s * 62, 151, -58), (100 + s * 86, 114, -58)]; rope('st', p, [3, 2.9, 2.5], wood('#D9A868')); orb(100 + s * 87, 112.4, -58, (4.6, 4.6, 4.6), wood('#E6BC80'), 28); [rope('red', [(100 + s * (42 + i * 2.6), 181.8 - i * 4, -58), (100 + s * (43.4 + i * 2.6), 179.6 - i * 4, -58)], 3.6, wool('#E8313F')) for i in range(4)]; rope('ts', spline([(100 + s * 37, 190, -58), (100 + s * 33, 198, -59), (100 + s * 34, 206, -59)], 6), [1, 1.2, 2.2], wool('#E8313F'))
@prop(on={'': ALLHIM}, cut={'': PAWS}, shade=.35)
def dojoHallBrush():
    L(''); b = M('#E3BE6E', .45, .4, bump=.1); p = np.array([106, 194.]); q = np.array([164, 116.]); g = (q - p) / np.linalg.norm(q - p); n = np.array([-g[1], g[0]]); rope('h', [(*p, -44), (*((p + q) / 2), -52), (*q, -54)], 3.1, b); [rope('nd', [(*(p + g * z + n * 3.2), -52 - .02 * z), (*(p + g * z - n * 3.2), -52 - .02 * z)], .9, M('#B98C3C', .5, .3)) for z in (58, 82)]; rope('cap', [(*(q - g * 2), -54), (*(q + g * 6), -54)], 4.2, shiny('#D8283A')); hs = [[], []]; random.seed(3)
    for i in range(260): t, z = random.uniform(-1, 1), random.uniform(-1, 1); hs[i % 2].append([(*(q + g * (5 + 28 * u) + n * t * 5.4 * sin(pi * min(1, .28 + u * .72)) ** .8), -54 + z * 4.6 * sin(pi * min(1, .28 + u * .72)) ** .8) for u in (0, .25, .5, .75, .97)])
    threads('hair', hs[0], .5, M('#F2E6D2', .7, 0), tip=.5); threads('hair', hs[1], .5, M('#E0CDB0', .7, 0), tip=.5); k = shiny('#221E2A'); puff('ink', [(*(q + g * (24.5 + 10.5 * cos(t)) + n * 4.9 * sin(t) * (1 - .45 * cos(t))),) for t in [2 * pi * i / 50 for i in range(50)]], -56, 4.6, k)
@prop(**HUG)
def dojoHallScissors():
    L(''); s = steel('#D5DAE6'); r = shiny('#F03A6A'); c = np.array([100, 170.])
    for k in (-1, 1): a = rad(-90 + k * 13); g = np.array([cos(a), sin(a)]); n = np.array([-g[1], g[0]]) * k; q = lambda z, w: tuple(c + g * z + n * w); puff('bl', corners([q(-6, -2.4), q(4, -3.6), q(33, 1.4), q(33.4, 2), q(-5, 2.8)], 1), -60 - k * 1.2, 1.5, s, N=80, rings=6, k=3); h = c - g * 17 + n * -5.4; rope('ring', [(h[0] + 7.4 * cos(t), h[1] + 8.4 * sin(t), -60) for t in [2 * pi * i / 40 for i in range(40)]], 2.7, r, closed=True); rope('arm', [(*(c - g * 2), -60), (*(c - g * 10 - n * 2.4), -60)], 2.9, r)
    orb(100, 170, -63, (2.6, 2.6, 1.4), gold(), 20)
@prop(**HUG)
def irishCliffsScone():
    L(''); d = M('#E0A254', .75, .05, sub=.2, bump=.8, scale=26); put(lathe('b', [(0, -15), (15, -15), (18, -12), (18.6, -6), (17, -2.6), (0, -2.6)], d, lobes=lambda a, z: 1 + .025 * sin(a * 5 + z)), (100, 172, -54)); put(lathe('cr', [(0, -3), (17.6, -3), (18.6, -1), (17, 2), (0, 2)], M('#FFFDF2', .4, .4, sub=.3, glow=.18), lobes=lambda a, z: 1 + .05 * sin(a * 7)), (100, 172, -54)); put(lathe('jam', [(0, 1.4), (15.4, 1.4), (17, 3), (15, 5), (0, 5.4)], shiny('#D81E3C', sub=.2), lobes=lambda a, z: 1 + .04 * sin(a * 9 + 1)), (100, 172, -54)); put(lathe('t', [(0, 4.6), (16, 4.6), (18, 7), (16.6, 13), (10, 17), (0, 18)], ramp(d, [(0, '#C9812F'), (.6, '#EDB868')], 'y', 152, 170), lobes=lambda a, z: 1 + .025 * sin(a * 6 + 1 + z)), (100, 172, -54)); random.seed(3); [orb(100 + 14 * sin(t), 158 + random.uniform(-2, 5), -54 - 14 * cos(t), 1.5, M('#5A2A30', .5, .1), 12) for t in (-.9, -.35, .3, .85)]
@prop(**HUG)
def irishCliffsTea():
    L(''); w = shiny('#FFFFFF', glow=.10, sub=.05); g = shiny('#2E9A56'); go = gold('#FFCB4A'); dish(100, 186, -70, 27, 20, ((.96, .7, go),), w); put(lathe('cup', [(0, -14), (8, -14), (8.6, -12.6), (13, -9), (17.4, 2), (18, 9), (17.2, 9.2), (16.4, 2), (11, -7), (0, -9)], w), (100, 172, -66), (12, 0, 0)); put(lathe('tea', [(0, 6.6), (17, 6.6), (0, 6.8)], shiny('#B8662A', glow=.1), smooth_=0), (100, 172, -66), (12, 0, 0)); rope('hd', spline([(116, 166, -66), (126, 164, -66), (127, 174, -66), (114, 180, -66)], 8), 1.9, w); rope('gr', [(100 + 18.2 * cos(t), 163.2 + 3.8 * sin(t), -66 - 18 * sin(t)) for t in [2 * pi * i / 60 for i in range(60)]], .7, go, closed=True)
    for x in (100, 88.6, 111.4):
        s = 1 if x == 100 else .66
        for a in (-90, 30, 150): puff('l', heart(x + 3.1 * s * cos(rad(a)), 174.6 + 3.1 * s * sin(rad(a)), 2.7 * s), -66 - (17.2 ** 2 - (x - 100) ** 2) ** .5 + 2, 1, g, N=36, rings=5)
        rope('st', [(x, 175, -83 + abs(x - 100) * .4), (x + 1.6 * s, 179.6 * 1 + (s - 1) * 1, -81 + abs(x - 100) * .4)], .6 * s, g)
    [rope('steam', spline([(x, 158, -66), (x + 2.6, 151, -66), (x - 2.4, 143, -66), (x + 1.6, 135, -66)], 8), [.8, 1.8, 1.6, .4], thin(light('#FFFFFF', 1), .5)) for x in (95, 106)]
@prop(on={'': ALLHIM}, shade=.3)
def spaceMoonCarrotFlag():
    L(''); s = steel('#E6E8F0'); rope('pole', [(160, 204, -56), (160, 34, -56)], 1.9, s); rope('rod', [(160, 37, -56), (210, 37, -56)], 1.4, s); orb(160, 32, -56, 3.8, gold(), 24); fz = lambda x: -57 - 2.2 * sin((x - 160) * .28); sew('flag', lambda u, v: P(161 + 48 * u, 38.4 + 34 * v + 1.6 * sin(u * 7) * v, fz(161 + 48 * u) - .6 * v * sin(u * 11)), 40, 20, M('#FFF4DE', .6, .1, sheen=.4, glow=.10), th=1); stitches('st', [(x, 41, fz(x) - 1) for x in range(163, 208, 2)], cloth('#FF8420'), 2.2, 1.7, .4)
    puff('c', corners([(172, 69, 2), (189, 47.5, 5), (197, 54, 5)], 3.5), lambda x, y: fz(x) + .4, 2.6, M(CARROT, .45, .3)); [rope('cl', [(x, y, fz(x) - 3), (x + 2.6, y + 2.8, fz(x) - 3)], .45, M('#D9630D', .6, 0)) for x, y in ((180, 60), (186, 53.5))]; [rope('g', spline([(193, 50, fz(193) - 1), (193 + a * .5, 50 + b * .5, fz(195) - 1.5), (193 + a, 50 + b, fz(197) - 1.5)], 5), [1, 1.7, 1], M('#4DAA3C', .5, .2)) for a, b in ((2, -9), (8, -7), (10.6, -1))]
@prop(**HUG)
def spaceMoonRock():
    L(''); random.seed(4); o = blob('rock', [(P(100, 171, -52), (R(16), R(14), R(13))), (P(110, 166, -54), (R(10), R(10), R(9))), (P(90, 177, -55), (R(10), R(8), R(9))), (P(96, 162, -54), (R(9), R(8), R(8)))], res=.05); smooth(o, 3); m = M('#BDB6DA', .85, .05, bump=1, scale=30); o.data.materials.clear(); o.data.materials.append(m); t = solid(o)
    for x, y, r in ((93, 170, 4.4), (107, 176, 3.2), (106, 162.6, 2.6), (96, 181, 2.2), (113, 169, 1.8)): h = front(x, y, .1, t); z = drop3(h); rope('rim', [(x + r * cos(a), y + r * .9 * sin(a), front(x + r * cos(a), y + r * .9 * sin(a), .2, t).y * SHEET) for a in [2 * pi * i / 24 for i in range(24)]], r * .22, M('#D3CDEA', .8, 0), closed=True); puff('cr', oval(x, y, r * .9, r * .8, 30), lambda X, Y: front(X, Y, 0, t).y * SHEET + .3, .5, M('#7F789E', .9, 0), N=30, rings=4)
    xf = [(front(x, y, .3, t), Vector((R(s), 0, 0)), Vector((0, 0, R(s))), Vector((0, R(s * .5), 0))) for x, y, s in [(random.uniform(86, 114), random.uniform(160, 182), random.uniform(.3, .7)) for _ in range(26)]]; bits('gl', xf, M('#FFFFFF', .1, 1, glow=.8), seg=6)
@prop(on={'': ('feet', 'body')}, shade=.4)
def winterRinkSkates():
    L(''); w = M('#FFFFFF', .35, .5, sub=.05, glow=.10); f = M('#FFFFFF', .95, 0, sheen=.8, bump=1, scale=50, glow=.12); s = steel('#D5DCE8')
    for k in (-1, 1):
        c = 100 + k * 38; X = lambda q: c + k * q; o = blob('boot', [(P(X(-9), 191, -48), (R(14), R(12.5), R(14))), (P(X(-9), 180, -46), (R(13), R(13), R(13))), (P(X(-9), 174, -46), (R(12.6), R(8), R(12.6))), (P(X(4), 194, -54), (R(14), R(10.5), R(13))), (P(X(14), 194.5, -56), (R(12), R(10.5), R(12)))], res=.045); smooth(o, 3); o.data.materials.clear(); o.data.materials.append(w); random.seed(3)
        rope('cuff', [(X(-9) + 13.4 * cos(t), 171.6 + 1.8 * sin(t), -46 - 13 * sin(t)) for t in [2 * pi * i / 40 for i in range(40)]], 4, f, closed=True); slab('sole', rrect(X(2), 204.6, 46, 4, 1.9), -58, 13, M('#8A5230', .5, .4), 1.1); slab('heel', rrect(X(-13), 206.4, 15, 5, 1.6), -58, 13, M('#6E3E22', .5, .4), 1.1); [rope('post', [(X(q), 206, -62), (X(q * .94 + .4), 212.4, -62)], 2.2, s) for q in (-13, 15)]; rope('blade', spline([(X(-22), 212.6, -62), (X(-19), 214.6, -62), (X(2), 215.2, -62), (X(21), 214.8, -62), (X(28), 211.8, -62), (X(30), 207, -62), (X(27.4), 204, -62)], 6), 1.7, s)
        p = satin('#FF4F97'); t = solid(o); F = lambda q, y, z: drop3(front(X(q), y, z, t))
        for q, y in ((-6.6, 179), (-5, 184.4), (-1.6, 189)): [rope('lace', [F(q - 5.2, y - 1.6 * e, .9), F(q, y + .4, 1.2), F(q + 5.2, y + 1.6 * e + 1.2, .9)], .95, p) for e in (-1, 1)]
        put_bow(X(-6), 176.4, F(-6, 177, 2)[2] - 1.4, 5, p); stitches('st', [F(q, y, .3) for q, y in ((7, 187.4), (6.4, 191), (6.6, 195), (8, 199))], M('#D9C7D6', .7, 0), 1.7, 1.4, .35)
@prop(**HUG)
def winterRinkMug():
    L(''); r = shiny('#E8402F'); w = M('#FFFFFF', .6, .2, glow=.12); put(lathe('mug', [(0, -17), (14, -17), (15.6, -15), (15.8, 10), (16.4, 12), (15, 12.6), (14, 10), (14, 4), (0, 4)], r, smooth_=0), (100, 175, -56), (8, 0, 0)); rope('h', spline([(114, 167, -56), (126, 166, -56), (127, 179, -56), (114, 184, -56)], 8), 2.6, r); put(lathe('coc', [(0, 8.6), (14.2, 8.6), (0, 8.8)], shiny('#6E3B22'), smooth_=0), (100, 175, -56), (8, 0, 0)); L_ = [('#FFFFFF', 93, 162, -62, 20), ('#FFC4DC', 105, 161, -62, -15), ('#FFFFFF', 100, 159.6, -54, 5)]; [put(lathe('mm', [(0, -4), (4, -4.2), (5, -3), (5, 3), (4, 4.2), (0, 4)], M(c, .75, 0, sub=.35, glow=.14)), (x, y, d), (24, a, 0)) for c, x, y, d, a in L_]; puff('ht', heart(100, 176.4, 6.4), -72.6, 1.6, w, N=60, rings=7); L('__lwr-steam')
    for s in (-1, 1): rope('steam', spline([(100 + s * 5, 152, -56), (100 + s * 9, 145, -56), (100 + s * 3, 137, -56), (100 + s * 8, 128, -56)], 8), [.6, 2, 1.8, .4], thin(light('#FFFFFF', 1), .55))

# ================= Tali =================
@prop(hold={'': ('head', 'ears')}, on={'': ('head',)}, shade=.5)
def taliShades():       # as cool as he thinks he is
    L(''); D = lambda x, y=0: -47 + 11 * ((x - 100) / 40) ** 2; m = shiny('#1E1A28'); g = gold('#FFC93A', .2)
    for c in (80, 120):
        s = 1 if c > 100 else -1; l = even(corners([(c - s * 16, 86, 5), (c + s * 19, 83, 4), (c + s * 15.4, 103, 9), (c + s * 4, 109, 9), (c - s * 12.6, 105, 8)], 5), 120); rope('rim', [(x, y, D(x)) for x, y in l], 2, m, closed=True); glass('pane', l, lambda x, y: D(x) + .6, 2.4, ramp(lens('#FF4FA0', .84, .95), [(0, '#3A1E78'), (.55, '#C23A9E'), (1, '#FF9A5A')], 'y', 84, 109)); gleam(c, 97, 13.6, lambda x, y: D(x) - 3.4, 208, 248, 3.2, .8); gleam(c, 97, 9.6, lambda x, y: D(x) - 3.5, 214, 244, 1.5, .6); orb(c + s * 16.4, 86.6, D(c + s * 16) - 2.2, 1.5, g, 14)
    rope('bridge', spline([(96, 89, D(96)), (100, 87, -49), (104, 89, D(104))], 5), 2, m)
    for s in (-1, 1): rope('arm', spline([(100 + s * 39, 85, D(139)), (100 + s * 42, 83, -26), (100 + s * 46, 81, -4), (100 + s * 46, 81, 12)], 6), 2, m)

# ================= the work =================
PICK = {'all': list(ITEMS), 'clothes': [k for k in ITEMS if not k.startswith('prop-')], 'props': [k for k in ITEMS if k.startswith('prop-')]}
import time
places, who, PLACES = {}, None, f'{OUT}/places-{NAMES.replace(",", "_")[:60]}.json'
if os.environ.get('GO_ON') and os.path.exists(PLACES): places = json.load(open(PLACES))     # after a crash of the graphics driver: only what is missing
for name in PICK.get(NAMES) or [k for n in NAMES.split(',') for k in ([n] if n in ITEMS else [q for q in ITEMS if q.startswith(n + '_')])]:
    if any(k == name or k.startswith((name + '-', name + '__')) for k in places): continue
    w = 'tali' if 'Tali' in name or name.startswith('prop-tali') else 'lucky'; t0 = time.time()
    if w != who: who = w; begin(w)
    try:
        f, a, o = ITEMS[name]; random.seed(7); L('x'); LAY.clear(); f(*a); flush()
        for lay, objs in LAY.items():
            if objs: shoot(name + (lay if name.startswith('prop-') else '-' + lay), lay, objs, o, places)
    except Exception: print('Error in', name); traceback.print_exc()
    json.dump(places, open(PLACES, 'w')); clear(); print(f'Time: {name} {time.time() - t0:.1f}', flush=True)
print('Time: all done')
