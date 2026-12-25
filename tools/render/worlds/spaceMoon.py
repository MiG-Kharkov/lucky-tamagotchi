# The moon: grey dust and craters under a black sky, the Earth over it; a lander, a rover, an alien's greenhouse.  day only
#   Blender -b -P worlds/spaceMoon.py -- <out> day [px] [spp] [layers,…]
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from space_kit import *
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = int(a[3]) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
W = World(PX, 'day'); rnd = random.Random(9)
want = lambda n: not ONLY or n in ONLY
# hard white sun from the left, and the Earth's blue light in the shadows
sun = bpy.data.objects['sun']; sun.rotation_euler = tuple(math.radians(v) for v in (56, 0, -58)); sun.data.energy = 5.0; sun.data.color = (1.0, .93, .82); sun.data.angle = math.radians(1.6)
bg = bpy.context.scene.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.17, .25, .52, 1); bg.inputs[1].default_value = .42
W.sc.view_settings.exposure = .05
def glowing(name, color, k): return mat(name, (0, 0, 0), .5, emit=(color, k))

CR = [(200, 686, .84, .19), (-120, 610, 1.3, .40), (512, 590, 1.35, .42), (150, 476, 1.3, .32), (268, 458, 1.9, .34), (-60, 452, 2.4, .5), (470, 462, 2.4, .5), (560, 700, .8, .26), (-170, 720, .7, .22), (250, 520, .5, .14)]
cr = [(W.G(x, y), r, d) for x, y, r, d in CR]
steps = []   # Lucky's own footprints, from the lander to where he sits
for i in range(13):
    t = i / 12; x, y = 74 + 40 * t + 10 * math.sin(t * 5), 512 + 130 * t; p = W.G(x, y); s = -1 if i % 2 else 1; steps.append((p.x + s * .07, p.y))
def height(x, y):
    f = sstep(1.5, 9.0, y + 1.0); h = noise.noise(Vector((x * .2, y * .15, 14))) * .40 * (.10 + f) + noise.noise(Vector((x * 1.1, y * 1.1, 11))) * .03 + noise.noise(Vector((x * 3.4, y * 3.4, 6))) * .009 + max(0, y - 14) * .035 * (.2 + noise.noise(Vector((x * .045, y * .03, 12))))
    if y < 4:
        for px_, py_ in steps:
            q = math.hypot((x - px_) / .055, (y - py_) / .085)
            if q < 1.8: h += -.03 * math.exp(-q * q * 1.4) + .008 * math.exp(-(q - 1.2) ** 2 * 9)
    return h + hollows(x, y, cr)
def stand(x, y, up=0.0): p = W.G(x, y); p.z = height(p.x, p.y) + up; return p

if want('ground'):
    W.put('ground', net_ground(W, height, dust('dust', '#B9B4AE', '#8A8689'), 2.0))
    st = dust('stone', '#A5A09C', '#716E74', .4)
    for i, (x, y, r) in enumerate([(-24, 700, .22), (-160, 660, .4), (590, 640, .5), (300, 500, .13), (170, 500, .2), (446, 706, .2), (92, 676, .07), (102, 684, .045), (318, 690, .06), (240, 474, .25), (128, 548, .07), (-90, 520, .4), (500, 508, .4)]): W.put('ground', rock(f'rk{i}', stand(x, y, r * .25), r, st, i + 21))
    pl = []; pb = rock('peb', (0, 0, 0), 1, st, 40)
    for _ in range(200): x, y = rnd.uniform(-210, 610), 450 + 330 * rnd.random(); pl.append((stand(x, y, .004), rnd.uniform(.006, .02), (rnd.random() * 6, rnd.random() * 6, 0), 0))
    W.put('ground', *scatter('pebbles', [pb], pl))
if want('far'):
    for i, (y, hh, c, c2) in enumerate([(80, 15, '#A8A4A4', '#77747E'), (36, 4.2, '#B4AFAA', '#838087')]): W.put('far', mountains(f'mount{i}', y, hh, dust(f'mount{i}', c, c2, .3), i + 3, .62, sharp=2.3))

# ---- the Milky Way ----
if want('milky'):
    M = Mat('milky'); co = M.n('Mapping', Vector=M.co(), Rotation=(0, -.42, 0), Scale=(1, 1, 1)).outputs[0]; s = M.n('SeparateXYZ', Vector=co)
    wob = M.math('MULTIPLY', M.math('SUBTRACT', M.noise(co, 1.4, 4), .5), .5); band = M.math('SUBTRACT', 1.0, M.math('MULTIPLY', M.math('ABSOLUTE', M.math('ADD', M.math('ADD', s.outputs[2], -.12), wob)), 2.3))
    fil = M.noise(co, 4.2, 12, .66, .08); den = M.math('MULTIPLY', M.math('MAXIMUM', band, 0.0), M.math('SUBTRACT', M.math('MULTIPLY', fil, 2.6), .85)); d2 = M.ramp(den, [(.03, (0, 0, 0)), (.45, (.4, .4, .4)), (.9, (1, 1, 1))])
    c = M.ramp(M.noise(co, 1.2, 3), [(.38, C('#4F7BFF')), (.52, C('#A98CFF')), (.66, C('#FFB59A'))]); e = M.n('Emission', Color=c.outputs[0], Strength=2.6); mx = M.n('MixShader', **{'0': M.math('MULTIPLY', d2.outputs[0], .42), '1': M.n('BsdfTransparent').outputs[0], '2': e.outputs[0]}); M.ln(mx.outputs[0], M.out.inputs[0])
    k = 500 / W.k; o = mesh('milky', [(-1.05, 0, -1), (1.05, 0, -1), (1.05, 0, 1), (-1.05, 0, 1)], [(0, 1, 2, 3)], M.m, False); o.location = W.at(200, 150, 500); o.scale = (400 * k,) * 3; W.put('milky', o)

# ---- the Earth: a map drawn from the coasts' outlines, and twelve pictures of it as it turns ----
LAND = [  # (longitude, latitude)
    [(-17,15),(-16,21),(-13,27),(-10,31),(-6,35.5),(0,36),(10,37),(11,33),(19,30),(24,32),(32,31),(34,27),(37,21),(39,15),(43,11.5),(51,11.5),(48,5),(42,-2),(39,-7),(40,-15),(35,-20),(35,-24),(32,-29),(27,-34),(18,-34.5),(15,-27),(12,-17),(13,-9),(9,-1),(9,4),(5,6),(-4,5),(-8,4.5),(-13,9)],
    [(-9,37),(-9,43),(-2,43.5),(-1,46),(-4.5,48.5),(2,51),(8,54),(9,57),(11,56),(12,54.3),(20,54.5),(24,59),(30,60),(33,66),(41,67),(45,68),(60,69),(70,73),(80,73),(100,77),(112,74),(130,72),(142,73),(160,70),(179.9,69),(179.9,65),(170,60),(163,58),(160,52),(156,57),(160,61),(150,59),(140,54),(141,48),(135,43),(129,41),(129,36),(126,35),(125,39),(121,39),(119,37),(122,32),(121,28),(114,22),(108,21),(106,19),(109,13),(105,9),(101,13),(100,9),(104,2),(101,3),(98,9),(97,16),(92,22),(87,21),(80,15),(80,10),(77,8),(73,17),(72,21),(67,25),(57,26),(56,24),(59,22),(55,17),(44,12.5),(39,21),(35,28),(35,32),(36,36),(30,36.5),(27,37),(27,40),(36,41.5),(41,41.5),(38,47),(30,46),(28,43),(26,40.5),(23,38),(20,40),(19,42),(14,45),(13,44),(18,40),(16,38),(12,42),(9,44),(3,43),(0,39),(-2,37),(-5,36)],
    [(5,59),(8,58),(12,56),(16,57),(19,60),(18,63),(22,65.5),(26,65),(24,61),(30,60),(31,69),(25,71),(16,69),(10,64),(5,61)], [(-5,50),(1,51),(1.5,53),(-1,55),(-2,57.5),(-4,58.6),(-6,57),(-4.5,54.5),(-3,53.5),(-5,52)],
    [(-24,65),(-20,63.5),(-14,65),(-17,66.5),(-22,66.3)], [(-45,60),(-53,66),(-57,74),(-70,77),(-60,82),(-30,83),(-18,78),(-22,71),(-38,66)],
    [(-168,66),(-160,70.5),(-140,70),(-125,70),(-110,68),(-95,69),(-85,69),(-94,60),(-92,57),(-82,55),(-79,52),(-78,60),(-70,61),(-65,59),(-56,52),(-65,48),(-61,46),(-70,43),(-74,40),(-76,35),(-81,31),(-80,26),(-83,30),(-90,29),(-97,27),(-97,21),(-90,21),(-87,21),(-88,16),(-83,14),(-83,9.5),(-78,9),(-80,7.5),(-86,11),(-95,16),(-106,21),(-113,31),(-117,33),(-123,38),(-124,47),(-132,55),(-145,60),(-155,58),(-165,61)],
    [(-78,9),(-72,12),(-62,10.5),(-51,5),(-50,0),(-35,-6),(-39,-14),(-41,-22),(-48,-26),(-53,-34),(-58,-38),(-65,-42),(-68,-50),(-69,-55),(-74,-52),(-73,-40),(-70,-20),(-76,-14),(-81,-5),(-79,1)], [(114,-22),(122,-18),(130,-12),(136,-12),(140,-17),(142,-11),(146,-19),(153,-26),(150,-37),(140,-38),(131,-31),(118,-35),(115,-33)],
    [(44,-25),(47,-25),(50,-15),(44,-18)], [(131,32),(137,35),(141,37),(142,42),(145,44),(140,43),(137,37)], [(95,5),(105,-5),(103,-5),(98,1)], [(109,1),(117,6),(116,-4),(110,-3)], [(131,-1),(141,-3),(150,-10),(139,-8)], [(173,-35),(178,-38),(172,-44),(167,-46),(173,-41)], [(120,18),(122,16),(125,9),(122,8),(121,13)]]
ERIN = [(-10,52),(-6.3,52.2),(-6,54),(-7,55.3),(-9.8,54)]
EARTH = (292, 222, 64)
def fbm(w, h, base, seed, octs=6, rough=.55):   # noise that closes round the globe
    g = np.random.default_rng(seed); out = np.zeros((h, w)); amp = 1.0; tot = 0
    for o_ in range(octs):
        nx, ny = base * 2 ** (o_ + 1), base * 2 ** o_; t = g.random((ny + 1, nx)); X = np.arange(w) / w * nx; Y = np.arange(h) / h * ny; x0 = X.astype(int); y0 = Y.astype(int); fx = X - x0; fy = (Y - y0)[:, None]; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); x1 = (x0 + 1) % nx
        out += amp * ((t[y0][:, x0] * (1 - fx) + t[y0][:, x1] * fx) * (1 - fy) + (t[y0 + 1][:, x0] * (1 - fx) + t[y0 + 1][:, x1] * fx) * fy); tot += amp; amp *= rough
    return out / tot
def inside(poly, X, Y):
    r = np.zeros(X.shape, bool); n = len(poly)
    for i in range(n):
        (x1, y1), (x2, y2) = poly[i], poly[(i + 1) % n]
        if y1 != y2: r ^= ((y1 > Y) != (y2 > Y)) & (X < (x2 - x1) * (Y - y1) / (y2 - y1) + x1)
    return r
def earth_maps(w=2048, h=1024):
    lon = np.arange(w) / w * 360 - 180; lat = np.arange(h) / h * 180 - 90; LO, LA = np.meshgrid(lon, lat); q = fbm(w, h, 12, 1) - .5; q2 = fbm(w, h, 12, 2) - .5
    X, Y = LO + q * 9, LA + q2 * 7; land = np.zeros(LO.shape, bool)
    for p in LAND: land |= inside(p, X, Y)
    erin = inside(ERIN, LO + q * 3, LA + q2 * 2); land |= erin; ice = (LA < -69 + q * 26) | (LA > 82 + q * 20); snow = ((LA > 66 + q * 40) & land) | ice | (inside(LAND[5], X, Y))
    def dome(a_, b_, ra, rb): return np.exp(-((LO - a_) / ra) ** 2 - ((LA - b_) / rb) ** 2)
    dry = np.clip(dome(5, 23, 30, 9) + dome(28, 23, 16, 9) + dome(47, 23, 13, 9) + dome(132, -25, 15, 8) + dome(95, 41, 22, 6) * .8 + dome(-111, 33, 9, 7) * .8 + dome(20, -24, 7, 7) * .8 + dome(63, 34, 12, 8) * .8 + q * 1.3, 0, 1)[..., None]
    m = (fbm(w, h, 24, 3) - .5)[..., None]; col = lambda k: np.array(srgb(k)); wet = np.clip((np.abs(LA)[..., None] - 12) / 45 + m * .8, 0, 1)
    g = col('#1F7A34') * (1 - wet) + col('#7FA04A') * wet; g = g * (1 - dry) + col('#E0B878') * dry; g = g * (1 + m * .7); g[erin] = np.array(srgb('#3FD05E'))
    lm = land.astype(float); near_ = lm.copy()
    for _ in range(14): near_ = (near_ + np.roll(near_, 3, 0) + np.roll(near_, -3, 0) + np.roll(near_, 3, 1) + np.roll(near_, -3, 1)) / 5
    sea = col('#0A3E9A') * (1 - near_[..., None]) + col('#2FA6D8') * near_[..., None]; c = np.where(land[..., None], g, sea); c = np.where(snow[..., None], col('#F2F7FC') * (1 + m * .15), c)
    # clouds: bands along the storms' latitudes, torn by noise
    n1 = fbm(w, h, 6, 4, 7, .6); n2 = fbm(w, h, 10, 5, 6, .6); sh = ((np.arange(w)[None, :] + (n2 * 190).astype(int)) % w); n1 = np.take_along_axis(n1, sh, 1); belt = .5 + .5 * np.cos(np.radians(LA * 6)); cl = np.clip((n1 + belt * .10 - .555) * 5.5, 0, 1) * .92; cl = np.where(erin, cl * .1, cl); cl *= 1 - .6 * dome(5, 24, 30, 10)
    def img(name, rgb):
        im = bpy.data.images.new(name, w, h, float_buffer=False); im.colorspace_settings.name = 'Non-Color'; px = np.ones((h, w, 4), np.float32); px[..., :3] = np.clip(rgb, 0, 1); im.pixels.foreach_set(px.ravel()); im.update(); return im
    return img('earth', c ** (1 / 2.0)), img('earthc', np.repeat(cl[..., None], 3, 2))
if any(want(f'earth{i}') for i in range(12)):
    ei, ci = earth_maps(); N, K = 128, 64; vs, uv, fs = [], [], []
    for j in range(K + 1):
        la = (j / K - .5) * math.pi
        for i in range(N + 1): lo = (i / N - .5) * 2 * math.pi; vs.append((math.cos(la) * math.sin(lo), -math.cos(la) * math.cos(lo), math.sin(la))); uv.append((i / N, j / K))
    for j in range(K):
        for i in range(N): q = j * (N + 1) + i; fs.append((q, q + 1, q + N + 2, q + N + 1))
    M = Mat('earth', .55); T1 = M.n('TexImage'); T1.image = ei; T2 = M.n('TexImage'); T2.image = ci; g = M.n('Gamma', Color=T1.outputs[0], Gamma=2.0); mx = M.n('MixRGB', Fac=T2.outputs[0], Color1=g.outputs[0], Color2=(.95, .97, 1, 1)); M.ln(mx.outputs[0], 'Base Color'); M.rim(C('#6FC4FF'), 1.0, .42, 3.4)
    M.b.inputs['Specular IOR Level'].default_value = .35; ex, ey, er = EARTH; R0 = er * 150 / W.k
    for f in range(12):
        o = mesh(f'earth{f}', vs, fs, M.m); u = o.data.uv_layers.new(name='UV')
        for l in o.data.loops: u.data[l.index].uv = uv[l.vertex_index]
        o.location = W.at(ex, ey, 150); o.scale = (R0,) * 3; o.rotation_euler = (Matrix.Rotation(math.radians(42), 4, 'X') @ Matrix.Rotation(math.radians(-14), 4, 'Y') @ Matrix.Rotation(math.radians(8 + 30 * f), 4, 'Z')).to_euler(); rounded(W, o, ex, ey); W.put(f'earth{f}', o)

gold = Mat('foil', .28, C('#F0A93A'), .85); gold.bump(gold.noise(gold.co(), 5.5, 3, .5, .6), .9, .06); gold = gold.m
white = mat('white', srgb('#E9E8EC'), .5, noise_amt=.06, noise_scale=8); grey = mat('grey', srgb('#9A9AA6'), .45, metal=.5); dark = mat('dark', srgb('#22242E'), .15, coat=1); red = mat('red', srgb('#E8463C'), .5); steel = mat('steel', srgb('#C8CAD4'), .3, metal=.9)
# ---- the lander: a golden box on legs, a white cabin that can fly off, a flag beside it ----
base = stand(54, 482); S = 1.0
L_ = lambda x, y, z: base + Vector((x, y, z)) * S
if want('lander'):
    W.put('lander', cyl('desc', L_(0, 0, 1.12), 1.32, .95, gold, r2=1.32, seg=8, bevel=.05), cyl('deck', L_(0, 0, 1.63), 1.36, .08, grey, seg=8, bevel=.02), cyl('noz', L_(0, 0, .5), .42, .4, dark, r2=.22, seg=24))
    for q in range(4):
        an = math.pi / 4 + q * math.pi / 2 + .15; ca, sa = math.cos(an), math.sin(an); W.put('lander', tube(f'leg{q}', [L_(ca * 1.2, sa * 1.2, 1.4), L_(ca * 1.75, sa * 1.75, .75), L_(ca * 2.15, sa * 2.15, .08)], [.07, .07, .06], gold), tube(f'str{q}', [L_(ca * 1.15 - sa * .5, sa * 1.15 + ca * .5, .75), L_(ca * 1.6, sa * 1.6, .55), L_(ca * 1.95, sa * 1.95, .35)], .035, steel), tube(f'stl{q}', [L_(ca * 1.15 + sa * .5, sa * 1.15 - ca * .5, .75), L_(ca * 1.6, sa * 1.6, .55), L_(ca * 1.95, sa * 1.95, .35)], .035, steel), cyl(f'pad{q}', L_(ca * 2.15, sa * 2.15, .05), .30, .09, gold, r2=.24, seg=20))
    an = math.pi / 4 + math.pi + .15; ca, sa = math.cos(an), math.sin(an)      # a ladder down the front leg
    for q in range(7): t = q / 6; m_ = Vector((ca * (1.24 + .72 * t), sa * (1.24 + .72 * t) - .09, 1.42 - 1.05 * t)); W.put('lander', tube(f'rung{q}', [L_(m_.x - sa * k, m_.y + ca * k, m_.z) for k in (-.2, 0, .2)], .022, steel, 6))
if want('ascent'):
    W.put('ascent', cyl('cab', L_(0, -.05, 2.34), 1.05, 1.15, white, r2=.92, seg=10, bevel=.10), box('nose', L_(-.12, -.98, 2.24), (.95, .5, .85), white, bevel=.12), box('tank', L_(.98, -.1, 2.15), (.6, .9, .8), gold, bevel=.2), box('tank2', L_(-1.0, -.05, 2.12), (.55, .85, .7), grey, bevel=.18), cyl('hatch', L_(-.12, -1.25, 2.05), .24, .04, grey, rot=(math.pi / 2, 0, 0)), cyl('lid', L_(0, 0, 3.0), .42, .24, grey, r2=.34, seg=20, bevel=.04))
    for sx in (-1, 1): W.put('ascent', mesh(f'win{sx}', [tuple(L_(-.12 + sx * .12, -1.242, 2.56)), tuple(L_(-.12 + sx * .42, -1.242, 2.56)), tuple(L_(-.12 + sx * .20, -1.242, 2.30))], [(0, 1, 2)], dark, False))
    di = ball('dish', L_(.62, -.35, 3.35), (.36, .36, .14), white, 24); di.rotation_euler = (.9, .5, 0); W.put('ascent', di, tube('mast', [L_(.55, -.2, 2.9), L_(.6, -.28, 3.1), L_(.62, -.33, 3.3)], .035, steel), tube('ant', [L_(-.55, -.1, 2.9), L_(-.6, -.1, 3.3), L_(-.62, -.1, 3.7)], .018, steel), ball('antb', L_(-.62, -.1, 3.72), .05, red, 12))
    for sx in (-1, 1): W.put('ascent', box(f'rcs{sx}', L_(sx * .98, -.62, 2.62), (.2, .2, .2), grey, bevel=.03))
def flag(group, x, y, cloth, S=1.0):
    b = stand(x, y); P_ = lambda u, v, w: b + Vector((u, v, w)) * S; pole = mat(f'pole{group}', srgb('#D8DAE2'), .3, metal=.8); vs, fs, N, K = [], [], 22, 12
    for j in range(K + 1):
        for i in range(N + 1): u, v = i / N, j / K; vs.append(tuple(P_(.03 + u * .92, -.05 * math.sin(u * 7 + v) * (.3 + v), 1.80 - v * .60 - .02 * math.sin(u * 9))))
    for j in range(K):
        for i in range(N): q = j * (N + 1) + i; fs.append((q, q + N + 1, q + N + 2, q + 1))
    o = mesh(f'cloth{group}', vs, fs, cloth); u = o.data.uv_layers.new(name='UV')
    for l in o.data.loops: i = l.vertex_index; u.data[l.index].uv = ((i % (N + 1)) / N, 1 - (i // (N + 1)) / K)
    W.put(group, tube(f'p{group}', [P_(0, 0, -.1), P_(0, 0, 1), P_(0, 0, 1.86)], .022 * S, pole), tube(f'r{group}', [P_(0, 0, 1.82), P_(.5, 0, 1.82), P_(.97, 0, 1.82)], .014 * S, pole), o)
def painted(name, w, h, fn):   # a small picture for a cloth
    y, x = np.mgrid[0:h, 0:w]; x = (x + .5) / w; y = (y + .5) / h; px = np.ones((h, w, 4), np.float32); px[..., :3] = fn(x, y); im = bpy.data.images.new(name, w, h); im.pixels.foreach_set(px.ravel()); im.update()
    M = Mat(name, .8); t = M.n('TexImage', Vector=M.co('UV')); t.image = im; M.ln(t.outputs[0], 'Base Color'); M.ln(t.outputs[0], 'Emission Color'); M.b.inputs['Emission Strength'].default_value = .12; return M.m
raw = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
if want('flag'):
    def art(x, y):
        c = np.tile(raw('#3E8EF0'), (*x.shape, 1)); d = np.hypot((x - .5) * 1.55, y - .5); c[d < .33] = raw('#FFFFFF'); c[d < .26] = raw('#2B74D8'); c[(np.hypot((x - .45) * 1.55, (y - .55) * 1.3) < .13)] = raw('#4CC974'); c[(np.hypot((x - .58) * 1.9, y - .40) < .08)] = raw('#4CC974'); return c
    flag('flag', -26, 494, painted('flagart', 256, 160, art), 1.15)
if want('myflag'):
    def art2(x, y):
        c = np.tile(raw('#FFF3E0'), (*x.shape, 1)); u, v = (x - .22) * 1.5, y - .28; t = (u + v) / 1.414; s = (u - v) / 1.414; k = (t > 0) & (t < .58) & (np.abs(s) < .02 + t * .20); c[k] = raw('#FF8A2B')
        for an in (.45, .8, 1.15): ca, sa = math.cos(an), math.sin(an); q, r = (x - .50) * 1.5, y - .70; l = q * ca + r * sa; c[(l > -.03) & (l < .24) & (np.abs(-q * sa + r * ca) < .035)] = raw('#43B04A')
        return c
    flag('myflag', 96, 520, painted('carrotart', 256, 160, art2), .9)

# ---- the telescope: brass and blue, turned to the Earth ----
TEL = stand(30, 632); TP = TEL + Vector((0, 0, .92)); blue = mat('blue', srgb('#3C55C8'), .3, coat=.8); brass = mat('brass', srgb('#F2B544'), .25, metal=.75); wood = mat('wood', srgb('#9A6238'), .6, noise_amt=.3, noise_scale=9)
if want('tripod'):
    for q in range(3): an = -1.35 + q * 2.094; W.put('tripod', tube(f'tl{q}', [TP + Vector((0, 0, -.02)), TP + Vector((math.cos(an) * .19, math.sin(an) * .19, -.5)), Vector((TEL.x + math.cos(an) * .37, TEL.y + math.sin(an) * .37, TEL.z - .01))], [.034, .03, .022], wood))
    W.put('tripod', ball('head', TP, .065, brass, 20))
if want('tube'):
    d = (W.at(292, 222, 90) - TP); d = Vector((d.x, d.y * .22, d.z)).normalized(); q = d.to_track_quat('Z', 'Y').to_euler(); at_ = lambda t: TP + Vector((0, -.02, .10)) + d * t
    W.put('tube', cyl('t1', at_(.12), .095, .74, blue, rot=q, bevel=.015), cyl('t2', at_(.58), .125, .24, blue, rot=q, bevel=.02), cyl('t3', at_(-.32), .062, .2, brass, rot=q, bevel=.01), cyl('t4', at_(-.45), .042, .12, dark, rot=q), *[cyl(f'tr{i}', at_(t), r, .035, brass, rot=q) for i, (t, r) in enumerate([(-.22, .108), (.10, .106), (.46, .136), (.70, .136)])], cyl('lens', at_(.705), .115, .01, dark, rot=q))

# ---- the greenhouse: a glass dome with soil, glowing carrots and its gardener ----
GH = stand(386, 502); GR = 1.72; Q = lambda x, y, z: GH + Vector((x, y, z))
if want('ghbase'):
    W.put('ghbase', cyl('ring', Q(0, 0, .08), GR + .16, .30, white, r2=GR + .10, seg=64, bevel=.05), cyl('ring2', Q(0, 0, .24), GR + .05, .06, grey, seg=64), cyl('soil', Q(0, 0, .24), GR - .04, .10, mat('soil', srgb('#5A3E30'), 1, noise_amt=.5, noise_scale=5), seg=48))
    lf = [leafy(f'gl{i}', srgb(c), .4) for i, c in enumerate(['#4CBF62', '#74DA7A', '#2F9E58'])]; pr = [tuft_mesh(f'gt{i}', lf, 16, .06, (.16, .34), .02, 90 + i) for i in range(3)]
    W.put('ghbase', *scatter('ghplants', pr, [(Q(math.cos(an) * r, math.sin(an) * r, .28), rnd.uniform(.8, 1.5), (0, 0, an), rnd.randrange(3)) for an, r in [(rnd.random() * 3.1, rnd.uniform(.9, 1.45)) for _ in range(26)]]))
    for i in range(16): an = i / 16 * 6.283; W.put('ghbase', ball(f'bolt{i}', Q(math.cos(an) * (GR + .15), math.sin(an) * (GR + .15), .12), .035, grey, 10))
    lp = bpy.data.lights.new('ghl', 'POINT'); lp.energy = 26; lp.color = (.75, 1, .62); lp.shadow_soft_size = .5; lo = link(bpy.data.objects.new('ghl', lp)); lo.location = Q(0, -.1, 1.25); W.put('ghbase', lo)
def carrot(group, x, y, s, lean):
    M = Mat(group, .45, C('#FF8A1E')); M.b.inputs['Emission Color'].default_value = (*C('#FF7A10'), 1); M.b.inputs['Emission Strength'].default_value = .55; g = mat(group + 'g', srgb('#7CF08A'), .5, emit=(C('#6CF07A'), .8)); f = Q(x, y, .26)
    o = cyl(group, f + Vector((0, 0, .10 * s)), .02, .42 * s, M.m, r2=.125 * s, seg=24, bevel=.03); W.put(group, o, ball(group + 'top', f + Vector((0, 0, .30 * s)), (.123 * s, .123 * s, .06 * s), M.m, 20))
    for i in range(7): an = i / 7 * 6.283; l = (.34 + .1 * (i % 3)) * s; W.put(group, tube(f'{group}s{i}', [f + Vector((0, 0, .32 * s)), f + Vector((math.cos(an) * .06, math.sin(an) * .06, .32 * s + l * .6)), f + Vector((math.cos(an) * .17 * s, math.sin(an) * .17 * s, .32 * s + l))], [.018, .024, .006], g, 6))
if want('carrot0'): carrot('carrot0', -.86, -.5, 1.0, 0)
if want('carrot1'): carrot('carrot1', -.34, -.72, .86, 0)
skin = Mat('alien', .35, C('#6FDB72')); skin.b.inputs['Subsurface Weight'].default_value = .35; skin.b.inputs['Subsurface Radius'].default_value = (.06, .1, .03); skin.b.inputs['Coat Weight'].default_value = .4; skin.rim(C('#D6FF9A'), .5); skin = skin.m
AL = Q(.52, -.42, .28); A_ = lambda x, y, z: AL + Vector((x, y, z)) * 1.08
if want('alien'):
    o = blob('alienb', [((0, 0, .18), (.21, .18, .24)), ((0, 0, .36), (.14, .13, .14)), ((0, -.02, .64), (.30, .26, .25)), ((0, -.04, .54), (.26, .23, .18)), ((-.2, -.05, .26), (.07, .07, .13))], .03); o.data.materials.append(skin); o.location = AL; o.scale = (1.08,) * 3; W.put('alien', o)
    for sx in (-1, 1): W.put('alien', tube(f'an{sx}', [A_(sx * .12, 0, .84), A_(sx * .17, 0, 1.0), A_(sx * .22, 0, 1.12)], [.022, .018, .014], skin), ball(f'anb{sx}', A_(sx * .22, 0, 1.15), .05, glowing(f'anb{sx}', C('#D8FF7A'), 2.2), 16))
    W.put('alien', tube('smile', [A_(-.09, -.285, .53), A_(0, -.305, .492), A_(.09, -.285, .53)], .010, mat('mouth', srgb('#1F5A34'), .6)))
if want('arm'): W.put('arm', tube('arm', [A_(.17, -.05, .36), A_(.32, -.1, .42), A_(.40, -.12, .58)], [.055, .05, .045], skin), ball('hand', A_(.41, -.12, .62), .07, skin, 16))
for i, (x, z) in enumerate([(-.14, .64), (.14, .64), (0, .80)]):
    if want(f'eye{i}'): W.put(f'eye{i}', ball(f'ew{i}', A_(x, -.235 + (.03 if i == 2 else 0), z), .085, mat(f'ew{i}', (.95, .97, 1), .15, coat=1), 24), ball(f'ep{i}', A_(x, -.297 + (.03 if i == 2 else 0), z - .005), (.046, .03, .05), dark, 20), ball(f'eh{i}', A_(x + .018, -.328 + (.03 if i == 2 else 0), z + .02), .014, glowing(f'eh{i}', (1, 1, 1), 2), 10))
if want('ghglass'):
    M = Mat('glass', .04); fr = M.n('LayerWeight', Blend=.32).outputs['Facing']; mx = M.n('MixShader', **{'0': M.math('ADD', M.math('MULTIPLY', M.math('POWER', fr, 2.2), .62), .035), '1': M.n('BsdfTransparent').outputs[0], '2': M.n('BsdfPrincipled', Base_Color=(*C('#BFE9FF'), 1), Roughness=.05, Emission_Color=(*C('#BFF0FF'), 1), Emission_Strength=.35).outputs[0]}); M.ln(mx.outputs[0], M.out.inputs[0])
    vs, fs, N, K = [], [], 64, 20
    for j in range(K + 1):
        la = j / K * math.pi / 2
        for i in range(N): lo = i / N * 6.2832; vs.append((GR * math.cos(la) * math.cos(lo), GR * math.cos(la) * math.sin(lo), .26 + GR * .98 * math.sin(la)))
    for j in range(K):
        for i in range(N): q = j * N + i; fs.append((q, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i))
    o = mesh('dome', vs, fs, M.m); o.location = GH; W.put('ghglass', o); rib = mat('rib', srgb('#DDE4EC'), .35, metal=.6)
    for i in range(5): lo = -math.pi + i * math.pi / 4 + .0; W.put('ghglass', tube(f'rib{i}', [Q(GR * math.cos(la) * math.cos(lo), GR * math.cos(la) * math.sin(lo), .26 + GR * .98 * math.sin(la)) for la in [k / 8 * math.pi / 2 for k in range(9)]], .026, rib, 8))
    W.put('ghglass', tube('belt', [Q(GR * .80 * math.cos(t), GR * .80 * math.sin(t), .26 + GR * .98 * .6) for t in [-math.pi + k / 16 * math.pi for k in range(17)]], .022, rib, 8), cyl('cap', Q(0, 0, .27 + GR * .98), .2, .09, rib, r2=.14, seg=24))
    W.put('ghglass', tube('shine', [Q(GR * .985 * math.cos(la) * math.cos(-2.25), GR * .985 * math.cos(la) * math.sin(-2.25), .26 + GR * .97 * math.sin(la)) for la in (.45, .65, .85, 1.0)], [.01, .05, .045, .008], glowing('shine', (1, 1, 1), 1.6), 8))

# ---- the rover: a white box with a golden belly, a head on a mast, a dish ----
RB = stand(364, 676); V = lambda x, y, z: RB + Vector((x, y, z))
if want('rover'):
    W.put('rover', box('body', V(0, 0, .52), (.98, .52, .22), white, bevel=.07), box('belly', V(0, 0, .39), (.86, .46, .12), gold, bevel=.04), box('panel', V(.10, .02, .70), (.84, .62, .035), mat('sol', srgb('#1D3FA8'), .2, coat=1), rot=(math.radians(16), 0, 0), bevel=.01), box('rack', V(-.05, -.27, .52), (.42, .03, .1), gold, bevel=.01))
    for q in range(1, 6): W.put('rover', box(f'pl{q}', V(-.32 + q * .14, -.0, .722), (.008, .60, .008), steel, rot=(math.radians(16), 0, 0), bevel=0))
    for q in (-1, 1): W.put('rover', tube(f'bog{q}', [V(-.42, q * .30, .19), V(-.22, q * .30, .42), V(0, q * .30, .19), V(.22, q * .30, .42), V(.42, q * .30, .19)], .024, steel, 8))
    for q in (-1, 0, 1): W.put('rover', cyl(f'bw{q}', V(q * .42, .34, .19), .17, .14, mat('tyre', srgb('#3A3A48'), .8), rot=(math.pi / 2, 0, 0), seg=28, bevel=.02))
    W.put('rover', tube('mast', [V(-.36, 0, .6), V(-.37, 0, .8), V(-.38, 0, 1.0)], .032, steel), tube('dmast', [V(.38, 0, .62), V(.38, 0, .8), V(.38, 0, .92)], .018, steel))
if want('roverhead'): W.put('roverhead', box('rh', V(-.38, -.02, 1.10), (.36, .24, .20), white, bevel=.07), box('rhb', V(-.38, -.02, 1.01), (.30, .22, .05), gold, bevel=.02), tube('rha', [V(-.24, 0, 1.18), V(-.21, 0, 1.28), V(-.2, 0, 1.36)], .008, steel, 6), ball('rhr', V(-.2, 0, 1.37), .022, red, 12))
if want('rovereyes'):
    for sx in (-1, 1): W.put('rovereyes', cyl(f're{sx}', V(-.38 + sx * .082, -.155, 1.11), .066, .05, grey, rot=(math.pi / 2, 0, 0), seg=28), ball(f'rl{sx}', V(-.38 + sx * .082, -.175, 1.11), (.056, .024, .056), dark, 24), ball(f'rg{sx}', V(-.38 + sx * .082 + .018, -.202, 1.13), .014, glowing(f'rg{sx}', (1, 1, 1), 2.5), 10))
if want('roverdish'): o = ball('rd', V(.38, -.05, 1.06), (.19, .19, .075), white, 28); o.rotation_euler = (1.0, .35, 0); W.put('roverdish', o, tube('rdf', [V(.38, -.1, 1.1), V(.36, -.2, 1.16), V(.35, -.25, 1.19)], .01, steel, 6), ball('rdb', V(.35, -.26, 1.195), .026, red, 12))
for q in range(3):
    if want(f'wheel{q}'):
        c = V((q - 1) * .42, -.36, .19); ty = mat(f'ty{q}', srgb('#3A3A48'), .8); W.put(f'wheel{q}', cyl(f'w{q}', c, .19, .14, ty, rot=(math.pi / 2, 0, 0), seg=32, bevel=.03), cyl(f'h{q}', c + Vector((0, -.06, 0)), .10, .05, steel, rot=(math.pi / 2, 0, 0), seg=24, bevel=.02), *[box(f'tr{q}{i}', c + Vector((math.cos(i / 14 * 6.283) * .19, 0, math.sin(i / 14 * 6.283) * .19)), (.035, .15, .03), ty, rot=(0, -i / 14 * 6.283, 0), bevel=.005) for i in range(14)], *[box(f'sp{q}{i}', c + Vector((0, -.075, 0)), (.27, .02, .03), grey, rot=(0, i * math.pi / 3, 0), bevel=.005) for i in range(3)])

if want('near'):
    st2 = dust('stone2', '#7E7A7C', '#514F58', .4)
    for i, (x, y, r) in enumerate([(-150, 806, .5), (-60, 822, .38), (480, 820, .42), (575, 800, .5), (10, 832, .28)]): W.put('near', rock(f'nr{i}', W.G(x, y), r, st2, 80 + i, .6))
W.casts = {'ground': ['lander', 'ascent', 'flag', 'tripod', 'tube', 'ghbase', 'rover', 'roverhead', 'wheel0', 'wheel1', 'wheel2'], 'lander': ['ascent'], 'carrot0': ['ghbase'], 'carrot1': ['ghbase'], 'alien': ['ghbase'], 'rover': ['roverhead']}
W.render(OUT, ONLY, SPP)
