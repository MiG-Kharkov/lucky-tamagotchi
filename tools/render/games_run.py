# Lucky and Tali from the side, running to the right: the frames of the running and jumping games.
#   run.sh games_run.py <out dir> <lucky|tali> [frame,frame…|all] [pixels per picture pixel 2] [samples 64] [fur 0..1]
# Writes <who>-<frame>.png (a cell, 320×320 times the scale) and, when every frame is there, the atlas <who>.webp with
# its line in atlas.json (the cell, the columns, the names of the frames).
# The heads are the ones of bunny.py and tali.py (their code is run up to the body), so he is the same Lucky.
# games_ninja.py and games_skate.py run this code up to the poses and put their own after it (NAME, VIEW, DRESS, a pose's 'outer').
# Lengths are in the sheet's units (50 = 1 m): x forward, y away from us, z up, the ground at z 0.
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
argv = sys.argv[sys.argv.index('--') + 1:]
OUT, WHO, WHICH = argv[0], argv[1], argv[2] if len(argv) > 2 else 'all'
SS, SPP, AMT = float(argv[3]) if len(argv) > 3 else 2.0, int(argv[4]) if len(argv) > 4 else 64, float(argv[5]) if len(argv) > 5 else .12
CELL, FOOT, K, XC, COLS = 320, 292, 1.3, 5.5, 4        # the cell, the height of the feet in it, pixels per unit, the x in its middle
os.makedirs(OUT, exist_ok=True)

sys.argv = ['x', '--', OUT, 'none', '1', str(SPP), str(AMT)]
src = open(f'{HERE}/{"bunny" if WHO == "lucky" else "tali"}.py').read().split('# ---- the ears' if WHO == 'lucky' else '# ---- sitting')[0]
src = src.replace('os.path.abspath(__file__)', repr(f'{HERE}/bunny.py')); exec(compile(src, WHO, 'exec'))
from mathutils import Matrix, Euler
from math import sin, cos, pi, radians as rad

cam = sc.camera; cam.data.ortho_scale = CELL / K / SHEET; cam.location = (XC / SHEET, -18, (FOOT - CELL / 2) / K / SHEET); cam.rotation_euler = (pi / 2, 0, 0)
sc.render.resolution_x = sc.render.resolution_y = int(CELL * SS); sc.cycles.samples = SPP; sc.render.use_persistent_data = False
sc.cycles.max_bounces = 8; sc.cycles.adaptive_threshold = .03; sc.view_settings.exposure += .10
# a cell is small: fewer hairs than the portrait has, but thicker ones, look the same and take a fraction of the time
THICK = 1.6; long_fur = fur
def fur(ob, *a, **k): return long_fur(ob, *a, **{**k, 'thick': k.get('thick', .55) * THICK})
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    for q in o.particle_systems: q.settings.root_radius *= THICK; q.settings.tip_radius *= THICK
# more light from our side than in the portrait: his cheek is turned to us, not his face
aim(area('front', (3.5, -8, 4.0), (0, 0, 0), 4.0, 210, (1.0, .95, .88)), (0, 0, 1.6))
bpy.data.objects['ground'].data.energy *= 1.5   # white paws near the ground
NAME, DRESS, VIEW = WHO, None, [Vector((0, -1, 0)), Vector((1, 0, 0)), Vector((0, 0, 1))]   # the pictures' name; what he wears and holds: f(pose, 'head' or 'world', …) → things; towards the camera, its right, its up
def V(x, y, z): return Vector((x, y, z)) / SHEET
def lerp(a, b, t): return a + (b - a) * t

# ---- plain stuff for the face ----
def stuff(name, c, rough=.3, coat=0.0, emit=0.0, col=False, sub=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Subsurface Weight'].default_value = sub; b.inputs['Subsurface Radius'].default_value = (.05, .02, .015)
    if emit: m.cycles.emission_sampling = 'NONE'; b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = emit
    if col: a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; m.node_tree.links.new(a.outputs[0], b.inputs['Base Color'])
    return m
INK = srgb('#2B1710'); EYE = stuff('eye', INK, .06, 1, col=True); GLINT = stuff('glint', (1, 1, 1), .4, 0, 1.6); DARK = stuff('dark', INK, .4)
NOSE = stuff('nose', srgb('#EE8C97' if WHO == 'lucky' else '#1C1214'), .28, .6, .05 if WHO == 'lucky' else 0, sub=.1); MOUTH = stuff('mouth', srgb('#7C2436'), .5); TONGUE = stuff('tongue', srgb('#F0808C'), .35, .4, .08); TEETH = stuff('teeth', srgb('#FFFDF7'), .3, .3, .1)
LINE = stuff('line', srgb('#8A4A38' if WHO == 'lucky' else '#3A2426'), .6)
def mesh(name, vs, fs, m):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs], [], fs); me.update(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    if m: me.materials.append(m)
    return o
def orb(name, r, m, mat4=None, seg=40):
    vs, fs = [], []; N = seg // 2
    for i in range(N + 1):
        for j in range(seg): a, b = pi * i / N, 2 * pi * j / seg; vs.append(Vector((r[0] * sin(a) * cos(b), r[1] * sin(a) * sin(b), r[2] * cos(a))) / SHEET)
    for i in range(N):
        for j in range(seg): k = (j + 1) % seg; fs.append((i * seg + j, (i + 1) * seg + j, (i + 1) * seg + k, i * seg + k))
    o = mesh(name, vs, fs, m)
    if mat4: o.matrix_world = mat4
    return o
def tube(name, pts, r, m):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 4; cu.use_fill_caps = True; s = cu.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_smooth = True; n = len(pts) - 1
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = (r(i / n) if callable(r) else r) / SHEET
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); cu.materials.append(m); return o

# ---- the head: skull, eyes, nose, mouth; everything is made where the portrait has it and hangs on one point ----
SKULL = head; HEAD = [head, tuft] if WHO == 'lucky' else [head] + parts['ear-l'] + parts['ear-r']
PIV = P(100, 88 if WHO == 'lucky' else 92, 0)
bpy.context.view_layer.update()
def on(x, y, up=0.0):   # the point of the face at the sheet's (x, y), a little above the skin, and its normal
    h, p, n, _ = SKULL.ray_cast(P(x, y, -200), Vector((0, 1, 0)))
    if not h: return on(100 + (x - 100) * .96, y - .5, up)
    return p + n * R(up), n
EYES = dict(x=20.5, y=90, r=12.6, iris=['#C47A3C', '#7C431F', '#31170D']) if WHO == 'lucky' else dict(x=19, y=95, r=11.8, iris=['#A2622F', '#5E3017', '#220E08'])
def eye(side, r, look, turn):
    p, n = on(100 + side * EYES['x'], EYES['y']); n = (n + Vector((0, -.6, 0))).normalized(); q = n.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    deep = r * .62; at = p - n * R(deep * .30); M4 = Matrix.Translation(at) @ q; o = orb('eye', (r, r * 1.03, deep), EYE, M4, 72); c0, c1, c2 = map(srgb, EYES['iris'])
    a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(o.data.vertices):
        x, y = v.co.x * SHEET / r, v.co.y * SHEET / r; x2, y2 = x - look[0], y - look[1]; d = math.hypot(x2, y2)
        c = mix(mix(c0, c1, sstep(-.9, -.1, y2)), c2, sstep(-.1, .75, y2)); c = mix(c, INK, sstep(.80, .90, d)); c = mix(c, srgb('#0D0504'), sstep(.60, .52, d)) if v.co.z > 0 else INK; a.data[i].color = (*c, 1)
    # the window's light, on the side we see
    out = [o]; view, rt, up = (turn.inverted() @ q for q in VIEW); bpy.context.view_layer.update(); inv = M4.inverted()
    for dx, dz, g in ((-.30, .40, .30), (.36, -.36, .13)):
        s = at + (n * .4 + view * .6).normalized() * R(deep * .6) + rt * R(dx * r * (.72 if side < 0 else .3)) + up * R(dz * r); f = s + view * 2; h, hp, hn, _ = o.ray_cast(inv @ f, inv.to_3x3() @ -view)
        if h: w = M4 @ hp; wn = (M4.to_3x3() @ hn).normalized(); g4 = Matrix.Translation(w) @ wn.to_track_quat('Z', 'Y').to_matrix().to_4x4(); out.append(orb('glint', (g * r, g * r * 1.1, .7), GLINT, g4, 20))
    return out
def shut(side):   # a laughing eye
    cx = 100 + side * EYES['x']; pts = [on(cx + (t * 2 - 1) * 12.5, EYES['y'] + 5 - 13.5 * (1 - (t * 2 - 1) ** 2) ** .8, 3.2)[0] for t in [i / 24 for i in range(25)]]
    return [tube('shut', pts, lambda t: .9 + 1.5 * sin(pi * t) ** .6, DARK)]
def patch(name, outline, m, up):   # a flat shape laid on the muzzle; outline: (x, top y, bottom y) from left to right
    vs, fs, N = [], [], 8
    for x, a, b in outline:
        for j in range(N + 1): vs.append(on(x, lerp(a, b, j / N), up + .8 * sin(pi * j / N))[0])
    for i in range(len(outline) - 1):
        for j in range(N): k = i * (N + 1) + j; fs.append((k, k + 1, k + N + 2, k + N + 1))
    return mesh(name, vs, fs, m)
def face(eyes, mouth, look, turn, wide=1.0):
    out = []; lu = WHO == 'lucky'
    for s in (-1, 1): out += shut(s) if eyes == 'shut' else eye(s, EYES['r'] * (1.14 if eyes == 'big' else 1), look, turn)
    # the nose
    y = 103 if lu else 107; p, n = on(100, y); w = 1.0 if lu else 1.15; o = blob('nose', [(p + V(-3.4 * w, -1.2, .9), (R(4.4 * w), R(3.6), R(3.2)))] + [(p + V(3.4 * w, -1.2, .9), (R(4.4 * w), R(3.6), R(3.2))), (p + V(0, -1.2, -1.9), (R(3.6 * w), R(3.2), R(3.4)))], res=.018); o.data.materials.append(NOSE); out.append(o)
    y0 = 107 if lu else 112; yc = y0 + 4.6; up = 1.7
    out.append(tube('ph', [on(100, lerp(y0, yc, t), up)[0] for t in (0, .5, 1)], .95 if lu else .6, LINE))
    if mouth == 'smile':
        for s in (-1, 1): out.append(tube('ml', [on(100 + s * 10.5 * t, yc + 4.4 * sin(pi * min(1, t * 1.12)) * .8 - 2.6 * t * t, up)[0] for t in [i / 10 for i in range(11)]], lambda t: 1.05 - .5 * t, LINE))
    elif mouth in ('open', 'laugh'):
        W, D = (11, 11) if mouth == 'open' else (14.5, 16.5); W *= wide; D *= wide; xs = [i / 14 * 2 - 1 for i in range(15)]; top = lambda t: yc + .6 - 3.0 * t * t; low = lambda t: top(t) + D * max(0, 1 - abs(t) ** 2.6) ** .62
        out.append(patch('mo', [(100 + t * W, top(t), low(t) + .2) for t in xs], MOUTH, up)); out.append(patch('to', [(100 + t * W * .62, max(top(t * .62) + 2, low(0) - D * .46 + 2.4 * t * t), low(t * .62) - .9) for t in xs], TONGUE, up + .8))
        if lu: out.append(patch('te', [(100 + t * 4.2, yc + .8, yc + 5.6) for t in (-1, -.5, 0, .5, 1)], TEETH, up + 1.0))
        out.append(tube('rim', [on(100 + t * W, top(t), up + .5)[0] for t in xs], .8 if lu else .5, LINE))
    elif mouth == 'oh': p, n = on(100, yc + 6.5, 0); q = (n + Vector((0, -.8, 0))).normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4(); out.append(orb('oh', (5.2, 6.8, 2.4), MOUTH, Matrix.Translation(p) @ q)); p, n = on(100, yc + 9.6, .6); out.append(orb('to', (3.4, 2.6, 2.2), TONGUE, Matrix.Translation(p) @ q))
    if lu:   # whiskers
        for s in (-1, 1):
            for k, (dy, dz) in enumerate(((-4, 7), (0, 1), (4, -6))): p, n = on(100 + s * 15, 109 + dy * .7); out.append(tube('wh', [p + V(s * 30 * t, -9 * t + 6 * t * t, dz * t - 5 * t * t) for t in (0, .25, .5, .75, 1)], lambda t: .42 * (1 - t) + .1, GLINT))
    return out

# ---- a lop ear along a bent line. A: the angles in our plane (degrees: 0 back, 90 up, 180 forward) from the root to the tip ----
def lop(name, root, A, out, twist, length=92, wide=1.0):
    NU, NV = 28, 12; vs, fs = [], []; wd = lambda u: wide * (7.5 + 12.5 * sin(pi * min(1, .13 + u * .80)) ** .8) * (1 if u < .88 else max(.12, 1 - ((u - .88) / .12) ** 2)) * (.62 + .38 * sstep(0, .22, u))
    for i in range(NU + 1):
        for j in range(NV + 1): u, v = i / NU, j / NV * 2 - 1; vs.append((v, 0, u))
    for i in range(NU):
        for j in range(NV): a = i * (NV + 1) + j; fs.append((a, a + 1, a + NV + 2, a + NV + 1))
    # the line of the ear
    n = len(A) - 1; S = 60; line = [Vector(root)]; dirs = []
    for i in range(S + 1):
        t = i / S * n; k = min(n - 1, int(t)); f = t - k; f = f * f * (3 - 2 * f) * .5 + f * .5; a = rad(lerp(A[k], A[k + 1], f)); d = Vector((-cos(a), out * (1 - .5 * i / S), sin(a))).normalized(); dirs.append(d)
        if i < S: line.append(line[-1] + d * length / S)
    pos = []
    for (v, _, u) in vs:
        i = min(S, int(round(u * S))); T = dirs[i]; pl = T.cross(Vector((0, 1, 0))).normalized(); fr = (-(Vector((0, 1, 0)) - T * T.y).normalized() * cos(rad(twist)) + pl * sin(rad(twist))).normalized(); B = T.cross(fr)
        pos.append((line[i] + B * v * wd(u) + fr * (6.0 * v * v - 2.0 + 0 * u) * (wd(u) / 20)) / SHEET)
    o = mesh(name, pos, fs, None); me = o.data; g = me.attributes.new('uv0', 'FLOAT_VECTOR', 'POINT')
    for i, (v, _, u) in enumerate(vs): g.data[i].vector = (v, 0, u)
    me.update(); side = [1.0] * len(vs)
    m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = R(5.0); m.offset = 0; m2 = o.modifiers.new('s', 'SUBSURF'); m2.levels = m2.render_levels = 1
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    for k in ('t', 's'): bpy.ops.object.modifier_apply(modifier=k)
    o.select_set(False); me = o.data; uv = [tuple(d.vector) for d in me.attributes['uv0'].data]
    for p in me.polygons: p.use_smooth = True
    # which side of the leaf a point is on: the front is the hollow one
    from mathutils.kdtree import KDTree
    kd = KDTree(len(pos)); [kd.insert(p, i) for i, p in enumerate(pos)]; kd.balance(); cols, lens = [], []
    for v, (vv, _, u) in zip(me.vertices, uv):
        i = min(S, int(round(u * S))); T = dirs[i]; pl = T.cross(Vector((0, 1, 0))).normalized(); fr = (-(Vector((0, 1, 0)) - T * T.y).normalized() * cos(rad(twist)) + pl * sin(rad(twist))).normalized()
        q, _, _ = kd.find(v.co); f = 1.0 if (v.co - q).dot(fr) > 0 else 0.0; inner = f * sstep(.66, .24, abs(vv)) * sstep(.10, .30, u) * sstep(1.0, .82, u)
        cols.append(mix(mix(GINGER, DEEP, sstep(.45, 1.0, u) * .75 + .1), mix(PINK, CREAM, .35), inner * .85)); lens.append((.55 + .45 * sstep(.5, 1, abs(vv)) + .25 * sstep(.75, 1, u)) * (1 - .72 * inner))
    at = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    for i, l in enumerate(me.loops): at.data[i].color = (*cols[l.vertex_index], 1)
    me.color_attributes.active_color = at; me.color_attributes.render_color_index = 0
    vg = o.vertex_groups.new(name='len'); [vg.add([i], min(1, x), 'REPLACE') for i, x in enumerate(lens)]
    d = (line[-1] - line[0]).normalized(); fur(o, length=6, count=int(4200 * AMT) + 700, kids=int(90 * AMT) + 20, comb=tuple(d * 1.1), clump=.3, rough=.03, len_group='len', seed=11 + len(name))
    return o

# ---- limbs: two bones that reach a point, bent forward (knee) or back (elbow) ----
def joint(a, b, l1, l2, bend):
    d = b - a; L = min(d.length, (l1 + l2) * .985); u = d.normalized(); x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = math.sqrt(max(0, l1 * l1 - x * x)); side = Vector((-u.z, 0, u.x)); side *= 1 if side.x * bend > 0 else -1
    return a + u * x + side * h
def stand(z, turn, toe, heel, r):   # no foot goes into the ground: its lowest point (toe or heel, with the fur) stops at z 0
    return max(z, toe * sin(rad(turn)) + r, -heel * sin(rad(turn)) + r)
def chain(pts, step=.5):   # balls along a line: (point, radius) pairs → a tapering limb
    out = []
    for (a, r), (b, s) in zip(pts, pts[1:]):
        n = max(1, int((b - a).length / (min(max(r), max(s)) * step)))
        for i in range(n): t = i / n; out.append((a.lerp(b, t) / SHEET, tuple(lerp(p, q, t) / SHEET for p, q in zip(r, s))))
    return out + [(pts[-1][0] / SHEET, tuple(x / SHEET for x in pts[-1][1]))]
def near_line(p, pts):   # distance along a line of points, 0..1, and the offset from it
    best = (1e9, 0, None); tot = sum((b - a).length for a, b in zip(pts, pts[1:])); run = 0
    for a, b in zip(pts, pts[1:]):
        d = b - a; t = max(0, min(1, (p - a).dot(d) / max(1e-6, d.length_squared))); q = a + d * t; e = (p - q).length
        if e < best[0]: best = (e, (run + t * d.length) / tot, p - q)
        run += d.length
    return best[1], best[2]

def bunny(p):
    """p: hip, chest (x, z), arch, head (x, z, pitch), hind/hind2, front/front2 (x, z, turn), ears, face…"""
    H, C = Vector((p['hip'][0], 0, p['hip'][1])), Vector((p['chest'][0], 0, p['chest'][1])); M = (H + C) / 2 + Vector((0, 0, p.get('arch', 0))); hd = Vector((p['head'][0], 0, p['head'][1])); out = []; sq = p.get('squash', 1.0)
    body = blob('body', [(H / SHEET, (R(33), R(32), R(32 * sq))), (H.lerp(M, .5) / SHEET, (R(29), R(30), R(29 * sq))), (M / SHEET, (R(28), R(30), R(28 * sq))), (M.lerp(C, .5) / SHEET, (R(27), R(28), R(27 * sq))), (C / SHEET, (R(27), R(28), R(27 * sq))), (C.lerp(hd, .38) / SHEET, (R(20), R(22), R(20)))], res=.075, thr=1.15); smooth(body, 5)
    spine = [H, M, C]; ax = (C - H).normalized(); upv = Vector((-ax.z, 0, ax.x)); hi = p['hind']; a = rad(hi[2]); J0 = H + Vector((2, 0, -2)); hl = Vector((hi[0] - 13 * cos(a) + 3 * sin(a), 0, hi[1] + 13 * sin(a) + 3 * cos(a))); haunch = [J0, joint(J0, hl, 28, 30, p.get('knee', 1))]
    def col(co):
        q = co * SHEET; s, off = near_line(q, spine); n = noise.noise(co * 2.0) * .16; h = off.dot(upv) / 30; hs, ho = near_line(Vector((q.x, 0, q.z)), haunch); crease = sstep(10, 2, ho.length - lerp(23, 14, hs)) * (q.y < 0); f = (q - C).dot(ax) / 28
        c = mix(GINGER, DEEP, sstep(.35, 1.1, h + n) * .22); c = mix(c, GOLD, sstep(.35, -.2, h + n) * .10); c = mix(c, mix(GOLD, CREAM, .62), sstep(-.42, -.85, h + n)); c = mix(c, CREAM, sstep(.25, .75, f - h * .55 + n) * (h < .7) * .9); return mix(c, DEEP, crease * .55)
    paint(body, col); comb = -ax * .75 + Vector((0, 0, -.35)); fur(body, length=8, count=int(9000 * AMT) + 1700, kids=int(110 * AMT) + 20, comb=tuple(comb), clump=.16, rough=.025, seed=21); out.append(body)
    for side, hi, fr in ((-1, p['hind'], p['front']), (1, p['hind2'], p['front2'])):
        far = side > 0
        # the hind leg: a round haunch, a thin hock, a long white foot
        J = H + Vector((2, side * 21, -2)); a = rad(hi[2]); d = Vector((cos(a), 0, -sin(a))); un = Vector((sin(a), 0, cos(a))); F = Vector((hi[0], side * 19, stand(hi[1], hi[2], 15, 13, 12.4))); heel = F - d * 13 + un * 3; kn = joint(J, heel, 28, 30, p.get('knee', 1)); kn.y = side * 27
        leg = blob('leg', chain([(J, (22, 15, 23)), (J.lerp(kn, .55), (20, 14.5, 20)), (kn, (13, 12, 13)), (kn.lerp(heel, .5), (10.5, 9.5, 10.5)), (heel, (8.5, 9, 8.5))], .7), res=.055, thr=1.2); smooth(leg, 4)
        def lc(co, line=(J, kn, heel)):
            s, off = near_line(co * SHEET, list(line)); n = noise.noise(co * 2.4) * .12; r = off.length / 24; c = mix(mix(GINGER, GOLD, .30 * sstep(.8, .2, r)), DEEP, sstep(.72, 1.10, r + n) * .40 * sstep(.75, .45, s)); return mix(c, WHITE, sstep(.70, .94, s + n))
        paint(leg, lc); weigh(leg, 'len', lambda co, n: 1 - .5 * sstep(.3, .9, near_line(co * SHEET, [J, kn, heel])[0])); fur(leg, length=7, count=int(4200 * AMT) + 800, kids=int(100 * AMT) + 20, comb=tuple((heel - J).normalized() * .5 + Vector((-.45, 0, -.2))), clump=.14, rough=.02, len_group='len', seed=31 + side)
        ft = blob('foot', [((F + d * t) / SHEET, (R(12), R(10.5 + (t > 0) * 1.0), R(8.0)), (0, a, 0)) for t in (-13, -4, 5)] + [((F + d * 15 + Vector((0, k * 6.5, 0)) + un * (.6 - abs(k) * .3)) / SHEET, (R(8.6), R(5.6), R(7.4)), (0, a, 0)) for k in (-1, 0, 1)], res=.045, thr=.9); smooth(ft, 3)
        paint(ft, lambda co: WHITE); fur(ft, length=3.6, count=int(2600 * AMT) + 500, kids=int(80 * AMT) + 18, comb=tuple(d * .6), clump=.06, rough=.012, seed=41 + side)
        # the front leg: a short arm with a round paw
        S = C + ax * 5 - upv * 8 + Vector((0, side * 15, 0)); b = rad(fr[2]); e = Vector((cos(b), 0, -sin(b))); W = Vector((fr[0], side * 14 + (fr[3] if len(fr) > 3 else 0), stand(fr[1], fr[2], 6, 2, 12.6))); wr = W - e * 6 + Vector((sin(b), 0, cos(b))) * 5; el = joint(S, wr, 22, 23, -1)
        if (wr - S).length > 45: S = wr + (S - wr).normalized() * 45
        arm = blob('arm', chain([(S, (12.5, 10, 13)), (el, (9.8, 9, 9.8)), (wr, (8.6, 8.6, 8.6)), (W, (9.4, 9.8, 8))], .7) + [((W + e * 6 + Vector((0, k * 4.6, 0))) / SHEET, (R(6.4), R(4.6), R(6))) for k in (-1, 0, 1)], res=.045, thr=1.0); smooth(arm, 3)
        paint(arm, lambda co, line=(S, el, W): mix(mix(GINGER, GOLD, sstep(.1, .5, near_line(co * SHEET, list(line))[0])), WHITE, sstep(.42, .66, near_line(co * SHEET, list(line))[0] + noise.noise(co * 3) * .1)))
        fur(arm, length=4.4, count=int(2400 * AMT) + 500, kids=int(80 * AMT) + 18, comb=tuple((W - S).normalized() * .9), clump=.08, rough=.012, seed=51 + side); out += [leg, ft, arm]
    tq = H - ax * p.get('tailat', 31) + upv * (12 + p.get('tail', 0)); tl = blob('tail', [(tq / SHEET, (R(12.5),) * 3)], res=.05); paint(tl, lambda co: WHITE); fur(tl, length=11, count=int(1500 * AMT) + 300, kids=int(100 * AMT) + 20, comb=tuple(-ax * .3 + upv * .25), clump=.45, rough=.06, seed=61); out.append(tl)
    return out, hd

# ---- Tali: a little barrel on thin legs, a collar, a curved tail ----
def dog(p):
    H, C = Vector((p['hip'][0], 0, p['hip'][1])), Vector((p['chest'][0], 0, p['chest'][1])); M = (H + C) / 2 + Vector((0, 0, p.get('arch', 0))); hd = Vector((p['head'][0], 0, p['head'][1])); out = []
    body = blob('body', [(H / SHEET, (R(20), R(19), R(20))), (H.lerp(M, .5) / SHEET, (R(18), R(18), R(18))), (M / SHEET, (R(18), R(18.5), R(18.5))), (M.lerp(C, .5) / SHEET, (R(20), R(19), R(20.5))), (C / SHEET, (R(21), R(19), R(22))), (C.lerp(hd, .30) / SHEET, (R(15), R(15), R(15))), (C.lerp(hd, .52) / SHEET, (R(13), R(13), R(13)))], res=.055, thr=1.15); smooth(body, 5)
    spine = [H, M, C]; ax = (C - H).normalized(); upv = Vector((-ax.z, 0, ax.x))
    def col(co):
        q = co * SHEET; s, off = near_line(q, spine); h = off.dot(upv) / 20; n = noise.noise(co * 2.2) * .16; c = mix(WHITE, CREAM, sstep(-.2, -1, h) * .4)
        c = mix(c, BLACK, sstep(1.05, .9, math.hypot((s - .34) / .26, (h - .55) / .75) + n)); return mix(c, BLACK, sstep(1.05, .85, math.hypot((s - .86) / .10, (h + .05) / .34) + n))
    paint(body, col); fur(body, length=4.6, count=int(8000 * AMT) + 1400, kids=int(110 * AMT) + 20, comb=tuple(-ax * .9 + Vector((0, 0, -.2))), clump=.1, rough=.02, seed=21, thick=.5); out.append(body)
    nk = C.lerp(hd, .17); nd = (hd - C).normalized(); q = nd.to_track_quat('Z', 'Y'); vs, fs = [], []; col_ = stuff('collar', srgb('#EE4F93'), .4, .4, .05); NN = 48
    for i in range(NN):
        for j, (r, z) in enumerate(((22.5, -4.6), (25.2, -3.4), (25.8, 0), (25.2, 3.4), (22.5, 4.6))): a = 2 * pi * i / NN; vs.append((nk + q @ Vector((r * cos(a), r * sin(a), z))) / SHEET)
    for i in range(NN):
        for j in range(4): k = (i + 1) % NN; fs.append((i * 5 + j, k * 5 + j, k * 5 + j + 1, i * 5 + j + 1))
    out.append(mesh('collar', vs, fs, col_)); dn = (Vector((.8, -.55, -.2)) - nd * Vector((.8, -.55, -.2)).dot(nd)).normalized(); out.append(orb('tag', (5.2, 5.2, 5.2), stuff('gold', srgb('#F2AE24'), .25, .5, .05), Matrix.Translation((nk + dn * 28 - nd * 5) / SHEET)))
    for side, hi, fr in ((-1, p['hind'], p['front']), (1, p['hind2'], p['front2'])):
        for back, (tx, tz, tp) in ((1, hi), (0, fr)):
            a = rad(tp); e = Vector((cos(a), 0, -sin(a))); W = Vector((tx, side * 9, stand(tz, tp, 5, 3, 9.0))); J = (H + ax * 1 - upv * 4 if back else C + ax * 3 - upv * 7) + Vector((0, side * 10, 0)); wr = W - e * 4 + Vector((sin(a), 0, cos(a))) * 4; k = joint(J, wr, 21, 23, 1 if back else -1); r0 = (13, 9, 14) if back else (9.5, 8, 11)
            if (wr - J).length > 43: J = wr + (J - wr).normalized() * 43
            l = blob('leg', chain([(J, r0), (k, (6.8, 6.2, 6.8)), (wr, (5.0, 5.2, 5.0)), (W, (6.0, 6.0, 5.0))], .7) + [((W + e * 5 + Vector((0, t * 3.4, 0))) / SHEET, (R(4.8), R(3.4), R(4.4))) for t in (-1, 0, 1)], res=.04, thr=1.0); smooth(l, 3); paint(l, lambda co: mix(WHITE, CREAM, .12))
            fur(l, length=3.2, count=int(2600 * AMT) + 500, kids=int(80 * AMT) + 18, comb=tuple((W - J).normalized() * .9), clump=.08, rough=.015, seed=31 + side + back * 5, thick=.5); out.append(l)
    T = H - ax * 17 + upv * 8; a0, a1 = p.get('tail', (150, 60)); pts = []; q = T.copy()
    for i in range(12): t = i / 11; pts.append((q / SHEET, (R(6.2 - 2.2 * t),) * 3)); a = rad(lerp(a0, a1, t)); q = q + Vector((cos(a), 0, sin(a))) * 4.4
    tl = blob('tail', pts, res=.04); tip = pts[-1][0]; paint(tl, lambda co: mix(BLACK, WHITE, sstep(14, 20, (co - tip).length * SHEET))); fur(tl, length=5, count=int(1800 * AMT) + 400, kids=int(90 * AMT) + 20, comb=(-.5, 0, .5), clump=.18, rough=.03, seed=61, thick=.5); out.append(tl)
    return out, hd

# ---- one frame ----
def frame(name, p):
    made, hd = (bunny if WHO == 'lucky' else dog)(p); turn = p.get('turn', 0); yaw = 90 - p.get('look', 30)
    body = bpy.data.objects.new('bodyroot', None); sc.collection.objects.link(body); body.rotation_euler = (0, 0, -rad(turn)); T = Matrix.Rotation(-rad(turn), 4, 'Z')
    for o in made: o.parent = body
    e = Euler((rad(p['head'][2]), rad(p.get('tilt', 0)), rad(yaw))); hm = Matrix.Translation(T @ (hd / SHEET)) @ e.to_matrix().to_4x4()
    root = bpy.data.objects.new('headroot', None); sc.collection.objects.link(root); root.matrix_world = hm; bpy.context.view_layer.update(); back = Matrix.Translation(-PIV)
    f = face(p.get('eyes', 'open'), p.get('mouth', 'open'), p.get('gaze', (.10, .04)), e.to_matrix(), p.get('wide', 1.0)) + (DRESS(p, 'head') if DRESS else [])
    for o in HEAD + f: o.parent = root; o.matrix_parent_inverse = back
    made += f + [body, root]
    if WHO == 'lucky':
        for i, s in enumerate((-1, 1)):
            r = (hm @ (Vector((s * 31, 3, 25)) / SHEET)) * SHEET; A = p['ears'][i]; ow = p.get('out', (.22, .22))[i]; made.append(lop('ear' + 'nf'[i], r, A[0], (-1 if i == 0 else 1) * ow, A[1], *(p.get('ear_size', (92, 1.0)))))
    else:   # the big ears turn round their roots: swept back by the wind
        for i, k in enumerate(('ear-l', 'ear-r')):
            o = parts[k][0]; b = P(71 if i == 0 else 129, 74, 4); sw = p.get('ears', (20, 20))[i]; o.parent = root; o.matrix_parent_inverse = back; o.matrix_basis = Matrix.Translation(b) @ Euler((rad(-sw), 0, 0)).to_matrix().to_4x4() @ Matrix.Translation(-b)
    if DRESS: made += DRESS(p, 'world', hm, T)
    if 'outer' in p:   # the whole of him turned, after everything is made
        bpy.context.view_layer.update(); all_ = bpy.data.objects.new('outer', None); sc.collection.objects.link(all_)
        for o in made:
            if o.parent is None: o.parent = all_
        all_.matrix_world = p['outer']; made.append(all_)
    sc.render.filepath = f'{OUT}/{NAME}-{name}.png'; bpy.ops.render.render(write_still=True)
    for o in made: bpy.data.objects.remove(o)
    for l in (bpy.data.meshes, bpy.data.curves, bpy.data.particles):
        for x in list(l):
            if not x.users: l.remove(x)

# ---- the poses. The bound: eight moments round a circle, the far legs and the ears' tips a little behind ----
def round_(keys, t):   # a smooth line through the moments, closed
    n = len(keys); t = (t % 1) * n; i = int(t); f = t - i; a, b, c, d = (keys[(i + k) % n] for k in (-1, 0, 1, 2))
    return tuple(.5 * (2 * q + (r - p) * f + (2 * p - 5 * q + 4 * r - s) * f * f + (3 * q - p - 3 * r + s) * f ** 3) for p, q, r, s in zip(a, b, c, d))
POSES = {}
if WHO == 'lucky':
    #        gather       push off     stretch      fly          paws land    over them    hind swing   hind reach
    HIP   = [(-20, 47),   (-22, 52),   (-26, 66),   (-28, 79),   (-26, 80),   (-20, 73),   (-17, 62),   (-18, 52)]
    CHEST = [(18, 54),    (28, 66),    (36, 82),    (38, 86),    (34, 70),    (27, 56),    (20, 50),    (17, 50)]
    ARCH  = [(9,),        (3,),        (-2,),       (-3,),       (0,),        (5,),        (11,),       (13,)]
    HD    = [(40, 97, 3), (50, 111, -8), (59, 125, -10), (61, 125, -2), (57, 109, 7), (50, 96, 9), (43, 90, 7), (39, 91, 5)]
    HIND  = [(4, 8, 0),   (-30, 11, 32), (-70, 24, 84), (-84, 50, 134), (-74, 62, 126), (-44, 48, 78), (-8, 28, 26), (12, 14, -10)]
    FRONT = [(38, 30, 46), (64, 54, 14), (86, 76, -12), (86, 58, -4), (70, 10, 8), (36, 8, 0), (2, 13, 48), (12, 27, 78)]
    EARS  = [(-24, 6),    (-44, -16),  (-46, -42),  (-22, -48),  (10, -26),   (34, 12),    (36, 42),    (10, 40)]
    for i in range(8):
        t = i / 8; e = round_(EARS, t); e2 = round_(EARS, t - .05)
        POSES[f'run{i}'] = dict(hip=HIP[i], chest=CHEST[i], arch=ARCH[i][0], head=HD[i], hind=HIND[i], hind2=round_(HIND, t + .05), front=FRONT[i], front2=round_(FRONT, t + .06), ears=(((e[0], (e[0] + e[1]) / 2, e[1]), 14), ((e2[0] + 16, (e2[0] + e2[1]) / 2 + 16, e2[1] + 14), 10)), tail=4 * sin(2 * pi * t))
    up = dict(hip=(-26, 66), chest=(26, 102), arch=-3, head=(44, 144, -17), hind=(-66, 24, 74), hind2=(-56, 20, 68), front=(80, 92, -24), front2=(84, 103, -32), ears=(((-52, -58, -50), 14), ((-38, -46, -40), 10)))
    POSES['jump'] = up
    POSES['fall'] = dict(hip=(-26, 66), chest=(20, 58), arch=5, head=(42, 96, 9), hind=(-14, 24, 12), hind2=(0, 23, 6), front=(58, 26, 22), front2=(66, 32, 10), ears=(((46, 60, 66), 14), ((72, 84, 92), 10)), ear_size=(86, 1.0), mouth='open', gaze=(.10, -.12))
    POSES['glide'] = dict(hip=(-42, 76), chest=(4, 85), arch=-3, head=(14, 119, -4), look=44, hind=(-87, 60, 148), hind2=(-82, 76, 142), front=(46, 60, -10), front2=(56, 82, -30), ears=(((34, 14, -2), 0), ((146, 164, 180), 0)), out=(.12, .12), ear_size=(85, 1.14), mouth='laugh', turn=8)
    POSES['slide'] = dict(hip=(-40, 31), chest=(12, 28), arch=-1, squash=.74, knee=-1, head=(43, 51, -4), hind=(-82, 9, 176), hind2=(-74, 11, 172), front=(84, 9, 0), front2=(92, 10, 0), ears=(((8, -8, -12), 14), ((18, 6, 2), 10)), mouth='smile', tail=4)
    POSES['oops'] = dict(hip=(-6, 42), chest=(-24, 73), arch=0, tailat=4, tail=30, head=(-20, 112, -20), look=40, tilt=-6, hind=(48, 42, -58), hind2=(40, 56, -70), front=(30, 99, -60), front2=(26, 83, -30), ears=(((136, 122, 104), 0), ((160, 150, 134), 0)), ear_size=(88, 1.0), eyes='big', mouth='oh', gaze=(0, .05))
    POSES['cheer'] = dict(turn=70, look=46, hip=(-2, 47), chest=(2, 84), arch=0, tailat=22, tail=14, head=(5, 128, -8), hind=(12, 8, 0), hind2=(12, 8, 0), front=(-2, 121, -80, -55), front2=(43, 121, -80, 40), ears=(((40, 12, -10), 0), ((140, 168, 190), 0)), ear_size=(84, 1.0), out=(.05, .05), eyes='shut', mouth='laugh')
else:
    #        gather       push         stretch      fly          paws land    swing
    HIP   = [(-16, 47),   (-20, 52),   (-24, 60),   (-24, 64),   (-20, 60),   (-15, 52)]
    CHEST = [(18, 54),    (24, 62),    (28, 68),    (27, 64),    (22, 55),    (17, 51)]
    ARCH  = [(7,),        (1,),        (-2,),       (-1,),       (3,),        (8,)]
    HD    = [(38, 96, 2), (46, 105, -6), (52, 111, -6), (51, 107, 0), (45, 97, 6), (38, 93, 5)]
    HIND  = [(4, 5, 0),   (-36, 9, 44), (-70, 34, 104), (-62, 44, 126), (-22, 32, 58), (12, 14, -8)]
    FRONT = [(34, 24, 60), (60, 44, 10), (76, 48, -6), (62, 14, 6), (26, 5, 0), (0, 14, 66)]
    TAIL  = [(150, 70),   (170, 100),  (190, 140), (180, 150),  (155, 110),  (140, 70)]
    EAR   = [(16,),       (30,),       (38,),       (32,),       (16,),       (8,)]
    for i in range(6):
        t = i / 6; POSES[f'run{i}'] = dict(hip=HIP[i], chest=CHEST[i], arch=ARCH[i][0], head=HD[i], hind=HIND[i], hind2=round_(HIND, t + .07), front=FRONT[i], front2=round_(FRONT, t + .08), tail=round_(TAIL, t - .06), ears=(EAR[i][0], round_(EAR, t - .06)[0]), look=47)
    POSES['jump'] = dict(hip=(-20, 58), chest=(22, 84), arch=-1, head=(40, 126, -14), hind=(-58, 18, 78), hind2=(-50, 15, 70), front=(56, 96, -30), front2=(62, 86, -18), tail=(200, 160), ears=(42, 40), look=47)

for n in (POSES if WHICH == 'all' else [] if WHICH == 'atlas' else WHICH.split(',')):   # atlas: only put the frames together again
    try: frame(n, POSES[n])
    except Exception as e: import traceback; traceback.print_exc(); print('Error', n, e)

# ---- the atlas: every cell brought to its size (a pixel is the mean of those under it), four in a row ----
import numpy as np, json
def cell(f):
    im = bpy.data.images.load(f); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1]; bpy.data.images.remove(im); a = np.concatenate([a[..., :3] * a[..., 3:], a[..., 3:]], 2); k = w / CELL
    e = np.arange(CELL + 1) * k; W = np.zeros((CELL, w), np.float32)
    for i in range(CELL):
        for j in range(int(e[i]), min(w, int(np.ceil(e[i + 1])))): W[i, j] = min(j + 1, e[i + 1]) - max(j, e[i])
    W /= W.sum(1, keepdims=True); a = np.tensordot(W, np.tensordot(W, a, (1, 0)), (1, 1)).transpose(1, 0, 2)
    r = a[..., 3].max(1); low = min(np.where(r > .43)[0].max() - (FOOT - 1), np.where(r > .02)[0].min() - 2)
    if low > 0: a = np.concatenate([a[low:], np.zeros_like(a[:low])])   # nothing under the ground
    return a * np.clip((CELL - .5 - np.arange(CELL)) / 9, 0, 1)[None, :, None]   # the tips of the whiskers melt away before the edge
files = [f'{OUT}/{NAME}-{n}.png' for n in POSES]
if all(map(os.path.exists, files)):
    at = np.zeros((CELL * -(-len(files) // COLS), CELL * COLS, 4), np.float32)
    for i, f in enumerate(files): y, x = i // COLS * CELL, i % COLS * CELL; at[y:y + CELL, x:x + CELL] = cell(f)
    al = at[..., 3:]; at[..., :3] = np.where(al > .002, at[..., :3] / np.maximum(al, .002), 0); at[..., 3][at[..., 3] < .006] = 0; h, w = at.shape[:2]
    o = bpy.data.images.new(NAME, w, h, alpha=True); o.pixels.foreach_set(np.clip(at[::-1], 0, 1).astype(np.float32).ravel()); o.filepath_raw = f'{OUT}/{NAME}.webp'; o.file_format = 'WEBP'; o.save(quality=86)
    json.dump({NAME: {'cell': CELL, 'cols': COLS, 'frames': list(POSES)}}, open(f'{OUT}/atlas.json', 'w')); json.dump({NAME: [w, h]}, open(f'{OUT}/places.json', 'w'))
