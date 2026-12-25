# The things that stand in Lucky's worlds on a holiday: one function each, under the same light as the worlds.
#   Blender -b -P holidays.py -- <out dir> <names or all> [size 1] [samples 64]
# 1 unit = 50 of the drawing's units; a thing keeps the coordinates of its old drawing in js/art.js (0, 0 is the point it
# is placed by), so js/holiday3d.js lays the picture exactly where the drawing was. x to the right, y away from us, z up;
# the ground is z 0. The camera is the garden's: 6 m off, 2.1 m up, level. A soft shadow lies under each thing.
# `part('lid')` starts a layer of its own (<name>-lid.webp), for what moves. `mark` tells where a point falls on the
# drawing (marks.json): the flames, bulbs and drops that js/holiday3d.js draws itself.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from world import *
import numpy as np, json, traceback, functools
from math import sin, cos, pi, hypot, radians as rad

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, NAMES = argv[0], argv[1] if len(argv) > 1 else 'all'
SIZE, SPP = float(argv[2]) if len(argv) > 2 else 1.0, int(argv[3]) if len(argv) > 3 else 64
U, DIST, CAMH = 50.0, 12.0, 4.2
THINGS = {}
# box: the part of the drawing in the picture (x0, y0, x1, y1); base: the y of the ground; px: pixels for one of its units;
# cam: the camera's height; light: 'day' or 'snow'; shade: 'in' the picture, 'own' layer (under what moves) or None;
# dark: how strong; spp: times more samples; looks: the same thing in several colours, {name: arguments}
def thing(box, base, px=3.0, cam=CAMH, light='day', shade='in', dark=.62, spp=1, quality=84, looks=None):
    o = dict(box=box, base=base, px=px, cam=cam, light=light, shade=shade, dark=dark, spp=spp, quality=quality)
    def deco(f):
        n = f.__name__.rstrip('_')
        for k, a in (looks or {'': ()}).items(): THINGS[n + ('_' + k if k else '')] = (functools.partial(f, *a), o)
        return f
    return deco

# ---- the stage: daylight, and ground that only throws light back ----
W = World(1, 'day'); SC, CAM = W.sc, W.cam; SUN = bpy.data.objects['sun']; SUN.data.angle = rad(9); BG = SC.world.node_tree.nodes['Background']
SC.view_settings.look = 'None'; SC.view_settings.view_transform = 'Khronos PBR Neutral'   # small things keep their true colours (the worlds' AgX makes them pale)
SC.cycles.film_transparent_glass = True; SC.cycles.transparent_max_bounces = 24
GROUND = {'day': mat('grass', srgb('#9FA873'), 1), 'snow': mat('snow', srgb('#E8EDF5'), 1)}
FLOOR = mesh('floor', [(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0)], [(0, 1, 2, 3)], GROUND['day']); FLOOR.visible_camera = False
RIM = area('rim', (3.2, 7.5, 6.5), (0, 0, 0), 3.0, 300, (1, .92, .80)); aim(RIM, (0, 0, 1)); FILL = area('fill', (5.5, -9, 3.0), (0, 0, 0), 6.0, 190, (1, .95, .90)); aim(FILL, (0, 0, .8))
KEEP = set(bpy.data.objects); KEEPM = set(bpy.data.materials)
LIGHT = {'day': (6.4, (1, .90, .74), (.60, .80, 1.0), .62, -.6, (.13, .12, .17)), 'snow': (4.3, (1, .91, .79), (.70, .84, 1.0), .82, -.45, (.16, .22, .37))}
def view(o):
    x0, y0, x1, y1 = o['box']; w, h = (x1 - x0) / U, (y1 - y0) / U; c = CAM.data; p, col, sky, s, e, _ = LIGHT[o['light']]
    CAM.location = (0, -DIST, o['cam']); CAM.rotation_euler = (pi / 2, 0, 0); c.sensor_fit = 'HORIZONTAL'; c.lens = 36.0 * DIST / w; c.shift_x = (x0 + x1) / 2 / U / w; c.shift_y = ((o['base'] - (y0 + y1) / 2) / U - o['cam']) / w
    SC.render.resolution_x, SC.render.resolution_y = round((x1 - x0) * o['px'] * SIZE), round((y1 - y0) * o['px'] * SIZE)
    SUN.data.energy, SUN.data.color = p, col; BG.inputs[0].default_value = (*sky, 1); BG.inputs[1].default_value = s; SC.view_settings.exposure = e; FLOOR.data.materials[0] = GROUND[o['light']]; FLOOR.location.z = 0 if o['shade'] else min(0, (o['base'] - y1) / U)   # below things that hang in the air

# ---- layers ----
PARTS, CASTS, SEEN, FLAT, MARKS = {}, {}, set(), set(), {}   # CASTS: {layer: [layers whose shadow falls on it]}; FLAT: layers in exact colours
NOW, SHOT = [''], [None]
def part(name, casts=(), flat=False):
    flush(); NOW[0] = name; CASTS[name] = casts
    if flat: FLAT.add(name)
def flush():
    new = [o for o in bpy.data.objects if o not in KEEP and o not in SEEN]; SEEN.update(new); PARTS.setdefault(NOW[0], []).extend(new)
def mark(k, x, y, z):
    o = SHOT[0]; q = DIST / (DIST + y); MARKS.setdefault(o['name'], {}).setdefault(k, []).append([round(x * q * U, 1), round(o['base'] - (o['cam'] + (z - o['cam']) * q) * U, 1)])
def pixels(tag, spp):
    f = f'{OUT}/_{tag}.png'; SC.cycles.samples = max(8, int(spp)); SC.render.filepath = f; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f); w, h = im.size; a = np.array(im.pixels[:], np.float32).reshape(h, w, 4); bpy.data.images.remove(im); os.remove(f); return a
def show(names, seen=True, casts=()):
    for k, l in PARTS.items():
        for o in l:
            on = k in names; o.hide_render = not (on or k in casts) or o.get('proto_off', False)
            if o.type != 'EMPTY': o.visible_camera = on and seen
def save(a, name, o, places):
    ys, xs = np.where(a[..., 3] > .008); p = o['px'] * SIZE; h, w = a.shape[:2]; X, Y = o['box'][:2]
    if not len(xs): print('EMPTY', name); return
    x0, x1, y0, y1 = max(0, xs.min() - 1), min(w, xs.max() + 2), max(0, ys.min() - 1), min(h, ys.max() + 2); c = a[y0:y1, x0:x1]
    im = bpy.data.images.new(name, x1 - x0, y1 - y0, alpha=True); im.pixels = c.ravel().tolist(); im.filepath_raw = f'{OUT}/{name}.webp'; im.file_format = 'WEBP'; im.save(quality=o['quality']); bpy.data.images.remove(im)
    places[name] = [round(float(v), 2) for v in (X + x0 / p, Y + (h - y1) / p, (x1 - x0) / p, (y1 - y0) / p)]
def shadow(o, names):   # what the thing takes from the light on the ground, fading out before the edge of the picture
    show(names, seen=False); FLOOR.is_shadow_catcher = True; FLOOR.visible_camera = True; keep = (SUN.data.angle, SUN.rotation_euler.copy()); SUN.data.angle = rad(40); SUN.rotation_euler = (rad(34), 0, rad(-46)); RIM.hide_render = FILL.hide_render = True
    a = pixels('shade', 32)[..., 3]; FLOOR.is_shadow_catcher = False; FLOOR.visible_camera = False; SUN.data.angle, SUN.rotation_euler = keep; RIM.hide_render = FILL.hide_render = False
    h, w = a.shape; p = o['px'] * SIZE; x = (np.arange(w) + .5) / p; y = (np.arange(h)[::-1] + .5) / p; s = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1)); X, Y, X1, Y1 = o['box']
    f = s(np.minimum(x, X1 - X - x) / 9)[None, :] * s((Y1 - Y - y) / 5)[:, None]; out = np.zeros((h, w, 4), np.float32); out[..., :3] = np.array(LIGHT[o['light']][5]); out[..., 3] = np.clip((a - .07) * 1.08 * o['dark'], 0, .62) * f; return out
def over(a, b):
    ta, tb = a[..., 3:], b[..., 3:]; t = ta + tb * (1 - ta); return np.concatenate([np.where(t > 0, (a[..., :3] * ta + b[..., :3] * tb * (1 - ta)) / np.maximum(t, 1e-4), 0), t], 2)
def clear():
    for o in list(bpy.data.objects):
        if o not in KEEP: bpy.data.objects.remove(o)
    PARTS.clear(); CASTS.clear(); SEEN.clear(); FLAT.clear(); NOW[0] = ''
    for l in (bpy.data.meshes, bpy.data.curves, bpy.data.metaballs): [l.remove(x) for x in list(l) if not x.users]
    for x in list(bpy.data.materials):
        if x not in KEEPM and not x.users: bpy.data.materials.remove(x)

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
def turn_all(rz, loc=(0, 0, 0)):   # the whole thing turned a little (all its layers)
    group([o for o in bpy.data.objects if o not in KEEP and o.parent is None], loc, (0, 0, rz))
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
    cols = ['#E8C067', '#D9A748', '#F3D88C', '#C9B65C']; pick_ = [[] for _ in cols]
    for i, l in enumerate(lines): pick_[RND.randrange(len(cols))].append(l)
    return [strands(f'{name}{i}', l, r * RND.uniform(.85, 1.2), stuff(cols[i], None, 20, rough=.6, bump=0, sub=.1)) for i, l in enumerate(pick_) if l]
def straw(c, d, l, bend=.15, n=5):   # one straw: its middle, direction, length
    c, d = Vector(c), Vector(d).normalized(); s = Vector((RND.uniform(-1, 1), RND.uniform(-1, 1), RND.uniform(-.3, 1))) * bend * l; return [c + d * (l * (i / n - .5)) + s * (4 * (i / n - .5) ** 2) for i in range(n + 1)]

def copies(o, places):   # the same thing many times over: (location, turn in degrees, size)
    out = []
    for loc, rot, s in places: out.append(move(link(bpy.data.objects.new(o.name, o.data)), loc, rot, s))
    bpy.data.objects.remove(o); return out
def lumpy(o, amount=.05, size=.4, detail=2):   # an uneven, handmade surface
    d = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new('lump', 'CLOUDS'); tx.noise_scale = size; tx.noise_depth = detail; d.texture = tx; d.strength = amount; d.mid_level = .5; d.texture_coords = 'LOCAL'; return o
def wrapped(name, pts, r, cols, k=.5, turns=6, seg=64, n=24, flat=1, rough=.2, coat=.7):   # a tube with stripes wound round it (a cane, a candle); k: how much of it the second colour takes
    p = [Vector(q) for q in spline(pts, n)]; N = len(p); vs, fs, mi = [], [], []
    for i, q in enumerate(p):
        t = (p[min(N - 1, i + 1)] - p[max(0, i - 1)]).normalized(); s = Vector((0, -1, 0)); s = (s - t * s.dot(t)).normalized(); u = s.cross(t)
        e = r * (1 - max(0, 1 - min(i, N - 1 - i) / 3) ** 2 * .45)
        for j in range(seg): a = 2 * pi * j / seg; vs.append(q + (s * cos(a) + u * sin(a)) * e)
    for i in range(N - 1):
        for j in range(seg): fs.append((i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j)); mi.append(1 if (j / seg + i / N * turns) % 1 < k else 0)
    fs += [tuple(range(seg))[::-1], tuple(range((N - 1) * seg, N * seg))]; mi += [0, 0]; o = mesh(name, vs, fs); [o.data.materials.append(enamel(c, rough=rough, coat=coat)) for c in cols]
    for f, i in zip(o.data.polygons, mi): f.material_index = i
    return o
def knit(name, pts, r, cols, flat=.62, closed=False, n=10, band=5):   # a knitted scarf: ribs, bands of colour
    ms = [stuff(c, None, 60, rough=.9, bump=.7, dist=.015, bscale=46, sheen=.5) for c in cols]; p = [Vector(q) for q in spline(pts, n, closed)]; S = 16; vs, fs, mi = [], [], []; N = len(p)
    for i, q in enumerate(p):
        t = ((p[(i + 1) % N] if closed or i < N - 1 else q) - (p[i - 1] if closed or i > 0 else q)).normalized(); s = t.cross(Vector((0, 0, 1)) if abs(t.z) < .8 else Vector((0, -1, 0))).normalized(); u = s.cross(t)
        for j in range(S): a = 2 * pi * j / S; k = r * (1 + .10 * abs(sin(i * 1.6 + j * .4))); vs.append(q + (s * cos(a) * flat + u * sin(a)) * k)
    for i in range(N if closed else N - 1):
        for j in range(S): fs.append((i * S + j, i * S + (j + 1) % S, ((i + 1) % N) * S + (j + 1) % S, ((i + 1) % N) * S + j)); mi.append((i // band) % len(cols))
    if not closed: fs += [tuple(range(S))[::-1], tuple(range((N - 1) * S, N * S))]; mi += [0, 0]
    o = mesh(name, vs, fs); [o.data.materials.append(m) for m in ms]
    for f, i in zip(o.data.polygons, mi): f.material_index = i
    return o
def printed(c, c2, kind='dots', scale=9, size=.3, **k):   # paper with a print: dots, stripes or little stars of snow
    m = stuff(c, tuple(x * .93 for x in srgb(c)), 3, **{'rough': .42, 'bump': .05, 'coat': .25, **k}); t = m.node_tree; b = t.nodes['Principled BSDF']; N = lambda q: t.nodes.new('ShaderNode' + q); co, mr, mx = N('TexCoord'), N('ValToRGB'), N('MixRGB')
    if kind == 'dots': v = N('TexVoronoi'); v.inputs['Scale'].default_value = scale; v.inputs['Randomness'].default_value = .35; out = v.outputs['Distance']; at_ = size
    else: v = N('TexWave'); v.bands_direction = 'DIAGONAL' if kind == 'slant' else 'X'; v.inputs['Scale'].default_value = scale; out = v.outputs[1]; at_ = size
    t.links.new(co.outputs['Object'], v.inputs['Vector']); t.links.new(out, mr.inputs[0]); e = mr.color_ramp.elements; e[0].position, e[1].position = at_, at_ + .05; e[0].color, e[1].color = (1, 1, 1, 1), (0, 0, 0, 1)
    old = b.inputs['Base Color'].links[0].from_socket; t.links.new(mr.outputs[0], mx.inputs[0]); t.links.new(old, mx.inputs[1]); mx.inputs[2].default_value = (*srgb(c2), 1); t.links.new(mx.outputs[0], b.inputs['Base Color']); return m
def bow(m, s=1, loc=(0, 0, 0), rot=(0, 0, 0), tails=True):   # a tied ribbon that faces us: two loops, a knot, two tails
    out = []
    for k in (-1, 1):
        out.append(puff('loop', [(k * x, z) for x, z in corners([(0, -.12), (.5, -.42, .22), (.98, -.36, .3), (1.0, .42, .3), (.5, .44, .22), (0, .12)], .1)], .24, m, k=2.4, c=(k * .55, 0), back=.7, N=80, rings=8))
        if tails: t = slab('tail', corners([(0, 0), (k * .3, -.15), (k * .62, -.95), (k * .36, -.86), (k * .14, -1.02), (k * .02, -.2)], .05), .1, m, .035); t.location.y = .05; out.append(t)
    out.append(ball('knot', (0, -.12, 0), (.2, .19, .22), m, 20)); return group(out, loc, rot, s)
def silk(c, **k): return stuff(c, tuple(x * .84 for x in srgb(c)), 4, **{'rough': .34, 'coat': .35, 'sheen': .3, 'bump': .1, 'sub': .06, **k})
def glass(c, **k): return stuff(c, tuple(x * .8 for x in srgb(c)), 2, **{'rough': .10, 'coat': 1, 'bump': 0, 'metal': .35, 'emit': .05, **k})   # a shiny bauble
def foil(c, **k): return stuff(c, tuple(x * .86 for x in srgb(c)), 2, **{'rough': .2, 'coat': 1, 'bump': 0, 'metal': .3, 'emit': .06, **k})
RED, GREEN, GOLD, CREAM, BLUE, PINK, YELLOW, VIOLET, LEAF = '#D8303A', '#3C8F4C', '#F0B440', '#FFF3DF', '#4C97DE', '#F0689E', '#FFCB3D', '#8E74D8', '#5FA03F'

# ================= Christmas =================
# a spruce: boughs in tiers, needles on every twig, a little snow on them, glass baubles, a chain of gold beads, lamps
@thing((-50, -64, 50, 52), 40, 3.0, light='snow', spp=1.5)
def tree():
    def twig(name, m, n=84, l=1.0):   # a sprig along y, needles all round it
        vs, fs = [], []
        for i in range(n):
            u = i / n; a = i * 2.39996; o = Vector((0, u * l * .86, 0)); d = Vector((cos(a) * .85, .62, sin(a) * .62 + .16)).normalized(); s = d.cross(Vector((0, 0, 1))).normalized() * .017; q = o + d * .40 * (1 - .35 * u); k = len(vs); vs += [o - s, o + s, q + s * .3, q - s * .3]; fs.append((k, k + 1, k + 2, k + 3))
        return mesh(name, vs, fs, m, False)
    gr = [twig('tw', stuff(c, None, 3, rough=.55, bump=0, sub=.05, sheen=.1)) for c in ('#4FA158', '#3C8A4C', '#6DB662')]; pl, snow = [], []; R0, Z0, Z1 = .70, .30, 1.66
    R = lambda z: R0 * max(0, (Z1 + .05 - z) / (Z1 + .05 - Z0)) ** .92
    T = 13
    for t in range(T):
        z = Z0 + (Z1 - Z0 - .04) * (t / (T - 1)) ** .95; r = R(z); nb = max(4, round(17 * r / R0) + 2)
        for b in range(nb):
            a = 2 * pi * (b + (t % 2) * .5) / nb + RND.uniform(-.1, .1); rr = r * RND.uniform(.86, 1.08); dr = rr * .34; e = Vector((cos(a), sin(a), 0)); side = Vector((-sin(a), cos(a), 0)); pt = lambda u: e * rr * u + Vector((0, 0, z + .10 * (1 - u) - dr * (u * u) + dr * .45 * max(0, u - .6) ** 1.2 * 2.2)); m = max(2, round(rr / .085))
            for i in range(m):
                u = (i + .6) / m; p = pt(u); d = (pt(min(1, u + .05)) - pt(u - .05)).normalized()
                for s, l in ((-1, .16), (1, .16), (0, .17)): pl.append((p, l * RND.uniform(.85, 1.15) * (1.1 - .3 * u), (d + side * s * .85 * (1 - .4 * u) + Vector((0, 0, RND.uniform(-.12, .12)))).to_track_quat('Y', 'Z').to_euler(), RND.randrange(3)))
            if RND.random() < .55: snow.append((pt(RND.uniform(.72, .95)) + Vector((0, 0, .030)), RND.uniform(.7, 1.15) * (.5 + .5 * r / R0), (0, 0, a), 0))
    for i in range(7): pl.append(((0, 0, Z1 - .10 + i * .012), .16, (Vector((cos(i * 2.4) * .28, sin(i * 2.4) * .28, 1))).to_track_quat('Y', 'Z').to_euler(), i % 3))
    scatter('bough', gr, pl); fl = lumpy(ball('fl', (0, 0, 0), (.080, .060, .038), snowy(emit=.06), 24), .03, .06); scatter('snow', [fl], [(p, s, e, 0) for p, s, e, _ in snow])
    pipe('trunk', [(0, 0, .02), (0, 0, .5), (0, 0, 1.6)], [.07, .06, .02], wood('#8A5E3C', None, 2)); lathe('pot', [(0, 0), (.185, 0), (.20, .03), (.235, .20), (.262, .205), (.262, .265), (.235, .27), (.22, .235), (0, .235)], enamel('#C4323A'), 64, 0); ring('pb', .247, .012, brass(), (0, 0, .205))
    for i in range(26): a = i * 2.4; ball('sn', (.20 * cos(a) * ((i % 5) / 5 + .2), .20 * sin(a) * ((i % 5) / 5 + .2), .255), (.07, .07, .03), snowy(), 12) if i < 12 else None
    # a chain of beads in three turns, baubles below it, warm lamps between
    turn = lambda q, lo, hi, n: (lambda a, z: (R(z) * 1.03 * cos(a), R(z) * 1.03 * sin(a), z - .035 - .05 * abs(sin(a * 2.5)) * R(z) / R0))(2 * pi * q * n + .6, lo + (hi - lo) * q)
    bead = ball('bead', (0, 0, 0), .017, brass('#F2C04E'), 12); scatter('chain', [bead], [(turn(i / 420, .40, 1.44, 4), 1, (0, 0, 0), 0) for i in range(421)])
    for i, (a, z, c, r) in enumerate([(-128, .46, RED, .066), (-96, .38, GOLD, .070), (-62, .47, '#3F86C8', .062), (-30, .42, RED, .066), (-150, .62, GOLD, .058), (-112, .68, '#F7EBDD', .058), (-78, .64, RED, .064), (-46, .70, GOLD, .058), (-22, .66, '#F7EBDD', .054), (-128, .90, '#3F86C8', .052), (-94, .88, GOLD, .056), (-58, .93, RED, .054), (-30, .92, '#3F86C8', .046), (-108, 1.13, RED, .048), (-68, 1.14, '#F7EBDD', .044), (-90, 1.33, GOLD, .042), (-130, 1.16, GOLD, .038), (-50, 1.34, RED, .036)]):
        q = R(z) * 1.04 + .02; x, y = q * cos(rad(a)), q * sin(rad(a)); ball('bauble', (x, y, z - .05), r, glass(c), 32); cyl('cap', (x, y, z - .05 + r), r * .26, r * .3, brass(), seg=14, bevel=.003)
    lamp = glowing('#FFDC8A', 5); L = [turn((i + .5) / 46, .36, 1.52, 5.2) for i in range(46)]; scatter('lamps', [ball('lamp', (0, 0, 0), .016, lamp, 10)], [((x * 1.02, y * 1.02, z), 1, (0, 0, 0), 0) for x, y, z in L])
    for x, y, z in L:
        if y < -.25 * R(z) - .02: mark('lamp', x * 1.02, y * 1.02, z)
    part('star'); move(puff('s', corners(star_pts(5, .215, .108), .022), .062, foil('#FFC93A', rough=.16, emit=.22), k=1.6, N=100), (0, -.02, 1.795), (0, 6, 4)); move(puff('s2', corners(star_pts(5, .11, .055), .012), .03, foil('#FFE48A', emit=.3), k=1.6, N=60), (0, -.062, 1.795), (0, 6, 4))

# a snowman in a knitted hat and scarf
@thing((-44, -48, 44, 44), 34, 3.0, light='snow')
def snowman():
    sn = snowy(); lumpy(ball('low', (0, 0, .36), (.43, .42, .40), sn, 96), .04, .24); lumpy(ball('head', (0, -.02, .95), (.300, .295, .285), sn, 96), .025, .2); lumpy(ball('drift', (.02, -.02, .015), (.50, .48, .08), sn, 64), .04, .16)
    coal = stuff('#3A3436', '#1F1B1E', 9, rough=.45, bump=.5, coat=.3); face = lambda x, z, r=.292: -(max(0, r * r - x * x - (z - .95) ** 2) ** .5) - .018
    for s in (-1, 1): ball('eye', (s * .105, face(.105, 1.0), 1.0), (.040, .026, .046), coal, 20); ball('glint', (s * .105 - .012, face(.105, 1.0) - .027, 1.018), .010, glowing('#FFFFFF', 1.5), 10); ball('cheek', (s * .180, face(.18, .90) + .010, .90), (.050, .018, .034), stuff('#F7A9B6', None, 5, bump=0, sub=.3, lo=0, hi=.1), 20)
    for i in range(5): x = (i - 2) * .052; z = .835 + .30 * x * x * 7; ball('smile', (x, face(x, z), z), (.017, .014, .017), coal, 12)
    move(lathe('nose', [(0, 0), (.050, 0), (.054, .025), (.044, .10), (.026, .20), (.010, .265), (0, .28)], stuff('#F58B32', '#E06F1E', 8, rough=.5, sub=.1), 32, lobes=lambda a, z: 1 - .07 * abs(sin(z * 44))), (0, -.30, .935), (97, 0, 16))
    for z in (.50, .32, .15): ball('button', (0, -.41 + (z - .34) ** 2 * 1.1, z), (.034, .024, .034), coal, 20)
    knit('scarf', [(.285 * cos(a), .285 * sin(a) - .015, .69 + .02 * sin(a)) for a in [2 * pi * i / 10 for i in range(10)]], .078, (RED, CREAM), .8, True, band=6); knit('end', [(.17, -.27, .69), (.23, -.37, .60), (.255, -.43, .46), (.27, -.45, .30)], .074, (RED, CREAM), .42, band=6); strands('fr', [[(.27 + (i - 4) * .015, -.45, .31), (.275 + (i - 4) * .018, -.46, .235)] for i in range(9)], .008, cloth(RED))
    wl = stuff(RED, None, 40, (1, 1, .3), rough=.95, bump=.9, dist=.02, bscale=36, sheen=.6); cu = stuff(CREAM, '#F3E4CC', 40, rough=.95, bump=.8, dist=.015, bscale=36, sheen=.6, emit=.16); rib = lambda a, z: 1 + .025 * abs(sin(a * 14)); h = [lathe('hat', [(.285, 0), (.285, .10), (.255, .22), (.17, .32), (.05, .365), (0, .37)], wl, 168, 5, rib), lathe('cuff', [(.27, -.02), (.312, -.02), (.322, .035), (.312, .095), (.27, .10)], cu, 168, 4, rib), lumpy(ball('pom', (0, 0, .425), .085, cu, 48), .05, .04)]; group(h, (.01, 0, 1.09), (-6, 9, 0))
    tw = wood('#8A6346', None, 2)
    for s in (-1, 1): pipe('arm', [(s * .30, -.10, .48), (s * .45, -.13, .60), (s * .60, -.15, .70 + .08 * (s > 0))], [.022, .018, .012], tw); pipe('f', [(s * .50, -.14, .63 + .03 * (s > 0)), (s * .60, -.16, .61 + .04 * (s > 0))], [.011, .008], tw); pipe('f', [(s * .53, -.14, .65 + .04 * (s > 0)), (s * .55, -.15, .77 + .06 * (s > 0))], [.010, .007], tw)

# a present in printed paper: the box stands open under its lid, tissue and all
@thing((-28, -32, 28, 24), 14, 3.0, light='snow', looks={'red': (RED, '#F7D9B0', 'dots', '#F2BC4A'), 'green': ('#2F8A4E', '#CFE8C6', 'slant', '#D8303A'), 'blue': (BLUE, '#FFFFFF', 'dots', '#FFF6E6'), 'pink': (PINK, '#FFD5E4', 'slant', '#FFF6EE'), 'violet': (VIOLET, '#D9CCFF', 'dots', '#F6BE48')})
def present(c, c2, kind, rb):
    pa = printed(c, c2, kind, 11 if kind == 'dots' else 5.2, .30 if kind == 'dots' else .32); ri = silk(rb); h = .425; w = .50; t = .022
    boxes('walls', [((0, s * (w / 2 - t / 2), h / 2), (w, t, h), (0, 0, 0)) for s in (-1, 1)] + [((s * (w / 2 - t / 2), 0, h / 2), (t, w - 2 * t, h), (0, 0, 0)) for s in (-1, 1)] + [((0, 0, .02), (w - .01, w - .01, .03), (0, 0, 0))], pa, .008)
    boxes('rib', [((0, -w / 2 - .004, h / 2), (.105, .014, h - .004), (0, 0, 0)), ((w / 2 + .004, 0, h / 2), (.014, .105, h - .004), (0, 0, 0)), ((-w / 2 - .004, 0, h / 2), (.014, .105, h - .004), (0, 0, 0))], ri, .004)
    ti = cloth('#FFF8EE', '#F6E3D2', sheen=.2, emit=.12)
    for i in range(9): a = i * 2.4; o = lumpy(ball('tissue', (.13 * cos(a) * (i % 3) / 2, .13 * sin(a) * (i % 3) / 2, .33 + .02 * (i % 2)), (.11, .11, .07), ti, 32), .09, .07)
    part('lid'); boxes('lid', [((0, 0, h + .035), (w + .06, w + .06, .115), (0, 0, 0))], pa, .014); boxes('rl', [((0, 0, h + .036), (.105, w + .074, .121), (0, 0, 0)), ((0, 0, h + .036), (w + .074, .105, .121), (0, 0, 0))], ri, .012)
    bow(ri, .205, (0, -.02, h + .185), (-14, 0, 24), False); [move(slab('tl', corners([(0, .03), (.05, .03), (.09, -.17), (.05, -.14), (.01, -.18)], .01), .014, ri, .005), (k * .03, -.10, h + .11), (-62, 0, k * 34)) for k in (-1, 1)]
    turn_all(-24)

@thing((-14, -24, 28, 36), 27, 3.2, light='snow')
def cane():
    wrapped('cane', [(0, 0, .0), (0, 0, .2), (0, 0, .45), (0, 0, .70), (.045, 0, .82), (.16, 0, .865), (.275, 0, .82), (.315, 0, .72), (.32, 0, .64)], .066, ('#FFFAF4', '#DB2F38'), .5, 6.4)
    lumpy(ball('snow', (.01, -.01, .0), (.20, .18, .055), snowy(), 48), .03, .08); g = silk(GREEN); bow(g, .135, (0, -.085, .40), (0, 0, 0)); ball('bell', (0, -.125, .335), .040, brass(), 20)

@thing((-22, -34, 26, 12), 4, 2.4, light='snow', shade=None)
def santahat():
    fe = cloth('#D32F3A', '#B0222E'); fu = stuff('#FFFBF5', '#F6EFEA', 40, rough=1, bump=.8, dist=.02, bscale=34, sheen=.4, emit=.28)
    pipe('hat', [(-.02, 0, .04), (-.02, 0, .22), (.05, 0, .40), (.20, 0, .50), (.32, 0, .46)], [.265, .235, .155, .08, .035], fe, 7); lumpy(ring('fur', .245, .072, fu, (-.02, 0, .05)), .05, .05); lumpy(ball('pom', (.345, -.02, .43), .092, fu, 40), .05, .04)

# the sleigh in the sky: two reindeer in full gallop, a sack of presents, Santa
@thing((-10, -30, 114, 26), 20, 3.0, cam=.45, light='snow', shade=None)
def sleigh():
    fu, ch, ho, an = stuff('#A8713F', '#8A5A30', 9, rough=.85, bump=.4, bscale=60, sheen=.4), stuff('#F3DFC2', None, 9, rough=.9, bump=.3, sheen=.3), stuff('#4A342A', None, 9, rough=.5), wood('#D8B283', '#A67F54', 2); go = brass()
    def deer(x, z, red, k):
        b = [((.0, 0, .34), (.21, .10, .105)), ((-.13, 0, .37), (.10, .085, .11)), ((-.215, 0, .47), (.055, .055, .10), (0, rad(-24), 0)), ((-.27, 0, .60), (.075, .065, .068)), ((-.345, 0, .575), (.058, .046, .042)), ((.16, 0, .36), (.09, .09, .10))]; o = blob('deer', b, .022); smooth(o, 3); o.data.materials.append(fu); g = [o]
        g += [ball('belly', (-.17, -.03, .33), (.085, .075, .075), ch, 20), ball('tail', (.255, 0, .43), (.045, .035, .035), ch, 16), ball('nose', (-.402, 0, .588), .030 if red else .021, enamel('#E5252F', emit=.5) if red else ho, 16)]
        for s in (-1, 1):
            g += [ball('eye', (-.300, s * .055, .625), (.014, .010, .018), ho, 12), move(ball('ear', (0, 0, 0), (.045, .012, .022), fu, 14), (-.225, s * .075, .655), (0, -24, s * 40)), pipe('a', [(-.245, s * .03, .655), (-.225, s * .07, .74), (-.24, s * .115, .83)], [.015, .013, .008], an), pipe('a', [(-.227, s * .07, .735), (-.285, s * .09, .80)], [.011, .007], an), pipe('a', [(-.232, s * .095, .785), (-.18, s * .12, .84)], [.010, .006], an)]
            up = .05 * s * k
            for l in ([(-.12, s * .06, .31), (-.24 - up, s * .06, .23), (-.29 - up, s * .06, .11 + up)], [(.15, s * .06, .31), (.27 + up, s * .06, .23), (.36 + up, s * .06, .13 - up)]): g += [pipe('leg', l, [.040, .026, .019], fu), ball('hoof', l[-1], (.026, .023, .024), ho, 12)]
        g.append(ring('collar', .072, .015, enamel('#C92F38'), (-.205, 0, .45), (0, 58, 0))); g += [ball('b', (-.255, -.03, .40), .020, go, 12)]; group(g, (x, 0, z), (0, 7 * k, 0), .96)
    deer(.42, .12, True, 1); deer(.98, .02, False, -1); bd = enamel('#C62F3B')
    side = corners([(-.36, .20, .12), (-.44, .44, .05), (-.36, .46, .05), (-.24, .33, .1), (.10, .33, .1), (.22, .62, .08), (.38, .72, .09), (.40, .58, .06), (.32, .20, .14)], .1); sl = [move(slab('side', side, .05, bd, .02), (0, s * .17, 0)) for s in (-1, 1)] + [box('floor', (-.02, 0, .24), (.56, .34, .08), bd, bevel=.02), box('back', (.27, 0, .44), (.06, .34, .42), bd, rot=(0, rad(14), 0), bevel=.02), box('front', (-.32, 0, .33), (.05, .34, .20), bd, rot=(0, rad(-20), 0), bevel=.02)]
    for s in (-1, 1): sl += [pipe('run', [(.42, s * .17, .06), (.1, s * .17, .045), (-.30, s * .17, .05), (-.50, s * .17, .12), (-.545, s * .17, .25), (-.47, s * .17, .30), (-.43, s * .17, .24)], .020, go), pipe('trim', [(-.44, s * .20, .45), (-.35, s * .20, .45), (-.24, s * .20, .33), (.09, s * .20, .33), (.21, s * .20, .61), (.38, s * .20, .72)], .014, go)] + [pipe('post', [(q, s * .17, .05), (q, s * .17, .22)], .013, go, 1) for q in (-.24, .24)]
    sk = cloth('#B98A55', '#94693B'); sl += [lumpy(ball('sack', (.17, 0, .62), (.19, .16, .23), sk, 48), .05, .15)] + [box('gift', (.08 + i * .10, -.05 + .05 * (i % 2), .85 - .02 * i), (.11, .11, .11), enamel(c), rot=(.2, .3 * i, .4), bevel=.01) for i, c in enumerate((GREEN, YELLOW, BLUE))]
    rd, wh, sk2 = cloth('#D32F3A', '#B0222E'), stuff('#FFFBF5', '#F6EFEA', 30, rough=1, bump=.7, dist=.015, bscale=30, sheen=.4, emit=.32), stuff('#F4BE98', None, 5, rough=.6, sub=.2, bump=0)
    sl += [ball('coat', (-.09, 0, .47), (.145, .135, .18), rd, 32), ball('face', (-.115, 0, .70), (.088, .085, .088), sk2, 28), lumpy(ball('beard', (-.165, 0, .635), (.082, .085, .098), wh, 32), .03, .04), ball('nose', (-.205, 0, .715), .018, stuff('#EE9A7C', None, 4, bump=0), 12), ball('eye', (-.186, -.045, .735), .011, ho, 10), lumpy(ring('fur', .083, .026, wh, (-.105, 0, .762), (0, -10, 0)), .02, .03), pipe('cap', [(-.10, 0, .77), (-.07, 0, .87), (.02, -.01, .92), (.10, -.02, .86)], [.084, .058, .032, .014], rd), ball('pom', (.115, -.02, .845), .032, wh, 20), pipe('arm', [(-.10, -.13, .54), (-.20, -.17, .50), (-.30, -.15, .53)], [.050, .045, .036], rd), ball('mit', (-.325, -.15, .54), (.036, .034, .034), stuff(GREEN, None, 9, rough=.9), 16)]
    group(sl, (1.70, 0, .06), (0, -3, 0), 1.0); rope = cloth('#8A4A32'); [pipe('rein', [(1.38, s * .15 - .02, .60), (1.12, s * .10, .53), (.80, s * .08, .50), (.52, s * .08, .54), (.24, s * .07, .60)], .009, rope) for s in (-1, 1)]

# baubles and a chain of beads for the firs of the winter world
@thing((-40, -52, 40, 50), 46, 2.6, light='snow', shade=None)
def baubles():
    bead = ball('bead', (0, 0, 0), .016, brass('#F2C04E'), 12); L = []
    for x0, z0, x1, z1, sag in ((-.26, 1.42, .30, 1.28, .13), (-.44, .98, .50, .84, .17), (-.62, .50, .66, .38, .20)): L += [((x0 + (x1 - x0) * t, -.12 * sin(pi * t), z0 + (z1 - z0) * t - sag * 4 * t * (1 - t)), 1, (0, 0, 0), 0) for t in [i / 34 for i in range(35)]]
    scatter('chain', [bead], L)
    for x, z, c, r in ((-.02, 1.56, RED, .062), (.20, 1.06, '#3F86C8', .070), (-.24, 1.14, GOLD, .070), (-.40, .66, RED, .080), (.02, .62, '#F7EBDD', .078), (.42, .60, GOLD, .076), (-.18, .20, '#3F86C8', .082), (.24, .16, RED, .084), (.60, .18, '#F7EBDD', .070), (-.60, .24, GOLD, .070)): ball('bauble', (x, -.06, z), r, glass(c), 32); cyl('cap', (x, -.06, z + r), r * .26, r * .3, brass(), seg=14, bevel=.003); strands('th', [[(x, -.06, z + r), (x + .01, -.03, z + r + .07)]], .004, brass())

# ================= New Year =================
@thing((-30, -30, 30, 44), 34, 2.8, light='snow')
def clock():
    go = brass('#EDB64C'); go2 = brass('#D99A35'); pl = stuff('#4A3346', None, 5, rough=.4, bump=0, coat=.4); Z = .70
    lathe('foot', [(0, 0), (.26, 0), (.27, .025), (.24, .05), (.12, .07), (.07, .11), (.055, .17), (.075, .22), (.05, .27), (.05, .34), (0, .34)], go2, 64, 4)
    f = lathe('case', [(0, -.07), (.36, -.07), (.415, -.03), (.42, .04), (.38, .07), (0, .07)], enamel('#C4323A'), 96, 3); d = lathe('face', [(0, .058), (.345, .058), (.35, .080), (0, .085)], enamel('#FFF9EA', sub=0, rough=.35), 96, 0); g = [f, d, ring('rim', .385, .038, go, (0, 0, .070), seg=96)]
    for i in range(12): a = 2 * pi * i / 12; r = .295; (i % 3) and g.append(ball('dot', (r * sin(a), r * cos(a), .088), (.017, .017, .008), go2, 14))
    group(g, (0, 0, Z), (90, 0, 0)); y = -.098
    for t, a in (('12', 0), ('3', 90), ('6', 180), ('9', 270)): words(t, .135, .005, pl, (.285 * sin(rad(a)), y, Z + .275 * cos(rad(a))))
    for a, l, w in ((-3, .17, .024), (-30, .27, .017)): group([slab('hand', corners([(-w, -.05), (w, -.05), (w * .8, l * .8), (0, l), (-w * .8, l * .8)], .01), .012, pl, .004)], (0, y - .012, Z), (0, a, 0))
    ball('pin', (0, y - .022, Z), (.030, .018, .030), go, 20)
    # spruce and a bow on top
    nd = stuff('#3E8A48', '#2F7440', 9, rough=.6, bump=0); L = []
    for i in range(330): s = RND.uniform(-1, 1); a = rad(90 - 52 * s); p = Vector((.43 * cos(a), RND.uniform(-.05, .03), Z + .43 * sin(a))); L.append([p, p + Vector((RND.uniform(-.06, .06) - .05 * (-1 if s < 0 else 1) * -1, RND.uniform(-.08, .02), RND.uniform(-.02, .085)))])
    strands('spruce', L, .0065, nd, .4); [ball('berry', (.44 * cos(rad(90 - q)), -.06, Z + .45 * sin(rad(90 - q))), .026, enamel('#D8303A'), 14) for q in (-38, -30, 31, 40)]; bow(silk('#D8303A'), .15, (0, -.09, Z + .47), (0, 0, 0), False)

BALLOONS = {'pink': ('#F9679F',), 'blue': ('#4BB8EC',), 'yellow': ('#FFC933',), 'green': ('#8FD45C',), 'violet': ('#A483EC',)}
def rubber(c):   # light comes through at the edge
    m = stuff(c, tuple(x * .92 for x in srgb(c)), 2, rough=.16, coat=1, bump=0, sub=.25); t = m.node_tree; b = t.nodes['Principled BSDF']; lw, mr = t.nodes.new('ShaderNodeLayerWeight'), t.nodes.new('ShaderNodeMapRange'); lw.inputs[0].default_value = .35; mr.inputs['To Min'].default_value = .05; mr.inputs['To Max'].default_value = .42
    t.links.new(lw.outputs['Facing'], mr.inputs[0]); b.inputs['Emission Color'].default_value = (*srgb(c), 1); t.links.new(mr.outputs[0], b.inputs['Emission Strength']); return m
@thing((-15, -63, 17, -22), 0, 3.0, cam=1.4, shade=None, looks=BALLOONS)
def balloon(c):
    m = rubber(c); o = lathe('b', [(0, -.335), (.035, -.33), (.115, -.25), (.205, -.10), (.245, .06), (.205, .22), (.11, .295), (0, .315)], m, 72, 8); k = lathe('k', [(0, -.385), (.045, -.382), (.034, -.355), (.018, -.335), (0, -.33)], m, 24, 3); group([o, k], (.02, 0, .88), (0, 3, 0))

# gold number balloons for the year
@thing((-16, -22, 16, 22), 22, 2.4, cam=.44, shade=None, quality=80, looks={str(i): (str(i),) for i in range(10)})
def digit(d):
    cu = bpy.data.curves.new('d', 'FONT'); cu.body = d; cu.size = .98; cu.extrude = .030; cu.bevel_depth = .062; cu.bevel_resolution = 8; cu.offset = -.020; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.materials.append(foil('#FFC23A', emit=.42, metal=.3)); f = '/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf'
    if os.path.exists(f): cu.font = bpy.data.fonts.load(f, check_existing=True)
    move(link(bpy.data.objects.new('d', cu)), (0, 0, .44), (90, 0, 0))

# ================= the birthday =================
def icing(name, r, z, m, n=11, drop=.13, seed=1, seg=220):   # glaze on a round cake: a smooth top that runs down in drops
    k = random.Random(seed); D = [(k.uniform(.45, 1), k.uniform(-.1, .1)) for _ in range(n)]; vs, fs = [], []; P = 14
    for j in range(seg):
        a = j / seg * n; i = int(a) % n; u = (a % 1 - .5 - D[i][1]) * 2; e = z - .045 - drop * D[i][0] * max(0, 1 - abs(u) ** 2.6) ** .62; ca, sa = cos(2 * pi * j / seg), sin(2 * pi * j / seg)
        pr = [(0, z + .018), (r * .6, z + .020), (r - .035, z + .018), (r - .006, z + .010), (r + .012, z - .010)] + [(r + .018 + .008 * sin(pi * q / 7), z - .01 + (e + .012 - z + .01) * q / 7) for q in range(1, 8)] + [(r + .010, e), (r - .004, e + .002)]
        vs += [(q * ca, q * sa, h) for q, h in pr]
    for j in range(seg):
        for i in range(P - 1): b = (j + 1) % seg; fs.append((j * P + i, b * P + i, b * P + i + 1, j * P + i + 1)) if i else fs.append((j * P + i + 1, j * P + i, b * P + i + 1))
    return mesh(name, vs, fs, m)
def dollops(R, z, n, s, m, a0=0):   # piped cream round a rim
    o = lathe('dol', [(0, 0), (.8, 0), (1, .22), (.86, .62), (.45, 1.05), (.12, 1.42), (0, 1.5)], m, 40, 3, lambda a, h: 1 + .12 * cos(6 * a + h * 2.4)); return copies(o, [((R * cos(a), R * sin(a), z), (0, 0, i * 40), s) for i in range(n) for a in [2 * pi * i / n + a0]])
def berry_(s=1):   # a strawberry, its point up
    lathe('sb', [(0, 0), (.6, .02), (.86, .3), (.72, .85), (.36, 1.35), (0, 1.52)], enamel('#E0323E', rough=.25), 32, 5); [ball('sd', (r * cos(a), r * sin(a), h), .055, enamel('#FFD98A'), 6) for h, r in ((.45, .87), (.85, .74), (1.15, .53)) for a in [i * 1.05 + h * 3 for i in range(6)]]
@thing((-42, -34, 42, 42), 30, 3.2)
def cake():
    po = enamel('#FFFDF8', rough=.18); lathe('plate', [(0, .02), (.30, 0), (.34, .015), (.58, .055), (.68, .085), (.69, .10), (.66, .10), (.52, .075), (0, .07)], po, 160, 3, lambda a, z: 1 + (.018 * cos(20 * a) if z > .06 else 0)); ring('gr', .675, .008, brass(), (0, 0, .102), seg=96)
    sp, cr, pk, wh = stuff('#FFF0D6', '#F6DDB2', 14, rough=.75, bump=.35, dist=.01, sub=.15), stuff('#FFFAF0', None, 5, rough=.5, bump=.05, sub=.25, sheen=.1), enamel('#F583AE', rough=.2, sub=.15), enamel('#FFFBF3', rough=.25, sub=.2)
    lathe('t1', [(0, .07), (.52, .07), (.535, .09), (.535, .50), (.52, .525), (0, .525)], sp, 96, 0); icing('g1', .54, .525, pk, 12, .20, 3); dollops(.565, .075, 22, .052, cr); lathe('t2', [(0, .52), (.345, .52), (.355, .54), (.355, .84), (.34, .86), (0, .86)], stuff('#F9B3CC', '#F29ABB', 8, rough=.6, bump=.15, sub=.2), 96, 0); icing('g2', .358, .86, wh, 9, .15, 5); dollops(.385, .545, 17, .040, cr); dollops(.285, .875, 12, .036, cr, .2)
    for a, R, z in ((-152, .455, .555), (-118, .48, .555), (-62, .48, .555), (-28, .455, .555)): group(made(berry_), (R * cos(rad(a)), R * sin(rad(a)), z), (RND.uniform(-14, 14), RND.uniform(-14, 14), a), .062)
    cs = ['#5FB4EE', '#FFCB3D', '#8FD45C', '#A483EC', '#F9679F']; 
    for i in range(54):
        a = RND.uniform(-pi, 0); t = i % 3 == 0; r = .372 if t else .548; z = RND.uniform(*((.58, .72) if t else (.17, .36))); o = cyl('spr', (r * cos(a), r * sin(a), z), .0095, .052, enamel(cs[i % 5]), seg=10, bevel=.004); o.rotation_euler = (0, RND.uniform(0, pi), a + pi / 2)
    for x, y, c in ((-.20, -.03, '#5FB4EE'), (0, -.09, '#FFCB3D'), (.20, -.03, '#8FD45C')): wrapped('candle', [(x, y, .86), (x, y, 1.0), (x, y, 1.155)], .030, (c, '#FFFDF6'), .42, 3, 40, 12, rough=.4, coat=.2); cyl('wick', (x, y, 1.17), .005, .05, dark(), seg=8, bevel=0); mark('flame', x, y, 1.185)

@thing((-16, -24, 16, 18), 12, 3.0, looks={'pink': ('#F98DB6', '#8CCFF2'), 'blue': ('#8CCFF2', '#F9679F')})
def cupcake(c, c2):
    lathe('cup', [(0, 0), (.135, 0), (.185, .22), (.195, .245), (.18, .245), (0, .22)], stuff('#F3C27E', '#DFA45C', 9, rough=.7, bump=.1), 192, 0, lambda a, z: 1 + .035 * cos(24 * a)); lathe('stripe', [(.148, .06), (.166, .13)], stuff(c2, None, 5, rough=.7), 192, 0, lambda a, z: 1.018 + .035 * cos(24 * a))
    ball('sponge', (0, 0, .235), (.175, .175, .05), stuff('#D99C57', None, 20, bump=.5), 32); cr = stuff(c, None, 4, rough=.42, bump=.04, sub=.25, coat=.2); pts, S, vs, fs = [], 20, [], []; N = 170
    for i in range(N + 1):
        u = i / N; a = u * 2 * pi * 3.3 - 1; R = .135 * (1 - u) ** .8; q = Vector((R * cos(a), R * sin(a), .275 + .255 * u ** 1.1)); w = (.080 - .045 * u) * min(1, (1 - u) * 9 + .12); e = Vector((cos(a), sin(a), 0))
        for j in range(S): b = 2 * pi * j / S; k = w * (1 + .13 * cos(5 * b + u * 30)); vs.append(q + e * cos(b) * k + Vector((0, 0, sin(b) * k)))
    fs = [(i * S + j, i * S + (j + 1) % S, (i + 1) * S + (j + 1) % S, (i + 1) * S + j) for i in range(N) for j in range(S)] + [tuple(range(S))[::-1], tuple(range(N * S, N * S + S))]; mesh('swirl', vs, fs, cr); ball('cherry', (.005, -.01, .575), .058, enamel('#DB2C3B', rough=.12, coat=1), 32); pipe('st', [(.005, -.01, .62), (.03, -.01, .68), (.08, -.01, .71)], .007, stuff('#6E8B3A', None, 5), 4)
    for i in range(20): a, z = RND.uniform(-pi, 0), RND.uniform(.28, .43); r = .215 - .32 * (z - .27); o = cyl('sp', (r * cos(a), r * sin(a), z), .009, .040, enamel(['#FFCB3D', '#8FD45C', '#FFFDF6', c2][i % 4]), seg=8, bevel=.003); o.rotation_euler = (0, RND.uniform(0, pi), a + pi / 2)

@thing((-16, -34, 16, 8), 2, 2.2, shade=None, looks={'pink': ('#F9679F', '#FFF6E6'), 'blue': ('#4BB8EC', '#FFF6E6'), 'yellow': ('#FFC933', '#F9679F')})
def conehat(c, c2):
    m = enamel(c, rough=.4, coat=.3); lathe('cone', [(.225, .02), (.225, .03), (.02, .53), (0, .54)], m, 72, 0); R = lambda z: .225 * (1 - (z - .03) / .51) + .003; w = enamel(c2)
    for z, a0, n in ((.12, 0, 7), (.24, 25, 6), (.35, 0, 4)):
        for i in range(n): a = 2 * pi * i / n + rad(a0 - 90); move(ball('d', (0, 0, 0), (.030, .010, .030), w, 16), (R(z) * cos(a), R(z) * sin(a), z), (-24, 0, math.degrees(a) + 90))
    strands('fringe', [[(.225 * cos(a), .225 * sin(a), .05), (.25 * cos(a), .25 * sin(a), .02 - .02 * (i % 3))] for i in range(110) for a in [i * 2 * pi / 110]], .008, silk('#FFD35A')); strands('pom', [[(0, 0, .55), tuple(Vector((0, 0, .55)) + Vector((RND.gauss(0, 1), RND.gauss(0, 1), RND.gauss(0, 1))).normalized() * RND.uniform(.06, .085))] for _ in range(220)], .006, silk('#FFD35A'))

# ================= Valentine's Day =================
HEARTS = {'pink': ('#F9679F',), 'red': ('#E23A46',), 'rose': ('#F99ABF',), 'violet': ('#B08DF0',)}
@thing((-22, -66, 26, -22), 0, 3.0, cam=1.1, shade=None, looks=HEARTS)
def heart(c):   # a foil balloon; without its string it is a heart that drifts up
    m = foil(c, rough=.17, metal=.22, emit=.10); o = puff('h', heart_pts(.355), .155, m, k=1.9, c=(0, .03), N=120, rings=12); k = lathe('k', [(0, -.415), (.036, -.41), (.028, -.385), (.014, -.36), (0, -.35)], m, 24, 3); group([o, k], (.04, 0, .90), (0, 5, -8))

def petal(w, l, m, cup=.5, curl=.25):   # a cupped petal standing on z 0, its hollow towards us, its lip rolled out
    vs, fs, A, B = [], [], 14, 12
    for i in range(A + 1):
        u = i / A; r = w / 2 * (.30 + .70 * sin(pi * min(1, u * .62 + .02))) * (1 - max(0, u - .82) ** 2 * 9)
        for j in range(B + 1): v = j / B * 2 - 1; vs.append((r * v, cup * w * v * v * .55 + curl * l * max(0, u - .6) ** 2 * 2.2 - .22 * l * sin(pi * u * .9), l * u * (1 - .1 * v * v)))
    for i in range(A):
        for j in range(B): a = i * (B + 1) + j; fs.append((a, a + 1, a + B + 2, a + B + 1))
    o = mesh('pt', vs, fs, m); s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = .03; b = o.modifiers.new('b', 'SUBSURF'); b.levels = b.render_levels = 1; return o
def leaf_(w, l, m, bend=.3, fold=.18, thick=.02, NU=16, NV=8):   # a leaf along z that faces us, bent forward at the tip
    vs, fs = [], []
    for i in range(NU + 1):
        u = i / NU; r = w / 2 * (sin(pi * min(1, u ** .8 * .97 + .03)) ** .75)
        for j in range(NV + 1): v = j / NV * 2 - 1; vs.append((v * r, -bend * l * u * u - fold * w * abs(v) ** 1.5 * sin(pi * u), l * u * (1 - .12 * abs(bend) * u)))
    for i in range(NU):
        for j in range(NV): a = i * (NV + 1) + j; fs.append((a, a + 1, a + NV + 2, a + NV + 1))
    o = mesh('leaf', vs, fs, m); s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = thick; s.offset = 0; b = o.modifiers.new('b', 'SUBSURF'); b.levels = b.render_levels = 1; return o
def green(c='#5FA03F', c2='#3F7E30', **k): return stuff(c, c2, 7, **{'rough': .45, 'bump': .12, 'sub': .12, 'coat': .15, **k})
@thing((-20, -30, 20, 18), 12, 3.2)
def rose():
    g = green('#5B9A40'); pipe('stem', [(0, 0, 0), (.02, 0, .16), (-.01, 0, .34), (0, 0, .50)], [.022, .020, .018, .022], g, 6); f = []; k = 0
    f.append(ball('c', (0, 0, .20), (.17, .17, .30), stuff('#B31B2B', None, 5, bump=0), 24))
    for n, R, t, w, l, c in ((3, .10, -6, .46, .58, '#C31F2F'), (4, .20, 5, .62, .62, '#D22736'), (5, .30, 18, .78, .66, '#DE3340'), (6, .38, 36, .88, .70, '#E8434C')):
        m = stuff(c, tuple(x * .8 for x in srgb(c)), 5, rough=.5, sub=.2, bump=.05, sheen=.3)
        for i in range(n): a = 360 / n * i + k * 31; o = petal(w, l, m); o.location = (R * sin(rad(a)), -R * cos(rad(a)), 0); o.rotation_euler = Euler((rad(t), 0, rad(a)), 'XYZ'); f.append(o)
        k += 1
    for i in range(5): a = i * 72; o = leaf_(.16, .5, g, .4); o.location = (.12 * sin(rad(a)), -.12 * cos(rad(a)), -.02); o.rotation_euler = Euler((rad(72), 0, rad(a)), 'XYZ'); f.append(o)
    group(f, (0, 0, .50), (24, 0, 0), .245)
    for x, z, r, s in ((.01, .14, 58, .24), (0, .20, -56, .22), (.01, .30, 40, .16)): move(leaf_(.52, 1, g, .35), (x, -.01, z), (-6, r, r * .2), s)

@thing((-32, -44, 32, 48), 38, 3.0)
def mailbox():
    wd = wood('#B98452', None, 2); m = enamel('#F2719F', rough=.3); m2 = enamel('#DB4F84', rough=.35); cr = enamel(CREAM); boxes('post', [((0, 0, .34), (.11, .11, .70), (0, 0, 0)), ((0, 0, .70), (.34, .40, .05), (0, 0, 0))], wd, .012)
    ar = arch(.60, .50, 24); b = slab('box', ar, .74, m, .02); d = slab('door', arch(.64, .53, 24), .05, m2, .018); d.location = (0, -.39, -.012); g = [b, d, ring('kn', .032, .012, brass(), (0, -.43, .40), (90, 0, 0)), move(puff('h', heart_pts(.135), .045, cr), (0, -.415, .235))]
    g += [cyl('pin', (.325, -.16, .24), .022, .05, brass(), rot=(0, pi / 2, 0), seg=16)] + boxes_('flag', [((.35, -.16, .40), (.022, .05, .34), (0, 0, 0)), ((.35, -.245, .515), (.022, .19, .12), (0, 0, 0))], enamel('#E23A46'), .006)
    # letters tucked under the lid, one with a heart
    for x, r, c in ((-.13, -13, '#FFFBF2'), (.07, 9, '#FFE3EC')): e = [slab('env', rrect(.27, .19, .012), .012, stuff(c, None, 4, rough=.7, bump=0), .003), move(puff('hh', heart_pts(.036), .010, enamel('#E23A46'), N=40), (0, -.012, .035))]; e += [pipe('fold', [(-.13, -.008, .09), (0, -.010, -.005), (.13, -.008, .09)], .0035, stuff('#E2C9BE', None, 4), 1)]; g.append(group(e, (x, -.30, .565), (-14, r, 0)))
    group(g, (0, 0, .725), (0, 0, 17))
def boxes_(*a): return [boxes(*a)]

# ================= St Patrick's Day =================
def clover_leaf(m, m2):   # three hearts with a pale ring, lying towards us
    out = []
    for i in range(3): out.append(group([puff('l', [(x, z + .52) for x, z in heart_pts(.50)], .10, m, c=(0, .6), k=2.2, N=70, rings=8), pipe('v', [(-.27, -.092, .48), (-.15, -.112, .64), (0, -.118, .70), (.15, -.112, .64), (.27, -.092, .48)], [.01, .030, .036, .030, .01], m2, 4)], (0, 0, 0), (0, i * 120, 0)))
    return out
@thing((-15, -15, 15, 14), 9, 3.4, dark=.5)
def clover():
    m, m2 = green('#58B944', '#46A238', rough=.4, emit=.12), stuff('#A9DE86', None, 5, rough=.6, bump=0)
    for x, y, z, s, tx, tz, tl in ((0, -.05, .24, .185, -20, 4, 0), (-.175, .06, .09, .100, -34, -16, -14), (.185, .04, .08, .095, -34, 30, 18)):
        group(clover_leaf(m, m2), (x, y, z), (tx, tz, 0), s); pipe('st', [(x * .2, .03, 0), (x * .7, .03, z * .55), (x, y + .02, z)], .011, stuff('#7CB95A', None, 5), 4)

def gold_coin(s=1, loc=(0, 0, 0), rot=(0, 0, 0), hearts=False):
    g = brass('#F7C23C', emit=.14, rough=.22); d = [cyl('d', (0, 0, 0), .88, .16, g, seg=48, bevel=.03), ring('r', .92, .11, g, (0, 0, 0), seg=48)]
    if hearts:
        for i in range(3): d.append(group([puff('l', [(x, z + .24) for x, z in heart_pts(.235)], .07, brass('#FFDD78', emit=.2), c=(0, .26), N=50, rings=6)], (0, 0, .08), (-90, 0, i * 120)))
        d.append(pipe('st', [(0, 0, .1), (.05, -.25, .1), (.14, -.46, .1)], .05, brass('#FFDD78', emit=.2), 4))
    return group(d, loc, rot, s)
@thing((-14, -13, 14, 15), 9, 3.4, spp=1.5)
def coin():
    gold_coin(.162, (0, 0, .165), (74, 0, 14), True); gold_coin(.12, (.10, .06, .022), (3, -4, 0)); m = green('#6BAA46')
    for x, l, r in ((-.17, .13, -24), (-.13, .17, -6), (.19, .12, 26), (.15, .15, 10)): move(leaf_(.16, 1, m, .4), (x, -.05, 0), (0, r, 0), l)

@thing((-28, -29, 28, 18), 9, 3.0, dark=.7)
def pot():
    ir = stuff('#3B3842', '#28252D', 8, rough=.38, bump=.3, coat=.35, metal=.3); lathe('pot', [(0, .05), (.14, .045), (.26, .11), (.325, .23), (.30, .36), (.255, .41), (.265, .44), (.315, .465), (.315, .495), (.28, .50), (.245, .46), (.24, .42), (0, .40)], ir, 72, 5)
    for a in (-120, -60, 90): ball('leg', (.19 * cos(rad(a)), .19 * sin(rad(a)), .045), (.045, .045, .06), ir, 16)
    for s in (-1, 1): ring('ear', .055, .016, ir, (s * .325, -.02, .37), (90, 0, 0))
    k = random.Random(3)
    for i in range(34): a, r = k.uniform(0, 6.28), .23 * k.random() ** .5; gold_coin(.078, (r * cos(a), r * sin(a), .455 + .14 * (1 - (r / .25) ** 2)), (k.uniform(-38, 38), k.uniform(-38, 38), 0))
    gold_coin(.085, (.05, -.12, .60), (62, 10, -12), True); gold_coin(.078, (-.36, -.16, .02), (4, 3, 0)); gold_coin(.078, (.37, -.20, .06), (64, 0, 20))

# a soft rainbow that comes down into the pot
@thing((-66, -66, 66, 4), 0, 2.0, cam=.5, shade=None, spp=2, quality=76)
def rainbow():
    cols = [srgb(c) for c in ('#F0607A', '#F79A4B', '#F9D65C', '#7CCB7A', '#64AEE6', '#9D86E2')]; R0, R1 = .60, 1.22; o = mesh('bow', *(lambda A, B: ([((R0 + (R1 - R0) * j / B) * cos(pi * i / A), 0, (R0 + (R1 - R0) * j / B) * sin(pi * i / A)) for i in range(A + 1) for j in range(B + 1)], [(i * (B + 1) + j, i * (B + 1) + j + 1, (i + 1) * (B + 1) + j + 1, (i + 1) * (B + 1) + j) for i in range(A) for j in range(B)]))(120, 60), skin(.6, 0, 0, .75))
    def col(co): u = (R1 - hypot(co.x, co.z)) / (R1 - R0) * 6 - .5; i = max(0, min(4, int(math.floor(u)))); return mix(cols[i], cols[i + 1], sstep(.2, .8, u - i))
    paint(o, col); at_ = o.data.attributes.new('thin', 'FLOAT', 'POINT')
    for i, v in enumerate(o.data.vertices): u = (hypot(v.co.x, v.co.z) - R0) / (R1 - R0); at_.data[i].value = .82 * sstep(0, .16, u) * sstep(1, .84, u) * sstep(-.02, .5, v.co.z)
    t = o.data.materials[0].node_tree; a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'thin'; t.links.new(a.outputs['Fac'], t.nodes['Principled BSDF'].inputs['Alpha'])

@thing((-24, -32, 24, 10), 4, 2.2, shade=None)
def leprechaun():
    fe = cloth('#2F8A4A', '#1F6A38'); lathe('hat', [(0, .06), (.22, .05), (.36, .06), (.405, .085), (.40, .105), (.34, .09), (.245, .10), (.235, .14), (.215, .56), (.205, .59), (0, .60)], fe, 72, 3); lathe('band', [(.236, .13), (.246, .14), (.240, .25), (.230, .26)], stuff('#33293A', None, 6, rough=.5), 72, 0); go = brass(); move(slab('buckle', rrect(.16, .15, .02), .03, go, .010, [rrect(.09, .08, .01)[::-1]]), (0, -.25, .195), (-3, 0, 0))

# ================= Easter =================
@thing((-15, -19, 15, 20), 13, 3.4, looks={'0': (0,), '1': (1,), '2': (2,), '3': (3,), '4': (4,), '5': (5,)})
def egg(i):   # painted by hand: a wreath of flowers, dots, bands, zigzags; the last one is gold
    base, line, c3 = [('#FFB9D4', '#E8447F', '#FFFFFF'), ('#A9DDF6', '#2F7FCB', '#FFFFFF'), ('#FFE68A', '#F07A2C', '#FFFFFF'), ('#BFE8A4', '#2F8B45', '#FFFFFF'), ('#CDBBFA', '#6F4FCB', '#FFFFFF'), ('#FFCB3D', '#FFE9A8', '#FFF6D2')][i]; P = [(0, 0), (.09, .012), (.185, .10), (.222, .215), (.200, .345), (.125, .475), (.05, .528), (0, .536)]; sp = spline(P, 10); R = lambda z: float(np.interp(z, [q[1] for q in sp], [q[0] for q in sp])); A, B, C = srgb(base), srgb(line), srgb(c3)
    o = lathe('egg', spline(P, 26), skin(.24, .12, .8) if i < 5 else foil(base, emit=.2, metal=.6), 200, 0)
    def col(co):
        a, z = math.atan2(co.y, co.x) / (2 * pi), co.z; w = lambda n: abs(((a * n) % 1) - .5) * 2; s = lambda d, e=.006: sstep(e, -e, d); c = A
        if i in (0, 3): c = mix(c, C, max(s(abs(z - .115) - .014), s(abs(z - .395) - .014))); c = mix(c, B, s(abs(z - .255 - (w(9) - .5) * .085) - .017)); c = mix(c, C, max(s(hypot((((a * 9 + .5) % 1) - .5) / 9 * 2 * pi * R(z), z - .325) - .015), s(hypot((((a * 9) % 1) - .5) / 9 * 2 * pi * R(z), z - .185) - .015)))
        elif i in (1, 4):
            for k in range(7): z0 = .06 + k * .072; n = max(3, round(R(z0) * 34)); d = hypot((((a * n + k * .5) % 1) - .5) / n * 2 * pi * R(z), z - z0); c = mix(c, B if k % 2 else C, s(d - (.021 if k % 2 else .016)))
        elif i == 2: c = mix(c, B, max(s(abs(z - .165) - .030), s(abs(z - .355) - .030))); c = mix(c, C, max(s(abs(z - .215) - .008), s(abs(z - .305) - .008))); d = hypot((((a * 10) % 1) - .5) / 10 * 2 * pi * R(z), z - .26); c = mix(c, srgb('#E8447F'), s(d - .020))
        return c
    g = [o]
    if i < 5: paint(o, col)
    else:
        for k in range(5): a = rad(-90 + k * 72); z = .27; g.append(move(puff('st', corners(star_pts(5, .062, .03), .005), .016, foil('#FFF0B8', emit=.4), N=50, rings=6), ((R(z) + .004) * cos(a), (R(z) + .004) * sin(a), z), (-4, 0, math.degrees(a) + 90)))
        for z in (.12, .42): g.append(ring('rg', R(z) + .001, .009, foil('#FFF0B8', emit=.3), (0, 0, z)))
    group(g, (0, 0, .0), (0, (7, -6, 5, -7, 6, 0)[i], (12, -10, 0, 20, -20, 0)[i])); m = green('#6BAA46')
    for x, l, r in ((-.20, .16, -20), (-.15, .11, -4), (.21, .14, 24), (.17, .10, 8), (.05, .08, -8)): move(leaf_(.13, 1, m, .4), (x, -.12, 0), (0, r, 0), l)

@thing((-18, -22, 18, 17), 11, 3.4, shade='own')
def chick():
    c1, c2, c3 = srgb('#FFB92C'), srgb('#FFD98C'), srgb('#F59A20'); o = blob('chick', [((0, .02, .165), (.185, .19, .16)), ((.0, -.02, .36), (.135, .13, .125)), ((0, .18, .20), (.07, .09, .06))], .018); smooth(o, 4); paint(o, lambda co: mix(mix(c1, c2, sstep(.02, -.18, co.y) * sstep(.30, .12, co.z) * .8), c3, sstep(.12, .20, abs(co.x)) * .5)); weigh(o, 'len', lambda co, n: .22 + .78 * sstep(.06, .15, hypot(co.x, co.z - .37)) if co.y < -.03 else 1); fur(o, 2.4, 3400, 60, (0, .1, -.5), .15, .03, seed=4, thick=.7, len_group='len')
    be, ho = enamel('#F28A2A'), enamel('#2E211D', rough=.12)
    for s in (-1, 1): ball('eye', (s * .060, -.150, .388), (.024, .020, .028), ho, 20); ball('gl', (s * .060 - .008, -.169, .399), .0075, glowing('#FFFFFF', 1.6), 8); w = ball('wing', (s * .195, .0, .185), (.035, .10, .07), None, 20); w.rotation_euler = (rad(-14), rad(s * 18), 0); bpy.ops.object.transform_apply(location=False); paint(w, lambda co: c3); fur(w, 2.2, 700, 40, (0, .5, -.6), .2, .03, seed=8, thick=.7)
    c = lathe('beak', [(0, 0), (.032, 0), (.018, .04), (0, .062)], be, 24, 3); c.scale = (1.25, .85, 1.1); move(c, (0, -.150, .345), (96, 0, 0))
    for s in (-1, 1): [pipe('toe', [(s * .065, -.09, .02), (s * .065 + d * .035, -.155, .012), (s * .065 + d * .055, -.195, .008)], [.014, .012, .008], be, 3) for d in (-1, 0, 1)]
    turn_all(-10)

def weave(R0, R1, h, m, rows=7, n=26, z=0, k=.028, only=None):   # wicker: rows of rods in and out
    for i in range(rows):
        u = (i + .5) / rows; R = R0 + (R1 - R0) * u; T = [2 * pi * j / 200 for j in range(201)]; T = [t for t in T if only is None or only * sin(t) >= -.02]; T = sorted(T, key=lambda t: (t - pi * (only or 0) / 2 + 3 * pi) % (2 * pi)) if only else T; pipe('w', [((R + k * sin(n / 2 * t + pi * i)) * cos(t), (R + k * sin(n / 2 * t + pi * i)) * sin(t), z + h * u) for t in T], h / rows * .60, m[i % len(m)], 1)
def eggy(c, loc, rot, s=1): o = lathe('e', [(0, -.16), (.05, -.155), (.105, -.09), (.128, -.01), (.112, .08), (.07, .155), (.025, .19), (0, .195)], enamel(c, rough=.22), 40, 5); return move(o, loc, rot, s)
@thing((-32, -30, 32, 24), 16, 3.0)
def basket():
    m = [stuff('#D39A5C', '#B47A3F', 22, rough=.6, bump=.3), stuff('#C2854A', '#9C6733', 22, rough=.6, bump=.3)]; T = [2 * pi * j / 120 for j in range(121)]
    weave(.32, .43, .32, m, 7, 26, .02, .014, 1); lathe('in', [(.29, .02), (.40, .33)], stuff('#8F5E33', None, 9, rough=.9), 64, 0)
    for k in (0, .5): pipe('h', [((.43 + .016 * cos(9 * t + k * 6.283)) * cos(t), .02 * sin(9 * t + k * 6.283), .33 + .48 * sin(t)) for t in [pi * j / 70 for j in range(71)]], .024, m[int(k * 2)], 1)
    part('eggs'); L = [[(q := Vector((RND.gauss(0, .17), RND.gauss(-.05, .15), .31 + RND.random() * .06))), q + Vector((RND.uniform(-.12, .12), RND.uniform(-.1, .05), RND.uniform(-.03, .08))), q + Vector((RND.uniform(-.2, .2), RND.uniform(-.14, .05), RND.uniform(-.06, .07)))] for _ in range(240)]; strands('grass', L, .008, green('#8CC65A', '#6BA843'), .6)
    for c, x, y, z, r, q in (('#FFC23A', -.02, .13, .44, 8, .95), ('#F98DB6', -.20, -.08, .42, -24, 1), ('#7FC4EE', .03, -.16, .44, 6, 1.05), ('#B79CF2', .235, -.05, .42, 26, 1), ('#A6DB80', .14, .12, .42, 20, .9)): eggy(c, (x, y, z), (-12, r, 0), q)
    part('front', casts=()); weave(.32, .43, .32, m, 7, 26, .02, .014, -1)
    for k in (0, .5): pipe('r', [((.435 + .016 * cos(13 * t + k * 6.283)) * cos(t), (.435 + .016 * cos(13 * t + k * 6.283)) * sin(t), .345 + .018 * sin(13 * t + k * 6.283)) for t in [pi + pi * j / 60 for j in range(61)]], .026, m[int(k * 2)], 1)
    bow(silk('#F3749F'), .135, (0, -.475, .28), (0, 0, 0))

@thing((-14, -40, 14, 7), 0, 3.0, looks={'pink': ('#F3749F', '#FFC4D8'), 'yellow': ('#FFC83A', '#FFE99A'), 'violet': ('#A98BEA', '#D9C8FF')})
def tulip(c, c2):
    g = green('#6FAE4E', '#4F8E3A'); pipe('stem', [(0, 0, 0), (.015, 0, .18), (0, 0, .42)], [.022, .020, .020], g, 6); a, b = srgb(c), srgb(c2); f = []
    for i, (t, r) in enumerate(((60, 6), (180, 6), (300, 6), (0, 11), (120, 11), (240, 11))):
        o = petal(.24, .34, skin(.45, .2, .1), .7, .06); paint(o, lambda co: mix(mix(a, b, sstep(.02, .10, abs(co.x)) * .5), b, sstep(.10, .0, co.z) * .7)); o.location = (.06 * sin(rad(t)), -.06 * cos(rad(t)), 0); o.rotation_euler = Euler((rad(r), 0, rad(t)), 'XYZ'); f.append(o)
    group(f, (0, 0, .41), (4, 4, 14)); move(leaf_(.30, 1, g, .55, .3), (.01, -.02, .0), (0, 24, 10), .36); move(leaf_(.26, 1, g, .5, .3), (-.01, -.01, .0), (0, -27, -12), .40)

# ================= Songkran =================
@thing((-50, -34, 50, 44), 34, 3.0, spp=1.3)
def elephant():   # a baby elephant looks at us from the side, his trunk up, a festival blanket on his back
    sk = skin(.72, .10, 0, 0, .35, 34); A, B, PK = srgb('#A9B2C4'), srgb('#8893AB'), srgb('#EDAFBB')
    b = [((.18, .02, .56), (.46, .33, .35)), ((.40, .02, .52), (.26, .30, .30)), ((-.28, -.05, .74), (.30, .28, .29)), ((-.36, -.08, .60), (.20, .20, .17)), ((-.30, -.05, .92), (.19, .18, .14)), ((-.50, -.09, .60), (.13, .13, .14))]
    b += [((x, y, .20), (.115, .115, .25)) for x, y in ((-.06, -.17), (-.02, .20), (.42, -.15), (.46, .20))] + [((x, y - .01, .07), (.125, .13, .08)) for x, y in ((-.06, -.17), (-.02, .20), (.42, -.15), (.46, .20))]
    tr = spline([(-.50, -.09, .60), (-.63, -.10, .55), (-.755, -.11, .62), (-.79, -.11, .78), (-.755, -.11, .94), (-.68, -.12, 1.05), (-.70, -.12, 1.13)], 5); n = len(tr); b += [(p, (.125 - .062 * i / n,) * 3) for i, p in enumerate(tr)]
    o = blob('ele', b, .026); smooth(o, 5); paint(o, lambda co: mix(mix(A, B, sstep(.45, .05, co.z) * .7 + .25 * noise.noise(co * 4)), PK, .55 * sstep(.09, .02, (co - Vector((-.70, -.13, 1.15))).length) + .25 * sstep(.10, .03, (co - Vector((-.44, -.26, .62))).length))); o.data.materials.clear(); o.data.materials.append(sk)
    d = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new('wr', 'CLOUDS'); tx.noise_scale = .06; d.texture = tx; d.strength = .010; d.texture_coords = 'LOCAL'
    ho = enamel('#2B2228', rough=.1)
    for x, y in ((-.06, -.17), (.42, -.15)): [ball('nail', (x + q * .055, y - .125 + abs(q) * .012, .045), (.026, .016, .026), enamel('#F1E7E0'), 14) for q in (-1, 0, 1)]
    # the ears: big soft leaves, pink inside
    def ear(y, rz, k): 
        e = puff('ear', corners([(-.10, .22, .1), (.16, .27, .14), (.31, .06, .14), (.24, -.24, .16), (.04, -.29, .12), (-.10, -.10, .1)], .1), .045, None, k=2.4, N=100, rings=8, c=(.06, 0)); paint(e, lambda co: mix(A, PK, .75 * sstep(.24, .12, hypot(co.x - .09, (co.z + .01) * .9)) * (co.y < .0))); e.data.materials.append(skin(.7, .12, 0, 0, .3, 34)); return move(e, (-.20, y, .78), (4, 0, rz), k)
    ear(-.29, 22, 1.05); ear(.24, 160, .95)
    ball('eye', (-.455, -.285, .80), (.036, .022, .043), ho, 24); ball('gl', (-.470, -.306, .819), .013, glowing('#FFFFFF', 1.6), 10); pipe('br', [(-.497, -.245, .905), (-.455, -.262, .928), (-.408, -.262, .912)], .008, stuff('#6E7890', None, 5), 4); pipe('smile', [(-.545, -.245, .555), (-.49, -.290, .528), (-.43, -.312, .545), (-.392, -.312, .588)], [.008, .013, .012, .008], stuff('#59617A', None, 5), 5)
    move(lathe('tusk', [(0, 0), (.036, 0), (.030, .08), (.012, .155), (0, .165)], enamel('#FFF9EC'), 24, 4), (-.555, -.215, .585), (24, -108, 0)); pipe('tail', [(.63, .02, .66), (.72, .02, .56), (.74, .02, .42)], [.030, .020, .014], sk, 5); ball('tuft', (.745, .02, .39), (.028, .028, .05), stuff('#5C647A', None, 5), 14)
    # the blanket, drawn from his own back: red silk, a gold fringe, little suns
    dg = bpy.context.evaluated_depsgraph_get(); from mathutils.bvhtree import BVHTree; bv = BVHTree.FromObject(o, dg); X = lambda u: .02 + .40 * u
    def drape(u, v, up=.022): a = rad(8 + 164 * v); c = Vector((X(u), .02, .56)); d = Vector((0, -cos(a), sin(a))); h = bv.ray_cast(c + d * 1.2, -d); return (h[0] if h[0] else c + d * .36) + d * up
    red, go = silk('#D5323D'), brass('#F3BE45', emit=.12); sheet('blanket', drape, 16, 48, red, .02, 1); [pipe('hem', [drape(u, v / 24, .034) for v in range(25)], .017, go, 2) for u in (0, 1)]; [pipe('hem', [drape(u / 8, v, .034) for u in range(9)], .017, go, 2) for v in (0, 1)]
    strands('fringe', [[drape(i / 26, 0, .034), drape(i / 26, 0, .034) + Vector((0, -.012, -.07))] for i in range(27)], .009, go)
    for u, v, s in ((.25, .20, .05), (.75, .20, .05), (.5, .34, .065), (.22, .44, .04), (.78, .44, .04)): p = drape(u, v, .036); q = (p - Vector((X(u), .02, .56))).normalized(); e = move(puff('sun', corners(star_pts(8, 1, .62), .1), .3, go, N=64, rings=6), p, (0, 0, 0), s); e.rotation_euler = q.to_track_quat('-Y', 'Z').to_euler()
    # a garland of jasmine and marigold round his brow
    for i in range(13): a = rad(-160 + i * 26 * .55); p = bv.ray_cast(Vector((-.30, -.05, .93)) + Vector((cos(a), sin(a), .35)) * .8, -Vector((cos(a), sin(a), .35)).normalized()); p[0] and lumpy(ball('fl', p[0], .036 if i % 3 else .048, stuff('#FFFBF0' if i % 3 else '#FFA32E', None, 9, sub=.2, emit=.05), 16), .02, .03)
    mark('spray', -.70, -.12, 1.19)

def frangipani(s, loc, rot, c='#FFFDF6', edge=None):   # plumeria: five petals that turn into each other, a yellow heart
    m = skin(.5, .25, .1); a, b, e_ = srgb(c), srgb('#FFC233'), srgb(edge or c); out = []
    for i in range(5):
        vs, fs, A, B = [], [], 10, 8
        for p in range(A + 1):
            u = p / A; r = .30 * sin(pi * min(.97, .10 + u * .86)) ** .8
            for q in range(B + 1): v = q / B * 2 - 1; vs.append((v * r + .10 * u, u * .92, .16 * u * u + .10 * v * u))
        fs = [(p * (B + 1) + q, p * (B + 1) + q + 1, (p + 1) * (B + 1) + q + 1, (p + 1) * (B + 1) + q) for p in range(A) for q in range(B)]; o = mesh('pt', vs, fs); paint(o, lambda co: mix(mix(b, a, sstep(.22, .52, hypot(co.x, co.y))), e_, sstep(.7, 1.0, hypot(co.x, co.y)) * .6)); o.data.materials.append(m); z = o.modifiers.new('t', 'SOLIDIFY'); z.thickness = .03; o.modifiers.new('s', 'SUBSURF').render_levels = 1; o.rotation_euler = (0, 0, rad(i * 72)); out.append(o)
    return group(out, loc, rot, s)
@thing((-30, -16, 30, 25), 17, 3.0)
def bowl():   # chased silver on a foot; the flowers in it are a layer of their own, seen from above, that turns
    si = stuff('#D9E1EA', '#B4C0CE', 7, rough=.24, metal=.75, bump=.15, coat=.4, emit=.05); lathe('bowl', [(0, .06), (.12, .06), (.15, .0), (.20, 0), (.17, .05), (.16, .09), (.30, .13), (.42, .24), (.465, .36), (.485, .385), (.47, .40), (.44, .37), (.40, .27), (0, .16)], si, 160, 5, lambda a, z: 1 + (.012 * abs(cos(12 * a)) if .12 < z < .33 else 0)); ring('lip', .475, .014, si, (0, 0, .392), seg=96); go = brass('#EBC25C'); ring('b', .447, .009, go, (0, 0, .325), seg=96)
    for i in range(16): a = 2 * pi * i / 16; ball('dot', (.468 * cos(a), .468 * sin(a), .352), .012, go, 10)
    wa = stuff('#8FD8F2', '#5DB9E4', 3, rough=.05, coat=1, bump=.15, emit=.12, sub=.1); cyl('water', (0, 0, .345), .435, .012, wa, seg=72, bevel=0); mark('water', 0, 0, .352); mark('edge', .43, 0, .352)
@thing((-24, -24, 24, 24), 24, 2.0, cam=.48, shade=None)
def petals():   # the flowers from above
    for x, z, s, r, e in ((-.21, .60, .19, 10, None), (.17, .66, .16, 40, '#F987B4'), (.03, .28, .18, 70, '#FFD9E6')): frangipani(s, (x, 0, z), (90, r, 0), '#FFFDF6', e)
    for x, z, r, c in ((.30, .40, 20, '#F9679F'), (-.10, .84, 130, '#FFA32E'), (-.32, .30, 80, '#F9679F'), (.22, .18, 200, '#FFA32E')): move(puff('p', oval(.065, .038), .012, stuff(c, None, 5, sub=.2), N=40, rings=5), (x, 0, z), (0, r, 0))

@thing((-27, -30, 27, 24), 18, 3.0, looks={'orange': ('#FF8E2B', '#3F86C8'), 'green': ('#7CCB45', '#F9679F')})
def gun(c, c2):   # a toy water pistol, it points to the left
    m, m2 = enamel(c, rough=.2, coat=.8), enamel(c2, rough=.22, coat=.8); d = enamel('#4A3346', rough=.35); g = [slab('body', corners([(-.30, .42, .07), (.22, .42, .07), (.34, .36, .06), (.34, .27, .05), (.22, .20, .05), (-.30, .22, .07)], .06), .20, m, .05), slab('grip', corners([(.06, .26), (.30, .26), (.40, -.04, .05), (.21, -.06, .05)], .04), .16, m2, .045)]
    g += [cyl('muz', (-.35, 0, .32), .060, .14, m2, rot=(0, pi / 2, 0), seg=32, bevel=.015), cyl('tip', (-.44, 0, .32), .034, .07, d, rot=(0, pi / 2, 0), seg=24, bevel=.01), slab('guard', corners([(-.10, .26), (.12, .26), (.12, .06, .06), (-.08, .08, .07)], .03), .05, m, .015, [corners([(-.05, .22), (.07, .22), (.07, .11, .04), (-.04, .12, .04)], .02)[::-1]]), pipe('trig', [(.03, 0, .23), (.0, 0, .17), (.02, 0, .13)], .020, d, 4)]
    t = mat('tank', srgb('#BFE9FA'), .04, trans=.75, coat=1, emit=(srgb('#9ADCF6'), .12)); w = stuff('#5FC0EA', None, 3, rough=.1, bump=0, emit=.18); g += [ball('tank', (.05, 0, .62), (.19, .15, .155), t, 48), ball('wat', (.05, 0, .585), (.165, .128, .105), w, 40), cyl('neck', (.05, 0, .455), .075, .07, d, seg=32, bevel=.012), cyl('cap', (.235, 0, .66), .045, .05, m2, rot=(0, pi / 2, 0), seg=24, bevel=.012)] + [boxes('rib', [((q, -.101, .32), (.022, .014, .11), (0, 0, 0)) for q in (-.20, -.14, -.08)], m2, .005)]
    group(g, (0, 0, .055), (-8, -4, 12))

@thing((-20, -28, 20, 20), 14, 3.0, looks={'blue': ('#3FA7E0', '#FFCB3D'), 'pink': ('#F2719F', '#FFFFFF')})
def bucket(c, c2):
    m = enamel(c, rough=.3); lathe('b', [(0, .01), (.18, 0), (.19, .02), (.255, .40), (.275, .42), (.262, .435), (.24, .42), (.215, .30), (0, .28)], m, 96, 0); ring('rim', .264, .017, m, (0, 0, .425)); lathe('band', [(.222, .16), (.234, .16), (.245, .235), (.232, .235)], enamel(c2), 96, 0); cyl('w', (0, 0, .375), .238, .02, stuff('#8FD8F2', '#5DB9E4', 5, rough=.05, coat=1, bump=.35, emit=.14), seg=64, bevel=0)
    st = stuff('#CBD3DD', None, 8, rough=.25, metal=.8); pipe('h', [(-.27, 0, .40), (-.25, .06, .60), (-.12, .10, .73), (0, .11, .765), (.12, .10, .73), (.25, .06, .60), (.27, 0, .40)], .011, st, 6); pipe('g', [(-.08, .105, .752), (0, .11, .768), (.08, .105, .752)], .026, enamel('#FFF6E6'), 4); [ball('e', (s * .272, 0, .39), .026, st, 14) for s in (-1, 1)]; ball('drop', (-.07, -.255, .27), (.016, .01, .024), stuff('#BDEBFA', None, 3, rough=.05, coat=1), 12); frangipani(.085, (.07, -.10, .40), (12, 0, 10))

@thing((-20, -20, 20, 12), 4, 3.2)
def plumeria():
    g = green('#4F9A45', '#2F7434', rough=.35, coat=.4)
    for x, y, rz, l in ((-.04, -.02, 74, .34), (.04, -.02, -72, .34), (-.06, .06, 40, .30), (.07, .06, -36, .30), (0, -.05, 176, .22)): o = leaf_(.42, 1, g, .25, .12); move(o, (x, y, .04), (-66, 0, 0), l); o.rotation_euler = Euler((rad(-62), 0, rad(rz)), 'XYZ')
    for s, l, r in ((.185, (0, -.03, .16), (38, 0, 8)), (.145, (-.20, -.06, .10), (46, -14, 40)), (.150, (.19, -.07, .11), (44, 12, 70))): frangipani(s, l, r)

@thing((-24, -52, 24, 10), 0, 2.8)
def pagoda():   # a pagoda of wet sand with paper flags
    sa = stuff('#E3C083', '#C99F62', 26, rough=.95, bump=.7, dist=.02, bscale=60); n = 8; ob = lambda a, z: 1 + .03 * cos(n * a); o = lathe('s', [(0, 0), (.33, 0), (.34, .03), (.28, .10), (.275, .15), (.245, .16), (.215, .24), (.21, .29), (.18, .30), (.15, .38), (.14, .43), (.10, .45), (.055, .56), (.03, .66), (0, .69)], sa, 96, 0, ob); lumpy(o, .03, .06); lumpy(ball('heap', (0, 0, 0), (.40, .36, .06), sa, 48), .05, .08)
    st = wood('#9C6B42', None, 2)
    for x, y, h, c, s in ((0, 0, .98, '#F2719F', 1), (-.25, -.12, .46, '#4BB8EC', -1), (.25, -.12, .48, '#FFC933', 1), (-.13, -.24, .34, '#8FD45C', -1), (.12, -.25, .36, '#F07A2C', 1)): pipe('st', [(x, y, .02 if x else .6), (x, y, h)], .009, st, 1); sheet('fl', lambda u, v, x=x, y=y, h=h, s=s: (x + s * (.005 + .17 * u), y - .02 * sin(5 * u), h - .055 + (v - .5) * .11 * (1 - u * .85)), 10, 4, stuff(c, None, 4, rough=.6, bump=0, emit=.08), .006, 1)

# ================= Ukrainian Independence Day =================
@thing((-20, -56, 20, 10), 2, 2.8)
def sunflower():   # the stem and its leaves for a flower 50 high; the head is a layer of its own round 0, 0
    g = green('#63A244', '#457F33'); pipe('stem', [(0, .02, 0), (.02, .02, .35), (-.015, .02, .70), (0, .02, 1.03)], [.040, .034, .030, .030], g, 6)
    for z, r, l, rz in ((.18, 62, .36, 14), (.34, -60, .36, -14), (.58, 56, .28, 18), (.72, -52, .24, -18)): move(leaf_(.72, 1, g, .5, .2), (.01, 0, z), (-8, r, rz), l)
@thing((-22, -22, 22, 22), 22, 3.0, cam=.44, shade=None)
def sunhead():
    g = green('#63A244'); ye = [stuff(c, c2, 7, rough=.5, sub=.25, bump=.1, emit=.05) for c, c2 in (('#FFC21F', '#F2A012'), ('#FFD23F', '#F7B01C'))]; f = []
    for ring_, n, r, l, t, y in ((0, 17, .145, .235, 12, .02), (1, 17, .135, .22, 24, -.01)):
        for i in range(n): a = 2 * pi * (i + ring_ * .5) / n; o = leaf_(.40, 1, ye[(i + ring_) % 2], .22, .25, .03, 10, 6); q = l * RND.uniform(.92, 1.08); o.rotation_euler = Euler((rad(t), 0, 0)); e = group([o], (r * sin(a), y, .44 + r * cos(a)), (0, math.degrees(a), 0)); o.scale = (q,) * 3
    for i in range(9): a = 2 * pi * i / 9; e = group([move(leaf_(.5, 1, g, -.2, .1), s=.22)], (.12 * sin(a), .05, .44 + .12 * cos(a)), (0, math.degrees(a), 0))
    ball('disc', (0, -.005, .44), (.178, .062, .178), stuff('#5A3319', '#3B2010', 9, rough=.9), 40); se = [ball('se', (0, 0, 0), 1, stuff(c, None, 5, rough=.7, bump=0), 8) for c in ('#6E4020', '#8F5A28', '#C98A32', '#4A2A14')]; pl = []
    for i in range(230): r = .172 * (i / 230) ** .5; a = i * 2.39996; k = 2 if r > .145 else 1 if r > .09 and i % 2 else 3 if r < .05 else 0; pl.append(((r * cos(a), -.062 * (1 - (r / .185) ** 2) ** .5 - .008, .44 + r * sin(a)), .0085 if r < .13 else .0105, (0, 0, 0), k))
    scatter('seeds', se, pl)

@thing((-30, -66, 30, 10), 2, 2.6, shade='own', dark=.5)
def wheat():   # a sheaf; the ribbon is a layer of its own, for the ears move
    st = [stuff(c, None, 20, rough=.55, bump=0, sub=.1) for c in ('#DDB04A', '#EBC566', '#CB9A38')]; S, E = [[], [], []], []; k = random.Random(4)
    for i in range(38):
        t = k.uniform(-1, 1); x1 = t * .30 + k.gauss(0, .02); h = 1.0 - .20 * t * t + k.uniform(-.07, .05); y = k.uniform(-.10, .10); x0 = -t * .19 + k.gauss(0, .02); p = [(x0, y * .9, 0), (t * .035, y * .35, .29), (x1 * .55, y * .7, .29 + (h - .29) * .55), (x1, y, h - .17)]; S[i % 3].append(spline(p, 5)); q = Vector(p[-1]); d = (q - Vector(p[-2])).normalized() + Vector((t * .03, -.05, 0)); E.append((q, d.normalized(), k.uniform(.9, 1.1)))
    for i in range(3): strands('st', S[i], .0085, st[i])
    gm = [stuff(c, c2, 9, rough=.5, bump=.1, sub=.2, emit=.04) for c, c2 in (('#EDBE4C', '#C98F2A'), ('#F6D06A', '#D9A136'))]; gr = [ball('gr', (0, 0, 0), (.30, .26, .56), m, 12) for m in gm]; P, B = [], []
    for q, d, s in E:
        o = d.cross(Vector((0, -1, 0))).normalized()
        for r in range(10):
            for e in (-1, 1, 0): a = o * e * .024 if e else Vector((0, -.022, 0)); v = (d + (o * e * .42 if e else Vector((0, -.3, 0)))).normalized(); c = q + d * (.010 + r * .0225 * s) + a * (.86 - r * .05); P.append((c, .044 * s * (1 - r * .035), v.to_track_quat('Z', 'Y').to_euler(), (r + (e > 0)) % 2)); B.append([c, c + v * .05, c + (v * .5 + d * .8).normalized() * RND.uniform(.13, .17)]) if e else None
    scatter('ears', gr, P); strands('awn', B, .0028, st[1], .3)
    part('ribbon'); bl, ye = silk('#1F6FD0'), silk('#FFD21F')
    for z, m in ((.315, bl), (.262, ye)): lathe('rib', [(.095, z - .027), (.108, z - .024), (.105, z), (.108, z + .024), (.095, z + .027)], m, 48, 0, lambda a, h: 1.0 + .03 * cos(3 * a))
    bow(bl, .115, (.01, -.125, .295), (0, 8, 0)); bow(ye, .080, (.01, -.150, .285), (0, -6, 0), False)

@thing((-10, -66, 42, 9), 2, 2.8)
def flag():   # blue over yellow, in the exact colours of the flag
    pipe('pole', [(0, 0, 0), (0, 0, 1.18)], .026, wood('#B98452', None, 2), 1); go = brass(); ball('knob', (0, 0, 1.205), .045, go, 24); ring('r', .030, .009, go, (0, 0, 1.165)); lumpy(ball('mound', (0, 0, 0), (.13, .11, .04), stuff('#8A6A48', None, 12, bump=.6), 24), .03, .05); m = green('#6BAA46')
    for x, l, r in ((-.10, .15, -22), (-.05, .19, -8), (.08, .17, 16), (.12, .12, 28)): move(leaf_(.14, 1, m, .4), (x, -.06, 0), (0, r, 0), l)
    part('wave', flat=True); W_, H_ = .68, .45; f = lambda u, v: Vector((.028 + W_ * u, -.055 * sin(u * 7.2 - v * .5) * min(1, u * 2.5), 1.155 - H_ * v - .055 * u + .018 * sin(u * 7.2 + .5) * u)); vs, fs = [], []; A, B = 72, 48
    vs = [tuple(f(i / A, j / B)) for i in range(A + 1) for j in range(B + 1)]; fs = [(i * (B + 1) + j, i * (B + 1) + j + 1, (i + 1) * (B + 1) + j + 1, (i + 1) * (B + 1) + j) for i in range(A) for j in range(B)]; o = mesh('cloth', vs, fs); bl, ye = srgb('#0057B7'), srgb('#FFD700'); L = Vector((-.62, -.66, .42)).normalized()
    m = bpy.data.materials.new('flag'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); a, e, u = (t.nodes.new('ShaderNode' + n) for n in ('VertexColor', 'Emission', 'OutputMaterial')); a.layer_name = 'Col'; t.links.new(a.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], u.inputs[0]); o.data.materials.append(m); ca = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i in range(A + 1):
        for j in range(B + 1): p, q = Vector(f(i / A, j / B)), Vector(f(min(1.02, i / A + .01), j / B)); n = Vector((-(q - p).y, -(q - p).x, 0)).normalized(); s = min(1, .36 + .90 * max(0, Vector((n.x * -1, -abs(n.y), 0)).dot(Vector((L.x, L.y, 0)).normalized()))); ca.data[i * (B + 1) + j].color = (*[x * s for x in (bl if j < B / 2 else ye)], 1)

@thing((-23, -27, 27, 16), 9, 3.2)
def kalyna():   # a branch with a heavy cluster of red berries
    wd = wood('#7A5636', None, 0); g = green('#5C9A42', '#3C7731'); pipe('b', [(-.34, .02, .03), (-.12, .0, .12), (.14, 0, .24), (.40, .02, .34)], [.024, .022, .018, .012], wd, 6)
    def lobed(loc, rot, s):   # a leaf of three points
        q = corners([(0, 0, .02), (.20, .06, .05), (.50, .30, .03), (.36, .40, .04), (.48, .62, .03), (.24, .60, .06), (.0, 1.0, .03), (-.24, .60, .06), (-.48, .62, .03), (-.36, .40, .04), (-.50, .30, .03), (-.20, .06, .05)], .04, 4); a = puff('lf', q, .05, g, N=90, rings=6, c=(0, .45)); v = [pipe('v', [(0, -.045, .02), (x * .5, -.062, z * .5 + .04), (x * .85, -.045, z * .85)], [.018, .012, .006], stuff('#A9CF7C', None, 5), 3) for x, z in ((0, .95), (.42, .55), (-.42, .55))]; return group([a] + v, loc, rot, s)
    lobed((.12, .02, .26), (-18, 46, 0), .38); lobed((-.14, .0, .15), (-26, -50, 0), .36); lobed((-.02, .06, .22), (-10, -4, 0), .36); lobed((.32, .0, .30), (-20, 74, 0), .24)
    k = random.Random(2); P = []
    for i in range(300):
        p = Vector((k.gauss(0, .11), k.gauss(0, .07), k.gauss(0, .085)))
        if (p.x / .23) ** 2 + (p.y / .14) ** 2 + (p.z / .18) ** 2 < 1 and all((p - q).length > .072 for q in P): P.append(p)
    C = Vector((.02, -.16, .20)); be = [enamel(c, rough=.12, coat=1, sub=.12) for c in ('#D9202E', '#E8343C', '#C2141F')]
    for i, p in enumerate(P[:34]): ball('be', C + p, .046, be[i % 3], 20); ball('t', C + p + Vector((.006, -.040, -.018)), .008, dark('#4A1A16'), 8)
    strands('tw', [[C + p, C + p * .4 + Vector((0, .05, .12)), (.03, -.02, .22)] for p in P[:24]], .007, stuff('#8DAA55', None, 5))

@thing((-24, -18, 24, 18), 10, 3.2)
def varenyky():   # on a plate with a blue ornament: dumplings with a pleated edge, cherries, a spoon of sour cream
    po = enamel('#FFFDF8', rough=.16); lathe('plate', [(0, .02), (.17, 0), (.20, .015), (.33, .045), (.40, .075), (.405, .09), (.385, .088), (.29, .055), (.18, .035), (0, .032)], po, 120, 4); bl = enamel('#2D72C8', rough=.2); ring('l', .395, .008, bl, (0, 0, .092), seg=96)
    for i in range(18): a = 2 * pi * i / 18; move(ball('o', (0, 0, 0), (.026, .014, .004), bl, 12), (.335 * cos(a), .335 * sin(a), .070), (0, 0, math.degrees(a)))
    do = stuff('#FFEBC4', '#F3D59C', 7, rough=.32, coat=.5, bump=.1, sub=.35)
    def dumpling(loc, rz, s, tilt=0):
        vs, fs, A, B = [], [], 48, 20
        for i in range(A + 1):
            t = pi * i / A; x = -cos(t); w = sin(t) ** .7
            for j in range(B): a = 2 * pi * j / B; r = 1; lo, hi = -.64 * w, .14 * w ** .5; vs.append((x * .98, (lo + hi) / 2 + cos(a) * (hi - lo) / 2, max(-.10, sin(a) * .30 * w)))
        fs = [(i * B + j, i * B + (j + 1) % B, (i + 1) * B + (j + 1) % B, (i + 1) * B + j) for i in range(A) for j in range(B)]; o = mesh('d', vs, fs, do); e = []
        for i in range(17): t = pi * (.04 + .92 * i / 16); e.append(move(ball('pl', (0, 0, 0), (.115, .085, .060), do, 14), (-cos(t) * 1.02, -.67 * sin(t) ** .7, .02 + .05 * (i % 2)), (0, 0, 60 - math.degrees(t) + 90)))
        return group([o] + e, loc, (tilt - 62, 0, 180 + rz), s)
    for x, y, z, r, s, t in ((.0, .13, .12, 3, .205, 0), (-.165, -.02, .085, 12, .195, 0), (.165, -.03, .085, -12, .195, 0)): dumpling((x, y, z), r, s, t)
    lumpy(ball('cream', (.0, -.12, .115), (.105, .085, .050), enamel('#FFFFFF', sub=.3), 32), .02, .05); ch = enamel('#A3122F', rough=.1, coat=1)
    for x, y, z in ((-.025, -.16, .175), (.045, -.145, .175), (-.25, -.20, .10), (.26, -.19, .10)): ball('ch', (x, y, z), .037, ch, 24)
    pipe('st', [(.045, -.145, .205), (.06, -.14, .26), (.10, -.13, .30)], .006, stuff('#6E8B3A', None, 5), 4); move(leaf_(.5, 1, green('#5DAA4A'), .3), (-.02, -.14, .185), (-20, -52, 0), .11)

@thing((-22, -18, 26, 20), 14, 2.4, cam=.9, shade=None)
def vinok():   # a small wreath with ribbons, for the worlds' own characters
    R = [(.27 * cos(a), .12 * sin(a), .30 - .07 * cos(a) ** 2) for i in range(13) for a in [pi + pi * i / 12]]; g = green('#4F9A45'); pipe('w', R, .030, g, 3)
    for i, c in enumerate(('#D9303A', '#FFFDF6', '#3F7FD6', '#FFCB3D', '#D9303A', '#FFCB3D', '#3F7FD6', '#FFFDF6', '#D9303A')):
        a = pi + pi * (i + .3) / 8.6; p = (.275 * cos(a), .135 * sin(a) - .03, .31 - .07 * cos(a) ** 2); s = .085 if i % 2 == 0 else .062; f = [move(ball('pt', (0, 0, 0), (.42, .20, .5), stuff(c, None, 5, rough=.6, sub=.2, bump=.1, emit=.05), 14), (.48 * sin(q), 0, .48 * cos(q)), (0, math.degrees(q), 0)) for q in [2 * pi * j / 5 for j in range(5)]] + [ball('ey', (0, -.16, 0), .26, stuff('#4A2A1A' if c == '#D9303A' else '#F0A62A', None, 5), 12)]; group(f, p, (-12, 0, 40 * cos(a)), s)
    for x, l, c in ((.265, .34, '#1F6FD0'), (.30, .30, '#FFD21F'), (.335, .36, '#D9303A')): sheet('rb', lambda u, v, x=x, l=l: (x - .03 + .035 * v + .05 * sin(u * 4 + x * 9) * u, .03 - .02 * u, .25 - l * u), 12, 2, silk(c), .008, 1)

# ================= Halloween =================
@thing((-34, -38, 34, 32), 22, 3.0)
def pumpkin():   # its face is drawn over it (js/art.js PUMPKIN_FACES): a double tap carves a new one
    n = 11; m = stuff('#F07F1E', '#D8620F', 5, (1, 1, .5), rough=.38, bump=.18, dist=.02, coat=.35, sub=.18); P = [(0, .10), (.10, .055), (.28, .02), (.44, .10), (.535, .30), (.545, .46), (.47, .66), (.32, .76), (.16, .755), (.06, .70), (0, .69)]
    lathe('p', P, m, 264, 8, lambda a, z: 1 - .085 * (1 - abs(cos(n * a / 2 + .4)) ** .55) * sstep(-.02, .2, z)); s = green('#7B9A4A', '#55702F', rough=.7, bump=.4); o = lathe('st', [(.13, 0), (.075, .05), (.052, .14), (.060, .24), (0, .245)], s, 60, 4, lambda a, z: 1 + .16 * cos(5 * a)); o.location = (0, 0, .70); o.rotation_euler = (rad(-6), rad(16), 0)
    pipe('t', [(.04, -.03, .76), (.18, -.10, .84), (.27, -.18, .78), (.24, -.24, .70), (.32, -.30, .68), (.38, -.30, .74)], [.013, .012, .010, .009, .007, .005], s, 6); move(leaf_(.9, 1, green('#6FA646'), .4, .2), (-.03, -.04, .75), (-50, -64, 0), .30)

@thing((-28, -16, 28, 14), 0, 3.0, cam=0, shade=None)
def bat():   # the wings beat, so they are the lower layer and the body the upper one
    w = stuff('#6A4A8C', '#543874', 6, rough=.6, bump=.1, sub=.15, sheen=.2); d = stuff('#4F3470', None, 6, rough=.6)
    for s in (-1, 1):
        q = [(0, .05, .02), (.16, .19, .05), (.34, .25, .03), (.53, .17, .02), (.45, .05, .06), (.44, -.05, .02), (.33, .0, .06), (.27, -.10, .02), (.17, -.02, .05), (.06, -.12, .02)]; puff('wing', [(s * x, z) for x, z in corners(q, .03, 5)][::s], .030, w, N=120, rings=6, c=(s * .2, .06))
        for p in ([(.02, .05), (.18, .19), (.35, .245)], [(.35, .24), (.40, .10), (.44, -.04)], [(.35, .24), (.31, .08), (.27, -.09)], [(.34, .24), (.45, .22), (.525, .17)]): pipe('bone', [(s * x, -.030, z) for x, z in p], [.013, .011, .006], d, 4)
    part('body'); f = stuff('#5A3D7E', '#4A3069', 9, rough=.85, bump=.4, bscale=60, sheen=.5); ball('b', (0, -.03, -.01), (.115, .11, .155), f, 36); ball('tum', (0, -.10, -.055), (.070, .055, .085), stuff('#A98BCB', None, 9, rough=.9, bump=.3, sheen=.5), 24)
    for s in (-1, 1): move(leaf_(.7, 1, f, .1, .3, .08), (s * .055, -.03, .095), (0, s * 16, 0), .135); move(leaf_(.4, 1, stuff('#F2A3B8', None, 5), .1, .2, .04), (s * .057, -.052, .105), (0, s * 16, 0), .095); ball('ey', (s * .046, -.128, .045), (.034, .020, .038), enamel('#FFFDF6'), 24); ball('pu', (s * .042, -.147, .042), (.019, .010, .023), enamel('#2B1A38', rough=.1), 18); ball('gl', (s * .042 - .007, -.157, .052), .006, glowing('#FFFFFF', 1.6), 8); lathe('fang', [(0, -.026), (.008, 0), (0, .002)], enamel('#FFFFFF'), 10, 0).location = (s * .018, -.136, -.022); ball('ck', (s * .075, -.115, .0), (.018, .008, .012), stuff('#F2A3B8', None, 5), 12)
    pipe('sm', [(-.034, -.137, -.012), (0, -.143, -.024), (.034, -.137, -.012)], .005, dark('#2B1A38'), 4)

@thing((-22, -24, 22, 21), 14, 3.0, cam=.5, shade=None)
def ghost():   # a sheet of light cloth, a little see-through
    m = stuff('#FBF8FF', '#E9E2F6', 3, rough=.7, bump=.1, sub=.45, sheen=.4, emit=.16); t = m.node_tree; b = t.nodes['Principled BSDF']; lw, mr = t.nodes.new('ShaderNodeLayerWeight'), t.nodes.new('ShaderNodeMapRange'); lw.inputs[0].default_value = .4; mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = .97, .72; t.links.new(lw.outputs['Facing'], mr.inputs[0]); t.links.new(mr.outputs[0], b.inputs['Alpha'])
    lathe('g', [(.335, .0), (.330, .08), (.305, .25), (.300, .38), (.265, .50), (.18, .58), (.08, .612), (0, .618)], m, 200, 6, lambda a, z: 1 + .085 * sstep(.30, .0, z) * cos(8 * a + .5)); gh = [o for o in bpy.data.objects if o.name.startswith('g') and o not in KEEP][-1]
    for v in gh.data.vertices: v.co.z += .055 * sstep(.16, 0, v.co.z) * cos(10 * math.atan2(v.co.x, -v.co.y))
    ho = enamel('#3A2A4E', rough=.12); F = lambda x, z: -(max(0, .30 ** 2 - x * x) ** .5) - .012 + max(0, z - .38) * .35
    for s in (-1, 1): ball('ey', (s * .115, F(.115, .36), .365), (.046, .024, .062), ho, 28); ball('gl', (s * .115 - .015, F(.115, .36) - .024, .388), .013, glowing('#FFFFFF', 1.6), 10); ball('ck', (s * .19, F(.19, .27) + .002, .275), (.044, .016, .026), stuff('#FFA9C4', None, 5, bump=0, emit=.1), 18); ball('arm', (s * .325, -.05, .27), (.075, .065, .055), m, 28)
    ball('mo', (0, F(0, .24), .245), (.040, .020, .044), ho, 24); ball('to', (0, F(0, .24) - .012, .226), (.026, .014, .018), stuff('#F2829F', None, 5, bump=0), 16)

@thing((-16, -10, 16, 11), 5.5, 3.2, dark=.45, looks={'pink': ('#F9679F', '#FFD9E6'), 'yellow': ('#FFC933', '#FFF2B8'), 'violet': ('#9B7BEA', '#E2D6FF')})
def sweet(c, c2):   # wrapped in shiny paper
    m, w = foil(c, rough=.22, metal=.1), foil(c2, rough=.3, metal=.05); b = ball('b', (0, 0, 0), (.15, .115, .110), m, 40); g = [b] + [move(ring('st', .1, .016, w, (0, 0, 0), (0, 90, 0)), (x, 0, 0), (0, 90, 0), (r, r * 1.04, 1)) for x, r in ((-.075, .98), (0, 1.12), (.075, .98))]
    for s in (-1, 1): o = lathe('fan', [(.020, 0), (.025, .02), (.085, .11), (.095, .125)], m, 96, 3, lambda a, z: 1 + .22 * cos(8 * a) * sstep(0, .1, z)); o.scale = (.75, 1, 1); g.append(move(o, (s * .145, 0, 0), (0, s * 90, 0))); z = o.modifiers.new('t', 'SOLIDIFY'); z.thickness = .008
    group(g, (0, 0, .112), (0, 0, 6))
@thing((-13, -14, 13, 14), 9, 3.0, dark=.45)
def corn():   # candy corn
    def col(co): z = co.z; return mix(mix(srgb('#FFC22E'), srgb('#FF8A24'), sstep(.10, .125, z)), srgb('#FFFBEF'), sstep(.235, .26, z))
    o = lathe('c', [(0, 0), (.15, .005), (.175, .04), (.15, .14), (.10, .26), (.045, .35), (0, .37)], skin(.28, .25, .5), 80, 9); o.scale = (1, .62, 1); paint(o, lambda co: col(co)); group([o], (0, 0, .015), (-14, 0, 8))

@thing((-26, -44, 26, 12), 3, 2.2, shade=None)
def witchhat():
    fe = cloth('#6A4596', '#4F3075'); lathe('brim', [(0, .02), (.24, .02), (.43, .035), (.445, .05), (.42, .062), (.24, .075), (0, .08)], fe, 80, 3, lambda a, z: 1 + .03 * cos(3 * a)); pipe('cone', [(0, 0, .05), (0, 0, .25), (-.02, 0, .48), (.05, 0, .68), (.18, 0, .78)], [.245, .200, .125, .065, .022], fe, 7); lathe('band', [(.232, .07), (.250, .08), (.232, .165), (.215, .17)], silk('#F28A2A'), 80, 0); move(slab('bk', rrect(.13, .11, .015), .025, brass(), .008, [rrect(.075, .055, .008)[::-1]]), (0, -.25, .12), (-12, 0, 0))

@thing((-36, -34, 36, 36), 26, 2.6)
def cauldron():
    ir = stuff('#575068', '#3D384A', 9, rough=.42, bump=.35, coat=.3, metal=.3); lathe('pot', [(0, .08), (.20, .075), (.40, .16), (.52, .33), (.53, .47), (.47, .59), (.455, .625), (.49, .65), (.55, .665), (.56, .69), (.53, .71), (.47, .695), (.43, .65), (.42, .60), (0, .58)], ir, 96, 5); po = stuff('#8BE25C', '#54B83B', 5, rough=.12, coat=1, bump=.4, dist=.03, emit=.35); cyl('po', (0, 0, .645), .435, .03, po, seg=64, bevel=0); mark('brew', 0, -.05, .665)
    k = random.Random(5); [ball('bu', (r * cos(a), r * sin(a) * .9, .665), s, po, 20) for a, r, s in [(k.uniform(0, 6.28), k.uniform(.05, .38), k.uniform(.03, .07)) for _ in range(13)]]
    for a in (-125, -55, 90): pipe('leg', [(.30 * cos(rad(a)), .30 * sin(rad(a)), .16), (.40 * cos(rad(a)), .40 * sin(rad(a)), .02)], [.055, .035], ir, 2)
    for s in (-1, 1): ring('ear', .085, .022, ir, (s * .56, -.03, .50), (90, 0, s * 12))
    # potion runs over the edge; a wooden spoon
    for a, l in ((-112, .15), (-100, .09), (-62, .19)): c, s = cos(rad(a)), sin(rad(a)); pipe('run', [(.47 * c, .47 * s, .69), (.555 * c, .555 * s, .70), (.572 * c, .572 * s, .66), (.555 * c, .555 * s, .69 - l)], [.03, .034, .028, .026], po, 5); ball('dr', (.555 * c, .555 * s, .69 - l), (.042, .036, .050), po, 20)
    pipe('spoon', [(-.10, .10, .60), (-.24, .14, .86), (-.36, .18, 1.07)], [.030, .026, .034], wood('#B9824E', None, 2), 3)

# ================= the work =================
os.makedirs(OUT, exist_ok=True); names = list(THINGS) if NAMES == 'all' else [n for n in THINGS if any(n == q or n.startswith(q + '_') for q in NAMES.split(','))]
pf, mf = f'{OUT}/places-all.json', f'{OUT}/marks.json'; places = json.load(open(pf)) if os.path.exists(pf) else {}
if os.path.exists(mf): MARKS.update(json.load(open(mf)))
VT = SC.view_settings
for n in names:
    try:
        clear(); RND.seed(5); f, o = THINGS[n]; o = {**o, 'name': n}; SHOT[0] = o; MARKS.pop(n, None); f(); flush(); alls = list(PARTS)
        for k in alls:
            view(o); show([k], casts=CASTS.get(k, ()))
            if k in FLAT: VT.view_transform = 'Standard'; VT.exposure = 0
            a = pixels(n + k, SPP * o['spp']); VT.view_transform = 'Khronos PBR Neutral'
            if k == '' and o['shade'] == 'in': a = over(a, shadow(o, alls))
            save(a, n + ('-' + k if k else ''), o, places)
        if o['shade'] == 'own': save(shadow(o, alls), n + '-shade', {**o, 'quality': 60}, places)
    except Exception: traceback.print_exc(); print('Error', n)
    json.dump(places, open(pf, 'w')); json.dump(MARKS, open(mf, 'w'))
