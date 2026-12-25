# The garden: a meadow with a blossoming tree, a stone wall and a cottage far off.  day | dusk | night | snow
#   Blender -b -P worlds/garden.py -- <out> <light> [px] [spp] [layers,…]
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from world import *
a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = int(a[3]) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
W = World(PX, LIGHT); snow = LIGHT.startswith('snow'); rnd = random.Random(7)
want = lambda n: not ONLY or n in ONLY

def height(x, y):   # metres: flat round Lucky, soft swells further off
    f = sstep(2.0, 9.0, y + 1.5); return (noise.noise(Vector((x * .16, y * .13, 3))) * .34 + noise.noise(Vector((x * .5, y * .4, 9))) * .07) * (.18 + f)
def ground_mesh(m, y0=-3.4, y1=70, nx=110, ny=120):
    vs, fs = [], []
    for j in range(ny + 1):
        t = j / ny; y = y0 + (y1 - y0) * t ** 2.4; half = 5.0 + (y - y0) * .85
        for i in range(nx + 1): x = (i / nx * 2 - 1) * half; vs.append((x, y, height(x, y)))
    for j in range(ny):
        for i in range(nx): q = j * (nx + 1) + i; fs.append((q, q + 1, q + nx + 2, q + nx + 1))
    return mesh('ground', vs, fs, m)

# ---- the ground, its grass and small flowers ----
if want('ground'):
    if snow:
        g = ground_mesh(mat('snow', (.90, .93, .98), .55, sub=.25, noise_amt=.05, noise_scale=3))
        W.put('ground', g)
        fir = mat('fir', srgb('#2F5D46'), .8, noise_amt=.4, noise_scale=8); sn = bpy.data.materials['snow']
        for k, (fx, fy, fs) in enumerate([(330, 498, 1.25), (372, 512, .95), (-150, 500, 1.35), (468, 496, 1.5), (548, 520, 1.15), (150, 484, .8)]):
            b0 = W.G(fx, fy); b0.z = height(b0.x, b0.y); W.put('ground', cyl(f'ft{k}', b0 + Vector((0, 0, .12 * fs)), .07 * fs, .3 * fs, mat('trunk', srgb('#6B4A36'), .9)))
            for q in range(5):
                r = (.62 - q * .115) * fs; z = (.36 + q * .3) * fs; W.put('ground', cyl(f'f{k}{q}', b0 + Vector((0, 0, z)), r, .46 * fs, fir, r2=r * .12, seg=22, bevel=.02), cyl(f'fs{k}{q}', b0 + Vector((0, 0, z + .055 * fs)), r * .93, .43 * fs, sn, r2=r * .1, seg=22, bevel=.03))
        stem = mat('dry', srgb('#8C7A55'), .9); pr = [tuft_mesh(f'd{i}', [stem], 9, .03, (.06, .15), .004, i) for i in range(3)]
        pl = []
        for _ in range(150):
            x, y = rnd.uniform(-190, 590), 452 + 300 * rnd.random() ** 1.4
            if abs(x - 200) < 130 and y > 560: continue
            p = W.G(x, y); p.z = height(p.x, p.y) - .02; pl.append((p, rnd.uniform(.7, 1.4), (0, 0, rnd.random() * 6), rnd.randrange(3)))
        W.put('ground', *scatter('dry', pr, pl))
    else:
        g = ground_mesh(mat('soil', srgb('#4E7D2C'), .95, noise_amt=.4, noise_scale=1.2, color2=srgb('#3A6424'))); W.put('ground', g)
        greens = [mat(f'g{i}', srgb(c), .55, sub=.0) for i, c in enumerate(['#6FAE3C', '#86C04B', '#589A33', '#A3CF5B'])]
        tufts = [tuft_mesh(f't{i}', greens, 30, .055, (.07, .15), .0072, i) for i in range(6)]
        pl = []
        for _ in range(15000):
            x, y = rnd.uniform(-215, 615), 434 + 372 * rnd.random() ** .8
            p = W.G(x, y); p.z = height(p.x, p.y) - .01
            s = rnd.uniform(.75, 1.35) * (1 + .5 * noise.noise(Vector((p.x * .9, p.y * .9, 0)))) * (1 + max(0, (520 - y)) / 60)
            if abs(x - 200) < 118 and 596 < y < 690: s *= .55       # trodden low where Lucky sits
            pl.append((p, s, (0, 0, rnd.random() * 6.28), rnd.randrange(6)))
        W.put('ground', *scatter('grass', tufts, pl))
        # daisies and buttercups, tiny ones
        cen = mat('cen', srgb('#FFC928'), .5); prot = []
        for i, c in enumerate(['#FFFFFF', '#FFE34D', '#FF9CC4', '#C9A7FF']):
            pm = mat(f'pet{i}', srgb(c), .5, sub=.2); vs, fs = [], []; N = 7
            for k in range(N):
                an = k / N * 6.283; ca, sa = math.cos(an), math.sin(an); q = len(vs)
                for u, wv in ((.12, .10), (.62, .24), (1.0, .10)): vs += [(ca * u - sa * wv, sa * u + ca * wv, .12 * u), (ca * u + sa * wv, sa * u - ca * wv, .12 * u)]
                fs += [(q, q + 1, q + 3, q + 2), (q + 2, q + 3, q + 5, q + 4)]
            f = mesh(f'fl{i}', vs, fs, pm); q = ball(f'c{i}', (0, 0, .1), (.2, .2, .12), cen, 12); bpy.context.view_layer.objects.active = f; f.select_set(True); q.select_set(True); bpy.ops.object.join(); prot.append(f)
        pl = []
        for _ in range(420):
            x, y = rnd.uniform(-205, 605), 440 + 350 * rnd.random() ** 1.1
            if abs(x - 200) < 120 and 560 < y < 700: continue
            p = W.G(x, y); p.z = height(p.x, p.y) + rnd.uniform(.08, .14); pl.append((p, rnd.uniform(.022, .042) * (1 + max(0, 520 - y) / 90), (rnd.uniform(.3, .9), rnd.uniform(-.3, .3), rnd.random() * .8), rnd.choice([0, 0, 0, 1, 1, 2, 3])))
        W.put('ground', *scatter('daisy', prot, pl))
        # clover patches
        cl = mat('clover', srgb('#4F9A46'), .6); lp = leaf_mesh('clv', cl, .9, 1, .1); pl = []
        for _ in range(26):
            cx, cy = rnd.uniform(-190, 590), rnd.uniform(560, 770)
            for _ in range(46):
                p = W.G(cx + rnd.gauss(0, 14), cy + rnd.gauss(0, 7)); p.z = height(p.x, p.y) + rnd.uniform(.05, .1)
                for k in range(3): pl.append((p, .028, (rnd.uniform(-.2, .3), 0, k * 2.094 + rnd.random() * .3), 0))
        W.put('ground', *scatter('clover', [lp], pl))
    # an old dry-stone wall across the meadow
    st = [mat(f'st{i}', srgb(c), .95, noise_amt=.35, noise_scale=7) for i, c in enumerate(['#9A968C', '#85827B', '#ADA79A'])]
    for i in range(210):
        x = -7.5 + i * .118 * 1.35 / 1.35 + rnd.uniform(-.03, .03); row = i % 3; xx = -9 + (i // 3) * .27 + rnd.uniform(-.04, .04)
        yy = 6.6 + .35 * math.sin(xx * .5); s = rnd.uniform(.1, .15)
        o = ball(f'stone{i}', (xx, yy + rnd.uniform(-.03, .03), height(xx, yy) + .07 + row * .15), (s * 1.25, s * .9, s * .72), rnd.choice(st), 12); o.rotation_euler = (rnd.random() * .5, rnd.random() * .4, rnd.random()); W.put('ground', o)
        if snow and row == 2: W.put('ground', ball(f'cap{i}', (xx, yy, height(xx, yy) + .5), (.19, .15, .06), bpy.data.materials['snow'], 12))

# ---- far away: hills, hedgerows, a white cottage with smoke ----
if want('far'):
    cols = [('#9CC257', '#7FA946', 26, 2.6), ('#8DBE77', '#6FA35F', 48, 8.5), ('#9FC6B4', '#86B0A2', 90, 24.0)]
    if snow: cols = [('#EAF0F8', '#D5DFEC', 26, 2.6), ('#DDE7F3', '#C6D4E6', 48, 8.5), ('#CFDCEC', '#B9CADF', 90, 24.0)]
    for i, (c, c2, y, hh) in enumerate(cols):
        vs, fs, N, M = [], [], 90, 14; half = y * .85 + 12
        def ridge(x): return hh * (.55 + .45 * noise.noise(Vector((x * (1.6 / half) * 1.7 + i * 7.3, i, 0))))
        for j in range(M + 1):
            t = j / M
            for k in range(N + 1): x = (k / N * 2 - 1) * half; vs.append((x, y + t * y * .35, ridge(x) * math.sin(t * math.pi / 2) - .15))
        for j in range(M):
            for k in range(N): q = j * (N + 1) + k; fs.append((q, q + 1, q + N + 2, q + N + 1))
        W.put('far', mesh(f'hill{i}', vs, fs, mat(f'hill{i}', srgb(c), 1, noise_amt=.3, noise_scale=.35, color2=srgb(c2))))
        bush = mat(f'bush{i}', srgb(['#5E8F46', '#5F9468', '#7EA98F'][i]) if not snow else srgb(['#C4D3E4', '#B9CADD', '#B4C6DA'][i]), 1, noise_amt=.35, noise_scale=1.4)
        for k in range([26, 44, 34][i]):
            x = rnd.uniform(-half * .8, half * .8); t = rnd.choice([.3, .62, .95]) + rnd.uniform(-.03, .03); r = rnd.uniform(.7, 1.3) * [.9, 1.5, 2.6][i]
            W.put('far', far_tree(f'b{i}_{k}', (x, y + t * y * .35, ridge(x) * math.sin(t * math.pi / 2) - .1), r, bush, k, rnd.uniform(.8, 1.3)))
    cx, cy, cz = 8.6, 30, 2.35
    wall = mat('lime', (.93, .91, .86), .9); thatch = mat('thatch', srgb('#B98F52') if not snow else (.93, .95, .99), 1, noise_amt=.25, noise_scale=9); dark = mat('dk', srgb('#7A2F2A'), .7); lit = mat('lit', (1, .8, .4), .5, emit=((1, .72, .32), 9 if LIGHT not in ('day', 'snow') else .4))
    W.put('far', box('house', (cx, cy, cz), (3.4, 1.7, 1.15), wall, bevel=.05)); r = cyl('roof', (cx, cy, cz + 1.0), 1.55, 3.8, thatch, r2=1.55, rot=(0, math.pi / 2, 0), seg=3, bevel=.12); r.scale = (.62, 1, 1); r.rotation_euler = (0, math.pi / 2, 0); W.put('far', r)
    W.put('far', box('door', (cx, cy - .87, cz - .18), (.42, .05, .8), dark), box('w1', (cx - 1.0, cy - .87, cz + .05), (.42, .05, .42), lit), box('w2', (cx + 1.0, cy - .87, cz + .05), (.42, .05, .42), lit), box('chim', (cx + 1.35, cy, cz + 1.6), (.36, .36, .7), wall))

# ---- the tree: an old apple in blossom (bare, white and hung with lights in winter) ----
if want('tree'):
    base = W.G(-14, 588); base.z = height(base.x, base.y) - .06; S = 1.18
    bark = mat('bark', srgb('#7A5A44'), .95, noise_amt=.45, noise_scale=12); T = lambda *p: Vector(base) + Vector(p) * S
    limbs = [([(0, 0, 0), (.05, 0, .7), (-.08, .02, 1.4), (.05, 0, 2.0)], [.26, .2, .16, .13]), ([(.0, 0, 1.3), (.45, -.1, 1.8), (1.0, -.15, 2.2), (1.35, -.1, 2.55)], [.13, .1, .07, .04]), ([(-.05, 0, 1.45), (-.5, .05, 1.95), (-1.0, .1, 2.3), (-1.35, .1, 2.8)], [.12, .09, .06, .035]),
             ([(.05, 0, 1.9), (.2, -.05, 2.5), (.55, -.05, 3.0)], [.11, .08, .04]), ([(0, 0, 1.9), (-.3, 0, 2.6), (-.45, .1, 3.2)], [.1, .07, .035]), ([(.5, -.1, 1.85), (.9, -.35, 1.95), (1.45, -.45, 1.9)], [.07, .05, .025])]
    for i, (p, r) in enumerate(limbs): W.put('tree', tube(f'limb{i}', [T(*q) for q in p], [x * S for x in r], bark))
    if snow:
        sm = mat('snowt', (.93, .95, 1), .5, sub=.3)
        for i, (p, r) in enumerate(limbs[1:]): W.put('tree', tube(f'sn{i}', [T(q[0], q[1], q[2] + r[min(k, len(r) - 1)] * .75) for k, q in enumerate(p)], [x * .72 for x in r], sm))
        for i in range(46):
            l = limbs[1 + i % 5][0]; q = l[-1 - (i % 2)]; e = (q[0] + rnd.uniform(-.75, .75), q[1] + rnd.uniform(-.4, .4), q[2] + rnd.uniform(.0, .65)); W.put('tree', tube(f'tw{i}', [T(*q), T((q[0] + e[0]) / 2 + rnd.uniform(-.1, .1), (q[1] + e[1]) / 2, (q[2] + e[2]) / 2 + .08), T(*e)], [.025, .017, .006], bark), tube(f'tws{i}', [T(q[0], q[1], q[2] + .02), T((q[0] + e[0]) / 2, (q[1] + e[1]) / 2, (q[2] + e[2]) / 2 + .11), T(e[0], e[1], e[2] + .02)], [.02, .016, .008], sm))
        cols = [(1, .25, .2), (1, .75, .2), (.3, .8, .4), (.3, .55, 1), (1, .4, .75)]; ems = [mat(f'bulb{i}', c, .3, emit=(c, 5 if LIGHT == 'snow' else 3.2)) for i, c in enumerate(cols)]
        for i in range(44):
            l = limbs[1 + i % 5][0]; t = rnd.random(); q0, q1 = l[int(t * (len(l) - 1))], l[int(t * (len(l) - 1)) + 1] if int(t * (len(l) - 1)) + 1 < len(l) else l[-1]; f = rnd.random(); W.put('tree', ball(f'blb{i}', T(q0[0] + (q1[0] - q0[0]) * f, q0[1] - .12, q0[2] + (q1[2] - q0[2]) * f - .06), .058, ems[i % 5], 10))
    else:
        pet = [mat(f'bl{i}', srgb(c), .6, sub=.25) for i, c in enumerate(['#FFD3E4', '#FFB3D1', '#FFE9F1', '#FF9CC2'])] + [mat('lf', srgb('#7DB54A'), .6)]
        W.put('tree', *crown('crown', base, [((-1.15, .1, 2.75), .72), ((-.45, .1, 3.25), .82), ((.5, 0, 3.05), .85), ((1.2, -.1, 2.6), .68), ((0, -.15, 2.5), .75), ((1.45, -.4, 2.0), .42), ((-1.55, .1, 2.3), .45)], pet, n=13000, size=.075, seed=3, scale=S))

# ---- clouds: each its own, they drift and answer ----
for k, (x, y, sz, sd) in enumerate([(112, 96, 1.0, 3), (330, 236, .72, 8), (-90, 210, .85, 5), (520, 120, 1.05, 11)]):
    if want(f'cloud{k}'): W.put(f'cloud{k}', cloud(f'cloud{k}', W.at(x, y, 14), sz * 1.5, sd))

# ---- soft grass right at the glass ----
if want('near') and not snow:
    gm = [mat(f'n{i}', srgb(c), .5) for i, c in enumerate(['#5C9A30', '#79B441', '#48862A'])]; pr = [tuft_mesh(f'nt{i}', gm, 34, .1, (.22, .46), .013, 40 + i) for i in range(4)]; pl = []
    for _ in range(150):
        x = rnd.choice([rnd.uniform(-210, 40), rnd.uniform(360, 610), rnd.uniform(-210, 610)]); y = rnd.uniform(775, 815); p = W.G(x, y); pl.append((p, rnd.uniform(.45, .85) * (.5 if 60 < x < 340 else 1), (0, 0, rnd.random() * 6), rnd.randrange(4)))
    W.put('near', *scatter('near', pr, pl))
# grass and daisies grow up round the trunk
if want('tree') and not snow:
    gg = [mat(f'tg{i}', srgb(c), .55) for i, c in enumerate(['#6FAE3C', '#86C04B', '#589A33'])]; pr = [tuft_mesh(f'tt{i}', gg, 30, .06, (.08, .17), .0072, 70 + i) for i in range(3)]
    W.put('tree', *scatter('troot', pr, [(base + Vector((rnd.gauss(0, .26), -.12 - rnd.random() * .22, .03)), rnd.uniform(.9, 1.5), (0, 0, rnd.random() * 6), rnd.randrange(3)) for _ in range(46)]))
W.casts = {'ground': ['tree']}
W.render(OUT, ONLY, SPP)
