# The small things of the interface: one function each, all of them under one camera and one light, so they are a family.
#   Blender -b -P icons.py -- <out dir> <names or all> [px 384] [samples 64]
# Each thing stands around the origin, x to the right, y away from us, z up; it is sized, centred and framed by itself.
# Writes <name>.webp (256×256, transparent, no shadow on the ground) and places-all.json for pack.mjs.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from world import *
import numpy as np, json
from math import sin, cos, pi, hypot, radians as rad

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, NAMES = argv[0], argv[1] if len(argv) > 1 else 'all'
PX, SPP = int(argv[2]) if len(argv) > 2 else 384, int(argv[3]) if len(argv) > 3 else 64
SIZE, MARGIN = 256, .045
ICONS = {}
RIM = {'hand': 4.5}   # a thin plum line round what has to stand out on any picture: its width in pixels
MORE = {'clean': 8, 'water': 4, 'wash': 2, 'torch': 2}   # see-through things need more samples
def icon(f): ICONS[f.__name__] = f; return f

# ---- the stage ----
def stage():
    sc = reset(); sc.view_settings.view_transform = 'Khronos PBR Neutral'; sc.view_settings.look = 'None'; sc.view_settings.exposure = .30
    sc.render.resolution_x = sc.render.resolution_y = PX; sc.cycles.samples = SPP; sc.cycles.film_transparent_glass = True
    sc.cycles.max_bounces = 10; sc.cycles.transparent_max_bounces = 24
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']
    # a soft room: bright above, warm and dimmer below, so metal and gloss have something to show
    co = t.nodes.new('ShaderNodeTexCoord'); se = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB'); mr = t.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = -1; t.links.new(co.outputs['Generated'], se.inputs[0]); t.links.new(se.outputs[2], mr.inputs[0]); t.links.new(mr.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], bg.inputs[0])
    e = r.color_ramp.elements; e[0].position, e[0].color = .15, (.46, .36, .38, 1); e[1].position, e[1].color = .8, (1, 1, 1, 1)
    m = r.color_ramp.elements.new(.48); m.color = (.62, .60, .68, 1); bg.inputs[1].default_value = .72
    for name, loc, size, p, col in (('key', (-3.6, -4.8, 5.4), 3.0, 300, (1, .94, .85)), ('fill', (5, -5, 1.5), 5, 70, (.93, .95, 1)), ('low', (0, -4, -4.5), 5, 50, (1, .92, .86)), ('rim', (3.4, 4.6, 4.2), 2.4, 260, (1, .93, .84))):
        o = area(name, loc, (0, 0, 0), size, p, col); o.data.shape = 'DISK'; aim(o, (0, 0, 0))
    cam = link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))); sc.camera = cam
    el, d = rad(17), 9.0; cam.location = (0, -d * cos(el), d * sin(el)); aim(cam, (0, 0, 0)); bpy.context.view_layer.update()
    return sc, cam
SC, CAM = stage(); KEEP = set(bpy.data.objects); POSE = [0, 0, 0]
def pose(rx=0, ry=0, rz=0): POSE[:] = [rx, ry, rz]   # degrees; the turn of the whole thing towards us

# every point of the thing, seen from the camera
def points():
    dg = bpy.context.evaluated_depsgraph_get(); out = []
    for i in dg.object_instances:
        o = i.object
        if o.type not in ('MESH', 'CURVE') or not i.show_self: continue
        me = o.to_mesh(); n = len(me.vertices)
        if n: a = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', a); a = a.reshape(-1, 3); m = np.array(i.matrix_world); out.append(a @ m[:3, :3].T + m[:3, 3])
        o.to_mesh_clear()
    return np.concatenate(out)
def frame():
    root = link(bpy.data.objects.new('root', None))
    for o in list(bpy.data.objects):
        if o not in KEEP and o is not root and o.parent is None: o.parent = root
    root.rotation_euler = tuple(rad(a) for a in POSE); bpy.context.view_layer.update()
    p = points(); lo, hi = p.min(0), p.max(0); s = 2 / max(hi - lo); root.scale = (s,) * 3; root.location = tuple(-(lo + hi) / 2 * s); bpy.context.view_layer.update()
    p = points(); m = np.array(CAM.matrix_world.inverted()); q = p @ m[:3, :3].T + m[:3, 3]; q = q[:, :2] / -q[:, 2:]
    lo, hi = q.min(0), q.max(0); half = max(hi - lo) / 2 / (1 - 2 * MARGIN); c = (lo + hi) / 2
    CAM.data.sensor_width = 36; CAM.data.lens = 18 / half; CAM.data.shift_x, CAM.data.shift_y = c[0] / (2 * half), c[1] / (2 * half)

# the render brought to 256 (every pixel the mean of those under it), written as webp
def shrink(a, n):
    N = a.shape[0]
    if N == n: return a
    e = np.arange(n + 1) * N / n; W = np.zeros((n, N), np.float32)
    for i in range(n):
        for j in range(int(e[i]), min(N, int(np.ceil(e[i + 1])))): W[i, j] = min(j + 1, e[i + 1]) - max(j, e[i])
    W /= W.sum(1, keepdims=True); a = np.tensordot(W, a, (1, 0)); return np.tensordot(a, W, (1, 1)).transpose(0, 2, 1)
def outline(a, w, c='#5B3A6E'):
    al = a[..., 3]; g = np.zeros_like(al); k = int(w) + 1
    for y in range(-k, k + 1):
        for x in range(-k, k + 1):
            f = min(1, max(0, w + .5 - hypot(x, y)))
            if f: g = np.maximum(g, f * np.roll(al, (y, x), (0, 1)))
    line = np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32); t = al[..., None]; out = t + g[..., None] * (1 - t); return np.concatenate([(a[..., :3] * t + line * (out - t)) / np.maximum(out, .002), out], -1).astype(np.float32)
def shoot(name, quality=86):
    f = f'{OUT}/{name}'; SC.render.filepath = f + '.png'; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f + '.png'); a = np.array(im.pixels[:], np.float32).reshape(PX, PX, 4); bpy.data.images.remove(im); os.remove(f + '.png')
    a[..., :3] *= a[..., 3:]; a = np.clip(shrink(a, SIZE), 0, 1); al = a[..., 3:]; a[..., :3] = np.where(al > .002, a[..., :3] / np.maximum(al, .002), 0); a[..., 3][a[..., 3] < .006] = 0
    c = a[..., :3]; l = c @ np.array([.213, .715, .072], np.float32); c = (l[..., None] + (c - l[..., None]) * 1.15) * .98; a[..., :3] = np.clip(.5 + (c - .5) * 1.06, 0, 1)   # a little juicier
    if name in RIM: a = outline(a, RIM[name])
    o = bpy.data.images.new(name, SIZE, SIZE, alpha=True); o.pixels = a.ravel().tolist(); o.filepath_raw = f + '.webp'; o.file_format = 'WEBP'; o.save(quality=quality); bpy.data.images.remove(o)
def clear():
    for o in list(bpy.data.objects):
        if o not in KEEP: bpy.data.objects.remove(o)
    MATS.clear(); POSE[:] = [0, 0, 0]
    for l in (bpy.data.meshes, bpy.data.curves, bpy.data.materials):
        for x in list(l):
            if not x.users: l.remove(x)

# ---- stuff: soft vinyl, metal, light; one material per colour ----
MATS = {}
def M(c, rough=.36, coat=.5, sub=.08, **k):
    key = (c, rough, coat, sub, str(k))
    if key not in MATS:
        m = MATS[key] = mat(c, srgb(c), rough, sub=sub, coat=coat, **{'emit': (srgb(c), .10), **k}); m.node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = .12
    return MATS[key]
def soft(c, **k): return M(c, rough=.75, coat=0, sub=.12, **k)                   # cloth, crumb, wool
def metal(c='#FFD04A', rough=.24): return M(c, rough=rough, coat=.3, sub=0, metal=.7, emit=(srgb(c), .16))
def glow(c, p=1.0): return M(c, rough=.5, coat=0, sub=0, emit=(srgb(c), p))
# colours along an axis of the thing (its own coordinates): [(place 0..1, colour)…]
def grad(stops, lo=-1, hi=1, axis=2, rough=.36, coat=.5, sub=.08, wob=0, hard=False):
    m = mat('grad', (1, 1, 1), rough, sub=sub, coat=coat); t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Coat Roughness'].default_value = .12
    co, se, mr, r = (t.nodes.new('ShaderNode' + n) for n in ('TexCoord', 'SeparateXYZ', 'MapRange', 'ValToRGB'))
    t.links.new(co.outputs['Object'], se.inputs[0]); src = se.outputs[axis]; mr.inputs['From Min'].default_value = lo; mr.inputs['From Max'].default_value = hi
    if wob:
        n, ma = t.nodes.new('ShaderNodeTexNoise'), t.nodes.new('ShaderNodeMath'); n.inputs['Scale'].default_value = 4; ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = wob
        t.links.new(co.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs[0], ma.inputs[0]); t.links.new(src, ma.inputs[2]); src = ma.outputs[0]
    t.links.new(src, mr.inputs[0]); t.links.new(mr.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color']); t.links.new(r.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .10; cr = r.color_ramp
    if hard: cr.interpolation = 'CONSTANT'
    while len(cr.elements) < len(stops): cr.elements.new(.5)
    for e, (p, c) in zip(cr.elements, stops): e.position = p
    for e, (p, c) in zip(cr.elements, stops): e.color = (*srgb(c), 1)
    return m
def bump(m, scale=40, strength=.25, dist=.02):   # a nap or a grain on any material
    t = m.node_tree; b = t.nodes['Principled BSDF']; n, u, co = (t.nodes.new('ShaderNode' + x) for x in ('TexNoise', 'Bump', 'TexCoord')); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 3
    u.inputs['Strength'].default_value = strength; u.inputs['Distance'].default_value = dist; t.links.new(co.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal']); return m

# ---- shapes ----
def put(o, loc=(0, 0, 0), rot=(0, 0, 0), s=1):
    o.location = loc; o.rotation_euler = tuple(rad(a) for a in rot); o.scale = tuple(a * b for a, b in zip(o.scale, s if isinstance(s, tuple) else (s,) * 3)); return o
def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), s=1):   # several things moved as one
    e = link(bpy.data.objects.new('g', None)); bpy.context.view_layer.update()
    for o in objs:
        while o.parent: o = o.parent
        if o is not e: o.parent = e
    return put(e, loc, rot, s)
def made(f, *a, **k):   # everything that f builds
    b = set(bpy.data.objects); f(*a, **k); return [o for o in bpy.data.objects if o not in b and o.parent is None]
def apply(o, *mods):
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
    if o.type == 'CURVE': bpy.ops.object.convert(target='MESH')
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    return bpy.context.object
def melt(name, objs, m=None, voxel=.03, it=6):   # several solids become one soft one
    for o in objs: apply(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = name; r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; s = o.modifiers.new('s', 'SMOOTH'); s.iterations = it; s.factor = .5; apply(o)
    for p in o.data.polygons: p.use_smooth = True; p.material_index = 0
    if m: o.data.materials.clear(); o.data.materials.append(m)
    return o
def spline(pts, n=6, closed=False):   # a smooth line through the points (any number of coordinates)
    p = [np.array(a, float) for a in pts]; N = len(p); out = []; g = (lambda i: p[i % N]) if closed else (lambda i: p[max(0, min(N - 1, i))])
    for i in range(N if closed else N - 1):
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for k in range(n): t = k / n; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [tuple(q) for q in (out if closed else out + [p[-1]])]
def lathe(name, prof, m, seg=64, smooth_=5, lobes=None):   # prof: (radius, height) from the bottom up; lobes(angle, z) scales the radius
    pr = [(max(0, r), z) for r, z in (spline(prof, smooth_) if smooth_ else prof)]; vs, fs = [], []
    for r, z in pr:
        for j in range(seg): a = 2 * pi * j / seg; q = r * (lobes(a, z) if lobes else 1); vs.append((q * cos(a), q * sin(a), z))
    for i in range(len(pr) - 1):
        for j in range(seg): k = (j + 1) % seg; fs.append((i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j))
    fs += [tuple(range(seg))[::-1], tuple(range((len(pr) - 1) * seg, len(pr) * seg))]; return mesh(name, vs, fs, m)
def bowl(name, R, H, m, foot=.5, thick=.07, belly=.55):   # an open bowl standing on z 0
    return lathe(name, [(0, .03), (R * foot, 0), (R * (foot + (1 - foot) * belly), H * .3), (R * .95, H * .72), (R, H), (R - thick * .5, H + .02), (R - thick, H - .02), (R * .9 - thick, H * .7), (R * (foot + .1), H * .3), (0, H * .2)], m)
def ring(name, R, r, m, loc=(0, 0, 0), rot=(0, 0, 0), s=1):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=72, minor_segments=16); o = bpy.context.object; o.name = name; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return put(o, loc, rot, s)
def pipe(name, pts, radii, m, n=5):   # a tube that does go through its points
    p = spline(pts, n); r = [q[0] for q in spline([(x,) for x in radii], n)] if isinstance(radii, (list, tuple)) else radii
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 5; cu.use_fill_caps = True; s = cu.splines.new('POLY'); s.points.add(len(p) - 1); s.use_smooth = True
    for i, q in enumerate(p): s.points[i].co = (*q, 1); s.points[i].radius = max(.001, r[i] if isinstance(r, list) else r)
    o = link(bpy.data.objects.new(name, cu)); cu.materials.append(m); return o
def strands(name, lines, r, m, tip=1.0):   # many thin threads in one thing
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 1; cu.use_fill_caps = True; cu.materials.append(m)
    for l in lines:
        s = cu.splines.new('POLY'); s.points.add(len(l) - 1); s.use_smooth = True
        for i, q in enumerate(l): s.points[i].co = (*q, 1); s.points[i].radius = 1 + (tip - 1) * i / (len(l) - 1)
    return link(bpy.data.objects.new(name, cu))

# outlines, in the plane that faces us: (x, z)
def corners(pts, r=.1, n=7):   # a polygon with its corners rounded
    out = []; N = len(pts)
    for i in range(N):
        b = Vector(pts[i][:2]); a, c = Vector(pts[i - 1][:2]) - b, Vector(pts[(i + 1) % N][:2]) - b; q = pts[i][2] if len(pts[i]) > 2 else r
        p0, p1 = b + a.normalized() * min(q, a.length * .48), b + c.normalized() * min(q, c.length * .48)
        for k in range(n + 1): t = k / n; out.append(tuple(p0 * (1 - t) ** 2 + b * 2 * t * (1 - t) + p1 * t * t))
    return out
def even(pts, N):   # N points at even steps along the outline
    p = np.array(list(pts) + [pts[0]], float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; t = np.linspace(0, d[-1], N, endpoint=False)
    return list(zip(np.interp(t, d, p[:, 0]), np.interp(t, d, p[:, 1])))
def star_pts(n=5, R=1, r=.52, turn=90): return [((R if i % 2 == 0 else r) * cos(rad(turn) + pi * i / n), (R if i % 2 == 0 else r) * sin(rad(turn) + pi * i / n)) for i in range(2 * n)]
def heart_pts(s=1, n=90):
    return [(s * 16 * sin(t) ** 3 / 16, s * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t) + 2.2) / 15.5) for t in [2 * pi * i / n for i in range(n)]]
def oval(a, b, n=48, x=0, z=0): return [(x + a * cos(2 * pi * i / n), z + b * sin(2 * pi * i / n)) for i in range(n)]
def rrect(w, h, r, n=8): return corners([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], r, n)
def puff(name, pts, h, m, k=2.0, back=.6, N=168, c=(0, 0), rings=14, it=2, f=None):   # an outline blown up like a cushion; f(x, z, s) adds to its front
    p = even(pts, N); vs, fs = [], []; tot = 2 * rings
    for i in range(tot + 1):
        a = pi * i / tot; s = sin(a); y = (1 - s ** k) ** (1 / k) if s < 1 else 0; y = -h * y if i < rings else h * back * y
        for x, z in p: X, Z = c[0] + (x - c[0]) * s, c[1] + (z - c[1]) * s; vs.append((X, y - (f(X, Z, s) if f and i < rings else 0), Z))
    for i in range(tot):
        for j in range(N): q = (j + 1) % N; fs.append((i * N + j, (i + 1) * N + j, (i + 1) * N + q, i * N + q))
    o = mesh(name, vs, fs, m); bpy.context.view_layer.objects.active = o; w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .0004
    if it: s = o.modifiers.new('s', 'SMOOTH'); s.iterations = it; s.factor = .5
    return o
def slab(name, pts, depth, m, bevel=.06, holes=(), voxel=None, it=5, grow=False):   # an outline cut from a thick board, with round edges; voxel: melted softer still; grow: the edge goes round outside the outline
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = max(.001, depth / 2 - bevel); cu.bevel_depth = bevel; cu.offset = 0 if grow else -bevel; cu.bevel_resolution = 5
    for l in (pts, *holes):
        s = cu.splines.new('POLY'); s.points.add(len(l) - 1); s.use_cyclic_u = True
        for i, q in enumerate(l): s.points[i].co = (q[0], q[1], 0, 1)
    o = link(bpy.data.objects.new(name, cu)); cu.materials.append(m); o.rotation_euler = (pi / 2, 0, 0); bpy.context.view_layer.update()
    if voxel: return melt(name, [o], m, voxel, it)
    apply(o); bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    return o
# a leaf that lies along +z and faces us, bent forward at the tip; edge(u) widens the outline (teeth, frills)
def leaf(name, w, l, m, bend=.3, fold=.18, thick=.03, edge=None, tip=.8, NU=22, NV=8):
    vs, fs = [], []
    for i in range(NU + 1):
        u = i / NU; r = w / 2 * (sin(pi * min(1, u ** tip * .97 + .03)) ** .75) * (edge(u) if edge else 1)
        for j in range(NV + 1): v = j / NV * 2 - 1; vs.append((v * r, -bend * l * u * u - fold * w * abs(v) ** 1.5 * sin(pi * u), l * u * (1 - .12 * abs(bend) * u)))
    for i in range(NU):
        for j in range(NV): a = i * (NV + 1) + j; fs.append((a, a + 1, a + NV + 2, a + NV + 1))
    o = mesh(name, vs, fs, m); s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = thick; s.offset = 0; b = o.modifiers.new('b', 'SUBSURF'); b.levels = b.render_levels = 1; return o
def bow(name, m, s=1, loc=(0, 0, 0), tails=True, rot=(0, 0, 0)):   # a tied ribbon: two loops, a knot, two tails
    out = []
    for k in (-1, 1):
        p = [(k * x, z) for x, z in corners([(0, -.12), (.5, -.42, .22), (.98, -.36, .3), (1.0, .42, .3), (.5, .44, .22), (0, .12)], .1)]
        out.append(puff(name + 'l', p, .24, m, k=2.4, c=(k * .55, 0), back=.7))
        if tails: q = [(0, 0), (k * .3, -.15), (k * .62, -.95), (k * .36, -.86), (k * .14, -1.02), (k * .02, -.2)]; t = slab(name + 't', corners(q, .05), .1, m, .035); t.location.y = .05; out.append(t)
    out.append(ball(name + 'k', (0, -.12, 0), (.2, .19, .22), m)); return group(out, loc, rot, s)
def fib(n, i): z = 1 - 2 * (i + .5) / n; a = i * 2.39996; r = (1 - z * z) ** .5; return Vector((r * cos(a), r * sin(a), z))
def shine(loc, r): return ball('shine', loc, r, glow('#FFFFFF', 1.4), 16)

# ================= the dock and the bars =================
PINK, ROSE, RED, ORANGE, GOLD, LEAF, GRASS, SKY, BLUE, VIOLET, CREAM, WHITE, INK, WOOD = '#FF6FA8', '#F0407F', '#F23B45', '#FF8A2A', '#FFD640', '#4FA83A', '#7CCB4A', '#6CC5F5', '#3D8BEB', '#8F6CF2', '#FFF1DC', '#FFFDFA', '#3A2B3D', '#B9793F'

def carrot_(m=None, low=None):   # stands on its tip: from z -1.25 to .55, its greens above
    m = m or grad([(0, '#FF9A3A'), (.55, '#FF7F1E'), (1, '#F96A12')], -1.25, .6)
    rings = [-.95, -.62, -.3, 0, .28]
    P = [(0, -1.25), (.07, -1.2), (.17, -.85), (.29, -.4), (.40, .05), (.45, .35), (.36, .53), (.14, .57), (0, .54)]
    lathe('carrot', P if low is None else [(0, low)] + [q for q in P if q[1] > low], m, smooth_=9, lobes=lambda a, z: 1 - sum(.055 * math.exp(-((z - r) / .022) ** 2) * (cos(a - 4.4 - i * 1.3) > -.1) for i, r in enumerate(rings)))
    for i, (x, t, l, c) in enumerate([(-.62, 8, .85, LEAF), (.62, 8, .85, '#3F9434'), (-.3, -4, 1.05, '#5DB843'), (.32, -4, 1.02, LEAF), (0, 4, 1.18, '#6CC64C')]):
        pipe(f'g{i}', [(0, 0, .48), (x * .32, -t * .01, .48 + l * .42), (x * .75, -t * .012, .48 + l * .78), (x, 0, .48 + l)], [.055, .10, .155, .075], M(c, .45))
@icon
def hunger(): carrot_(); pose(0, 38, 0)
@icon
def carrot(): carrot_(); pose(0, 38, 0)

@icon
def care():   # a bunny's paw with a heart for a pad
    f = M('#FFA24E', .45, .4); T = ((-.70, .20, .19, -24), (-.27, .60, .21, -7), (.27, .60, .21, 7), (.70, .20, .19, 24))
    melt('paw', [put(ball('t', (0, 0, 0), (s * 1.75, .30, s * 2.05), f), (x, 0, z), (0, t, 0)) for x, z, s, t in T] + [ball('p', (0, 0, -.36), (.88, .34, .68), f), ball('q', (0, 0, .05), (.72, .33, .6), f)], f, .035, 6)
    p = M('#FF5F98', .25, .9); put(puff('pad', heart_pts(.50), .17, p, c=(0, .05)), (0, -.27, -.40))
    for x, z, s, t in T: put(ball('toe', (0, 0, 0), (s, .12, s * 1.25), p), (x, -.25, z), (0, t, 0))
    pose(0, 0, -16)

@icon
def play():   # a beach ball
    cs = ['#FF4F5E', '#FFFDF8', '#FFC929', '#FFFDF8', '#3E9BF0', '#FFFDF8']; o = ball('b', (0, 0, 0), 1, None, 96)
    for c in cs + ['#FF7DB2']: o.data.materials.append(M(c, .22, 1))
    for p in o.data.polygons:
        c = p.center; a = (math.atan2(c.y, c.x) / (2 * pi) + 1) % 1; p.material_index = 6 if abs(c.z) > .965 else int(a * 6) % 6
    pose(38, -28, 12)

@icon
def dojo():   # a shuriken of blue steel with soft tips, a hole in the middle
    p = corners(star_pts(4, 1.12, .46, 90), .10); puff('s', p, .30, grad([(0, '#6E7FC0'), (.5, '#9FB0E0'), (1, '#D3DDF8')], -1.1, 1.1, 2, .16, 1, 0), k=1.08, back=1, it=1)
    ring('r', .27, .075, M('#F23B45', .22, 1), (0, -.25, 0), (90, 0, 0)); ball('c', (0, -.23, 0), (.23, .10, .23), M('#2E2A5A', .3, .6, 0, emit=None)); pose(-4, 16, -26)

def gem_(c, s=1, loc=(0, 0, 0), rot=(0, 0, 0)):   # a cut stone: a flat table, a crown, a point below
    n = 8; vs = [(.55 * cos(2 * pi * (i + .5) / n), .55 * sin(2 * pi * (i + .5) / n), .38) for i in range(n)] + [(cos(2 * pi * i / n), sin(2 * pi * i / n), .08) for i in range(n)] + [(0, 0, -.95)]
    fs = [tuple(range(n))] + [(i, n + i, n + (i + 1) % n) for i in range(n)] + [(i, n + (i + 1) % n, (i + 1) % n) for i in range(n)] + [(n + i, 2 * n, n + (i + 1) % n) for i in range(n)]
    o = mesh('gem', vs, fs, M(c, .08, 1, .0), False); b = o.modifiers.new('b', 'BEVEL'); b.width = .025; b.segments = 2; return put(o, loc, rot, s)

@icon
def collection():   # an open chest
    w, d, h = 1.0, .62, .78; wood, dark, g = M('#C9793A', .45), M('#7A3E2A', .8, 0), metal()
    box('b', (0, 0, h / 2), (2 * w, 2 * d, h), wood, bevel=.07); box('in', (0, 0, h - .02), (2 * w - .2, 2 * d - .2, .06), dark, bevel=0)
    for x in (-w + .1, w - .1): box('g', (x, 0, h / 2), (.2, 2 * d + .06, h + .05), g, bevel=.04)
    box('g', (0, 0, .07), (2 * w + .05, 2 * d + .06, .14), g, bevel=.04); box('g', (0, 0, h - .07), (2 * w + .05, 2 * d + .06, .13), g, bevel=.04)
    def lid():   # half a barrel, hollow, on its hinge
        N = 18
        for x0, x1, r, m in ((-w, w, d, wood), (-w - .01, -w + .2, d + .035, g), (w - .2, w + .01, d + .035, g)):
            vs = [(x, -d + r * cos(pi * i / N) + (d - 0) * 0, r * sin(pi * i / N)) for x in (x0, x1) for i in range(N + 1)]; o = mesh('lid', vs, [(i, i + 1, N + 2 + i, N + 1 + i) for i in range(N)], m); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .1; s.offset = -1; b = o.modifiers.new('b', 'BEVEL'); b.width = .02; b.segments = 2
        for x in (-w + .04, w - .04): o = mesh('end', [(x, -d + (d - .03) * cos(pi * i / N), (d - .03) * sin(pi * i / N)) for i in range(N + 1)], [tuple(range(N + 1))], wood, False); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .08
    group(made(lid), (0, d, h), (-72, 0, 0))
    for c, s, l, r in (('#36C9E8', .33, (-.5, -.12, .98), (25, 15, 0)), ('#FF5C9C', .36, (.1, -.2, 1.05), (30, -8, 20)), ('#9A6BFF', .3, (.62, -.1, .97), (28, -25, 0)), ('#45CF7C', .27, (-.18, .2, 1.12), (30, 20, 40))): gem_(c, s, l, r)
    for x, y in ((-.78, -.3), (-.2, -.4), (.4, -.42), (.8, -.35), (.38, .2), (-.72, .2)): ball('coin', (x, y, .84), (.17, .17, .1), g)
    p = M(PINK, .3, .8); box('rib', (0, -d - .035, h / 2), (.24, .05, h + .02), p, bevel=.02); bow('bow', p, .46, (0, -d - .14, .5)); pose(6, 0, -24)

@icon
def tali():   # the little white dog: a patch round one eye, one black ear
    S = 1 / 40; X = lambda x, y, d=0: Vector(((x - 100) * S, d * S, (92 - y) * S)); W, B, PK = (srgb(c) for c in ('#FFFBF4', '#2B2329', '#F5A3A6'))
    def E(x, y, d, a, b, c): return (X(x, y, d), (a * S, c * S, b * S))
    h = blob('head', [E(100, 84, 2, 39, 38, 33), E(100, 100, -4, 36, 32, 24), E(74, 108, -10, 15, 18, 13), E(126, 108, -10, 15, 18, 13), E(100, 113, -34, 14, 18, 10), E(100, 109, -46, 10, 9, 8), E(100, 122, -34, 10, 12, 5)], res=.05); smooth(h, 6); s = h.modifiers.new('u', 'SUBSURF'); s.levels = 1; apply(h)
    def col(co):
        x, y, d = co.x / S + 100, 92 - co.z / S, co.y / S; e = min(hypot((x - 125) / 25, (y - 84) / 28), hypot((x - 140) / 12, (y - 100) / 16)); c = mix(W, B, sstep(1.04, .96, e) * (d < 25)); return mix(c, W, sstep(1.1, .85, hypot((x - 100) / 17, (y - 112) / 14)))
    paint(h, col)
    def ear(side, dark):
        p = corners([(-15, 0), (15, 0), (17, 34, 14), (4, 64, 7), (-16, 30, 14)], 8); p = [(x * S * -side, z * S) for x, z in p]
        o = puff('ear', p, .16, M('#2B2329' if dark else '#FFFBF4', .6, .2), k=3, c=(0, 28 * S)); i = put(puff('in', p, .06, M('#F7A9AE', .6, .1), c=(0, 24 * S)), (0, -.13, .12), (0, 0, 0), (.62, 1, .74)); group([o, i], X(100 + side * 27, 66, 4), (0, side * 17, side * 14))
    ear(-1, True); ear(1, False); sm = skin_mat('sk'); sm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .6; h.data.materials.append(sm)
    ball('rim', X(119, 95, -26.8), (.262, .12, .287), M('#8E5F4A', .4, .5))
    for x in (81, 119): ball('eye', X(x, 95, -27.5), (.225, .12, .25), M('#1C1216', .08, 1, 0)); shine(X(x - 3, 90, -33.5), .062); shine(X(x + 3.4, 99, -33), .03)
    ball('nose', X(100, 104, -53.5), (.155, .1, .115), M('#1C1216', .18, 1, 0)); lip = M('#4A2F38', .6, 0)
    for k in (-1, 1): pipe('m', [X(100, 109, -53), X(100 + k * 2.5, 115, -49.5), X(100 + k * 8, 114, -45)], .02, lip)
    put(puff('to', oval(.12, .17), .05, M('#FF7F9C', .3, .8)), X(100, 120.5, -47)); pose(4, 0, -10)

@icon
def fun():   # a balloon
    lathe('b', [(0, -1.02), (.1, -1.0), (.34, -.78), (.7, -.3), (.88, .22), (.74, .74), (.38, 1.0), (0, 1.07)], M('#F5384A', .16, 1, .15), smooth_=9); lathe('k', [(0, -1.2), (.17, -1.19), (.12, -1.1), (.05, -1.0), (0, -.98)], M('#D92238', .3), 32)
    pipe('s', [(0, 0, -1.16), (.09, 0, -1.32), (-.07, 0, -1.48), (.08, 0, -1.64)], .034, M('#C98BE0', .4, .4)); pose(0, 14, 0)

def bubble(loc, r, c='#8FD6FF'):   # thin skin: clear in the middle, coloured at the rim
    m = bpy.data.materials.new('bub'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; lw, r1, r2 = (t.nodes.new('ShaderNode' + n) for n in ('LayerWeight', 'ValToRGB', 'ValToRGB')); lw.inputs[0].default_value = .5
    for r_, st in ((r1, ((.0, '#C9F0FF'), (.45, c), (.68, '#C49BFF'), (.86, '#FF9FD2'), (1, '#7CC4FF'))), (r2, ((0, .30), (.35, .42), (.75, .85), (1, .95)))):
        while len(r_.color_ramp.elements) < len(st): r_.color_ramp.elements.new(.5)
        for e, (p, v) in zip(r_.color_ramp.elements, st): e.position = p; e.color = (*srgb(v), 1) if isinstance(v, str) else (v, v, v, 1)
        t.links.new(lw.outputs['Facing'], r_.inputs[0])
    t.links.new(r1.outputs[0], b.inputs['Base Color']); t.links.new(r2.outputs[0], b.inputs['Alpha']); b.inputs['Roughness'].default_value = .06; b.inputs['Coat Weight'].default_value = 1
    ball('bub', loc, r, m, 64); d = Vector((-.45, -.72, .52)).normalized(); o = ball('hl', Vector(loc) + d * r * .985, (r * .17, r * .03, r * .11), glow('#FFFFFF', 1.6)); o.rotation_euler = (rad(-30), rad(-38), rad(-30))
@icon
def clean(): bubble((-.28, 0, -.18), .78); bubble((.62, -.2, .55), .42, '#9BE0FF'); bubble((.58, -.35, -.62), .3, '#B7C6FF')

BOLT = [(.18, 1.02), (-.58, -.10), (-.05, -.10), (-.30, -1.02), (.62, .22), (.08, .22), (.52, 1.02)]
@icon
def energy(): slab('b', corners(BOLT, .05), .5, grad([(0, '#FFAE1F'), (.5, '#FFCF33'), (1, '#FFE858')], -1, 1, 2, .22, 1), .15, grow=True); pose(0, 6, -24)
@icon
def heart(): puff('h', heart_pts(1), .5, M('#FF4F8B', .16, 1, .15), k=2.1, c=(0, .15)); pose(-4, 8, -20)
@icon
def back(): slab('a', corners([(-1, 0, .22), (-.05, .92, .16), (-.05, .36, .1), (.95, .36, .2), (.95, -.36, .2), (-.05, -.36, .1), (-.05, -.92, .16)], .15), .5, M('#8B6CFF', .25, 1), .17, voxel=.03, it=5); pose(0, 0, 14)

# ================= the menu =================
@icon
def phrase():
    b = slab('b', rrect(2.1, 1.5, .55), .5, M('#5CC3F7', .28, .9), .2); t = slab('t', corners([(-.75, -.4), (-.1, -.4), (-.72, -1.18)], .1), .36, M('#5CC3F7', .28, .9), .14); melt('b', [b, t], M('#5CC3F7', .28, .9), .035, 8)
    put(puff('h', heart_pts(.47), .2, M('#FF5C94', .2, 1), c=(0, .07)), (0, -.24, 0)); pose(-2, 0, -16)
@icon
def decorate():   # a paint brush, its tip in every colour
    tip = grad([(0, '#8F5CF0'), (.2, '#3E9BF0'), (.4, '#3CC46A'), (.58, '#FFD230'), (.76, '#FF8A2A'), (.95, '#F2384A')], -1.35, -.35, 2, .4, .6)
    lathe('t', [(0, -1.42), (.07, -1.36), (.26, -1.05), (.36, -.75), (.33, -.45), (.27, -.3), (0, -.3)], tip); lathe('f', [(0, -.36), (.29, -.36), (.3, -.33), (.29, -.2), (.3, -.1), (.26, .08), (.25, .1), (0, .1)], metal('#F5C24A'), smooth_=0)
    lathe('h', [(0, .05), (.22, .06), (.24, .25), (.19, .6), (.13, 1.1), (.13, 1.4), (.09, 1.5), (0, 1.52)], M('#FF6FA8', .25, 1)); pose(0, 40, 0)
def moon_(c='#FFD84F'):
    a = [rad(68 + 224 * i / 14) for i in range(15)]; w = [.05 + .43 * sin(pi * i / 14) ** .8 for i in range(15)]; pipe('m', [((.80 - .0 * i) * cos(t) * (1 - w[i] * .28) + .1, 0, .84 * sin(t) * (1 - w[i] * .28)) for i, t in enumerate(a)], w, M(c, .25, .9, .15), 6)
@icon
def sleep():   # the moon asleep in his cap
    moon_(); c = M('#6C7BF2', .5, .3)
    pipe('cap', [(-.02, 0, .62), (0, 0, .92), (.2, 0, 1.16), (.5, 0, 1.2), (.75, 0, 1.03), (.88, 0, .76)], [.42, .37, .28, .19, .12, .06], c, 12); put(ring('rim', .36, .1, soft(WHITE)), (-.05, 0, .62), (0, -16, 0), (1.05, 1.1, 1)); ball('pom', (.88, 0, .74), .17, soft(WHITE))
    d = M('#8A4B1E', .5, 0); pipe('e', [(-.5, -.43, .1), (-.40, -.45, .02), (-.27, -.43, .03), (-.2, -.40, .12)], .032, d); pipe('s', [(-.36, -.42, -.27), (-.26, -.41, -.33), (-.16, -.37, -.29)], .026, d); ball('ch', (-.52, -.42, -.17), (.1, .04, .07), M('#FF9A6B', .6, 0)); pose(0, -8, -12)
@icon
def gear():
    m = M('#8C93E8', .25, .9); T = [ring('w', .58, .235, m, (0, 0, 0), (90, 0, 0))]
    for i in range(8): a = i * 45; T.append(put(box('t', (0, 0, 0), (.36, .42, .40), m, bevel=.07), (.86 * sin(rad(a)), 0, .86 * cos(rad(a))), (0, a, 0)))
    melt('g', T, m, .03, 6); ring('r', .47, .075, M('#FFD04A', .25, .9), (0, -.24, 0), (90, 0, 0)); pose(-4, 0, -24)
@icon
def calendar():
    slab('b', rrect(1.9, 1.8, .26), .36, M('#FFFDF8', .4, .4), .09); r = slab('t', corners([(-.98, .28, .02), (.98, .28, .02), (.98, .95, .27), (-.98, .95, .27)], .2), .44, M('#FF5C72', .28, .9), .09)
    for x in (-.5, .5): put(ring('r', .17, .055, metal('#DDE2EE', .2)), (x, -.02, .95), (0, 90, 0), (1.25, 1, 1))
    for i in range(3):
        for j in range(4):
            if (i, j) != (1, 2): put(slab('d', rrect(.24, .22, .06), .06, M('#B9C6F2' if (i + j) % 2 else '#A8DDF7', .5), .02), (-.6 + j * .4, -.19, .04 - i * .33))
    put(puff('h', heart_pts(.23), .1, M(ROSE, .2, 1)), (.2, -.2, -.3)); pose(0, 0, -22)

# ================= looking after him =================
def frilly(c, w=.8, l=1.0, bend=.4, seed=1):   # a lettuce leaf: pale rib, a wavy edge
    o = leaf('le', w, l, grad([(0, '#DDF0A8'), (.34, c), (1, c)], 0, l, 2, .45, .4, .15), bend, .1, .02, lambda u: (.3 + .7 * sstep(0, .55, u)) / max(.05, sin(pi * min(1, u ** .8 * .97 + .03)) ** .75) * max(.0, 1 - max(0, u - .55) ** 2.4 * 5.6) ** .5, .8, 26, 18); o.modifiers.clear(); r = random.Random(seed); f = r.uniform(0, 6)
    for v in o.data.vertices:
        x, y, z = v.co; e = min(1, abs(x) / (w * .5)) ** 2 + max(0, z / l - .75) * 2; a = math.atan2(x, z - l * .4) * 8 + f; v.co = (x * (1 + .07 * e * sin(a * 1.7)), y + .095 * e * sin(a) * min(w, 1), z + .055 * e * cos(a * 1.3))
    s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = .02; b = o.modifiers.new('b', 'SUBSURF'); b.levels = b.render_levels = 1; return o
def small_carrot(loc, rot, s): return group(made(carrot_), loc, rot, s)
@icon
def feed():
    bowl('b', 1.05, .82, grad([(0, '#3FA9EE'), (.62, '#54BDF7'), (.66, '#FFFDF8'), (.8, '#FFFDF8'), (.84, '#54BDF7'), (1, '#54BDF7')], 0, .82, 2, .2, 1, .05), .62, .09); ball('in', (0, 0, .5), (.88, .88, .18), M('#4C8F2E', .8, 0))
    for i in range(9): a = i * .7 + .3; put(frilly(['#6FC043', '#8BD455', '#57AE3A'][i % 3], .75, .78, .35, i), (.5 * cos(a), .5 * sin(a), .55), (-25 * sin(a) * -1 - 12, 34 * cos(a), i * 40))
    small_carrot((-.18, -.3, 1.02), (12, -128, 0), .72); small_carrot((.42, -.2, .98), (12, 150, 20), .6); pose(9, 0, 0)

def duck_(s=1, loc=(0, 0, 0), rot=(0, 0, 0)):   # looks to the left and at us
    y = M('#FFDC3D', .22, .9, .15); b = blob('d', [((.12, 0, -.25), (.78, .56, .46)), ((.72, 0, .02), (.24, .26, .26)), ((-.32, 0, .42), (.46, .44, .44)), ((-.2, 0, .0), (.42, .4, .4))], res=.05); smooth(b, 6); b.data.materials.append(y)
    w = puff('w', corners([(-.35, .1), (.1, .2), (.55, .32), (.42, -.12), (-.1, -.22)], .16), .14, M('#FFCB2B', .25, .9), c=(.05, .04)); put(w, (.2, -.52, -.2), (-6, 0, 6))
    bk = blob('bk', [((-.82, -.06, .36), (.2, .22, .07)), ((-.78, -.06, .27), (.16, .18, .06))], res=.025); bk.data.materials.append(M('#FF8420', .25, .9))
    ball('e', (-.55, -.40, .56), (.085, .06, .1), M('#241A20', .08, 1, 0)); ball('hl', (-.585, -.455, .6), .03, glow('#FFFFFF', 1.4))
def duck_at(loc, rot, s): return group(made(duck_), loc, rot, s)
@icon
def duck(): duck_(); pose(4, 0, -14)
def foam(n, f, seed=1, r=(.13, .26)):   # white bubbles heaped up; f(random) gives a place
    k = random.Random(seed); m = M('#FFFFFF', .3, .7, .25); m2 = M('#EAF6FF', .2, .9, .25)
    for i in range(n): ball('f', f(k), k.uniform(*r), m if i % 3 else m2, 20)
@icon
def wash():
    lathe('t', [(0, .02), (.78, 0), (.92, .1), (1.02, .5), (1.12, .92), (1.17, .98), (1.13, 1.04), (1.02, .98), (.9, .5), (0, .4)], grad([(0, '#FF6FA8'), (1, '#FF92C0')], 0, 1, 2, .2, 1), lobes=None).scale = (1.12, .85, 1)
    ball('w', (0, 0, .86), (1.16, .87, .12), M('#9ADCF9', .1, 1))
    foam(46, lambda k: (lambda a, q: Vector((1.02 * q * cos(a), .74 * q * sin(a), .98 + .12 * k.random())))(k.random() * 6.28, k.uniform(.62, 1.02)), 3, (.12, .24)); foam(5, lambda k: Vector((k.uniform(.5, 1.0), -.78, k.uniform(.55, .95))), 5, (.09, .15))
    duck_at((.02, -.05, 1.38), (0, 0, -10), .74); bubble((.98, -.3, 1.62), .17); bubble((-1.0, -.2, 1.68), .13); pose(5, 0, 0)

@icon
def brush():   # a paddle for his coat, bristles towards us
    p = [(x, z + .35) for x, z in oval(.72, .85)]; slab('b', corners([(-.2, -.35), (-.13, -1.05), (-.17, -1.5), (.17, -1.5), (.13, -1.05), (.2, -.35)], .14), .3, M('#FF6FA8', .25, .9), .13); slab('h', p, .34, M('#FF6FA8', .25, .9), .15)
    puff('c', [(x * .8, z * .82 + .06) for x, z in p], .14, M('#FFE3EF', .4, .4), c=(0, .35)).location.y = -.15; t, k = M('#8B5BD6', .4, .3), 0
    for i in range(-4, 5):
        for j in range(-5, 6):
            x, z = i * .13 + (j % 2) * .065, .35 + j * .125; q = hypot(x / .52, (z - .35) / .64)
            if q < 1: y = -.15 - .14 * (1 - q * q) ** .5; o = tube('p', [(x, y, z), (x * 1.04, y - .15, z + .002), (x * 1.1, y - .32, z + .01)], [.024, .021, .018], t); ball('t', (x * 1.1, y - .33, z + .01), .036, t, 10)
    pose(-6, 38, -24)

HAY = ['#F2CF6B', '#E3B64A', '#FFE08A', '#CFA03C']
def hay_ring(R, r, n, seed, lift=.0, squash=.8, l=(.5, 1.1), thick=.016):   # stalks wound round and sticking out
    k = random.Random(seed); lines = [[] for _ in HAY]
    for i in range(n):
        a, b, w, t = k.random() * 6.283, k.random() * 6.283, k.uniform(*l), k.uniform(-.35, .35); q = r * k.uniform(.8, 1.05); pts = []
        for j in range(6): u = j / 5 - .5; A = a + u * w; B = b + u * t * 5; out = q * (1 + abs(u) ** 2 * k.uniform(.2, 1.0)); pts.append(((R + out * cos(B)) * cos(A), (R + out * cos(B)) * sin(A), lift + out * sin(B) * squash))
        lines[i % 4].append(pts)
    for c, l_ in zip(HAY, lines): strands('hay', l_, thick, soft(c), .5)
@icon
def nest():
    ring('t', .82, .30, soft('#E3B64A'), (0, 0, .3), (0, 0, 0), (1, 1, .8)); ball('u', (0, 0, .12), (.8, .8, .2), soft('#E3B64A')); hay_ring(.82, .33, 520, 4, .3, .8)
    p = puff('p', corners([(-.62, -.42), (.62, -.42), (.62, .42), (-.62, .42)], .16), .26, bump(M('#FF8DB8', .7, .1), 30, .15), k=2.2, back=.8); group([p, put(puff('h', heart_pts(.22), .07, soft('#FFFDF8')), (0, -.24, 0))], (0, .02, .64), (-80, 0, 12)); pose(24, 0, 0)

STAR = lambda s=1: corners(star_pts(5, s, s * .53), s * .13)
@icon
def train():   # jump through the hoop
    o = ring('h', 1, .13, None, (0, 0, 0), (90, 0, 0)); o.data.materials.clear()
    for c in ('#FF5C94', '#FFFDF8'): o.data.materials.append(M(c, .22, 1))
    for p in o.data.polygons: p.material_index = int((math.atan2(p.center.y, p.center.x) / (2 * pi) + .5) * 14) % 2
    puff('s', STAR(.62), .24, M('#FFDC3D', .2, 1), k=1.7, c=(0, 0)); pose(0, 0, -28)

@icon
def click():   # a little bell
    g = metal('#FFCF45', .16); lathe('b', [(0, -.62), (.86, -.66), (.98, -.62), (.94, -.5), (.76, -.3), (.64, .1), (.55, .52), (.33, .8), (0, .88)], g, smooth_=8); ring('r', .885, .07, g, (0, 0, -.55)); ball('c', (0, -.05, -.78), .22, metal('#E09A1E', .22))
    ring('l', .13, .05, g, (0, 0, .98), (90, 0, 0)); bow('w', M('#FF5C94', .3, .9), .62, (0, -.42, .80), tails=False, rot=(-14, 0, 0)); pose(4, 14, -10)

def stripes(o, cs, n):   # colours round the axis
    o.data.materials.clear()
    for c in cs: o.data.materials.append(c)
    for p in o.data.polygons: p.material_index = int(((math.atan2(p.center.y, p.center.x) / (2 * pi) + 1) % 1) * n + .001) % len(cs)
    return o
@icon
def show():   # a striped tent
    a, b = M('#F5404F', .4, .4), M('#FFFDF8', .4, .4); n = 16
    stripes(lathe('w', [(.93, -.9), (.95, -.4), (.98, .1)], a, 96), (a, b), n); stripes(lathe('r', [(1.16, .02), (1.13, .1), (.8, .3), (.42, .66), (.12, 1.12), (.03, 1.25)], a, 96), (a, b), n)
    for i in range(n): t = 2 * pi * (i + .5) / n; put(ball('v', (0, 0, 0), (.2, .06, .15), (a, b)[i % 2], 16), (1.13 * cos(t), 1.13 * sin(t), .02), (0, 0, math.degrees(t) + 90))
    d = [(-.36, -.92), (.36, -.92), (.36, -.4), (0, -.02), (-.36, -.4)]; put(slab('d', corners(d, .1), .3, M('#5A2140', .7, 0, emit=None), .02), (0, -.85, 0)); g = M('#FFD640', .3, .7)
    for k in (-1, 1): pipe('c', [(0, -1.02, -.06), (k * .22, -1.03, -.30), (k * .38, -1.0, -.55), (k * .40, -.98, -.90)], [.05, .11, .07, .12], g)
    pipe('p', [(0, 0, 1.2), (0, 0, 1.74)], .04, metal()); put(slab('f', corners([(0, -.20), (.68, 0), (0, .22)], .05), .07, M('#3E9BF0', .3, .6), .03), (.02, 0, 1.52)); ball('t', (0, 0, 1.78), .08, metal()); pose(4, 0, 11.25)

@icon
def scale():   # he sits on top, the needle turns
    m = M('#5CD0B8', .25, .9); b = slab('b', corners([(-.95, -.85), (.95, -.85), (.72, .45), (-.72, .45)], .24), .95, m, .2); put(ball('f', (0, -.47, -.18), (.56, .07, .56), M('#FFFDF8', .3, .8)), (0, -.47, -.18)); ring('r', .56, .06, metal('#FFC94A'), (0, -.5, -.18), (90, 0, 0))
    for i in range(9): t = rad(-130 + i * 32.5); pipe('t', [(.40 * sin(t), -.54, -.18 + .40 * cos(t)), (.47 * sin(t), -.53, -.18 + .47 * cos(t))], .02, M(INK, .5, 0))
    pipe('n', [(-.03, -.56, -.24), (.24, -.56, .14)], [.045, .02], M(RED, .3, .8)); ball('c', (0, -.555, -.18), .07, M(RED, .3, .8))
    cyl('n', (0, 0, .52), .2, .26, metal('#DDE2EE', .25)); lathe('p', [(0, .6), (.8, .6), (1.06, .68), (1.12, .8), (1.05, .84), (.98, .76), (0, .7)], M('#FF7DAE', .22, 1)).scale = (1, .75, 1); pose(5, 0, -20)

@icon
def stethoscope():
    t, s = M('#FF5C94', .25, .9), metal('#D5DCEC', .16)
    pipe('t', [(-.42, 0, .32), (-.36, -.03, -.05), (0, -.05, -.32), (.36, -.03, -.05), (.42, 0, .32)], .095, t, 8); pipe('u', [(0, -.05, -.3), (-.02, -.06, -.72), (.3, -.08, -1.08), (.72, -.1, -.95), (.86, -.12, -.5), (.86, -.14, -.12)], .095, t, 8)
    for k in (-1, 1): pipe('e', [(k * .42, 0, .28), (k * .5, 0, .7), (k * .36, 0, 1.08), (k * .17, 0, 1.2)], .062, s, 8); put(ball('p', (0, 0, 0), (.11, .11, .15), M(INK, .3, .8)), (k * .13, 0, 1.22), (0, k * -70, 0))
    lathe('d', [(0, -.1), (.36, -.1), (.42, -.05), (.4, .06), (.24, .12), (.1, .2), (0, .22)], s, smooth_=4).name = 'd'; put(bpy.data.objects['d'], (.86, -.2, .1), (90, 0, 0)); ball('m', (.86, -.3, .1), (.31, .05, .31), M('#FFE9F2', .25, .9)); put(puff('h', heart_pts(.17), .05, M(ROSE, .3, .9)), (.86, -.34, .09)); pose(0, 0, -8)

@icon
def torch():   # shines up to the left
    r = M('#3E9BF0', .22, 1); g = metal('#DDE2EE', .2)
    lathe('b', [(0, -1.25), (.24, -1.24), (.3, -1.16), (.3, -.2), (.33, -.05), (.52, .22), (.55, .3), (.55, .46), (0, .46)], r, smooth_=3); ring('g', .55, .07, g, (0, 0, .44)); ring('g', .3, .05, M('#FFD640', .25, .9), (0, 0, -.95)); ring('g', .3, .05, M('#FFD640', .25, .9), (0, 0, -.25)); put(ball('s', (0, 0, 0), (.1, .07, .17), M('#FF5C72', .25, 1)), (0, -.31, -.55)); ball('l', (0, 0, .46), (.47, .47, .14), glow('#FFF2A8', 1.1))
    m = mat('beam', srgb('#FFE98A'), .9, emit=(srgb('#FFE27A'), .8)); t = m.node_tree; co, se, mr, lw, mu = (t.nodes.new('ShaderNode' + n) for n in ('TexCoord', 'SeparateXYZ', 'MapRange', 'LayerWeight', 'Math')); mu.operation = 'MULTIPLY'; lw.inputs[0].default_value = .35
    mr.inputs[1].default_value, mr.inputs[2].default_value, mr.inputs[3].default_value, mr.inputs[4].default_value = .5, 1.5, .8, .0; t.links.new(co.outputs['Object'], se.inputs[0]); t.links.new(se.outputs[2], mr.inputs[0]); t.links.new(mr.outputs[0], t.nodes['Principled BSDF'].inputs['Alpha'])
    lathe('c', [(.44, .5), (.86, 1.5)], m, smooth_=0)
    pose(8, -42, 0)

def bowl_wood(): return bowl('b', 1.05, .8, bump(grad([(0, '#A8662F'), (.4, '#C98745'), (.6, '#B9753A'), (1, '#D79A57')], 0, .8, 2, .32, .5, .05, .35), 14, .12), .55, .1)
@icon
def salad():
    bowl_wood(); ball('in', (0, 0, .5), (.88, .88, .2), M('#3F8A2C', .8, 0)); k = random.Random(5)
    for i in range(15): a = i * 2.4; q = .62 * ((i + .5) / 15) ** .5; put(frilly(['#6FC043', '#9ADB5C', '#4FA83A', '#B9E67A'][i % 4], .72, .72, .5, i), (q * cos(a), q * sin(a), .62 + .28 * (1 - q)), (25 * sin(a) - 15, 42 * cos(a), k.uniform(-60, 60)))
    for x, y, z, r in ((-.36, -.55, .95, 18), (.42, -.42, 1.08, -22), (.02, -.3, 1.24, 6)):
        o = group([cyl('c', (0, 0, 0), .24, .07, M('#3F9434', .35, .6), bevel=.02), cyl('c', (0, 0, .006), .205, .075, M('#D9F2A6', .3, .7), bevel=.01), cyl('c', (0, 0, .01), .1, .075, M('#EEF9CF', .3, .7), bevel=.01)], (x, y, z), (48, r, 0))
    for x, y, z in ((-.62, -.2, 1.02), (.12, -.66, .92), (.66, -.12, 1.1)): ball('t', (x, y, z), .15, M('#F5404F', .15, 1))
    pose(12, 0, 0)

def grass_blades(n, f, h=(.3, .6), cs=('#5DB843', '#7CCB4A', '#3F9434', '#9BDD62'), w=.035, seed=1):   # f(random): where a blade stands
    k = random.Random(seed); ls = [[] for _ in cs]
    for i in range(n): x, y, z = f(k); a = k.random() * 6.28; l = k.uniform(*h); q = k.uniform(.1, .5) * l; ls[i % len(cs)].append([(x + q * u * u * cos(a), y + q * u * u * sin(a), z + l * u) for u in (0, .33, .66, 1)])
    for c, l in zip(cs, ls): strands('gr', l, w, M(c, .5, .2), .12)
@icon
def forage():   # a carrot's shoulder peeps out of the grass
    ball('m', (0, 0, 0), (1.15, .85, .42), bump(soft('#8A5A34'), 12, .5)); put(ball('g', (0, 0, .03), (1.17, .87, .42), soft('#5DAE3C')), (0, .08, .03))
    group(made(carrot_, None, -.35), (0, -.2, .5), (8, 6, 0), 1.05); at = lambda k: (lambda a, q: (1.08 * q * cos(a), .8 * q * sin(a), .05 + .36 * (1 - q * q) ** .5))(k.random() * 6.283, k.random() ** .5)
    def f(k):
        while True:
            p = at(k)
            if not (abs(p[0]) < .42 and -.75 < p[1] < .1): return p
    grass_blades(230, f, (.28, .55), seed=2); grass_blades(26, lambda k: (k.uniform(-.5, .5), k.uniform(-.8, -.66), .12), (.22, .36), seed=5)
    for x, y, z, c in ((-.78, -.45, .62, '#FF8DB8'), (.8, -.4, .56, '#FFFDF8')):
        for i in range(5): t = i * 72; put(ball('p', (0, 0, 0), (.075, .03, .1), M(c, .4, .4), 12), (x + .1 * sin(rad(t)), y, z + .1 * cos(rad(t))), (0, t, 0))
        ball('c', (x, y - .03, z), .06, M(GOLD, .4, .5), 12)
    pose(4, 0, 0)

@icon
def dig():   # a little spade in a heap of sand
    s = bump(M('#FFD98C', .85, 0), 60, .5, .03); o = lathe('s', [(0, -.4), (1.1, -.4), (1.18, -.34), (.95, -.12), (.6, .16), (.3, .3), (0, .33)], s, smooth_=7); d = o.modifiers.new('d', 'DISPLACE'); x = bpy.data.textures.new('d', 'CLOUDS'); x.noise_scale = .35; d.texture = x; d.strength = .14; o.scale = (1, .8, 1)
    c = M('#F5404F', .22, 1); b = puff('b', corners([(-.4, .5), (.4, .5), (.42, -.2), (0, -.72), (-.42, -.2)], .2), .1, c, k=4, back=.5); h = pipe('h', [(0, 0, .4), (0, 0, 1.25)], [.11, .09], M('#FFD640', .25, .9)); g = ring('g', .24, .095, c, (0, 0, 1.42), (90, 0, 0), (1.15, 1, 1))
    group([b, h, g], (.12, -.12, .5), (-8, 24, 0), 1.0); st = put(puff('st', STAR(.24), .1, M('#FF8A5C', .4, .5), k=1.8), (-.68, -.66, -.12), (-35, 15, 0)); ball('p', (.66, -.72, -.26), (.13, .1, .1), M('#FFB3CF', .25, .9)); pose(6, 0, 0)

@icon
def burr():   # a prickly one from the grass
    ball('b', (0, 0, 0), .66, M('#6DAE35', .5, .2)); ls = [[], []]
    for i in range(170):
        v = fib(170, i); w = v.cross(Vector((.3, .2, 1))).normalized() * .07; ls[i % 2].append([tuple(v * .62), tuple(v * .85), tuple(v * 1.02 + w * .4), tuple(v * 1.06 + w * 1.5)])
    for c, l in zip(('#8CCB45', '#B7DE62'), ls): strands('p', l, .05, M(c, .45, .3), .28)
    pose(0, 0, 0)

def folded(c, w, d, h, z, stripe):   # a towel folded in three, its round fold towards us
    m = bump(M(c, .95, 0, .2), 55, .9, .035); out = []
    for i in range(3): out.append(box('t', (0, 0, z + h * (i + .5) / 3), (w - .02 * i, d - .02 * i, h / 3 * 1.06), m, bevel=h / 6.4)); out[-1].modifiers['b'].segments = 6
    b = box('s', (w * .28, 0, z + h / 2), (.16, d + .02, h * 1.05), bump(M(stripe, .9, 0, .2), 55, .9, .03), bevel=h / 7); b.modifiers['b'].segments = 6; return out + [b]
@icon
def towel(): folded('#6CC5F5', 2.0, 1.4, .56, 0, '#FFFDF8'); group(folded('#FF9CC4', 1.8, 1.28, .52, .57, '#FFFDF8'), (0, 0, 0), (0, 0, 4)); folded('#FFF1DC', 1.62, 1.15, .46, 1.1, '#FFC46B'); pose(8, 0, 32)

@icon
def water():   # a bunny's bottle: it hangs with the spout down
    g = mat('gl', srgb('#BFE8FF'), .05, coat=1, alpha=.38); lathe('g', [(0, 1.05), (.3, 1.04), (.5, .9), (.52, .7), (.5, .3), (.52, -.1), (.5, -.5), (.4, -.62), (0, -.62)], g, smooth_=6)
    lathe('w', [(0, .52), (.44, .52), (.45, .3), (.46, -.1), (.45, -.5), (.36, -.58), (0, -.58)], M('#3FB2F5', .1, 1, .1), smooth_=3); lathe('c', [(0, -1.0), (.3, -.99), (.52, -.9), (.55, -.8), (.55, -.52), (.5, -.48), (0, -.48)], M('#FF5C94', .25, 1), smooth_=3)
    pipe('s', [(0, 0, -.95), (0, 0, -1.2), (-.08, 0, -1.42), (-.36, 0, -1.66)], .1, metal('#D5DCEC', .14), 7); ball('b', (-.37, 0, -1.67), .085, metal('#EEF2FA', .08)); ball('d', (-.42, 0, -1.9), (.07, .07, .1), M('#3FB2F5', .05, 1))
    for i in range(3): box('m', (-.2, -.50, -.25 + i * .28), (.2, .03, .035), M('#FFFFFF', .4), bevel=.01)
    for x, r in ((-.18, .05), (.14, .07), (.02, .04)): ball('u', (x, -.44, .3 + r * 3), r, M('#DDF4FF', .1, 1))
    put(puff('e', heart_pts(.2), .06, M('#FFFDF8', .3, .8)), (.18, -.50, -.02)); pose(0, -10, 0)

def weave(name, R0, R1, h, m, rows=7, n=26, z=0):   # wicker: rows of rods in and out
    for i in range(rows):
        u = (i + .5) / rows; R = R0 + (R1 - R0) * u; pts = [((R + .028 * sin(n / 2 * t + pi * i)) * cos(t), (R + .028 * sin(n / 2 * t + pi * i)) * sin(t), z + h * u) for t in [2 * pi * j / 160 for j in range(161)]]; o = pipe(name, pts, h / rows * .56, m[i % len(m)], 1)
@icon
def basket():
    m = (M('#D79A57', .5, .3), M('#C58545', .5, .3)); weave('w', .74, 1.0, .8, m, 6, 26, -.8); ball('i', (0, 0, -.72), (.72, .72, .06), M('#A8662F', .8, 0)); lathe('in', [(.68, -.8), (.94, 0)], M('#8A5128', .9, 0), smooth_=0)
    for k in (0, .5): pipe('r', [((1.02 + .04 * cos(9 * t + k * 6.283)) * cos(t), (1.02 + .04 * cos(9 * t + k * 6.283)) * sin(t), .03 + .045 * sin(9 * t + k * 6.283)) for t in [2 * pi * j / 120 for j in range(121)]], .062, m[int(k * 2)], 1)
    for k in (0, .5): pipe('h', [((1.0 + .035 * cos(8 * t + k * 6.283)) * cos(t), .045 * sin(8 * t + k * 6.283), 1.0 * sin(t) * 1.02) for t in [pi * j / 60 for j in range(61)]], .056, m[int(k * 2)], 1)
    c = M('#FF8DB8', .8, 0, .2); ball('cl', (0, 0, -.12), (.9, .9, .24), bump(c, 9, .5, .06)); bow('b', M('#FF5C94', .3, .8), .42, (0, -1.08, -.06)); pose(8, 0, -24)

def tennis():
    m = bump(M('#D3EC3A', .8, .1, .1), 70, .7, .02); ball('b', (0, 0, 0), 1, m, 64); pipe('s', [(1.0 * (.72 * cos(t) + .28 * cos(3 * t)), 1.0 * (.72 * sin(t) - .28 * sin(3 * t)), .898 * sin(2 * t)) for t in [2 * pi * i / 120 for i in range(121)]], .045, M('#FFFFFF', .6, .1), 1); pose(38, 24, 28)
ICONS['ball'] = tennis
@icon
def bone():
    m = M('#FFEBCB', .3, .7, .2); o = [cyl('c', (0, 0, 0), .27, 1.7, m, rot=(0, pi / 2, 0), bevel=0)] + [ball('b', (k * .92, 0, q * .27), .34, m) for k in (-1, 1) for q in (-1, 1)]; melt('b', o, m, .035, 14); pose(0, -36, -14)
@icon
def stick():
    m = bump(grad([(0, '#8A5A34'), (.35, '#A8703F'), (.6, '#8F5E38'), (1, '#B57D48')], -1.2, 1.2, 0, .7, .1, .05, .5), 16, .7, .05); pipe('s', [(-1.2, 0, -.05), (-.6, 0, .04), (0, 0, -.03), (.6, 0, .06), (1.2, 0, 0)], [.15, .17, .16, .18, .15], m, 8); pipe('t', [(.25, -.02, .02), (.5, -.05, .3), (.62, -.05, .56)], [.12, .09, .07], m, 6)
    e = M('#F0CD94', .7, 0); ball('e', (-1.21, 0, -.05), (.05, .13, .13), e); ball('e', (1.21, 0, 0), (.05, .13, .13), e); put(ball('e', (0, 0, 0), (.065, .065, .03), e), (.625, -.05, .57), (0, 12, 0))
    for r, s, l in ((-28, 1, (.6, -.12, .5)), (52, .85, (.64, -.12, .46))): put(leaf('l', .34, .62, M('#6CC64C', .35, .6), .2, .15, .03), l, (0, r, 0), s)
    pose(0, -30, -10)
@icon
def frisbee():
    a, b, c = M('#FF7A3C', .2, 1), M('#FFE04A', .2, 1), M('#FFFDF8', .25, 1); lathe('f', [(0, .16), (.55, .16), (.82, .14), (1.0, .06), (1.06, -.08), (1.0, -.14), (.95, -.06), (.85, .03), (0, .06)], a, 96, 5); ring('r', .72, .045, b, (0, 0, .155), (0, 0, 0), (1, 1, .5)); lathe('m', [(0, .2), (.42, .19), (.5, .15)], c, 96, 3)
    put(puff('s', STAR(.33), .07, b, k=1.8), (0, 0, .2), (-90, 0, 0)); pose(56, -16, 0)
@icon
def sock():
    p = melt('s', [cyl('l', (.18, 0, .4), .4, 1.25, None, r2=.44), ball('h', (.16, 0, -.38), (.46, .42, .46), None), ball('f', (-.3, 0, -.55), (.6, .38, .34), None), ball('t', (-.68, 0, -.55), (.36, .36, .31), None)], None, .035, 14)
    S = [srgb(c) for c in ('#FF7DB2', '#FFFDF8', '#FFD23F')]
    def col(co):
        if hypot(co.x + .92, co.z + .5) < .42 or hypot(co.x - .56, co.z + .62) < .42: return S[2]
        t = co.z if co.z > -.1 else -.1 - (.18 - co.x) * .8; return S[int((t + 5) / .21) % 2]
    s = p.modifiers.new('u', 'SUBSURF'); s.levels = 1; apply(p); paint(p, col); k = skin_mat('sk'); bump(k, 50, .5, .02); k.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value = .1; p.data.materials.clear(); p.data.materials.append(k)
    lathe('c', [(0, .92), (.45, .92), (.5, 1.0), (.5, 1.2), (.46, 1.27), (.36, 1.25), (.32, 1.1), (0, 1.1)], bump(soft('#FFD23F'), 40, .5), smooth_=4).location.x = .18; pose(0, 0, 20)

# ================= food =================
@icon
def hay():   # a small sheaf, tied
    k = random.Random(3); ls = [[] for _ in HAY]
    for i in range(420):
        a, q = k.random() * 6.283, k.random() ** .5; f, g = k.uniform(.7, 1.15), k.uniform(.6, 1); x, y = q * cos(a), q * sin(a); j = lambda: k.uniform(-.05, .05)
        ls[i % 4].append([(x * .62 * g + j(), y * .5 * g, -1.0 * g - .05), (x * .42 + j(), y * .36, -.5), (x * .27, y * .25, -.08), (x * .44 + j(), y * .38, .45), (x * .85 * f + j(), y * .6 * f, 1.12 * f)])
    for c, l in zip(HAY, ls): strands('h', l, .03, soft(c), .5)
    put(ring('r', .27, .075, M('#FF5C94', .3, .8)), (0, 0, -.08), (0, 0, 0), (1.08, 1, 1.5)); bow('b', M('#FF5C94', .3, .8), .42, (0, -.36, -.08)); pose(0, 20, 0)

@icon
def clover():
    def head():
        for i in range(3): group(made(leaflet, '#4FA83A'), (0, 0, 0), (0, i * 120, 0))
    head(); pipe('s', [(0, .05, 0), (.06, .05, -.6), (-.06, .05, -1.25)], [.055, .06, .075], M('#6CB84A', .4, .5))
    m = M('#FF9CCB', .5, .3); c = (.78, .1, -.72)
    for i in range(46):
        v = fib(46, i); o = ball('p', Vector(c) + v * .2, (.06, .06, .13), M(('#FF9CCB', '#FFC3DF', '#F57FB8')[i % 3], .5, .3), 10); o.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()
    pipe('t', [(.76, .1, -.86), (.5, .1, -1.1), (-.03, .06, -1.2)], .045, M('#6CB84A', .4, .5)); pose(-4, 0, -12)
def leaflet(c):   # its point in the middle, two lobes outwards
    puff('l', [(x * .98, z + .56) for x, z in heart_pts(.52)], .13, M(c, .3, .7), c=(0, .62), k=2.2)
    pipe('v', [(-.29, -.108, .50), (-.17, -.132, .66), (0, -.138, .73), (.17, -.132, .66), (.29, -.108, .50)], [.01, .036, .045, .036, .01], M('#BDEB8E', .5, .2), 5)

def apple_(c=((0, '#D81E36'), (.55, '#F0344A'), (.85, '#FF5A52'), (1, '#FFB050'))):
    lathe('a', [(0, -.72), (.12, -.80), (.36, -.86), (.68, -.62), (.90, -.1), (.92, .3), (.72, .66), (.40, .74), (.16, .62), (0, .48)], grad(c, -.86, .8, 2, .18, 1, .1), 72, 7, lambda a, z: 1 + .035 * cos(5 * a) * (abs(z) / .8) ** 2)
    pipe('s', [(0, 0, .48), (.03, 0, .8), (.13, 0, 1.08)], [.05, .05, .075], M('#7A4B2A', .6, .1)); put(leaf('l', .42, .74, M('#5DB843', .28, .8), .25, .2, .035), (.05, -.02, .78), (10, 58, 0))
@icon
def apple(): apple_(); pose(6, 8, 0)

@icon
def strawberry():
    P = [(0, -1.02), (.16, -.96), (.42, -.66), (.68, -.18), (.80, .24), (.70, .58), (.40, .74), (0, .72)]; lathe('b', P, grad([(0, '#E4213C'), (.7, '#F93E4E'), (1, '#FF6A5E')], -1, .75, 2, .2, 1, .12), 72, 8); sp = [(q[1], q[0]) for q in spline(P, 8)]; s = M('#FFE27A', .4, .6)
    zs, rs = [q[0] for q in sp][:-6], [q[1] for q in sp][:-6]
    for i in range(80):
        z = -.93 + 1.5 * ((i + .5) / 80) ** .72; a = i * 2.39996; r = float(np.interp(z, zs, rs)); r2 = float(np.interp(z + .02, zs, rs)); n = Vector((cos(a), sin(a), -(r2 - r) / .02)).normalized(); o = ball('s', Vector((r * cos(a), r * sin(a), z)) + n * .004, (.032, .02, .055), s, 10); o.rotation_euler = (-n).to_track_quat('Y', 'Z').to_euler()
    for i in range(8): put(leaf('l', .32, .62, M(('#4FA83A', '#6CC64C')[i % 2], .35, .6), .35, .15, .04), (0, 0, .70), (72 if i % 2 else 62, 0, i * 45), 1)
    pipe('t', [(0, 0, .7), (.02, 0, .92), (.12, 0, 1.14)], [.06, .05, .065], M('#5DB843', .4, .5)); pose(8, 22, 0)

@icon
def lettuce():   # a loose head: ruffled leaves round a pale heart
    for k, (n, t, s, c) in enumerate(((6, 66, 1.15, '#4FAE36'), (6, 46, 1.1, '#74C746'), (5, 28, .98, '#9ADB5C'), (4, 12, .8, '#CBEF92'))):
        for i in range(n): a = 360 / n * i + k * 27; o = put(frilly(c, 1.15, 1.1, -.55, k * 9 + i), (.12 * sin(rad(a)), -.12 * cos(rad(a)), -.5 + .05 * k), (t, 0, a), s)
    ball('c', (0, 0, -.42), (.3, .3, .22), M('#F1F8D2', .4, .4)); pose(16, 0, 0)

@icon
def parsley():   # flat leaves, cut like little hands
    st = M('#8ACB55', .4, .5); L = ((0, .62, .78, 0, '#5CBF46'), (-.52, .30, .68, -44, '#4AAE3A'), (.52, .30, .68, 44, '#42A437'), (-.46, -.34, .56, -74, '#3C9A33'), (.46, -.30, .56, 74, '#4FB03E'))
    pipe('s', [(.06, .05, -1.15), (.0, .05, -.4), (0, .05, .5)], [.06, .05, .035], st)
    for i, (x, z, r, t, c) in enumerate(L):
        if x: pipe('b', [(0, .05, z - .55), (x * .5, .05, z - .28), (x * .9, .03, z - .05)], [.045, .035, .025], st)
        g = M(c, .34, .7); o = []
        for a, q in ((0, 1), (-58, .8), (58, .8)): p = corners([(-.10, 0), (-.46, .30, .07), (-.34, .46, .05), (-.44, .74, .07), (-.17, .82, .05), (0, 1.12, .09), (.17, .82, .05), (.44, .74, .07), (.34, .46, .05), (.46, .30, .07), (.10, 0)], .05); l = puff('l', [(u * q * r, w * q * r) for u, w in p], .09, g, c=(0, .5 * q * r), k=2.4); o += [put(l, (0, -.03 * q, 0), (0, a, 0)), put(pipe('v', [(0, -.105, .1 * r), (0, -.125, .5 * q * r), (0, -.085, .85 * q * r)], [.018, .015, .006], M('#B4E886', .5, .2)), (0, -.03 * q, 0), (0, a, 0))]
        group(o, (x, -.04 * i, z - .2 * r), (0, t, 0), 1)
    pose(-4, 8, -10)

@icon
def basil():   # broad shiny leaves
    st = M('#8CCB5A', .4, .5); pipe('s', [(.08, .05, -.95), (.02, .02, -.4), (0, 0, .3)], [.07, .055, .045], st)
    def big(w, l, c, loc, rot): g = M(c, .2, 1); group([leaf('l', w, l, g, .32, -.22, .07, None, .72), pipe('v', [(0, -.035 - .32 * l * u * u, l * u * (1 - .04 * u)) for u in (.02, .3, .6, .92)], [.035, .028, .02, .006], M('#A9E07A', .4, .5))], loc, rot)
    big(.74, 1.02, '#3FA035', (-.05, .1, -.3), (6, -66, 0)); big(.74, 1.02, '#379630', (.05, .1, -.3), (6, 66, 0)); big(.76, 1.05, '#4FB53E', (-.03, 0, .05), (8, -36, 0)); big(.76, 1.05, '#46AB38', (.03, 0, .1), (8, 34, 0)); big(.62, .86, '#6CCB4E', (0, -.12, .22), (4, 0, 0)); pose(4, 0, 0)

@icon
def mint():   # pairs of toothed, wrinkled leaves
    st = M('#5BA87A', .4, .5); pipe('s', [(.05, 0, -1.0), (.03, 0, -.3), (0, 0, .75)], [.065, .055, .04], st); teeth = lambda u: 1 + .13 * (1 - (u * 8.5) % 1)
    def one(w, l, c, loc, rot):
        g = M(c, .42, .4); o = [leaf('l', w, l, g, .25, .16, .05, teeth, .8, 68)]; v = M('#A6F0C4', .5, .2); y = lambda u, q=0: -.25 * l * u * u - .16 * w * abs(q) ** 1.5 * sin(pi * u) - .035
        o.append(pipe('v', [(0, y(u), l * u * (1 - .03 * u)) for u in (.02, .3, .6, .92)], [.026, .022, .016, .005], v))
        for u in (.22, .4, .58):
            for q in (-1, 1): o.append(pipe('v', [(0, y(u), l * u), (q * w * .32, y(u + .14, .66), l * (u + .13))], [.014, .006], v, 3))
        group(o, loc, rot)
    for z, s, t, c in ((-.55, .98, 72, '#2FA56B'), (.0, .86, 56, '#3DBB7B'), (.48, .62, 40, '#57D094')):
        for q in (-1, 1): one(.70 * s, 1.0 * s, c, (0, .05 - z * .1, z), (6, q * t, 0))
    one(.4, .6, '#7BE3AE', (0, -.06, .66), (4, 0, 0)); pose(4, 0, 0)

@icon
def dandelion():
    c = (.12, -.05, .52); st = M('#8CC65A', .4, .5); pipe('s', [(-.1, 0, -1.2), (.02, 0, -.5), (.12, 0, .4)], [.075, .065, .06], st); ls = [[], [], []]; k = random.Random(2)
    for i in range(330):
        v = fib(420, i); v = Vector((v.x, v.y, v.z)); r = .72 * k.uniform(.88, 1.05); u = (v + Vector((0, 0, .12))).normalized(); ls[i % 3].append([tuple(Vector(c) + u * .15), tuple(Vector(c) + u * r * .62 + Vector((0, 0, .04))), tuple(Vector(c) + Vector((u.x * r, u.y * r, u.z * r * .66)))])
    for q, l in zip(('#FFD02E', '#FFE148', '#FFEE7A'), ls): strands('p', l, .05, M(q, .5, .3), .9)
    for i in range(9): put(leaf('g', .2, .5, st, .3, .1, .03), (.12, -.05, .36), (105, 0, i * 40))
    jag = lambda u: .55 + .75 * ((u * 5.2) % 1) * (.5 + .5 * u)
    for r, s in ((-46, 1), (50, .95)): put(leaf('l', .46, 1.05, M('#4FA83A', .35, .6), .25, .12, .04, jag, .8, 52), (-.08, -.03, -1.12), (6, r, 0), s)
    pose(24, 0, 0)

@icon
def cucumber():
    P = [(0, -1.5), (.2, -1.47), (.38, -1.3), (.45, -.8), (.46, 0), (.45, .62)]; o = lathe('c', P + [(.0, .62)], None, 72, 0, lambda a, z: 1 + .02 * cos(12 * a))
    for c in ('#2F8F35', '#55B34B', '#D8F2A8'): o.data.materials.append(M(c, .25, .9))
    for p in o.data.polygons: a = math.atan2(p.center.y, p.center.x); p.material_index = 2 if p.normal.z > .9 and p.center.z > .5 else 1 if (a * 12 / (2 * pi)) % 1 < .3 else 0
    def cut(h=.02):
        out = [cyl('f', (0, 0, h), .40, .03, M('#DDF5AE', .3, .8), bevel=.012), cyl('f', (0, 0, h + .008), .24, .03, M('#C6EC8C', .3, .8), bevel=.012)]
        for i in range(9): a = 2 * pi * i / 9; q = ball('s', (.16 * cos(a), .16 * sin(a), h + .024), (.06, .024, .012), M('#F6FBD9', .3, .8), 10); q.rotation_euler.z = a; out.append(q)
        return out
    group([o] + cut(.62), (.12, .25, .22), (0, 58, -34)); group([cyl('s', (0, 0, -.05), .45, .16, M('#2F8F35', .25, .9), bevel=.03)] + cut(.025), (-.30, -.75, -.42), (62, -14, 0), 1.05); pose(0, 0, 0)

@icon
def broccoli():
    st = grad([(0, '#D3EDA0'), (.6, '#A9D86A'), (1, '#7CBF4A')], -1.1, .3, 2, .4, .5); o = [lathe('s', [(0, -1.1), (.3, -1.1), (.32, -1.0), (.26, -.5), (.34, .0), (.3, .1), (0, .1)], None, 40, 4)]
    for a, x in ((0, -.55), (0, .55), (90, .4), (90, -.4)): o.append(pipe('b', [(0, 0, -.55), (x * .6 * cos(rad(a)), x * .6 * sin(rad(a)), -.15), (x * cos(rad(a)), x * sin(rad(a)), .3)], [.2, .19, .2], None))
    m = melt('s', o, st, .04, 5); k = random.Random(8); g = [M(c, .6, .2) for c in ('#2F8F35', '#3FA53F', '#57B848')]; pr = [ball(f'q{i}', (0, 0, 0), 1, c, 12) for i, c in enumerate(g)]; pl = []
    for x, y, z, r in ((0, 0, .72, .55), (-.62, -.05, .42, .44), (.62, -.05, .42, .44), (0, -.5, .4, .42), (0, .5, .45, .42), (-.4, -.38, .3, .32), (.42, -.38, .3, .32)):
        ball('c', (x, y, z), r * .9, g[0], 24)
        for i in range(120): v = fib(120, i); pl.append((Vector((x, y, z)) + v * r * .93, .085 * k.uniform(.75, 1.25), (0, 0, 0), k.randrange(3))) if v.z > -.6 else None
    scatter('f', pr, pl); pose(4, 0, 0)

def berry(loc, r, rot=(0, 0, 0)):   # a blueberry with its little crown
    m = grad([(0, '#2C3FB0'), (.5, '#4056CC'), (1, '#6C7EEA')], -1, 1, 2, .35, .5, .05, .25); o = [ball('b', (0, 0, 0), (1, 1, .92), m, 48), ball('d', (0, 0, .88), (.3, .3, .08), M('#232C7A', .7, 0))]
    for i in range(5): a = i * 72; o.append(put(ball('t', (0, 0, 0), (.12, .06, .19), M('#33429E', .5, .3), 14), (.32 * cos(rad(a)), .32 * sin(rad(a)), .93), (28 * sin(rad(a)) * -1, 28 * cos(rad(a)), a + 90)))
    return group(o, loc, rot, r)
@icon
def blueberry():
    berry((-.5, 0, -.25), .56, (38, -18, 0)); berry((.52, .05, -.3), .52, (48, 26, 0)); berry((.02, .1, .48), .54, (30, 6, 0))
    for r, l in ((-52, (.1, .25, .75)), (50, (.18, .25, .75))): put(leaf('l', .5, .85, M('#4FB53E', .28, .8), .2, .2, .04), l, (0, r, 0))
    pose(0, 0, 0)

@icon
def banana():
    def one(off, t, s, c):
        a = [rad(205 + 125 * i / 10) for i in range(11)]; m = grad([(0, '#8A6A2E'), (.05, '#C9C04A'), (.13, c), (.9, c), (.955, '#D9B83A'), (.985, '#6B4A2A')], -1.0, 1.02, 0, .3, .7, .12); R = 1.08
        return group([pipe('b', [(R * cos(q), 0, R * sin(q) + .55) for q in a], [.075, .1, .2, .28, .315, .325, .32, .29, .225, .13, .07], m, 7)], off, t, s)
    one((.02, .24, .20), (0, 14, 8), 1, '#FFD036'); one((0, -.18, -.12), (0, -10, -8), 1, '#FFE14A'); pose(0, 8, -8)

@icon
def pepper():
    f = lambda a, z: 1 + .10 * abs(cos(2 * a + .4)) ** .7 - .05 + .02 * cos(a); lathe('p', [(0, -.98), (.2, -1.02), (.46, -.92), (.66, -.5), (.82, .1), (.86, .42), (.70, .68), (.40, .70), (.18, .56), (0, .5)], M('#F0303E', .14, 1, .1), 96, 8, f)
    g = M('#4FA83A', .35, .7); lathe('c', [(0, .54), (.3, .60), (.32, .64), (.15, .70), (.1, .8), (0, .8)], g, 40, 3, lambda a, z: 1 + .16 * cos(5 * a)); pipe('s', [(0, 0, .6), (.02, 0, .92), (.16, 0, 1.22)], [.13, .1, .13], g); pose(6, 14, 20)

@icon
def raspberry():
    P = spline([(.05, -.95), (.34, -.8), (.62, -.35), (.74, .1), (.66, .45), (.36, .6)], 10); zs = [p[1] for p in P]; rs = [p[0] for p in P]; ball('i', (0, 0, -.15), (.6, .6, .7), M('#B31B4C', .5, .2)); n = 0; z = -.92
    while z < .58:
        r = float(np.interp(z, zs, rs)); q = max(1, round(2 * pi * r / .27))
        for i in range(q): a = 2 * pi * (i + (n % 2) * .5) / q; ball('d', (r * cos(a), r * sin(a), z), .165, M(('#EE2F6A', '#F5447C', '#E0245E')[(i + n) % 3], .16, 1, .2), 18)
        z += .205; n += 1
    ball('t', (0, 0, -.98), .15, M('#EE2F6A', .16, 1, .2), 18)
    for i in range(6): put(leaf('l', .27, .66, M(('#5DB843', '#7CCB4A')[i % 2], .35, .6), .35, .12, .04), (0, 0, .60), (70, 0, i * 60 + 10))
    pipe('s', [(0, 0, .56), (.02, 0, .85), (.12, 0, 1.08)], [.06, .05, .065], M('#6CB84A', .4, .5)); pose(6, 18, 0)

def petal(w, l, c, cup=.5, curl=.25):   # a cupped petal standing on z 0, its hollow towards -y… and its lip rolled out
    vs, fs, A, B = [], [], 14, 12
    for i in range(A + 1):
        u = i / A; r = w / 2 * (.30 + .70 * sin(pi * min(1, u * .62 + .02))) * (1 - max(0, u - .82) ** 2 * 9)
        for j in range(B + 1): v = j / B * 2 - 1; y = cup * w * v * v * .55 + curl * l * max(0, u - .6) ** 2 * 2.2 - .22 * l * sin(pi * u * .9); vs.append((r * v, y, l * u * (1 - .1 * v * v)))
    for i in range(A):
        for j in range(B): a = i * (B + 1) + j; fs.append((a, a + 1, a + B + 2, a + B + 1))
    o = mesh('pt', vs, fs, M(c, .5, .2, .2)); s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = .035; b = o.modifiers.new('b', 'SUBSURF'); b.levels = b.render_levels = 1; return o
@icon
def rose():   # an open rose from above, two petals fallen
    k = 0; ball('c', (0, 0, .25), (.2, .2, .34), M('#E02E68', .5, .2))
    for n, R, t, w, l, c in ((3, .12, -4, .5, .62, '#E93A74'), (4, .22, 8, .66, .68, '#F24F86'), (5, .32, 22, .82, .74, '#FA6A9B'), (6, .42, 40, .95, .8, '#FF85AF'), (7, .5, 60, 1.0, .82, '#FFA0C2')):
        for i in range(n): a = 360 / n * i + k * 31; o = petal(w, l, c); o.location = (R * sin(rad(a)), -R * cos(rad(a)), 0); o.rotation_euler = Euler((rad(t), 0, rad(a)), 'XYZ')
        k += 1
    for i in range(3): put(leaf('l', .5, .8, M('#4FA83A', .3, .7), .2, .2, .04), (0, 0, -.12), (84, 0, (-52, 48, 180)[i]), 1.75)
    pose(32, 0, 0)

@icon
def chocolate():
    c = M('#7A4426', .25, .8, .1); box('b', (0, 0, 0), (1.5, .26, 2.0), c, bevel=.05)
    for i in range(3):
        for j in range(4): box('s', (-.49 + i * .49, -.15, .74 - j * .49), (.43, .16, .43), M('#8C5130', .22, .9, .1), bevel=.07); box('s', (-.49 + i * .49, -.24, .74 - j * .49), (.26, .02, .26), M('#9C5E3A', .25, .9), bevel=.01)
    f = metal('#F3D27A', .28); box('f', (0, 0, -.52), (1.6, .60, 1.12), f, bevel=.06); w = M('#FF5C94', .3, .8); box('w', (0, 0, -.62), (1.64, .66, 1.0), w, bevel=.07); put(puff('h', heart_pts(.3), .08, M('#FFFDF8', .3, .8)), (0, -.34, -.6))
    for i in range(9): put(ball('z', (0, 0, 0), (.1, .32, .1), f, 12), (-.72 + i * .18, 0, .03))
    pose(0, 18, -20)

@icon
def bread():
    p = corners([(-.72, -.9), (.72, -.9), (.74, .1), (1.0, .42), (.72, .95), (-.72, .95), (-1.0, .42), (-.74, .1)], .28); slab('c', p, .5, M('#C9793A', .5, .3), .1); i = [(x * .87, (z - .02) * .87 + .02) for x, z in p]; put(slab('i', i, .5, bump(M('#FFE3AE', .8, 0, .15), 11, .5, .05), .06), (0, -.04, 0)); pose(-4, 0, -26)

@icon
def avocado():
    p = [(x * (1 - .30 * max(0, z) ** 1.2), z * 1.12) for x, z in oval(.80, 1.0, 90, 0, -.08)]; o = puff('s', p, .16, M('#2F5D2B', .45, .4), k=4, back=3.6, c=(0, -.2)); bump(o.data.materials[0], 22, .35, .04)
    sc = lambda f: [(x * f, (z + .1) * f - .1) for x, z in p]
    put(slab('f', sc(.90), .10, M('#9CCB4A', .35, .6), .04), (0, -.17, 0)); put(slab('f', sc(.80), .10, M('#E6EE8E', .35, .7), .04), (0, -.20, 0)); ball('h', (0, -.22, -.34), (.39, .06, .39), M('#C9C964', .5, .2)); ball('p', (0, -.26, -.34), (.34, .27, .34), M('#A5622F', .18, 1)); pose(0, 14, -20)

@icon
def onion():
    o = lathe('o', [(0, -.80), (.2, -.80), (.62, -.60), (.90, -.12), (.80, .32), (.44, .62), (.2, .86), (.13, 1.12), (.17, 1.28), (.05, 1.24), (0, 1.1)], None, 96, 8)
    def col(co): a = math.atan2(co.y, co.x); s = .5 + .5 * sin(a * 17 + sin(co.z * 3) * .4); c = mix(srgb('#E8A046'), srgb('#D07F2C'), sstep(.55, .95, s)); return mix(mix(c, srgb('#F9D59A'), sstep(.3, 1.1, co.z) * .6), srgb('#F7D9A8'), sstep(-.6, -.82, co.z))
    s = skin_mat('sk'); b = s.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .22; b.inputs['Coat Weight'].default_value = .9; b.inputs['Coat Roughness'].default_value = .12; paint(o, col); o.data.materials.append(s)
    k = random.Random(1); strands('r', [[(.1 * cos(a), .1 * sin(a), -.76), (.2 * cos(a), .2 * sin(a), -.94), ((.2 + q) * cos(a), (.2 + q) * sin(a), -1.04 - k.random() * .08)] for a, q in ((i * .45, k.uniform(-.05, .16)) for i in range(14))], .026, soft('#E8D3A6'), .4); pose(4, 10, 0)

@icon
def potato():
    o = blob('p', [((0, 0, 0), (.95, .66, .68)), ((.46, 0, .12), (.55, .5, .52)), ((-.5, 0, -.08), (.5, .5, .5))], res=.06); smooth(o, 8); d = o.modifiers.new('d', 'DISPLACE'); x = bpy.data.textures.new('d', 'CLOUDS'); x.noise_scale = .5; d.texture = x; d.strength = .16; o.data.materials.append(bump(grad([(0, '#C98F50'), (.5, '#DDAA68'), (1, '#EBC185')], -.8, .8, 2, .6, .15, .08, .5), 26, .4, .03)); apply(o)
    for x, z in ((-.62, .2), (-.12, .32), (.42, -.12), (.72, .34), (-.3, -.28), (.1, 0), (-.85, -.12)):
        h, p, n, _ = o.ray_cast(Vector((x, -4, z)), Vector((0, 1, 0)))
        if h: e = ball('e', p + n * .004, (.085, .035, .02), M('#9C6430', .7, 0), 14); e.rotation_euler = n.to_track_quat('Z', 'Y').to_euler()
    pose(0, -18, -10)

@icon
def cookie():
    k = random.Random(6); p = [(x * (1 + .025 * sin(7 * i / 60 * 6.283) + .02 * sin(4 * i / 60 * 6.283 + 1)), z) for i, (x, z) in enumerate(oval(1, 1, 60))]; o = puff('c', p, .27, bump(grad([(0, '#D8944A'), (.5, '#E9AE62'), (1, '#F2C27C')], -1, 1, 2, .6, .15, .1, .4), 14, .6, .05), k=3.4, back=.6)
    for x, z, s in ((-.45, .42, .17), (.2, .62, .13), (.55, .15, .18), (-.05, .08, .19), (-.6, -.18, .14), (-.2, -.52, .17), (.38, -.42, .15), (.72, -.3, .1), (-.18, .72, .1), (.08, -.82, .1)): put(ball('h', (0, 0, 0), (s, .12, s * .9), M('#6B3A20', .18, 1, .05), 20), (x, -.25 + .05 * (x * x + z * z), z), (0, k.random() * 90, 0))
    pose(-4, 0, -22)

@icon
def pizza():
    T = corners([(-.86, .62), (.86, .62), (0, -1.15, .12)], .1); put(slab('d', T, .20, M('#E9AE62', .55, .2), .06), (0, .03, 0)); ch = corners([(-.78, .62), (.78, .62), (.36, -.2, .3), (.24, -.62, .1), (.06, -.98, .1), (-.14, -.7, .1), (-.4, -.18, .3)], .12); put(slab('c', ch, .14, M('#FFD75A', .25, .9, .15), .06), (0, -.10, 0))
    pipe('k', [(-.95, 0, .60), (-.5, -.02, .74), (0, -.02, .78), (.5, -.02, .74), (.95, 0, .60)], [.17, .2, .205, .2, .17], bump(grad([(0, '#C97A38'), (1, '#EDB163')], .4, 1.0, 2, .5, .3), 10, .5, .04), 6)
    for x, z, r in ((-.34, .32, .2), (.34, .26, .21), (-.02, -.2, .19)): put(slab('p', oval(r, r, 40), .08, M('#D9372F', .3, .8), .03), (x, -.18, z)); [ball('f', (x + a, -.225, z + b), (.03, .012, .03), M('#F5796A', .4, .4), 10) for a, b in ((-.07, .05), (.07, .02), (-.01, -.08))]
    for x, z, r in ((.02, .48, 70), (.16, -.02, -20), (-.12, -.55, 30)): put(puff('b', corners([(0, -.17), (.09, 0), (0, .17), (-.09, 0)], .09), .04, M('#4FA83A', .3, .7)), (x, -.2, z), (0, r, 0))
    pose(-6, 14, -18)

# ================= Tali's row =================
@icon
def joke():   # the laughing mask of the theatre
    m = M('#FFDA45', .22, 1); p = corners([(-.95, .92), (0, .78), (.95, .92), (.92, .1), (.6, -.72), (0, -1.1), (-.6, -.72), (-.92, .1)], .32); puff('m', p, .42, m, k=2.8, back=.3, c=(0, 0)); d = M('#6B2A3F', .5, .2, 0)
    for k in (-1, 1):
        pipe('e', [(k * .60, -.375, .22), (k * .54, -.42, .40), (k * .38, -.445, .47), (k * .22, -.45, .40), (k * .17, -.45, .24)], [.05, .085, .095, .085, .05], d); pipe('b', [(k * .66, -.33, .66), (k * .42, -.40, .76), (k * .20, -.41, .68)], [.03, .055, .035], M('#E8922A', .3, .8)); ball('c', (k * .60, -.36, -.06), (.17, .07, .12), M('#FF7C6B', .5, .3))
    g = corners([(-.62, -.10, .1), (0, -.22, .4), (.62, -.10, .1), (.42, -.66, .3), (0, -.82, .3), (-.42, -.66, .3)], .2); put(slab('g', g, .16, d, .05), (0, -.38, 0)); put(slab('t', corners([(-.48, -.14, .06), (0, -.24, .4), (.48, -.14, .06), (.40, -.32, .06), (0, -.40, .4), (-.40, -.32, .06)], .1), .1, M('#FFFDF8', .2, .9), .04), (0, -.43, 0)); put(ball('to', (0, 0, 0), (.26, .06, .14), M('#FF7C9C', .25, .9)), (0, -.44, -.66))
    pose(0, 10, -16)

@icon
def twist():   # a tongue-twister: a grin and a cheeky tongue
    l = M('#F2405A', .18, 1); d = M('#5A1730', .6, .2, 0); up = corners([(-1.1, .42, .16), (0, .30, .5), (1.1, .42, .16), (.72, -.42, .5), (0, -.68, .5), (-.72, -.42, .5)], .3); slab('d', up, .2, d, .06); p = even(up, 60); pipe('l', [(x, -.04, z) for x, z in p] + [(p[0][0], -.04, p[0][1])], .155, l, 3)
    put(slab('t', corners([(-.88, .32, .08), (0, .22, .5), (.88, .32, .08), (.74, .02, .08), (0, -.06, .5), (-.74, .02, .08)], .1), .16, M('#FFFDF8', .18, 1), .05), (0, -.1, 0))
    t = M('#FF85A8', .2, 1); melt('to', [ball('a', (0, -.12, -.40), (.44, .16, .26), t), ball('b', (.02, -.34, -.62), (.45, .18, .32), t), ball('c', (.05, -.42, -.98), (.43, .15, .36), t)], t, .035, 14); pipe('g', [(0, -.335, -.40), (.02, -.53, -.68), (.05, -.565, -.98)], [.02, .035, .012], M('#E85C86', .3, .8)); pose(0, 8, -14)

def print_(c, s, loc, rot, k=1):
    m = M(c, .22, 1); o = [puff('p', corners([(0, .32), (.42, .0), (.5, -.38), (.2, -.48), (0, -.40), (-.2, -.48), (-.5, -.38), (-.42, .0)], .2), .24, m, c=(0, -.1))]
    for x, z, t in ((-.56, .22, -26), (-.21, .55, -8), (.21, .55, 8), (.56, .22, 26)): o.append(put(ball('t', (0, 0, 0), (.165, .16, .23), m), (x, 0, z), (0, t, 0)))
    return group(o, loc, rot, s)
@icon
def together(): print_('#FF8A2A', 1, (-.48, 0, .34), (0, -18, 0)); print_('#5B6BE0', .82, (.55, -.1, -.5), (0, 16, 0)); pose(-6, 0, -10)

@icon
def gift():
    b, r = M('#8F6CF2', .28, .9), M('#FFD640', .25, 1); box('b', (0, 0, -.3), (1.6, 1.6, 1.2), b, bevel=.08); box('l', (0, 0, .4), (1.78, 1.78, .36), M('#A98BFF', .28, .9), bevel=.08)
    for d in ((.36, 1.66, 1.18), (1.66, .36, 1.18)): box('r', (0, 0, -.3), d, r, bevel=.05)
    for d in ((.36, 1.84, .4), (1.84, .36, .4)): box('r', (0, 0, .4), d, r, bevel=.05)
    group([bow('w', r, .82, tails=False)], (0, 0, .86), (-12, 0, 28)); pose(8, 0, -28)

# ================= rewards =================
@icon
def star(): puff('s', STAR(1.05), .46, M('#FFDC3D', .16, 1, .12), k=1.65); pose(-4, 8, -20)
@icon
def trophy():
    g = metal('#FFCF45', .15); lathe('c', [(0, -.12), (.18, -.10), (.45, .08), (.68, .45), (.76, .9), (.80, 1.02), (.74, 1.04), (.66, .9), (.5, .4), (0, .2)], g, smooth_=7); lathe('s', [(0, -.62), (.34, -.62), (.32, -.54), (.12, -.4), (.10, -.25), (.2, -.12), (0, -.1)], g, smooth_=6)
    for k in (-1, 1): pipe('h', [(k * .70, 0, .84), (k * .98, 0, .92), (k * 1.12, 0, .66), (k * .92, 0, .34), (k * .56, 0, .20)], [.06, .075, .08, .075, .055], g, 7)
    box('b', (0, 0, -.82), (.92, .92, .42), M('#7A3FD6', .25, .9), bevel=.08); put(puff('st', STAR(.33), .12, M('#FF5C94', .2, 1), k=1.7), (0, -.66, .52), (8, 0, 0)); pose(4, 0, -14)
def disc(c, R=.8, t=.2): g = metal(c, .18); return [put(cyl('d', (0, 0, 0), R, t, g, seg=72, bevel=.05), (0, 0, 0), (90, 0, 0)), ring('r', R * .9, R * .1, g, (0, -t / 2, 0), (90, 0, 0))]
@icon
def medal():
    for k in (-1, 1): put(slab('r', corners([(-.26, 0), (.26, 0), (.26, 1.3), (-.26, 1.3)], .04), .07, M('#3E8FF0' if k < 0 else '#F5404F', .4, .4), .025), (0, .06 + k * .05, .3), (0, k * 26, 0))
    g = disc('#FFCF45', .82, .22); group(g, (0, -.08, -.32)); put(puff('s', STAR(.5), .16, metal('#FFE88F', .16), k=1.6), (0, -.2, -.34)); pose(0, 0, -18)
@icon
def ribbon(): bow('b', M('#FF5C9C', .24, .9), 1); pose(-4, 0, -16)
@icon
def coin(): disc('#FFCF45', 1, .28); put(puff('h', heart_pts(.55), .16, metal('#FFE58A', .16), c=(0, .05)), (0, -.13, -.02)); pose(0, 0, -32)
@icon
def gem():
    n = 8; T, G, B = .42, .06, -1.0; vs = [(.6 * cos(2 * pi * (i + .5) / n), .6 * sin(2 * pi * (i + .5) / n), T) for i in range(n)] + [(1.05 * cos(2 * pi * i / n), 1.05 * sin(2 * pi * i / n), G) for i in range(n)] + [(0, 0, B)]
    fs = [tuple(range(n))] + [(i, n + i, n + (i + 1) % n) for i in range(n)] + [(i, n + (i + 1) % n, (i + 1) % n) for i in range(n)] + [(n + i, 2 * n, n + (i + 1) % n) for i in range(n)]
    o = mesh('gem', vs, fs, None, False); cs = ('#55DDF5', '#2BB4EA', '#9CF3FC', '#1A8FD8', '#45CBF2', '#C9FAFF')
    for c in cs: o.data.materials.append(M(c, .1, 1, .05))
    for i, p in enumerate(o.data.polygons): p.material_index = 5 if i == 0 else (i * 7 + i // 3) % 5
    b = o.modifiers.new('b', 'BEVEL'); b.width = .025; b.segments = 3; shine((-.52, -.80, .24), .07); pose(9, 0, 10)
@icon
def egg():   # painted for a holiday
    P = [(0, -1.0), (.32, -.95), (.66, -.62), (.80, -.12), (.72, .38), (.44, .86), (.18, 1.05), (0, 1.09)]; lathe('e', P, grad([(0, '#FF8DBE'), (.24, '#FFF4DC'), (.29, '#6CCDF5'), (.44, '#FFF4DC'), (.62, '#FFD23F'), (.77, '#FFF4DC'), (.82, '#B08CFF')], -1, 1.09, 2, .16, 1, .1, hard=True), 96, 12)
    sp = spline(P, 10); R = lambda z: float(np.interp(z, [q[1] for q in sp], [q[0] for q in sp]))
    for i in range(12):
        a = 2 * pi * i / 12; r = R(.03) + .005; ball('d', (r * cos(a), r * sin(a), .10), (.085, .085, .085), M('#FF5C94', .2, 1), 16)

    pipe('z', [((R(z) + .01) * cos(a), (R(z) + .01) * sin(a), z) for a, z in ((2 * pi * i / 28, .46 + (.07 if i % 2 else -.07)) for i in range(57))][:29], .035, M('#FF7A3C', .2, 1), 2); pose(0, 16, 0)
@icon
def key():
    g = metal('#FFCF45', .16); h = [(x, z + .05) for x, z in heart_pts(.56)]; o = pipe('h', [(x, 0, z + .62) for x, z in h] + [(h[0][0], 0, h[0][1] + .62)], .13, g, 1); pipe('s', [(0, 0, .05), (0, 0, -1.25)], .125, g); ring('c', .14, .07, g, (0, 0, -.02))
    for z, l in ((-1.12, .42), (-.80, .32)): pipe('t', [(0, 0, z), (l, 0, z)], .10, g)
    put(puff('j', heart_pts(.33), .13, M('#FF5C94', .15, 1), c=(0, .05)), (0, 0, .67)); pose(0, 38, -14)
@icon
def letter():
    b = M('#FFC4DA', .45, .4); slab('b', rrect(2.1, 1.45, .14), .22, b, .07); put(slab('f', corners([(-1.0, .70, .1), (1.0, .70, .1), (0, -.16, .22)], .1), .09, M('#FFE6EF', .45, .4), .035), (0, -.14, 0))
    for k in (-1, 1): pipe('l', [(k * .95, -.105, -.62), (k * .42, -.115, -.16)], .018, M('#F29DBD', .6, 0))
    put(puff('h', heart_pts(.33), .14, M('#F0407F', .16, 1), c=(0, .05)), (0, -.18, -.08)); pose(-2, 0, -20)
@icon
def map():   # folded in four, a way and a cross
    n = 4; w = .56; y = lambda x: .13 * abs(((x / w + 100) % 2) - 1) - .06; vs, fs = [], []; xs = [-n * w / 2 + i * w for i in range(n + 1)]
    for i, x in enumerate(xs): vs += [(x, .16 * (i % 2), -.82), (x, .16 * (i % 2), .82)]
    for i in range(n): fs.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    o = mesh('m', vs, fs, None, False)
    for c in ('#FFE9B8', '#F7D791'): o.data.materials.append(M(c, .6, .15))
    for i, p in enumerate(o.data.polygons): p.material_index = i % 2
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .06; b = o.modifiers.new('b', 'BEVEL'); b.width = .018; b.segments = 2
    Y = lambda x: float(np.interp(x, xs, [.16 * (i % 2) for i in range(n + 1)])) - .045
    for pts, c, r in (([(-1.0, .1), (-.9, .42), (-.62, .5), (-.46, .3), (-.66, .1)], '#7CCB4A', 0), ([(.1, -.78), (.3, -.36), (.72, -.30), (1.06, -.5), (1.06, -.78)], '#6CC5F5', 0)):
        q = even(corners(pts, .14), 60); cx, cz = np.mean([a for a, _ in q]), np.mean([b for _, b in q]); mesh('a', [(cx + (a - cx) * f, Y(cx + (a - cx) * f) - .006, cz + (b_ - cz) * f) for f in (1, .66, .33) for a, b_ in q] + [(cx, Y(cx) - .006, cz)], [(i * 60 + j, i * 60 + (j + 1) % 60, i * 60 + 60 + (j + 1) % 60, i * 60 + 60 + j) for i in range(2) for j in range(60)] + [(120 + j, 120 + (j + 1) % 60, 180) for j in range(60)], M(c, .6, .1), False)
    for x, z in spline([(-.85, -.55), (-.5, -.28), (-.15, -.38), (.1, .0), (.42, .12)], 2)[:-1]: ball('d', (x, Y(x), z), (.062, .03, .062), M('#E8762A', .4, .5), 14)
    for k in (-1, 1): pipe('x', [(.70 + a * .19, Y(.70 + a * .19) - .03, .40 + a * k * .19) for a in (-1, -.5, 0, .5, 1)], .07, M('#F0303E', .25, .9), 2)
    pose(-6, 0, -16)
@icon
def camera():
    b = M('#6CC5F5', .24, .9); slab('b', rrect(2.1, 1.35, .32), .8, b, .16, voxel=.04, it=4); put(slab('s', rrect(2.13, .42, .1), .82, M('#FFFDF8', .3, .8), .1), (0, 0, -.12)); box('t', (-.1, 0, .72), (.75, .5, .28), b, bevel=.1); put(cyl('sh', (0, 0, 0), .16, .2, M('#FF5C94', .22, 1), bevel=.05), (.72, 0, .74))
    for r, y, h, m in ((.60, -.42, .3, M('#FFFDF8', .25, .9)), (.50, -.52, .3, M('#4A5578', .2, 1))): put(cyl('l', (0, 0, 0), r, h, m, seg=64, bevel=.05), (0, y, -.08), (90, 0, 0))
    ball('g', (0, -.64, -.08), (.38, .12, .38), M('#2A2F6B', .05, 1, 0)); ball('g2', (0, -.70, -.08), (.2, .08, .2), M('#6A5CE8', .05, 1, 0)); shine((-.15, -.76, .08), .06); put(ball('f', (0, 0, 0), (.15, .05, .1), M('#FFE27A', .15, 1)), (.74, -.40, .40)); pose(4, 0, -24)
@icon
def music():
    m = M('#8F6CF2', .18, 1); o = [put(ball('a', (0, 0, 0), (.36, .24, .28), m), (-.62, 0, -.72), (0, -20, 0)), put(ball('b', (0, 0, 0), (.36, .24, .28), m), (.56, 0, -.52), (0, -20, 0)), pipe('s', [(-.36, 0, -.66), (-.36, 0, .74)], .1, m), pipe('s', [(.82, 0, -.46), (.82, 0, .94)], .1, m), slab('t', [(-.46, .46), (.92, .68), (.92, 1.08), (-.46, .86)], .24, m, .05)]; melt('n', o, m, .03, 7); pose(0, 4, -20)
@icon
def clover4():
    for i in range(4): group(made(leaflet, ('#4FB03A', '#5CBF42')[i % 2]), (0, 0, 0), (0, 45 + i * 90, 0))
    pipe('s', [(0, .06, 0), (.12, .06, -.7), (.42, .06, -1.35)], [.055, .065, .085], M('#5CB040', .4, .5)); ball('c', (0, -.06, 0), .07, M('#C4EE96', .5, .2)); shine((-.5, -.17, .74), .035); pose(-4, 0, -12)
@icon
def snowflake():
    m = M('#6FCBFA', .14, 1, .2); o = []
    for i in range(6):
        a = i * 60; g = [pipe('a', [(0, 0, 0), (0, 0, 1.02)], .085, m)] + [pipe('b', [(0, 0, z), (k * l, 0, z + l * .75)], .068, m) for z, l in ((.36, .26), (.62, .24)) for k in (-1, 1)]
        for q in g: q.rotation_euler.y = rad(a)
        o += g
    melt('s', o, m, .025, 4); ball('c', (0, -.08, 0), (.16, .08, .16), M('#D6F3FF', .1, 1, .2))
    for i in range(6): a = i * pi / 3; ball('t', (1.02 * sin(a), -.02, 1.02 * cos(a)), .11, M('#BDEBFF', .1, 1, .2), 20)
    pose(-4, 8, -20)
@icon
def flower():
    for i in range(6): put(puff('p', [(x, z + .62) for x, z in oval(.40, .46)], .17, grad([(0, '#F0407F'), (.35, '#FF7DB2'), (1, '#FFA3C9')], .1, 1.1, 2, .3, .7, .15), c=(0, .6)), (0, 0, 0), (-8, i * 60, 0))
    ball('c', (0, -.10, 0), (.34, .2, .34), bump(M('#FFC82E', .4, .5), 26, .4, .03)); pose(-6, 0, -20)
@icon
def butterfly():
    for k in (-1, 1):
        g = []
        for pts, c, c2, q, h in (([(.04, .08), (.32, .82, .3), (1.05, 1.0, .35), (1.16, .30, .3), (.5, -.02, .2)], '#FF7A3C', '#FFC93A', (.74, .56), .12), ([(.04, -.02), (.62, -.06, .25), (.98, -.42, .3), (.66, -.96, .3), (.22, -.66, .2)], '#FF5C94', '#FFB3D1', (.58, -.46), .11)):
            p = [(k * x, z) for x, z in corners(pts, .1)]; g.append(puff('w', p, h, M(c, .22, .9), c=(k * q[0], q[1]), k=2.6)); s = [(k * q[0] + (x - k * q[0]) * .5, q[1] + (z - q[1]) * .5) for x, z in p]; g.append(put(puff('i', s, .06, M(c2, .25, .9), c=(k * q[0], q[1])), (0, -h * .82, 0)))
        group(g, (0, 0, 0), (0, 0, k * -16))
        pipe('a', [(k * .03, -.05, .5), (k * .12, -.08, .82), (k * .32, -.08, 1.0)], .026, M('#5A2A5F', .3, .8)); ball('t', (k * .33, -.08, 1.01), .055, M('#5A2A5F', .3, .8), 14)
    b = M('#6B3A78', .22, 1); ball('b', (0, -.06, -.12), (.11, .11, .48), b); ball('h', (0, -.08, .46), .15, b); pose(-4, 14, -14)

@icon
def tick(): slab('t', corners([(-1.0, -.02, .18), (-.70, .30, .18), (-.28, -.12, .06), (.70, .86, .18), (1.02, .54, .18), (-.28, -.78, .2)], .16), .46, M('#3CC45E', .2, 1), .16, voxel=.03, it=5); pose(0, 0, -16)
@icon
def lock():
    slab('b', rrect(1.6, 1.3, .32), .74, M('#FFD640', .2, 1), .18, voxel=.035, it=4); pipe('s', [(-.48, 0, .4), (-.48, 0, .98), (-.30, 0, 1.32), (0, 0, 1.44), (.30, 0, 1.32), (.48, 0, .98), (.48, 0, .4)], .13, metal('#C9D2E6', .18), 8); d = M('#8A4B1E', .4, .3, 0); put(puff('h', heart_pts(.3), .07, d), (0, -.36, -.02)); pose(4, 0, -22)
@icon
def plus(): slab('p', corners([(-.18, .85), (-.18, .18), (-.85, .18), (-.85, -.18), (-.18, -.18), (-.18, -.85), (.18, -.85), (.18, -.18), (.85, -.18), (.85, .18), (.18, .18), (.18, .85)], .05), .5, M('#FF5FA2', .2, 1), .16, grow=True); pose(0, 0, -18)

# ================= signs and places =================
@icon
def hand():   # a white glove that points up
    w = M('#F3EDF9', .45, .35, .1, emit=None); f = lambda n, l: melt(n, [ball('a', p, r, w) for p, r in l], w, .03, 5)
    melt('h', [ball('p', (.10, .04, -.34), (.66, .34, .56), w), pipe('f', [(-.32, 0, -.3), (-.32, -.02, .4), (-.32, 0, 1.0)], [.27, .25, .24], w), ball('t', (-.32, 0, 1.0), .24, w)], w, .03, 6)
    for x, z in ((.10, .10), (.44, .02), (.74, -.14)): f('k', [((x, -.18, z - .04), (.195, .25, .24)), ((x - .01, -.28, z - .28), (.185, .18, .22))])
    melt('th', [pipe('t', [(-.48, -.12, -.52), (-.36, -.36, -.42), (-.06, -.50, -.40), (.20, -.52, -.42)], [.22, .22, .205, .19], w), ball('e', (.22, -.52, -.42), .195, w)], w, .03, 5)
    put(ring('c', .46, .16, M('#FF6FA8', .28, .9)), (.10, .02, -1.0), (0, 0, 0), (1.12, .85, 1)); pose(0, -12, -8)
@icon
def book():   # a story to read, a golden heart on it
    c = M('#EE3F7F', .3, .8); box('p', (.03, 0, 0), (1.42, .36, 1.86), soft('#FFF3DA'), bevel=.03)
    for y in (-.22, .22): put(slab('c', corners([(-.80, -1.02), (.80, -1.02), (.80, 1.02), (-.80, 1.02)], .12), .11, c, .045), (0, y, 0))
    put(pipe('s', [(0, 0, -.98), (0, 0, .98)], .27, c, 1), (-.72, 0, 0), (0, 0, 0), (.5, 1, 1)); g = metal('#FFD04A', .18)
    for z in (-.66, .66): put(slab('b', corners([(-.80, z - .07), (-.50, z - .07), (-.50, z + .07), (-.80, z + .07)], .03), .05, g, .02), (0, -.285, 0))
    put(puff('h', heart_pts(.44), .13, g, c=(0, .05)), (.14, -.27, .02)); put(slab('r', corners([(-.09, -.35), (0, -.24), (.09, -.35), (.09, .2), (-.09, .2)], .01), .04, M('#6CC5F5', .4, .4), .015), (.42, 0, -1.1)); pose(4, 0, -30)
@icon
def pot():   # upside down: something is hidden under it
    m = bump(M('#C9714A', .65, .1, emit=(srgb('#C9714A'), .05)), 30, .2); lathe('p', [(0, .72), (.52, .72), (.60, .66), (.64, .5), (.80, -.22), (.82, -.28), (.90, -.30), (.94, -.36), (.97, -.78), (.93, -.84), (.84, -.84), (0, -.80)], m, 80, 5); lathe('h', [(0, .725), (.17, .725), (.15, .735), (0, .73)], M('#7A3A22', .9, 0), 32, 0)
    put(ring('l', .735, .028, M('#FFE3C2', .5, .3)), (0, 0, .06)); pose(12, 0, -14)
def carton():   # an open cardboard box
    m, d = bump(M('#DDA765', .75, .05), 40, .15), M('#A8733B', .85, 0); w, h, t = .92, 1.3, .05
    for x, y, a, b in ((0, -w, 2 * w, t), (0, w, 2 * w, t), (-w, 0, t, 2 * w), (w, 0, t, 2 * w)): box('s', (x, y, 0), (a + t, b, h) if b == t else (a, b + t, h), m, bevel=.015)
    box('f', (0, 0, -h / 2 + .03), (2 * w, 2 * w, .05), d, bevel=0); box('i', (0, w - .04, 0), (2 * w - .06, .02, h - .04), d, bevel=0); box('i', (-w + .04, 0, 0), (.02, 2 * w - .06, h - .04), d, bevel=0); box('i', (w - .04, 0, 0), (.02, 2 * w - .06, h - .04), d, bevel=0)
    f = lambda l, loc, rot: group([box('l', (0, l / 2, 0), (1.80, l, .05), m, bevel=.018)], loc, rot)   # the flaps, folded out from the edges
    f(.50, (0, -w, h / 2), (8, 0, 180)); f(.56, (0, w, h / 2), (56, 0, 0)); f(.50, (-w, 0, h / 2), (10, 0, 90)); f(.50, (w, 0, h / 2), (6, 0, -90))
    put(slab('t', oval(.44, .44, 40), .03, M('#FFFDF8', .4, .5), .012), (0, -w - .04, -.12)); put(puff('h', heart_pts(.31), .09, M('#F0407F', .2, 1), c=(0, .04)), (0, -w - .06, -.13)); pose(10, 0, -28)
ICONS['box'] = carton
@icon
def sparkle():
    def one(s, loc): p = corners([(0, 1.15, .16), (.31, .31, .34), (1.05, 0, .16), (.31, -.31, .34), (0, -1.15, .16), (-.31, -.31, .34), (-1.05, 0, .16), (-.31, .31, .34)], .2); return group([puff('s', p, .34, M('#FFDC3D', .12, 1, .12), k=1.6, back=1)], loc, (0, 0, 0), s)
    one(1, (-.18, 0, -.12)); one(.46, (.86, -.1, .84)); pose(-2, 0, -14)
def dust():   # a small soft cloud of dust; puff() is a tool here
    m = M('#F9F6FB', .8, 0, .25, emit=(srgb('#FFF6EE'), .03)); melt('d', [ball('b', (x, y, z), r, m) for x, y, z, r in ((-.72, 0, -.24, .40), (-.34, .05, .20, .50), (.26, 0, .32, .54), (.76, .02, -.08, .44), (.06, -.20, -.22, .54), (-.36, -.22, -.34, .36), (.48, -.24, -.36, .36))], m, .035, 5)
    for x, y, z, r in ((-1.18, -.1, .34, .13), (1.20, -.1, .42, .16), (1.06, -.1, .80, .09)): ball('s', (x, y, z), r, m)
    pose(0, 0, -8)
ICONS['puff'] = dust
@icon
def drop():
    lathe('d', [(0, -.98), (.34, -.92), (.68, -.60), (.78, -.20), (.66, .22), (.40, .66), (.17, 1.02), (.05, 1.24), (0, 1.28)], grad([(0, '#2F86EE'), (.45, '#3FA9F7'), (1, '#8ADBFF')], -1, 1.25, 2, .08, 1, .12), 80, 9); o = shine((-.40, -.66, .06), .1); o.scale = (.07, .03, .17); o.rotation_euler = (rad(-6), rad(14), rad(-30)); shine((-.47, -.60, -.24), .045); pose(0, 10, 0)
@icon
def zzz():
    def z(s, loc, c, t): p = [(-.5, .5), (.5, .5), (.5, .24), (-.10, -.24), (.5, -.24), (.5, -.5), (-.5, -.5), (-.5, -.24), (.10, .24), (-.5, .24)][::-1]; return group([slab('z', corners(p, .03), .34, M(c, .2, 1), .10, grow=True)], loc, (0, t, 0), s)
    z(.50, (-1.10, 0, -.90), '#D9C2FF', -10); z(.78, (-.38, 0, -.14), '#BFA0FF', 6); z(1.12, (.80, 0, .92), '#A07CFA', -4); pose(-2, 0, -14)
@icon
def home():   # a round door, a warm window, a chimney
    w = M('#FFF1D8', .5, .3); box('w', (0, 0, -.42), (1.7, 1.3, 1.1), w, bevel=.10); g = corners([(-.86, .02, .04), (.86, .02, .04), (0, .96, .10)], .06); put(slab('g', g, 1.26, w, .05), (0, 0, 0)); r = M('#FF6B6B', .35, .7)
    for k in (-1, 1): put(box('r', (0, 0, 0), (1.42, 1.62, .17), r, bevel=.075), (k * .54, 0, .54), (0, k * 46, 0))
    pipe('ri', [(0, -.80, 1.03), (0, .80, 1.03)], .12, M('#E94F5C', .35, .7), 1); box('c', (.52, .2, .98), (.30, .30, .62), M('#D98A5B', .6, .2), bevel=.05); box('c', (.52, .2, 1.30), (.40, .40, .13), M('#FFF1D8', .5, .3), bevel=.05)
    d = M('#8F6CF2', .28, .9); put(slab('d', corners([(-.31, -.92, .02), (.31, -.92, .02), (.31, -.12, .31), (-.31, -.12, .31)], .3, 10), .12, M('#6B4AD0', .35, .6), .04), (-.28, -.66, 0)); put(slab('d', corners([(-.24, -.92, .02), (.24, -.92, .02), (.24, -.19, .24), (-.24, -.19, .24)], .24, 10), .12, d, .04), (-.28, -.71, 0)); ball('k', (-.13, -.80, -.55), .05, metal())
    put(slab('n', oval(.25, .25, 40), .10, M('#FFFDF8', .3, .7), .04), (.42, -.66, -.36)); put(slab('n', oval(.18, .18, 40), .10, glow('#FFE58A', .7), .03), (.42, -.70, -.36)); pipe('x', [(.24, -.755, -.36), (.60, -.755, -.36)], .025, M('#FFFDF8', .3, .7), 1); pipe('x', [(.42, -.755, -.54), (.42, -.755, -.18)], .025, M('#FFFDF8', .3, .7), 1)
    put(puff('h', heart_pts(.15), .06, M('#F0407F', .2, 1)), (0, -.65, .42)); lathe('l', [(0, -1.08), (1.15, -1.08), (1.22, -1.02), (1.1, -.93), (0, -.92)], M('#7CCB4A', .6, .2), smooth_=4).scale = (1.02, .92, 1)
    for x, y, q in ((.82, -.72, .20), (1.0, -.45, .16), (-.92, -.66, .19)): ball('b', (x, y, -.86), q, M('#57B843', .5, .3))
    pose(6, 0, -24)
@icon
def world():   # the globe: seas, lands, a little cloud
    m = mat('sea', (1, 1, 1), .22, sub=.08, coat=1); ball('b', (0, 0, 0), 1, None, 96); o = bpy.data.objects['b']; s = o.modifiers.new('u', 'SUBSURF'); s.levels = 1; apply(o); L = [((-.55, -.72, .42), .50), ((-.30, -.86, .10), .26), ((-.18, -.90, -.36), .40), ((.62, -.62, .50), .46), ((.52, -.80, .02), .40), ((.60, -.72, -.32), .26), ((.05, -.45, .92), .30), ((.95, .10, -.35), .4), ((-.95, .15, .2), .4)]; L = [(Vector(v).normalized(), r) for v, r in L]
    def land(co): v = co.normalized(); return max(r - (v - q).length for q, r in L) + noise.noise(v * 3.1) * .16 + noise.noise(v * 7) * .05
    for v in o.data.vertices: v.co *= 1 + .035 * sstep(-.01, .05, land(v.co))
    def col(co): h = land(co); return mix(mix(srgb('#2F9BF2'), srgb('#6FCDFB'), sstep(-.12, -.01, h)), mix(srgb('#7ED957'), srgb('#4DB548'), sstep(.04, .24, h)), sstep(.0, .025, h))
    paint(o, col); k = skin_mat('sk'); b = k.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .26; b.inputs['Coat Weight'].default_value = .9; b.inputs['Coat Roughness'].default_value = .12; o.data.materials.append(k); c = M('#FFFFFF', .5, .3, .2)
    for x, z, q in ((-.78, -.20, 1), (.34, .62, .8)): melt('cl', [ball('c', (x + a * q, -1.02 + .22 * (x * x + z * z), z + e * q), r * q, c) for a, e, r in ((-.17, 0, .11), (0, .05, .16), (.17, .0, .12))], c, .02, 4)
    pose(6, -14, 0)
@icon
def album():   # rings down its back, a star on the cover, a sticker peeping out
    c = M('#4CBFE8', .3, .8); put(slab('b', rrect(1.62, 1.96, .16), .10, M('#2F9CCB', .35, .7), .04), (0, .20, 0)); box('p', (.02, .02, 0), (1.48, .26, 1.84), soft('#FFF8E8'), bevel=.03); put(slab('c', rrect(1.62, 1.96, .16), .11, c, .045), (0, -.17, 0))
    for i in range(6): put(ring('r', .20, .042, metal('#E3E8F4', .18)), (-.76, .01, -.75 + i * .30), (0, 0, 0), (1, 1.2, 1))
    put(slab('l', rrect(1.02, 1.02, .22), .05, M('#FFFDF8', .4, .5), .02), (.12, -.235, .12)); put(puff('s', STAR(.42), .15, M('#FFDC3D', .16, 1), k=1.65), (.12, -.26, .10))
    for i, q in enumerate(('#FF6FA8', '#8F6CF2', '#7CCB4A')): ball('d', (-.18 + i * .30, -.225, -.68), (.095, .05, .095), M(q, .2, 1))
    pose(2, 0, -26)
@icon
def speaker():
    m = M('#8F6CF2', .25, .9); o = lathe('h', [(0, -.62), (.32, -.62), (.36, -.56), (.36, -.22), (.42, -.10), (.78, .34), (.84, .42), (.80, .48), (.70, .42), (.34, .02), (0, -.04)], m, smooth_=4); put(o, (-.42, 0, 0), (0, 90, 0)); put(ball('c', (0, 0, 0), (.30, .30, .16), M('#FFD640', .22, 1)), (-.34, 0, 0), (0, 90, 0))
    for r, a, w in ((.62, 40, .10), (1.02, 44, .115)): pipe('w', [(-.02 + r * cos(rad(t)), -.05, r * sin(rad(t))) for t in np.linspace(-a, a, 9)], w, M('#FF6FA8', .2, 1), 3); [ball('e', (-.02 + r * cos(rad(t)), -.05, r * sin(rad(t))), w, M('#FF6FA8', .2, 1), 20) for t in (-a, a)]
    pose(4, 0, -32)
@icon
def brain():   # soft folds, pink cheeks: it likes puzzles
    m = M('#FF9CBF', .3, .7, .15); melt('b', [ball('a', (k * .38, .02, .12), (.62, .66, .66), m) for k in (-1, 1)] + [ball('c', (0, .1, -.30), (.62, .5, .38), m)], m, .04, 8); b = bpy.data.objects['b']; k = random.Random(3); d = M('#FF86B0', .28, .8, .15)
    F = [[(.07, .78), (.10, .40), (.08, .05)], [(.26, .72), (.50, .66), (.52, .42), (.30, .36), (.28, .14)], [(.72, .60), (.84, .34), (.68, .16), (.50, .12)], [(.92, .20), (.88, -.08), (.62, -.10), (.44, -.02)], [(.80, -.26), (.58, -.34), (.34, -.24)]]
    for l in F:
        for s in (-1, 1):
            q = []
            for x, z in spline([(s * x, z) for x, z in l], 6):
                h, p, n, _ = b.ray_cast(Vector((x, -4, z)), Vector((0, 1, 0)))
                if h: q.append(p + n * .035)
            if len(q) > 2: pipe('f', q, [.05] + [.105] * (len(q) - 2) + [.05], d, 1)
    for x in (-.24, .24):
        h, p, n, _ = b.ray_cast(Vector((x, -4, -.30)), Vector((0, 1, 0))); ball('e', p + n * .06, (.085, .05, .105), M('#3A2030', .08, 1, 0)); shine(p + n * .06 + Vector((-.03, -.05, .035)), .028); ball('ch', p + Vector((.20 * (1 if x > 0 else -1), .02, -.10)), (.10, .05, .065), M('#FF5F8F', .5, .2))
    pipe('m', [(-.08, -.56, -.40), (0, -.575, -.455), (.08, -.56, -.40)], .025, M('#3A2030', .4, .3), 5); melt('st', [ball('s', (.02, .15, -.66), (.24, .22, .24), m)], m, .04, 4); pose(0, 0, -16)
@icon
def note():   # today's plan, three things done
    put(slab('p', rrect(1.56, 2.0, .16), .16, M('#FFF9EA', .5, .3), .05), (0, 0, 0)); put(slab('c', rrect(.72, .26, .10), .26, M('#FF6FA8', .25, .9), .08), (0, -.05, 1.0)); ball('b', (0, -.20, 1.02), .07, metal())
    for i, c in enumerate(('#3CC45E', '#3CC45E', '#3CC45E')):
        z = .50 - i * .56; put(slab('q', rrect(.42, .42, .12), .08, M('#D9F5DD', .4, .4), .03), (-.44, -.09, z)); put(slab('t', corners([(-.24, .02), (-.14, .12), (-.03, .01), (.20, .28), (.30, .19), (-.03, -.19)], .04), .12, M(c, .2, 1), .04), (-.43, -.16, z)); pipe('l', [(-.08, -.10, z), (.54 - .14 * (i == 1), -.10, z)], .065, M('#C9BEEA', .4, .5), 1); [ball('e', (x, -.10, z), .065, M('#C9BEEA', .4, .5), 16) for x in (-.08, .54 - .14 * (i == 1))]
    pose(-2, 0, -20)
@icon
def dice():
    m = M('#8F6CF2', .2, 1); b = box('b', (0, 0, 0), (1.6, 1.6, 1.6), m, bevel=.30); b.modifiers['b'].segments = 10; w = M('#FFFDF8', .25, .9); a = .42
    for x, z in ((-a, a), (0, 0), (a, -a), (-a, -a), (a, a)): ball('p', (x, -.79, z), (.155, .05, .155), w, 24)
    for x, y in ((-a, a), (0, 0), (a, -a)): ball('p', (x, y, .79), (.155, .155, .05), w, 24)
    for y, z in ((-a, a), (a, -a)): ball('p', (.79, y, z), (.05, .155, .155), w, 24)
    pose(16, 6, -32)

# ================= the work =================
if __name__ == '__main__':   # who.py borrows the shapes
    os.makedirs(OUT, exist_ok=True); names = list(ICONS) if NAMES == 'all' else NAMES.split(',')
    for n in names:
        try: clear(); ICONS[n](); frame(); SC.cycles.samples = SPP * MORE.get(n, 1); shoot(n)
        except Exception as e:
            import traceback; traceback.print_exc(); print('Error', n, e)
    have = {f[:-5]: [0, 0, SIZE, SIZE] for f in sorted(os.listdir(OUT)) if f.endswith('.webp')}; json.dump(have, open(f'{OUT}/places-all.json', 'w'))
