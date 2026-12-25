# The decorations a child puts into Lucky's worlds: one function each, all under the worlds' own daylight.
#   Blender -b -P decor.py -- <out dir> <names or all> [size 1] [samples 64]
# 1 unit = 50 of the old drawing's viewBox units, x to the right, y away from us, z up; the ground is z 0. The camera is
# the garden's: 6 m off, 2.1 m up, level, so a thing has the same perspective as the ground it is put on.
# `part('lid')` starts a layer of its own (<name>-lid.webp), for what moves. A soft shadow lies under each thing.
# js/decor3d.js puts the layers together; into the game: node tools/render/pack.mjs decor <out dir>
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from world import *
import numpy as np, json, traceback
from math import sin, cos, pi, hypot, radians as rad

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, NAMES = argv[0], argv[1] if len(argv) > 1 else 'all'
SIZE, SPP = float(argv[2]) if len(argv) > 2 else 1.0, int(argv[3]) if len(argv) > 3 else 64
U, DIST, CAMH = 50.0, 12.0, 4.2
THINGS = {}
# w, h: the drawing's viewBox; base: its y where the middle of the thing stands; px: pixels for one of its units;
# top: room above the drawing's box; cam: the camera's height; shade: 'in' the picture, 'own' layer (things that fly off) or None; dark: how strong; spp: times more samples
def thing(w, h, base, px=3.0, cam=CAMH, shade='in', dark=.62, spp=1, quality=84, top=0):
    def deco(f): THINGS[f.__name__] = (f, dict(top=top, w=w, h=h, base=base, px=px, cam=cam, shade=shade, dark=dark, spp=spp, quality=quality)); return f
    return deco

# ---- the stage: the light of the garden's day, and grass-coloured ground that only throws light back ----
W = World(1, 'day'); SC, CAM = W.sc, W.cam; SUN = bpy.data.objects['sun']; SUN.data.angle = rad(9); BG = SC.world.node_tree.nodes['Background']
SC.view_settings.exposure = .30; SC.cycles.film_transparent_glass = True; SC.cycles.transparent_max_bounces = 24
def stage_ground():
    g = mesh('floor', [(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0)], [(0, 1, 2, 3)], mat('floor', srgb('#9FA873'), 1)); g.visible_camera = False; return g
FLOOR = stage_ground()
RIM = area('rim', (3.2, 7.5, 6.5), (0, 0, 0), 3.0, 300, (1, .92, .80)); aim(RIM, (0, 0, 1)); FILL = area('fill', (5.5, -9, 3.0), (0, 0, 0), 6.0, 130, (1, .95, .90)); aim(FILL, (0, 0, .8))
KEEP = set(bpy.data.objects); KEEPM = set(bpy.data.materials)
def view(o):
    c = CAM.data; w = o['w'] / U; CAM.location = (0, -DIST, o['cam']); CAM.rotation_euler = (pi / 2, 0, 0); c.lens = 36.0 * DIST / w; c.shift_x = 0; c.shift_y = ((o['base'] - (o['h'] - o['top']) / 2) / U - o['cam']) / w
    SC.render.resolution_x, SC.render.resolution_y = round(o['w'] * o['px'] * SIZE), round((o['h'] + o['top']) * o['px'] * SIZE)

# ---- layers ----
PARTS, CASTS, SEEN = {}, {}, set()   # CASTS: {layer: [layers whose shadow falls on it]}
NOW = ['']
def part(name, casts=()):
    flush(); NOW[0] = name; CASTS[name] = casts
def flush():
    new = [o for o in bpy.data.objects if o not in KEEP and o not in SEEN]; SEEN.update(new); PARTS.setdefault(NOW[0], []).extend(new)
def pixels(tag, spp):
    f = f'{OUT}/_{tag}.png'; SC.cycles.samples = max(8, int(spp)); SC.render.filepath = f; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f); w, h = im.size; a = np.array(im.pixels[:], np.float32).reshape(h, w, 4); bpy.data.images.remove(im); os.remove(f)
    l = a[..., :3] @ np.array([.30, .59, .11], np.float32); a[..., :3] = np.clip((l[..., None] + (a[..., :3] - l[..., None]) * 1.24) * 1.045, 0, 1); return a   # colours as fresh as the worlds' own
def show(names, seen=True, casts=()):
    for k, l in PARTS.items():
        for o in l:
            on = k in names; o.hide_render = not (on or k in casts) or o.get('proto_off', False)
            if o.type != 'EMPTY': o.visible_camera = on and seen
def save(a, name, o, places):
    ys, xs = np.where(a[..., 3] > .006); p = o['px'] * SIZE; h, w = a.shape[:2]
    if not len(xs): print('EMPTY', name); return
    x0, x1, y0, y1 = max(0, xs.min() - 1), min(w, xs.max() + 2), max(0, ys.min() - 1), min(h, ys.max() + 2); c = a[y0:y1, x0:x1]
    im = bpy.data.images.new(name, x1 - x0, y1 - y0, alpha=True); im.pixels = c.ravel().tolist(); im.filepath_raw = f'{OUT}/{name}.webp'; im.file_format = 'WEBP'; im.save(quality=o['quality']); bpy.data.images.remove(im)
    places[name] = [round(float(v), 2) for v in (x0 / p, (h - y1) / p - o['top'], (x1 - x0) / p, (y1 - y0) / p)]
def shadow(o, names):   # what the thing takes from the light on the ground, fading out before the edge of the picture
    show(names, seen=False); m = FLOOR.is_shadow_catcher; FLOOR.is_shadow_catcher = True; FLOOR.visible_camera = True; keep = (SUN.data.angle, SUN.rotation_euler.copy()); SUN.data.angle = rad(40); SUN.rotation_euler = (rad(34), 0, rad(-46)); RIM.hide_render = FILL.hide_render = True
    a = pixels('shade', 32)[..., 3]; FLOOR.is_shadow_catcher = m; FLOOR.visible_camera = False; SUN.data.angle, SUN.rotation_euler = keep; RIM.hide_render = FILL.hide_render = False
    h, w = a.shape; p = o['px'] * SIZE; x = (np.arange(w) + .5) / p; y = (np.arange(h)[::-1] + .5) / p; s = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    f = s(np.minimum(x, o['w'] - x) / 12)[None, :] * s((o['h'] + o['top'] - y) / 5)[:, None]; out = np.zeros((h, w, 4), np.float32); out[..., :3] = np.array([.13, .12, .17]); out[..., 3] = np.clip(a * o['dark'], 0, .62) * f; return out
def over(a, b):
    ta, tb = a[..., 3:], b[..., 3:]; t = ta + tb * (1 - ta); return np.concatenate([np.where(t > 0, (a[..., :3] * ta + b[..., :3] * tb * (1 - ta)) / np.maximum(t, 1e-4), 0), t], 2)
def clear():
    for o in list(bpy.data.objects):
        if o not in KEEP: bpy.data.objects.remove(o)
    PARTS.clear(); CASTS.clear(); SEEN.clear(); NOW[0] = ''
    for l in (bpy.data.meshes, bpy.data.curves, bpy.data.metaballs): [l.remove(x) for x in list(l) if not x.users]
    for x in list(bpy.data.materials):
        if x not in KEEPM and not x.users: bpy.data.materials.remove(x)
    BG.inputs[1].default_value = W.L['s']

# ---- stuff ----
RND = random.Random(5)
# a natural material: two colours mixed by a grain (stretch: long along an axis), the same grain felt by the finger
def stuff(c, c2=None, scale=5, stretch=(1, 1, 1), rough=.7, bump=.25, dist=.02, bscale=None, sub=0.0, sheen=0.0, coat=0.0, metal=0.0, lo=.36, hi=.66, emit=0.0, detail=5):
    m = bpy.data.materials.new('stuff'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; N = lambda k: t.nodes.new('ShaderNode' + k)
    co, mp, oi, n, r, mu = N('TexCoord'), N('Mapping'), N('ObjectInfo'), N('TexNoise'), N('ValToRGB'), N('Math')
    n.noise_dimensions = '4D'; n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; mp.inputs['Scale'].default_value = stretch; mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 37.0
    t.links.new(co.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs['Vector']); t.links.new(oi.outputs['Random'], mu.inputs[0]); t.links.new(mu.outputs[0], n.inputs['W'])
    e = r.color_ramp.elements; e[0].position, e[1].position = lo, hi; c = srgb(c) if isinstance(c, str) else c; c2 = (srgb(c2) if isinstance(c2, str) else c2) or tuple(x * .72 for x in c); e[0].color, e[1].color = (*c2, 1), (*c, 1)
    t.links.new(n.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
    if bump:
        bn = n
        if bscale: bn = N('TexNoise'); bn.inputs['Scale'].default_value = bscale; bn.inputs['Detail'].default_value = 3; t.links.new(mp.outputs[0], bn.inputs['Vector'])
        u = N('Bump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = dist; t.links.new(bn.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .15; b.inputs['Sheen Weight'].default_value = sheen
    if sub: b.inputs['Subsurface Weight'].default_value = sub; b.inputs['Subsurface Radius'].default_value = (.09, .05, .035)
    if emit: t.links.new(r.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
    return m
def wood(c='#C68F57', c2=None, axis=0, scale=9, **k):   # the grain runs along the axis
    s = [1, 1, 1]; s[axis] = .12; return stuff(c, c2 or tuple(x * .55 for x in srgb(c)), scale, s, **{'rough': .62, 'bump': .35, 'dist': .012, 'coat': .12, **k})
def cloth(c, c2=None, **k): return stuff(c, c2, 2.2, **{'rough': .85, 'bump': .35, 'dist': .006, 'bscale': 90, 'sheen': .35, 'lo': .3, 'hi': .7, **k})
def enamel(c, **k): return stuff(c, tuple(x * .9 for x in srgb(c)), 3, **{'rough': .24, 'coat': .5, 'bump': .06, 'sub': .08, **k})
def brass(c='#E9B24A', **k): return stuff(c, tuple(x * .72 for x in srgb(c)), 6, **{'rough': .28, 'metal': .85, 'bump': .08, 'emit': .06, **k})
def snowy(c='#F4F8FF', c2='#DDE8F8', **k): return stuff(c, c2, 3.2, **{'rough': .55, 'bump': .5, 'dist': .02, 'bscale': 24, 'sub': .3, **k})
def dark(c='#3A2620'): return mat('dark', srgb(c), .9)
def glowing(c, p=2.0): return mat('glow', srgb(c), .5, emit=(srgb(c), p))
def skin(rough=.5, sub=.1, coat=0.0, emit=0.0, bump=0.0, bscale=30):   # a material whose colours are painted on (paint)
    m = skin_mat('painted'); t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Subsurface Weight'].default_value = sub; b.inputs['Subsurface Radius'].default_value = (.08, .05, .035)
    at = next(n for n in t.nodes if n.type == 'VERTEX_COLOR')
    if emit: t.links.new(at.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
    if bump:
        n, u, co = (t.nodes.new('ShaderNode' + x) for x in ('TexNoise', 'Bump', 'TexCoord')); n.inputs['Scale'].default_value = bscale; u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .012; t.links.new(co.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal'])
    return m

# ---- shapes ----
def move(o, loc=(0, 0, 0), rot=(0, 0, 0), s=1):
    o.location = loc; o.rotation_euler = tuple(rad(a) for a in rot); o.scale = tuple(a * b for a, b in zip(o.scale, s if isinstance(s, tuple) else (s,) * 3)); return o
def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), s=1):   # several things moved as one
    e = link(bpy.data.objects.new('g', None)); bpy.context.view_layer.update()
    for o in objs:
        while o.parent and o.parent is not e: o = o.parent
        if o is not e: o.parent = e
    return move(e, loc, rot, s)
def made(f, *a, **k):   # everything that f builds
    b = set(bpy.data.objects); f(*a, **k); return [o for o in bpy.data.objects if o not in b and o.parent is None]
def turn_all(rz, loc=(0, 0, 0), s=1):   # the whole thing turned a little (all its layers)
    group([o for o in bpy.data.objects if o not in KEEP and o.parent is None], loc, (0, 0, rz), s)
def spline(pts, n=6, closed=False):   # a smooth line through the points (any number of coordinates)
    p = [np.array(a, float) for a in pts]; N = len(p); out = []; g = (lambda i: p[i % N]) if closed else (lambda i: p[max(0, min(N - 1, i))])
    for i in range(N if closed else N - 1):
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for k in range(n): t = k / n; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [tuple(q) for q in (out if closed else out + [p[-1]])]
def lathe(name, prof, m, seg=72, smooth_=5, lobes=None):   # prof: (radius, height) from the bottom up; lobes(angle, z) scales the radius
    pr = [(max(0, r), z) for r, z in (spline(prof, smooth_) if smooth_ else prof)]; vs, fs = [], []
    for r, z in pr:
        for j in range(seg): a = 2 * pi * j / seg; q = r * (lobes(a, z) if lobes else 1); vs.append((q * cos(a), q * sin(a), z))
    for i in range(len(pr) - 1):
        for j in range(seg): k = (j + 1) % seg; fs.append((i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j))
    fs += [tuple(range(seg))[::-1], tuple(range((len(pr) - 1) * seg, len(pr) * seg))]; return mesh(name, vs, fs, m)
def ring(name, R, r, m, loc=(0, 0, 0), rot=(0, 0, 0), s=1, seg=72):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=seg, minor_segments=14); o = bpy.context.object; o.name = name; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return move(o, loc, rot, s)
def pipe(name, pts, radii, m, n=5):   # a tube that does go through its points
    p = spline(pts, n) if n > 1 else [tuple(q) for q in pts]; r = [q[0] for q in spline([(x,) for x in radii], n)] if isinstance(radii, (list, tuple)) else radii
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 5; cu.use_fill_caps = True; s = cu.splines.new('POLY'); s.points.add(len(p) - 1); s.use_smooth = True
    for i, q in enumerate(p): s.points[i].co = (*q, 1); s.points[i].radius = max(.001, r[i] if isinstance(r, list) else r)
    o = link(bpy.data.objects.new(name, cu)); cu.materials.append(m); return o
def strands(name, lines, r, m, tip=1.0):   # many thin threads in one thing
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 1; cu.use_fill_caps = True; cu.materials.append(m)
    for l in lines:
        s = cu.splines.new('POLY'); s.points.add(len(l) - 1); s.use_smooth = True
        for i, q in enumerate(l): s.points[i].co = (*q, 1); s.points[i].radius = 1 + (tip - 1) * i / (len(l) - 1)
    return link(bpy.data.objects.new(name, cu))
def boxes(name, items, m, bevel=.015):   # many boards as one: (centre, size, turn in degrees (x, y, z))
    vs, fs = [], []
    for c, s, r in items:
        R = Euler(tuple(rad(a) for a in r)).to_matrix(); k = len(vs)
        for x, y, z in ((-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)): vs.append(tuple(Vector(c) + R @ Vector((x * s[0] / 2, y * s[1] / 2, z * s[2] / 2))))
        fs += [tuple(k + i for i in f) for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
    o = mesh(name, vs, fs, m, False)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; b.harden_normals = True; o.data.shade_smooth()
    return o
def corners(pts, r=.1, n=7):   # a polygon with its corners rounded
    out = []; N = len(pts)
    for i in range(N):
        b = Vector(pts[i][:2]); a, c = Vector(pts[i - 1][:2]) - b, Vector(pts[(i + 1) % N][:2]) - b; q = pts[i][2] if len(pts[i]) > 2 else r
        p0, p1 = b + a.normalized() * min(q, a.length * .48), b + c.normalized() * min(q, c.length * .48)
        for k in range(n + 1): t = k / n; out.append(tuple(p0 * (1 - t) ** 2 + b * 2 * t * (1 - t) + p1 * t * t))
    return out
def even(pts, N):
    p = np.array(list(pts) + [pts[0]], float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; t = np.linspace(0, d[-1], N, endpoint=False)
    return list(zip(np.interp(t, d, p[:, 0]), np.interp(t, d, p[:, 1])))
def heart_pts(s=1, n=70): return [(s * sin(t) ** 3, s * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t) + 2.2) / 15.5) for t in [2 * pi * i / n for i in range(n)]]
def star_pts(n=5, R=1, r=.52): return [((R if i % 2 == 0 else r) * cos(pi / 2 + pi * i / n), (R if i % 2 == 0 else r) * sin(pi / 2 + pi * i / n)) for i in range(2 * n)]
def oval(a, b, n=48, x=0, z=0): return [(x + a * cos(2 * pi * i / n), z + b * sin(2 * pi * i / n)) for i in range(n)]
def rrect(w, h, r, n=8): return corners([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], r, n)
def arch(w, h, n=20, z=0): r = w / 2; return [(-r, z), (r, z)] + [(r * cos(pi * i / n), z + h - r + r * sin(pi * i / n)) for i in range(n + 1)]
def puff(name, pts, h, m, k=2.0, back=.6, N=120, c=(0, 0), rings=10, it=2):   # an outline (x, z) blown up like a cushion, facing us
    p = even(pts, N); vs, fs = [], []; tot = 2 * rings
    for i in range(tot + 1):
        a = pi * i / tot; s = sin(a); y = (1 - s ** k) ** (1 / k) if s < 1 else 0; y = -h * y if i < rings else h * back * y
        for x, z in p: vs.append((c[0] + (x - c[0]) * s, y, c[1] + (z - c[1]) * s))
    for i in range(tot):
        for j in range(N): q = (j + 1) % N; fs.append((i * N + j, (i + 1) * N + j, (i + 1) * N + q, i * N + q))
    o = mesh(name, vs, fs, m); w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .0004
    if it: s = o.modifiers.new('s', 'SMOOTH'); s.iterations = it; s.factor = .5
    return o
def slab(name, pts, depth, m, bevel=.03, holes=()):   # an outline (x, z) cut from a board that faces us
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = max(.001, depth / 2 - bevel); cu.bevel_depth = bevel; cu.offset = -bevel; cu.bevel_resolution = 4
    for l in (pts, *holes):
        s = cu.splines.new('POLY'); s.points.add(len(l) - 1); s.use_cyclic_u = True
        for i, q in enumerate(l): s.points[i].co = (q[0], q[1], 0, 1)
    o = link(bpy.data.objects.new(name, cu)); cu.materials.append(m); bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH'); o = bpy.context.object
    o.data.transform(Matrix.Rotation(pi / 2, 4, 'X')); return o
def sheet(name, f, nu, nv, m, thick=.02, sub=1):   # a bent sheet: f(u, v) -> point, u and v 0..1
    vs = [tuple(f(i / nu, j / nv)) for i in range(nu + 1) for j in range(nv + 1)]; fs = [(i * (nv + 1) + j, i * (nv + 1) + j + 1, (i + 1) * (nv + 1) + j + 1, (i + 1) * (nv + 1) + j) for i in range(nu) for j in range(nv)]
    o = mesh(name, vs, fs, m); s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = thick; s.offset = 0
    if sub: b = o.modifiers.new('b', 'SUBSURF'); b.levels = b.render_levels = sub
    return o
def words(txt, size, depth, m, loc=(0, 0, 0)):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = txt; cu.size = size; cu.extrude = depth; cu.bevel_depth = depth * .4; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.materials.append(m)
    f = '/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf'
    if os.path.exists(f): cu.font = bpy.data.fonts.load(f, check_existing=True)
    return move(link(bpy.data.objects.new('t', cu)), loc, (90, 0, 0))
def daisy(loc, s, rot=(0, 0, 0), petal='#FFFAF2', n=9):
    vs, fs = [], []
    for i in range(n):
        a = 2 * pi * i / n; ca, sa = cos(a), sin(a); k = len(vs)
        for u, w in ((.2, .10), (.6, .24), (.92, .20), (1.05, .06)): vs += [(ca * u - sa * w, sa * u + ca * w, .1 * u), (ca * u + sa * w, sa * u - ca * w, .1 * u)]
        fs += [(k + q, k + q + 1, k + q + 3, k + q + 2) for q in (0, 2, 4)]
    p = mesh('daisy', vs, fs, mat('petal', srgb(petal), .6, sub=.2)); c = ball('eye', (0, 0, .08), (.3, .3, .2), stuff('#F7B52C', '#E08F1C', 9), 16); return group([p, c], loc, rot, s)
def hay(name, lines, r=.011):   # straws of a few golds
    cols = ['#D9A038', '#C2852A', '#EBC468', '#B99C3E']; pick_ = [[] for _ in cols]
    for i, l in enumerate(lines): pick_[RND.randrange(len(cols))].append(l)
    return [strands(f'{name}{i}', l, r * RND.uniform(.85, 1.2), stuff(cols[i], None, 20, rough=.6, bump=0, sub=.1)) for i, l in enumerate(pick_) if l]
def straw(c, d, l, bend=.15, n=5):   # one straw: its middle, direction, length
    c, d = Vector(c), Vector(d).normalized(); s = Vector((RND.uniform(-1, 1), RND.uniform(-1, 1), RND.uniform(-.3, 1))) * bend * l; return [c + d * (l * (i / n - .5)) + s * (4 * (i / n - .5) ** 2) for i in range(n + 1)]

ROSE, DEEP, MUST, CREAM, TEAL, VIOLET, LEAF, PLUM = '#DE4C7E', '#B8346A', '#EE9F22', '#F8E2C0', '#2E959B', '#7560CE', '#5F9C36', '#44293F'

# ================= the first ones =================
@thing(100, 64, 51, 3.2)
def bowl():
    gl = enamel(ROSE); lathe('bowl', [(0, .02), (.52, 0), (.62, .03), (.70, .14), (.76, .32), (.79, .47), (.80, .52), (.765, .545), (.73, .51), (.68, .36), (0, .30)], gl, 96)
    ring('lip', .775, .034, enamel(CREAM), (0, 0, .525)); ring('foot', .60, .028, enamel(CREAM), (0, 0, .028))
    move(puff('heart', heart_pts(.165), .05, enamel(CREAM), k=2.2), (0, -.745, .27), (-13, 0, 0))
    for s in (-1, 1): a = rad(s * 40); move(puff('dot', oval(.045, .045), .03, enamel(CREAM), N=40), (.745 * sin(a), -.745 * cos(a), .27), (-13, 0, s * 40))
    ball('fill', (0, 0, .40), (.68, .68, .36), stuff('#A9751F', '#7E5518', 14, bump=.6), 32); L = []
    dome = lambda r: .47 + .29 * (1 - (r / .72) ** 2)
    for _ in range(760):
        r, a = .62 * RND.random() ** .55, RND.random() * 6.283; b = RND.random() * 6.283; L.append(straw((r * cos(a), r * sin(a), dome(r) + RND.uniform(-.03, .05)), (cos(b), sin(b), RND.uniform(-.3, .35) - r * .9 * cos(b - a)), RND.uniform(.28, .52), .16))
    for _ in range(46):
        a = RND.uniform(0, 6.283); r = RND.uniform(.1, .56); t = RND.uniform(.25, .95); L.append(straw((r * cos(a), r * sin(a) * .7, dome(r) + .02), (cos(a) * t, sin(a) * t * .5, .8), RND.uniform(.24, .36), .14))
    hay('hay', L); g = stuff(LEAF, '#4C8634', 6, sub=.15)
    for i, (x, y, z, t) in enumerate([(-.42, -.42, .67, -30), (.50, -.36, .65, 34)]):
        for k in range(3): move(puff('clover', heart_pts(.105), .02, g, N=50, c=(0, -.05)), (x + .085 * sin(rad(k * 120 + t)), y - .02, z + .085 * cos(rad(k * 120 + t))), (-28, k * 120 + t, 0))
    daisy((-.15, -.55, .69), .135, (62, -8, 0)); daisy((.16, -.50, .73), .10, (55, 14, 10), '#F7A8C0')

@thing(60, 64, 57, 4.0, shade='own')
def ball_():
    me_cols = [ROSE, CREAM, MUST, CREAM, TEAL, CREAM]; ms = [stuff(c, tuple(x * .93 for x in srgb(c)), 2, rough=.3, coat=.35, bump=.03, sub=.12) for c in me_cols]; vs, fs, mi = [], [], []; S, N = 144, 72; R = .555
    for i in range(N + 1):
        t = pi * i / N
        for j in range(S):
            d = abs((j % 24) / 24 - 0); d = min(d, 1 - d) * 24 * 2 * pi / S * sin(t); q = R * (1 - .022 * math.exp(-(d / .035) ** 2) * sstep(.12, .3, sin(t))); a = 2 * pi * j / S; vs.append((q * sin(t) * cos(a), q * sin(t) * sin(a), q * cos(t)))
    for i in range(N):
        for j in range(S): k = (j + 1) % S; fs.append((i * S + j, (i + 1) * S + j, (i + 1) * S + k, i * S + k)); mi.append((j // 24) % 6)
    o = mesh('b', vs, fs); [o.data.materials.append(m) for m in ms]
    for p, i in zip(o.data.polygons, mi): p.material_index = i
    w = enamel('#FFF8EC'); c = ball('cap', (0, 0, R - .018), (.115, .115, .03), w, 32); c2 = ball('cap', (0, 0, -R + .018), (.115, .115, .03), w, 32); v = cyl('valve', (0, 0, R + .014), .030, .03, enamel(ROSE), bevel=.01)
    group([o, c, c2, v], (0, 0, R), (58, -20, 26))
THINGS['ball'] = THINGS.pop('ball_')

@thing(120, 124, 109, 3.1)
def hutch():
    pale = [wood(c, None, 0) for c in ('#D9A468', '#CF9759', '#E2B077')]; side = [wood(c, None, 1) for c in ('#D9A468', '#CF9759', '#E2B077')]; post = wood('#B57B45', None, 2); trim = wood('#FFF1DC', '#EAD3B2', 0, coat=.1); D, HW, EV, TOP = .56, .70, .92, 1.80
    hole = lambda z: .315 if z < .70 else .295 if z < .88 else .17 if z < 1.0 else 0   # inside the arch's frame
    rows = [.08 + i * .137 for i in range(13)]; B = [[], [], []]; Q = [[], [], []]
    for i, z in enumerate(rows):
        zc = z + .066; hw = HW if zc < EV else HW * (1 - (zc - EV) / (TOP - EV)) + .03
        if hw < .06: continue
        h = hole(zc)
        if h > .03: B[i % 3] += [((s * (hw + h) / 2, -D, zc), (hw - h, .07, .128), (0, 0, 0)) for s in (-1, 1)]
        else: B[i % 3].append(((0, -D, zc), (2 * hw, .07, .128), (0, 0, 0)))
        if zc < EV: Q[i % 3] += [((s * HW, 0, zc), (.07, 2 * D, .128), (0, 0, 0)) for s in (-1, 1)]
    for i in range(3): boxes('front', B[i], pale[i]); boxes('side', Q[i], side[i])
    boxes('posts', [((sx * HW, sy * D, .50), (.13, .13, .98), (0, 0, 0)) for sx in (-1, 1) for sy in (-1, 1)], post, .025); boxes('floor', [((0, 0, .05), (1.62, 1.34, .10), (0, 0, 0))], post, .02)
    mesh('back', [(-HW, .3, .0), (HW, .3, 0), (HW, .3, EV), (0, .3, TOP - .05), (-HW, .3, EV)], [(0, 1, 2, 3, 4)], wood('#6E4527', None, 0))
    ar = arch(.76, 1.0, 24); move(slab('frame', ar, .10, trim, .025, [arch(.60, .92, 24)[::-1]]), (0, -D - .05, .05))
    # shingles: rounded felt-soft tiles, each row a little over the one below
    tl = [stuff(c, tuple(x * .84 for x in srgb(c)), 7, rough=.62, bump=.3, coat=.08) for c in (ROSE, '#DB5F88', '#EC7FA2')]; T = [[], [], []]; a = math.atan2(TOP + .02 - .80, .93); Ln = hypot(TOP + .02 - .80, .93); dp = 1.52
    for s in (-1, 1):
        for r in range(6):
            t = (r + .5) / 6; n = 7
            for k in range(n + (r % 2)):
                y = -dp / 2 + (k + (.5 if r % 2 == 0 else 0)) * dp / n; w = dp / n * .95
                if r % 2 and k in (0, n): w *= .5; y += (.25 if k == 0 else -.25) * dp / n
                T[RND.randrange(3)].append(((s * (.93 * (1 - t) + .035 * sin(a)), y, .80 + Ln * sin(a) * t + .035 * cos(a) + .012), (.30, w, .05), (RND.uniform(-1, 1), s * math.degrees(a) + s * -5, RND.uniform(-1, 1))))
        boxes('deck', [((s * .465, 0, .80 + Ln * sin(a) / 2 - .015), (Ln, dp - .06, .05), (0, s * math.degrees(a), 0))], post, .01)
        boxes('barge', [((s * .475, -dp / 2 - .01, .80 + Ln * sin(a) / 2 + .02), (Ln + .06, .06, .135), (0, s * math.degrees(a), 0))], trim, .025)
    for i in range(3): boxes('tile', T[i], tl[i], .022)
    pipe('ridge', [(0, -dp / 2 - .02, TOP + .075), (0, dp / 2 + .02, TOP + .075)], .062, stuff(DEEP, None, 7, rough=.6), 1)
    move(puff('disc', oval(.17, .17), .04, trim, k=5), (0, -D - .055, 1.355)); move(puff('heart', heart_pts(.105), .045, enamel(DEEP)), (0, -D - .10, 1.345))
    s = slab('sign', rrect(.86, .235, .07), .06, trim, .02); s.location = (0, -D - .13, 1.10); words('LUCKY', .175, .012, enamel('#B93C68'), (0, -D - .172, 1.10))
    L = [straw((RND.gauss(0, .2), -D + RND.uniform(-.16, .3), .12 + RND.random() * .09), (RND.uniform(-1, 1), RND.uniform(-.6, .6), RND.uniform(-.1, .2)), RND.uniform(.2, .42)) for _ in range(120)]; hay('bed', L); ball('heap', (0, -.35, .08), (.30, .22, .09), stuff('#B98A35', None, 14, bump=.6))
    turn_all(-19, (.015, 0, .01), .945)

@thing(60, 120, 62, 3.4, cam=.0, shade=None)
def lantern():
    lac = enamel('#3B2A33'); go = brass(); N = 150; RX, RZ = .47, .60; prof = []
    for i in range(N + 1): z = -RZ + 2 * RZ * i / N; prof.append((RX * (1 - (z / (RZ * 1.09)) ** 2) ** .5 * (1 - .030 * abs(cos(pi * (i / N) * 13)) ** 6), z))
    o = lathe('paper', prof, skin(.6, 0, .05, 0), 240, 0); fl = [(-1.95, .10, .20, 0), (-1.10, -.20, .155, 20), (-2.62, -.30, .13, 40), (-.72, .26, .12, 10), (-1.62, -.40, .085, 0), (-1.35, .36, .085, 30)]; c0, c1, pet, eye = srgb('#D93A2C'), srgb('#F26A2E'), srgb('#FFF1E2'), srgb('#F4A92C')
    def col(co):
        a = math.atan2(co.y, co.x); c = mix(c1, c0, sstep(.0, .62, abs(co.z + .08)))
        for fa, fz, r, t in fl:
            u, v = (a - fa) * .47, co.z - fz; d = hypot(u, v); q = math.atan2(v, u) + rad(t); e = r * (.62 + .38 * abs(cos(2.5 * q)) ** .7 - .12 * math.exp(-((((q / (2 * pi / 5)) % 1) ** 1 * 2 * pi / 5) / .12) ** 2))
            if d < e: c = mix(pet, srgb('#FFC9C0'), .75 * (1 - d / r) ** 1.5)
            if d < r * .17: c = eye
        return c
    paint(o, col); m = o.data.materials[0]; t = m.node_tree; b = t.nodes['Principled BSDF']; at = next(n for n in t.nodes if n.type == 'VERTEX_COLOR'); lw, mr = t.nodes.new('ShaderNodeLayerWeight'), t.nodes.new('ShaderNodeMapRange')
    lw.inputs[0].default_value = .5; mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value, mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = 0, .8, .85, .12; t.links.new(lw.outputs['Facing'], mr.inputs[0]); t.links.new(at.outputs[0], b.inputs['Emission Color']); t.links.new(mr.outputs[0], b.inputs['Emission Strength'])
    for s in (-1, 1): lathe('cap', [(0, -.075), (.205, -.075), (.225, -.05), (.225, .05), (.205, .075), (0, .075)], lac, 48, 0).location = (0, 0, s * (RZ + .045)); ring('g', .226, .014, go, (0, 0, s * (RZ + .045)))
    pipe('cord', [(0, 0, RZ + .1), (0, 0, 1.26)], .017, cloth('#8A4B35'), 1); ring('eye', .05, .014, go, (0, 0, RZ + .16), (90, 0, 0)); silk = stuff('#F0B23E', '#D8902A', 20, (1, 1, .1), rough=.45, sheen=.4)
    pipe('c', [(0, 0, -RZ - .1), (0, 0, -.82)], .014, silk, 1); ball('knot', (0, 0, -.80), (.055, .055, .05), silk); ring('bind', .045, .013, enamel('#C8402F'), (0, 0, -.86))
    strands('tas', [[(.03 * cos(a) * f, .03 * sin(a) * f, -.84), (.07 * cos(a) * f, .07 * sin(a) * f, -.94), (.075 * cos(a) * f, .075 * sin(a) * f, -1.10 - RND.random() * .03)] for i in range(90) for a, f in [(i * 2.4, ((i + .5) / 90) ** .5)]], .008, silk)

@thing(200, 104, 96, 2.8, cam=.3, shade=None, spp=5, quality=78)
def rainbow():
    cols = [srgb(c) for c in ('#EE4465', '#F78A2C', '#FACB34', '#58BE5E', '#3F98E4', '#8264DC')]; R0, R1 = .85, 1.80; vs, fs = [], []; NT, NP = 160, 72
    for i in range(NT + 1):
        t = pi * i / NT
        for j in range(NP): p = 2 * pi * j / NP; r = (R0 + R1) / 2 + (R1 - R0) / 2 * cos(p); u = (R1 - r) / (R1 - R0) * 6; y = .17 * (1 if sin(p) > 0 else -1) * abs(sin(p)) ** .8 * (.80 + .20 * abs(sin(pi * u)) ** .8); vs.append((r * cos(t), y, r * sin(t)))
    for i in range(NT):
        for j in range(NP): k = (j + 1) % NP; fs.append((i * NP + j, (i + 1) * NP + j, (i + 1) * NP + k, i * NP + k))
    o = mesh('bow', vs, fs, skin(.45, 0, .1, .42))
    def col(co):
        u = (R1 - hypot(co.x, co.z)) / (R1 - R0) * 6 - .5; i = max(0, min(5, int(math.floor(u)))); f = u - math.floor(u) if 0 <= u < 5 else (0 if u < 0 else 1); return mix(cols[i], cols[min(5, i + 1)], sstep(.28, .72, f)) if u >= 0 else cols[0]
    paint(o, col); m = o.data.materials[0]; t = m.node_tree; b = t.nodes['Principled BSDF']; N = lambda k: t.nodes.new('ShaderNode' + k)
    # thinner at both edges and towards the ends: light in the air, not a thing
    co, se, cb, ln, mr = N('TexCoord'), N('SeparateXYZ'), N('CombineXYZ'), N('VectorMath'), N('ValToRGB'); ln.operation = 'LENGTH'; t.links.new(co.outputs['Object'], se.inputs[0]); t.links.new(se.outputs[0], cb.inputs[0]); t.links.new(se.outputs[2], cb.inputs[2]); t.links.new(cb.outputs[0], ln.inputs[0]); s = N('MapRange'); s.inputs['From Min'].default_value, s.inputs['From Max'].default_value = R0, R1; t.links.new(ln.outputs['Value'], s.inputs[0]); t.links.new(s.outputs[0], mr.inputs[0])
    cr = mr.color_ramp; cr.interpolation = 'EASE'; cr.elements[0].position, cr.elements[0].color = 0, (0, 0, 0, 1); cr.elements[1].position, cr.elements[1].color = 1, (0, 0, 0, 1)
    for p, v in ((.11, .80), (.89, .80)): cr.elements.new(p).color = (v, v, v, 1)
    t.links.new(mr.outputs[0], b.inputs['Alpha'])
    for s, sd in ((-1, 3), (1, 8)): cloud('c', (s * 1.36, -.34, -.085), .45, sd, .85, 14)

@thing(120, 100, 81, 3.1)
def tent():
    can = cloth('#FFF0D8', '#F6DDB8', emit=.03); pink = cloth(ROSE, '#D65C85'); inn = cloth('#B98A5C', '#8F6540'); pole = wood('#B57B45', None, 2); D, HW, H = .80, 1.0, 1.62
    # the canvas hangs in a soft curve from the ridge to the ground
    def side(s):
        def f(u, v): x = HW * (u ** 1.0); z = H * (1 - u) - .13 * sin(pi * u) - .05 * sin(pi * u) * sin(pi * v); return (s * (x + .015), -D + 2 * D * v, max(.0, z) + .02 * (u > .98))
        return f
    for s in (-1, 1):
        g = sheet('side', side(s), 28, 30, can, .025, 1); g.data.materials.append(pink)
        for i, p in enumerate(g.data.polygons): p.material_index = 1 if (i // 30) >= 24 else 0
        # stripes of ribbon sewn over it
        for v in (.14, .5, .86): h = sheet('rib', lambda u, w, v=v: tuple(Vector(side(s)(u, v + (w - .5) * .09)) + Vector((s * .016, 0, .016))), 28, 3, pink, .012, 1)
    mesh('back', [(-HW, D - .02, 0), (HW, D - .02, 0), (0, D - .02, H)], [(0, 1, 2)], inn); mesh('mat', [(-HW, -D, .012), (HW, -D, .012), (HW, D, .012), (-HW, D, .012)], [(0, 1, 2, 3)], cloth('#C7604F', '#A84B40'))
    # the two front flaps, drawn aside and tied
    for s in (-1, 1):
        def f(u, v, s=s):   # u down, v from the side edge towards the middle
            z = H * (1 - u); e = Vector(side(s)(u, 0)); w = HW * u; o = .86 - .40 * sstep(.05, .55, u) + .04 * sstep(.62, 1, u); x = abs(e.x) - w * v * o; return (s * (x + .03 * (1 - sstep(0, .1, v))), -D - .012 - .03 * sstep(0, .2, v) - .07 * sin(v * pi) * u - .05 * sin(v * 9 + u * 2) * u * sstep(.3, .6, u), max(.0, e.z - .02 * v))
        sheet('flap', f, 24, 14, can, .022, 1); sheet('hem', lambda u, w, s=s: tuple(Vector(f(u, .90 + w * .12)) + Vector((0, -.018, 0))), 24, 3, pink, .014, 1)
        p = Vector(f(.60, .97)); ball('tie', p + Vector((s * .02, -.03, 0)), (.055, .04, .05), enamel(MUST)); pipe('tb', [p + Vector((0, -.02, 0)), p + Vector((s * .16, -.05, -.05)), Vector(f(.60, .3)) + Vector((0, -.05, 0))], .017, cloth(MUST), 4)
    for y in (-D - .02, D): pipe('pole', [(0, y, 0) if y > 0 else (0, y, H - .1), (0, y, H + (.32 if y < 0 else .12))], .030, pole, 1)
    pipe('ridge', [(0, -D - .1, H - .0), (0, D + .06, H)], .03, wood('#B57B45', None, 1), 1)
    for s in (-1, 1): pipe('rope', [(0, -D - .02, H - .02), (s * .62, -D - .22, .60), (s * 1.10, -D - .2, .03)], .010, cloth('#EBD3A5'), 6); boxes('peg', [((s * 1.10, -D - .2, .04), (.03, .03, .13), (0, s * 24, 0))], pole, .008)
    fl = sheet('flag', lambda u, v: (-.05 - .40 * u, -D - .02 + .03 * sin(u * 6), H + .20 + (.5 - v) * .22 * (1 - u) + .008), 12, 5, cloth(MUST, '#D98412'), .012, 1)
    # a cushion and a small light inside
    ball('cush', (.10, .05, .13), (.34, .26, .13), cloth(TEAL, '#3C8C90')); l = bpy.data.lights.new('in', 'POINT'); l.energy = 16; l.color = (1, .72, .40); l.shadow_soft_size = .1; o = link(bpy.data.objects.new('in', l)); o.location = (-.1, .1, .95); ball('lamp', (-.1, .1, .95), .06, glowing('#FFD58A', 5))
    turn_all(-20, (.015, 0, 0), .81)

def copies(o, places):   # the same thing many times over: (location, turn in degrees, size)
    out = []
    for loc, rot, s in places: q = link(bpy.data.objects.new(o.name, o.data)); out.append(move(q, loc, rot, s))
    bpy.data.objects.remove(o); return out
def lumpy(o, amount=.05, size=.4, detail=2):   # an uneven, handmade surface
    d = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new('lump', 'CLOUDS'); tx.noise_scale = size; tx.noise_depth = detail; d.texture = tx; d.strength = amount; d.mid_level = .5; d.texture_coords = 'LOCAL'; return o

@thing(70, 110, 99, 4.0)
def snowman():
    sn = snowy(); lumpy(ball('low', (0, 0, .46), (.56, .55, .52), sn, 96), .045, .3); lumpy(ball('head', (0, -.02, 1.22), (.385, .38, .37), sn, 96), .03, .25); lumpy(ball('drift', (.02, -.02, .02), (.55, .50, .09), sn, 64), .05, .2)
    coal = stuff('#3A3436', '#1F1B1E', 9, rough=.5, bump=.6); face = lambda x, z, r=.375: -(max(0, r * r - x * x - (z - 1.22) ** 2) ** .5) - .02
    for s in (-1, 1): ball('eye', (s * .135, face(.135, 1.30) - .005, 1.30), (.046, .032, .052), coal, 20); ball('glint', (s * .135 - .014, face(.135, 1.30) - .035, 1.32), .011, glowing('#FFFFFF', 1.5), 10); ball('cheek', (s * .225, face(.225, 1.17) + .010, 1.17), (.062, .02, .045), stuff('#F7B3BE', None, 5, bump=0, sub=.3, lo=0, hi=.1), 20)
    for i in range(6): x = (i - 2.5) * .062; z = 1.075 + .10 * (x / .16) ** 2 * .5; ball('smile', (x, face(x, z), z), (.021, .018, .021), coal, 12)
    c = lathe('nose', [(0, 0), (.062, .0), (.068, .03), (.056, .12), (.034, .24), (.012, .32), (0, .335)], stuff('#F58B32', '#E06F1E', 8, rough=.5, sub=.1), 32, lobes=lambda a, z: 1 - .06 * abs(sin(z * 38))); move(c, (0, -.375, 1.215), (97, 0, 14))
    for z in (.72, .47): ball('button', (0, -.535 + (z - .47) ** 2 * .9, z), (.045, .03, .045), coal, 20)
    # a knitted scarf, a felt hat with a holly sprig, twig arms
    kn = [stuff(c, None, 60, (1, 1, 1), rough=.9, bump=.7, dist=.015, bscale=46, sheen=.5) for c in (ROSE, CREAM)]
    def knit(name, pts, r, flat=.62, closed=False, n=10, tw=26):
        p = [Vector(q) for q in spline(pts, n, closed)]; S = 16; vs, fs, mi = [], [], []; N = len(p)
        for i, q in enumerate(p):
            t = ((p[(i + 1) % N] if closed or i < N - 1 else q) - (p[i - 1] if closed or i > 0 else q)).normalized(); s = t.cross(Vector((0, 0, 1)) if abs(t.z) < .8 else Vector((0, -1, 0))).normalized(); u = s.cross(t)
            for j in range(S): a = 2 * pi * j / S; k = r * (1 + .10 * abs(sin(i * 1.6 + j * .4))); vs.append(q + (s * cos(a) * flat + u * sin(a)) * k)
        for i in range(N if closed else N - 1):
            for j in range(S): fs.append((i * S + j, i * S + (j + 1) % S, ((i + 1) % N) * S + (j + 1) % S, ((i + 1) % N) * S + j)); mi.append((i // 5) % 2)
        if not closed: fs += [tuple(range(S))[::-1], tuple(range((N - 1) * S, N * S))]; mi += [0, 0]
        o = mesh(name, vs, fs); [o.data.materials.append(m) for m in kn]
        for f, i in zip(o.data.polygons, mi): f.material_index = i
        return o
    knit('scarf', [(.36 * cos(a), .36 * sin(a) - .02, .895 + .03 * sin(a)) for a in [2 * pi * i / 10 for i in range(10)]], .098, .8, True); knit('end', [(.20, -.34, .90), (.27, -.46, .78), (.30, -.54, .60), (.33, -.565, .42)], .092, .42); knit('end2', [(.16, -.36, .88), (.13, -.48, .76), (.12, -.56, .62)], .088, .42)
    for bx, bz in ((.33, .38), (.12, .57)): strands('fr', [[(bx + (i - 4) * .018, -.565, bz + .03), (bx + (i - 4) * .021, -.575, bz - .05)] for i in range(9)], .009, kn[0])
    fe = cloth(PLUM, '#3A2636'); h = [lathe('hat', [(0, 0), (.36, 0), (.375, .018), (.36, .04), (.235, .05), (.225, .08), (.232, .30), (.215, .345), (.17, .36), (0, .355)], fe, 64, 4), lathe('band', [(.234, .055), (.242, .06), (.240, .125), (.232, .13)], cloth(DEEP), 64, 0)]; g = stuff('#4E8A46', None, 6, rough=.4)
    for k, r in ((0, 30), (1, -38)): h.append(move(puff('leaf', [(0, 0), (.05, .03), (.035, .07), (.065, .10), (.03, .14), (0, .19), (-.03, .14), (-.065, .10), (-.035, .07), (-.05, .03)], .012, g, N=60, c=(0, .09)), (.13, -.225, .10), (-6, r, 20)))
    h += [ball('berry', (.13 + dx, -.255, .10 + dz), .026, enamel('#D8362F'), 14) for dx, dz in ((-.02, 0), (.025, .015), (.004, -.03))]; group(h, (.01, 0, 1.52), (-5, 7, 0))
    lumpy(ball('hs', (.02, 0, 1.885), (.19, .19, .035), sn, 32), .02, .1); tw = wood('#8A6346', None, 2)
    for s in (-1, 1): pipe('arm', [(s * .40, -.12, .66), (s * .53, -.16, .80), (s * .60, -.18, .98)], [.026, .022, .015], tw); pipe('f', [(s * .56, -.17, .88), (s * .645, -.19, .92)], [.013, .009], tw); pipe('f', [(s * .585, -.18, .94), (s * .535, -.19, 1.03)], [.012, .008], tw)

@thing(120, 110, 94, 3.0)
def castle():
    st = stuff('#F7DCC6', '#EBC4AC', 3.0, rough=.75, bump=.25, dist=.02, bscale=16, sub=.05); st2 = [stuff(c, None, 5, rough=.75, bump=.3, lo=.2, hi=.8) for c in ('#FBE8D6', '#EDC9B2', '#E6B9A6')]; vio = [stuff(c, None, 6, rough=.6, bump=.25) for c in (VIOLET, '#7E6BC8', '#9F8EE0')]; win = glowing('#FFD27A', 1.6); wd = wood('#A8683C', None, 2); go = brass(); DARKW = dark('#5A3A3A')
    def cap(x, y, r, z, h, flag=None):   # a roof of small tiles, a brass ball, a flag
        for i in range(7):
            t0, t1 = i / 7, (i + 1.35) / 7; n = 0; r0 = (r + .09) * (1 - t0) + .01; r1 = (r + .09) * max(0, 1 - t1) + .008; N = max(7, int(r0 * 44)); k = pi / N
            lathe('rf', [(r0 * .99, z + h * t0), (r0 + .012, z + h * t0 + .010), (r0 * .97, z + h * t0 + .03), (r1, z + h * min(1.02, t1))], vio[i % 3], 96, 0, lobes=lambda a, zz, N=N, i=i, z0=z + h * t0: 1 - .045 * (1 - abs(sin(N * a / 2 + (i % 2) * pi / 2))) * math.exp(-((zz - z0) / .05) ** 2)).location = (x, y, 0)
        ball('kn', (x, y, z + h + .01), .032, go, 16)
        if flag: pipe('fp', [(x, y, z + h), (x, y, z + h + .24)], .011, go, 1); sheet('fl', lambda u, v: (x + .24 * u, y + .025 * sin(u * 7), z + h + .235 - v * .14 * (1 - .0 * u) - (.07 - abs(v - .5) * .14) * 0 - .02 * sin(u * 5)), 12, 4, cloth(flag), .010, 1)
    def tower(x, y, r, h, seed):
        lathe('tw', [(r * 1.10, 0), (r * 1.10, .05), (r, .09), (r * .97, h - .15), (r * 1.13, h - .07), (r * 1.13, h), (0, h)], st, 72, 0).location = (x, y, 0); rn = random.Random(seed)
        for i in range(int(26 * h)): a = rn.uniform(-pi, 0); z = .14 + .105 * rn.randrange(int((h - .3) / .105)); q = r * .985; boxes('s', [((x + q * cos(a), y + q * sin(a), z), (rn.uniform(.10, .15), .035, .072), (0, 0, math.degrees(a) + 90))], rn.choice(st2), .014)
    def window(x, y, z, w, h, a=0): ar = arch(w, h, 14); g = [slab('wi', ar, .03, win, .005), slab('wf', arch(w + .06, h + .045, 14, -.015), .05, st2[0], .012, [ar[::-1]]), boxes('wb', [((0, -.02, h * .45), (.014, .02, h * .9), (0, 0, 0)), ((0, -.02, h * .42), (w, .02, .014), (0, 0, 0))], wd, 0)]; group(g, (x, y, z), (0, 0, a))
    tower(0, .42, .40, 1.10, 3); cap(0, .42, .42, 1.10, .50, ROSE); window(0, .02 - .0, .80, .15, .24)
    # the wall, its battlements, the gate
    ar = arch(.46, .60, 20); w = slab('wall', [(-.80, 0), (.80, 0), (.80, .72), (-.80, .72)], .34, st, .015, [ar[::-1]]); w.location = (0, -.10, 0); boxes('top', [((0, -.10, .735), (1.5, .42, .07), (0, 0, 0))], st2[0], .02); boxes('mer', [((x, -.27, .83), (.13, .09, .15), (0, 0, 0)) for x in (-.44, -.22, 0, .22, .44)], st, .025)
    move(slab('gf', arch(.60, .67, 20), .08, st2[1], .02, [ar[::-1]]), (0, -.29, 0)); mesh('in', [(-.3, .0, 0), (.3, .0, 0), (.3, .0, .7), (-.3, .0, .7)], [(0, 1, 2, 3)], DARKW)
    move(slab('door', arch(.45, .59, 20), .05, wd, .008), (0, -.16, 0)); boxes('gb', [((0, -.20, z), (.43, .03, .035), (0, 0, 0)) for z in (.12, .36)], go, .006); boxes('gap', [((x, -.188, .28), (.010, .012, .54), (0, 0, 0)) for x in (-.11, 0, .11)], DARKW, 0); ring('hd', .035, .009, go, (.055, -.215, .25), (90, 0, 0), seg=24)
    move(puff('he', heart_pts(.075), .03, enamel(DEEP)), (0, -.325, .655)); rn = random.Random(4)
    for i in range(11): x = (-1, 1)[i % 2] * rn.uniform(.36, .50); boxes('ws', [((x, -.268, .10 + .105 * (i // 2)), (rn.uniform(.09, .14), .03, .07), (0, 0, 0))], rn.choice(st2), .012)
    for s, sd in ((-1, 7), (1, 12)): tower(s * .78, -.14, .275, .92, sd); cap(s * .78, -.14, .285, .92, .48, MUST if s < 0 else TEAL); window(s * .78 - .03 * 0, -.425, .52, .125, .21)
    # ivy on one tower, a red carpet out of the gate
    lf = [stuff(c, None, 6, rough=.6) for c in ('#6FA645', '#5B9140')]
    for i in range(34): a = rn.uniform(-2.5, -1.15) - .25; z = abs(rn.gauss(0, .24)) + .03; q = .30; move(puff('iv', heart_pts(.042), .008, lf[i % 2], N=30, it=0), (-.78 + q * cos(a), -.14 + q * sin(a) - .005, z), (-20, rn.uniform(120, 240), math.degrees(a) + 90))
    turn_all(0, (0, 0, 0), .93)

@thing(60, 120, 108, 4.0, shade='own')
def rocket():
    wh = enamel('#FFF3E2', coat=.6); ro = enamel(ROSE, coat=.6); vi = enamel('#7F6CC9', coat=.5); go = brass(); P = [(.22, .36), (.27, .42), (.335, .62), (.365, .92), (.352, 1.25), (.29, 1.60), (.18, 1.88), (.07, 2.05), (0, 2.085)]; pr = spline(P, 8); rad_ = lambda z: float(np.interp(z, [q[1] for q in pr], [q[0] for q in pr]))
    lathe('body', [(0, .36)] + [q for q in pr if q[1] <= 1.56], wh, 96, 0); lathe('nose', [q for q in pr if q[1] >= 1.555], ro, 96, 0); ring('n1', rad_(1.56) + .002, .020, go, (0, 0, 1.56)); ring('n2', rad_(.60) + .002, .018, go, (0, 0, .60)); lathe('bnd', [(rad_(z) + .006, z) for z in np.linspace(.62, .74, 6)], ro, 96, 0); ball('tip', (0, 0, 2.10), .034, go, 20)
    lathe('noz', [(.12, .36), (.15, .33), (.20, .20), (.185, .19), (.13, .30), (0, .30)], stuff('#8A7F8C', '#6B616E', 6, metal=.7, rough=.35), 48, 0)
    # three fins with round feet
    fp = corners([(.18, .98, .02), (.36, .80, .10), (.55, .40, .10), (.565, .02, .05), (.47, -.02, .05), (.40, .22, .10), (.18, .40, .02)], .05)
    for a in (0, 180, 262): f = slab('fin', [(x, z) for x, z in fp], .085, vi, .035); f.rotation_euler = (0, 0, rad(a)); e = ball('foot', (0, 0, 0), (.062, .062, .045), go, 20); r = rad(a); e.location = (.515 * cos(r), .515 * sin(r), .025)
    z0 = 1.20; r0 = rad_(z0); g = [ring('pw', .165, .034, go, (0, 0, 0), (90, 0, 0)), move(puff('glass', oval(.155, .155), .05, stuff('#4C7FB8', '#2E4F86', 2, rough=.08, coat=1, bump=0), k=2), (0, .015, 0)), puff('refl', oval(.05, .022), .01, glowing('#FFFFFF', 1.1), N=30)]; move(g[2], (-.055, -.045, .07), (0, -35, 0)); g += [ball('rv', (.165 * cos(a), -.03, .165 * sin(a)), .013, wh, 10) for a in [pi * i / 4 + .2 for i in range(8)]]; group(g, (0, -r0 - .005, z0), (-4, 0, 0))
    for a in range(-70, 71, 20): r = rad(a - 90); q = rad_(.50) + .003; ball('riv', (q * cos(r), q * sin(r), .50), .014, go, 10)
    move(puff('he', heart_pts(.085), .03, ro), (0, -rad_(.90) - .004, .89), (-2, 0, 0))
    part('flame')
    def fire(name, r, l, stops, a, p):
        m = bpy.data.materials.new('fire'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; co, se, mr, rp, lw, mu = (t.nodes.new('ShaderNode' + x) for x in ('TexCoord', 'SeparateXYZ', 'MapRange', 'ValToRGB', 'LayerWeight', 'Math')); t.links.new(co.outputs['Object'], se.inputs[0]); mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = .30 - l, .30; t.links.new(se.outputs[2], mr.inputs[0]); t.links.new(mr.outputs[0], rp.inputs[0]); e = rp.color_ramp.elements; e[0].color, e[1].color = (*srgb(stops[0]), 1), (*srgb(stops[1]), 1); b.inputs['Base Color'].default_value = (0, 0, 0, 1); t.links.new(rp.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = p; b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; lw.inputs[0].default_value = .35; mu.operation = 'MULTIPLY_ADD'; mu.inputs[1].default_value = -a; mu.inputs[2].default_value = a; t.links.new(lw.outputs['Facing'], mu.inputs[0]); t.links.new(mu.outputs[0], b.inputs['Alpha'])
        lathe(name, [(0, .30 - l), (r * .30, .30 - l * .80), (r * .85, .30 - l * .48), (r, .30 - l * .24), (r * .72, .30)], m, 48, 6)
    fire('f1', .215, .50, ('#F0502A', '#FFA42E'), .95, 1.7); fire('f2', .135, .36, ('#FFC23A', '#FFF0B0'), 1.0, 2.2)

@thing(120, 80, 52, 3.1)
def igloo():
    R = 1.0; sn = snowy('#F6FAFF', '#DFEAF8', emit=.04); hs = [0, .20, .40, .59, .76, .90, 1.02]   # the rows of blocks, by height
    def groove(d): return math.exp(-(d / .016) ** 2)
    def dome(th, a):   # th: 0 at the ground, pi/2 on top
        z = sin(th); g = min(abs(z - h) for h in hs[1:-1]); i = max(k for k in range(len(hs)) if z >= hs[k] - 1e-6); n = [15, 14, 12, 10, 7, 5, 1][i]; w = 2 * pi / n; b = abs(((a + (i % 2) * w / 2 + i * .13) % w) - w / 2); g2 = (w / 2 - b) * cos(th); q = max(groove(g), groove(g2) if i < 5 else 0); u = noise.noise(Vector((i * 3.1, int((a + (i % 2) * w / 2 + i * .13) // w) * 1.7, 0))); return R * (1 - .040 * q + .018 * u)
    vs, fs = [], []; NA, NT = 300, 110
    for i in range(NT + 1):
        th = pi / 2 * i / NT
        for j in range(NA): a = 2 * pi * j / NA; r = dome(th, a); vs.append((r * cos(th) * cos(a), r * cos(th) * sin(a), r * sin(th) * .96))
    for i in range(NT):
        for j in range(NA):
            k = (j + 1) % NA; c = vs[i * NA + j]
            if c[1] < -.6 and abs(c[0]) < .30 and c[2] < .46: continue
            fs.append((i * NA + j, i * NA + k, (i + 1) * NA + k, (i + 1) * NA + j))
    d = mesh('dome', vs, fs, sn)
    # the way in: a short vault of the same blocks, warm light from inside
    vs, fs = [], []; Y0, Y1 = -.72, -1.26; NU, NY = 90, 44
    for (r, inn) in ((.50, 0), (.335, 1)):
        b0 = len(vs)
        for i in range(NY + 1):
            v = i / NY; y = Y0 + (Y1 - Y0) * v
            for j in range(NU + 1):
                a = pi * j / NU; q = r
                if not inn: g = min(abs(v - .5) * .54, 1); n = 5; w = pi / n; bb = (a + (w / 2 if v > .5 else 0)) % w; g2 = min(bb, w - bb) * r; q = r * (1 - .06 * max(groove(g), groove(g2) if .02 < a < pi - .02 else 0))
                vs.append((q * cos(a), y, q * sin(a) * 1.10))
        fs += [(b0 + i * (NU + 1) + j, b0 + i * (NU + 1) + j + 1, b0 + (i + 1) * (NU + 1) + j + 1, b0 + (i + 1) * (NU + 1) + j) for i in range(NY) for j in range(NU)]
    k = (NU + 1) * (NY + 1); fs += [(NY * (NU + 1) + j, NY * (NU + 1) + j + 1, k + NY * (NU + 1) + j + 1, k + NY * (NU + 1) + j) for j in range(NU)]; vt = mesh('vault', vs, fs, sn); vt.data.materials.append(stuff('#B5612F', '#8A4322', 3, sub=.1))
    for i, p in enumerate(vt.data.polygons): p.material_index = 1 if NY * NU <= i < 2 * NY * NU else 0   # firelight colours inside
    lathe_ = ring('lip', .418, .088, sn, (0, Y1 + .01, 0), (90, 0, 0)); lathe_.scale = (1, 1.10, .7)
    for s in (-1, 1): lumpy(ball('snow', (s * .55, -1.05, .02), (.24, .30, .09), sn, 32), .05, .2)
    lumpy(ball('drift', (0, .05, -.02), (1.10, 1.06, .09), sn, 48), .06, .25); mesh('floor_', [(-.33, -1.25, .02), (.33, -1.25, .02), (.33, .3, .02), (-.33, .3, .02)], [(0, 1, 2, 3)], cloth('#B8483F', '#93352F')); ball('deep', (0, .12, 0), (.86, .56, .84), stuff('#7A3519', '#571F10', 3), 32)
    l = bpy.data.lights.new('in', 'POINT'); l.energy = 2.4; l.color = (1, .34, .07); l.shadow_soft_size = .08; o = link(bpy.data.objects.new('in', l)); o.location = (.12, -.46, .34)
    # a little flag on top
    pipe('fp', [(0, 0, .92), (0, 0, 1.17)], .015, wood('#A8683C', None, 2), 1); sheet('fl', lambda u, v: (.27 * u, .02 * sin(u * 7), 1.165 - .075 + (.5 - v) * .15 * (1 - u)), 12, 4, cloth(ROSE), .012, 1); turn_all(-17, (-.02, 0, 0), .90)

@thing(140, 60, 31, 2.9, dark=.4)
def pond():
    R = 1.20; vs, fs = [(0, 0, .03)], []; NA, NR = 120, 40
    edge = lambda a: R * (1 + .035 * sin(3 * a + 1) + .025 * sin(5 * a))
    for i in range(1, NR + 1):
        for j in range(NA): a = 2 * pi * j / NA; r = edge(a) * i / NR; vs.append((r * cos(a), r * sin(a), .03))
    fs += [(0, 1 + j, 1 + (j + 1) % NA) for j in range(NA)] + [(1 + (i - 1) * NA + j, 1 + i * NA + j, 1 + i * NA + (j + 1) % NA, 1 + (i - 1) * NA + (j + 1) % NA) for i in range(1, NR) for j in range(NA)]
    w = mesh('water', vs, fs, skin(.06, 0, 1.0, .16, .25, 5)); c0, c1, c2, c3 = map(srgb, ('#2E7F8E', '#58B4B4', '#A8DCD2', '#E9FBF6'))
    def col(co):
        r = hypot(co.x, co.y) / R; c = mix(c0, c1, sstep(.25, .95, r + .25 * noise.noise(Vector((co.x * 1.6, co.y * 1.6, 1))))); c = mix(c, c2, sstep(.86, 1.02, r) * .7); n = noise.noise(Vector((co.x * 2.0, co.y * 6.5, 4))); c = mix(c, c2, sstep(.12, .5, n) * .55); return mix(c, c3, sstep(.34, .52, n) * .6 * sstep(-.6, .5, co.y))
    paint(w, col); st = [stuff(c, None, 6, rough=.85, bump=.5) for c in ('#B9B0A2', '#A39B90', '#CFC4B2', '#AFA79F')]; moss = stuff('#86A84E', '#5F8A3A', 8, rough=.95, bump=.8); a = 0; i = 0
    while a < 6.2:
        s = RND.uniform(.105, .165); q = edge(a) + .02; o = ball('st', (q * cos(a), q * sin(a), .035), (s * 1.12, s * .88, s * RND.uniform(.55, .75)), st[i % 4], 20); o.rotation_euler = (0, RND.uniform(-.15, .15), a + pi / 2 + RND.uniform(-.2, .2)); lumpy(o, .03, .12)
        if i % 5 == 1: ball('ms', (q * cos(a), q * sin(a), .035 + s * .42), (s * .8, s * .6, s * .28), moss, 16)
        a += s * 1.86 / R; i += 1
    pad = [stuff(c, None, 3, rough=.45, coat=.2, bump=.3) for c in ('#77AE48', '#5F9C44', '#8CBF57')]
    def lily(x, y, r, t, m):
        P = [(0, 0)] + [(r * cos(rad(t) + b), r * sin(rad(t) + b)) for b in np.linspace(.22, 6.06, 40)]; vs = [(x, y, .055)] + [(x + p, y + q, .05 + .018 * (hypot(p, q) / r)) for p, q in P[1:]]; o = mesh('pad', vs, [(0, k, k + 1) for k in range(1, len(vs) - 1)], m); s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = .018; strands('vein', [[(x, y, .066), (x + .9 * r * cos(rad(t) + b), y + .9 * r * sin(rad(t) + b), .078)] for b in np.linspace(.5, 5.8, 8)], .005, stuff('#A9CF7A', None, 3, bump=0))
    lily(-.46, -.30, .36, 70, pad[0]); lily(.60, -.06, .27, 200, pad[1]); lily(.30, -.52, .20, 20, pad[2]); lily(-.12, .52, .24, -60, pad[1]); lily(-.80, .22, .19, 130, pad[2])
    # the water lily
    for rg, (n, t, l, c) in enumerate(((9, 64, .21, '#F29DB9'), (8, 42, .19, '#F8BBCF'), (6, 20, .16, '#FDDCE6'))):
        m = stuff(c, '#FFE9EF', 3, rough=.5, sub=.25, bump=.05)
        for k in range(n): e = link(bpy.data.objects.new('e', None)); p = puff('pt', [(0, 0), (l * .30, l * .45), (l * .22, l * .85), (0, l * 1.05), (-l * .22, l * .85), (-l * .30, l * .45)], .018, m, N=40, c=(0, l * .5), it=1); p.parent = e; p.rotation_euler = (rad(t), 0, 0); e.location = (.60, -.10, .08); e.rotation_euler = (0, 0, 2 * pi * (k + rg * .5) / n)
    ball('ce', (.60, -.10, .13), (.05, .05, .05), stuff('#F7B52C', '#E08F1C', 20, bump=.6), 16)
    # reeds behind
    gr = [stuff(c, None, 5, rough=.6) for c in ('#6FA645', '#8CBF57')]; bl = [[], []]
    for i in range(26): a = RND.choice((RND.gauss(2.2, .16), RND.gauss(.72, .12))); q = R * 1.03; x, y = q * cos(a), q * sin(a); h = RND.uniform(.20, .40); d = RND.uniform(-.10, .10); bl[i % 2].append([(x, y, 0), (x + d * .3, y, h * .6), (x + d, y - .02, h)])
    for i in (0, 1): strands('reed', bl[i], .017, gr[i], .2)
    for x, y, h in ((.93, .80, .42), (1.05, .68, .34)): pipe('cs', [(x, y, 0), (x, y, h)], .010, gr[0], 1); ball('ct', (x, y, h - .02), (.030, .030, .075), stuff('#8A5A38', None, 20), 14)
    part('frog'); g = skin(.42, .15, .35, .04, .15, 24); fx, fy, fz = -.46, -.32, .075; k = 1.12; E = lambda x, y, z, a, b, c, r=None: ((fx + x * k, fy + y * k, fz + z * k), (a * k, b * k, c * k), r)
    f = blob('frog', [E(0, .04, .115, .155, .150, .115), E(0, -.045, .175, .150, .115, .095), E(-.078, -.045, .262, .058, .055, .055), E(.078, -.045, .262, .058, .055, .055), E(-.155, .05, .065, .075, .12, .065), E(.155, .05, .065, .075, .12, .065), E(-.09, -.115, .045, .035, .04, .06), E(.09, -.115, .045, .035, .04, .06)], res=.018); smooth(f, 4)
    gc, gl, be = srgb('#7CC04C'), srgb('#5C9E3C'), srgb('#F6EFC2')
    def fc(co): x, y, z = (co.x - fx) / k, (co.y - fy) / k, (co.z - fz) / k; c = mix(gc, gl, sstep(.02, .14, y)); c = mix(c, gl, sstep(.3, .45, noise.noise(Vector((x * 14, y * 14, z * 14)))) * .7); return mix(c, be, sstep(.145, .105, z) * sstep(-.055, -.10, y) * sstep(.11, .07, abs(x)))
    paint(f, fc); f.data.materials.append(g)
    for s in (-1, 1): ball('ew', (fx + s * .078 * k, fy - .083 * k, fz + .272 * k), .040 * k, enamel('#FFFDF4'), 24); ball('ep', (fx + s * .076 * k, fy - .112 * k, fz + .272 * k), (.024 * k, .014 * k, .028 * k), mat('pp', srgb('#241A22'), .15, coat=1), 20); ball('gl', (fx + s * .076 * k - .008, fy - .127 * k, fz + .284 * k), .008 * k, glowing('#FFFFFF', 1.5), 10); ball('chk', (fx + s * .108 * k, fy - .125 * k, fz + .172 * k), (.026 * k, .010 * k, .018 * k), stuff('#F2A08A', None, 4, bump=0, lo=0, hi=.1), 14)
    for s in (-1, 1): [ball('toe', (fx + s * (.09 + t * .035) * k, fy - .155 * k, fz + .012 * k), (.020 * k, .028 * k, .014 * k), stuff('#8CCB5A', None, 5, bump=0), 12) for t in (-1, 0, 1)]
    pipe('mouth', [(fx + x * k, fy - (.160 - x * x * 2.2) * k, fz + (.163 + x * x * 2.2) * k) for x in (-.085, -.045, 0, .045, .085)], .006 * k, mat('mo', srgb('#3F6B2C'), .7), 5)

@thing(120, 70, 47, 3.1)
def trampoline():
    R, Z = 1.02, .50; steel = stuff('#C9CFDA', '#A9B0C0', 6, metal=.6, rough=.3, bump=.05); net = stuff('#39415E', '#2D344D', 3, rough=.55, bump=.25, bscale=70, dist=.006); cols = [cloth(c, None, rough=.55, sheen=.2) for c in (ROSE, CREAM, TEAL, CREAM, MUST, CREAM)]
    vs, fs = [(0, 0, Z - .055)], []; NA, NR = 96, 16; vs += [(.86 * i / NR * cos(2 * pi * j / NA), .86 * i / NR * sin(2 * pi * j / NA), Z - .055 * (1 - (i / NR) ** 2)) for i in range(1, NR + 1) for j in range(NA)]; fs += [(0, 1 + j, 1 + (j + 1) % NA) for j in range(NA)] + [(1 + (i - 1) * NA + j, 1 + i * NA + j, 1 + i * NA + (j + 1) % NA, 1 + (i - 1) * NA + (j + 1) % NA) for i in range(1, NR) for j in range(NA)]; mesh('mat', vs, fs, net)
    p = puff('star', corners([(x * .30, z * .30) for x, z in star_pts(5, 1, .52)], .05), .012, cloth('#F6C65A'), N=120); p.rotation_euler = (rad(-90), 0, 0); p.location = (0, 0, Z - .045)
    # the soft edge: cushions of three colours
    S = 12
    for s in range(S):
        vs, fs = [], []; NU, NV = 14, 20
        for i in range(NU + 1):
            u = i / NU; e = min(1, sin(pi * min(.999, max(.001, u))) ** .28); a = 2 * pi * (s + .012 + u * .976) / S + .1
            for j in range(NV): b = 2 * pi * j / NV; r = .945 + .135 * cos(b) * (.94 + .06 * e); vs.append((r * cos(a), r * sin(a), Z + .012 + .050 * sin(b) * e))
        fs = [(i * NV + j, (i + 1) * NV + j, (i + 1) * NV + (j + 1) % NV, i * NV + (j + 1) % NV) for i in range(NU) for j in range(NV)] + [tuple(range(NV)), tuple(range(NU * NV, NU * NV + NV))[::-1]]; mesh('pad', vs, fs, cols[s % 6])
    ring('frame', 1.0, .035, steel, (0, 0, Z - .05))
    for a in (-128, -52, 18, 90, 162):
        q = [rad(a - 13), rad(a + 13)]; pt = [(1.0 * cos(q[0]), 1.0 * sin(q[0]), Z - .05), (1.02 * cos(q[0]), 1.02 * sin(q[0]), .10), (1.03 * cos(rad(a - 9)), 1.03 * sin(rad(a - 9)), .035), (1.03 * cos(rad(a + 9)), 1.03 * sin(rad(a + 9)), .035), (1.02 * cos(q[1]), 1.02 * sin(q[1]), .10), (1.0 * cos(q[1]), 1.0 * sin(q[1]), Z - .05)]; pipe('leg', pt, .032, steel, 5)
        ball('ft', (1.03 * cos(rad(a)), 1.03 * sin(rad(a)), .03), (.10, .05, .035), enamel(DEEP), 16)

@thing(90, 72, 58, 3.6, top=30)
def chest():
    wd = [wood(c, None, 0) for c in ('#B9773F', '#A96A36', '#C58549')]; go = brass(); inn = wood('#6B4022', None, 0); X, Y, H = .70, .42, .56
    def lid():   # hinge at the origin, the lid towards us
        N = 7
        for i in range(N):   # curved boards
            a0, a1 = pi * i / N + .004, pi * (i + 1) / N - .004; vs = []; r = Y; K = 5; k = .92
            for x in (-X + .03, X - .03):
                for rr in (1.0, .86):
                    for q in range(K + 1): a = a0 + (a1 - a0) * q / K; vs.append((x, -Y + r * rr * cos(a), r * rr * k * sin(a)))
            c = K + 1; fs = [(q, q + 1, 2 * c + q + 1, 2 * c + q) for q in range(K)] + [(c + q + 1, c + q, 3 * c + q, 3 * c + q + 1) for q in range(K)] + [(0, c, 3 * c, 2 * c), (K, 2 * c + K, 3 * c + K, c + K)]
            o = mesh('lb', vs, fs, wd[i % 3], False); b = o.modifiers.new('b', 'BEVEL'); b.width = .012; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = rad(50)
        for s in (-1, 1): m = slab('end', [(-Y + (Y - .02) * cos(a), (Y - .02) * .92 * sin(a)) for a in np.linspace(0, pi, 24)], .06, wd[1], .01); m.rotation_euler = (0, 0, rad(90)); m.location = (s * (X - .05), 0, 0)
        for x in (-X + .02, -.36, .36, X - .02):   # brass bands
            vs = []; K = 28
            for xx in (x - .055, x + .055):
                for rr in (1.035, .98): vs += [(xx, -Y + Y * rr * cos(a), Y * rr * .92 * sin(a)) for a in np.linspace(-.02, pi + .02, K + 1)]
            c = K + 1; fs = [(q, q + 1, 2 * c + q + 1, 2 * c + q) for q in range(K)] + [(q, c + q, c + q + 1, q + 1) for q in range(K)] + [(2 * c + q + 1, 3 * c + q + 1, 3 * c + q, 2 * c + q) for q in range(K)]; mesh('bd', vs, fs, go)
            for a in (.35, .95, 1.57, 2.2): ball('rv', (x, -Y + Y * 1.04 * cos(a), Y * 1.04 * .92 * sin(a)), .020, go, 10)
        boxes('rim', [((0, -2 * Y + .01, .035), (2 * X + .02, .05, .085), (0, 0, 0)), ((-X, -Y, .035), (.05, 2 * Y, .085), (0, 0, 0)), ((X, -Y, .035), (.05, 2 * Y, .085), (0, 0, 0))], go, .014); boxes('hasp', [((0, -2 * Y - .035, .01), (.17, .04, .20), (0, 0, 0))], go, .03)
    def body():
        for i in range(4):
            z = .07 + i * .133; boxes('f', [((0, -Y, z), (2 * X, .06, .126), (0, 0, 0)), ((0, Y, z), (2 * X, .06, .126), (0, 0, 0))], wd[i % 3], .012); boxes('s', [((s * X, 0, z), (.06, 2 * Y, .126), (0, 0, 0)) for s in (-1, 1)], wd[(i + 1) % 3], .012)
        boxes('base', [((0, 0, .02), (2 * X + .10, 2 * Y + .10, .06), (0, 0, 0))], wd[1], .02); boxes('bands', [((x, -Y - .03, .28), (.11, .03, .56), (0, 0, 0)) for x in (-X + .02, -.36, .36, X - .02)] + [((s * (X + .03), y, .28), (.03, .11, .56), (0, 0, 0)) for s in (-1, 1) for y in (-Y + .03, Y - .03)], go, .010)
        boxes('rim', [((0, -Y, H - .01), (2 * X + .05, .085, .05), (0, 0, 0)), ((0, Y, H - .01), (2 * X + .05, .085, .05), (0, 0, 0)), ((-X, 0, H - .01), (.085, 2 * Y, .05), (0, 0, 0)), ((X, 0, H - .01), (.085, 2 * Y, .05), (0, 0, 0))], go, .014)
        for x in (-X + .02, -.36, .36, X - .02): [ball('rv', (x, -Y - .05, z), .021, go, 10) for z in (.10, .28, .46)]
        boxes('lock', [((0, -Y - .05, .42), (.20, .05, .21), (0, 0, 0))], go, .035); ball('kh', (0, -Y - .078, .44), (.026, .012, .026), dark(), 14); boxes('kh2', [((0, -Y - .078, .40), (.022, .016, .06), (0, 0, 0))], dark(), .004)
        for s in (-1, 1): ring('hd', .085, .017, go, (s * (X + .055), 0, .34), (90, 0, 90), (1, .8, 1), 32)
        # the treasure
        ball('heap', (0, .02, .34), (.62, .36, .24), stuff('#E3A93C', '#B87F22', 9, metal=.5, rough=.4), 32); c = cyl('coin', (0, 0, 0), .075, .022, brass('#F5C04A', emit=.16), seg=24, bevel=.006); hz = lambda x, y: .34 + .25 * max(0, 1 - (x / .64) ** 2 - ((y - .02) / .38) ** 2) ** .5; P = []
        for _ in range(170): x, y = RND.uniform(-.60, .60), RND.uniform(-.34, .34); P.append(((x, y, hz(x, y) + RND.uniform(0, .03)), (RND.uniform(-38, 38), RND.uniform(-38, 38), RND.uniform(0, 360)), 1))
        cop = copies(c, P); [(q.modifiers.new('b', 'BEVEL'), setattr(q.modifiers[-1], 'width', .006)) for q in cop]
        for x, y, r, k in ((-.30, -.20, .075, '#FF7DA0'), (.24, -.22, .07, '#5BC6C0'), (.03, -.05, .085, '#9B86E8'), (.44, .02, .06, '#FF7DA0')): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=r, location=(x, y, hz(x, y) + .05)); g = bpy.context.object; g.rotation_euler = (.4, .3, .5); g.data.materials.append(mat('gem', srgb(k), .06, coat=1, emit=(srgb(k), .25)))
        for i in range(15): t = i / 14; x = -.50 + .52 * t; y = -.12 - .16 * sin(pi * t); ball('pe', (x, y, hz(x, y) + .035), .032, enamel('#FFF6EA', coat=1), 14)
    body(); g = [o for o in bpy.data.objects if o not in KEEP and o.parent is None]; group(g, (-.03, 0, 0), (0, 0, -17), .97); T = rad(-17)
    for nm, ang in (('open', -104), ('lid', 0)):
        part(nm); a = made(lid); h = group(a, (0, 0, 0), (ang, 0, 0)); h.location = (0, Y, H + .012); o = link(bpy.data.objects.new('g', None)); h.parent = o; o.rotation_euler = (0, 0, T); o.location.x = -.03; o.scale = (.97,) * 3

@thing(64, 80, 65, 4.0)
def dinoEgg():
    tw = [stuff(c, None, 14, (1, 1, 1), rough=.8, bump=.4) for c in ('#A8794A', '#C89B5E', '#8A6239')]
    def nest(lo, hi, n, zmax, out):   # twigs and straw woven round, between two angles
        L = [[], [], []]; H = []
        for i in range(n):
            a = RND.uniform(lo, hi); r = RND.uniform(.40, .57); z = .03 + zmax * RND.random() ** .8 * (1 if r > .44 else .7); d = (-sin(a) + RND.uniform(-.35, .35), cos(a) + RND.uniform(-.35, .35), RND.uniform(-.22, .30)); l = RND.uniform(.28, .55); s = straw((r * cos(a), r * sin(a), z), d, l, 0); s = [Vector((q.x, q.y, q.z)) - Vector((cos(a), sin(a), 0)) * (4 * (k / 5 - .5) ** 2 * l * l / (2 * r) * .25 * 1.6) for k, q in enumerate(s)]; (H if i % 5 < 3 else L[i % 3]).append(s)
        hay('hay', H, .012); [strands('tw', l, .019, tw[i], .6) for i, l in enumerate(L) if l]
    ball('bed', (0, 0, .06), (.50, .50, .10), stuff('#A9803F', '#7E5C2A', 14, bump=.7), 32); nest(-.35, pi + .35, 210, .22, 1); nest(-pi, 0, 60, .05, 1)
    part('egg'); N = 150; prof = []
    for i in range(N + 1): t = pi * i / N; z = -cos(t); prof.append((.475 * sin(t) * (1 - .16 * z), .085 + .60 * (1 + z)))
    o = lathe('egg', prof, skin(.38, .2, .3, .02, .25, 40), 200, 0); c0, c1, g1, g2, g3 = map(srgb, ('#FFF4DC', '#F0DDB8', '#7FB65A', '#A9CE78', '#5FAFA6')); sp = [(-1.95, .86, .115, 0), (-1.30, 1.04, .085, 1), (-1.18, .62, .13, 0), (-2.05, .42, .095, 1), (-1.55, .33, .07, 0), (-1.62, 1.17, .05, 0), (-.75, .86, .10, 0), (-2.55, .66, .10, 0), (-1.62, .70, .045, 2), (-.70, .42, .09, 1), (-2.45, 1.02, .07, 2), (-1.02, .34, .045, 2), (-.95, 1.14, .05, 2), (-2.35, .27, .05, 2)]
    def col(co):
        a = math.atan2(co.y, co.x); r = hypot(co.x, co.y); w = noise.noise(co * 9) * .014; c = mix(c1, c0, sstep(.05, .75, co.z + noise.noise(co * 3) * .2)); f = noise.noise(co * 42)
        if f > .42: c = mix(c, srgb('#C9A97A'), .55)
        for sa, sz, sr, k in sp:
            d = hypot((a - sa) * r, co.z - sz) + w
            if d < sr: c = mix(c, mix((g1, g2, g3)[k], (g2, g1, g2)[k], .3 * sstep(sr * .4, 0, d)), sstep(sr, sr - .014, d))
        return c
    paint(o, col); o.rotation_euler = (0, rad(4), 0)
    part('front', casts=()); nest(-pi - .05, .05, 105, .17, 1); g = stuff(LEAF, '#4C8634', 6, sub=.15)
    for x, z, t in ((-.36, .15, -48), (-.24, .10, -84), (.40, .15, 42)): move(puff('leaf', [(0, 0), (.055, .08), (.045, .17), (0, .25), (-.045, .17), (-.055, .08)], .014, g, N=50, c=(0, .12)), (x, -.50 + abs(x) * .28, z), (-25, t, 0))
    daisy((.29, -.50, .17), .075, (58, 14, 0))
    CASTS['front'] = (); CASTS['egg'] = ('', 'front'); CASTS[''] = ('egg', 'front')

@thing(100, 112, 98, 3.2, dark=.5)
def swing():
    wd = wood('#C48A52', None, 2, scale=7); wx = wood('#B0733F', None, 0, scale=7); Z = 1.80; go = brass()
    for s in (-1, 1):
        for y in (-.52, .46): pipe('leg', [(s * .72, 0, Z), (s * .84, y, .02)], [.048, .054], wd, 2)
        pipe('cross', [(s * .785, -.27, .85), (s * .785, .24, .85)], .034, wood('#C48A52', None, 1), 2); ball('kn', (s * .80, 0, Z + .0), (.05, .062, .062), wx, 20)
    pipe('bar', [(-.82, 0, Z), (.82, 0, Z)], .058, wx, 2)
    g = [stuff(c, None, 6, rough=.6, sub=.1) for c in ('#6FA645', '#8CBF57', '#578C3A')]
    def garland(pts, n, r, size=.05):
        p = spline(pts, 10)
        for i in range(n): q = p[int(i / n * (len(p) - 1))]; a = RND.random() * 6.283; move(puff('lf', [(0, 0), (.45, .55), (.35, 1.2), (0, 1.8), (-.35, 1.2), (-.45, .55)], .12, g[i % 3], N=30, c=(0, .9), it=0), (q[0] + r * cos(a), q[1] - abs(r * sin(a)) - .01, q[2] + r * .4 * sin(a)), (RND.uniform(-50, 10), RND.uniform(0, 360), RND.uniform(-30, 30)), size * RND.uniform(.8, 1.25))
    garland([(-.80, -.05, Z + .05), (-.5, -.08, Z + .04), (-.32, -.07, Z + .06)], 26, .07); garland([(.80, -.05, Z + .05), (.5, -.08, Z + .04), (.32, -.07, Z + .06)], 26, .07)
    for x, c, s in ((-.70, '#FFFAF2', .082), (-.55, '#F7A8C0', .072), (-.40, '#FFFAF2', .065), (.70, '#F7A8C0', .082), (.54, '#FFFAF2', .072), (.41, '#F9D66B', .06)): daisy((x, -.10, Z + .03), s, (70, x * 20, 0), c)
    part('seat'); ro = stuff('#D9B57C', '#B08A50', 30, (1, 1, .5), rough=.9, bump=.6)
    for s in (-1, 1): strands('rope', [[(s * .27 + .017 * cos(z * 32 + f), .017 * sin(z * 32 + f), z) for z in np.linspace(.50, Z, 60)] for f in (0, pi)], .019, ro); ring('eye', .066, .014, go, (s * .27, 0, Z), (0, 90, 0), seg=30); ball('knot', (s * .27, 0, .455), (.045, .045, .04), ro, 16)
    b = boxes('seat', [((0, 0, .515), (.74, .27, .058), (0, 0, 0))], wood('#C98F55', None, 0, scale=7), .022); c = ball('cush', (0, 0, .565), (.225, .125, .05), cloth(ROSE, '#D65C85'), 32)
    for s in (-1, 1):
        garland([(s * .27, -.02, .74), (s * .29, -.02, 1.0), (s * .25, -.02, 1.25), (s * .28, -.02, 1.55)], 26, .035, .042)
        for i, z in enumerate((.80, 1.04, 1.28, 1.52)): daisy((s * .27 + (.02 if i % 2 else -.02), -.055, z + s * .04), .062, (74, 0, 0), ('#FFFAF2', '#F7A8C0', '#F9D66B')[(i + (s > 0)) % 3])

@thing(100, 100, 85, 3.1)
def mushroom():
    cr = stuff('#FFF3DF', '#F1DCBE', 2.5, (1, 1, .35), rough=.7, bump=.25, bscale=9, sub=.2); red = stuff('#D93420', '#C42817', 1.6, rough=.35, coat=.35, bump=.08, bscale=5, sub=.12); wd = wood('#A9683A', None, 2); fr = wood('#8A5230', None, 2); go = brass(); win = glowing('#FFD27A', 1.5)
    st = lathe('stem', [(0, 0), (.56, 0), (.575, .05), (.52, .22), (.465, .45), (.45, .68), (.47, .90), (0, .92)], cr, 96, 6, lobes=lambda a, z: 1 + .012 * sin(9 * a) * (1 - z)); prof = [(.40, .80), (.62, .74), (.84, .69), (.925, .70), (.955, .77), (.945, .90), (.86, 1.13), (.69, 1.35), (.45, 1.52), (.20, 1.60), (0, 1.615)]; pr = spline(prof, 8)
    lathe('cap', [q for q in pr if q[0] < 9][len(pr) // 4:], red, 128, 0); lathe('gill', [(.40, .80), (.62, .745), (.84, .695), (.93, .705)], stuff('#FBE6C8', '#E8C79E', 3, sub=.2), 220, 4, lobes=lambda a, z: 1 - .012 * abs(sin(44 * a)))
    ring('skirt', .475, .035, cr, (0, 0, .70), (0, 0, 0), (1, 1, .7))
    top = pr[max(range(len(pr)), key=lambda i: pr[i][0]):]; zs = [q[1] for q in top]; rs = [q[0] for q in top]
    def spot(a, z, s, w=1.0):
        r = float(np.interp(z, zs, rs)); r2 = float(np.interp(z + .02, zs, rs)); n = Vector((.02, 0, -(r2 - r))).normalized(); q = Euler((0, 0, rad(a))).to_matrix() @ Matrix(((n.x, 0, n.z), (0, 1, 0), (-n.z, 0, n.x))).transposed(); o = ball('sp', (r * cos(rad(a)), r * sin(rad(a)), z), (.030, s * w, s), stuff('#FFF8EA', '#F4E4CC', 5, rough=.7, bump=.3, sub=.2), 28); o.rotation_euler = q.to_euler(); return o
    for a, z, s in ((-122, 1.10, .135), (-78, 1.32, .125), (-48, .98, .115), (-100, .86, .065), (-152, .90, .085), (-22, 1.18, .10), (-140, 1.38, .075), (-68, 1.03, .055), (-92, 1.52, .07), (-30, .82, .05), (-170, 1.2, .10), (0, .9, .1), (-52, 1.48, .06)): spot(a, z, s)
    # the door, a round window, a crooked chimney
    def at_wall(objs, a, z, r=.50): group(objs, (r * cos(rad(a)), r * sin(rad(a)), z), (0, 0, a + 90))
    ar = arch(.34, .52, 18); at_wall([move(slab('dr', ar, .05, wd, .012), (0, 0, 0)), slab('fr', arch(.46, .59, 18), .09, fr, .025, [ar[::-1]]), boxes('gp', [((x, -.027, .23), (.008, .01, .42), (0, 0, 0)) for x in (-.06, .06)], dark(), 0), ball('kn', (.105, -.05, .22), .024, go, 14), move(puff('hw', heart_pts(.052), .02, win), (0, -.028, .37))], -84, .035, .525)
    at_wall([puff('gl', oval(.092, .092), .02, win, k=5), ring('wf', .105, .024, fr, (0, -.01, 0), (90, 0, 0), seg=40), boxes('wb', [((0, -.025, 0), (.018, .02, .19), (0, 0, 0)), ((0, -.025, 0), (.19, .02, .018), (0, 0, 0))], fr, .004)], -132, .48, .475)
    at_wall([puff('gl', oval(.062, .062), .02, win, k=5), ring('wf', .072, .019, fr, (0, -.01, 0), (90, 0, 0), seg=40)], -40, .50, .468)
    sn = stuff('#C9BFB0', None, 6, rough=.9, bump=.5); o = ball('step', (.055, -.68, .02), (.25, .15, .045), sn, 32); lumpy(o, .02, .1); pipe('chim', [(.44, .06, 1.30), (.47, .06, 1.52), (.52, .06, 1.62)], [.075, .07, .066], stuff('#B9A590', None, 9, rough=.9, bump=.6), 5); ring('cr', .072, .022, stuff('#8A7565', None, 9), (.525, .06, 1.635), (0, 22, 0), seg=30)
    # moss, small mushrooms and flowers at its foot
    ms = stuff('#8DB255', '#648F3C', 9, rough=.95, bump=.9, dist=.03)
    for a, s in ((-150, .13), (-128, .10), (-46, .12), (-25, .14), (-170, .12)): lumpy(ball('ms', (.58 * cos(rad(a)), .58 * sin(rad(a)), .02), (s * 1.2, s * .8, s * .55), ms, 24), .03, .06)
    for x, y, h, r in ((-.52, -.50, .16, .085), (-.64, -.40, .11, .062)): lathe('ss', [(.026, 0), (.022, h)], cr, 20, 0).location = (x, y, 0); lathe('sc', [(0, 0), (r, 0), (r * 1.02, r * .25), (r * .7, r * .72), (0, r * .9)], red, 32, 5).location = (x, y, h - .01); [ball('sd', (x + r * .55 * cos(b), y + r * .55 * sin(b), h + r * .72), (r * .2, r * .2, r * .08), cr, 10) for b in (-2.4, -1.2, -.2)]
    daisy((.50, -.52, .11), .07, (48, 0, 10)); daisy((.62, -.42, .08), .055, (48, 10, 20), '#F7A8C0')

@thing(80, 112, 100, 3.6, cam=2.6, shade='own', dark=.5)
def balloon():
    cols = [cloth(c, tuple(x * .93 for x in srgb(c)), rough=.6, sheen=.25, emit=.05) for c in (ROSE, CREAM, MUST, CREAM, TEAL, CREAM)]; pr = spline([(.150, .52), (.20, .62), (.36, .82), (.57, 1.10), (.665, 1.36), (.60, 1.63), (.40, 1.83), (.17, 1.91), (0, 1.925)], 12); G = 12; S = G * 14; vs, fs, mi = [], [], []
    for r, z in pr:
        for j in range(S): u = (j % 14) / 14; a = 2 * pi * j / S; q = r * (.965 + .055 * sin(pi * u) ** .7); vs.append((q * cos(a), q * sin(a), z))
    for i in range(len(pr) - 1):
        for j in range(S): k = (j + 1) % S; fs.append((i * S + j, i * S + k, (i + 1) * S + k, (i + 1) * S + j)); mi.append((j // 14) % 6)
    o = mesh('env', vs, fs); [o.data.materials.append(m) for m in cols]
    for p, i in zip(o.data.polygons, mi): p.material_index = i
    o.rotation_euler = (0, 0, rad(6)); ball('top', (0, 0, 1.925), (.09, .09, .02), cols[0], 24); lathe('band', [(q[0] * 1.018 + .004, q[1]) for q in pr if .74 < q[1] < .84], cloth(DEEP), 96, 0)
    lathe('skirt', [(.135, .47), (.158, .54)], cloth(DEEP), 48, 0); wk = stuff('#CF9C5F', '#A87440', 20, rough=.75, bump=.4); R = .185; h = .30; NZ, NA = 60, 160; vs, fs = [], []
    for i in range(NZ + 1):
        z = .02 + h * i / NZ
        for j in range(NA): a = 2 * pi * j / NA; row = int(i / NZ * 9.999); q = (R + .02 * (i / NZ)) * (1 + .045 * sin(10 * a + pi * (row % 2)) * abs(sin(pi * i / NZ * 10))); sq = (abs(cos(a)) ** 5 + abs(sin(a)) ** 5) ** (-1 / 5); vs.append((q * sq * cos(a), q * sq * sin(a), z))
    fs = [(i * NA + j, i * NA + (j + 1) % NA, (i + 1) * NA + (j + 1) % NA, (i + 1) * NA + j) for i in range(NZ) for j in range(NA)] + [tuple(range(NA))[::-1]]; b = [mesh('bask', vs, fs, wk), slab('bot', rrect(.36, .36, .06), .02, wk, .005)]; b[1].rotation_euler = (rad(90), 0, 0); b[1].location = (0, 0, .03)
    lp = [((R + .02) * (abs(cos(a)) ** 5 + abs(sin(a)) ** 5) ** (-1 / 5) * cos(a), (R + .02) * (abs(cos(a)) ** 5 + abs(sin(a)) ** 5) ** (-1 / 5) * sin(a), .325) for a in [2 * pi * i / 40 for i in range(41)]]; b.append(pipe('rim', lp, .025, stuff('#A3683A', None, 12, rough=.6), 2)); group(b, (0, 0, 0), (0, 0, 24))
    ro = stuff('#E3C693', None, 30, rough=.9, bump=0); strands('ropes', [[(.19 * 1.25 * cos(a), .19 * 1.25 * sin(a), .32), (.145 * cos(a), .145 * sin(a), .50)] for a in [rad(24 + 45 + 90 * i) for i in range(4)]] + [[(.20 * cos(a), .20 * sin(a), .32), (.145 * cos(a), .145 * sin(a), .50)] for a in [rad(24 + 90 * i) for i in range(4)]], .009, ro)
    strands('net', [[(q[0] * 1.02 * cos(a), q[0] * 1.02 * sin(a), q[1]) for q in pr if q[1] < .80] for a in [2 * pi * i / 12 for i in range(12)]], .006, ro)
    for a in (-118, -30): x, y = .235 * cos(rad(a)), .235 * sin(rad(a)); lathe('bag', [(0, 0), (.045, 0), (.056, .05), (.045, .11), (.018, .13), (.03, .155)], cloth('#D8B27C', '#B98F58'), 24, 5).location = (x, y, .08); pipe('bl', [(x, y, .22), (x * .95, y * .95, .33)], .007, ro, 1)
    ball('fl', (0, 0, .40), (.035, .035, .06), glowing('#FFB648', 4), 16); cyl('bu', (0, 0, .33), .035, .05, brass(), seg=20)

@thing(70, 100, 86, 3.8, dark=.55)
def telescope():
    wd = wood('#8F5A36', None, 2); go = brass('#EDB64C'); body = enamel('#7F6CC9', coat=.5); cr = enamel(CREAM); Z = .80
    for a in (-150, -30, 90): x, y = cos(rad(a)), sin(rad(a)); pipe('leg', [(.05 * x, .05 * y, Z - .04), (.27 * x, .27 * y, .40), (.50 * x, .50 * y, .03)], [.040, .036, .030], wd, 3); ball('ft', (.505 * x, .505 * y, .025), (.040, .040, .028), go, 16); ball('cl', (.255 * x, .255 * y, .43), (.045, .045, .03), go, 16)
    ring('sp', .235, .013, go, (0, 0, .43)); cyl('hub', (0, 0, Z - .02), .075, .10, go, bevel=.02); ball('jt', (0, 0, Z + .05), .068, go, 24)
    # the tube lies along x here, the big end to the right
    def seg_(x0, x1, r0, r1, m, nm='sg'): o = lathe(nm, [(0, x0), (r0, x0), (r1, x1), (0, x1)], m, 64, 0); o.rotation_euler = (0, rad(90), 0); return o
    g = [seg_(-.36, .34, .115, .150, body), seg_(.30, .60, .172, .180, cr), seg_(-.56, -.36, .080, .084, cr), seg_(-.66, -.56, .058, .062, dark('#3B2A33')), seg_(-.68, -.645, .080, .080, go), seg_(-.03, .05, .150, .152, go)]
    for x, r in ((.30, .172), (.60, .182), (-.36, .112), (-.555, .083), (.34, .172)): g.append(ring('rg', r, .017, go, (x, 0, 0), (0, 90, 0)))
    gl = lathe('gl', [(0, .03), (.08, .025), (.145, .008), (.165, 0)], stuff('#8FCBEA', '#4D86C4', 2, rough=.05, coat=1, bump=0, emit=.12), 48, 4); gl.rotation_euler = (0, rad(90), 0); gl.location = (.585, 0, 0); g.append(gl)
    fs_ = [seg_(-.30, .0, .026, .034, go), ball('b1', (-.25, 0, -.06), .02, go, 12), ball('b2', (-.04, 0, -.06), .02, go, 12)]; g.append(group(fs_, (0, -.05, .185)))
    for x, z, s in ((.14, .02, .062), (.0 - .13, -.02, .045)): g.append(move(puff('st', corners([(q * s, w * s) for q, w in star_pts(5, 1, .5)], .008), .016, go, N=60), (x, -.138 if x > 0 else -.128, z), (0, 0, 3)))
    group(g, (0, -.01, Z + .20), (0, -30, -20));

# ================= the work =================
os.makedirs(OUT, exist_ok=True); names = list(THINGS) if NAMES == 'all' else [n for n in NAMES.split(',') if n in THINGS]
pf = f'{OUT}/places-all.json'; places = json.load(open(pf)) if os.path.exists(pf) else {}
for n in names:
    try:
        clear(); RND.seed(5); f, o = THINGS[n]; FLOOR.location.z = 0 if o['shade'] else -4; f(); flush(); view(o); alls = list(PARTS)
        for k in alls:
            show([k], casts=CASTS.get(k, ())); FLOOR.is_holdout = FLOOR.visible_camera = bool(o['shade']) and k != 'flame'; a = pixels(n + k, SPP * o['spp']); FLOOR.is_holdout = FLOOR.visible_camera = False   # the ground hides what is under it
            if k == '' and o['shade'] == 'in': a = over(a, shadow(o, alls))
            save(a, n + ('-' + k if k else ''), o, places)
        if o['shade'] == 'own': save(shadow(o, alls), n + '-shade', {**o, 'quality': 60}, places)
    except Exception: traceback.print_exc(); print('Error', n)
    json.dump(places, open(pf, 'w'))
