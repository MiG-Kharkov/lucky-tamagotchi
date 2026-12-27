# What the running and jumping games are made of: pads, things that stand on the ground, strips of ground, the Moon's top.
#   run.sh games.py <out dir> <names or groups: pads, things, hang, strips (→ img/run), play (→ img/play)> [scale 2] [samples 64]
# One unit is 100 pixels of the picture. A thing stands on z 0 round x 0; the camera looks along +y, a little from above.
# Writes <name>.webp into <out dir>. Lucky and Tali on the run are in games_run.py.
# <out dir>/places.json: { name: [w, h] } (only arrays: pack.mjs reads img/run/places.json too, with every other folder's);
# <out dir>/atlas.json: "stand", the row of a pad where the feet are (and the frames of the two atlases).
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
argv = sys.argv[sys.argv.index('--') + 1:]
OUT, WHAT = argv[0], argv[1] if len(argv) > 1 else 'pads'
SS, SPP = float(argv[2]) if len(argv) > 2 else 2.0, int(argv[3]) if len(argv) > 3 else 64
os.makedirs(OUT, exist_ok=True)
# the stage, the light and the shapes of the icons (their code is run up to the first icon), so all of it is one family
sys.argv = ['x', '--', OUT, 'none', '64', str(SPP)]
src = open(f'{HERE}/icons.py').read().split('# ================= the dock')[0]; exec(compile(src.replace('os.path.abspath(__file__)', repr(f'{HERE}/icons.py')), 'icons', 'exec'))
from mathutils import noise
from functools import lru_cache
rnd = random.Random(1)

GROUPS = {'pads': [], 'things': [], 'strips': [], 'play': [], 'hang': []}; MADE = {}
def thing(group, el=10, stand=None, **k):   # el: how far the camera looks down (degrees); stand: the height of the walking line in units
    def deco(f): n = f.__name__.replace('_', '-'); GROUPS[group].append(n); MADE[n] = dict(f=f, el=el, stand=stand, **k); return f
    return deco

# ---- the picture ----
CAM.data.type = 'ORTHO'
def look(el, w, h, cx=0, cz=0, margin=0):   # w × h units round (cx, cz), seen el degrees from above
    a = rad(el); CAM.rotation_euler = (pi / 2 - a, 0, 0); CAM.location = Vector((cx, 0, 0)) + Vector((0, -cos(a), sin(a))) * 20 + Vector((0, sin(a), cos(a))) * cz
    CAM.data.ortho_scale = max(w, h); CAM.data.clip_end = 100; CAM.data.shift_x = CAM.data.shift_y = 0; SC.render.resolution_x, SC.render.resolution_y = int(round(w * 100 * SS)), int(round(h * 100 * SS))
def grab(name):   # rendered, as numbers with the colour multiplied by the cover, top row first
    f = f'{OUT}/.{name}.png'; SC.cycles.samples = SPP; SC.render.filepath = f; bpy.ops.render.render(write_still=True); return load(f, True)
def load(f, drop=False):
    im = bpy.data.images.load(f); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1].copy(); bpy.data.images.remove(im); a[..., :3] *= a[..., 3:]
    if drop: os.remove(f)
    return a
def weights(N, n):
    e = np.arange(n + 1) * N / n; W = np.zeros((n, N), np.float32)
    for i in range(n):
        for j in range(int(e[i]), min(N, int(np.ceil(e[i + 1])))): W[i, j] = min(j + 1, e[i + 1]) - max(j, e[i])
    return W / W.sum(1, keepdims=True)
def fit(a, w, h): return np.tensordot(weights(a.shape[1], w), np.tensordot(weights(a.shape[0], h), a, (1, 0)), (1, 1)).transpose(1, 0, 2)
def write(name, a, quality=86):
    a = np.clip(a, 0, 1); al = a[..., 3:]; c = np.concatenate([np.where(al > .002, a[..., :3] / np.maximum(al, .002), 0), al], 2); c[..., 3][c[..., 3] < .006] = 0; h, w = c.shape[:2]
    o = bpy.data.images.new(name, w, h, alpha=True); o.pixels.foreach_set(np.clip(c[::-1], 0, 1).astype(np.float32).ravel()); o.filepath_raw = f'{OUT}/{name}.webp'; o.file_format = 'WEBP'; o.save(quality=quality); bpy.data.images.remove(o); note('places', name, [w, h])
def note(file, key, val):
    f = f'{OUT}/{file}.json'; d = json.load(open(f)) if os.path.exists(f) else {}; d[key] = val; json.dump(d, open(f + '~', 'w')); os.replace(f + '~', f)
def shot(name):   # a thing: rendered with room round it, cut to its edges
    k = MADE[name]; w, h = k.get('size', (3.6, 3.6)); cz = h / 2 - .9; look(k['el'], w, h, 0, cz); a = grab(name); a = fit(a, int(w * 100), int(h * 100)); ys, xs = np.where(a[..., 3] > .02); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    write(name, a[y0:y1, x0:x1], k.get('quality', 87)); print('Time: size', name, x1 - x0, y1 - y0)
    if k['stand'] is not None:
        f = f'{OUT}/atlas.json'; d = json.load(open(f)).get('stand', {}) if os.path.exists(f) else {}; r = int(round((cz + h / 2 - k['stand'] * cos(rad(k['el']))) * 100 - y0)); d[name] = r; note('atlas', 'stand', d); print('Time: stand', name, r, round(r / (y1 - y0), 3))

# ---- shared pieces ----
def hollow(name, prof, m, seg=64, smooth_=5, lobes=None):   # a lathe without its two lids: a tunnel, a rim
    pr = spline(prof, smooth_); vs = [(r * (lobes(2 * pi * j / seg, z) if lobes else 1) * cos(2 * pi * j / seg), r * (lobes(2 * pi * j / seg, z) if lobes else 1) * sin(2 * pi * j / seg), z) for r, z in pr for j in range(seg)]
    return mesh(name, vs, [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(len(pr) - 1) for j in range(seg)], m)
def lumps(o, scale=.3, strength=.1, depth=2):   # a rough skin
    d = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new(o.name, 'CLOUDS'); tx.noise_scale = scale; tx.noise_depth = depth; d.texture = tx; d.strength = strength; d.mid_level = .5; d.texture_coords = 'LOCAL'; return o
def tuft(x, y=0, n=9, h=(.16, .34), spread=.12, cs=('#5DB843', '#7CCB4A', '#4AA53A', '#9BDD62'), w=.028, z=0):   # a few blades of grass
    for i in range(n):
        a = rnd.uniform(-1, 1); l = rnd.uniform(*h) * (1 - .3 * abs(a)); X = x + a * spread; bend = a * .5 + rnd.uniform(-.2, .2); Y = y + rnd.uniform(-.06, .06)
        pipe('g', [(X, Y, z - .03), (X + bend * l * .25, Y - .01, z + l * .5), (X + bend * l * .8, Y - .02, z + l)], [w, w * .8, .003], soft(rnd.choice(cs)), 4)
def cookie_(R=1.42, h=.36, seed=4):
    k = random.Random(seed); d = bump(grad([(0, '#B87434'), (.45, '#DB9A50'), (1, '#F0BE76')], 0, h, 2, .62, .12, .1, .3), 7, .75, .06); o = lathe('c', [(0, 0), (R * .80, 0), (R * .95, h * .16), (R, h * .45), (R * .95, h * .78), (R * .80, h * .95), (R * .4, h * 1.03), (0, h * 1.05)], d, 96, 6, lambda a, z: 1 + .018 * sin(5 * a + 1) + .014 * sin(9 * a)); chips = []
    for x, y, s in ((-.62, .30, .17), (-.18, -.42, .17), (.34, .30, .17), (.72, -.26, .16), (-.92, -.24, .14), (.10, .72, .13), (.02, .04, .13), (.94, .28, .13), (-.42, -.80, .13), (.42, -.78, .14), (-.40, .78, .12)): chips.append(ball('h', (x * R / 1.42, y * R / 1.42, h * 1.02), (s, s * .9, .085), M('#5B2E18', .16, 1, .05), 24)); chips[-1].rotation_euler.z = k.random() * 3
    for a in (3.6, 4.35, 5.0, 5.7): chips.append(ball('h', (R * .97 * cos(a), R * .97 * sin(a), h * .52), (.10, .10, .085), M('#5B2E18', .16, 1, .05), 20))
    return o, chips

# ================= pads: the feet stand about a quarter below their upper edge =================
@thing('pads', 15, .44)
def pad_cloud():
    k = random.Random(5); bs = [ball('c', (0, .05, .08), (1.12, .44, .20), None)]   # heads side by side, each still to be seen
    for x, y, z, r in ((-1.12, .0, .06, .25), (-.80, .10, .24, .33), (-.66, -.28, .06, .27), (-.30, .12, .36, .40), (-.20, -.36, .07, .30), (.24, .10, .30, .36), (.30, -.34, .06, .29), (.66, .06, .26, .34), (.78, -.24, .05, .25), (1.10, .02, .08, .27), (.02, -.14, .30, .28), (-.52, -.10, .26, .26), (.50, -.12, .24, .26)): bs.append(ball('c', (x, y, z), (r, r, r * .88), None))
    for i in range(20): a = k.uniform(0, 6.28); r = k.uniform(.10, .17); bs.append(ball('c', (1.16 * cos(a), .42 * sin(a), k.uniform(-.02, .12)), r, None))
    o = melt('c', bs, None, .028, 4); lumps(o, .12, .035, 3)
    m = grad([(0, '#8FAEE6'), (.28, '#C3D6F8'), (.58, '#F6FAFF'), (1, '#FFFFFF')], -.20, .55, 2, .9, 0, .35); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .16; o.data.materials.append(m)
@thing('pads', 25, .10)
def pad_leaf():
    NU, NV = 64, 28; vs, fs = [], []; L, W = 2.8, .80
    def pt(u, v):
        x = (u - .5) * L; w = W * (sin(pi * min(1, u * .96 + .035)) ** .62) * (1 - .10 * u) * min(1, (1.004 - u) / .16) ** .6; vein = .022 * abs(sin(pi * (u * 9 + abs(v) * 2.2))) ** .35 * (1 - abs(v) ** 6); mid = -.05 * math.exp(-(v / .06) ** 2)
        return (x, v * w, .06 + .26 * (abs(x) / (L / 2)) ** 2.4 * (1.25 if x > 0 else .8) + (.13 if v > 0 else .03) * abs(v) ** 2.2 + vein + mid)
    for i in range(NU + 1):
        for j in range(NV + 1): vs.append(pt(i / NU, j / NV * 2 - 1))
    for i in range(NU):
        for j in range(NV): a = i * (NV + 1) + j; fs.append((a, a + NV + 1, a + NV + 2, a + 1))
    m = mat('leaf', srgb('#5CBF3E'), .3, sub=.12, coat=.6, emit=(srgb('#5CBF3E'), .10)); t = m.node_tree; b = t.nodes['Principled BSDF']; a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; t.links.new(a.outputs[0], b.inputs['Base Color']); t.links.new(a.outputs[0], b.inputs['Emission Color'])
    o = mesh('l', vs, fs, m); me = o.data; at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i in range(NU + 1):
        for j in range(NV + 1):
            u, v = i / NU, j / NV * 2 - 1; c = mix(srgb('#3E9E33'), srgb('#7FD54E'), abs(sin(pi * (u * 9 + abs(v) * 2.2))) ** .5); c = mix(c, srgb('#C8F08A'), math.exp(-(v / .05) ** 2) * .9); at.data[i * (NV + 1) + j].color = (*mix(c, srgb('#A6E36A'), sstep(.86, 1, abs(v)) * .7), 1)
    s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = .07; s.offset = -1; q = o.modifiers.new('b', 'SUBSURF'); q.levels = q.render_levels = 1
    pipe('st', [(-1.40, 0, .24), (-1.58, .02, .30), (-1.70, .04, .46), (-1.66, .04, .60)], [.05, .055, .05, .04], M('#4FA83A', .35, .4), 6)
    for x, y, r in ((.62, -.26, .085), (.86, -.06, .055), (-.80, .20, .06)): z = pt(x / L + .5, y / W)[2] + .02; ball('d', (x, y, z), (r, r, r * .75), M('#EAFBFF', .03, 1, 0, trans=.75, alpha=.9), 24); shine((x - r * .35, y - r * .5, z + r * .62), r * .22)
    # a ladybird on a walk
    r = M('#F0353F', .16, 1); lx, ly = -.58, -.30; lz = pt(lx / L + .5, ly / W)[2] + .10; ball('lb', (lx, ly, lz), (.15, .12, .10), r, 32); ball('lh', (lx + .13, ly - .01, lz - .015), (.065, .07, .06), M('#2B2028', .2, .8), 20)
    for x, y in ((-.05, -.085), (.045, -.09), (-.01, -.03), (-.08, -.01)): z = .10 * max(0, 1 - (x / .15) ** 2 - (y / .12) ** 2) ** .5; ball('ls', (lx + x, ly + y, lz + z), (.026, .026, .020), M('#2B2028', .2, .8), 12)
@thing('pads', 15, .34)
def pad_cookie(): cookie_()
@thing('pads', 15, .32)
def pad_cracked():
    o, chips = cookie_(); k = random.Random(12)
    # a jagged cut across, a little open at the front; the halves lean into it
    def zig(x0, w0, w1, n=9, amp=.13, sd=3):
        q = random.Random(sd); L, Rr = [], []
        for i in range(n + 1): t = i / n; y = -1.7 + 3.4 * t; x = x0 + (amp if i % 2 else -amp) * q.uniform(.6, 1.2); w = lerp_(w0, w1, t); L.append((x - w, y)); Rr.append((x + w, y))
        return L + Rr[::-1]
    lerp_ = lambda a, b, t: a + (b - a) * t
    def prism(pts, name='p'):
        n = len(pts); pts = pts if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) > 0 else pts[::-1]; vs = [(x, y, -.6) for x, y in pts] + [(x, y, 1.2) for x, y in pts]; fs = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]; p = mesh(name, vs, fs, None, False); p.hide_render = True; return p
    cuts = [prism(zig(.06, .10, .045)), prism([(.10, -.35), (.52, -.10), (.66, .22), (1.02, .34), (.70, .27), (.46, -.02), (.08, -.22)]), prism([(0, .20), (-.36, .34), (-.55, .16), (-.94, .26), (-.56, .26), (-.36, .43), (0, .32)])]
    crumb = bump(M('#C98A45', .8, 0, .1), 12, .8, .05)
    for ob in [o] + chips:
        apply(ob)
        for c in cuts: b = ob.modifiers.new('b', 'BOOLEAN'); b.operation = 'DIFFERENCE'; b.solver = 'EXACT'; b.object = c
        apply(ob)
    for c in cuts: bpy.data.objects.remove(c)
    # the halves apart: two objects, each bent down to the middle
    bpy.context.view_layer.update()
    for ob in [o] + chips:
        w = ob.matrix_world.copy(); back = w.inverted()
        for v in ob.data.vertices: q = w @ v.co; q.z -= .13 * max(0, 1 - abs(q.x) / 1.42) ** 1.2; v.co = back @ q
    for x, y, z, r in ((.02, -1.36, .02, .055), (.16, -1.44, -.10, .04), (-.12, -1.40, -.16, .05), (.05, -1.4, -.30, .035)): lumps(ball('cr', (x, y, z), (r, r * .8, r * .8), crumb, 14), .7, .5)
@thing('pads', 21, .30)
def pad_star():
    pts = corners(star_pts(5, 1.5, .84, 90), .26, 8); m = grad([(0, '#FFE66A'), (.42, '#FFD02F'), (.75, '#FBAE22'), (1, '#F08A1C')], -.32, .20, 1, .16, 1, .14); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .20
    o = puff('s', pts, .34, m, k=2.1, back=.7, N=240); apply(o); o.rotation_euler = (-pi / 2, 0, 0); o.scale = (1, .88, 1); o.location.z = .14
@thing('pads', 12, .24, size=(3.6, 5.2))
def pad_balloons():
    wood = bump(grad([(0, '#A96A30'), (.5, '#CE8F4C'), (1, '#E6B06A')], 0, .2, 2, .5, .25, .05, .06), 9, .3, .02); br = M('#C98A4A', .55, .1)
    for i, y in enumerate((-.42, -.14, .14, .42)): box('pl', (0, y, .16), (2.70 - .06 * (i % 2), .26, .13), wood, bevel=.045)
    # a woven rim under the boards
    for j in range(3):
        n = 40; strands('w', [[(-1.24 + 2.48 * i / n, -.50 + .035 * (1 if (i + j) % 2 else -1), .06 - j * .085) for i in range(n + 1)]], .046, M(('#D9A05C', '#C48843')[j % 2], .6, .1))
    for i in range(14): x = -1.22 + 2.44 * i / 13; pipe('v', [(x, -.50, .12), (x, -.50, -.18)], .03, br, 2)
    pipe('u', [(-1.24, -.5, -.19), (0, -.5, -.21), (1.24, -.5, -.19)], .05, br, 8)
    for s, c, hi, z in ((-1, '#FF6FA8', '#FFC2DC', 2.86), (1, '#5BB8F5', '#C9EAFF', 3.08)):
        x = s * 1.02; o = lathe('b', [(0, -.86), (.09, -.85), (.34, -.66), (.60, -.32), (.72, .06), (.69, .40), (.50, .68), (.22, .82), (0, .85)], M(c, .10, 1, .16, emit=(srgb(c), .16)), 64, 6); put(o, (x, 0, z), (0, s * 7, 0)); kx = x - s * .11
        ball('k', (kx, 0, z - .89), (.10, .10, .065), M(c, .2, 1), 20); put(ball('g', (x - .22, -.52, z + .34), (.10, .03, .17), glow('#FFFFFF', .9), 20), (x - .22, -.50, z + .34), (-24, -28, 0))
        for y in (-.40, .40): pipe('r', [(kx, 0, z - .90), (kx + s * .06, y * .5, z - 1.7), (s * 1.18, y, .2)], .016, M('#FFF4DC', .6, 0), 8)
        for y in (-.42, .42): ball('kn', (s * 1.18, y, .25), .055, M('#FFF4DC', .6, 0), 16)

# ================= things on the ground =================
def grass_foot(xs, **k):
    for x in xs: tuft(x, rnd.uniform(-.5, -.3), **k)
@thing('things', 13, 1.98)
def mushroom():
    cap = lathe('cap', [(0, 1.16), (.55, 1.13), (1.02, 1.05), (1.26, 1.00), (1.33, 1.10), (1.27, 1.34), (1.05, 1.68), (.70, 1.92), (.32, 2.03), (0, 2.06)], grad([(0, '#C81E2E'), (.35, '#EC3640'), (1, '#FF5B52')], 1.0, 2.06, 2, .14, 1, .12), 96, 6)
    g = M('#FFF0DA', .6, .1, .2); lathe('stem', [(0, 0), (.42, .0), (.52, .10), (.48, .32), (.38, .62), (.36, .90), (.44, 1.16), (0, 1.18)], grad([(0, '#EBD3AE'), (.4, '#FFF3E0'), (1, '#F6E2C2')], 0, 1.1, 2, .55, .15, .25), 64, 6)
    lathe('gills', [(.36, 1.08), (.8, 1.05), (1.20, 1.03)], bump(M('#F7DDBE', .7, 0, .2), 30, .4), 64, 3); lathe('skirt', [(.36, .96), (.50, .86), (.60, .72), (.56, .71), (.44, .82), (.35, .90)], g, 64, 4, lambda a, z: 1 + (.05 * sin(11 * a) if z < .8 else 0)); bpy.context.view_layer.update()
    for a, z, s in ((-90, 1.62, .25), (-38, 1.42, .20), (-142, 1.40, .21), (-72, 1.18, .13), (-112, 1.90, .15), (-60, 1.93, .17), (-8, 1.30, .15), (-172, 1.28, .14), (-106, 1.22, .10), (90, 1.9, .2), (-20, 1.72, .15), (-162, 1.70, .16)):
        o_ = Vector((cos(rad(a)), sin(rad(a)), 0)) * 4; h, p, n, _ = cap.ray_cast(o_ + Vector((0, 0, z)), -o_.normalized())
        if h: d = ball('dot', p, (s, s, .055), M('#FFFDF6', .35, .6, .15), 28); d.rotation_euler = n.to_track_quat('Z', 'Y').to_euler()
    for s in (-1, 1): ball('e', (s * .13, -.385, .50), (.045, .03, .062), M('#3A2030', .08, 1, 0), 20); shine((s * .13 - .015, -.417, .525), .016); ball('ch', (s * .235, -.345, .40), (.05, .02, .034), M('#FFA9A0', .6, 0), 16)
    pipe('mo', [(-.055, -.418, .42), (0, -.428, .385), (.055, -.418, .42)], .014, M('#3A2030', .4, .3), 5)
    grass_foot((-.50, -.22, .30, .55), n=8, h=(.14, .30))

def moss_on(o, box_, n, r=(.07, .15), c=('#5FA83C', '#79C24C', '#4E9434')):   # small cushions on the top of a thing; box_: x0, x1, y0, y1
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); inv = o.matrix_world.inverted()
    for _ in range(n):
        x, y = rnd.uniform(*box_[:2]), rnd.uniform(*box_[2:]); h, p, nn, _i = e.ray_cast(inv @ Vector((x, y, 9)), inv.to_3x3() @ Vector((0, 0, -1)))
        if h: q = rnd.uniform(*r); b = ball('ms', o.matrix_world @ p, (q * 1.2, q, q * .42), soft(rnd.choice(c)), 18); b.rotation_euler = (o.matrix_world.to_3x3() @ nn).to_track_quat('Z', 'Y').to_euler(); lumps(b, .5, .35)
def rings_(R, z=0, n=7, seed=1, cs=('#F2D09A', '#C98F52')):   # the cut face of a trunk, facing up
    k = random.Random(seed); prof, stops = [], []; vs, fs = [], []; S = 96; N = 60
    for i in range(N + 1):
        r = R * i / N
        for j in range(S): a = 2 * pi * j / S; q = r * (1 + .035 * sin(3 * a + 1) * i / N + .02 * sin(7 * a) * i / N); vs.append((q * cos(a), q * sin(a), z + .015 * noise.noise(Vector((q * cos(a) * 3, q * sin(a) * 3, seed)))))
    for i in range(N):
        for j in range(S): q = (j + 1) % S; fs.append((i * S + j, (i + 1) * S + j, (i + 1) * S + q, i * S + q))
    m = mat('rings', (1, 1, 1), .6); t = m.node_tree; a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; t.links.new(a.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color']); o = mesh('rg', vs, fs, m); at = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i in range(N + 1):
        w = (.5 + .5 * cos(2 * pi * n * (i / N) ** 1.15)) ** 3; c = mix(srgb(cs[0]), srgb(cs[1]), w * .75 + .15 * (i / N)); c = mix(c, srgb('#8A5730'), sstep(.93, 1, i / N))
        for j in range(S): at.data[i * S + j].color = (*c, 1)
    return o
def bark(lo=0, hi=1, axis=2, cs=('#6B4024', '#8E5A33', '#A8713F')):
    m = grad([(0, cs[0]), (.5, cs[1]), (1, cs[2])], lo, hi, axis, .85, 0, .05, .5); t = m.node_tree; b = t.nodes['Principled BSDF']; w = t.nodes.new('ShaderNodeTexNoise'); co = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); u = t.nodes.new('ShaderNodeBump'); mp.inputs['Scale'].default_value = tuple(1.2 if i == (0 if axis == 2 and hi > 5 else axis) else 9 for i in range(3)); w.inputs['Scale'].default_value = 1.6; w.inputs['Detail'].default_value = 4
    u.inputs['Strength'].default_value = .9; u.inputs['Distance'].default_value = .10; t.links.new(co.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], w.inputs['Vector']); t.links.new(w.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal']); return m
def on_roll(R, t, a, h=0): s = (R + h) * sin(rad(a)); return Vector((t * cos(rad(20)) - s * sin(rad(20)), -t * sin(rad(20)) - s * cos(rad(20)), R + (R + h) * cos(rad(a))))   # a point on a roll that lies as the log does: t along it, a degrees from its top towards us
def poured(R, L, reach, r, step=.075, back=-40):   # balls for a thick coat on its back, down to reach(t) degrees
    out = []
    for i in range(int(L / step) + 1):
        t = -L / 2 + i * step; e = reach(t); n = max(2, int(rad(e - back) * R / step)); out += [(on_roll(R, t, back + (e - back) * j / n, -.01), (r, r, r)) for j in range(n + 1)]
    return out
def on_skin(o, R, t, a, h=0):   # the same place on what was poured over it
    p, q = on_roll(R, t, a, .6), on_roll(R, t, a); d = (q - p).normalized(); hit, c, n, _ = o.ray_cast(p, d); return (c if hit else q) - d * h
def log_(snow=False):
    R, L = .46, 2.36; o = lathe('l', [(0, 0), (R * .96, 0), (R, .05), (R * .97, L * .35), (R * 1.02, L * .7), (R, L - .05), (R * .96, L), (0, L)], bark(0, L, 2), 72, 4, lambda a, z: 1 + .035 * sin(6 * a + z * 2) + .02 * sin(11 * a - z * 3)); a = rings_(R * .93, L + .012, 6, 3); b = rings_(R * .93, L + .012, 6, 5); b.rotation_euler = (pi, 0, 0); b.location.z = L
    kn = lathe('k', [(0, 0), (.15, 0), (.16, .22), (.13, .24), (0, .22)], bark(0, .3), 32, 3); put(kn, (0, -.40, L * .36), (76, 0, 0)); kr = put(rings_(.12, .245, 3, 9), (0, -.40, L * .36), (76, 0, 0))
    g = group([o, a, b, kn, kr], (-L / 2 * cos(rad(20)), L / 2 * sin(rad(20)), R), (0, 90, -20));
    if snow:   # a thick cap along its back, a little drift at the foot
        k = random.Random(4); w = M('#F3F8FF', .75, .05, .35, emit=(srgb('#E6F0FF'), .16)); reach = lambda t: 38 + 13 * sin(t * 4.1 + .6) + 10 * sin(t * 7.3 + 2) + 5 * sin(t * 13)
        c = blob('sc', poured(.46, 2.30, reach, .085) + [(on_roll(.46, t, a, .05), (.20, .17, .10)) for t, a in ((-.85, 0), (-.45, 6), (.05, -4), (.50, 4), (.92, 0))], res=.03, thr=.8); smooth(c, 4); lumps(c, .2, .02); c.data.materials.append(w); bpy.context.view_layer.update()
        d = blob('sd', [((*on_roll(.46, t, 90, -.02 + q)[:2], .06), (r * 1.7, r, r * .6)) for t, r, q in ((-1.05, .17, .02), (-.80, .13, .06), (-.10, .10, .05), (.08, .13, .05), (.30, .09, .06), (.92, .15, .02), (1.12, .19, .0))], res=.03, thr=.8); smooth(d, 3); d.data.materials.append(w)
        for q in range(26): t = k.uniform(-1.1, 1.1); ball('gl', on_skin(c, .46, t, k.uniform(-5, reach(t) - 6)), k.uniform(.006, .011), glow('#FFFFFF', 3), 8)
        return
    moss_on(o, (-.85, -.10, -.16, .30), 26, (.05, .12)); moss_on(o, (.55, .95, -.25, .10), 10, (.05, .10)); grass_foot((-.95, -.2, .85), n=7, h=(.12, .26))
    for x, h in ((.28, .24), (.44, .17)): put(lathe('m', [(0, 0), (.04, 0), (.035, h * .7), (0, h * .7)], M('#FFF0DA', .5, .1), 20, 3), (x, -.08, .88)); put(lathe('mc', [(0, h * .55), (.11, h * .55), (.12, h * .68), (.07, h * .95), (0, h)], M('#F0503C', .2, .8), 32, 4), (x, -.08, .88))
@thing('things', 11)
def log(): log_()
@thing('things', 11)
def snowlog(): log_(True)
@thing('things', 11)
def swissroll():   # lies as the log does
    R, L = .47, 2.30; sp = bump(grad([(0, '#D9943F'), (.5, '#EDB45E'), (1, '#F7CB7C')], -R, R, 0, .7, .1, .15, .3), 16, .6, .03); o = lathe('r', [(0, 0), (R * .90, 0), (R, .05), (R * .99, L * .5), (R, L - .05), (R * .90, L), (0, L)], sp, 72, 4)
    def end(z, turn):   # sponge and cream wound up
        N, S = 70, 120; vs, fs = [], []; m = mat('sw', (1, 1, 1), .6, sub=.12); t = m.node_tree; vc = t.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; t.links.new(vc.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color']); cs = []
        for i in range(N + 1):
            for j in range(S): r, a = R * .93 * i / N, 2 * pi * j / S; w = (i / N * 3.3 - turn * a / (2 * pi)) % 1; c = sstep(.52, .60, w) * sstep(1.0, .92, w); c = c * sstep(1.0, .95, i / N); vs.append((r * cos(a), r * sin(a), z + turn * .022 * c)); cs.append((*mix(srgb('#E9AE58'), srgb('#FFF6EA'), c), 1))
        for i in range(N):
            for j in range(S): q = (j + 1) % S; fs.append((i * S + j, (i + 1) * S + j, (i + 1) * S + q, i * S + q))
        e = mesh('e', vs, fs, m); e.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.array(cs, np.float32).ravel()); return e
    group([o, end(L + .012, 1), end(-.012, -1)], (-L / 2 * cos(rad(20)), L / 2 * sin(rad(20)), R), (0, 90, -20)); g = M('#FF7FB4', .14, .9, .2, emit=(srgb('#FF6FA8'), .14)); k = random.Random(8)
    drip = [(-1.06 + .152 * j, e) for j, e in enumerate((52, 40, 66, 44, 58, 38, 72, 46, 40, 63, 42, 54, 38, 68, 45))]
    reach = lambda t: 34 + sum((e - 34) * math.exp(-((t - x) / .052) ** 2) for x, e in drip)
    ic = blob('ic', poured(R, 2.12, reach, .062, .05), res=.024, thr=.8); smooth(ic, 3); ic.data.materials.append(g); bpy.context.view_layer.update()
    for t in (-.72, 0, .72): p = on_skin(ic, R, t, 0, -.03); put(lathe('cr', [(0, 0), (.17, 0), (.18, .05), (.11, .13), (.03, .20), (0, .21)], M('#FFFBF2', .5, .3, .2), 48, 4, lambda a, q: 1 + .10 * sin(7 * a + q * 14)), p); ball('ch', p + Vector((0, 0, .24)), .085, M('#E8253C', .10, 1, .1), 24)
    for i in range(46): t, a = k.uniform(-1.0, 1.0), k.uniform(-8, 30); c = on_skin(ic, R, t, a, .004); e = k.uniform(0, 6.28); u, v = on_roll(R, t + .1, a) - on_roll(R, t, a), on_roll(R, t, a + 8) - on_roll(R, t, a); q = (u.normalized() * cos(e) + v.normalized() * sin(e)) * .034; pipe('sp', [c - q, c, c + q], .015, M(k.choice(('#FFE45C', '#6FD6F2', '#FFFFFF', '#8FE08A', '#B99BFF')), .25, .7), 1)

# ================= what flies towards him: from the right to the left, two moments each, both in the same box =================
def flyer(f):
    for i in (0, 1): n = f'{f.__name__.replace("_", "-")}-{i}'; GROUPS['things'].append(n); MADE[n] = dict(f=lambda f=f, i=i: f(i), el=6, stand=None, box=(1.92, 1.60))
    return f
def looks(c, r, e=.07, eyes=(24, 12), cheek='#FF9DB0', smile=-14, out=1.03, drum=False):   # eyes, cheeks and a smile on an egg that looks along -x
    at = lambda az, el, up=1.0: Vector(c) + Vector((-r[0] * cos(rad(az)) * (1 if drum else cos(rad(el))), -r[1] * sin(rad(az)) * (1 if drum else cos(rad(el))), r[2] * sin(rad(el)))) * up
    for s in (1, -1): p = at(s * eyes[0], eyes[1], .975); ball('e', p, (e * .8, e * .8, e * 1.15), M('#2B1C22', .06, 1, 0), 24); shine(p + Vector((-e * .45, -e * .62, e * .5)), e * .28); shine(p + Vector((-e * .50, -e * .60, -e * .35)), e * .13); p = at(s * (eyes[0] + 21), smile + 4, .985); ball('ck', p, (e * .7, e * .7, e * .5), M(cheek, .6, 0), 16)
    if smile: pipe('m', [at(a, smile - 6 * cos(rad(a * 6)), out) for a in (-14, -7, 0, 7, 14)], .016, M('#4A2630', .4, .2), 5)
def wing(l, w, m, at, up, back=0, out=0, th=.03):   # a rounded wing; up: its angle in our plane (90 straight up, 0 back), out: towards us
    pts = [(w / 2 * sin(pi * t) ** .7 * (.55 + .6 * t) * s, l * t) for s, r in ((1, 1), (-1, -1)) for t in [i / 24 for i in range(25)][::r]]; o = puff('w', pts, th, m, k=2.2, back=1, c=(0, l * .5), N=96, rings=6); o.location = at; o.rotation_euler = Euler((rad(out), rad(90 - up), 0)); return o
@flyer
def fly_meadow(i):   # a round fluffy bee
    r = (.50, .42, .42); b = blob('b', [((0, 0, 0), r), ((-.22, 0, .02), (.36, .36, .36))], res=.05); smooth(b, 3); Y, B = srgb('#FFB52E'), srgb('#4A2C1E'); paint(b, lambda co: mix(Y, B, sstep(.15, .5, sin(co.x * 16 + 1.0)) * sstep(-.24, -.12, co.x))); weigh(b, 'len', lambda co, n: .35 + .65 * sstep(-.36, -.10, co.x)); fur(b, length=6.5, count=1500, kids=34, comb=(.55, 0, -.1), clump=.12, rough=.02, len_group='len', seed=3, thick=1.25); all_ = [b]
    pre = set(bpy.data.objects); looks((-.04, 0, .02), (.56, .41, .42), .088, out=1.07); m = mat('wing', srgb('#DDF3FF'), .08, coat=1, emit=(srgb('#CFEFFF'), .22), alpha=.62)
    for y, d in ((-.16, 0), (.16, 14)): wing(.62, .42, m, (.06, y, .36), (78, 20)[i] + d, out=(6, 38)[i] * (1 if y < 0 else -1)); wing(.42, .30, m, (.20, y, .33), (48, -6)[i] + d, out=(6, 38)[i] * (1 if y < 0 else -1))
    for y in (-.11, .11): pipe('an', [(-.36, y, .36), (-.48, y * 1.3, .52), (-.60, y * 1.6, .54)], .016, M('#4A2C1E', .4, .3), 5); ball('at', (-.61, y * 1.6, .54), .042, M('#4A2C1E', .3, .6), 16)
    lathe_ = put(lathe('st', [(0, 0), (.05, 0), (0, .14)], M('#4A2C1E', .3, .6), 16, 0), (.52, 0, 0), (0, 90, 0)); group([b] + [o for o in bpy.data.objects if o not in pre and o is not b and o not in KEEP], (.05, 0, -.14), (0, 0, 34), .87)
@flyer
def fly_sand(i):   # a little white gull
    pre = set(bpy.data.objects); w = M('#FFFFFF', .55, .2, .2, emit=(srgb('#FFFFFF'), .10)); b = blob('b', [((.05, 0, -.02), (.46, .28, .26)), ((-.36, 0, .16), (.27, .25, .25)), ((-.18, 0, .06), (.27, .25, .24)), ((.42, 0, .02), (.22, .15, .11)), ((.62, 0, .05), (.16, .13, .05))], res=.035, thr=.9); smooth(b, 5); b.data.materials.append(w)
    looks((-.36, 0, .17), (.245, .225, .23), .055, (38, 12), smile=0); bk = lathe('bk', [(0, 0), (.075, 0), (.066, .08), (.034, .17), (0, .20)], M('#FF9A2E', .25, .7), 24, 4); put(bk, (-.58, 0, .13), (0, -98, 0)); g = grad([(0, '#FFFFFF'), (.30, '#C3CEDC'), (.74, '#A7B5C8'), (.80, '#39404E'), (1, '#39404E')], 0, .76, 2, .5, .2, .1)
    for y, d in ((-.18, 0), (.18, 16)): wing(.76, .32, g, (.02, y, .14), (66, -30)[i] + d * (1 if i == 0 else -1.2), out=(8, 30)[i] * (1 if y < 0 else -1), th=.035)
    for y in (-.07, .07): pipe('l', [(.14, y, -.22), (.30, y, -.30), (.42, y, -.29)], .018, M('#FF9A2E', .4, .4), 4)
    group([o for o in bpy.data.objects if o not in pre], (0, 0, (-.16, .06)[i]), (0, -4, 34), .98)
@flyer
def fly_snow(i):   # a robin in a scarf
    pre = set(bpy.data.objects); b = blob('b', [((.02, 0, -.06), (.42, .36, .36)), ((-.20, 0, .20), (.30, .29, .28)), ((.36, 0, -.06), (.22, .18, .14))], res=.035, thr=.85); smooth(b, 4); m = mat('rb', (1, 1, 1), .7, sub=.1, emit=(srgb('#8A5E44'), .05)); t = m.node_tree; vc = t.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; t.links.new(vc.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color']); b.data.materials.append(m)
    red, br, cr = srgb('#F0562A'), srgb('#8B5E42'), srgb('#FFF1DF'); paint(b, lambda c: mix(mix(br, cr, sstep(-.12, -.26, c.z) * sstep(-.35, -.05, c.x)), red, sstep(1.08, .88, math.hypot((c.x + .42) / .40, (c.z - .02) / .36) + .1 * noise.noise(c * 6)))); looks((-.21, 0, .20), (.29, .275, .27), .058, (34, 16), smile=0, cheek='#FF8A6A'); put(lathe('bk', [(0, 0), (.05, 0), (.03, .08), (0, .13)], M('#5A4438', .3, .5), 20, 3), (-.49, 0, .17), (0, -96, 0)); wg = grad([(0, '#9A6A4C'), (.6, '#7A5038'), (1, '#5E3B2A')], 0, .55, 2, .6, .1, .08)
    for y, d in ((-.26, 0), (.26, 14)): wing(.56, .32, wg, (.10, y, .08), (62, -26)[i] + d * (1 if i == 0 else -1), out=(10, 26)[i] * (1 if y < 0 else -1), th=.04)
    for y in (-.06, .0, .06): put(puff('t', oval(.07, .22, 32), .025, wg), (.62, y, -.02 - abs(y) * .2), (0, 82, 0))
    sc = M('#3E8FE0', .8, 0, .12); sw = M('#FFFFFF', .8, 0, .12); o = ring('s', .35, .066, sc, (-.10, 0, .07), (0, -38, 0)); o.scale = (1.0, 1.03, 1.35); up_ = (0, .16)[i]
    for j in range(6): a = j * .088; box('sf', (-.04 + a, -.40 - .012 * j, .02 + up_ * min(1, a * 4) + .03 * sin(j * 1.2 + i * 2)), (.095, .035, .135), (sc, sw)[j % 2], (0, rad(-6 + 14 * sin(j * 1.2 + i * 2 + 1.4)), 0), .015)
    group([o for o in bpy.data.objects if o not in pre], (0, 0, -.08), (0, 0, 34), 1.06)
@flyer
def fly_candy(i):   # a marshmallow with wings of sugar
    pre = set(bpy.data.objects); o = lathe('m', [(0, -.36), (.26, -.36), (.37, -.31), (.40, -.18), (.39, 0), (.40, .18), (.37, .31), (.26, .36), (0, .36)], grad([(0, '#FF9CC6'), (.44, '#FFB3D3'), (.50, '#FFFFFF'), (1, '#FFFFFF')], -.36, .36, 2, .65, .1, .4), 64, 6); looks((0, 0, .06), (.405, .405, .30), .078, (24, 14), smile=-22, cheek='#FF6FA6', out=1.0, drum=True); sg = mat('sg', srgb('#FFD3EC'), .06, coat=1, emit=(srgb('#FFC2E4'), .30), alpha=.74); k = random.Random(3)
    for y, d in ((-.30, 0), (.30, 16)):
        for l, w, u in ((.58, .40, (70, 16)), (.40, .30, (34, -18))): wg = wing(l, w, sg, (.14, y, .10), u[i] + d, out=(8, 34)[i] * (1 if y < 0 else -1), th=.04); bpy.context.view_layer.update(); [ball('sp', wg.matrix_world @ Vector((k.uniform(-w * .26, w * .26), -.045, l * k.uniform(.35, .85))), .014, M('#FFFFFF', .1, 1, 0, emit=(srgb('#FFFFFF'), .6)), 8) for _ in range(7)]
    for j in range(16): a, z = k.uniform(3.4, 6.2), k.uniform(.18, .36); r_ = .36 if z < .32 else .2; c = Vector((r_ * cos(a) * 1.06, r_ * sin(a) * 1.06, z if z < .32 else .37)); q = Vector((k.uniform(-1, 1), k.uniform(-.3, .3), k.uniform(-1, 1))).normalized() * .03; pipe('s', [c - q, c, c + q], .013, M(k.choice(('#FFE45C', '#6FD6F2', '#8FE08A', '#B99BFF', '#FF6A8C')), .25, .7), 1)
    group([q for q in bpy.data.objects if q not in pre], (-.06, 0, (-.10, -.02)[i]), (0, (-4, 4)[i], 36), 1.14)
@flyer
def fly_moon(i):   # a small flying saucer with someone friendly in it
    pre = set(bpy.data.objects); lathe('s', [(0, -.24), (.20, -.23), (.46, -.15), (.72, -.03), (.80, .03), (.74, .09), (.50, .15), (.42, .165), (0, .18)], grad([(0, '#7C6BD6'), (.45, '#A99BF0'), (.62, '#E9E4FF'), (1, '#C7BCF7')], -.24, .19, 2, .16, 1, .05), 80, 6); ring('r', .435, .035, M('#FF8FC4', .2, 1), (0, 0, .175)); lit = ('#FFE45C', '#FF7FC0', '#6FF0E0')
    for j in range(12): a = 2 * pi * (j + .5) / 12; on = (j + i) % 2 == 0; ball('l', (.795 * cos(a), .795 * sin(a), .03), .056, glow(lit[j // 2 % 3], 1.5) if on else M('#5A4E96', .2, .9), 18)
    ball('al', (0, 0, .32), (.215, .20, .235), M('#8FE36B', .4, .4, .2, emit=(srgb('#8FE36B'), .16)), 32); looks((0, 0, .34), (.215, .20, .225), .056, (25, 10), smile=-18, cheek='#FF9DB4')
    for y in (-.06, .06): pipe('an', [(0, y, .50), (-.02, y * 1.6, .62)], .013, M('#6CC24A', .4, .4), 3); ball('at', (-.02, y * 1.6, .635), .03, M('#FFE45C', .2, .8, emit=(srgb('#FFE45C'), .5)), 14)
    ball('dome', (0, 0, .18), (.42, .42, .52), mat('dome', srgb('#D6F3FF'), .02, coat=1, alpha=.20, emit=(srgb('#BFEFFF'), .12)), 48); ball('hl', (.27, -.16, .47), (.022, .02, .07), glow('#FFFFFF', 1.0), 16).rotation_euler = (0, rad(-32), 0); ball('eng', (0, 0, -.235), (.20, .20, .045), glow('#7FF3FF', (1.3, .7)[i]), 28)
    group([q for q in bpy.data.objects if q not in pre], (0, 0, -.18), (6, (-5, -3)[i], 32), .98)
@thing('things', 11)
def rock():
    m = grad([(0, '#6E6C80'), (.45, '#9A98AC'), (1, '#C9C7D6')], 0, 1.6, 2, .8, 0, .05, .35); bump(m, 5, .45, .08); o = blob('r', [((-.20, 0, .62), (.92, .66, .74)), ((.55, -.05, .42), (.70, .56, .52)), ((-.78, .05, .34), (.48, .46, .42)), ((.05, .05, 1.02), (.56, .48, .46))], res=.05, thr=.75); smooth(o, 3); lumps(o, .55, .26, 1); o.data.materials.clear(); o.data.materials.append(m); o.location.z = -.08
    moss_on(o, (-.50, .36, -.40, .30), 34); moss_on(o, (.72, 1.0, -.40, .10), 9, (.05, .10)); grass_foot((-1.05, -.75, .35, 1.0), n=8, h=(.14, .32))
@thing('things', 9)
def hay():
    R, D = 1.14, .95; base = bump(M('#D9A93E', .9, 0, .1), 26, .7, .04); put(lathe('b', [(0, 0), (R * .9, 0), (R, .08), (R, D - .08), (R * .9, D), (0, D)], base, 72, 3), (0, D / 2, R), (90, 0, 0)); cs = ('#F2CC62', '#E3B244', '#FBE08C', '#C9962F'); k = random.Random(3); L = {c: [] for c in cs}
    for i in range(1500):   # the wound face
        u = k.random() ** .55; r0 = R * .98 * u; a0 = k.random() * 6.283; ln = k.uniform(.18, .55) / max(.16, r0); wob = k.uniform(-.03, .03); y = -D / 2 - k.uniform(.0, .05) - .05 * (1 - u * u); n = 6
        rr = r0 + .035 * sin(r0 * 38); L[k.choice(cs)].append([((rr + wob * t / n) * cos(a0 + ln * t / n), y - .02 * sin(pi * t / n), R + (rr + wob * t / n) * sin(a0 + ln * t / n)) for t in range(n + 1)])
    for i in range(700):   # its round side
        a0 = k.random() * 6.283; ln = k.uniform(.2, .5); y = k.uniform(-D / 2, D / 2); q = R + k.uniform(0, .04); L[k.choice(cs)].append([(q * cos(a0 + ln * t / 5), y + k.uniform(-.01, .01), R + q * sin(a0 + ln * t / 5)) for t in range(6)])
    for i in range(170):   # ends that stick out
        a = k.random() * 6.283; y = k.uniform(-D / 2, .2); q = R * .97; l = k.uniform(.08, .24); b = a + k.uniform(-1.1, 1.1); L[k.choice(cs)].append([(q * cos(a) + l * t / 3 * cos(b), y - .03 * t, max(.02, R + q * sin(a) + l * t / 3 * sin(b))) for t in range(4)])
    for i in range(70): x = k.uniform(-1.05, 1.05); a = k.uniform(-.4, .4); l = k.uniform(.15, .4); L[k.choice(cs)].append([(x + l * t / 3 * cos(a), -.45 + k.uniform(-.12, .1), .02 + .05 * sin(pi * t / 3)) for t in range(4)])
    for c in cs: strands('s', L[c], .013, soft(c), .5)
@thing('things', 25, size=(3.6, 2.2))
def puddle():
    def out(k): return [((1.26 + .05 * sin(3 * a + 1)) * k * cos(a), (.62 + .045 * sin(3 * a + 2.4) + .03 * sin(4 * a)) * k * sin(a)) for a in [2 * pi * i / 96 for i in range(96)]]
    e = puff('e', out(1.0), .07, bump(M('#A9743F', .7, .2), 10, .5, .04), k=2.2, N=300); e.rotation_euler = (-pi / 2, 0, 0); m = grad([(0, '#2F86DA'), (.45, '#57B4F0'), (1, '#BDEBFF')], -.6, .6, 2, .05, 1, .05, .5); w = puff('w', out(.90), .085, m, k=4, N=300); w.rotation_euler = (-pi / 2, 0, 0); w.location.z = .012
    for x, y, q in ((-.42, .02, .30), (-.42, .02, .16), (.52, -.12, .20)): o = ring('rp', q, .010, glow('#E9FAFF', .9), (x, y, .094)); o.scale.z = .5
    for x, y, r in ((-.10, .22, .14), (.80, .10, .10)): ball('gl', (x, y, .092), (r, r * .28, .008), glow('#FFFFFF', .9), 20)
    for x, y, r in ((-1.30, -.30, .06), (1.34, -.20, .05), (1.20, -.42, .035)): ball('dr', (x, y, r * .7), (r, r, r * .75), M('#6FC3F5', .05, 1), 20)
@thing('things', 14)
def stump():
    o = lathe('s', [(0, 0), (1.12, 0), (1.06, .08), (.84, .26), (.74, .55), (.72, .95), (.75, 1.14), (.70, 1.20), (0, 1.20)], bark(0, 1.2), 96, 6, lambda a, z: 1 + (.16 * max(0, 1 - z / .7)) * sin(5 * a + .6) + .03 * sin(9 * a + z * 2) + .015 * sin(17 * a)); rings_(.685, 1.215, 8, 4)
    moss_on(o, (-1.12, -.62, -.6, -.1), 16, (.06, .12)); moss_on(o, (.72, 1.1, -.55, -.1), 12, (.06, .11))
    pipe('t', [(.62, -.30, .86), (.86, -.42, 1.02), (.98, -.44, 1.24)], [.045, .03, .012], M('#8E5A33', .7, 0), 6)
    for a, l in ((38, .36), (-22, .30)): put(leaf('lf', .22, l, M('#6CC04A', .35, .4), .25), (.97, -.45, 1.20), (12, a, 0))
    grass_foot((-1.0, -.62, .1, .72, 1.08), n=8, h=(.14, .32))
@thing('things', 10)
def sandcastle():
    k = random.Random(8); m = bump(grad([(0, '#D9A75C'), (.4, '#EFC987'), (1, '#FBE3B0')], 0, 2.0, 2, .95, 0, .1, .25), 60, .55, .03); T = []
    def tower(x, y, r, h, n=7):
        T.append(put(lathe('t', [(0, 0), (r * 1.12, 0), (r * 1.04, .1), (r * .92, h - .22), (r * 1.10, h - .14), (r * 1.10, h), (r * .86, h), (r * .86, h - .10), (0, h - .10)], m, 48, 3), (x, y, 0)))
        for i in range(n): a = 2 * pi * (i + .25) / n; T.append(box('c', (x + r * .97 * cos(a), y + r * .97 * sin(a), h + .06), (.17, .17, .18), m, (0, 0, a), .035))
    tower(-.80, -.05, .40, 1.10); tower(.80, -.05, .40, 1.10); tower(0, .30, .46, 1.62, 8); T.append(box('w', (0, -.16, .38), (1.5, .36, .78), m, bevel=.05))
    for x in (-.32, 0, .32): T.append(box('c', (x, -.16, .82), (.17, .34, .18), m, bevel=.035))
    heap = blob('h', [((0, 0, .02), (1.24, .74, .15)), ((-.7, -.35, .04), (.5, .4, .14)), ((.75, -.35, .04), (.48, .4, .13))], res=.06, thr=.8); lumps(heap, .2, .05); heap.data.materials.append(m)
    dk = M('#8C5A2C', .9, 0); put(slab('d', [(-.17, 0), (.17, 0)] + [(.17 * cos(a), .30 + .17 * sin(a)) for a in [pi * i / 12 for i in range(13)]], .06, dk, .015), (0, -.36, .06))
    for x, z in ((-.8, .66), (.8, .66)): put(slab('d', oval(.075, .12, 24), .05, dk, .012), (x, -.43, z))
    put(slab('d', oval(.085, .13, 24), .05, dk, .012), (0, -.155, 1.22))
    pipe('p', [(0, .30, 1.5), (0, .30, 2.35)], .022, M('#FFF6E4', .4, .4), 2); put(slab('f', corners([(0, .17), (.46, 0), (0, -.17)], .03), .035, M('#FF5C8D', .3, .5), .012), (.02, .30, 2.17))
    for x, z, c in ((-.55, .28, '#FF9FB6'), (.52, .30, '#FFC2A1')):   # shells in the wall
        shell3(x, -.36, z, .62, c, (0, 14 if x < 0 else -14, 0))
    st = puff('st', corners(star_pts(5, .20, .10), .04), .06, bump(M('#FF8A4C', .6, .1), 40, .5, .02)); put(st, (1.02, -.62, .20), (-28, 14, 0))
@thing('things', 9)
def snowpile():
    k = random.Random(4); bs = [((0, 0, .30), (1.16, .72, .46)), ((-.25, 0, .72), (.72, .56, .50)), ((.32, 0, .58), (.68, .52, .44)), ((-.12, 0, 1.08), (.42, .40, .36))] + [((k.uniform(-1.05, 1.05), k.uniform(-.55, -.2), k.uniform(.05, .25)), (k.uniform(.16, .28),) * 3) for _ in range(12)]
    o = blob('s', bs, res=.05, thr=.85); smooth(o, 4); lumps(o, .35, .07, 3); m = grad([(0, '#A9C8F2'), (.35, '#DDEBFB'), (.7, '#FFFFFF'), (1, '#FFFFFF')], 0, 1.35, 2, .75, .05, .35, .2); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .14; bump(m, 34, .30, .02); o.data.materials.append(m)
    for x, y, r in ((.98, -.55, .17), (1.20, -.42, .11), (-1.12, -.48, .13)): b = ball('b', (x, y, r * .85), r, m); lumps(b, .8, .18)
    apply(o); bpy.context.view_layer.update()
    for i in range(46):   # glitter
        x, z = k.uniform(-1.05, 1.05), k.uniform(.1, 1.35); h, p, n, _ = o.ray_cast(Vector((x, -4, z)), Vector((0, 1, 0)))
        if h: ball('g', p + n * .004, k.uniform(.008, .017), glow('#FFFFFF', 3), 8)
@thing('things', 11)
def gumdrop():
    m = M('#38C98C', .22, .6, .35, emit=(srgb('#38C98C'), .14)); o = lathe('g', [(0, 0), (.94, 0), (1.05, .07), (1.06, .22), (.98, .62), (.84, 1.10), (.62, 1.48), (.34, 1.70), (0, 1.76)], m, 96, 6); k = random.Random(5); ps = []; apply(o); me = o.data; area_ = [p.area for p in me.polygons]
    for p in k.choices(list(me.polygons), area_, k=2900):
        c = p.center + Vector((k.uniform(-.02, .02), k.uniform(-.02, .02), k.uniform(-.02, .02)))
        if c.z > .02: ps.append((c, k.uniform(.6, 1.25), (k.random() * 6, k.random() * 6, k.random() * 6), 0))
    s = box('s', (0, 0, 0), (.025, .025, .025), M('#F4FFF9', .12, .6, .2, emit=(srgb('#FFFFFF'), .35)), bevel=0); scatter('sg', [s], ps)
@thing('things', 10)
def moonrock():
    m = grad([(0, '#6C6684'), (.5, '#9C96B4'), (1, '#D3CEE2')], 0, 1.7, 2, .85, 0, .05, .35); bump(m, 7, .5, .07); o = blob('r', [((-.25, 0, .55), (.80, .62, .70)), ((.52, 0, .38), (.68, .54, .46)), ((-.40, 0, 1.12), (.46, .42, .52)), ((.88, .05, .20), (.42, .40, .30))], res=.045, thr=.75); smooth(o, 2); lumps(o, .4, .20, 2); apply(o); bpy.context.view_layer.update()
    # little craters
    cs = []
    for x, z, r in ((-.42, .92, .20), (.42, .50, .17), (-.70, .42, .14), (.02, .34, .12), (.86, .26, .10), (-.12, 1.22, .10)):
        h, p, n, _ = o.ray_cast(Vector((x, -4, z)), Vector((0, 1, 0)))
        if h: cs.append((p, r, n))
    for v in o.data.vertices:
        q = v.co.copy()
        for p, r, n in cs: u = q - p; d = (u - n * u.dot(n)).length / r; v.co -= n * (r * (.50 * max(0, 1 - d * d) ** .8 - .13 * math.exp(-((d - 1.12) / .20) ** 2)) if abs(u.dot(n)) < r * 1.2 else 0)
    o.data.materials.append(m)
    for x, y, z, l, w, a, b, c in ((.42, -.02, .70, .66, .13, 6, 12, '#5FE3F2'), (.62, -.06, .60, .48, .10, 10, 34, '#7BC8FF'), (.24, -.08, .74, .42, .09, 8, -16, '#B48CFF')):
        g = lathe('c', [(0, 0), (w, 0), (w * 1.1, l * .72), (0, l)], M(c, .08, 1, .1, emit=(srgb(c), .28)), 6, 0); [setattr(p, 'use_smooth', False) for p in g.data.polygons]; put(g, (x, y, z), (a, b, 0))
    for x, r in ((-1.12, .10), (1.22, .08), (-.92, .06)): lumps(ball('p', (x, -.35, r * .6), (r * 1.2, r, r * .8), m, 20), .8, .4)
def disc_glow(R, cs=('#8A4E22', '#4A2816', '#1C0F10')):   # the end of the tunnel: light from the room behind
    m = mat('hole', (0, 0, 0), 1, emit=((1, 1, 1), 1)); t = m.node_tree; b = t.nodes['Principled BSDF']; co, ln, r = (t.nodes.new('ShaderNode' + n) for n in ('TexCoord', 'VectorMath', 'ValToRGB')); ln.operation = 'DISTANCE'; ln.inputs[1].default_value = (0, -R * .55, 0)
    t.links.new(co.outputs['Object'], ln.inputs[0]); t.links.new(ln.outputs['Value'], r.inputs[0]); e = r.color_ramp.elements; e[0].position, e[1].position = 0, 1; e[0].color, e[1].color = (*srgb(cs[0]), 1), (*srgb(cs[2]), 1); q = e.new(.5); q.color = (*srgb(cs[1]), 1); t.links.new(r.outputs[0], b.inputs['Emission Color']); return cyl('dk', (0, 0, 0), R * 1.02, .05, m, bevel=0)
@thing('things', 9, size=(5.0, 4.4))
def burrow():
    k = random.Random(9); W, Hh = 1.92, 2.62
    def top(x, y): u = (x / W) ** 2 + (y / 1.35) ** 2; return Hh * max(0, 1 - u ** 1.25) ** .62
    N = 90; vs, fs = [], []
    for i in range(N + 1):
        for j in range(N + 1): r, a = i / N, 2 * pi * j / N; r = r ** .7; x, y = W * r * cos(a), 1.35 * r * sin(a); vs.append((x, y, top(x, y) * (1 + .03 * noise.noise(Vector((x * 1.5, y * 1.5, 3))))))
    for i in range(N):
        for j in range(N):
            q = i * (N + 1) + j; f = (q, q + N + 1, q + N + 2, q + 1); mx, my, mz = (sum(vs[c][d] for c in f) / 4 for d in range(3))
            if my > 0 or math.hypot(mx, mz - 1.02) > .92: fs.append(f)   # a hole where the door is
    hill = mesh('hill', vs, fs, bump(grad([(0, '#4E8F33'), (1, '#6DB546')], 0, Hh, 2, .9, 0, .05, .4), 9, .5, .06))
    # the door: a round tunnel with a wooden rim, set upright into the front
    dz, R, y0 = 1.02, .80, -1.30; soil = bump(grad([(0, '#5A3820'), (1, '#8A5932')], -.9, .9, 2, .9, 0, .05, .5), 9, .7, .06)
    put(hollow('col', [(R * .96, -.30), (R + .24, -.26), (R + .30, 0), (R + .27, .7), (R + .2, 1.2), (R * .96, 1.2)], soil, 72, 4, lambda a, z: 1 + .02 * sin(5 * a)), (0, y0, dz), (-90, 0, 0))
    deep = grad([(0, '#8A5A34'), (.45, '#4A2C1C'), (1, '#140B12')], -.2, .6, 2, .95, 0, 0); deep.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .5; dark = disc_glow(R); put(dark, (0, y0 + .62, dz), (90, 0, 0)); put(hollow('in', [(R * 1.0, -.2), (R * .99, .2), (R * .97, .62)], deep, 64, 3), (0, y0, dz), (-90, 0, 0))
    n = 15; wd = [bark(-1, 1, 0, c) for c in (('#7A4A28', '#A66C3C', '#C98C52'), ('#8A5630', '#B87A45', '#D79C60'))]
    for i in range(n):   # the rim: short logs side by side
        a = 2 * pi * (i + .5) / n; c = put(cyl('lg', (0, 0, 0), .115, .50, wd[i % 2], seg=20, bevel=.03), (( R + .10) * cos(a), y0 - .20, dz + (R + .10) * sin(a)), (90, 0, 0)); c.scale = (1.42, 1.0, 1); c.rotation_euler = (pi / 2, 0, 0); c.rotation_euler.rotate(Euler((0, -(a - pi / 2), 0)))
    # grass all over, longer at the foot
    protos = [tuft_mesh(f't{i}', [soft(c) for c in cs], 24, .06, (.12, .26), .012, i) for i, cs in enumerate((('#5DB843', '#7CCB4A', '#4AA53A'), ('#6CC24A', '#9BDD62', '#54AE3E'), ('#4FA83A', '#74C748', '#8AD655')))]; pl = []
    for i in range(6200):
        x, y = k.uniform(-W, W), k.uniform(-1.4, 1.2); z = top(x, y)
        if z <= .001 and k.random() > .0: continue
        if math.hypot(x, z - dz) < R + .28 and y < 0: continue
        e = .02; nx, ny = (top(x - e, y) - top(x + e, y)) / (2 * e), (top(x, y - e) - top(x, y + e)) / (2 * e); nn = Vector((nx * .55, ny * .55, 1)).normalized(); q = nn.to_track_quat('Z', 'Y').to_matrix() @ Euler((0, 0, k.random() * 6.28)).to_matrix(); pl.append(((x, y, z - .02), k.uniform(.65, 1.15), q, k.randrange(3)))
    for i in range(150):   # the foot
        x = k.uniform(-W * 1.02, W * 1.02)
        if abs(x) > R * .62: pl.append(((x, -1.35 * max(0, 1 - (x / W / 1.03) ** 2) ** .5 - k.uniform(.0, .10), -.01), k.uniform(.7, 1.2), (0, 0, k.random() * 6), k.randrange(3)))
    scatter('gr', protos, pl)
    def flower(x, y, c, s=1.0, mid='#FFD640'):
        z = top(x, y); l = .30 * s; pipe('fs', [(x, y, z), (x + .01, y - .02, z + l)], .014, soft('#5DB843'), 3); f = [put(ball('pt', (0, 0, 0), (.055 * s, .022, .085 * s), soft(c), 14), (.085 * s * sin(a), 0, .085 * s * cos(a)), (0, a * 57.3, 0)) for a in [2 * pi * i / 6 for i in range(6)]] + [ball('md', (0, -.02, 0), (.05 * s, .035, .05 * s), soft(mid), 14)]; group(f, (x, y - .06, z + l), (-14, 0, k.uniform(-20, 20)))
    for x, y, c, s in ((-1.18, -.62, '#FFFFFF', 1.1), (-1.42, -.40, '#FFB3D1', .95), (1.22, -.60, '#FFD9F0', 1.0), (1.40, -.30, '#FFFFFF', .9), (-.55, -.10, '#FFFFFF', .95), (.62, -.05, '#FF9FC6', 1.05), (.15, .10, '#FFE27A', .9), (-1.0, -.10, '#C9B4FF', .9), (1.05, .05, '#FFFFFF', .85)): flower(x, y, c, s, '#FFD640' if c != '#FFE27A' else '#FF9A3A')
    # a lantern by the door
    pipe('lp', [(1.02, -1.62, 1.72), (1.22, -1.72, 1.78), (1.30, -1.74, 1.66)], .028, M('#5A4030', .4, .4), 6); ball('la', (1.30, -1.74, 1.50), (.105, .105, .13), glow('#FFD873', 2.0), 24); ball('lt', (1.30, -1.74, 1.635), (.10, .10, .035), M('#5A4030', .4, .4), 20); ball('lb', (1.30, -1.74, 1.375), (.085, .085, .03), M('#5A4030', .4, .4), 20)

# ================= strips of ground: 16 units that repeat. Everything lives on a ring of that length =================
LEN, ELS = 16.0, 8; RINGR = LEN / (2 * pi); FRONT, BACK = -1.2, 1.1
def ringed(x, s): a = x / RINGR; return Vector((RINGR * cos(a), RINGR * sin(a), s))   # a point whose noise repeats
@lru_cache(None)
def waves(x, seed, amps=((2, 1), (3, .8), (5, .6), (8, .4), (13, .25))):   # a line that repeats, about -1..1
    k = random.Random(seed); return sum(a * sin(2 * pi * n * x / LEN + k.random() * 6.283) for n, a in amps) / sum(a for _, a in amps) * 1.6
def profile(s, r=.16):   # from the back of the top (s 0) over the rounded edge and down: (y, z, normal y, normal z)
    flat = BACK - FRONT - r
    if s < flat: return BACK - s, 0.0, 0.0, 1.0
    t = (s - flat) / (r * pi / 2)
    if t < 1: a = t * pi / 2; return FRONT + r - r * sin(a), r * cos(a) - r, -sin(a), cos(a)
    return FRONT, -r - (s - flat - r * pi / 2), -1.0, 0.0
EDGE = BACK - FRONT - .16 + .16 * pi / 4
def sheet_(name, S0, S1, NX, NS, off, col, m):   # a skin along the profile; off(x, s): how far out it stands; col(x, depth below the edge)
    xs = np.linspace(-1, LEN + 1, NX); vs, cs, pc = [], [], []
    for x in xs:
        s1 = S1(x) if callable(S1) else S1
        for j in range(NS + 1):
            s = S0 + (s1 - S0) * j / NS; y, z, ny, nz = profile(s); o = off(x, s, j / NS); vs.append((x, y + ny * o, z + nz * o)); cs.append((*col(x, s - EDGE), 1)); pc.append(tuple(ringed(x, s)))
    idx = np.arange(NX * (NS + 1)).reshape(NX, NS + 1); F = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], 2).reshape(-1, 4); o = mesh(name, vs, F.tolist(), m); me = o.data
    at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.array(cs, np.float32).ravel()); g = me.attributes.new('pc', 'FLOAT_VECTOR', 'POINT'); g.data.foreach_set('vector', np.array(pc, np.float32).ravel()); return o
def ground_mat(name, rough=.9, grain=.25, scale=9, bump_=.5, dist=.05, coat=0, sub=.05, emit=.08):   # painted colour, a grain and a bump that repeat too
    m = mat(name, (1, 1, 1), rough, sub=sub, coat=coat); t = m.node_tree; b = t.nodes['Principled BSDF']; vc = t.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; at = t.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'pc'; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 5; t.links.new(at.outputs['Vector'], n.inputs['Vector'])
    mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .3; mr.inputs['From Max'].default_value = .7; mr.inputs['To Min'].default_value = 1 - grain; mr.inputs['To Max'].default_value = 1 + grain; t.links.new(n.outputs[0], mr.inputs[0]); mu = t.nodes.new('ShaderNodeVectorMath'); mu.operation = 'SCALE'; t.links.new(vc.outputs[0], mu.inputs[0]); t.links.new(mr.outputs[0], mu.inputs['Scale']); t.links.new(mu.outputs[0], b.inputs['Base Color']); t.links.new(mu.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
    u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump_; u.inputs['Distance'].default_value = dist; t.links.new(n.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal']); return m
def layers(stops, wob=.12, seed=1, soft_=.10):   # colours by depth, with wavy borders
    ls = [srgb(c) for _, c in stops]
    def f(x, d):
        c = ls[0]
        for i in range(1, len(stops)): c = mix(c, ls[i], sstep(-soft_, soft_, d - stops[i][0] - wob * waves(x, seed + i)))
        return mix(c, tuple(q * .52 for q in c), sstep(1.6, 3.7, d))
    return f
def on_ring(objs):   # what crosses an edge of the strip stands at the other edge too
    bpy.context.view_layer.update()
    for o in objs:
        r = o
        while r.parent: r = r.parent
        bb = [o.matrix_world @ Vector(c) for c in o.bound_box]; lo, hi = min(p.x for p in bb), max(p.x for p in bb)
        for cond, d in ((lo < 1.0, LEN), (hi > LEN - 1.0, -LEN)):
            if cond: c = o.copy(); w = o.matrix_world.copy(); c.parent = None; link(c); c.matrix_world = Matrix.Translation((d, 0, 0)) @ w
def spread(k, n, gap, lo=0.0, hi=LEN):   # places along the strip, never too near each other (round the ring too)
    out = []
    for _ in range(n * 40):
        x = k.uniform(lo, hi)
        if all(min(abs(x - q), LEN - abs(x - q)) > gap for q in out): out.append(x)
        if len(out) == n: break
    return out
def buried(k, n, mats, r=(.05, .22), d=(.35, 3.6), taken=()):   # stones in the cut, bigger lower down
    pl = []
    for i in range(n * 6):
        x, z = k.uniform(0, LEN), -k.uniform(*d); q = k.uniform(*r) * (.7 + .4 * -z / 3)
        if all(math.hypot(min(abs(x - a), LEN - abs(x - a)), z - b) > q * 1.25 + c * 1.1 for a, b, c in list(taken) + pl): pl.append((x, z, q))
        if len(pl) >= n: break
    for x, z, q in pl: o = lumps(ball('st', (x, FRONT + q * .12, z), (q * k.uniform(1.0, 1.45), q * .55, q * k.uniform(.75, 1.0)), k.choice(mats), 28), k.uniform(.6, 1.1), .38, 1); o.rotation_euler.y = k.uniform(-.6, .6)
    return pl
def rough_(x, s, a, f): return a * noise.fractal(ringed(x, s) * f, 1.0, 2.0, 4)
def base(stops, m, seed=1, wob=.12, amp=.07, f=1.6): return sheet_('base', 0, EDGE + 4.0, 1300, 330, lambda x, s, t: rough_(x, s, amp, f) * sstep(EDGE - .5, EDGE + .2, s) + rough_(x, s, .02, 3), layers(stops, wob, seed), m)
def cap(depth, thick, col, m, f=2.0, amp=.02, NS=150): return sheet_('cap', 0, lambda x: EDGE + depth(x), 1300, NS, lambda x, s, t: thick * (max(0, 1 - t ** 9)) ** .5 - .03 + rough_(x, s, amp, f), lambda x, d: col(x, d, depth(x)), m)
def grass_strip(cs, n, h, k, edge=True, w=.011, blades=22, dens=None, size=(.7, 1.2)):
    protos = [tuft_mesh(f'gt{i}', [soft(c) for c in q], blades, .06, h, w, i) for i, q in enumerate(cs)]; pl = []
    def add(x, *a): [pl.append(((x + d, a[0], a[1]), *a[2:])) for d in (0, LEN, -LEN) if -.9 < x + d < LEN + .9]
    for i in range(n):
        x, y = k.uniform(0, LEN), k.uniform(FRONT + .05, BACK)
        if dens and k.random() > dens(x): continue
        add(x, y, -.02, k.uniform(*size), (0, 0, k.random() * 6.28), k.randrange(len(protos)))
    if edge:
        for i in range(int(n * .34)): x = k.uniform(0, LEN); t = k.random(); add(x, FRONT + .10 - .12 * t, -.02 - .14 * t * t, k.uniform(*size) * .95, (rad(28 + 80 * t), 0, k.uniform(-.5, .5)), k.randrange(len(protos)))
    scatter('gs', protos, pl)
def daisy(x, y, h, c, mid='#FFD640', s=1.0, k=rnd):
    P_ = [pipe('fs', [(x, y, 0), (x + .02, y, h * .5), (x + k.uniform(-.05, .05), y - .02, h)], .012, soft('#4FA83A'), 3)]; f = [put(ball('pt', (0, 0, 0), (.036 * s, .016, .060 * s), soft(c), 12), (.062 * s * sin(a), 0, .062 * s * cos(a)), (0, a * 57.3, 0)) for a in [2 * pi * i / 7 for i in range(7)]] + [ball('md', (0, -.014, 0), (.036 * s, .026, .036 * s), soft(mid), 12)]; group(f, (x, y - .04, h), (-18, k.uniform(-20, 20), k.uniform(-25, 25)))
def carrot3(x, z, s, tilt=0, top=False):   # a carrot in the ground
    m = bump(grad([(0, '#F96A12'), (.6, '#FF8A2C'), (1, '#FF9F47')], -1, .1, 2, .4, .4), 5, .3, .03); c = lathe('c', [(0, -1.0), (.05, -.97), (.12, -.7), (.20, -.35), (.26, -.05), (.22, .05), (.08, .09), (0, .08)], m, 32, 6, lambda a, q: 1 + .03 * sin(q * 26)); g = [c]
    for i, a in enumerate((-26, -9, 8, 24)): g.append(put(pipe('cg', [(0, 0, 0), (.02, 0, .22), (0, 0, .46)], [.028, .02, .01], soft(('#4FA83A', '#6CC24A')[i % 2]), 4), (0, 0, .05), (0, a, 0)))
    return group(g, (x, FRONT - .02, z), (0, tilt, 0), s)
def star3(x, y, z, s, c, rot=(0, 0, 0), m=None): return put(puff('st', corners(star_pts(5, .5, .24), .09), .13, m or bump(M(c, .6, .1), 34, .5, .02)), (x, y, z), rot, s)
def shell3(x, y, z, s, c, rot=(0, 0, 0)):   # a scallop
    q = [put(ball('r', (0, 0, 0), (.078, .06, .22), M(c, .3, .6), 18), (.20 * sin(rad(a)), -.02, .20 * cos(rad(a)) - .02), (0, a, 0)) for a in (-56, -37, -18, 0, 18, 37, 56)] + [box('h', (0, 0, -.05), (.20, .06, .08), M(c, .3, .6), bevel=.03)]; return group(q, (x, y, z), rot, s)
def snail3(x, y, z, s, c, rot=(0, 0, 0)):   # a curled fossil
    p = [(.30 * (1 - i / 60) ** 1.1 * cos(i / 60 * 5.2 * pi), 0, .30 * (1 - i / 60) ** 1.1 * sin(i / 60 * 5.2 * pi)) for i in range(56)]; return put(pipe('sn', p, [.085 * (1 - i / 60) + .012 for i in range(56)], M(c, .5, .3), 1), (x, y, z), rot, s)

@thing('strips', ELS, lift=.02)
def ground_meadow():
    k = random.Random(31); base([(0, '#5B3A22'), (.35, '#7A4C2A'), (1.05, '#94613A'), (2.2, '#7C4C2C')], ground_mat('soil', .95, .28, 7, .7, .07), 3, .16)
    depth = lru_cache(None)(lambda x: .13 + .07 * waves(x, 5) + .05 * waves(x, 6, ((21, 1), (34, 1), (55, .8)))); cap(depth, .05, lambda x, d, D: mix(srgb('#69B843'), srgb('#3E7F2B'), sstep(-.1, D, d)), ground_mat('turf', .9, .2, 16, .6, .04))
    cx = spread(k, 5, 1.7); taken = [(x, -.62, .5) for x in cx] + [(13.1, -1.75, .42), (5.2, -2.2, .45)]
    grass_strip((('#5DB843', '#7CCB4A', '#4AA53A'), ('#6CC24A', '#9BDD62', '#54AE3E'), ('#4FA83A', '#74C748', '#8AD655')), 3300, (.09, .24), k)
    pre = set(bpy.data.objects)
    for x in cx: carrot3(x, -.36, k.uniform(.52, .72), k.uniform(-7, 7))
    for x in cx:   # their greens above the grass
        for a in (-20, -4, 14): put(pipe('cg', [(0, 0, 0), (.01, 0, .20), (0, 0, .38)], [.022, .03, .008], soft('#57B23E'), 4), (x, FRONT + .1, -.03), (0, a + k.uniform(-5, 5), 0))
    snail3(13.1, FRONT - .02, -1.75, 1.0, '#D9B98A', (0, 20, 0)); b = M('#F3E6CC', .5, .3); g = [ball('b', (sx * .30, 0, sz), .10, b, 20) for sx in (-1, 1) for sz in (-.07, .07)] + [pipe('b', [(-.3, 0, 0), (0, 0, 0), (.3, 0, 0)], [.075, .06, .075], b, 4)]; group(g, (5.2, FRONT - .02, -2.2), (0, -24, 0), 1.15)
    for x in spread(k, 9, 1.0):   # thin roots
        p = [(x, FRONT - .03, -.12)]; [p.append((p[-1][0] + k.uniform(-.14, .14), FRONT - .035, p[-1][2] - k.uniform(.10, .2))) for _ in range(5)]; pipe('rt', p, [.022, .018, .014, .010, .007, .003], soft('#C99B66'), 4)
    buried(k, 58, [bump(M(c, .8, .05), 8, .4, .04) for c in ('#A79C94', '#C2B5A6', '#8C8480', '#B8957A')], (.05, .20), (.45, 3.6), taken)
    for x in spread(k, 13, .55): daisy(x, k.uniform(-.9, .8), k.uniform(.24, .44), *k.choice((('#FFFFFF', '#FFD640'), ('#FFB3D1', '#FFE27A'), ('#C9B4FF', '#FFD640'), ('#FFE27A', '#FF9A3A'))), k.uniform(.9, 1.25), k)
    on_ring([o for o in bpy.data.objects if o not in pre and o.type in ('MESH', 'CURVE')])
@thing('strips', ELS)
def ground_sand():
    k = random.Random(32); L_ = layers([(0, '#F7DFA8'), (.34, '#EFC988'), (1.0, '#E3B26C'), (1.55, '#D39C5A'), (2.4, '#BE8549')], .10, 7, .05)
    m = ground_mat('sand', .95, .10, 30, .35, .02, sub=.08); sheet_('base', 0, EDGE + 4.0, 1300, 330, lambda x, s, t: rough_(x, s, .05, 1.3) + .022 * sin(2 * pi * (22 * x / LEN * 2 + s * 1.2 + .25 * waves(x, 4))) * (1 - sstep(EDGE - .3, EDGE + .1, s)) + (.028 * sin(s * 15 + 1.1 * waves(x, 9)) * sstep(EDGE, EDGE + .5, s)), L_, m)
    pre = set(bpy.data.objects); taken = [(2.6, -1.45, .40), (6.9, -.95, .40), (11.2, -1.9, .42), (14.3, -.8, .36), (9.1, -2.55, .4), (4.7, -2.5, .4)]
    star3(2.6, FRONT - .02, -1.45, .74, '#FF8A5C', (0, 14, 0)); shell3(6.9, FRONT - .02, -.95, .95, '#FFC2CF', (0, -24, 0)); snail3(11.2, FRONT - .02, -1.9, 1.0, '#FFE9CF', (0, 40, 0)); shell3(14.3, FRONT - .02, -.8, .8, '#FFE0B8', (0, 32, 0)); shell3(4.7, FRONT - .02, -2.5, .9, '#E9C3F2', (0, 8, 0)); star3(9.1, FRONT - .02, -2.55, .7, '#F27A8A', (0, -20, 0))
    buried(k, 46, [M(c, .55, .2) for c in ('#FFF1DC', '#D8A98A', '#B9A08E', '#F2C6B0', '#C98F6B')], (.035, .12), (.35, 3.6), taken)
    for x, c, s in ((1.3, '#FF9F6E', .52), (8.3, '#FF8FA3', .46)): star3(x, -.55, .05, s, c, (-72, 0, 20))
    for x, c, s in ((3.9, '#FFD0DA', .62), (10.3, '#FFF0DC', .55), (13.4, '#E6CBF5', .58)): shell3(x, -.6, .10, s, c, (-38, k.uniform(-20, 20), 0))
    for x in spread(k, 14, .5): r = k.uniform(.03, .075); ball('pb', (x, k.uniform(-1.0, .6), r * .4), (r * 1.3, r, r * .75), M(k.choice(('#FFF6E6', '#D9B79A', '#C4A28C')), .5, .3), 16)
    for x in (5.4, 12.1, 15.6):
        for _ in range(3): tuft(x + k.uniform(-.2, .2), k.uniform(-.2, .5), 9, (.22, .46), .10, ('#B9C46A', '#D3D584', '#94AC55'), .016)
    on_ring([o for o in bpy.data.objects if o not in pre and o.type in ('MESH', 'CURVE')])
@thing('strips', ELS, lift=.13)
def ground_snow():
    k = random.Random(33); base([(0, '#CFE6FA'), (.55, '#9CCBF0'), (1.35, '#6FA6DC'), (2.0, '#5E7FB4'), (2.7, '#4E6496')], ground_mat('ice', .28, .12, 3.2, .30, .05, coat=.7, sub=.15, emit=.12), 11, .16, .10, 1.2)
    depth = lru_cache(None)(lambda x: .42 + .16 * waves(x, 12) + .10 * waves(x, 13, ((9, 1), (14, 1), (19, .7)))); m = ground_mat('snow', .8, .04, 22, .35, .02, sub=.3, emit=.16); cap(depth, .16, lambda x, d, D: mix(srgb('#EFF6FF'), srgb('#B9D3F5'), sstep(D * .2, D, d)), m, 1.3, .08)
    pre = set(bpy.data.objects)
    for x in spread(k, 15, .55): h = k.uniform(.22, .6); d = depth(x); put(lathe('ic', [(0, -h), (.02, -h * .92), (.05, -h * .4), (.085, 0), (0, .05)], M('#D9F0FF', .04, 1, .1, trans=.35), 20, 5), (x, FRONT - .10, -d + .06))   # icicles under the snow's edge
    for x in spread(k, 9, 1.1):   # snowy lumps on top
        r = k.uniform(.09, .2); lumps(ball('sl', (x, k.uniform(-.6, .6), r * .35), (r * 1.7, r * 1.2, r * .8), M('#FFFFFF', .8, .05, .3, emit=(srgb('#FFFFFF'), .10)), 24), .8, .2)
    for x in (2.2, 7.6, 12.9):   # a sprig of holly
        for a, l in ((-66, .52), (-12, .46), (52, .54)): put(leaf('hl', .24, l, M('#2F9450', .25, .7), .15, .20, .02, lambda u: 1 + .34 * abs(sin(u * 11))), (x, -.42, .12), (-14, a, 0))
        for d, z in ((-.08, .15), (.08, .15), (0, .26)): ball('hb', (x + d, -.56, z), .085, M('#E8303F', .12, 1), 20)
    # bubbles, cracks and stones in the ice
    for i in range(80): x, z, r = k.uniform(0, LEN), -k.uniform(.9, 2.6), k.uniform(.012, .05); ball('bb', (x, FRONT - .05, z), (r, r * .4, r), M('#EAF7FF', .1, 1, emit=(srgb('#EAF7FF'), .3)), 14)
    for x in spread(k, 5, 2.2):
        p = [(x, FRONT - .075, -k.uniform(.9, 1.4))]; [p.append((p[-1][0] + k.uniform(-.22, .22), FRONT - .075, p[-1][2] - k.uniform(.08, .2))) for _ in range(5)]; pipe('cr', p, [.003, .008, .007, .008, .005, .002], M('#E4F4FF', .3, .3, emit=(srgb('#E4F4FF'), .35)), 1)
    buried(k, 30, [bump(M(c, .7, .2), 8, .4, .04) for c in ('#8FA3C6', '#A9BAD8', '#74869F')], (.06, .20), (2.1, 3.6))
    for i in range(110): x, y = k.uniform(0, LEN), k.uniform(FRONT - .1, .9); ball('gl', (x, y if k.random() < .5 else FRONT - .17, .145 if y > FRONT else -.1) if k.random() < .55 else (x, FRONT - .16, -k.uniform(.05, .30)), k.uniform(.007, .013), glow('#FFFFFF', 3), 8)
    on_ring([o for o in bpy.data.objects if o not in pre and o.type in ('MESH', 'CURVE')])
@thing('strips', ELS, lift=.065)
def ground_candy():
    k = random.Random(34); stops = [(0, '#F6CC83'), (.80, '#FFF6E6'), (.98, '#F2B8CB'), (1.12, '#8A5230'), (1.95, '#FFF6E6'), (2.12, '#E2496B'), (2.28, '#F6CC83'), (3.0, '#6E3F28')]
    m = ground_mat('cake', .9, .13, 16, .75, .05, sub=.12, emit=.10); L_ = layers(stops, .035, 21, .018); cream = lambda d, x: max(math.exp(-((d - .89 - .035 * waves(x, 22)) / .09) ** 4), math.exp(-((d - 2.05 - .035 * waves(x, 25)) / .10) ** 4))
    sheet_('base', 0, EDGE + 4.0, 1300, 400, lambda x, s, t: rough_(x, s, .05, 2.4) * sstep(EDGE - .3, EDGE + .2, s) + .085 * cream(s - EDGE, x) * (1 + .5 * waves(x, 23, ((17, 1), (29, 1)))), L_, m)
    dr = spread(k, 17, .55); dl = [k.uniform(.14, .46) for _ in dr]; near = lambda a, b: min(abs(a - b), LEN - abs(a - b))
    depth = lru_cache(None)(lambda x: .20 + .05 * waves(x, 26) + max(l * math.exp(-(near(x % LEN, q) / .135) ** 4) for q, l in zip(dr, dl))); g = ground_mat('glaze', .16, .02, 4, .0, .01, coat=.9, sub=.2, emit=.14)
    sheet_('cap', 0, lambda x: EDGE + depth(x), 1700, 130, lambda x, s, t: .085 * (max(0, 1 - t ** 14)) ** .5 - .02 + .05 * math.exp(-((s - EDGE - depth(x) + .13) / .12) ** 2) * sstep(.30, .5, depth(x)), lambda x, d: mix(srgb('#FF93BE'), srgb('#F2699F'), sstep(.0, .5, d)), g)
    pre = set(bpy.data.objects); cs = ('#FFE45C', '#6FD6F2', '#FFFFFF', '#8FE08A', '#B99BFF', '#FF6A5C', '#FF9F43')
    for i in range(330): x, y = k.uniform(0, LEN), k.uniform(FRONT - .02, .95); f = y < FRONT + .10; a, l = k.uniform(0, 6.28), .055; q = Vector((cos(a), 0, sin(a)) if f else (cos(a), sin(a), 0)) * l; c = Vector((x, FRONT - .085, -k.uniform(.08, .20))) if f else Vector((x, y, .085)); pipe('sp', [c - q, c, c + q], .021, M(cs[i % 7], .25, .7), 1)
    for i in range(70): x, z = k.uniform(0, LEN), k.choice((-k.uniform(1.42, 1.85), -k.uniform(1.42, 1.85), -k.uniform(2.6, 3.0))); ball('ch', (x, FRONT - .02, z), (k.uniform(.05, .09), .05, k.uniform(.04, .07)), M('#4A2616' if z < -2.4 else '#FFE9CF', .3, .6), 16)
    for x, z, c in ((1.7, -.62, '#6FD6F2'), (5.0, -.58, '#FF6A5C'), (8.6, -.64, '#8FE08A'), (12.2, -.60, '#B99BFF'), (15.0, -.62, '#FF9F43')): ball('gm', (x, FRONT - .02, z), (.13, .10, .11), M(c, .15, .9, .3, emit=(srgb(c), .15)), 28)
    for x in (3.1, 9.9):   # a candy cane
        p = [(0, 0, 0), (0, 0, .30), (0, 0, .50)] + [(.12 - .12 * cos(a), 0, .50 + .12 * sin(a)) for a in [pi * i / 6 for i in range(1, 7)]] + [(.24, 0, .42)]; pts = spline(p, 6); st = M('#FF4F6D', .2, .9); wh = M('#FFFFFF', .2, .9); n = 7; o = [pipe('cn', pts[i:i + n + 1], .055, (st, wh)[(i // n) % 2], 1) for i in range(0, len(pts) - 1, n)]; group(o, (x, .1, .04), (0, 8, 14))
    for x, c, s in ((6.3, '#8FE08A', .20), (6.72, '#FFE45C', .15), (13.4, '#6FD6F2', .20), (13.8, '#B99BFF', .16)): lathe_ = lathe('gd', [(0, 0), (s, 0), (s * 1.08, s * .3), (s * .8, s * 1.2), (s * .35, s * 1.65), (0, s * 1.72)], M(c, .3, .4, .3, emit=(srgb(c), .14)), 32, 5); put(lathe_, (x, k.uniform(-.1, .4), .05))
    on_ring([o for o in bpy.data.objects if o not in pre and o.type in ('MESH', 'CURVE')])
@thing('strips', ELS)
def ground_moon():
    k = random.Random(35); cr = [(x, k.uniform(-.55, .45), k.uniform(.18, .46)) for x in spread(k, 9, 1.35)]; near = lambda a, b: min(abs(a - b), LEN - abs(a - b))
    def off(x, s, t):
        y = BACK - s; h = rough_(x, s, .06, 1.5)
        if s < EDGE + .2:
            for a, b, r in cr:
                q = math.hypot(near(x % LEN, a), y - b) / r
                if q < 2: h += -r * .30 * max(0, 1 - q * q) + r * .13 * math.exp(-((q - 1.05) / .2) ** 2)
        return h + (rough_(x, s, .10, 2.6) if s > EDGE else 0)
    sheet_('base', 0, EDGE + 4.0, 1300, 380, off, layers([(0, '#BDB4D2'), (.32, '#A198BE'), (1.0, '#8A80AC'), (1.9, '#6C6098'), (2.8, '#544880')], .17, 27, .09), ground_mat('regolith', .95, .16, 9, .6, .05, emit=.07)); pre = set(bpy.data.objects); taken = []
    for x in spread(k, 8, 1.5):   # nests of crystals that glow
        z = -k.uniform(1.1, 2.7); taken.append((x, z, .42)); c = k.choice(('#5FE3F2', '#B48CFF', '#7BC8FF', '#FF9BE0'))
        for a in (-62, -34, -8, 20, 48): l = k.uniform(.22, .44); w = l * .20; g = lathe('c', [(0, 0), (w, 0), (w * 1.1, l * .7), (0, l)], M(c, .08, 1, .1, emit=(srgb(c), .30)), 6, 0); [setattr(p, 'use_smooth', False) for p in g.data.polygons]; put(g, (x + .10 * sin(rad(a)), FRONT + .02, z), (18, a + k.uniform(-8, 8), 0))
    buried(k, 46, [bump(M(c, .85, 0), 8, .5, .04) for c in ('#B9B2D0', '#9088B4', '#D3CEE2', '#7A70A2')], (.05, .20), (.45, 3.6), taken)
    for x, z in ((3.7, -.85), (10.6, -.9)): star3(x, FRONT - .02, z, .42, '', (0, k.uniform(-20, 20), 0), M('#FFD85A', .2, .8, emit=(srgb('#FFC83A'), .7)))
    for x in spread(k, 16, .5): r = k.uniform(.04, .13); lumps(ball('pb', (x, k.uniform(-.9, .7), r * .3), (r * 1.35, r, r * .85), bump(M('#B7B0CC', .9, 0), 8, .5, .04), 20), .8, .4)
    for x, c in ((5.9, '#5FE3F2'), (12.4, '#B48CFF')):
        for a, l in ((-20, .26), (6, .38), (30, .22)): w = l * .2; g = lathe('c', [(0, 0), (w, 0), (w * 1.1, l * .7), (0, l)], M(c, .08, 1, .1, emit=(srgb(c), .28)), 6, 0); [setattr(p, 'use_smooth', False) for p in g.data.polygons]; put(g, (x + .10 * sin(rad(a)), .1, -.02), (0, a, 0))
    on_ring([o for o in bpy.data.objects if o not in pre and o.type in ('MESH', 'CURVE')])
def strip(n):   # rendered a little wider; the two ends are the same place and melt into each other, so no seam is left
    K_, mg = 100, .5; [setattr(bpy.data.objects[l], 'hide_render', True) for l in ('key', 'fill', 'low', 'rim')]; bg = SC.world.node_tree.nodes['Background'].inputs[1]; bg.default_value = .62
    s = bpy.data.lights.new('s', 'SUN'); s.energy = 3.0; s.color = (1, .94, .84); s.angle = rad(5); so = link(bpy.data.objects.new('s', s)); so.rotation_euler = (rad(50), 0, rad(-40));
    MADE[n]['f'](); bpy.context.view_layer.update(); W, H = LEN + 2 * mg, 4.4; look(ELS, W, H, LEN / 2, .9 - H / 2 + MADE[n].get('lift', 0) * cos(rad(ELS))); a = fit(grab(n), int(W * K_), 440); m = int(mg * K_); L = int(LEN * K_); o = a[:, m:m + L].copy(); x = np.arange(m)[None, :, None]; w = .5 + .5 * (x + .5) / m
    o[:, :m] = w * a[:, m:2 * m] + (1 - w) * a[:, m + L:2 * m + L]; o[:, L - m:] = w[:, ::-1] * a[:, L:L + m] + (1 - w[:, ::-1]) * a[:, :m]; write(n, o, 84)
    [setattr(bpy.data.objects[l], 'hide_render', False) for l in ('key', 'fill', 'low', 'rim')]; bg.default_value = .72

# ================= things for the games with Tali (img/play): the garden's light, a set canvas, a soft shadow at the foot =================
def garden_light(on):
    for l in ('key', 'fill', 'low', 'rim'): bpy.data.objects[l].hide_render = on
    v = SC.view_settings; v.view_transform = 'AgX' if on else 'Khronos PBR Neutral'; v.look = 'AgX - Medium High Contrast' if on else 'None'; v.exposure = .42 if on else .30; t = SC.world.node_tree; bg = t.nodes['Background']; bg.inputs[1].default_value = .62 if on else .72
    for l in list(bg.inputs[0].links): SKY.append(l.from_socket); t.links.remove(l)
    if on: bg.inputs[0].default_value = (.60, .80, 1, 1); s = bpy.data.lights.new('s', 'SUN'); s.energy = 6.0; s.color = (1, .90, .74); s.angle = rad(6); link(bpy.data.objects.new('s', s)).rotation_euler = (rad(52), 0, rad(-46))
    else: t.links.new(SKY[-1], bg.inputs[0])
SKY = []
def set_down(name):   # cut out, brought to its canvas, stood on the last row over its shadow
    k = MADE[name]; W, H = k['canvas']; w, h = k['size']; cz = h / 2 - k.get('below', .9); garden_light(True); look(k['el'], w, h, 0, cz); a = grab(name); garden_light(False); ys, xs = np.where(a[..., 3] > .02); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    q = min((W - 2) / a.shape[1], H / a.shape[0]); w, h = int(a.shape[1] * q), int(a.shape[0] * q); a = fit(a, w, h); o = np.zeros((H, W, 4), np.float32); x0 = (W - w) // 2; o[H - h:, x0:x0 + w] = a
    if k.get('shade'):
        rx, ry, al = k['shade']; yy, xx = np.mgrid[0:H, 0:W] + .5; d = np.hypot((xx - W * k.get('foot', .5)) / (W * rx), (yy - (H - H * ry * .8)) / (H * ry)); e = np.clip(np.minimum(xx, W - xx) / 14, 0, 1); d = al * np.clip(1 - d, 0, 1) ** .8 * e; g = np.stack([d * .05, d * .09, d * .07, d], 2).astype(np.float32); o = o + g * (1 - o[..., 3:])
    write(name, o, 84); print('Time: size', name, W, H, 'filled', w, h)
def earth(c=('#3C2316', '#5C371F', '#7A4B2A')): return bump(grad([(0, c[0]), (.5, c[1]), (1, c[2])], -.1, 1.0, 2, .95, 0, .05, .6), 8, .8, .07)
def clods(n, f, r=(.04, .13), seed=1):   # crumbs of earth; f(random) gives a place
    k = random.Random(seed); ms = [M(c, .95, 0) for c in ('#4A2C1A', '#643E24', '#7C4F2E')]
    for _ in range(n): x, y, z = f(k); q = k.uniform(*r); lumps(ball('cl', (x, y, z + q * .3), (q * 1.2, q, q * .8), k.choice(ms), 16), .8, .5).rotation_euler = (k.random() * 6, k.random() * 6, k.random() * 6)
GREENS = (('#4E9E34', '#6DBB45', '#3F8A2E'), ('#5BAA3C', '#86CB52', '#4A9636'))
@thing('play', 10, canvas=(360, 300), size=(4.6, 4.4), shade=(.50, .085, .55))
def bush():
    k = random.Random(12); bs = [((0, 0, 1.02), 1.02), ((-.86, 0, .74), .74), ((.88, 0, .76), .76), ((-.44, -.25, 1.62), .70), ((.48, -.20, 1.58), .72), ((0, .1, 1.90), .62), ((-.55, -.55, .55), .55), ((.56, -.55, .56), .56), ((-1.22, -.1, .44), .44), ((1.24, -.1, .44), .44), ((0, -.7, .5), .5)]
    core = blob('core', [(c, (r * .84,) * 3) for c, r in bs], res=.09, thr=1.0); core.data.materials.append(soft('#2F6B26')); lumps(core, .2, .10)   # no gaps: a dark green body under the leaves
    ms = [M(c, .5, .25, .15) for c in ('#4C9A33', '#63B042', '#7CC552', '#3C8429')]; crown('lf', (0, 0, 0), bs, ms, 13000, .20, 5, .35)
    for i in range(30000):
        if len(PLACES) > 13: break
        c, r = k.choice(bs); v = Vector((k.gauss(0, 1), -abs(k.gauss(0, 1.2)), k.gauss(.1, .8))).normalized(); p = Vector(c) + v * r * 1.09
        if p.z < .35 or any((p - Vector(c2)).length < r2 * 1.0 for c2, r2 in bs if c2 != c) or any((p - q).length < .52 for q in PLACES): continue
        PLACES.append(p); s = k.uniform(.8, 1.1); f = [put(ball('pt', (0, 0, 0), (.075, .022, .10), soft(k.choice(('#FF5E9E', '#FF7DB2'))), 16), (.095 * sin(a), 0, .095 * cos(a)), (-14 * cos(a), a * 57.3, 0)) for a in [2 * pi * i / 5 for i in range(5)]] + [ball('md', (0, -.03, 0), (.05, .035, .05), soft('#FFD94F'), 14)]
        g = group(f, p, (0, 0, 0), s); g.rotation_euler = (v + Vector((0, -.5, 0))).to_track_quat('-Y', 'Z').to_euler()
    PLACES.clear()
    for i in range(26): tuft(k.uniform(-1.45, 1.45), k.uniform(-.75, -.45), 5, (.14, .30), .08)
PLACES = []
@thing('play', 13, canvas=(640, 330), size=(7.4, 4.8), shade=(.52, .035, .16))
def goal():
    W, H, D, T, r = 3.05, 2.75, 1.55, .55, .062; w = M('#FFFFFF', .25, .8, 0, emit=(srgb('#FFFFFF'), .18)); g = M('#E9EEF2', .35, .5)
    for s in (-1, 1): pipe('p', [(s * W, 0, 0), (s * W, 0, H)], r, w, 2); pipe('t', [(s * W, 0, H), (s * W, T, H - .02), (s * W, D, .04)], r * .55, g, 1); pipe('b', [(s * W, 0, .04), (s * W, D, .04)], r * .55, g, 1); ball('c', (s * W, 0, H), r * 1.02, w, 20)
    pipe('x', [(-W, 0, H), (W, 0, H)], r, w, 2); pipe('bb', [(-W, D, .04), (W, D, .04)], r * .55, g, 1)
    # the net: a slack web of slanted squares over the top, the back and the sides
    net = mat('net', srgb('#FFFFFF'), .6, emit=(srgb('#FFFFFF'), .25), alpha=.72); L = []; st = .27; P1, P2 = Vector((0, T, H - .02)), Vector((0, D, .04)); top, back = T, (P2 - P1).length; tot = top + back
    def back_pt(x, s): sag = .10 * sin(pi * max(0, min(1, s / tot))) * (1 - (x / W) ** 2); q = Vector((x, s, H - .02)) if s < top else Vector((x, 0, 0)) + P1.lerp(P2, (s - top) / back); return (q.x, q.y + sag, q.z)
    for d in (-1, 1):
        n = int((2 * W + tot) / (st * 1.414)) + 2
        for i in range(n):
            x0 = -W + i * st * 1.414 if d < 0 else W - i * st * 1.414; ln = []
            for j in range(61):
                s_ = tot * j / 60; x = x0 + d * s_
                if abs(x) <= W: ln.append(back_pt(x, s_))
            if len(ln) > 1: L.append(ln)
    def side(y, z, s): return (s * (W - .04 * sin(pi * z / H)), y, z)
    lim = lambda z: T + (D - T) * (1 - z / H)
    for s in (-1, 1):
        for d in (-1, 1):
            for i in range(-14, 26):
                ln = [side(y, z, s) for y, z in [(i * st * 1.414 * .7 + d * t * .07, H * t / 45) for t in range(46)] if 0 <= y <= lim(z)]
                if len(ln) > 1: L.append(ln)
    strands('net', L, .0080, net)
@thing('play', 13, canvas=(320, 170), size=(4.4, 3.2), shade=(.52, .12, .50))
def mound():
    k = random.Random(3); top = lambda x, y: 1.32 * max(0, 1 - ((x / 1.62) ** 2 + (y / .95) ** 2)) ** .85
    o = blob('m', [((0, 0, .18), (1.42, .80, .42)), ((-.12, 0, .62), (.92, .60, .50)), ((.30, .02, .50), (.80, .55, .46)), ((-.05, 0, 1.0), (.46, .38, .34)), ((-.85, -.1, .22), (.60, .5, .30)), ((.95, -.1, .20), (.55, .5, .28))], res=.045, thr=.8); lumps(o, .22, .20, 4); o.data.materials.append(earth())
    apply(o); bpy.context.view_layer.update()
    def on_it(q):
        for _ in range(40):
            x, y = q.uniform(-1.45, 1.45), q.uniform(-.85, .3); h, p, n, _i = o.ray_cast(Vector((x, y, 4)), Vector((0, 0, -1)))
            if h: return p
        return Vector((0, 0, 0))
    clods(120, on_it, (.03, .10), 4); clods(26, lambda q: (q.uniform(-1.75, 1.75), q.uniform(-.80, -.35), .0), (.03, .09), 5)
    for x, y in ((-.55, -.35), (.42, -.40), (.98, -.35), (-1.12, -.30), (.05, -.10)): h, p, n, _i = o.ray_cast(Vector((x, y, 4)), Vector((0, 0, -1))); z = p.z if h else 0; tuft(x, y, 5, (.18, .36), .07, z=z - .02)
    for i in range(12): tuft(k.choice((-1, 1)) * k.uniform(1.1, 1.75), k.uniform(-.60, -.2), 6, (.16, .34), .09)
@thing('play', 20, canvas=(320, 130), size=(4.6, 3.0), below=1.4, shade=None)
def hole():
    k = random.Random(6); R = .98; m = earth(); wob = lambda a: 1 + .05 * sin(3 * a + 1) + .03 * sin(7 * a)
    # only what is seen from here: the rim, and in the opening the far wall in the light, the rest lost in the dark
    o = hollow('r', [(R * .88, -.06), (R * .93, .0), (R, .08), (R * 1.14, .17), (R * 1.34, .13), (R * 1.52, .02), (R * 1.58, -.03)], m, 96, 5, lambda a, z: wob(a)); lumps(o, .16, .08, 4)
    cyl('dk', (0, 0, .0), R * .97, .02, grad([(0, '#0B0505'), (.60, '#120907'), (.85, '#2A170E'), (1, '#4E2F1C')], -.95, .95, 1, .95, 0, 0, .25), seg=72, bevel=0)
    clods(95, lambda q: (lambda a, r: (r * cos(a), r * sin(a), .10))(q.uniform(0, 6.283), q.uniform(R * 1.02, R * 1.55)), (.03, .10), 7)
    protos = [tuft_mesh(f'ht{i}', [soft(c) for c in cs], 24, .07, (.12, .30), .013, i) for i, cs in enumerate(GREENS)]; pl = []
    for i in range(560): a = k.uniform(0, 6.283); r = R * (1.46 + .34 * k.random() ** 1.4); pl.append(((r * cos(a), r * sin(a) * 1.0, -.03), k.uniform(.7, 1.15), (0, 0, k.random() * 6), k.randrange(2)))
    scatter('hg', protos, pl)
@thing('play', 4, canvas=(640, 90), size=(7.4, 2.0), below=1.0, shade=None)
def scarf():
    k = random.Random(2); NX, NZ = 104, 9; X0 = 2.62; dx, dz = 2 * X0 / NX, .082; pink, white = M('#FF4F94', .85, 0, .15), M('#FFFBF4', .85, 0, .15); one = [ball(f's{i}', (0, 0, 0), 1, m, 14) for i, m in enumerate((pink, white))]; one = [lumps(o, .5, .10) for o in one]
    for o in one: apply(o); o.data.transform(Matrix.Diagonal((.30, .42, .62, 1)))   # one half of a stitch, standing; its size comes from the place it is put at
    pl = []; mid = lambda x: .022 * sin(x * 1.5) - .015 * cos(x * .6); wide = lambda x: .84 + .12 * (abs(x) / X0) ** 2
    for i in range(NX):
        x = -X0 + (i + .5) * dx
        for j in range(NZ):
            z = (j - (NZ - 1) / 2) * dz * wide(x); y = -.05 * cos(pi * j / (NZ - 1) - pi / 2) - .02 * sin(x * 4 + j * .3); c = (i // 8) % 2
            for s in (-1, 1): pl.append(((x + dx * .02, y, mid(x) + z + s * dz * .24), .094, (0, rad(90 - s * 32), 0), c))   # the V lies along the scarf
    scatter('kn', one, pl); back = mesh('bk', [(x, .03 + (0 if a else .001), mid(x) + a * dz * 4.2 * wide(x)) for x in [-X0 + 2 * X0 * i / 60 for i in range(61)] for a in (-1, 1)], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(60)], soft('#F0609A'))
    for s in (-1, 1):   # the fringe: knots and hanging bunches pulled along
        for j in range(9):
            z = (j - 4) * dz * 1.0 + mid(s * X0); c = pink if j % 2 else white; ball('fk', (s * (X0 + .05), -.03, z), (.055, .05, .042), c, 14); a = k.uniform(-.03, .03)
            strands('fr', [[(s * (X0 + .06 + .44 * t), -.03 + k.uniform(-.012, .012), z + a * t + (k.uniform(-.03, .03)) * t - .02 * t * t) for t in (0, .3, .6, 1)] for _ in range(7)], .011, c, .7)
@thing('play', 6, canvas=(260, 480), size=(3.6, 6.0), below=.5, shade=(.30, .035, .50), foot=.23)
def finish():
    X = -1.02; pipe('p', [(X, 0, 0), (X, 0, 4.62)], .062, grad([(0, '#E9E4DA'), (1, '#FFFFFF')], 0, 4.6, 2, .3, .7), 2); ball('t', (X, 0, 4.70), .13, metal('#F5A800'), 28)
    for z in (.62, 1.22, 1.82): put(cyl('st', (0, 0, 0), .0665, .30, M('#FF3F88', .3, .7), bevel=0), (X, 0, z))
    NX, NZ, FW, FH = 72, 48, 2.05, 1.42; vs, fs, mi = [], [], []; z0 = 4.52
    for i in range(NX + 1):
        for j in range(NZ + 1): u, v = i / NX, j / NZ; w = sin(u * 7.2 - v * .9) * .16 * u ** .7; vs.append((X + .05 + FW * u * (1 - .03 * v), w, z0 - FH * v - .10 * u * u + .05 * sin(u * 7.2 + .8) * u))
    for i in range(NX):
        for j in range(NZ): a = i * (NZ + 1) + j; fs.append((a, a + 1, a + NZ + 2, a + NZ + 1)); mi.append((i * 6 // NX + j * 4 // NZ) % 2)
    o = mesh('f', vs, fs, M('#FFFFFF', .6, .1, .1)); o.data.materials.append(M('#26232B', .5, .2)); o.data.polygons.foreach_set('material_index', mi); t = o.modifiers.new('t', 'SOLIDIFY'); t.thickness = .03
    heap = blob('h', [((X, 0, .0), (.42, .34, .16)), ((X + .2, -.1, .0), (.30, .26, .10))], res=.05); lumps(heap, .15, .06); heap.data.materials.append(earth()); [tuft(X + x, y, 7, (.16, .36), .09) for x, y in ((-.36, -.2), (.42, -.2), (-.1, -.34), (.2, -.34), (.55, -.05), (-.5, 0))]

# ================= what hangs over the way: a big head on a thin leg behind the path. He gets under it only lying flat (its lowest
# point is 2.0 up, the runner is 3.2 tall), and it is too high to be jumped =================
@thing('hang', 6, size=(5.4, 8.6))
def hang_meadow():   # an old apple tree, its crown low
    k = random.Random(31); pipe('t', [(.10, .9, -.05), (-.06, .9, .9), (.10, .85, 1.9), (0, .7, 3.4)], [.40, .25, .24, .30], bark(0, 3), 8)
    for a in (-150, -95, -35, 20): pipe('r', [(.05, .9, .22), (.05 + .42 * cos(rad(a)), .9 + .42 * sin(rad(a)), .06), (.05 + .72 * cos(rad(a)), .9 + .72 * sin(rad(a)), -.05)], [.17, .11, .03], bark(-.1, .4), 5)
    bs = [((0, .1, 4.4), 1.55), ((-1.08, 0, 3.35), 1.00), ((1.10, 0, 3.40), 1.02), ((0, -.25, 3.20), 1.02), ((-.62, -.45, 3.02), .84), ((.66, -.45, 3.04), .86), ((-1.46, 0, 2.94), .70), ((1.48, 0, 2.96), .72), ((-.92, -.1, 4.75), 1.00), ((.95, -.1, 4.70), 1.02), ((-.35, -.3, 5.55), .98), ((.50, -.2, 5.50), .95), ((.05, .1, 6.15), .78)]
    core = blob('core', [(c, (r * .84,) * 3) for c, r in bs], res=.11, thr=1.0); core.data.materials.append(soft('#2F6B26')); lumps(core, .25, .12)
    crown('lf', (0, 0, 0), bs, [M(c, .5, .25, .15) for c in ('#4C9A33', '#63B042', '#7CC552', '#3C8429')], 26000, .23, 5, .4)
    PLACES.clear()
    for i in range(40000):
        if len(PLACES) > 17: break
        c, r = k.choice(bs); v = Vector((k.gauss(0, 1), -abs(k.gauss(0, 1.2)), k.gauss(.1, .8))).normalized(); p = Vector(c) + v * r * 1.09
        if any((p - Vector(c2)).length < r2 for c2, r2 in bs if c2 != c) or any((p - q).length < .62 for q in PLACES): continue
        PLACES.append(p); f = [put(ball('pt', (0, 0, 0), (.085, .024, .11), soft(k.choice(('#FFFFFF', '#FFD9E8'))), 16), (.105 * sin(a), 0, .105 * cos(a)), (-14 * cos(a), a * 57.3, 0)) for a in [2 * pi * i / 5 for i in range(5)]] + [ball('md', (0, -.03, 0), (.055, .035, .055), soft('#FFD94F'), 14)]
        g = group(f, p, (0, 0, 0), k.uniform(.85, 1.15)); g.rotation_euler = (v + Vector((0, -.5, 0))).to_track_quat('-Y', 'Z').to_euler()
    PLACES.clear(); [tuft(x, k.uniform(.35, .6), 7, (.16, .34), .1) for x in (-.62, -.3, .08, .4, .7)]
@thing('hang', 6, size=(5.4, 8.6))
def hang_sand():   # a parasol of straw
    k = random.Random(8); wood = bark(0, 5, 2, ('#8A5C34', '#B98550', '#D3A26A')); pipe('p', [(0, .75, -.05), (.03, .75, 2), (0, .75, 5.6)], [.17, .13, .12], wood, 3)
    cs = [M(c, .8, 0, .12) for c in ('#D9B061', '#C79A4B', '#E9C87E', '#B58840')]; body = bump(M('#A87C38', .9, 0, .05), 26, .6, .05)
    for z0, z1, R, n in ((4.35, 2.42, 2.20, 900), (5.35, 3.72, 1.62, 700), (6.15, 4.85, .98, 460)):   # three coats, the lowest first
        put(lathe('b', [(.05, z0 - .02), (R * .45, z0 - (z0 - z1) * .42), (R * .93, z1 + .10), (R * .90, z1 + .02), (0, z1 + .35)], body, 64, 4), (0, .75, 0))
        L = [[] for _ in cs]
        for i in range(n):
            a = 2 * pi * (i + k.random()) / n; q = k.uniform(.05, .62); up = lambda t: z0 - (z0 - z1) * (.10 * t + .90 * t ** 1.25); e = k.uniform(1.0, 1.10); pts = []
            for j in range(6): t = q + (e - q) * j / 5; w = a + k.uniform(-.012, .012); pts.append((R * t * cos(w), .75 + R * t * sin(w) , up(t) + .05 + (.03 * k.random() if j < 5 else 0)))
            x, y, z = pts[-1]; pts.append((x * 1.015, .75 + (y - .75) * 1.015, z - k.uniform(.16, .40))); L[k.randrange(len(cs))].append(pts)
        for l, m in zip(L, cs): strands('s', l, .026, m, .5)
    put(ring('kn', .15, .06, M('#C9543F', .5, .3), (0, .75, 6.12)), (0, .75, 6.12)); ball('k', (0, .75, 6.30), (.15, .15, .19), wood, 24)
    # a string of shells and little floats along its edge
    for i in range(9):
        a = rad(200 + 17.5 * i); x, y = 1.98 * cos(a), .75 + 1.98 * sin(a); ball('fl', (x, y, 2.52 + .05 * (i % 2)), .115 if i % 2 else .095, M(('#FF6F61', '#FFFFFF', '#34BFC8')[i % 3], .2, .9), 24)
    h = blob('h', [((0, .75, -.02), (.62, .42, .16)), ((.32, .6, -.02), (.4, .3, .10))], res=.05); lumps(h, .2, .05); h.data.materials.append(bump(M('#EFCB8C', .95, 0, .1), 60, .5, .03))
@thing('hang', 6, size=(5.4, 8.6))
def hang_snow():   # a fir under snow, icicles along its lowest boughs
    k = random.Random(5); pipe('t', [(0, .8, -.05), (0, .8, 3)], [.30, .24], bark(0, 3, 2, ('#4F3325', '#6E4A34', '#8A6147')), 3)
    w = M('#F3F8FF', .75, .05, .35, emit=(srgb('#E6F0FF'), .16)); ice = M('#CFEBFF', .06, 1, .1, trans=.45, emit=(srgb('#BFE4FF'), .22))
    for q, (z, h, R, n) in enumerate(((2.42, 1.95, 2.18, 11), (3.62, 1.70, 1.72, 10), (4.72, 1.50, 1.24, 9), (5.65, 1.25, .78, 7))):
        ph = q * 1.3; lob = lambda a, zz, n=n, ph=ph: 1 + .085 * sin(n * a + ph) + .02 * sin(2.3 * n * a)
        g = grad([(0, '#1F5B3A'), (.5, '#2F7F4C'), (1, '#4E9F62')], 0, h, 2, .8, 0, .1, .4); bump(g, 14, .9, .10); o = lathe('b', [(0, .34), (R * .72, .10), (R * .97, -.06), (R, .04), (R * .74, .36 * h), (R * .38, .74 * h), (0, h)], g, 132, 5, lob); lumps(put(o, (0, .8, z)), .16, .10, 3)
        drip = lambda a, zz, n=n, ph=ph: 1 + .085 * sin(n * a + ph) + .03 * sin(3 * a + 2 * ph); s = lathe('s', [(R * .60, .30 * h), (R * .84, .115 * h + .02), (R * .93, .10 * h + .07), (R * .90, .20 * h + .10), (R * .72, .40 * h + .11), (R * .38, .78 * h + .10), (0, h + .12)], w, 132, 5, drip); lumps(put(s, (0, .8, z)), .35, .10, 3)
        needles = []
        for i in range(520 - 90 * q):
            a = k.uniform(0, 6.283); r = R * lob(a, 0) * k.uniform(.84, 1.0); x, y = r * cos(a), .8 + r * sin(a); l = k.uniform(.10, .24); needles.append([(x, y, z + .02), (x * 1.03, .8 + (y - .8) * 1.03, z - l * .5), (x * 1.045, .8 + (y - .8) * 1.045, z - l)])
        strands('n', needles, .013, M('#2C7A48', .7, 0), .3)
    for i in range(15):
        a = rad(186 + 12 * i); r = 2.10 * (1 + .085 * sin(11 * a)); l = k.uniform(.18, .40); put(lathe('i', [(0, 0), (.02, l * .1), (.055, l * .7), (.07, l), (0, l)], ice, 14, 3), (r * cos(a), .8 + r * sin(a), 2.42 - l))
    m = blob('m', [((0, .75, -.02), (.75, .5, .20)), ((.45, .6, -.02), (.45, .35, .13)), ((-.5, .65, -.02), (.4, .3, .12))], res=.05); smooth(m, 3); lumps(m, .3, .05); m.data.materials.append(w)
@thing('hang', 6, size=(5.4, 8.6))
def hang_candy():   # candy floss on a striped stick
    k = random.Random(14); pts = [(0, .8, -.05), (0, .8, 3.4)]; put(cyl('st', (0, 0, 0), .15, 3.6, M('#FFFFFF', .2, 1), seg=40, bevel=0), (0, .8, 1.7))
    strands('sp', [[(.135 * cos(t * .55 + q), .8 + .135 * sin(t * .55 + q), -.05 + t * .06) for t in range(58)] for q in (0, pi)], .062, M('#FF5C9C', .2, 1))
    bs = [((0, .3, 4.3), 1.45), ((-1.15, .1, 3.35), .98), ((1.18, .1, 3.38), 1.0), ((0, -.15, 3.12), .98), ((-1.72, .1, 2.86), .66), ((1.76, .1, 2.88), .68), ((-.62, -.35, 2.92), .76), ((.66, -.35, 2.94), .78), ((-1.10, 0, 4.60), .98), ((1.12, 0, 4.55), 1.0), ((-.42, -.1, 5.45), .94), ((.52, 0, 5.35), .90), ((.08, .2, 6.05), .74)]
    m = grad([(0, '#FF8EC2'), (.45, '#FFB0D6'), (.8, '#E9C2FF'), (1, '#CFC6FF')], 2.2, 6.7, 2, .95, 0, .4, .35); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .16; bump(m, 20, .8, .06)
    o = blob('f', [(c, (r,) * 3) for c, r in bs], res=.075, thr=.95); smooth(o, 3); lumps(o, .28, .16, 5); o.data.materials.append(m); apply(o); bpy.context.view_layer.update()
    # threads of sugar all over, a few loose ones; stars and pearls stuck in it
    L = []
    for i in range(2600):
        c, r = k.choice(bs); v = Vector((k.gauss(0, 1), k.gauss(-.5, 1), k.gauss(0, 1))).normalized(); p = Vector(c) + v * r * k.uniform(1.0, 1.08); u = v.cross(Vector((k.gauss(0, 1), k.gauss(0, 1), k.gauss(0, 1)))).normalized(); l = k.uniform(.15, .45); L.append([p + u * l * t + v * .10 * (1 - 4 * (t - .5) ** 2) - v * .06 for t in (0, .25, .5, .75, 1)])
    strands('th', L, .007, M('#FFE0F0', .8, 0, .3), .4)
    for i in range(46):
        x, z = k.uniform(-2.0, 2.0), k.uniform(2.6, 6.3); h, p, n, _ = o.ray_cast(Vector((x, -6, z)), Vector((0, 1, 0)))
        if not h: continue
        c = k.choice(('#FFE066', '#FFFFFF', '#7FE0D0', '#8FC7FF'))
        if i % 3: ball('pe', p, .055, M(c, .15, 1), 18)
        else: put(puff('sg', corners(star_pts(5, .15, .08), .03), .05, M(c, .2, 1)), p - Vector((0, .03, 0)), (0, k.uniform(-30, 30), 0))
@thing('hang', 6, size=(5.4, 8.6))
def hang_moon():   # a rock the wind of the stars has worn thin below, crystals under its edge
    k = random.Random(3); m = grad([(0, '#6C6684'), (.5, '#9C96B4'), (1, '#D3CEE2')], 0, 6.6, 2, .85, 0, .05, .35); bump(m, 7, .5, .07)
    o = blob('r', [((0, .8, .10), (.80, .55, .30)), ((0, .8, .9), (.36, .34, .9)), ((.04, .75, 2.0), (.42, .40, .8)), ((0, .4, 3.35), (1.75, 1.0, .72)), ((-1.25, .3, 3.05), (.90, .75, .48)), ((1.30, .3, 3.10), (.92, .75, .50)), ((-.25, .35, 4.25), (1.40, .95, .85)), ((.75, .35, 4.35), (.95, .8, .8)), ((-.35, .4, 5.25), (.92, .75, .75)), ((.35, .4, 5.55), (.62, .6, .62))], res=.075, thr=.75); smooth(o, 2); lumps(o, .45, .26, 2); apply(o); bpy.context.view_layer.update(); cs = []
    for x, z, r in ((-1.15, 3.30, .24), (.55, 3.15, .28), (-.30, 4.15, .34), (1.15, 3.85, .22), (-.85, 4.85, .22), (.35, 5.25, .26), (-1.75, 2.95, .13), (1.70, 3.05, .14), (-.15, 2.95, .13), (.72, 4.55, .15), (-.38, 5.70, .13)):
        h, p, n, _ = o.ray_cast(Vector((x, -6, z)), Vector((0, 1, 0)))
        if h: cs.append((p, r, n))
    for v in o.data.vertices:
        q = v.co.copy()
        for p, r, n in cs: u = q - p; d = (u - n * u.dot(n)).length / r; v.co -= n * (r * (.50 * max(0, 1 - d * d) ** .8 - .13 * math.exp(-((d - 1.12) / .20) ** 2)) if abs(u.dot(n)) < r * 1.2 else 0)
    o.data.materials.append(m)
    for i, x in enumerate((-1.85, -1.48, -1.10, -.72, -.36, .02, .42, .78, 1.16, 1.54, 1.90)):
        h, p, n, _ = o.ray_cast(Vector((x, -.05 + .2 * (i % 2), 0)), Vector((0, 0, 1))); c = ('#5FE3F2', '#7BC8FF', '#B48CFF')[i % 3]; w = k.uniform(.085, .13)
        if h: top = p.z + .10; l = max(.25, top - k.uniform(2.02, 2.30)); g = lathe('c', [(0, 0), (w * 1.1, l * .30), (w, l), (0, l)], M(c, .08, 1, .1, emit=(srgb(c), .45)), 6, 0); [setattr(p_, 'use_smooth', False) for p_ in g.data.polygons]; put(g, (p.x, p.y, top - l), (0, 0, k.uniform(0, 60)))
    for x, r in ((-.95, .13), (.98, .11), (-.70, .07), (.72, .06)): lumps(ball('p', (x, .5, r * .6), (r * 1.2, r, r * .8), m, 20), .8, .4)

# ================= the top of the Moon =================
def moon():
    W, H, TOP = 12.0, 6.2, .40; Rr = (6 ** 2 + 2.6 ** 2) / (2 * 2.6); NA, NB = 860, 760; look(0, W, H, 0, 0)
    # a piece of the ball that is turned to us: a from the top down, b round it
    a = np.linspace(0.0005, rad(80), NA)[:, None]; b = np.linspace(rad(-100), rad(100), NB)[None, :]; X, Y, Z = np.sin(a) * np.sin(b), -np.sin(a) * np.cos(b), np.cos(a) * np.ones_like(b); D = np.stack([X, Y, Z], 2).reshape(-1, 3); h = np.zeros(len(D), np.float32); dark = np.zeros(len(D), np.float32)
    k = random.Random(21); C = []
    def crater(x, z, r, d):   # where it is on the picture: x to the right, z below the top; both in units
        zz = Rr - z; y = -math.sqrt(max(.02, Rr * Rr - x * x - zz * zz)); C.append((np.array([x, y, zz]) / Rr, r / Rr, d))
    for q in ((-2.6, 1.9, .72, .17), (2.3, 2.5, .98, .20), (-.5, 3.7, .85, .18), (-4.6, 3.6, .66, .14), (4.7, 3.5, .55, .12), (.6, 1.45, .36, .09), (-1.25, .72, .26, .06), (1.55, .80, .30, .07), (.22, .34, .19, .05), (-3.4, .98, .28, .06), (3.6, 1.38, .34, .08), (-2.0, 4.9, .95, .18), (2.0, 4.9, .7, .14), (4.4, 5.2, .9, .17), (-4.6, 5.4, .8, .15), (-.62, .25, .14, .04), (.85, .26, .12, .035), (-1.0, 2.5, .3, .07)): crater(*q)
    for i in range(90):
        x = k.uniform(-5.9, 5.9); z = Rr - math.sqrt(Rr * Rr - x * x) + k.random() ** 1.3 * 5.6 + .08; r = k.uniform(.05, .20)
        if all(math.hypot(x - c[0][0] * Rr, (Rr - z) - c[0][2] * Rr) > c[1] * Rr + r for c in C[:18]): crater(x, z, r, r * .22)
    for c, r, d in C:
        t = np.arccos(np.clip(D @ c, -1, 1)) / r; q = t < 3; u = t[q]; bowl = np.where(u < 1, -d * 1.25 * (1 - u ** 2.6), 0); rim = d * .50 * np.exp(-((u - 1.04) / np.where(u < 1.04, .14, .34)) ** 2); h[q] += (bowl + rim) / Rr; dark[q] = np.maximum(dark[q], np.where(u < 1, .55 * (1 - u ** 3), 0))
    n1 = np.array([noise.fractal(Vector(p) * 5.0, 1.0, 2.0, 5) for p in D], np.float32); n2 = np.array([noise.noise(Vector(p) * 3.1 + Vector((7, 2, 4))) for p in D], np.float32); h += n1 * .0055 * np.clip(a.repeat(NB, 1).reshape(-1) / .12, .2, 1)
    V = D * (Rr * (1 + h))[:, None]; V[:, 2] += H / 2 - TOP - Rr; V[:, 1] += 6; idx = np.arange(NA * NB).reshape(NA, NB); F = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], 2).reshape(-1, 4)
    me = bpy.data.meshes.new('moon'); me.from_pydata(V.tolist(), [], F.tolist()); me.update(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = link(bpy.data.objects.new('moon', me))
    cs = np.array([srgb(c) for c in ('#FFF3D6', '#E9CF9E', '#CDAA78')], np.float32); s = np.clip((n2 - .02) / .30, 0, 1)[:, None]; s = s * s * (3 - 2 * s); col = cs[0] * (1 - s) + cs[1] * s; dk = (dark * .6)[:, None]; col = col * (1 - dk) + cs[2] * dk; at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[col, np.ones(len(col))].astype(np.float32).ravel())
    m = mat('moon', (1, .9, .7), .85, sub=.05); t = m.node_tree; bs = t.nodes['Principled BSDF']; vc = t.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; t.links.new(vc.outputs[0], bs.inputs['Base Color']); lw = t.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .22; rp = t.nodes.new('ShaderNodeValToRGB'); t.links.new(lw.outputs['Facing'], rp.inputs[0])
    e = rp.color_ramp.elements; e[0].position, e[0].color = .30, (.05, .040, .025, 1); e[1].position, e[1].color = 1, (.85, .66, .38, 1); t.links.new(rp.outputs[0], bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value = .75; me.materials.append(m)
    for l in ('key', 'fill', 'low', 'rim'): bpy.data.objects[l].hide_render = True
    SC.world.node_tree.nodes['Background'].inputs[1].default_value = .34; sn = bpy.data.lights.new('s', 'SUN'); sn.energy = 3.0; sn.color = (1, .91, .74); sn.angle = rad(3); so = link(bpy.data.objects.new('s', sn)); so.rotation_euler = (rad(56), 0, rad(-69)); fl = bpy.data.lights.new('s2', 'SUN'); fl.energy = .75; fl.color = (1, .80, .66); fl.angle = rad(40); fo = link(bpy.data.objects.new('s2', fl)); fo.rotation_euler = (rad(62), 0, rad(48))
    img = fit(grab('moontop'), 1200, 620)
    # a soft glow past the edge
    yy, xx = np.mgrid[0:620, 0:1200] + .5; d = np.hypot(xx - 600, yy - (40 + Rr * 100)) - Rr * 100; al = .50 * np.exp(-np.clip(d, 0, None) / 13) * np.clip((40 - np.clip(d, 0, 40)) / 14, 0, 1); g = np.stack([al * 1.0, al * .90, al * .66, al], 2).astype(np.float32); img = img + g * (1 - img[..., 3:]); write('moontop', img, 84); f = f'{OUT}/atlas.json'; d = json.load(open(f)).get('stand', {}) if os.path.exists(f) else {}; d['moontop'] = 40; note('atlas', 'stand', d)

# ================= the work =================
def make(n):
    clear(); rnd.seed(n)
    if n in GROUPS['strips']: return strip(n)
    if n in GROUPS['play']: MADE[n]['f'](); bpy.context.view_layer.update(); return set_down(n)
    if n != 'moontop':
        MADE[n]['f'](); bpy.context.view_layer.update()
        if 'box' not in MADE[n]: return shot(n)
        w, h = MADE[n]['box']; look(MADE[n]['el'], w, h); return write(n, fit(grab(n), int(w * 100), int(h * 100)), 86)
    moon(); [setattr(bpy.data.objects[l], 'hide_render', False) for l in ('key', 'fill', 'low', 'rim')]; SC.world.node_tree.nodes['Background'].inputs[1].default_value = .72
for n in [q for w in WHAT.split(',') for q in GROUPS.get(w, [w])]:
    try: make(n)
    except Exception as e:   # one that fails does not hold up the others
        import traceback; traceback.print_exc(); print('Error', n, e)
