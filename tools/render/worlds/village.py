# Grandma's village in Ukraine: a whitewashed hut with a thatched roof and a stork on it, a sweep well, a wattle fence
# with a rooster, a cherry tree, sunflowers, and wheat fields to the horizon.  day | dusk | night
# Everything that moves in the scenes (js/zones/village.js) is a piece of its own: the window's halves, the well's pole and
# pail, the stork's head and leg, the rooster's head, the sunflowers' heads.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dojo import *

def main():
    OUT, LIGHT, PX, SPP, ONLY = args(); W = World(PX, LIGHT); want = lambda *n: not ONLY or any(k in ONLY for k in n); rnd = random.Random(9); H = {'day': 0, 'dusk': 1, 'night': 2}[LIGHT]; night = H == 2
    sky_light(W, *[((1.0, .90, .74), (.42, .68, 1.0), .72), ((1.0, .52, .30), (.45, .38, .72), .8), ((.16, .20, .46), (.05, .08, .24), .9)][H])
    if not night: sun_from(W, *((-50, 40, 5.6, (1.0, .88, .66)) if H == 0 else (-66, 13, 4.4, (1.0, .52, .24))))
    def hill(x, y): return (noise.noise(Vector((x * .13, y * .12, 5))) * .32 + noise.noise(Vector((x * .5, y * .4, 2))) * .06) * (.12 + sstep(3, 14, y)) + sstep(16, 60, y) * .9
    def on(x, y, up=0.0): p = W.G(x, y); p.z = hill(p.x, p.y) + up; return p
    HUT = on(342, 499); TURN = math.radians(13); hut = lambda x, y, z=0: HUT + Matrix.Rotation(TURN, 3, 'Z') @ Vector((x, y, z))
    way = bez([W.G(196, 800), W.G(200, 660), W.G(222, 560) + Vector((.4, 0, 0)), hut(.35, -4.2), hut(.55, -2.4)], 30); wayw = lambda y: 1.05 - .35 * sstep(0, 10, y)
    off = lambda p: min(((p.x - q.x) ** 2 + (p.y - q.y) ** 2) ** .5 for q in way[::3]) - wayw(p.y)
    WHEAT = 26.0     # from here on it is wheat
    straw = [srgb(c) for c in ('#E9C15A', '#D9A941', '#F2D67C', '#C9943A')]
    wdk, wmd = wood('wdk', srgb('#8A5F40'), srgb('#5E3F2C'), 'Z', .8), wood('wmd', srgb('#B98A5C'), srgb('#8A623E'), 'X', .8)
    white = mat('white', (.93, .93, .92), .75, sub=.1); red_ = mat('red', srgb('#D8402C'), .45); inky = mat('inky', srgb('#2B2A33'), .5); eye = mat('eye', (.01, .01, .012), .12, coat=1.0)

    if want('ground'):
        g1, g2, dirt, gold, gold2 = srgb('#6FA23C'), srgb('#4F8530'), srgb('#C8A070'), srgb('#E2B64C'), srgb('#C9963A')
        def col(x, y):
            t = 1 - sstep(-.15, .22, off(Vector((x, y, 0))) + noise.noise(Vector((x * 1.6, y * 1.6, 0))) * .22) if y < 14 else 0
            c = mix(mix(g2, g1, .5 + noise.noise(Vector((x * .5, y * .4, 4)))), dirt, t); w = sstep(WHEAT - .4, WHEAT + .4, y + .8 * noise.noise(Vector((x * .2, 0, 1)))); return mix(c, mix(gold2, gold, .5 + .9 * noise.noise(Vector((x * .05, y * .25, 7)))), w)
        W.put('ground', land('land', W, hill, col, y1=260, n=190))
        W.put('ground', *grass('gr', W, hill, lambda p: 0 if p.y > WHEAT - .5 or off(p) < .02 + rnd.random() * .22 else 1, ['#6BA035', '#86B645', '#528430', '#A6C455'], 15000))
        # wheat: ears in golden rows
        wm = petal_mat('wheat', straw, .3, [.05, .05, .01][H]); st = [tuft_mesh(f'wh{i}', [wm], 16, .10, (.55, .95), .018, 60 + i) for i in range(4)]; pl = []
        for _ in range(9000):
            d = 33 + 95 * rnd.random() ** 1.6; x = rnd.uniform(-215, 615); p = Vector(((x - 200) * d / W.k, d - W.D, 0)); p.z = hill(p.x, p.y) - .02
            if p.y < WHEAT + rnd.random() * .8: continue
            pl.append((p, rnd.uniform(.8, 1.25) * (1 + (d - 33) / 90), (0, 0, rnd.random() * 6.28), rnd.randrange(4)))
        W.put('ground', *scatter('wheat', st, pl))
        # daisies, poppies and cornflowers in the grass
        pr = [daisy_mesh(f'da{i}', c, m, n, w) for i, (c, m, n, w) in enumerate([('#FFFFFF', '#FFC928', 9, .2), ('#E63B2E', '#3A2230', 5, .5), ('#4F78E0', '#2F3E9A', 8, .22), ('#FFD93D', '#E8A020', 9, .22)])]; pl = []
        for _ in range(520):
            p = on(rnd.uniform(-205, 605), 470 + 320 * rnd.random() ** 1.1)
            if off(p) < .15 or p.y > WHEAT - 1 or (p - W.G(200, 650)).length < 1.4: continue
            k = rnd.choice([0, 0, 0, 0, 1, 1, 2, 3, 3]); p.z += rnd.uniform(.09, .15); pl.append((p, rnd.uniform(.026, .045) * (1.35 if k == 1 else 1) * (1 + max(0, p.y) / 14), (rnd.uniform(.3, .9), rnd.uniform(-.3, .3), rnd.random() * .8), k))
        W.put('ground', *scatter('daisy', pr, pl))
        # the wattle fence: stakes, woven rods, clay pots drying on it
        rods, F0, F1 = [], -205, 92; stk = []; xs = list(range(F0, F1 + 1, 27)); fy = 598; w1 = [mat(f'rod{i}', srgb(c), .85, noise_amt=.3, noise_scale=8) for i, c in enumerate(['#9A7048', '#B4875A', '#84603E'])]
        for i, x in enumerate(xs): p = on(x, fy); stk.append(([p - Vector((0, 0, .1)), p + Vector((rnd.uniform(-.02, .02), 0, .72 + rnd.uniform(-.03, .07)))], [.045, .036]))
        W.put('ground', tubes('stakes', stk, w1[2], 3))
        for k in range(3):
            rr = []
            for j in range(k, 13, 3):
                z = .07 + j * .044; pts = []
                for i, x in enumerate(xs): p = on(x, fy); pts.append(p + Vector((0, (.05 if (i + j) % 2 else -.05), z + rnd.uniform(-.008, .008))))
                rr.append((pts, [.024 + .004 * rnd.random()] * len(pts)))
            W.put('ground', tubes(f'rods{k}', rr, w1[k], 3))
        pot = [(0, 0), (.09, 0), (.13, .06), (.155, .15), (.14, .23), (.085, .30), (.08, .33), (.105, .37), (.098, .37), (.07, .33)]
        for i, (x, c, s) in enumerate([(-178, '#C8693F', 1), (-97, '#E9D9B4', 1.05), (-70, '#C8693F', .9)]):
            p = on(x, fy); W.put('ground', lathe(f'pot{i}', [(r, -z) for r, z in pot], mat(f'clay{i}', srgb(c), .5, coat=.3, noise_amt=.12, noise_scale=6), 36, p + Vector((0, 0, 1.02)), scale=s))
            if i == 1: W.put('ground', lathe('band', [(.157, .02), (.16, 0), (.157, -.02)], mat('bl', srgb('#3F7FD0'), .5), 36, p + Vector((0, 0, .87))))
        # hollyhocks by the hut
        stalks, blooms_, lv = [], [], []
        for x, h, k in ((-3.75, 2.0, 0), (-3.45, 2.5, 1), (-3.1, 1.7, 0), (1.35, 1.9, 1), (1.6, 1.5, 0), (3.3, 2.2, 0), (3.55, 1.8, 1)):
            f = hut(x, -2.75 + rnd.uniform(-.1, .1)); f.z = hill(f.x, f.y); t = f + Vector((rnd.uniform(-.1, .1), 0, h)); stalks.append(([f, (f + t) / 2, t], [.03, .024, .01]))
            for q in range(11): u = .28 + .7 * q / 11; blooms_.append((f + (t - f) * u + Vector((rnd.uniform(-.12, .12), -.07, 0)), .15 * (1.15 - .75 * u), (1.35 + rnd.uniform(-.3, .3), 0, rnd.uniform(-.5, .5)), k))
            for q in range(9): lv.append((f + (t - f) * rnd.uniform(.02, .5), rnd.uniform(.2, .34), (rnd.uniform(-.2, .5), rnd.uniform(-.4, .4), rnd.random() * 6.28), 0))
        W.put('ground', tubes('stalk', stalks, mat('stalk', srgb('#5E8F3A'), .6), 2), *scatter('holly', [daisy_mesh('ho0', '#F0609A', '#FFE27A', 5, .62), daisy_mesh('ho1', '#C2305E', '#FFE27A', 5, .62)], blooms_), *scatter('hleaf', [leaf_mesh('hl', mat('hl', srgb('#558C38'), .6), .8, 1, .2)], lv))

    # ---- the hut ----
    P = lambda o: (setattr(o, 'location', HUT + Matrix.Rotation(TURN, 3, 'Z') @ o.location), setattr(o, 'rotation_euler', (Matrix.Rotation(TURN, 3, 'Z') @ o.rotation_euler.to_matrix()).to_euler()), o)[2]
    WI, WZ, WW_, WH = -1.45, 1.42, 1.06, .92      # the window: its middle, its width and height
    blue, blue2 = mat('blue', srgb('#3F82D6'), .5, noise_amt=.12, noise_scale=6), mat('blue2', srgb('#2C62B4'), .5)
    if want('hut'):
        lime = mat('lime', (.95, .945, .92), .92, noise_amt=.05, noise_scale=2, emit=((1, .97, .92), .06 if H < 2 else 0)); clay = mat('clayb', srgb('#C98453'), .9, noise_amt=.15, noise_scale=3)
        w, d, h = 6.0, 4.0, 2.45; hole = box('hole', (WI, -d / 2, WZ), (WW_, 1.6, WH), None, bevel=0); body = box('walls', (0, 0, h / 2), (w, d, h), lime, bevel=.09); bo = body.modifiers.new('o', 'BOOLEAN'); bo.object = hole; bo.operation = 'DIFFERENCE'; hole.hide_render = True
        W.put('hut', P(body)); P(hole)
        W.put('hut', P(box('room', (WI, -d / 2 + .5, WZ), (WW_ * 1.5, .1, WH * 1.6), mat('room', srgb('#8A5A3C'), .9, emit=((1, .62, .28), [.10, .9, 2.6][H])), bevel=0)), P(box('pryzba', (0, -d / 2 - .1, .16), (w + .5, .55, .32), clay, bevel=.07)), P(box('pryzba2', (-w / 2 - .08, 0, .16), (.5, d + .4, .32), clay, bevel=.07)), P(box('stripe', (0, 0, .42), (w + .03, d + .03, .07), blue, bevel=.01)))
        # window frame, shutters with hearts of light, a sill, a curtain
        fr = [((WI, -d / 2 - .03, WZ + sg * (WH / 2 + .05)), (WW_ + .26, .12, .11)) for sg in (-1, 1)] + [((WI + sg * (WW_ / 2 + .05), -d / 2 - .03, WZ), (.11, .12, WH + .2)) for sg in (-1, 1)]; W.put('hut', P(boxes('frame', fr, blue, .012)), P(box('sill', (WI, -d / 2 - .12, WZ - WH / 2 - .09), (WW_ + .4, .34, .07), white, bevel=.02)), P(boxes('top', [((WI, -d / 2 - .05, WZ + WH / 2 + .17), (WW_ + .4, .16, .10)), ((WI, -d / 2 - .04, WZ + WH / 2 + .25), (WW_ * .7, .1, .08))], blue2, .02)))
        sh = [((WI + sg * (WW_ / 2 + .34), -d / 2 - .04, WZ), (.40, .06, WH + .1)) for sg in (-1, 1)]; W.put('hut', P(boxes('shut', sh, blue, .015)), P(boxes('shut2', [((WI + sg * (WW_ / 2 + .34), -d / 2 - .075, WZ + z), (.26, .03, .34)) for sg in (-1, 1) for z in (-.24, .24)], blue2, .01)), P(boxes('shut3', [((WI + sg * (WW_ / 2 + .34), -d / 2 - .095, WZ + z), (.12, .02, .12), .785) for sg in (-1, 1) for z in (-.24, .24)], white, .01)))
        cur = [((WI + sg * (WW_ / 2 - .13), -d / 2 + .22, WZ + .0), (.24, .04, WH)) for sg in (-1, 1)] + [((WI, -d / 2 + .2, WZ + WH / 2 - .1), (WW_, .04, .2))]; W.put('hut', P(boxes('curt', cur, white, .01)))
        # the door
        D = .55; W.put('hut', P(boxes('door', [((D, -d / 2 - .03, 1.12), (.98, .1, 1.82))], blue, .02)), P(boxes('doorf', [((D, -d / 2 - .05, 2.08), (1.24, .16, .12))] + [((D + sg * .56, -d / 2 - .05, 1.12), (.12, .16, 1.86)) for sg in (-1, 1)], white, .02)), P(boxes('doorp', [((D + sx * .22, -d / 2 - .09, z), (.32, .04, zh)) for sx in (-1, 1) for z, zh in ((.72, .7), (1.58, .62))], blue2, .02)), P(ball('knob', (D + .36, -d / 2 - .13, 1.12), .045, mat('br', srgb('#E8B84A'), .3, metal=1.0), 14)), P(box('step', (D, -d / 2 - .52, .10), (1.3, .5, .2), clay, bevel=.05)))
        # painted flowers on the lime, both sides of the window
        cols = [mat(f'pf{i}', srgb(c), .8) for i, c in enumerate(['#DE3A34', '#F29A2E', '#3F82D6', '#4F9A46'])]; pr = [daisy_mesh('pd0', '#DE3A34', '#FFC928', 8, .28), daisy_mesh('pd1', '#F2A02E', '#DE3A34', 8, .28), daisy_mesh('pd2', '#3F82D6', '#FFC928', 8, .28), leaf_mesh('pl', cols[3], .42, 1, 0)]; pl = []; vine = []
        for sg, x0 in ((1, -2.70), (1, 1.75), (1, 2.55)):
            vine.append(([hut(x0, -d / 2 - .012, .62), hut(x0 + .1, -d / 2 - .012, 1.1), hut(x0 - .08, -d / 2 - .012, 1.55), hut(x0 + .02, -d / 2 - .012, 1.95)], [.014, .012, .01, .006])); R0 = Matrix.Rotation(TURN, 3, 'Z') @ Matrix.Rotation(1.5708, 3, 'X')
            for dx, z, s, k in ((0, 1.98, .15, 0), (.17, 1.55, .12, 1), (-.2, 1.42, .11, 2), (.2, 1.05, .13, 0), (-.13, .92, .1, 1)): pl.append((hut(x0 + dx, -d / 2 - .02, z), s, R0, k))
            for q in range(12): z = .66 + q * .1; sgn = 1 if q % 2 else -1; pl.append((hut(x0 + .02, -d / 2 - .015, z), .17, R0 @ Matrix.Rotation(-sgn * 1.05, 3, 'Z'), 3))
        W.put('hut', tubes('vine', vine, cols[3], 2), *scatter('paint', pr, pl))
        # the thatch: a rounded hip roof, combed straw lying down its slopes in steps
        OV, RZ, RH, RL = .62, 2.22, 2.75, 1.5; hx, hy = w / 2 + OV, d / 2 + OV
        def roof(a, t):     # a: round the eaves, t: 0 the edge, 1 the ridge
            c, s = math.cos(a), math.sin(a); n = 3.4; k = (abs(c) ** n + abs(s) ** n) ** (-1 / n); x, y = c * k * hx, s * k * hy; rx = max(-RL, min(RL, x * RL / hx * 1.2)); u = t ** 1.05; return Vector((x + (rx - x) * u, y * (1 - u), RZ + RH * (t * .88 + .12 * math.sin(t * math.pi / 2)) - .22 * (1 - t) ** 6))
        NA, NT = 96, 26; vs = [tuple(roof(i / NA * 6.2832, j / NT)) for j in range(NT + 1) for i in range(NA)]; fs = [(j * NA + i, j * NA + (i + 1) % NA, (j + 1) * NA + (i + 1) % NA, (j + 1) * NA + i) for j in range(NT) for i in range(NA)]
        under = mat('thatch0', srgb('#B98C42'), 1, noise_amt=.35, noise_scale=12); r_ = mesh('roof', vs, fs, under); so = r_.modifiers.new('s', 'SOLIDIFY'); so.thickness = .3; so.offset = -1; W.put('hut', P(r_))
        sm = petal_mat('strawm', straw, .15, [.03, .03, .006][H], .8); bl = blade_mesh('strawb', sm, .030, 1.0, .02); pl = []; M3 = Matrix.Rotation(TURN, 3, 'Z')
        for _ in range(17000):
            a = rnd.random() * 6.2832; t = rnd.random() ** 1.25 * .985; band = .5 + .5 * math.sin(t * 6.2832 * 5); p0, p1, p2 = roof(a, t), roof(a, max(0, t - .05)), roof(a + .05, t); dn = (p1 - p0) if t > .02 else (p0 - roof(a, t + .05)); dn.normalize(); si = (p2 - p0).normalized(); nn = dn.cross(si).normalized()
            if nn.z < 0: nn = -nn
            z_ = (dn + nn * rnd.uniform(.02, .16)).normalized(); x_ = nn.cross(z_).normalized(); x_ = (x_ + z_ * rnd.uniform(-.0, .0)).normalized(); y_ = z_.cross(x_); R3 = Matrix((x_, y_, z_)).transposed() @ Matrix.Rotation(rnd.uniform(-.8, .8), 3, 'Z'); pl.append((HUT + M3 @ (p0 + nn * (.02 + .05 * band)), rnd.uniform(.3, .62), M3 @ Matrix.Rotation(rnd.uniform(-.09, .09), 3, nn) @ R3, 0))
        W.put('hut', *scatter('straw', [bl], pl))
        tz = RZ + RH; W.put('hut', P(tubes('ridge', [([Vector((-RL - .15, 0, tz + .02)), Vector((0, 0, tz + .1)), Vector((RL + .15, 0, tz + .02))], [.2, .24, .2])], under, 4)), P(tubes('cross', [([Vector((x, -.42, tz - .34)), Vector((x + .05, .05, tz + .34))], .035) for x in (-1.1, -.55, 0, .55)] + [([Vector((x, .42, tz - .34)), Vector((x - .05, -.05, tz + .34))], .035) for x in (-1.1, -.55, 0, .55)], wdk, 2)))
        W.put('hut', P(box('chim', (.72, .5, tz + .25), (.5, .5, 1.3), lime, bevel=.05)), P(box('chimc', (.72, .5, tz + .92), (.64, .64, .14), clay, bevel=.03)))
    zF = lambda dx, dy, dz: hut(WI + dx, -2.0 + dy, WZ + dz)
    for nm, sg in (('winl', -1), ('winr', 1)):
        if want(nm):
            hw = WW_ / 4; gl = mat('glass', srgb('#A9D6EE') if H < 2 else srgb('#FFC46A'), .08, coat=1.0, emit=((1, .66, .30), [0, .55, 1.6][H]) if H else None); o = [P(box('g', (WI + sg * hw, -2.0 + .0, WZ), (WW_ / 2 - .03, .03, WH - .03), gl, bevel=0)), P(boxes('gb', [((WI + sg * hw + a, -2.02, WZ + b), (c, .06, e)) for a, b, c, e in ((-hw + .035, 0, .06, WH - .02), (hw - .035, 0, .06, WH - .02), (0, WH / 2 - .04, WW_ / 2 - .02, .06), (0, -WH / 2 + .04, WW_ / 2 - .02, .06), (0, .04, WW_ / 2 - .02, .045))], white, .008))]; W.put(nm, *o)
    if want('plate'):   # varenyky with cherries on the sill
        c = zF(0, -.16, -WH / 2 - .03); W.put('plate', lathe('pl', [(0, .02), (.16, .02), (.26, .06), (.27, .05), (.16, 0), (0, 0)], mat('china', (.92, .94, .97), .2, coat=.8), 40, c), lathe('plr', [(.255, .062), (.272, .064), (.272, .052)], blue2, 40, c)); do = mat('dough', srgb('#FBE7C0'), .55, sub=.2)
        for i, (x, y, z, a) in enumerate([(-.13, .02, .06, .2), (.12, .03, .06, -.3), (0, -.07, .06, .1), (-.06, .05, .13, -.4), (.07, -.01, .13, .5)]): o = blob(f'v{i}', [((0, 0, 0), (.11, .07, .055)), ((0, -.04, -.005), (.12, .035, .03))], res=.018); o.location = c + Vector((x, y, z)); o.rotation_euler = (.3, 0, a); o.data.materials.append(do); W.put('plate', o)
        for x, y, z in ((.2, -.09, .07), (-.2, -.08, .07), (.02, -.03, .2)): W.put('plate', ball('ch', c + Vector((x, y, z)), .038, mat('chr', srgb('#C2182C'), .15, coat=1), 14))

    # ---- the stork: 2 m tall here, on a wheel of twigs at the roof's end ----
    NEST = hut(-1.05, .1, 2.22 + 2.75 + .02); s = 1.0
    if want('nest'):
        tw = []
        for i in range(230): a = rnd.random() * 6.28; rr = rnd.uniform(.42, .74); a2 = a + rnd.uniform(.5, 1.2); z = rnd.uniform(-.02, .34); q = lambda an, r_, zz: NEST + Vector((math.cos(an) * r_, math.sin(an) * r_ * .8, zz)); tw.append(([q(a, rr, z), q((a + a2) / 2, rr + .04, z + rnd.uniform(-.05, .08)), q(a2, rr, z + rnd.uniform(-.06, .06))], [.022, .018, .008]))
        W.put('nest', tubes('twigs', tw, mat('twig', srgb('#8A6844'), .95, noise_amt=.4, noise_scale=9), 1), cyl('nestc', NEST + Vector((0, 0, .1)), .55, .2, mat('nestc', srgb('#6B4E34'), 1), bevel=.05))
    SB = NEST + Vector((.02, -.12, .30)); T = lambda x, z, y=0.0: SB + Vector((x, y, z))      # he looks to the left (−x)
    leg = lambda x, y, nm: [tubes(nm, [([T(x, 0, y), T(x + .015, .36, y), T(x, .74, y)], .022)], red_, 3), ball(nm + 'k', T(x + .015, .36, y), .034, red_, 12), tubes(nm + 'f', [([T(x + .02, .012, y), T(x - .14, .012, y - .05)], [.02, .01]), ([T(x + .02, .012, y), T(x - .12, .012, y + .07)], [.02, .01])], red_, 2)]
    def feather_body(nm, group, balls_, m): o = blob(nm, balls_, res=.03); o.data.materials.append(m); W.put(group, o); return o
    if want('stork'):
        W.put('stork', *leg(-.02, -.06, 'la')); feather_body('sb', 'stork', [(T(0, .98), (.34, .20, .21), (0, .22, 0)), (T(-.22, 1.10), (.18, .16, .19)), (T(.24, .90), (.24, .15, .13), (0, .3, 0)), (T(-.30, 1.24), (.10, .10, .12))], white)
        fe = [leaf_mesh('fw', white, .34, 1, .1), leaf_mesh('fb', inky, .30, 1, .08)]; pl = []
        for i in range(90):
            u = rnd.random(); x = -.16 + u * .55; z = 1.10 - u * .19 + rnd.uniform(-.10, .10); b = 1 if u > .42 and z < 1.0 - u * .06 else 0; pl.append((T(x, z, -.19 + .04 * u), rnd.uniform(.17, .25) * (1.25 if b else 1), Euler((0, 0, 0)).to_matrix() @ Matrix.Rotation(1.35, 3, 'X') @ Matrix.Rotation(-1.57 - .42 + rnd.uniform(-.16, .16), 3, 'Z'), b))
        for i in range(16): pl.append((T(.38 + rnd.uniform(-.05, .08), .86 + rnd.uniform(-.05, .05), rnd.uniform(-.12, .08)), .3, Matrix.Rotation(1.35, 3, 'X') @ Matrix.Rotation(-1.57 - .5 + rnd.uniform(-.14, .14), 3, 'Z'), 1))
        W.put('stork', *scatter('sf', fe, pl))
    if want('sleg'): W.put('sleg', *leg(.10, .05, 'lb'))
    def head(group, jaw):
        if group: feather_body('sh', group, [(T(-.30, 1.24), (.105, .10, .12)), (T(-.34, 1.38), (.082, .082, .12)), (T(-.36, 1.52), (.068, .07, .11)), (T(-.37, 1.65), (.07, .07, .09)), (T(-.40, 1.74), (.105, .088, .088))], white); W.put(group, tubes('beak', [([T(-.47, 1.75), T(-.70, 1.70), T(-.93, 1.655)], [.045, .032, .006])], red_, 4), ball('e', T(-.435, 1.765, -.078), .019, eye, 14), ball('e2', T(-.442, 1.772, -.094), .006, mat('gl', (1, 1, 1), .3, emit=((1, 1, 1), 1)), 8))
        if jaw: W.put(jaw, tubes('jaw', [([T(-.46, 1.715), T(-.69, 1.665), T(-.90, 1.63)], [.036, .024, .005])], mat('red2', srgb('#B8301F'), .5), 4))
    if want('shead'): head('shead', None)
    if want('sjaw'): head(None, 'sjaw')
    if want('chicks'):
        for i, (x, c) in enumerate([(-.12, .97), (.16, .9), (.34, .95)]):
            q = NEST + Vector((x, -.3, .50)); o = blob(f'chick{i}', [((0, 0, 0), (.09, .08, .10)), ((-.02, 0, .13), (.075, .07, .07))], res=.02); o.location = q; o.data.materials.append(mat(f'fluff{i}', (c, c, c), .95, sub=.3)); W.put('chicks', o, tubes(f'cb{i}', [([q + Vector((-.07, -.02, .14)), q + Vector((-.21, -.04, .15))], [.026, .004])], inky, 3), ball(f'ce{i}', q + Vector((-.055, -.06, .15)), .012, eye, 10))
    # in flight: long legs behind, neck stretched, the wing beats on its own
    FL = T(0, 1.0)
    if want('flyer'):
        feather_body('fb', 'flyer', [(FL, (.36, .15, .15)), (FL + Vector((-.32, 0, .02)), (.18, .10, .10)), (FL + Vector((.32, 0, -.01)), (.2, .1, .07)), (FL + Vector((-.50, 0, .05)), (.16, .055, .055)), (FL + Vector((-.68, 0, .07)), (.10, .08, .08))], white)
        W.put('flyer', tubes('fbk', [([FL + Vector((-.75, 0, .07)), FL + Vector((-1.12, 0, .03))], [.04, .006])], red_, 4), tubes('fl', [([FL + Vector((.3, y, -.04)), FL + Vector((.82, y, -.03))], .02) for y in (-.04, .04)], red_, 3), ball('fe', FL + Vector((-.71, -.075, .09)), .016, eye, 12), *scatter('ft', [leaf_mesh('ftl', inky, .3, 1, .05)], [(FL + Vector((.3, rnd.uniform(-.08, .08), 0)), .34, Matrix.Rotation(1.4, 3, 'X') @ Matrix.Rotation(-1.57 + rnd.uniform(-.2, .2), 3, 'Z'), 0) for _ in range(12)]))
    if want('swing'):
        pl = [(FL + Vector((-.18 + .42 * u + rnd.uniform(-.02, .02), -.13, .05)), (1.05 - .4 * abs(u - .35)) * (.8 if k == 0 else 1.0), Matrix.Rotation(1.45, 3, 'X') @ Matrix.Rotation(.30 - .75 * u + rnd.uniform(-.05, .05), 3, 'Z'), k) for k in (1, 0) for u in [i / 13 for i in range(14)]]
        W.put('swing', *scatter('wf', [leaf_mesh('wfw', white, .24, 1, .12), leaf_mesh('wfb', inky, .22, 1, .12)], pl))

    # a storybook stork: larger than life, and the nest with him
    def grow(groups, c, k):
        for g in groups:
            for o in W.groups.get(g, []):
                if not o.parent: o.matrix_world = Matrix.Translation(c) @ Matrix.Scale(k, 4) @ Matrix.Translation(-c) @ o.matrix_world
    bpy.context.view_layer.update(); grow(['stork', 'sleg', 'shead', 'sjaw', 'flyer', 'swing'], SB, 1.42); grow(['nest', 'chicks'], NEST, 1.25)

    # ---- the sweep well ----
    WL = on(66, 488); w_ = lambda x, y, z=0: WL + Vector((x, y, z)); PV = (W.at(22, 372, WL.y + W.D))      # the pole turns here
    TIP = W.at(70, 338, WL.y + W.D)
    if want('well'):
        lg = wood('log', srgb('#B78A5A'), srgb('#7E5A3A'), 'X', .85); lgy = wood('logy', srgb('#B78A5A'), srgb('#7E5A3A'), 'Y', .85); endm = mat('lend', srgb('#E0BD8A'), .8, noise_amt=.2, noise_scale=20)
        for j in range(5):
            z = .15 + j * .27
            for sg in (-1, 1): W.put('well', cyl(f'lx{j}{sg}', w_(0, sg * .72, z), .15, 2.05, lg, rot=(0, 1.5708, 0), seg=20, bevel=.02), cyl(f'ly{j}{sg}', w_(sg * .82, 0, z + .13), .15, 1.85, lgy, rot=(1.5708, 0, 0), seg=20, bevel=.02), cyl(f'le{j}{sg}', w_(sg * 1.03, -.72, z), .13, .02, endm, rot=(0, 1.5708, 0), seg=20, bevel=0), cyl(f'lf{j}{sg}', w_(sg * .82, -.93, z + .13), .13, .02, endm, rot=(1.5708, 0, 0), seg=20, bevel=0))
        W.put('well', box('dark', w_(0, 0, .8), (1.4, 1.2, .9), mat('deep', (.02, .025, .03), 1), bevel=0), box('rimw', w_(0, -.74, 1.47), (2.1, .3, .07), lg, bevel=.02), box('rimb', w_(0, .74, 1.47), (2.1, .3, .07), lg, bevel=.02))
        ft = PV.copy(); ft.z = WL.z - .1; W.put('well', tubes('postw', [([ft, ft + Vector((.04, 0, 2.0)), PV + Vector((0, 0, -.16))], [.17, .14, .12]), ([PV + Vector((0, 0, -.2)), PV + Vector((-.16, 0, .05)), PV + Vector((-.2, 0, .32))], [.10, .08, .05]), ([PV + Vector((0, 0, -.2)), PV + Vector((.16, 0, .05)), PV + Vector((.2, 0, .30))], [.10, .08, .05])], wdk, 4))
    if want('pole'):
        dr = (TIP - PV).normalized(); bk = PV - dr * 1.65; W.put('pole', tubes('polew', [([bk, PV, TIP], [.12, .09, .045])], wood('polw', srgb('#A87C52'), srgb('#7A583A'), 'X', .8), 4), ball('weight', bk + Vector((0, 0, -.12)), (.24, .2, .2), mat('stw', srgb('#8F8A8C'), .95, noise_amt=.3, noise_scale=6), 18), tubes('tie', [([bk + dr * a + Vector((math.cos(q) * .16, math.sin(q) * .16, math.sin(q * 2) * .02)) for q in [i * .7 for i in range(10)]], .02) for a in (.05, .12)], mat('ropeb', srgb('#C9B07A'), .9), 2))
    PAIL = W.at(70, 427, WL.y + W.D)
    if want('rope'): W.put('rope', tubes('ropew', [([TIP, PAIL + Vector((0, 0, .02))], .016)], mat('ropem', srgb('#B79A66'), .9), 2))
    if want('pail'):
        wp = wood('pailw', srgb('#B98452'), srgb('#8A5E3A'), 'Z', .7); irn = mat('iron', srgb('#6A6A72'), .4, metal=.9); q = PAIL + Vector((0, 0, -.62)); W.put('pail', lathe('pl_', [(0, 0), (.19, 0), (.255, .42), (.225, .42), (.18, .06)], wp, 24, q), lathe('h1', [(.205, .07), (.215, .07), (.222, .12), (.212, .12)], irn, 24, q), lathe('h2', [(.242, .31), (.252, .31), (.258, .36), (.248, .36)], irn, 24, q), tubes('ha', [([q + Vector((-.24, 0, .4)), q + Vector((-.15, 0, .62)), q + Vector((.15, 0, .62)), q + Vector((.24, 0, .4))], .016)], irn, 2), lathe('wa', [(0, .37), (.22, .37)], water_mat('wat', srgb('#7CC4E8'), .05), 24, q))

    # ---- the cherry tree ----
    CB = on(446, 590); DC = CB.y + W.D; A = lambda x, y, dd=0: W.at(x, y, DC + dd); bark = mat('bark', srgb('#7A5A48'), .9, noise_amt=.45, noise_scale=9); CR = (444, 470)
    if want('ctrunk'): W.put('ctrunk', tubes('ct', [([CB - Vector((0, 0, .1)), A(443, 556), A(448, 526), A(444, 500)], [.20, .15, .13, .10])], bark, 4))
    if want('ccrown'):
        W.put('ccrown', tubes('cb', [([A(445, 512), A(420, 480, -.2), A(392, 462, -.3)], [.09, .06, .02]), ([A(445, 508), A(452, 460), A(440, 415)], [.09, .06, .02]), ([A(446, 512), A(480, 480, .2), A(506, 462, .2)], [.09, .06, .02])], bark, 3))
        lm = [petal_mat(f'cl{i}', [srgb(c) for c in cs], .35, [.02, .02, .008][H]) for i, cs in enumerate([('#3E7E2E', '#568F38'), ('#5E9E3E', '#82B94C')])]; u_ = DC / W.k; bl = [((0, 0, 0), 46), ((-40, 0, 14), 36), ((38, 0, 12), 36), ((-14, 0, 44), 36), ((22, 0, 42), 34), ((-54, 0, -12), 24), ((54, 0, -10), 24), ((0, -14, -14), 34)]
        W.put('ccrown', *crown('cc', A(*CR), [((x * u_, y * u_, z * u_), r * u_) for (x, y, z), r in bl], lm, 6200, .17, 4, .5))
        ch = mat('cherry', srgb('#C4182C'), .12, coat=1.0, sub=.1); st = mat('stemc', srgb('#6E9A46'), .6); pc = ball('cherryp', (0, 0, 0), 1, ch, 14); pl, sts = [], []
        for _ in range(60):
            (x, y, z), r = bl[rnd.randrange(len(bl))]; a = rnd.random() * 6.28; rr = r * (.55 + .45 * rnd.random()); p = A(CR[0] + x + math.cos(a) * rr, CR[1] - z + math.sin(a) * rr) + Vector((0, -r * u_ * .75, 0)); 
            for dx in (-.055, .06): e = p + Vector((dx, rnd.uniform(-.02, .02), -.15 - rnd.random() * .03)); pl.append((e, .068, (0, 0, 0), 0)); sts.append(([p, (p + e) / 2 + Vector((dx * .4, 0, .02)), e], .008))
        W.put('ccrown', *scatter('chs', [pc], pl), tubes('chst', sts, st, 1))
    if want('ctop'):
        p = A(430, 408, -.5); W.put('ctop', *[ball('t', p + Vector((dx, 0, -.2)), .085, mat('cherry2', srgb('#D61E32'), .1, coat=1.0), 20) for dx in (-.08, .09)], tubes('tst', [([p, p + Vector((dx * .8, 0, -.08)), p + Vector((dx, 0, -.17))], .011) for dx in (-.08, .09)], mat('st2', srgb('#6E9A46'), .6), 2), *scatter('tlf', [leaf_mesh('tl', mat('tl', srgb('#6FAE45'), .5), .5, 1, .2)], [(p, .22, (.6, 0, .7), 0), (p, .2, (.6, 0, -.9), 0)]))

    # ---- the rooster on the fence: he looks to the right ----
    RO = on(57, 598, .74); T2 = lambda x, z, y=0.0: RO + Vector((x, y, z)); RED = mat('comb', srgb('#E0322E'), .4, sub=.2, coat=.3)
    NECK = [srgb(c) for c in ('#F0A62E', '#F6C452', '#E08A24')]; BODY = [srgb(c) for c in ('#C2502A', '#D9702E', '#A83F22')]; TAILC = [srgb(c) for c in ('#1F5A52', '#2F7A66', '#24508A')]
    fm = {k: petal_mat('f' + k, c, .1, [.03, .03, .005][H], .35) for k, c in (('n', NECK), ('b', BODY), ('t', TAILC))}
    def plumes(nm, group, m, spots, w=.42): W.put(group, *scatter(nm, [leaf_mesh(nm + 'l', m, w, 1, .18)], spots))
    side = lambda deg, tilt=1.4: Matrix.Rotation(tilt, 3, 'X') @ Matrix.Rotation(math.radians(deg - 90), 3, 'Z')      # deg: 0 to the right, 90 up
    if want('roo'):
        o = blob('rb', [(T2(-.04, .36), (.25, .17, .19)), (T2(.12, .42), (.17, .15, .19)), (T2(-.22, .42), (.14, .10, .13)), (T2(.17, .56), (.11, .10, .14))], res=.025); o.data.materials.append(mat('rb', srgb('#B8481F'), .7)); W.put('roo', o)
        W.put('roo', tubes('rl', [([T2(x, .22, y), T2(x + .01, .1, y), T2(x, .0, y)], [.028, .02, .018]) for x, y in ((-.02, -.07), (.09, .05))] + [([T2(x, .01, y), T2(x + dx, .0, y - .04)], [.016, .008]) for x, y in ((-.02, -.07), (.09, .05)) for dx in (.11, -.06)], mat('yl', srgb('#F0B03A'), .5), 3))
        sp = []
        for i in range(130): a = rnd.uniform(0, 6.28); r = rnd.random() ** .5; x, z = -.04 + math.cos(a) * .24 * r, .38 + math.sin(a) * .16 * r; sp.append((T2(x, z, -.165 * (1 - .55 * r * r) - .01), rnd.uniform(.09, .14), side(200 + rnd.uniform(-18, 18)), 0))
        plumes('rbf', 'roo', fm['b'], sp); plumes('rnf', 'roo', fm['n'], [(T2(.17 + rnd.uniform(-.08, .09), rnd.uniform(.44, .68), -.12 + rnd.uniform(-.02, .03)), rnd.uniform(.12, .18), side(262 + rnd.uniform(-22, 22)), 0) for _ in range(70)], .34)
        plumes('rwf', 'roo', fm['t'], [(T2(-.02 - .02 * i, .40 - .012 * i, -.20), .2, side(196 + i * 3), 0) for i in range(8)], .34)
        tl = []
        for i in range(17):
            u = i / 16; b = T2(-.26, .46, (i % 3 - 1) * .04); h = .62 - .30 * abs(u - .45); a = math.radians(98 + 84 * u); m1 = b + Vector((math.cos(a) * h * .6, 0, math.sin(a) * h * .75)); e = b + Vector((math.cos(a) * h * 1.05 - .12, 0, math.sin(a) * h * .72 - .06)); tl.append(([b, m1, e], [.016, .042, .006]))
        for k in range(3): W.put('roo', tubes(f'tail{k}', tl[k::3], mat(f'tl{k}', TAILC[k], .3, coat=.5), 3))
    if want('rhead'):
        o = blob('rh', [(T2(.19, .66), (.095, .085, .10)), (T2(.205, .77), (.085, .078, .082))], res=.02); o.data.materials.append(mat('rhm', srgb('#E8932A'), .7)); W.put('rhead', o); plumes('rhf', 'rhead', fm['n'], [(T2(.18 + rnd.uniform(-.07, .06), rnd.uniform(.58, .76), -.085 + rnd.uniform(-.01, .02)), rnd.uniform(.09, .14), side(258 + rnd.uniform(-20, 20)), 0) for _ in range(54)], .34)
        W.put('rhead', *[ball('co', T2(.14 + i * .045, .875 + (.02, .05, .055, .03)[i], 0), (.032, .02, .055), RED, 14) for i in range(4)], ball('coz', T2(.205, .85), (.10, .022, .035), RED, 16), ball('wa', T2(.275, .67, -.02), (.026, .02, .052), RED, 14), ball('wa2', T2(.25, .67, .03), (.026, .02, .048), RED, 14), ball('ch', T2(.24, .765, -.062), (.03, .015, .03), RED, 12), tubes('bk', [([T2(.27, .775), T2(.35, .765), T2(.385, .74)], [.034, .024, .004])], mat('bkm', srgb('#F2B63E'), .4), 3), ball('re', T2(.235, .795, -.07), .017, eye, 12), ball('re2', T2(.241, .801, -.084), .005, mat('gl2', (1, 1, 1), .3, emit=((1, 1, 1), 1)), 8))

    # ---- sunflowers at the front: a stem and a head each ----
    SF = [(26, 716, 25, 610, 31, -.10), (78, 730, 77, 650, 25, .12), (-36, 716, -38, 586, 33, .05), (-104, 722, -100, 622, 28, -.1)]
    gm = mat('sfg', srgb('#5E9A3A'), .6, noise_amt=.2, noise_scale=6); lfm = petal_mat('sfl', [srgb('#4F8E34'), srgb('#74AE48')], .35, .02); pm = petal_mat('sfp', [srgb('#EDAE00'), srgb('#FFD000'), srgb('#FFE43A')], .35, [.10, .08, .015][H])
    for i, (fx, fy_, hx_, hy_, r, tn) in enumerate(SF):
        b = W.G(fx, fy_); D = b.y + W.D; u = D / W.k; c = W.at(hx_, hy_, D)
        if want(f'sstem{i}'):
            W.put(f'sstem{i}', tubes(f'ss{i}', [([b, (b + c) / 2 + Vector((.05, .03, 0)), c + Vector((0, .1, -.05)), c + Vector((0, .02, .02))], [.034, .030, .026, .03])], gm, 4)); pl = []
            for k in range(6): t = .2 + k * .12; sg = 1 if k % 2 else -1; pl.append((b + (c - b) * t + Vector((0, .02, 0)), rnd.uniform(.26, .36), Matrix.Rotation(rnd.uniform(.35, .75), 3, 'X') @ Matrix.Rotation(-sg * rnd.uniform(1.1, 1.5), 3, 'Z'), 0))
            W.put(f'sstem{i}', *scatter(f'sl{i}', [leaf_mesh(f'slp{i}', lfm, .72, 1, .35)], pl))
        if want(f'shead{i}'):
            R = r * u; M = Matrix.Rotation(math.radians(82), 3, 'X') @ Matrix.Rotation(0, 3, 'Z'); M = Matrix.Rotation(tn * 2, 3, 'Z') @ M; pl = []
            for q, (n, rr, ln, lift) in enumerate([(19, .50, .62, -.10), (19, .48, .56, .06), (15, .46, .46, .18)]):
                for k in range(n): a = (k + q * .5) / n * 6.283 + rnd.uniform(-.06, .06); d = Vector((math.cos(a), math.sin(a), 0)); pl.append((c + M @ (d * rr * R), ln * R * rnd.uniform(.92, 1.1), M @ Matrix.Rotation(a - 1.5708, 3, 'Z') @ Matrix.Rotation(lift + rnd.uniform(-.1, .1), 3, 'X'), 0))
            W.put(f'shead{i}', *scatter(f'sp{i}', [leaf_mesh(f'spp{i}', pm, .36, 1, -.12)], pl)); disc = lathe(f'sd{i}', [(0, .10), (.2, .13), (.38, .13), (.5, .09), (.56, .0), (.5, -.12), (0, -.14)], mat(f'sdm{i}', srgb('#5A3418'), .9), 40, c, M.to_euler(), R); W.put(f'shead{i}', disc)
            sd = [mat(f'se{i}{k}', srgb(cc), .6) for k, cc in enumerate(['#4A2A14', '#7A4A20', '#C98A2E'])]; pr = [ball(f'sep{i}{k}', (0, 0, 0), (.5, .5, .8), m_, 8) for k, m_ in enumerate(sd)]; pl = []
            for k in range(230): a = k * 2.39996; rr = .53 * (k / 230) ** .5; z = .125 - .10 * (rr / .55) ** 4 - .05 * (1 - rr / .3 if rr < .3 else 0); pl.append((c + M @ (Vector((math.cos(a) * rr, math.sin(a) * rr, z)) * R), .055 * R, M, 2 if rr > .42 else 1 if .2 < rr else 0))
            W.put(f'shead{i}', *scatter(f'sed{i}', pr, pl))

    if want('far'):
        a, b, c = [('#86A9D8', '#DCE8F0'), ('#8A78B2', '#F0B8A8'), ('#2C3A7A', '#46569A')][H], [('#A9C27A', '#D9DFB4'), ('#A08A78', '#E8AE86'), ('#28386C', '#384A86')][H], [('#D9B458', '#E9D08A'), ('#C98E5A', '#E8AE78'), ('#343E66', '#46507C')][H]
        for i, (cs, d, hh, k) in enumerate([(a, 420, 26, 3.0), (b, 300, 11, 3.0), (c, 240, 6, 2.4)]):
            hf = d * .78 + 10; W.put('far', hills(f'hill{i}', d, lambda x: hh * (.70 + .5 * noise.noise(Vector((x / hf * k + i * 5.1 + 2, i * 3.3, 1))) + .05 * noise.noise(Vector((x / hf * k * 9, i, 4)))) + 1.2, srgb(cs[0]), srgb(cs[1]), hf, [.28, .22, .14][H], rough_=.1, seed=i + 6))
        # poplars like candles, round trees, a windmill, a white hut or two
        gg = [petal_mat(f'pg{i}', [srgb(x) for x in cs], .25, [.07, .05, .015][H]) for i, cs in enumerate([('#3F7A3A', '#558F45', '#6FA552'), ('#5E9648', '#7DB058', '#98C268')])]; pr = [blossoms(f'pb{i}', m, 10, .6, 51 + i) for i, m in enumerate(gg)]; pl = []
        def tree(x, d, r, tall, k):
            p = Vector(((x - 200) * d / W.k, d - W.D, .9))
            for _ in range(int(90 * tall ** .5)): v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized() * rnd.random() ** .3; q = v.z * .5 + .5; w_2 = r * (math.sin(math.pi * min(1, .12 + q * .86)) ** .7 if tall > 2 else 1); pl.append((p + Vector((v.x * w_2, v.y * w_2, (v.z * .5 + .5) * r * 2 * tall * .5 + (r * .2 if tall < 2 else 0))), rnd.uniform(.5, .95) * (d / 130) ** .6, (rnd.random() * 6, rnd.random() * 6, 0), k))
        for x, d, r, t in ((112, 150, 1.5, 7.5), (124, 156, 1.4, 6.6), (136, 150, 1.5, 7.2), (-60, 170, 1.6, 7.2), (-46, 176, 1.5, 6.4), (232, 170, 1.4, 6.6), (244, 176, 1.4, 7.4), (560, 150, 1.6, 7.6), (574, 156, 1.5, 6.6)): tree(x, d, r, t, 0)
        for _ in range(46): x = rnd.choice([rnd.gauss(-120, 40), rnd.gauss(40, 30), rnd.gauss(270, 24), rnd.gauss(520, 40)]); tree(x, rnd.uniform(140, 185), rnd.uniform(2.2, 4.2), 1.1, rnd.choice([0, 1, 1]))
        W.put('far', *scatter('trees', pr, pl))
        q = Vector(((176 - 200) * 165 / W.k, 159, 1.4)); mw = mat('mill', srgb('#A9794E') if H < 2 else srgb('#5A5270'), .9, noise_amt=.25, noise_scale=1); W.put('far', cyl('mill', q + Vector((0, 0, 3.4)), 2.5, 6.8, mw, r2=1.7, seg=8, bevel=.1), cyl('millr', q + Vector((0, 0, 8.0)), 2.3, 2.6, mat('millr', srgb('#7E5638'), .9), r2=.2, seg=8, bevel=.1))
        ax = q + Vector((0, -2.5, 6.4)); sl = []
        for k in range(4):
            an = .5 + k * 1.5708; d1 = Vector((math.cos(an), 0, math.sin(an))); d2 = Vector((-math.sin(an), 0, math.cos(an))); vs = [ax + d1 * 1.0 + d2 * .1, ax + d1 * 6.2 + d2 * .1, ax + d1 * 6.2 + d2 * 1.5, ax + d1 * 1.0 + d2 * 1.3]; W.put('far', mesh(f'sail{k}', [tuple(v) for v in vs], [(0, 1, 2, 3)], mat(f'sl{k}', (.92, .88, .78), .9, emit=((1, .95, .85), .1 if H < 2 else 0)), False)); sl.append(([ax, ax + d1 * 6.4], .14))
        W.put('far', tubes('sails', sl, mw, 1))
    if want('near'):
        gm2 = [mat(f'n{i}', srgb(c), .5) for i, c in enumerate(['#5C9A30', '#79B441', '#48862A'])]; pr = [tuft_mesh(f'nt{i}', gm2, 34, .1, (.2, .42), .013, 40 + i) for i in range(4)]
        W.put('near', *scatter('near', pr, [(W.G(rnd.choice([rnd.uniform(-210, 60), rnd.uniform(340, 610)]), rnd.uniform(778, 812)), rnd.uniform(.45, .85), (0, 0, rnd.random() * 6), rnd.randrange(4)) for _ in range(120)]))
    for k, (x, y, sz, sd) in enumerate([(60, 60, 1.05, 3), (300, 10, .85, 8), (-130, 170, 1.0, 5), (530, 90, 1.1, 11)]):
        if want(f'cloud{k}'): W.put(f'cloud{k}', bright_cloud(f'cloud{k}', W.at(x, y, 14), sz * 1.5, sd, *[((1, .97, .96), 1.0), ((1, .66, .54), .5), ((.30, .34, .62), .02)][H]))
    if H:   # the window's light on the grass
        l = bpy.data.lights.new('wl', 'AREA'); l.energy = 60 if H == 1 else 160; l.color = (1, .62, .28); l.size = 1.0; o = link(bpy.data.objects.new('wl', l)); o.location = hut(WI, -2.5, WZ); o.rotation_euler = (hut(WI, -6, 0) - o.location).to_track_quat('-Z', 'Y').to_euler()
    things = ['hut', 'well', 'pole', 'ctrunk', 'ccrown', 'roo', 'sstem0', 'sstem1', 'sstem2', 'sstem3', 'shead0', 'shead1', 'shead2', 'shead3']; W.casts = {'ground': things, 'hut': ['ccrown', 'nest', 'stork'], 'winl': ['hut'], 'winr': ['hut'], 'plate': ['hut'], 'nest': ['stork']}
    render(W, OUT, ONLY, SPP)
if __name__ == '__main__': main()
