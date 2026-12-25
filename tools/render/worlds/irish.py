# The Irish hills: green fields with dry-stone walls, an old tower house on its hill, sheep, and the pot of gold where
# the rainbow comes down (the rainbow itself is drawn in js/worlds/irish.js).  day | dusk | night
#   run.sh worlds/irish.py <out> <light> [px] [spp] [layers,…]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gardenPond import *

# a sheep, facing left, 1.2 m long before scaling: a black face, curls of cream wool
def sheep(name, wool=(.93, .88, .78), face=(.022, .018, .024)):
    rnd = random.Random(len(name) * 7 + 3); core = blob(name, [((.06, 0, .62), (.34, .24, .22)), ((.26, 0, .64), (.20, .20, .20)), ((-.16, 0, .66), (.20, .20, .20))], res=.05); wl = [mat(f'{name}wool{i}', c, .95, sub=.25) for i, c in enumerate([wool, tuple(x * .93 for x in wool)])]; core.data.materials.append(wl[1])
    dark = mat(f'{name}dark', face, .7); head = blob(f'{name}head', [((-.60, 0, .93), (.115, .105, .115)), ((-.70, 0, .81), (.088, .078, .10)), ((-.745, 0, .745), (.066, .064, .058))], res=.02); head.data.materials.append(dark); out = [core, head]
    curl = []
    for i, m in enumerate(wl):
        c = ball(f'{name}cu{i}', (0, 0, 0), 1, m, 14); d = c.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new(f'{name}cu{i}', 'CLOUDS'); tx.noise_scale = .55; d.texture = tx; d.strength = .55; curl.append(c)
    me = core.data; pl = []; vs = [(v.co.copy(), v.normal.copy()) for v in me.vertices]; rnd.shuffle(vs); got = []
    for co, n in vs:
        if co.z < .40 and rnd.random() < .5: continue
        if any((co - g).length < .066 for g in got): continue
        got.append(co); pl.append((co + n * .012, rnd.uniform(.060, .078), (rnd.random() * 6, rnd.random() * 6, 0), rnd.randrange(2)))
    for x, y, z, r in ((-.58, .0, 1.06, .066), (-.55, .07, 1.04, .058), (-.55, -.07, 1.04, .058), (-.63, .045, 1.025, .05), (-.63, -.045, 1.025, .05), (-.49, 0, 1.03, .065), (-.46, .09, .97, .07), (-.46, -.09, .97, .07), (-.40, 0, .92, .10), (-.40, .10, .84, .09), (-.40, -.10, .84, .09), (-.48, -.05, .74, .08), (-.48, .05, .74, .08), (.52, 0, .66, .075)): pl.append(((x, y, z), r, (rnd.random() * 6, rnd.random() * 6, 0), 0))
    out += scatter(f'{name}curls', curl, pl)
    for sd in (-1, 1):
        e = blob(f'{name}ear{sd}', [((0, sd * .11, 0), (.038, .115, .024))], res=.016); e.data.materials.append(dark); e.location = (-.545, sd * .085, .945); e.rotation_euler = (sd * -.38, 0, sd * .30); out.append(e)
        out += [ball(f'{name}eye{sd}', (-.675, sd * .070, .925), .037, mat(f'{name}ew{sd}', (.92, .92, .90), .2), 16), ball(f'{name}pu{sd}', (-.703, sd * .079, .923), .022, mat(f'{name}ep{sd}', (.004, .004, .004), .08), 12)]
        for x in (-.14, .30): out.append(cyl(f'{name}leg{sd}{x}', (x, sd * .12, .20), .036, .42, dark, r2=.046, seg=16))
    return [o for o in out if o.parent is None]

def build():
    OUT, LIGHT, PX, SPP, ONLY = args(); W = World(PX, LIGHT); night, dusk = LIGHT == 'night', LIGHT == 'dusk'; rnd = random.Random(21); want = lambda *n: not ONLY or any(x in ONLY for x in n)
    mirror_sky(W, *{'day': ((.62, .84, 1.0), (.10, .34, .82)), 'dusk': ((1.0, .56, .34), (.24, .24, .55)), 'night': ((.10, .15, .38), (.015, .025, .10))}[LIGHT])
    def fn(X, Y):
        f = np.clip((Y - 1) / 8, 0, 1); f = f * f * (3 - 2 * f); base = (fbm(X, Y, .16, 13) * .5 + fbm(X, Y, .5, 5) * .08) * (.12 + f)
        far = np.clip((Y - 26) / 20, 0, 1)
        return base + 3.1 * np.exp(-((X + 6.0) / 6.8) ** 2 - ((Y - 20) / 6.6) ** 2) + 2.2 * np.exp(-((X - 12.5) / 8) ** 2 - ((Y - 24) / 7) ** 2) + far * far * 1.3
    land = Land(W, fn, y1=50)

    # -- the fields: each its own green, stone walls between them --
    w1 = [(x, 10.6 + .8 * math.sin(x * .22) + .02 * x) for x in np.arange(-30, 30.1, 1.5)]; w2 = [(.6, 10.8), (-.6, 13), (-1.4, 16), (-1.6, 20), (-2.6, 25), (-3.4, 31)]; w3 = [(7.4, 11.6), (7.0, 15), (7.8, 20), (9.4, 25), (10.0, 32)]; w4 = [(x, 25.4 + 1.6 * math.sin(x * .16 + 1)) for x in np.arange(-34, 38.1, 2)]; w5 = [(-14.5, 10.2), (-15.4, 15), (-15.2, 20), (-16.4, 26)]
    line = lambda pts, Y: np.interp(Y, [p[1] for p in pts], [p[0] for p in pts])
    V = None
    if want('ground'):
        g = sheet('ground', tint_mat('fields', .95, .28, 1.1), land.z, y1=48, nx=230, ny=260, half=lambda y, y0: 6 + (y - y0) * .9); V = np.array([v.co[:2] for v in g.data.vertices]); X, Y = V[:, 0], V[:, 1]
        y1_, y4_ = np.interp(X, [p[0] for p in w1], [p[1] for p in w1]), np.interp(X, [p[0] for p in w4], [p[1] for p in w4]); col = (X > line(w5, Y)).astype(int) + (X > line(w2, Y)) + (X > line(w3, Y)); row = (Y > y1_).astype(int) + (Y > y4_)
        greens = np.array([srgb(c) for c in ['#46792A', '#46792A', '#46792A', '#46792A', '#6FA534', '#5C9630', '#86B43E', '#4F8A2C', '#5F9C38', '#8DB648', '#558F34', '#79A944']]); C = greens[row * 4 + col]
        tint(g, C); W.put('ground', g)
        gr = [mat(f'g{i}', srgb(c), .55) for i, c in enumerate(['#58A032', '#72B83E', '#468C2C', '#92C84C'])]; W.casts = {}
        wall_y = lambda x: float(np.interp(x, [p[0] for p in w1], [p[1] for p in w1]))
        meadow(W, land, 'ground', gr, rnd, 14500, y0=470, keep=lambda x, y, a, b: 1.0 if b < wall_y(a) - .15 else 0, limit=17)
        blossoms(W, land, 'ground', rnd, 330, flower_protos(('#FFFFFF', '#FFE34D')), [0, 0, 1], keep=lambda x, y, a, b: b < 10)
        # shamrocks in the grass
        lf = clover_leaf('shm', mat('sham', srgb('#3E9A3C'), .6), 3); xs = np.array([rnd.uniform(-205, 605) for _ in range(900)]); ys = np.array([rnd.uniform(545, 790) for _ in range(900)]); X, Y, Z, d = land.seen(xs, ys)
        W.put('ground', *scatter('shams', [lf], [((a, b, c + rnd.uniform(.05, .10)), rnd.uniform(.035, .06), (rnd.uniform(-.1, .5), rnd.uniform(-.2, .2), rnd.random() * 6), 0) for a, b, c, e in zip(X, Y, Z, d) if e]))
        st = [mat(f'st{i}', srgb(c), .95, noise_amt=.4, noise_scale=6) for i, c in enumerate(['#A5A199', '#8A877F', '#BBB5A8'])]; pr = []
        for i in range(3): o = ball(f'sto{i}', (0, 0, 0), (1.15, .85, .62), st[i], 14); d_ = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new(f'sto{i}', 'CLOUDS'); tx.noise_scale = .7; d_.texture = tx; d_.strength = .28; pr.append(o)
        pl = stones(land, w1, rnd, 4, .15, .26); [pl.extend(stones(land, w, rnd, 3, .15, .28)) for w in (w2, w3, w4, w5)]; W.put('ground', *scatter('walls', pr, pl))
        # gorse in flower along the walls
        gm = [mat('go0', srgb('#4E7F35'), .8), mat('go1', srgb('#FFC91F'), .6), mat('go2', srgb('#6B9A3E'), .8)]
        for k, (x, y, s) in enumerate([(5.2, 10.9, .85), (-9.6, 9.0, 1.0), (15.5, 11.4, 1.1), (9.0, 21.5, 1.3), (-17.4, 15.5, 1.3), (4.2, 25.6, 1.3), (-3.2, 26, 1.0)]):
            p = land.on(x, y, .1); W.put('ground', *crown(f'gorse{k}', p, [((0, 0, .35), .5), ((.5, .1, .25), .4), ((-.45, .05, .25), .38)], gm, n=1500, size=.10, seed=k, scale=s))

    # -- far away: more fields, blue mountains by the sea --
    if want('far'):
        hills(W, 'far', [('#6FA83C', '#558E34', 54, 6.6), ('#6EA658', '#578F4A', 88, 15.0), ('#7BA6B4', '#6893A6', 140, 40.0)], ['#3F6E30', '#4F8048', '#7299A0'], rnd, (30, 34, 10), seed=2.6)

    # -- the tower house: weathered stone, stepped battlements, a broken wall, ivy --
    if want('castle', 'ground'):
        b = land.on(-6.3, 19.6, -.15); m = mat('stone', srgb('#A8A296'), .95); t = m.node_tree; bs = t.nodes['Principled BSDF']; N = t.nodes.new; L = t.links.new
        co = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (math.pi / 2, 0, 0); br = N('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 1.0; br.inputs['Brick Width'].default_value = .42; br.inputs['Row Height'].default_value = .19; br.inputs['Mortar Size'].default_value = .018; br.inputs['Color1'].default_value = (*srgb('#B7B0A2'), 1); br.inputs['Color2'].default_value = (*srgb('#8F897D'), 1); br.inputs['Mortar'].default_value = (*srgb('#6B665C'), 1)
        L(co.outputs['Object'], mp.inputs[0]); L(mp.outputs[0], br.inputs[0]); L(br.outputs[0], bs.inputs['Base Color']); bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = .6; bu.inputs['Distance'].default_value = .03; bu.invert = True; L(br.outputs[1], bu.inputs['Height']); L(bu.outputs[0], bs.inputs['Normal'])
        w, dp, hh = 2.1, 1.9, 4.5; B = lambda x, y, z, sx, sy, sz: ((b.x + x, b.y + y, b.z + z), (sx, sy, sz), (0, 0, 0)); items = [B(0, 0, hh / 2, w, dp, hh), B(0, 0, hh + .02, w + .22, dp + .22, .16)]
        for x in (-.86, .0, .86): items += [B(x, -dp / 2, hh + .32, .44, .2, .5), B(x, dp / 2, hh + .32, .44, .2, .5), B(x, -dp / 2, hh + .64, .22, .2, .2)]
        for y in (-.4, .4): items += [B(-w / 2, y, hh + .32, .2, .4, .5), B(w / 2, y, hh + .32, .2, .4, .5)]
        items.append(B(.72, .55, hh + .75, .62, .62, 1.3)); gz = lambda x: float(land.z([b.x + x], [b.y])[0]) - b.z - .1; items += [B(1.05 + .1 + i * .235, .2, (gz(1.15 + i * .235) + h_) / 2, .24, .42, h_ - gz(1.15 + i * .235)) for i, h_ in enumerate((2.6, 2.52, 2.05, 2.24, 2.30, 1.62, 1.50, 1.05, 1.18, 1.22, .74, .52, .60, .22))]
        W.put('castle', boxes('keep', items, m, .035)); hole = mat('hole', (.03, .027, .03), 1) if LIGHT == 'day' else mat('hole', (1, .7, .3), .6, emit=((1, .62, .24), 7 if night else 4)); dk = mat('dk', (.03, .027, .03), 1)
        def arch(x, z, w_, h_, mt, y=-dp / 2 - .02):
            n = 10; vs = [(b.x + x - w_ / 2, b.y + y, b.z + z), (b.x + x + w_ / 2, b.y + y, b.z + z)] + [(b.x + x + w_ / 2 * math.cos(a), b.y + y, b.z + z + h_ - w_ / 2 + w_ / 2 * 1.15 * math.sin(a)) for a in [math.pi * i / n for i in range(n + 1)]]; W.put('castle', mesh('arch', vs, [tuple(range(len(vs)))], mt, False))
        arch(0, .12, .62, 1.15, dk); arch(-.42, 2.05, .24, .62, hole); arch(.42, 2.05, .24, .62, hole); arch(0, 3.25, .26, .66, hole)
        iv = [mat(f'ivy{i}', srgb(c), .6) for i, c in enumerate(['#3F7A34', '#5B9440', '#2F6330'])]; pl = []
        for _ in range(900): u, v = rnd.random(), rnd.random() ** 1.5; x = -w / 2 - .02 + u * .55 * (1 - v * .72); pl.append(((b.x + x + rnd.gauss(0, .04), b.y - dp / 2 - .04 - rnd.random() * .06, b.z + v * 3.6), rnd.uniform(.13, .22), (-.9 + rnd.uniform(-.4, .4), rnd.uniform(-.5, .5), rnd.uniform(-.6, .6)), rnd.randrange(3)))
        W.put('castle', *scatter('ivy', [leaf_mesh(f'ivl{i}', q, .85, 1, .2) for i, q in enumerate(iv)], pl))
        gt = [mat(f'ct{i}', srgb(c), .6) for i, c in enumerate(['#7DB843', '#92C64E'])]; W.put('castle', *scatter('cg', [tuft_mesh(f'cgt{i}', gt, 26, .09, (.12, .3), .012, 60 + i) for i in range(3)], [(land.on(b.x + x, b.y - (rnd.uniform(.98, 1.2) if x < 1.05 else rnd.uniform(.02, .2)), -.02), rnd.uniform(.7, 1.2), (0, 0, rnd.random() * 6), rnd.randrange(3)) for x in [rnd.uniform(-1.2, 4.4) for _ in range(120)]]))

    # -- the pot of gold --
    if want('gold', 'ground'):
        p = land.at(362, 532); iron = mat('iron', (.018, .017, .022), .42, metal=.35, coat=.25, noise_amt=.35, noise_scale=9, color2=(.045, .04, .05)); prof = [(.0, .10), (.22, .10), (.42, .18), (.56, .36), (.60, .54), (.55, .70), (.47, .79), (.46, .84), (.53, .90), (.55, .94), (.50, .96), (.44, .92), (.42, .80), (.40, .74)]; n = 48; vs = [(p.x + r * math.cos(a / n * 6.283), p.y + r * math.sin(a / n * 6.283), p.z + z) for r, z in prof for a in range(n)]
        W.put('gold', mesh('pot', vs, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(prof) - 1) for i in range(n)], iron), tubes('legs', [([p + Vector((.34 * math.cos(a), .34 * math.sin(a), .22)), p + Vector((.44 * math.cos(a), .44 * math.sin(a), .0))], [.08, .055]) for a in (-2.3, -.85, 1.57)], iron, 3), tubes('ears', [([p + Vector((s * .54, -.02, .78)), p + Vector((s * .72, -.04, .74)), p + Vector((s * .72, -.04, .54)), p + Vector((s * .60, -.02, .50))], .035) for s in (-1, 1)], iron, 3))
        au = mat('gold', (1.0, .46, .006), .3, metal=.35, coat=.6, emit=((1, .45, .01), .0 if LIGHT == 'day' else .35)); au2 = mat('gold2', (1.0, .60, .03), .3, metal=.35, coat=.6, emit=((1, .55, .02), .0 if LIGHT == 'day' else .35)); co = []
        for i, q in enumerate((au, au2)):
            c = cyl(f'coin{i}', (0, 0, 0), 1, .16, q, seg=24, bevel=.05); c2 = cyl(f'coin{i}r', (0, 0, .09), .72, .05, q, seg=24, bevel=.03); co.append(join([c, c2]))
        pl = []
        for i in range(210): r = .46 * rnd.random() ** .5; a = rnd.random() * 6.283; pl.append((p + Vector((r * math.cos(a), r * math.sin(a), .90 + .36 * (1 - (r / .47) ** 2) + rnd.uniform(-.02, .03))), rnd.uniform(.085, .11), (rnd.gauss(-.2, .5) - r * math.sin(a) * -1.2, rnd.gauss(0, .5) + r * math.cos(a) * 1.0, rnd.random() * 6), rnd.randrange(2)))
        for x, y in ((-.72, -.35), (-.55, -.55), (.62, -.45), (.80, -.25), (.35, -.66), (-.95, -.2), (.05, -.70)): pl.append((land.on(p.x + x, p.y + y, .06), .10, (rnd.gauss(-.35, .25), rnd.gauss(0, .25), rnd.random() * 6), rnd.randrange(2)))
        W.put('gold', *scatter('coins', co, pl)); gg = [mat(f'pg{i}', srgb(c), .55) for i, c in enumerate(['#5FA636', '#79BC43', '#4C9330'])]
        W.put('gold', *scatter('pgr', [tuft_mesh(f'pgt{i}', gg, 28, .06, (.08, .17), .0075, 80 + i) for i in range(3)], [(land.on(p.x + math.cos(a) * .5, p.y + math.sin(a) * .5 - .02), rnd.uniform(.9, 1.4), (0, 0, rnd.random() * 6), rnd.randrange(3)) for a in [-3.0 + 2.9 * i / 34 for i in range(35)]]))

    # -- the sheep: one on the left slope, one with her lamb on the right --
    for n_, x, y, s, turn, small in (('sheep0', 82, 507, 1.12, .55, False), ('sheep1', 438, 634, 1.0, .42, False), ('lamb', 534, 612, .60, .75, True)):
        if want(n_, 'ground'): p = land.at(x, y); q = sheep(n_, wool=(.96, .93, .87) if small else (.93, .88, .78)); W.put(n_, *place(q, p + Vector((0, 0, -.02)), s, turn), *[c for o in q for c in o.children])

    # -- a clump of shamrocks, used at every spot that answers; one of them has four leaves --
    if want('clover'):
        p = land.at(370, 612); cm = [mat(f'cl{i}', srgb(c), .45, sub=.05) for i, c in enumerate(['#1E8A34', '#33A544'])]; pr = [clover_leaf('c3', cm[0], 3), clover_leaf('c3b', cm[1], 3), clover_leaf('c4', cm[1], 4)]; pl = []; ln = []
        for i, (x, y, z, s) in enumerate([(-.19, .05, .25, .110), (.03, .08, .36, .125), (.21, .03, .24, .112), (-.09, -.08, .15, .100), (.11, -.09, .18, .115), (-.29, -.04, .10, .076), (.30, -.05, .10, .076)]): q = p + Vector((x, y, z)); pl.append((q, s, (1.0 + rnd.uniform(-.15, .15), rnd.uniform(-.2, .2), rnd.uniform(-.35, .35)), 2 if i == 4 else i % 2)); ln.append(([p + Vector((x * .4, y * .5, -.02)), p + Vector((x * .8, y * .8 + .01, z * .6)), q + Vector((0, .02, 0))], [.012, .010, .007]))
        W.put('clover', *scatter('shamrock', pr, pl), tubes('stalks', ln, cm[1]), *scatter('clg', [tuft_mesh('clgt', [mat('clg', srgb('#5FA636'), .55), mat('clg2', srgb('#79BC43'), .55)], 24, .05, (.05, .12), .0075, 9)], [(p + Vector((rnd.uniform(-.2, .2), -.10 - rnd.random() * .06, -.01)), rnd.uniform(.7, 1.1), (0, 0, rnd.random() * 6), 0) for _ in range(12)]))

    sky_clouds(W, ONLY, [(74, 150, 1.0, 5), (330, 96, .85, 8), (-110, 90, .95, 3), (500, 170, 1.0, 11)])
    edge(W, rnd, ('#4F9A30', '#6FB53C', '#3F862A'))
    W.casts = {'ground': ['castle', 'gold', 'sheep0', 'sheep1', 'lamb']}
    finish(W, OUT, ONLY, SPP)

# n heart-shaped leaflets lying round a stalk, folded a little along the middle
def clover_leaf(name, m, n):
    vs, fs = [], []; pts = [(.0, .02), (.16, .22), (.36, .50), (.44, .78), (.34, .98), (.16, 1.02), (.0, .88)]
    for k in range(n):
        a = k / n * 6.283; ca, sa = math.cos(a), math.sin(a); q = len(vs); W_ = 1.0 if n == 3 else .86
        for sgn in (1, -1):
            for x, y in pts: X, Y = sgn * x * W_, y; vs.append((X * ca - Y * sa, X * sa + Y * ca, .22 * abs(x) + .10 * y - .12 * y * y))
        for sgn in (0, 1):
            b = q + sgn * 7; fs += [(b, b + i, b + i + 1) if sgn == 0 else (b, b + i + 1, b + i) for i in range(1, 6)]
    return mesh(name, vs, fs, m)

if __name__ == '__main__': build()
