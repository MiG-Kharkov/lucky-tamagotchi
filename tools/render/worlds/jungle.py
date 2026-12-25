# The jungle: a clearing under great trees, a waterfall into a pool, a parrot on its branch, a liana, a monkey on a mossy
# rock, a hibiscus bush.  day | dusk | night        run.sh worlds/jungle.py <out> <light> [px] [spp] [layers,…]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gardenPond import *

# a big soft leaf along +y with a raised middle, folded and bent down; torn: cuts between the veins
def big_leaf(name, m, w=.42, l=1.0, bend=.35, fold=.16, n=14, torn=0.0):
    vs, fs = [], []
    for i in range(n + 1):
        u = i / n; r = w * .5 * max(.02, math.sin(math.pi * min(.985, .05 + u * .95)) ** .72) * (1 - .25 * u)
        for v in (-1, -.55, 0, .55, 1): vs.append((v * r, u * l + abs(v) * r * .35, -bend * u * u * l + fold * r * abs(v) + .025 * math.sin(u * 40) * abs(v) * w - (.012 if v == 0 else 0)))
    for i in range(n):
        for j in range(4):
            if torn and j in (0, 3) and i % 3 == 1 and i > 1: continue
            q = i * 5 + j; fs.append((q, q + 1, q + 6, q + 5))
    return mesh(name, vs, fs, m)
def leafy(name, c, c2=None, sub=.14, rough=.52):   # a leaf's green: glossy, light shows through
    return mat(name, c, rough, sub=sub, noise_amt=.22, noise_scale=3.0, color2=c2, coat=.05)
# a palm's or a fern's frond: leaflets both sides of a bent rib; joined into one mesh so it can be scattered
def frond(name, m, rib, n=26, l=1.0, wide=.34, drop=.55, w=.05):
    vs, fs, mi = [], [], []; c = lambda t: Vector((0, l * t * (1 - .12 * t), l * (.38 * t - drop * t * t)))
    for i in range(n):
        t = .10 + .90 * i / (n - 1); p = c(t); ln = wide * l * math.sin(math.pi * min(.97, .16 + t * .80)) ** .7
        for s in (-1, 1):
            d = Vector((s * .86, .50, -.22 - .25 * t)).normalized(); q = len(vs); e = p + d * ln; mid = p + d * ln * .5 + Vector((0, 0, .03 * l)); wv = Vector((0, w * l * .5, 0)); vs += [tuple(p - wv * .5), tuple(p + wv * .5), tuple(mid + wv), tuple(mid - wv), tuple(e)]; fs += [(q, q + 1, q + 2, q + 3), (q + 3, q + 2, q + 4)]; mi += [0, 0]
    for i in range(12): a, b = c(i / 12), c((i + 1) / 12); r = .012 * l * (1 - i / 14); q = len(vs); vs += [(a.x - r, a.y, a.z), (a.x + r, a.y, a.z), (b.x + r, b.y, b.z), (b.x - r, b.y, b.z)]; fs.append((q, q + 1, q + 2, q + 3)); mi.append(1)
    o = mesh(name, vs, fs, m); o.data.materials.append(rib)
    for p, k in zip(o.data.polygons, mi): p.material_index = k
    return o
def rocky(name, balls, m, res=.08, rough=.22, scale=.5, moss=None):
    o = blob(name, balls, res=res)
    for ns, st in ((scale, rough), (scale * .28, rough * .35)): d = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new(f'{name}{ns}', 'VORONOI'); tx.noise_scale = ns; tx.distance_metric = 'DISTANCE'; d.texture = tx; d.strength = st; d.mid_level = .4; d.texture_coords = 'GLOBAL'
    o.data.materials.append(m); return o
def moss_rock(name, stone, moss, k=.55):   # stone, with moss where it faces up
    m = mat(name, stone, .9, noise_amt=.4, noise_scale=3.2); t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; L = t.links.new; src = b.inputs['Base Color'].links[0].from_socket
    g = N('ShaderNodeNewGeometry'); s = N('ShaderNodeSeparateXYZ'); L(g.outputs['Normal'], s.inputs[0]); co = N('ShaderNodeTexCoord'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.4; n.inputs['Detail'].default_value = 6; L(co.outputs['Object'], n.inputs[0]); a = N('ShaderNodeMath'); a.operation = 'ADD'; L(s.outputs[2], a.inputs[0]); L(n.outputs[0], a.inputs[1])
    r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = min(.98, k + .28); r.color_ramp.elements[1].position = min(1.0, k + .42); L(a.outputs[0], r.inputs[0]); mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L(r.outputs[0], mx.inputs[0]); L(src, mx.inputs[6]); mx.inputs[7].default_value = (*moss, 1); L(mx.outputs[2], b.inputs['Base Color']); bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = .5; bu.inputs['Distance'].default_value = .06; L(n.outputs[0], bu.inputs['Height']); L(bu.outputs[0], b.inputs['Normal']); return m
def hosts(sc): return [sc[i] for i in range(0, len(sc), 2)]

def leafy_tree(W, name, loc, r, m, lm, seed, tall):   # a far crown with leaves all over it
    W.put('far', far_tree(name, loc, r, m, seed, tall), *crown(name + 'l', loc, [((0, 0, .55 * tall + .05), 1.0)], lm, n=230, size=.40, seed=seed, scale=r))

def build():
    OUT, LIGHT, PX, SPP, ONLY = args(); W = World(PX, LIGHT); night, dusk = LIGHT == 'night', LIGHT == 'dusk'; rnd = random.Random(51); want = lambda *n: not ONLY or any(x in ONLY for x in n)
    mirror_sky(W, *{'day': ((.80, .95, .72), (.35, .62, .48)), 'dusk': ((1.0, .60, .36), (.40, .26, .40)), 'night': ((.08, .16, .26), (.015, .035, .08))}[LIGHT], earth=(.05, .09, .03))
    mist = {'day': srgb('#CDE9B8'), 'dusk': srgb('#EBB08C'), 'night': srgb('#1E3A5C')}[LIGHT]
    pool = loop([(-3.6, 3.1), (-2.5, 2.55), (-1.75, 2.75), (-1.35, 3.6), (-1.55, 4.7), (-2.0, 5.6), (-3.2, 6.1), (-5.2, 6.0), (-7.6, 5.4), (-9.5, 4.2), (-8.6, 3.2), (-6.2, 3.3)], 6); WZ = -.08
    def fn(X, Y):
        d = sdf(X, Y, pool); f = np.clip((Y - 1) / 9, 0, 1); f = f * f * (3 - 2 * f); h = (fbm(X, Y, .18, 43) * .5 + fbm(X, Y, .6, 6) * .10) * (.12 + f) + np.clip((Y - 9) / 10, 0, 1) ** 2 * 1.4; k = np.clip(d / .5, 0, 1); k = k * k * (3 - 2 * k)
        return np.where(d > 0, WZ - .03 + (h - WZ + .03) * k, WZ - .03 - np.minimum(.5, -d * .7))
    land = Land(W, fn, y1=40, step=.1, x0=-30, x1=30); greens = [mat(f'g{i}', srgb(c), .5) for i, c in enumerate(['#4F9A34', '#69B23F', '#3C8230', '#8AC650'])]
    ferns = [leafy(f'fe{i}', srgb(c)) for i, c in enumerate(['#4FA63E', '#6BBE4A', '#388A3A'])]; rib = mat('rib', srgb('#8FBF5A'), .6); stone = moss_rock('mossy', srgb('#8C877C'), srgb('#5F9A3A'), .50)
    def clump(group, name, p, s, n=9, seed=0, lift=.55, m=None):   # ferns out of one root
        r2 = random.Random(seed); pr = [frond(f'{name}{i}', (m or ferns)[(i + seed) % len(m or ferns)], rib) for i in range(2)]; W.put(group, *scatter(name, pr, [(Vector(p) + Vector((math.cos(a) * .03, math.sin(a) * .03, 0)), s * r2.uniform(.75, 1.15), Euler((r2.uniform(lift * .4, lift * 1.4), r2.uniform(-.15, .15), a - math.pi / 2)), i % 2) for i, a in [(i, i / n * 6.283 + r2.uniform(-.25, .25)) for i in range(n)]]))

    # -- the floor of the clearing and the pool --
    if want('ground'):
        g = sheet('ground', tint_mat('soil', .95, .35, 1.4, .3), land.z, y1=38, nx=230, ny=270, half=lambda y, y0: 6 + (y - y0) * .9); V = np.array([v.co[:2] for v in g.data.vertices]); d = sdf(V[:, 0], V[:, 1], pool); k = np.clip(d / .35, 0, 1)[:, None]; far = np.clip((V[:, 1] - 8) / 12, 0, 1)[:, None]
        C = np.array(srgb('#6A5A38')) * (1 - k) + np.array(srgb('#3D6E28')) * k; C = C * (1 - far) + np.array(srgb('#6FA848')) * far; tint(g, C); W.put('ground', g)
        w = sheet('water', water_mat('water', srgb('#1D7F8E'), srgb('#6DB59A'), rough=.05, wave=.22, scale=(2.2, 5)), lambda X, Y: X * 0 + WZ, y0=2.0, y1=6.6, nx=90, ny=60, half=lambda y, y0: 10.0, pw=1.0); V = np.array([v.co[:2] for v in w.data.vertices]); grey(w, np.clip(-sdf(V[:, 0], V[:, 1], pool) / 1.0, 0, 1)); W.put('ground', w)
        D = lambda a, b: float(sdf(np.array([a]), np.array([b]), pool)[0]); meadow(W, land, 'ground', greens, rnd, 14500, y0=452, keep=lambda x, y, a, b: 0 if D(a, b) < .10 else 1.15 if D(a, b) < .4 else 1.0, limit=16)
        blossoms(W, land, 'ground', rnd, 240, flower_protos(('#FFFFFF', '#FFD64D', '#FF8FC0', '#FF9A5A')), [0, 0, 1, 2, 3], keep=lambda x, y, a, b: b < 9 and D(a, b) > .3)
        pr = [ball(f'rk{i}', (0, 0, 0), (1.1, .85, .62), moss_rock(f'mr{i}', srgb(c), srgb('#6A9E3E'), .62), 18) for i, c in enumerate(['#9A958A', '#837E74'])]
        for o in pr: q = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new(o.name, 'CLOUDS'); tx.noise_scale = .6; q.texture = tx; q.strength = .3
        W.put('ground', *scatter('rocks', pr, [((x, y, WZ + s * .18), s, (rnd.uniform(-.2, .2), rnd.uniform(-.2, .2), rnd.random() * 6), i % 2) for i, (x, y, s) in enumerate([(-1.30, 3.35, .20), (-1.52, 2.82, .13), (-1.36, 4.2, .24), (-2.1, 2.50, .17), (-2.62, 2.44, .11), (-3.4, 2.92, .20), (-4.4, 3.18, .15), (-1.6, 5.0, .30), (-5.8, 3.25, .22), (-7.6, 3.1, .3), (-2.35, 2.52, .08), (-1.2, 3.75, .10)])]))
        for i, (x, y, s) in enumerate([(-.95, 4.6, .55), (-.2, 6.8, .7), (1.6, 7.6, .75), (2.9, 6.2, .7), (4.9, 5.2, .8), (6.4, 7.8, 1.0), (-1.0, 8.0, .9), (-5.6, 2.3, .55), (-3.9, 1.6, .42), (5.3, 2.4, .6), (7.6, 4.2, .9), (3.9, 9.5, 1.0), (.8, 10.5, 1.0), (9.5, 7, 1.2)]): clump('ground', f'fc{i}', land.on(x, y, .02), s, 10, i)

    # -- the forest going away into the mist, and the canopy over it --
    if want('far'):
        for k, (y, n, hz) in enumerate(((44, 15, .60), (30, 12, .36), (20, 9, .14))):
            tm = mat(f'ft{k}', mix(srgb('#6E5A42'), mist, hz), 1, noise_amt=.2, noise_scale=1.5); fm = [mat(f'fl{k}{i}', mix(srgb(c), mist, hz), 1, noise_amt=.35, noise_scale=1.1) for i, c in enumerate(['#3F8436', '#5B9E3E', '#2F6E34'])]; half = (y + 6) * .74; lm = [mat(f'fv{k}{i}', mix(srgb(c), mist, hz), .7, sub=.1) for i, c in enumerate(['#4E9A3C', '#76B846', '#377F3A', '#95C850'])]
            for i in range(n):
                x = -half + 2 * half * (i + rnd.uniform(.15, .85)) / n; r = rnd.uniform(.26, .5) * (1 + k * .0); top = rnd.uniform(9, 13) * (y / 30) ** .5 * 1.25; ln = rnd.uniform(-.8, .8)
                if k == 2 and -11 < x < 1.5: continue
                W.put('far', tubes(f'tr{k}{i}', [([(x, y, -1), (x + ln * .3, y, top * .5), (x + ln, y, top)], [r * 1.5, r * .9, r * .6])], tm, 3))
                for j in range(3): leafy_tree(W, f'cr{k}{i}{j}', (x + ln + rnd.uniform(-2, 2), y + rnd.uniform(-1, 1), top + rnd.uniform(-1.6, 1.5)), rnd.uniform(1.9, 3.0) * (y / 30) ** .5, rnd.choice(fm), lm, i * 3 + j + k * 50, .8)
            for i in range(n + 5):
                x = -half + 2 * half * (i + rnd.random()) / (n + 5)
                if k == 2 and -10 < x < 1: continue
                leafy_tree(W, f'un{k}{i}', (x, y - 1.2, .2 + k * .1), rnd.uniform(1.1, 2.0) * (y / 30) ** .4, rnd.choice(fm), lm, i + 200 + k * 40, rnd.uniform(.7, 1.1))
        pm = [mat(f'pf{i}', mix(srgb(c), mist, .30), .6) for i, c in enumerate(['#4E9A3C', '#6DB648'])]; prb = mat('prb', mix(srgb('#A8B86A'), mist, .3), .8); ptr = mat('ptr', mix(srgb('#8C7358'), mist, .25), .95, noise_amt=.3, noise_scale=6)
        for k, (x, y, h, ln) in enumerate([(3.6, 17, 5.6, .9), (8.8, 16, 7.0, -1.0), (-13.5, 17, 7.4, .9)]):
            W.put('far', tubes(f'pt{k}', [([(x, y, -.3), (x + ln * .25, y, h * .4), (x + ln * .7, y, h * .8), (x + ln, y, h)], [.22, .16, .13, .12])], ptr, 3)); W.put('far', *scatter(f'pp{k}', [frond(f'pfr{k}{i}', pm[i], prb, 34, 1.0, .30, .85, .035) for i in range(2)], [((x + ln, y, h), rnd.uniform(2.2, 2.9), Euler((rnd.uniform(-.1, .75), rnd.uniform(-.2, .2), i / 15 * 6.283)), i % 2) for i in range(15)]))

    # -- the waterfall: a mossy cliff, the falling water, mist at its foot --
    cx, cy = -2.85, 6.4   # where the water falls
    if want('ground'):
        nx, nz = 190, 130; vs, cs = [], []; lip = lambda x: 6.1 + noise.noise(Vector((x * .5, 1, 4))) * .9 + .28 * max(0, abs(x - cx) - 1) ** .8 - .55 * math.exp(-((x - cx) / .75) ** 4)
        for j in range(nz + 1):
            for i in range(nx + 1):
                x = -14.5 + 14.6 * i / nx; u = j / nz; z = -.6 + (lip(x) + .6) * min(1, u / .86); b = max(0, (u - .86) / .14); st = noise.noise(Vector((x * .35, z * .9, 8))) * .75 + noise.noise(Vector((x * 1.1, z * 1.6, 2))) * .34 + .34 * (abs(noise.noise(Vector((x * .8, z * .45, 5)))) * 2); edge_ = sstep(-1.1, .1, x); y = 6.9 + edge_ * 5 + .10 * z + .9 * u ** 2 - st * (1 - .2 * u) + b * 5 + .55 * math.exp(-((x - cx) / .7) ** 4) * min(1, u * 1.6)
                vs.append((x, y, z + b * .5 - edge_ * u * 2.6)); up = noise.noise(Vector((x * .7, z * .9, 14))) + (u - .55) * 1.1 + .25 * abs(x - cx) * .3; c = mix(srgb('#8A8478'), srgb('#5F5A52'), .5 + noise.noise(Vector((x * 1.2, z * 1.8, 1))) * .9); c = mix(c, mix(srgb('#5E9A38'), srgb('#7DB548'), .5 + noise.noise(Vector((x * 2, z * 2, 3)))), sstep(.10, .34, up)); c = mix(c, (.10, .10, .09), .6 * math.exp(-((x - cx) / 1.0) ** 4) * (1 - b)); cs.append(c)
        w_ = nx + 1; o = mesh('cliff', vs, [(j * w_ + i, j * w_ + i + 1, (j + 1) * w_ + i + 1, (j + 1) * w_ + i) for j in range(nz) for i in range(nx)], tint_mat('cliff', .9, .3, 2.6, .7)); tint(o, cs); W.put('ground', o)
        for i, (x, z, s) in enumerate([(-1.55, 5.9, .9), (-.9, 5.0, .8), (-4.3, 6.1, .95), (-5.8, 6.6, 1.1), (-1.35, 3.6, .55), (-4.4, 3.9, .6), (-7.6, 6.7, 1.2), (-9.4, 6.4, 1.2), (-5.4, 2.2, .7), (-7.4, 3.4, .8), (-1.2, 1.6, .55), (-10.8, 4.0, 1.1), (-3.75, 1.0, .45)]): clump('ground', f'rf{i}', (x, 6.55 + .10 * z + .9 * (z / 7) ** 2 - .55 + sstep(-1.1, .1, x) * 3, z), s, 10, i + 30, .75)
        bl = [leafy(f'bl{i}', srgb(c)) for i, c in enumerate(['#3F9A46', '#5DB552', '#2F8440'])]; pr = [big_leaf(f'rbl{i}', bl[i], .5, 1, .5) for i in range(3)]; pl = []
        for x, z, s, n in ((-.7, 6.0, 1.5, 9), (-4.9, 6.9, 1.7, 9), (-8.6, 7.0, 1.9, 10), (-12, 6.8, 2.0, 10)):
            for i in range(n): a = i / n * 6.283 + rnd.uniform(-.2, .2); pl.append(((x, 7.3 + sstep(-1.1, .1, x) * 3.4, z), s * rnd.uniform(.7, 1.1), Euler((rnd.uniform(.3, 1.0), rnd.uniform(-.25, .25), a)), rnd.randrange(3)))
        W.put('ground', *scatter('rbl', pr, pl))
    if want('fall'):
        m = bpy.data.materials.new('fall'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; L = t.links.new; b.inputs['Roughness'].default_value = .25; b.inputs['Subsurface Weight'].default_value = .2
        co = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (5.5, 1, .42); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 7; n.inputs['Roughness'].default_value = .6; L(co.outputs['Object'], mp.inputs[0]); L(mp.outputs[0], n.inputs[0]); r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .34; r.color_ramp.elements[1].position = .60; r.color_ramp.elements[0].color = (*srgb('#7CCBE0'), 1); r.color_ramp.elements[1].color = (.96, .99, 1, 1); L(n.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color'])
        at = N('ShaderNodeVertexColor'); at.layer_name = 'Col'; mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY_ADD'; mu.inputs[1].default_value = 1.7; L(at.outputs[0], mu.inputs[0]); L(n.outputs[0], mu.inputs[2]); r2 = N('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position = .55; r2.color_ramp.elements[1].position = .80; L(mu.outputs[0], r2.inputs[0]); L(r2.outputs[0], b.inputs['Alpha']); bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = .5; bu.inputs['Distance'].default_value = .12; L(n.outputs[0], bu.inputs['Height']); L(bu.outputs[0], b.inputs['Normal']); vs, g, fs = [], [], []; NX, NZ = 40, 70
        for j in range(NZ + 1):
            u = j / NZ; z = 5.62 * (1 - u) + WZ * u; hw = .62 + .30 * u ** 1.3 + .05 * math.sin(u * 9)
            for i in range(NX + 1): v = -1 + 2 * i / NX; vs.append((cx + v * hw + .04 * math.sin(u * 7), cy + .95 - .55 * min(1, u * 3) - .55 * u - .10 * math.cos(v * 7 + u * 2) * u + (1 - min(1, u * 14)) * .8, z)); g.append((1 - abs(v)) * 1.4)
        for j in range(NZ):
            for i in range(NX): q = j * (NX + 1) + i; fs.append((q, q + 1, q + NX + 2, q + NX + 1))
        o = mesh('fall', vs, fs, m); grey(o, g); W.put('fall', o)
    if want('foam'):
        o = cloud('foam', (cx, cy - .35, WZ - .05), 1.12, 9, flat=.5, density=13); W.put('foam', o)

    # -- the great tree on the right, its branch, vines and big leaves --
    bark = mat('bark', srgb('#7E6349'), .95, noise_amt=.5, noise_scale=5); t0 = land.at(434, 600, -.1); T = lambda x, y, z: t0 + Vector((x, y, z))
    if want('bigtree', 'ground'):
        W.put('bigtree', tubes('trunk', [([T(0, 0, -.1), T(-.06, 0, 1.2), T(.04, 0, 3.2), T(-.1, 0, 5.6), T(.1, 0, 9), T(.0, 0, 13)], [.72, .50, .44, .46, .56, .70])] + [([T(.30 * math.cos(a), .30 * math.sin(a), 1.5), T(.62 * math.cos(a), .62 * math.sin(a), .55), T(1.35 * math.cos(a), 1.2 * math.sin(a), .02), T(1.9 * math.cos(a), 1.6 * math.sin(a), -.12)], [.16, .20, .15, .05]) for a in (-2.75, -2.05, -1.3, -.55, .1, 3.0)], bark, 5))
        br = [T(-.1, -.1, 1.62), T(-.7, -.25, 1.78), T(-1.25, -.30, 1.72), T(-1.72, -.28, 1.80)]; W.put('bigtree', tubes('branch', [(br, [.17, .12, .085, .045]), ([T(-1.0, -.28, 1.77), T(-1.18, -.36, 2.02), T(-1.42, -.36, 2.2)], [.05, .035, .015]), ([T(-.1, 0, 3.4), T(-.9, .1, 4.1), T(-1.9, .1, 4.5)], [.2, .13, .06]), ([T(.2, 0, 3.0), T(1.0, .1, 3.6), T(2.0, .1, 3.9)], [.2, .13, .06])], bark, 4)); print('Time: AT branch', [land.draw(p) for p in br])
        W.put('bigtree', *scatter('brl', [big_leaf(f'brl{i}', leafy(f'brm{i}', srgb(c)), .42, 1, .35) for i, c in enumerate(['#4FAE48', '#6CC255'])], [(Vector(p), s, Euler((e, rnd.uniform(-.3, .3), a)), i % 2) for i, (p, s, e, a) in enumerate([(br[3], .34, .4, 1.2), (br[3], .30, -.3, 2.3), (br[3], .32, .2, .5), (T(-1.42, -.36, 2.2), .30, .6, 1.0), (T(-1.42, -.36, 2.2), .28, 0, 2.2), (T(-1.40, -.36, 2.18), .26, .2, -.2), (br[2], .22, -.2, 2.9), (T(-1.18, -.36, 2.0), .24, .1, 2.6)])]))
        mm = moss_rock('mossb', srgb('#6F9A3E'), srgb('#86B84A'), .3); vn = mat('vn', srgb('#6B8F3A'), .8); W.put('bigtree', tubes('climb', [([T((.50 - z * .02) * math.cos(a0 + z * w_), (.50 - z * .02) * math.sin(a0 + z * w_) - .02, z) for z in np.linspace(.1, 7, 26)], .035) for a0, w_ in ((-2.6, .55), (-1.2, -.42))] + [([T(x, -.1, 12), T(x + .14, -.1, 8), T(x + .1, -.12, 4.8), T(x - .05, -.12, z1)], [.035, .035, .03, .014]) for x, z1 in ((-1.55, 2.9), (-.75, 3.3), (1.1, 2.2), (1.7, 3.0))], vn, 2)); pl = []
        for _ in range(150): z = rnd.uniform(.2, 6.5); a0, w_ = rnd.choice(((-2.6, .55), (-1.2, -.42))); a = a0 + z * w_; pl.append((T(.53 * math.cos(a), .53 * math.sin(a) - .03, z), rnd.uniform(.12, .22), Euler((-1.0 + rnd.uniform(-.4, .4), rnd.uniform(-.6, .6), rnd.uniform(-.9, .9))), rnd.randrange(2)))
        for x, z1 in ((-1.55, 2.9), (-.75, 3.3), (1.1, 2.2), (1.7, 3.0)): pl += [(T(x + rnd.uniform(-.05, .08), -.14, rnd.uniform(z1, 9.5)), rnd.uniform(.13, .22), Euler((-1.2 + rnd.uniform(-.4, .4), rnd.uniform(-.5, .5), rnd.random() * 6)), rnd.randrange(2)) for _ in range(38)]
        W.put('bigtree', *scatter('cll', [big_leaf(f'cll{i}', leafy(f'clm{i}', srgb(c)), .62, 1, .2) for i, c in enumerate(['#3F9440', '#66B84C'])], pl)); [clump('bigtree', f'tf{i}', land.on(t0.x + x, t0.y + y, .02), s, 10, 70 + i) for i, (x, y, s) in enumerate([(-1.2, -.7, .5), (.9, -.9, .62), (1.9, -.5, .8), (2.7, .2, .9)])]
    if want('canopy'):   # big leaves hang into the picture from above, dark against the light
        lm = [leafy(f'ca{i}', srgb(c)) for i, c in enumerate(['#2F8038', '#469A42', '#25703A'])]; pr = [big_leaf(f'cal{i}', lm[i], .44, 1, .45, torn=(0, 1, 0)[i]) for i in range(3)] + [frond(f'caf{i}', lm[i], rib, 30, 1, .3, .7, .04) for i in range(2)]; pl = []
        for x, y, n, s, spread in ((-190, -150, 9, 2.0, 1.1), (-110, -190, 9, 2.0, 1.0), (-10, -205, 8, 1.55, .9), (90, -225, 6, 1.2, .8), (290, -225, 6, 1.25, .8), (380, -205, 8, 1.6, .9), (480, -190, 9, 2.0, 1.0), (590, -150, 9, 2.1, 1.1), (-215, 20, 6, 1.6, .8), (612, 40, 6, 1.7, .8)):
            for i in range(n): a = (i + .5) / n * 2 - 1; p = W.at(x + rnd.uniform(-22, 22), y + rnd.uniform(-14, 14), 6.6 + rnd.uniform(-.5, .5)); d = Vector((a * spread * 1.2 + (.5 if x < -200 else -.5 if x > 600 else 0), rnd.uniform(-.5, .1), -1 + abs(a) * .5)).normalized(); q = d.to_track_quat('Y', 'Z').to_euler(); q.y += rnd.uniform(-.5, .5); pl.append((p, s * rnd.uniform(.65, 1.05), q, rnd.randrange(5)))
        W.put('canopy', *scatter('canopy', pr, pl))
    # the liana: it hangs from the branch and swings
    if want('vine'):
        a = T(-1.52, -.32, 1.78); gv = mat('gv', srgb('#5F7F32'), .8, noise_amt=.35, noise_scale=12); pts = [a + Vector(p) for p in ((-.02, 0, .06), (.03, -.05, -.12), (-.05, -.05, -.42), (.06, -.05, -.75), (.0, -.05, -1.05), (.05, -.05, -1.30))]; tw = [([p + Vector((math.cos(i * 1.6 + s) * .030, math.sin(i * 1.6 + s) * .030, 0)) for i, p in enumerate([pts[0].lerp(pts[1], 0)] + [pts[int(k)].lerp(pts[min(5, int(k) + 1)], k % 1) for k in np.linspace(.0, 4.99, 22)])], .036) for s in (0, 3.14)]
        W.put('vine', tubes('vine', tw, gv, 2), tubes('knot', [([a + Vector((-.07, -.10, .03)), a + Vector((0, -.13, .06)), a + Vector((.07, -.10, .03)), a + Vector((.05, .08, .05)), a + Vector((-.05, .08, .05)), a + Vector((-.07, -.10, .03))], .03)], gv, 2)); print('Time: AT vine', land.draw(a), land.draw(pts[-1])); W.put('vine', *scatter('vl', [big_leaf(f'vl{i}', leafy(f'vm{i}', srgb(c)), .5, 1, .3) for i, c in enumerate(['#4FAE48', '#7CCB58'])], [(pts[k].lerp(pts[k + 1], f), rnd.uniform(.15, .21), Euler((-.75, 0, s_ * 1.35)), i % 2) for i, (k, f, s_) in enumerate([(1, .2, 1), (1, .8, -1), (2, .5, 1), (3, .1, -1), (3, .7, 1), (4, .3, -1), (4, .9, 1)])]))

    # -- the parrot: a scarlet macaw facing left, its head a piece of its own --
    if want('pbody', 'phead'):
        p = T(-1.02, -.36, 1.86); S = .92; rd, yl, bu, gn = srgb('#E0251C'), srgb('#FFC61F'), srgb('#1F74D8'), srgb('#2E9E44'); red = mat('pred', rd, .6, sub=.08); b = blob('pb', [((.0, 0, .20), (.125, .115, .18)), ((-.02, 0, .34), (.105, .10, .11)), ((.05, 0, .06), (.085, .08, .10))], res=.02); b.data.materials.append(red); fm = [mat(f'pf{i}', c, .55) for i, c in enumerate((rd, yl, bu, gn))]; pr = [leaf_mesh(f'pfe{i}', m, .34, 1, .06) for i, m in enumerate(fm)]; pl = []
        for s in (-1, 1):
            for row, (z, ln, k, n) in enumerate(((.36, .11, 0, 6), (.30, .14, 0, 6), (.24, .16, 1, 6), (.17, .20, 1, 6), (.12, .27, 2, 6), (.07, .32, 2, 5))):
                for i in range(n): u = i / (n - 1); pl.append(((-.055 + u * .15, s * (.118 + .012 * row * .3) * (1 - .25 * abs(u - .5)), z - u * .035), ln, Euler((-1.42, 0, .0 if s < 0 else math.pi)).to_matrix() @ Euler((0, 0, (u - .35) * .30 * -s)).to_matrix(), 3 if row == 3 and i % 2 else k))
        for i, (k, l) in enumerate(((0, .62), (0, .56), (2, .50), (2, .46), (0, .52), (1, .34))): pl.append(((.07 + i * .010, (i % 3 - 1) * .022, .04), l, Euler((-1.38 - (i % 2) * .05, 0, (i % 3 - 1) * .05)).to_matrix(), k))
        ft = tubes('pft', [([(-.02 + dx, s * .05 - .02, .02), (-.03 + dx, s * .05 - .05, -.02), (-.02 + dx, s * .05 - .02, -.05)], .014) for s in (-1, 1) for dx in (-.02, .02)], mat('pft', srgb('#6E6A70'), .7), 2); sc = scatter('pfs', pr, pl); place([b, ft] + hosts(sc), p, S * 1.45, .42); W.put('pbody', b, ft, *sc)
        h = blob('ph', [((-.03, 0, .47), (.105, .098, .10)), ((-.02, 0, .39), (.09, .085, .07))], res=.018); paint(h, lambda c: (.90, .86, .80) if math.hypot((c.x + .085) / .062, (c.z - .465) / .062) < 1 and abs(c.y) > .035 else rd); h.data.materials.append(skin_mat('ph')); up = blob('pbk', [((-.145, 0, .485), (.050, .036, .048)), ((-.180, 0, .455), (.032, .026, .042)), ((-.190, 0, .418), (.016, .014, .026))], res=.012); up.data.materials.append(mat('pbk', srgb('#F3E8D2'), .35)); lo = blob('pbl', [((-.140, 0, .425), (.030, .026, .022))], res=.01); lo.data.materials.append(mat('pbl', srgb('#2B272E'), .4)); eyes = [ball(f'pe{s}{q}', (-.088 - q * .004, s * (.094 + q * .010), .478), (.022 - q * .008), mat(f'pe{s}{q}', ((.95, .85, .35), (.01, .01, .01))[q], .15), 14) for s in (-1, 1) for q in (0, 1)]
        place([h, up, lo] + eyes, p, S * 1.45, .42); W.put('phead', h, up, lo, *eyes)

    # -- the monkey on its rock: body, tail, hand and banana apart; its face is drawn --
    m0 = land.at(48, 668, 0)
    if want('mrock', 'ground'):
        o = rocky('mrock', [((0, 0, .06), (.44, .34, .20)), ((-.20, .05, .04), (.28, .26, .16)), ((.24, -.03, .03), (.24, .22, .13))], stone, .05, .10, .32); o.location = m0; W.put('mrock', o); clump('mrock', 'mf0', m0 + Vector((-.52, -.02, 0)), .34, 9, 90); clump('mrock', 'mf1', m0 + Vector((.52, .06, 0)), .28, 9, 91)
    if want('mbody', 'mtail', 'mhand', 'banana'):
        Z = .24; brown, cream = srgb('#8A5430'), srgb('#EBC79A'); q0 = m0 + Vector((0, -.02, Z)); S = 1.0
        b = blob('mk', [((0, 0, .20), (.175, .15, .19)), ((0, .01, .34), (.135, .12, .11)), ((0, -.02, .565), (.185, .165, .165)), ((-.14, -.08, .06), (.10, .13, .075)), ((.14, -.08, .06), (.10, .13, .075)), ((.175, -.04, .28), (.05, .05, .09)), ((.165, -.10, .17), (.045, .055, .06))], res=.022)
        def mcol(c):
            x, y, z = c; f = 0
            if z > .42: f = max(1 - sstep(.80, 1.0, math.hypot((abs(x) - .055) / .088, (z - .605) / .075)), 1 - sstep(.85, 1.02, math.hypot(x / .125, (z - .515) / .078))) * (1 if y < -.06 else 0); f = max(f, (1 - sstep(.6, .9, math.hypot((abs(x) - .215) / .040, (z - .57) / .045))) * (1 if y < -.005 else 0))
            elif z < .44 and y < -.05: f = 1 - sstep(.82, 1.02, math.hypot(x / .115, (z - .21) / .145))
            return mix(brown, cream, f)
        paint(b, mcol); weigh(b, 'len', lambda c, n: .30 if mcol(c)[2] > .22 else 1); fur(b, length=1.5, count=2600, kids=50, comb=(0, -.1, -.45), clump=.3, rough=.05, thick=.42, len_group='len'); b.location = q0; W.put('mbody', b)
        crm = mat('crm', cream, .7, sub=.15); W.put('mbody', *[o for s in (-1, 1) for o in (ball(f'mft{s}', q0 + Vector((s * .15, -.20, .03)), (.062, .095, .040), crm, 20), ball(f'mear{s}', q0 + Vector((s * .245, .0, .585)), (.078, .034, .082), mat(f'mbe{s}', brown, .85), 24), ball(f'mein{s}', q0 + Vector((s * .250, -.022, .582)), (.052, .022, .056), crm, 20), ball(f'mey{s}', q0 + Vector((s * .058, -.150, .605)), (.082, .048, .080), crm, 28))], ball('mmuz', q0 + Vector((0, -.165, .520)), (.118, .078, .078), crm, 32)); br_ = mat('mbr', brown, .8)
        tl = blob('mtl', [((.17 + .16 * math.sin(t * 2.2), .06, .08 + .50 * t + .02 * math.sin(t * 5)), (.030, .030, .045)) for t in np.linspace(0, 1, 16)] + [((.29 - .09 * math.sin(t * 3.0), .06, .60 + .07 * (1 - math.cos(t * 3.0))), (.028, .028, .030)) for t in np.linspace(0, 1, 8)], res=.018); paint(tl, lambda c: brown); fur(tl, length=1.5, count=700, kids=40, comb=(0, 0, .2), clump=.3, rough=.05, thick=.42); tl.location = q0; W.put('mtail', tl)
        arm = blob('mam', [((-.17 - .10 * t, -.04 - .10 * t, .31 - .04 * math.sin(t * 3.1) + .08 * t), (.030, .030, .034)) for t in np.linspace(0, 1, 7)], res=.018); paint(arm, lambda c: brown); fur(arm, length=1.1, count=500, kids=40, comb=(0, -.1, -.3), clump=.3, rough=.05, thick=.42); arm.location = q0; hd = [ball('mhd', q0 + Vector((-.282, -.165, .385)), (.050, .046, .054), crm, 20)] + [ball(f'mfg{i}', q0 + Vector((-.300 + i * .018, -.198, .365 + i * .018)), (.034, .018, .016), crm, 12) for i in range(3)]; W.put('mhand', arm, *hd)
        bp = [q0 + Vector((-.285 + x, -.165, .37 + z)) for x, z in ((.03, -.06), (-.01, .06), (-.005, .18), (.045, .29))]; W.put('banana', tubes('ban', [(bp, [.030, .046, .044, .020])], mat('ban', srgb('#FFD23A'), .45, sub=.15), 5, 4), tubes('banst', [([bp[-1], bp[-1] + Vector((.022, 0, .045))], [.016, .013])], mat('banst', srgb('#7A6A2E'), .8), 2)); print('Time: AT monkey head', land.draw(q0 + Vector((0, -.18, .58))), 'scale', W.k / (q0.y + W.D))

    # -- the hibiscus bush: leaves, and three flowers that open --
    h0 = land.at(356, 664, 0)
    if want('bush', 'ground'):
        lf = [leafy(f'hl{i}', srgb(c)) for i, c in enumerate(['#2F8F44', '#4DB054', '#237A3C'])]; W.put('bush', *crown('hbush', h0, [((0, .05, .26), .30), ((-.26, .02, .18), .22), ((.28, .02, .20), .24), ((.02, .0, .46), .20)], lf, n=1050, size=.15, seed=5, droop=.2)); pr = [big_leaf(f'hbl{i}', lf[i], .46, 1, .45) for i in range(3)]; W.put('bush', *scatter('hbig', pr, [(h0 + Vector((x, y, z)), s, Euler((e, 0, a)), i % 3) for i, (x, y, z, s, e, a) in enumerate([(-.20, -.10, .10, .42, .35, 1.7), (.20, -.10, .10, .42, .35, -1.7), (-.08, -.14, .08, .34, .1, 2.6), (.12, -.14, .08, .34, .1, -2.6), (-.26, 0, .30, .40, .75, 1.3), (.28, 0, .30, .40, .75, -1.3), (0, -.05, .55, .36, 1.2, .3)])]))
    for k, (x, y, z, s, c, c2) in enumerate([(-.21, -.30, .36, .175, '#F2264E', '#8E0C34'), (.24, -.28, .42, .165, '#FF6FA6', '#C0185A'), (.04, -.36, .17, .155, '#FF7A2E', '#B53A0C')]):
        if not want(f'hib{k}'): continue
        pm = mat(f'hp{k}', srgb(c), .5, sub=.25); hm = mat(f'hh{k}', srgb(c2), .6); vs, fs, mi = [], [], []
        for q in range(5):
            a = q / 5 * 6.283; NU, NV = 8, 6; k0 = len(vs)
            for i in range(NU + 1):
                u = i / NU; wd_ = .52 * math.sin(math.pi * min(.93, .10 + u * .80)) ** .8
                for j in range(NV + 1): v = -1 + 2 * j / NV; X, Y = v * wd_, u; Z_ = .34 * math.sin(u * 2.2) * .7 - .22 * u * u + .05 * math.sin(v * 9 + q) * u + .03 * v; vs.append((X * math.cos(a) - Y * math.sin(a), X * math.sin(a) + Y * math.cos(a), Z_ + q * .004))
            for i in range(NU):
                for j in range(NV): r = k0 + i * (NV + 1) + j; fs.append((r, r + 1, r + NV + 2, r + NV + 1)); mi.append(1 if i < 2 else 0)
        o = mesh(f'hib{k}', vs, fs, pm); o.data.materials.append(hm)
        for p, j in zip(o.data.polygons, mi): p.material_index = j
        st = tubes(f'hst{k}', [([(0, 0, .02), (.06, .04, .42), (.20, .10, .78)], [.045, .032, .024])], mat(f'hstm{k}', srgb('#FFD0B8'), .5), 2); po = scatter(f'hpo{k}', [ball(f'hpob{k}', (0, 0, 0), 1, mat(f'hpom{k}', srgb('#FFC91F'), .6), 10)], [((.20 - t * .10 + rnd.gauss(0, .035), .10 - t * .05 + rnd.gauss(0, .035), .78 - t * .24), rnd.uniform(.026, .040), (0, 0, 0), 0) for t in [rnd.random() for _ in range(26)]]); M = Matrix.Translation(h0 + Vector((x, y, z))) @ Euler((1.10 + (k - 1) * .10, (0, .25, -.2)[k], (-.25, .3, .0)[k])).to_matrix().to_4x4() @ Matrix.Scale(s, 4); bpy.context.view_layer.update()
        for p in [o, st] + hosts(po): p.matrix_world = M @ p.matrix_world
        W.put(f'hib{k}', o, st, *po)

    # -- by night little mushrooms glow round the roots --
    if want('ground') and night:
        gl = mat('shroom', (.35, .9, .85), .5, emit=((.25, .95, .85), 3.2)); W.put('ground', *scatter('shrooms', [ball('shc', (0, 0, 0), (1, 1, .62), gl, 14)], [(land.on(x + rnd.gauss(0, .16), y + rnd.gauss(0, .08), rnd.uniform(.08, .17)), rnd.uniform(.025, .055), (0, 0, 0), 0) for x, y in ((2.3, .9), (3.1, 1.3), (-1.3, 2.3), (-4.6, 2.2), (.9, 5.2), (5.6, 1.6)) for _ in range(6)]))
    if want('near'): edge(W, rnd, ('#3F8A30', '#5FA83C', '#2F7430'))
    W.casts = {'ground': ['bigtree', 'mrock', 'bush', 'fall'], 'bigtree': ['canopy'], 'mrock': ['mbody'], 'bush': ['hib0', 'hib1', 'hib2']}
    finish(W, OUT, ONLY, SPP)

if __name__ == '__main__': build()
