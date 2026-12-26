# The things of the 2.4 games: bubbles, cookies, the ice pond (the cake layers are in games_layers.py, the items in games_items.py).
#   run.sh games_props.py <out dir> <names or groups: bubbles, cookies, bakery, ice> [scale 2] [samples 64]
# One unit is 100 pixels of the picture. Writes <name>.webp and places.json { name: [w, h] } into <out dir>; take.mjs takes them into the game.
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
# the stage, the light, the shapes and the camera of games.py (its code is run up to the first picture), so all of it is one family
exec(compile(open(f'{HERE}/games.py').read().split('# ================= pads:')[0], 'games', 'exec'))
def borrow(*names):   # shapes of icons.py that stand below its first part
    t = '\n' + open(f'{HERE}/icons.py').read()
    for n in names: b = t[t.index(f'\ndef {n}(') + 1:].split('\n'); e = next(i for i, l in enumerate(b) if i and l[:1] not in (' ', '')); exec('\n'.join(b[:e]), globals())
PINK, ROSE, RED, ORANGE, GOLD, LEAF, GRASS = '#FF6FA8', '#F0407F', '#F23B45', '#FF8A2A', '#FFD640', '#4FA83A', '#7CCB4A'; borrow('carrot_')
GROUPS, MADE = {}, {}
def pic(group, w, h, el=0, **k):   # w × h pixels, seen el degrees from above; the function builds the thing, or gives the finished picture as numbers
    def deco(f): n = k.pop('name', None) or f.__name__.rstrip('_').replace('_', '-'); GROUPS.setdefault(group, []).append(n); MADE[n] = dict(f=f, w=w, h=h, el=el, **k); return f
    return deco
hexc = lambda c: np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
def juice(a, s=1.15, k=1.06):   # the icons' last touch: a little more colour (a: multiplied by the cover)
    al = a[..., 3:]; c = np.where(al > .002, a[..., :3] / np.maximum(al, .002), 0); l = (c @ np.array([.213, .715, .072], np.float32))[..., None]; c = np.clip(.5 + ((l + (c - l) * s) * .98 - .5) * k, 0, 1); return np.concatenate([c * al, al], 2).astype(np.float32)
def over(a, b): return a + b * (1 - a[..., 3:])
def tinted(al, c): return np.concatenate([al[..., None] * hexc(c), al[..., None]], 2).astype(np.float32)
def blur(a, s):   # a soft copy of one channel
    r = int(s * 3) + 1; k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum(); f = lambda v: np.convolve(np.pad(v, r), k, 'valid'); return np.apply_along_axis(f, 0, np.apply_along_axis(f, 1, a))
def cut(a): ys, xs = np.where(a[..., 3] > .02); return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def rimmed(a, w, c): t = a[..., 3:]; o = outline(np.concatenate([a[..., :3] / np.maximum(t, .002), t], 2), w, c); o[..., :3] *= o[..., 3:]; return o   # a thin dark line round it
def calm(a): b = np.stack([blur(a[..., i], 2.4) for i in range(4)], 2); k = np.clip((blur(a[..., 3], 1.6) - .30) / .10, 0, 1)[..., None]; return (b * (1 - k) + a * k) * np.clip(blur((a[..., 3] > .03).astype(np.float32), .6) * 2 - 1, 0, 1)[..., None]   # thin glass without the grain of the render
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def holiday():   # the shapes of holidays.py, without its stage
    s = open(f'{HERE}/holidays.py').read(); s = s[s.index('# ---- stuff ----'):s.index('# ================= the work')]; ns = {}
    exec('from world import *\nimport numpy as np, functools\nfrom math import sin, cos, pi, hypot, radians as rad\nthing = lambda *a, **k: (lambda f: f)\npart = mark = lambda *a, **k: None\nBALLOONS = HEARTS = {}\n', ns); exec(compile(s, 'holidays', 'exec'), ns); return ns

# ================= bubbles: balls of coloured glass, worked out point by point (the middle, 55 % of the width, stays calm) =================
N_ = 640   # 4 points to a pixel each way
def disc_():
    y, x = np.mgrid[0:N_, 0:N_].astype(np.float32); x = (x + .5) / (N_ / 2) - 1; y = 1 - (y + .5) / (N_ / 2); x, y = x / .975, y / .975; return x, y, np.hypot(x, y), np.arctan2(y, x)
def arc(r, a, r0, w, a0, half, soft=.35):   # a soft window bent along the rim, pointed at its ends
    d = np.abs((a - rad(a0) + pi) % (2 * pi) - pi) / rad(half); wid = w * np.clip(1 - d ** 2.4, 0, 1) ** .5; return sm(1, 1 - soft, np.abs(r - r0) / np.maximum(wid, 1e-4)) * (d < 1)
def glassy(deep, mid, light, glint=.95):
    x, y, r, a = disc_(); D, M_, L = hexc(deep), hexc(mid), hexc(light); one = lambda t: t[..., None]
    c = np.broadcast_to(M_, (*r.shape, 3)) + (L - M_) * one(.42 * (1 - sm(.35, .85, r))); c = c + (D - c) * one(sm(.62, .99, r) * .88)   # paler inside, deep at the rim
    c = c + (D - c) * one(.42 * sm(.0, 1, y) * sm(.45, .95, r)); q = np.abs((a + pi / 2 - .25 + pi) % (2 * pi) - pi); g = np.exp(-((r - .74) / .13) ** 2 - (q / .75) ** 2); c = c + (np.minimum(1, L * 1.1) - c) * one(.85 * g)   # light gathers at the bottom
    al = .955 - .24 * sm(.80, .97, r) + .22 * sm(.965, .995, r)                                                                          # the skin lets the world through at the rim
    w = .62 * arc(r, a, .895, .032, -48, 46, .8); c = c + (1 - c) * one(w); al = al + (1 - al) * w
    for k in (glint * arc(r, a, .755, .115, 132, 30, .45), .9 * sm(1, .5, np.hypot(x + .13, (y - .80)) / .062), .35 * arc(r, a, .93, .03, 120, 62, .9)): c = c + (1 - c) * one(k); al = al + (1 - al) * k
    al = np.clip(al, 0, 1) * sm(1.004, .990, r); return fit(np.concatenate([c * one(al), one(al)], 2).astype(np.float32), 160, 160)
#       the rim      the body     the light      from the brightest to the darkest; chosen so that a colour-blind eye tells them apart too
BUBS = {'yellow': ('#E8A400', '#FFDC2E', '#FFF6A8'), 'orange': ('#D04A00', '#FF7E14', '#FFBC78'), 'green': ('#06743F', '#20B768', '#8EEAB2'), 'pink': ('#CC1A70', '#FF69A9', '#FFC2DE'), 'blue': ('#0A47B4', '#1F83F0', '#80C6FF'), 'violet': ('#2C0E7C', '#5A2AC6', '#9C7BF0')}
for k_, v_ in BUBS.items(): pic('bubbles', 160, 160, name=f'bub-{k_}')(lambda v=v_: glassy(*v))
@pic('bubbles', 160, 160)
def bub_clear():   # nearly nothing but a rainbow at the rim: somebody sits in it
    x, y, r, a = disc_(); cs = [hexc(c) for c in ('#FF8CC6', '#FFC58A', '#FFF08A', '#9BF0A8', '#7FD8FF', '#A6A0FF', '#E39BFF')]; t = ((a / (2 * pi) + .1 + .35 * (r - .8)) % 1) * 7; i = t.astype(int) % 7; f = (t % 1)[..., None]; f = f * f * (3 - 2 * f); P = np.array(cs); c = P[i] * (1 - f) + P[(i + 1) % 7] * f
    e = sm(.70, .98, r)[..., None]; c = np.array([.90, .97, 1]) * (1 - e) + c * e; al = .13 + .62 * sm(.76, .97, r) + .16 * sm(.955, .99, r)
    for k in (.92 * arc(r, a, .775, .095, 134, 27, .5), .8 * sm(1, .5, np.hypot(x + .16, y - .82) / .05), .55 * arc(r, a, .86, .035, -46, 42, .8)): c = c + (1 - c) * k[..., None]; al = al + (1 - al) * k
    al = (np.clip(al, 0, 1) * sm(1.004, .990, r))[..., None]; return fit(np.concatenate([c * al, al], 2).astype(np.float32), 160, 160)

# ================= cookies, straight from above: a baked golden rim, smooth icing with room for the pearls =================
def facing(stops, rough=.5, coat=.3, sub=.1, blend=.5, emit=.10):   # colours by how much the skin turns away from us: brown at the edge, pale on top
    m = mat('face', (1, 1, 1), rough, sub=sub, coat=coat); t = m.node_tree; b = t.nodes['Principled BSDF']; lw, r = t.nodes.new('ShaderNodeLayerWeight'), t.nodes.new('ShaderNodeValToRGB'); lw.inputs[0].default_value = blend; t.links.new(lw.outputs['Facing'], r.inputs[0])
    while len(r.color_ramp.elements) < len(stops): r.color_ramp.elements.new(.5)
    for e, (p, c) in zip(r.color_ramp.elements, stops): e.position = p
    for e, (p, c) in zip(r.color_ramp.elements, stops): e.color = (*srgb(c), 1)
    t.links.new(r.outputs[0], b.inputs['Base Color']); t.links.new(r.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit; b.inputs['Coat Roughness'].default_value = .12; return m
def wide(pts, d, N=240):   # an outline moved outwards by d (inwards when d < 0), in small steps, so that points and notches stay round
    p = np.array(even(pts, N)); k = max(1, int(abs(d) / .012))
    for _ in range(k):
        t = np.roll(p, -1, 0) - np.roll(p, 1, 0); n = np.stack([t[:, 1], -t[:, 0]], 1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6); a_ = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]); p = p + n * d / k * (1 if a_ > 0 else -1); p = .5 * p + .25 * (np.roll(p, 1, 0) + np.roll(p, -1, 0)); p = np.array(even([tuple(q) for q in p], N))
    return [tuple(q) for q in p]
def eased(pts, n, N=240):   # an outline with its sharp places rounded
    p = np.array(even(pts, N))
    for _ in range(n): p = .5 * p + .25 * (np.roll(p, 1, 0) + np.roll(p, -1, 0))
    return [tuple(q) for q in p]
def cushion(name, pts, prof, m, N=240, cap=None, depth=.12):   # an outline whose height depends only on how far the edge is; prof: [(distance from the edge, how near to us)…], flat after the last
    p = np.array(even(pts, N)); q = np.array([(d, y) for d, y in spline(prof, 8)]); D = q[-1, 0]; c = p.mean(0); R_ = np.hypot(*(p - c).T).min(); ds = np.r_[np.linspace(0, 1, 22) ** 1.5 * D * 1.3, np.linspace(D * 1.3, R_, 9)[1:]]; S = np.clip(1 - ds / R_, 0, 1); S[-1] = 0; vs = [(x, -(prof[0][1] - depth), z) for x, z in c + (p - c) * .985]
    for s_ in S:
        g = c + (p - c) * s_; e = np.roll(p, -1, 0) - p; t = np.clip(((g[:, None] - p[None]) * e[None]).sum(2) / np.maximum((e * e).sum(1), 1e-9)[None], 0, 1); d = np.hypot(*np.moveaxis(g[:, None] - (p[None] + t[..., None] * e[None]), 2, 0)).min(1) if s_ < 1 else np.zeros(N)
        vs += [(x, -y, z) for (x, z), y in zip(g, np.interp(d, q[:, 0], q[:, 1]))]
    n = len(S) + 1; o = mesh(name, vs, [(i * N + j, i * N + (j + 1) % N, (i + 1) * N + (j + 1) % N, (i + 1) * N + j) for i in range(n - 1) for j in range(N)], m)
    if cap:   # the flat inside has a material of its own
        o.data.materials.append(cap)
        for k, f in enumerate(o.data.polygons): i = k // N; f.material_index = int(i > 0 and ds[i - 1] > .30)
    bpy.context.view_layer.objects.active = o; w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .0002; apply(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); return o
CK = {'round': oval(.80, .80, 120), 'square': rrect(1.53, 1.53, .36), 'heart': eased([(x * .885, z * .87 - .035) for x, z in heart_pts(1, 160)], 45), 'star': wide(corners([(x, z - .055) for x, z in star_pts(5, .86, .47)], .10, 9), .10), 'flower': [((.70 + .115 * abs(cos(3 * a)) ** .8 * 1.35 - .02) * cos(a + pi / 6), (.70 + .115 * abs(cos(3 * a)) ** .8 * 1.35 - .02) * sin(a + pi / 6)) for a in [2 * pi * i / 240 for i in range(240)]]}
ICE = {'pink': '#FF669F', 'choco': '#5E321D', 'mint': '#8EDFC8', 'lemon': '#FFE45C'}
def cookie(shape, c):
    p = CK[shape]; dough = bump(facing([(0, '#F4C77F'), (.22, '#EDB567'), (.55, '#D28A3C'), (1, '#8F4E1C')], .62, .12), 13, .55, .03)
    cushion('d', p, [(0, .02), (.012, .07), (.04, .115), (.09, .15), (.15, .162)], dough); cushion('i', wide(p, -.115), [(0, .165), (.010, .195), (.035, .226), (.08, .243), (.13, .248)], M(ICE[c], .12, 1, .12))
for s_ in CK:
    for c_ in ICE: pic('cookies', 176, 176, name=f'ck-{s_}-{c_}')(lambda s=s_, c=c_: cookie(s, c))
@pic('bakery', 48, 48, then=lambda a: rimmed(a, 2.0, '#6B3A5E'))
def ck_dot(): ball('p', (0, 0, 0), .195, facing([(0, '#FFFFFF'), (.5, '#FFF6FA'), (.8, '#F3D3E4'), (1, '#C993B8')], .10, 1, .1), 48); shine((-.07, -.18, .08), .030)
@pic('bakery', 640, 640, quality=80)
def ck_tray():
    m = facing([(0, '#A9B9D3'), (.25, '#A9B9D3'), (.6, '#7F92B4'), (1, '#5B6D92')], .34, .35, 0, emit=.06); rim = facing([(0, '#D5E0F2'), (.4, '#B9C8E2'), (1, '#6F82A8')], .22, .8, 0, emit=.10)
    cushion('t', rrect(6.26, 6.26, .72, 16), [(0, .06), (.03, .14), (.09, .18), (.15, .185), (.21, .15), (.28, .05), (.35, -.10), (.44, -.19), (.55, -.21)], rim, 480, m)
@pic('bakery', 264, 320, 10, at=(0, 1.30), zoom=1.1, quality=66, then=lambda a: cut(calm(a)))
def ck_jar():   # open and empty: the game puts the cookies behind it
    def glass_(c, stops, rough=.04):   # thin glass: clear in the middle, its colour at the edges
        m = mat('gl', srgb(c), rough, coat=1, emit=(srgb(c), .10)); t = m.node_tree; lw, r = t.nodes.new('ShaderNodeLayerWeight'), t.nodes.new('ShaderNodeValToRGB'); lw.inputs[0].default_value = .5; t.links.new(lw.outputs['Facing'], r.inputs[0])
        while len(r.color_ramp.elements) < len(stops): r.color_ramp.elements.new(.5)
        for e, (p, v) in zip(r.color_ramp.elements, stops): e.position = p; e.color = (v, v, v, 1)
        t.links.new(r.outputs[0], t.nodes['Principled BSDF'].inputs['Alpha']); return m
    g = glass_('#BFE6FA', ((0, .10), (.4, .16), (.72, .42), (1, .85))); hollow('jar', [(.10, .02), (.74, .02), (.92, .08), (1.0, .28), (1.03, .9), (1.0, 1.55), (.86, 1.92), (.74, 2.04), (.74, 2.20)], g, 128, 6); rm = glass_('#D8F2FF', ((0, .55), (.6, .75), (1, .95))); ring('lip', .77, .062, rm, (0, 0, 2.24)); lathe('base', [(0, .0), (.70, 0), (.88, .05), (.86, .12), (0, .12)], glass_('#A9D8F2', ((0, .16), (1, .7))), 96, 4)
    pk = M('#FF6FA5', .3, .7); ring('rb', .775, .055, pk, (0, 0, 2.06), s=(1, 1, 1.5)); bow('b', pk, .34, (0, -.86, 2.03))
    w = glow('#FFFFFF', 1.2); h = pipe('hl', [(-.70, -.70, .55), (-.735, -.72, 1.0), (-.70, -.70, 1.45)], [.028, .045, .028], w, 6); pipe('hl2', [(-.62, -.66, 1.64), (-.58, -.62, 1.72)], [.030, .026], w, 4)

# ================= the frozen pond, seen 50 degrees from above: every thing fits one square cell of 160 × 160 =================
FLOOR = mesh('floor', [(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [(0, 1, 2, 3)], mat('floor', srgb('#D6ECF8'), 1)); FLOOR.is_shadow_catcher = True; FLOOR.hide_render = True; KEEP.add(FLOOR); KEEP_MAT = FLOOR.data.materials[0]
def cell(cz=.28, shade=.62, under=None, **k):   # the thing, its soft shadow below it (blue: it lies on ice), and what glows under both
    def deco(f):
        n = f.__name__.replace('_', '-')
        def full():
            f(); bpy.context.view_layer.update(); look(50, 1.6, 1.6, 0, cz); a = juice(fit(grab(n), 160, 160)); mine = [o for o in bpy.data.objects if o not in KEEP]
            for o in mine: o.visible_camera = False
            FLOOR.hide_render = False; s = fit(grab(n), 160, 160)[..., 3]; FLOOR.hide_render = True; y, x = np.mgrid[0:160, 0:160] + .5; e = np.minimum(np.minimum(x, 160 - x), np.minimum(y, 160 - y)); s = tinted(np.clip((blur(s, 1.2) - .05) * shade * 1.3, 0, .6) * sm(0, 14, e), '#22507F'); a = over(a, s); return over(a, under()) if under else a
        pic('ice', 160, 160, name=n, **k)(full); return f
    return deco
SNOW = lambda: bump(M('#F7FBFF', .55, .15, .3, emit=(srgb('#DCEBFF'), .10)), 9, .25, .03)
def heap(name, bs, voxel=.03, it=6, rough_=.05): o = melt(name, [ball('s', p, r, None) for p, r in bs], None, voxel, it); lumps(o, .35, rough_, 2); o.data.materials.append(SNOW()); return o
@cell(.30)
def ice_rock():
    m = bump(grad([(0, '#5E6D8E'), (.5, '#8494B4'), (1, '#A9B8D2')], 0, .95, 2, .6, .2, .05, .25), 6, .6, .06)
    for p, r, t in (((-.12, .10, .34), (.52, .46, .50), 10), ((.42, -.10, .20), (.32, .32, .32), 40), ((-.50, -.22, .13), (.24, .24, .22), 0)): o = ball('r', p, r, None, 48); apply(o); lumps(o, .50, .34, 1); d = o.modifiers.new('dec', 'DECIMATE'); d.ratio = .09; b = o.modifiers.new('bev', 'BEVEL'); b.width = .03; b.segments = 3; o.rotation_euler.z = rad(t); o.data.materials.append(m)
    heap('sn', [((-.12, .12, .80), (.36, .32, .12)), ((-.30, .02, .74), (.20, .18, .10)), ((.10, .05, .74), (.18, .18, .10))], .022); heap('s2', [((.42, -.09, .49), (.22, .21, .08))], .022); heap('s3', [((-.42, -.46, .02), (.24, .12, .08)), ((.10, -.46, .02), (.30, .14, .10)), ((.62, -.36, .02), (.16, .12, .08))], .022)
@cell(.30)
def ice_bush():
    k = random.Random(4); bs = [((0, .06, .40), .43), ((-.33, -.02, .28), .29), ((.33, -.02, .28), .29), ((-.15, -.22, .24), .28), ((.18, -.22, .24), .27), ((.02, -.20, .46), .27)]; ball('in', (0, .04, .30), (.46, .34, .36), M('#1F5B34', .8, 0)); gs = [M(c, .4, .4) for c in ('#2F8A4A', '#3FA65A', '#5CBF6C', '#257A40')]; L = [leaf(f'lf{i}', .42, 1, g, .35, .15, .04) for i, g in enumerate(gs)]; pl = []
    for i in range(640):
        c, r = bs[k.randrange(len(bs))]; v = Vector((k.gauss(0, 1), k.gauss(0, 1), k.gauss(0, 1))).normalized(); p = Vector(c) + v * r * k.uniform(.84, 1.02)
        if p.z > .02 and all((p - Vector(q)).length > s * .80 for q, s in bs): pl.append((p, k.uniform(.15, .23), (v + Vector((0, 0, .35))).to_track_quat('Z', 'Y').to_euler(), k.randrange(4)))
    scatter('lv', L, pl); heap('sn', [((0, .10, .86), (.30, .27, .11)), ((-.20, .02, .78), (.18, .16, .09)), ((.22, .04, .76), (.17, .15, .09)), ((-.40, -.04, .60), (.18, .17, .08)), ((.42, -.04, .59), (.17, .16, .08))], .022); heap('s3', [((-.30, -.52, .01), (.26, .12, .07)), ((.28, -.50, .01), (.30, .12, .08))], .022)
    for x, y, z in ((-.10, -.50, .40), (-.02, -.50, .48), (.06, -.52, .39), (.42, -.28, .38), (.48, -.24, .46), (-.44, -.30, .36)): ball('b', (x, y, z), .062, M('#E8283C', .12, 1), 20)
@cell(0, .45)
def ice_bank():   # fills its cell, so that a row of them is a wall
    N, K = 96, 96; vs = []; k = lambda t: max(0, 1 - abs(t) ** 3.4) ** .5
    for j in range(K + 1):
        for i in range(N + 1): u, v = i / N * 2 - 1, j / K * 2 - 1; r = .30; X, Y = u * .79, -.16 + v * .86; h = .46 * k(u) * k(v); vs.append((X, Y, h * (1 + .30 * noise.noise((X * 2.0, Y * 2.0, 3)) + .10 * noise.noise((X * 5, Y * 5, 7)))))
    mesh('b', vs, [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(K) for i in range(N)], bump(grad([(0, '#8FB6E4'), (.45, '#C6DBF3'), (.85, '#EDF5FD'), (1, '#F8FBFF')], 0, .50, 2, .6, .1, .25), 9, .3, .03))
@cell(.22)
def ice_crate():
    w = [bump(grad([(0, a), (1, b)], -.6, .6, 2, .55, .2, .05, .5), 14, .3, .02) for a, b in (('#A0672F', '#C48A4C'), ('#905A28', '#B67B40'), ('#B07A3E', '#D3A062'))]; d = M('#8A5122', .5, .3); H, X, Y = .78, .58, .50
    for i in range(5): z = .085 + i * (H - .17 + .17) / 5 - .0; box('p', (0, -Y, z), (X * 2 - .04, .06, H / 5 - .018), w[i % 3], bevel=.014)
    for i in range(5): x = -X + (i + .5) * X * 2 / 5; box('t', (x, 0, H), (X * 2 / 5 - .018, Y * 2 - .04, .06), w[(i + 1) % 3], bevel=.014)
    for s in (-1, 1): box('sd', (s * X, 0, H / 2), (.05, Y * 2, H), w[1], bevel=.01); box('e', (s * (X - .05), -Y - .04, H / 2), (.15, .07, H + .02), w[2], bevel=.022); box('tl', (s * (X - .05), 0, H + .045), (.15, Y * 2 + .12, .06), w[2], bevel=.022)
    for z in (.075, H - .055): box('h', (0, -Y - .045, z), (X * 2 - .22, .06, .14), w[2], bevel=.02)
    for y in (-Y + .03, Y - .03): box('tb', (0, y, H + .048), (X * 2 - .22, .13, .055), w[2], bevel=.02)
    L = ((X * 2 - .30) ** 2 + (H - .30) ** 2) ** .5; box('x', (0, -Y - .04, H / 2), (L, .05, .13), w[0], rot=(0, math.atan2(H - .30, X * 2 - .30) * -1, 0), bevel=.02)
    for x in (-X + .05, X - .05):
        for z in (.075, H - .055): ball('n', (x, -Y - .08, z), (.026, .02, .026), metal('#D8DEE8', .2), 12)
    heap('sn', [((-.34, .22, H + .07), (.30, .28, .075)), ((-.05, .34, H + .06), (.30, .18, .065)), ((-.48, -.10, H + .06), (.14, .22, .06))], .02); heap('s3', [((-.42, -.62, .01), (.24, .12, .08)), ((.46, -.60, .01), (.22, .11, .07))], .022)
@cell(0, .0)
def ice_hole():
    m = grad([(0, '#EAF7FF'), (.5, '#CBE8F8'), (1, '#FFFFFF')], -.1, .1, 2, .2, .8, .2); vs, fs, N = [], [], 160; k = random.Random(3); ph = [k.uniform(0, 6.28) for _ in range(6)]; w = lambda a: 1 + .025 * sin(3 * a + ph[0]) + .022 * sin(5 * a + ph[1]) + .012 * sin(9 * a + ph[2]); sy = 1.24
    pr = spline([(.60, -.22), (.585, -.06), (.61, .02), (.66, .045), (.71, .035), (.755, .0)], 5)
    for r, z in pr: vs += [(r * w(a) * cos(a), r * w(a) * sin(a) * sy, z) for a in [2 * pi * j / N for j in range(N)]]
    n = len(pr); mesh('rim', vs, [(i * N + j, i * N + (j + 1) % N, (i + 1) * N + (j + 1) % N, (i + 1) * N + j) for i in range(n - 1) for j in range(N)], m)
    q = mat('deep', srgb('#0E3E78'), .08, coat=1); t = q.node_tree; b = t.nodes['Principled BSDF']; co, ln, rp, mp = (t.nodes.new('ShaderNode' + x) for x in ('TexCoord', 'VectorMath', 'ValToRGB', 'Mapping')); mp.inputs['Scale'].default_value = (1, 1 / sy, 1); ln.operation = 'LENGTH'; t.links.new(co.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], ln.inputs[0]); t.links.new(ln.outputs['Value'], rp.inputs[0]); e = rp.color_ramp.elements; e[0].position, e[0].color = .15, (*srgb('#0A2C5E'), 1); e[1].position, e[1].color = .62, (*srgb('#1E6CB0'), 1); t.links.new(rp.outputs[0], b.inputs['Base Color'])
    o = mesh('water', [(.63 * cos(2 * pi * j / 96), .63 * sy * sin(2 * pi * j / 96), -.09) for j in range(96)], [tuple(range(96))], q, False)
    f = M('#D9F1FC', .2, .8, .2)
    for x, y, s, r in ((-.24, .30, .13, 20), (.26, -.34, .10, 60)): put(slab('fl', corners([(cos(a) * k.uniform(.8, 1.1), sin(a) * k.uniform(.8, 1.1)) for a in [2 * pi * i / 6 for i in range(6)]], .2), .24, f, .08), (x, y, -.07), (-90, 0, r), s)
    for x, y, l, c in ((-.18, -.30, .22, 1), (.18, .20, .18, 1), (.05, -.05, .12, 1)): pipe('gl', [(x - l, y, -.08), (x, y + .035, -.08), (x + l, y, -.08)], [.004, .013, .004], glow('#8FD0F5', .9), 5)
def halo():   # a ring of light on the ice
    y, x = np.mgrid[0:640, 0:640]; x = (x + .5) / 400 - .8; y = .8 - (y + .5) / 400 + .28; r = np.hypot(x / .66, y / .425); d = np.abs(r - 1); a = .95 * np.exp(-(d / .035) ** 2) + .55 * np.exp(-(d / .11) ** 2) + .30 * np.clip(1 - r, 0, 1) ** .5 * (r < 1); a = np.clip(a, 0, 1) * sm(.80, .70, np.abs(x)); c = hexc('#FFD23A') + (hexc('#FFF6C4') - hexc('#FFD23A')) * np.exp(-(d / .025) ** 2)[..., None]; return fit(np.concatenate([c * a[..., None], a[..., None]], 2).astype(np.float32), 160, 160)
@cell(.28, .5, halo)
def ice_goal():
    group(made(carrot_), (0, .04, .56), (-20, 14, 0), .475); heap('h', [((0, 0, .02), (.42, .36, .17)), ((-.24, -.12, .02), (.22, .18, .12)), ((.24, -.10, .02), (.22, .19, .13)), ((.02, -.24, .02), (.24, .14, .10))], .022, 5, .03)
@pic('ice', 512, 512, quality=82)
def ice_floor():   # every line and spot goes on past the edge on the other side
    S = 1024; k = random.Random(12); y, x = np.mgrid[0:S, 0:S] / S * 2 * pi; n = np.zeros((S, S))
    for i in range(46): fx, fy = k.randint(-5, 5), k.randint(-5, 5); n += k.gauss(0, 1) / (1 + hypot(fx, fy)) ** 1.2 * np.cos(fx * x + fy * y + k.uniform(0, 6.3)) * bool(fx or fy)
    n = (n - n.mean()) / n.std(); t = sm(-2.2, 2.2, n + .7 * np.cos(x * 2 + y * 2 + .8 * np.sin(x - y)))[..., None]; c = hexc('#BFE3F7') * (1 - t) + hexc('#DFF3FD') * t
    def lines(ls, w):   # soft strokes: [(points in pixels, strength)…]
        a = np.zeros((S, S)); R_ = int(w * 3) + 1; oy, ox = np.mgrid[-R_:R_ + 1, -R_:R_ + 1]
        for pts, st in ls:
            p = even_line(pts, .8); m = len(p)
            for i, (px, py) in enumerate(p):
                f = st * min(1, i / (m * .25 + 1), (m - i) / (m * .25 + 1)); ix, iy = int(px), int(py); g = f * np.exp(-((ox + ix - px) ** 2 + (oy + iy - py) ** 2) / (2 * w * w)); X, Y = (ox + ix) % S, (oy + iy) % S; a[Y, X] = np.maximum(a[Y, X], g)
        return a
    def even_line(pts, st): p = np.array(spline(pts, 12)); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; q = np.arange(0, d[-1], st); return list(zip(np.interp(q, d, p[:, 0]), np.interp(q, d, p[:, 1])))
    sc = []
    for i in range(26): a = k.uniform(0, 6.3); l = k.uniform(90, 330); b = k.uniform(-.5, .5); px, py = k.uniform(0, S), k.uniform(0, S); sc.append(([(px, py), (px + cos(a) * l / 2, py + sin(a) * l / 2), (px + cos(a) * l / 2 + cos(a + b) * l / 2, py + sin(a) * l / 2 + sin(a + b) * l / 2)], k.uniform(.25, .6)))
    a = lines(sc, 1.1); c = c + (1 - c) * a[..., None]; d = np.roll(a, (3, 2), (0, 1)); c = c + (hexc('#8CC3E4') - c) * (.35 * d * (1 - a))[..., None]
    cr = []
    for px, py, a0 in ((180, 260, .5), (700, 720, 3.4), (820, 180, 2.0)):
        for b in range(3):
            q = [(px, py)]; a = a0 + b * 2.1
            for _ in range(5): a += k.uniform(-.5, .5); l = k.uniform(26, 52); q.append((q[-1][0] + cos(a) * l, q[-1][1] + sin(a) * l))
            cr.append((q, .55))
    a = lines(cr, 1.5); c = c + (1 - c) * a[..., None]; d = np.roll(a, (4, 3), (0, 1)); c = c + (hexc('#7DB9DE') - c) * (.35 * d * (1 - a))[..., None]
    for gx, gy, m in ((330, 620, 9), (890, 470, 7), (560, 130, 8), (90, 900, 6)):   # bubbles caught in the ice
        for _ in range(m):
            r = k.uniform(4, 13); px, py = gx + k.gauss(0, 46), gy + k.gauss(0, 40); dx = (np.arange(S) - px + S / 2) % S - S / 2; dy = (np.arange(S) - py + S / 2) % S - S / 2; q = np.hypot(dx[None, :], dy[:, None]); w = .42 * np.exp(-((q - r) / 1.6) ** 2) + .16 * (q < r) + .7 * np.exp(-(np.hypot(dx[None, :] + r * .4, dy[:, None] + r * .4) / (r * .22)) ** 2); c = c + (1 - c) * np.clip(w, 0, 1)[..., None]
    return fit(np.concatenate([c, np.ones((S, S, 1))], 2).astype(np.float32), 512, 512)

# ================= the work =================
def make(n):
    clear(); rnd.seed(n); k = MADE[n]; w, h = k['w'], k['h']; a = k['f']()
    if not isinstance(a, np.ndarray):
        bpy.context.view_layer.update(); z = 100 * k.get('zoom', 1); look(k['el'], w / z, h / z, *k.get('at', (0, 0))); a = juice(fit(grab(n), w, h))
    if 'then' in k: a = k['then'](a)
    write(n, a, k.get('quality', 86)); print('Time: size', n, w, h, round(os.path.getsize(f'{OUT}/{n}.webp') / 1024, 1))
def work():
    for n in [q for w in WHAT.split(',') for q in GROUPS.get(w, [w])]:
        try: make(n)
        except Exception as e:   # one that fails does not hold up the others
            import traceback; traceback.print_exc(); print('Error', n, e)
if not globals().get('BORROWED'): work()
