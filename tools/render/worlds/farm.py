# The carrot farm: a red barn and a silo, a wheat field with a scarecrow, the carrot bed, a haystack, a hen.
#   day | dusk | night        run.sh worlds/farm.py <out> <light> [px] [spp] [layers,…]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gardenPond import *

def build():
    OUT, LIGHT, PX, SPP, ONLY = args(); W = World(PX, LIGHT); night, dusk = LIGHT == 'night', LIGHT == 'dusk'; rnd = random.Random(31); want = lambda *n: not ONLY or any(x in ONLY for x in n)
    mirror_sky(W, *{'day': ((.70, .86, 1.0), (.12, .36, .82)), 'dusk': ((1.0, .56, .34), (.24, .24, .55)), 'night': ((.10, .15, .38), (.015, .025, .10))}[LIGHT])
    def fn(X, Y):
        f = np.clip((Y - 1) / 9, 0, 1); f = f * f * (3 - 2 * f); far = np.clip((Y - 24) / 20, 0, 1); return (fbm(X, Y, .14, 23) * .42 + fbm(X, Y, .5, 4) * .06) * (.10 + f * .8) + far * far * 1.2
    land = Land(W, fn, y1=50); path = [(0.05, -4), (.12, -.5), (.05, 1.6), (-.7, 4.2), (-2.6, 8.0), (-4.7, 11.6), (-5.6, 14.5)]
    def way(X, Y):   # metres from the middle of the track
        P = [Vector((x, y, 0)) for x, y in path]; pts = [(p.x, p.y) for p in P]; best = np.full(np.shape(X), 1e9)
        for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]): ex, ey = bx - ax, by - ay; t = np.clip(((X - ax) * ex + (Y - ay) * ey) / (ex * ex + ey * ey), 0, 1); best = np.minimum(best, np.hypot(X - ax - t * ex, Y - ay - t * ey))
        return best
    wheat = lambda X, Y: (Y > 10.2) & (Y < 25) & (X > -1.6 + (Y - 10) * .05) & (X < 26)
    bed = lambda X, Y: (X > -4.7) & (X < -.98) & (Y > -.05) & (Y < 3.75); ROWS = (.55, 1.72, 3.02)

    # -- the yard: grass, a sandy track to the barn, a wheat field behind a fence --
    if want('ground'):
        g = sheet('ground', tint_mat('soil', .95, .3, 1.3, .3), land.z, y1=48, nx=230, ny=260, half=lambda y, y0: 6 + (y - y0) * .9); V = np.array([v.co[:2] for v in g.data.vertices]); X, Y = V[:, 0], V[:, 1]; d = way(X, Y) + fbm(X, Y, 1.7, 8) * .22
        C = np.tile(np.array(srgb('#4F8030')), (len(X), 1)); far = np.clip((Y - 9) / 12, 0, 1)[:, None]; C = C * (1 - far) + np.array(srgb('#8DB850')) * far
        k = np.clip((.62 + .0 * Y - d) / .22, 0, 1)[:, None]; C = C * (1 - k) + np.array(srgb('#CDAE7C')) * k; q = wheat(X, Y)[:, None]; C = np.where(q, np.array(srgb('#B98C3C')), C); tint(g, C); W.put('ground', g)
        gr = [mat(f'g{i}', srgb(c), .55) for i, c in enumerate(['#74AE3A', '#8CC248', '#5C9A32', '#B0CF5C'])]
        def keep(x, y, a, b):
            d = float(way(np.array([a]), np.array([b]))[0]) + noise.noise(Vector((a * 1.7, b * 1.7, 8))) * .22
            return 0 if d < .55 or wheat(a, b) or bed(a, b) else .75 if d < .75 else 1.0
        meadow(W, land, 'ground', gr, rnd, 14500, y0=462, keep=keep, limit=19)
        ok = lambda x, y, a, b: b < 10 and not bed(a, b) and way(np.array([a]), np.array([b]))[0] > .8
        blossoms(W, land, 'ground', rnd, 380, flower_protos(('#FFFFFF', '#FFE34D', '#FF8FB4', '#8FB4FF')), [0, 0, 0, 1, 1, 2, 3], keep=ok)
        # wheat: tall golden tufts with full ears
        wm = [mat(f'w{i}', srgb(c), .6) for i, c in enumerate(['#E3B24A', '#F0C766', '#CF9A38'])]; ears = []
        for i in range(4):
            t = tuft_mesh(f'wt{i}', wm, 16, .10, (.55, .80), .012, 120 + i); r2 = random.Random(i); vs, fs = [], []
            for k in range(9):
                a, r = r2.random() * 6.283, r2.random() * .13; x, y, z = r * math.cos(a), r * math.sin(a), r2.uniform(.62, .84); lean = r2.uniform(-.05, .05); q = len(vs); vs += [(x - .02, y, z), (x + .02, y, z), (x + lean, y + .02, z + .15), (x + lean, y - .02, z - .03)]; fs += [(q, q + 1, q + 2), (q, q + 3, q + 1), (q + 3, q + 2, q + 1), (q, q + 2, q + 3)]
            ears.append(join([t, mesh(f'we{i}', vs, fs, wm[1])]))
        pl = []
        for _ in range(5200):
            b = 10.3 + 14.5 * rnd.random() ** 1.5; a = rnd.uniform(-1.6 + (b - 10) * .05, 24)
            if abs(a) < (b + 6.5) * .75: pl.append((land.on(a, b, -.03), rnd.uniform(.8, 1.15), (rnd.uniform(-.1, .1), rnd.uniform(-.12, .12), rnd.random() * 6), rnd.randrange(4)))
        W.put('ground', *scatter('wheat', ears, pl))
        # the fence in front of it
        gray = wood('rail', srgb('#C9AE8B'), srgb('#9A7D5E'), (2, 14, 14)); it = []; xs = np.arange(-1.9, 24, 1.75)
        for i, x in enumerate(xs):
            p = land.on(x, 9.5); it.append(((p.x, p.y, p.z + .52), (.13, .13, 1.12), (rnd.uniform(-.03, .03), rnd.uniform(-.04, .04), rnd.uniform(-.2, .2))))
            if i + 1 < len(xs): q = land.on(xs[i + 1], 9.5); [it.append((((p.x + q.x) / 2, p.y - .08, (p.z + q.z) / 2 + h), (1.92, .045, .12), (0, -math.atan2(q.z - p.z, q.x - p.x) + rnd.uniform(-.012, .012), 0))) for h in (.38, .80)]
        W.put('ground', boxes('fence', it, gray, .02))

    # -- far away: strips of wheat and pasture, hedges, woods --
    if want('far'): hills(W, 'far', [('#D9BC5E', '#B9A048', 52, 4.2), ('#96BE62', '#7BA656', 84, 11.5), ('#A2C4B4', '#8CB1A6', 136, 30.0)], ['#5F8E46', '#6E9C5C', '#8AAE9C'], rnd, (22, 40, 26), seed=6.3)

    # -- the barn and the silo --
    if want('barn', 'door', 'ground'):
        bw, bd, wh = 6.2, 6.0, 3.0; prof = lambda x: wh + (min(1, (bw / 2 - abs(x)) / .95) * 1.75 + max(0, (bw / 2 - .95 - abs(x)) / (bw / 2 - .95)) * 1.1); base = land.at(18, 484); parts = []; M0 = lambda *p: Vector(p)
        reds = [wood(f'red{i}', srgb(c), srgb(c2), (12, 12, 1.4), .8) for i, (c, c2) in enumerate([('#C23A2A', '#A02C20'), ('#B63325', '#94281D'), ('#CC4634', '#A83224')])]; cream = mat('cream', srgb('#F7EFDF'), .6); dw, dh = 1.18, 2.45; items = [[], [], []]; n = 34
        for i in range(n):
            x = -bw / 2 + (i + .5) * bw / n; top = prof(x) - .02; z0 = dh if abs(x) < dw else 0
            if abs(x) < .52: z1 = 3.55; items[rnd.randrange(3)].append(((x, 0, (z0 + z1) / 2), (bw / n * .94, .08, z1 - z0), (0, 0, 0))); z0 = 4.55
            items[rnd.randrange(3)].append(((x, 0, (z0 + top) / 2), (bw / n * .94, .08, top - z0), (0, 0, 0)))
        for i in range(30): y = (i + .5) * bd / 30; [items[rnd.randrange(3)].append(((s * bw / 2, y, wh / 2), (.08, bd / 30 * .94, wh), (0, 0, 0))) for s in (-1, 1)]
        parts += [boxes(f'boards{i}', it, reds[i], .012) for i, it in enumerate(items)]; dark = mat('in', srgb('#8A5634'), 1, noise_amt=.35, noise_scale=3); parts.append(boxes('inside', [((0, bd / 2 + .1, .01), (bw - .2, bd - .2, .02), (0, 0, 0)), ((0, 3.2, wh / 2), (bw - .2, .05, wh), (0, 0, 0)), ((0, 2, wh + .5), (bw - .4, 3.6, .05), (0, 0, 0))], dark, 0))
        # the roof: shingles in rows, each slope a stack of long boards
        sh = [mat(f'sh{i}', srgb(c), .9, noise_amt=.3, noise_scale=5) for i, c in enumerate(['#7C6A5E', '#6B5A50', '#8A776A'])]; it = [[], [], []]; line = [(-bw / 2 - .28, wh - .30), (-bw / 2 + .95, wh + 1.80), (0, wh + 2.95)]
        for s in (-1, 1):
            for (x0, z0), (x1, z1) in zip(line[:-1], line[1:]):
                ln = math.hypot(x1 - x0, z1 - z0); a = math.atan2(z1 - z0, x1 - x0); m = 9 if ln > 2.3 else 9
                for i in range(m):
                    t = (i + .5) / m
                    for j in range(16): it[rnd.randrange(3)].append(((-s * (x0 + (x1 - x0) * t) * -1 if s > 0 else -(x0 + (x1 - x0) * t), -.45 + (j + .5) * (bd + .9) / 16, z0 + (z1 - z0) * t + .06), (ln / m * 1.25, (bd + .9) / 16 * .96, .05), (0, (-a if s > 0 else a) - s * -.05, 0)))
        parts += [boxes(f'roof{i}', q, sh[i], .008) for i, q in enumerate(it)]
        trim = []; cor = [(-bw / 2, 0), (-bw / 2, wh), (-bw / 2 + .95, wh + 1.78), (0, wh + 2.86), (bw / 2 - .95, wh + 1.78), (bw / 2, wh), (bw / 2, 0)]
        for (x0, z0), (x1, z1) in zip(cor[:-1], cor[1:]): trim.append((((x0 + x1) / 2, -.09, (z0 + z1) / 2), (math.hypot(x1 - x0, z1 - z0) + .08, .1, .20), (0, -math.atan2(z1 - z0, x1 - x0), 0)))
        trim += [((0, -.08, wh + .02), (bw, .08, .16), (0, 0, 0)), ((s_ := 0, -.09, dh + .08), (2 * dw + .4, .1, .18), (0, 0, 0))] + [((s * (dw + .09), -.09, dh / 2), (.18, .1, dh), (0, 0, 0)) for s in (-1, 1)] + [((s * .56, -.09, 4.05), (.13, .1, 1.12), (0, 0, 0)) for s in (-1, 1)] + [((0, -.09, z), (1.25, .1, .13), (0, 0, 0)) for z in (3.52, 4.58)] + [((bw / 2 + .06, bd, wh / 2), (.1, .2, wh), (0, 0, 0))]
        parts.append(boxes('trim', trim, cream, .015)); wl = mat('winl', (1, .78, .42), .5, emit=((1, .66, .28), {'day': .25, 'dusk': 5, 'night': 7}[LIGHT]))
        for y in (1.5, 4.2): parts += [boxes(f'wf{y}', [((bw / 2 + .06, y, 1.8), (.06, 1.0, .95), (0, 0, 0))], cream, .01), boxes(f'wp{y}', [((bw / 2 + .10, y + a, 1.8 + b), (.03, .38, .36), (0, 0, 0)) for a in (-.22, .22) for b in (-.21, .21)], wl, 0)]
        straw = [mat(f'str{i}', srgb(c), .7) for i, c in enumerate(['#EFC75E', '#D9A93F', '#F8DC86'])]; pr = [leaf_mesh(f'bs{i}', m, .07, 1, .1) for i, m in enumerate(straw)]
        loft = [((rnd.uniform(-.5, .5), rnd.uniform(-.12, .5), 3.62 + rnd.random() * .45 * (1 - abs(rnd.uniform(-.5, .5)))), rnd.uniform(.2, .4), (rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.random() * 6), rnd.randrange(3)) for _ in range(420)] + [((rnd.uniform(-1.1, 1.1), rnd.uniform(.5, 2.4), rnd.random() * .7), rnd.uniform(.25, .5), (rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.random() * 6), rnd.randrange(3)) for _ in range(500)]
        lamp = [cyl('lampcap', (0, -.42, dh + .52), .17, .10, mat('lc', (.05, .05, .06), .4, metal=.6), r2=.05), tubes('lamparm', [([(0, -.05, dh + .66), (0, -.25, dh + .72), (0, -.42, dh + .58)], .02)], mat('lc2', (.05, .05, .06), .4, metal=.6)), ball('bulb', (0, -.42, dh + .44), .085, mat('bulb', (1, .85, .55), .3, emit=((1, .72, .34), .6 if LIGHT == 'day' else 26)), 16)]
        hos = scatter('hayin', pr, loft); door = [boxes('doorb', [((-dw + (i + .5) * 2 * dw / 11, -.14, dh / 2 + .02), (2 * dw / 11 * .95, .05, dh - .04), (0, 0, 0)) for i in range(11)], reds[1], .01), boxes('doorx', [((0, -.19, z), (2 * dw, .05, .17), (0, 0, 0)) for z in (.10, dh / 2, dh - .07)] + [((s * (dw - .08), -.19, dh / 2), (.17, .05, dh), (0, 0, 0)) for s in (-1, 1)] + [((0, -.185, z), (math.hypot(2 * dw - .2, dh / 2 - .2), .04, .13), (0, s * math.atan2(dh / 2 - .2, 2 * dw - .2), 0)) for z, s in ((dh * .27, 1), (dh * .73, -1))], cream, .012)]
        # who is behind the door: a cow in the lamplight
        white, black = srgb('#FBF6EC'), srgb('#3A3234'); cowm = lambda c: mix(srgb('#F0AFA2'), srgb('#F7C6B8'), .5) if c.y < .72 and c.z < 1.42 else black if noise.noise(Vector((c.x * 1.7 + 3.1, c.y * 1.5, c.z * 1.5))) > .10 and abs(c.x - .1) > .09 else white
        cow = blob('cow', [((.1, 1.75, 1.05), (.52, .75, .52)), ((.1, 1.15, 1.32), (.30, .35, .36)), ((.1, .92, 1.62), (.25, .24, .28)), ((.1, .70, 1.33), (.21, .19, .16))], res=.04); cow.data.materials.append(skin_mat('cow')); paint(cow, cowm); eye = mat('ceye', (.03, .02, .02), .15); pink = mat('cpink', srgb('#E79A8E'), .6); horn = mat('chorn', srgb('#E8D8B4'), .5); ear = mat('cear', black, .8)
        cow = [cow] + [ball(f'cy{s}', (.1 + s * .165, .72, 1.68), (.045, .035, .062), eye, 16) for s in (-1, 1)] + [ball(f'cg{s}', (.1 + s * .165 + .015, .686, 1.70), .013, mat('cgl', (1, 1, 1), .3, emit=((1, 1, 1), 2)), 8) for s in (-1, 1)] + [ball(f'cn{s}', (.1 + s * .075, .515, 1.36), (.030, .02, .024), mat('cnos', srgb('#8C4A48'), .7), 12) for s in (-1, 1)] + [ball(f'ce{s}', (.1 + s * .34, .98, 1.74), (.17, .06, .085), ear, 16) for s in (-1, 1)] + [tubes('chr', [([(.1 + s * .13, .95, 1.86), (.1 + s * .20, .92, 1.98), (.1 + s * .17, .90, 2.08)], [.045, .035, .012]) for s in (-1, 1)], horn, 3)]
        for o in cow: o.location.x -= .42
        l = bpy.data.lights.new('stall', 'POINT'); l.energy = 95; l.color = (1, .80, .55); l.shadow_soft_size = .15; o = link(bpy.data.objects.new('stall', l)); o.location = (-.55, .28, 2.15); parts += cow + [o]
        T = -.40; p = base + Vector((0, 0, -.12)); place([o for o in parts + lamp if o] + [hos[i] for i in range(0, len(hos), 2)], p, 1.0, T); place(door, p, 1.0, T); W.put('barn', *parts, *lamp, *hos); W.put('door', *door)
        if not dusk and night or dusk:
            l = bpy.data.lights.new('barnlamp', 'POINT'); l.energy = 90 if night else 60; l.color = (1, .68, .35); l.shadow_soft_size = .1; o = link(bpy.data.objects.new('barnlamp', l)); o.location = p + Matrix.Rotation(T, 3, 'Z') @ Vector((0, -.8, dh + .3))
        si = land.at(-88, 478); tin = mat('tin', srgb('#C9CDD2'), .38, metal=.55); W.put('barn', cyl('silo', si + Vector((0, 0, 3.1)), 1.35, 6.4, tin, seg=48), ball('dome', si + Vector((0, 0, 6.3)), (1.38, 1.38, .85), mat('dome', srgb('#B9443A'), .5), 40), *[cyl(f'hoop{i}', si + Vector((0, 0, .6 + i * .95)), 1.375, .06, mat(f'hp{i}', srgb('#9AA0A8'), .4, metal=.6), seg=48) for i in range(6)])

    # -- the scarecrow, a crow on its arm --
    if want('scarecrow', 'crow', 'ground'):
        p = land.at(322, 522, -.05); S = 1.32; T = lambda x, y, z: p + Vector((x, y, z)) * S; pole = wood('pole', srgb('#A9805A'), srgb('#7C5A3C'), (14, 14, 2)); st = [mat(f'st{i}', srgb(c), .75) for i, c in enumerate(['#F2CB62', '#DDAE45', '#FADF8E'])]
        W.put('scarecrow', tubes('post', [([T(0, 0, 0), T(.01, 0, 1.0), T(0, 0, 2.05)], .045 * S), ([T(-.86, 0, 1.52), T(0, 0, 1.55), T(.90, 0, 1.53)], .035 * S)], pole, 3))
        blue = mat('shirt', srgb('#3E78C4'), .9); t = blue.node_tree; b = t.nodes['Principled BSDF']; co = t.nodes.new('ShaderNodeTexCoord'); wv = [t.nodes.new('ShaderNodeTexWave') for _ in range(2)]; wv[0].bands_direction, wv[1].bands_direction = 'X', 'Z'; mx = t.nodes.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .78; r.color_ramp.elements[1].position = .84; r.color_ramp.elements[0].color = (*srgb('#3E78C4'), 1); r.color_ramp.elements[1].color = (*srgb('#F2E7CF'), 1)
        for q in wv: q.inputs['Scale'].default_value = 1.7; t.links.new(co.outputs['Object'], q.inputs[0])
        t.links.new(wv[0].outputs[1], mx.inputs[0]); t.links.new(wv[1].outputs[1], mx.inputs[1]); t.links.new(mx.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
        sh = blob('shirt', [((0, 0, 1.38), (.25, .15, .22)), ((0, 0, 1.12), (.27, .16, .24)), ((0, 0, .92), (.30, .17, .14))] + [((s * x, 0, 1.52), (.15, .095, .10)) for s in (-1, 1) for x in (.22, .38, .52, .64)], res=.04); sh.data.materials.append(blue); sh.location = p; sh.scale = (S,) * 3
        jean = mat('dung', srgb('#7A5638'), .9, noise_amt=.3, noise_scale=8); tr = blob('trous', [((s * .13, 0, z), (.12, .11, .14)) for s in (-1, 1) for z in (.78, .60, .44)], res=.04); tr.data.materials.append(jean); tr.location = p; tr.scale = (S,) * 3
        sack = mat('sack', srgb('#E6C48E'), .95, noise_amt=.18, noise_scale=16); hd = blob('hd', [((0, 0, 1.86), (.20, .185, .20)), ((0, -.02, 1.78), (.18, .17, .14))], res=.03); hd.data.materials.append(sack); hd.location = p; hd.scale = (S,) * 3
        blk = mat('btn', (.02, .015, .02), .25); thr = mat('thr', srgb('#6B3A22'), .8); W.put('scarecrow', sh, tr, hd, *[ball(f'be{s}', T(s * .075, -.178, 1.90), (.033 * S, .014 * S, .033 * S), blk, 16) for s in (-1, 1)], ball('snose', T(0, -.20, 1.835), .03 * S, mat('sn', srgb('#E2583E'), .7), 16))
        W.put('scarecrow', tubes('smile', [([T(-.10, -.165, 1.785), T(-.045, -.198, 1.745), T(.045, -.198, 1.745), T(.10, -.165, 1.785)], .009 * S)] + [([T(x, -.19 + abs(x) * .22, 1.755 + abs(x) * .22 + .022), T(x, -.198 + abs(x) * .22, 1.755 + abs(x) * .22 - .022)], .006 * S) for x in (-.07, -.025, .025, .07)], thr, 2), tubes('scarf', [([T(.19 * math.cos(a), .16 * math.sin(a), 1.64) for a in np.linspace(0, 6.283, 13)], .05 * S), ([T(.08, -.17, 1.62), T(.12, -.20, 1.50), T(.10, -.19, 1.36)], .045 * S)], mat('scarf', srgb('#D8402E'), .8), 3))
        n = 40; vs, fs = [], []; hat = [(.0, 2.27), (.11, 2.26), (.17, 2.18), (.185, 2.06), (.19, 2.00), (.30, 1.965), (.43, 1.93), (.44, 1.915), (.30, 1.945), (.19, 1.975)]
        for r_, z in hat: vs += [tuple(T(r_ * math.cos(a / n * 6.283), r_ * math.sin(a / n * 6.283) * .95, z + (.035 * math.sin(a / n * 6.283 * 3) if r_ > .28 else 0))) for a in range(n)]
        hm = mat('hat', srgb('#EBC165'), .8, noise_amt=.3, noise_scale=26); W.put('scarecrow', mesh('hat', vs, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(hat) - 1) for i in range(n)], hm), tubes('band', [([T(.193 * math.cos(a), .184 * math.sin(a), 2.02) for a in np.linspace(0, 6.283, 17)], .02 * S)], mat('band', srgb('#D8402E'), .7), 2))
        pl = []
        for c, d, n_, l in (((-.76, 0, 1.52), (-1, 0, -.15), 34, .24), ((.78, 0, 1.52), (1, 0, -.15), 34, .24), ((-.13, 0, .34), (0, 0, -1), 30, .20), ((.13, 0, .34), (0, 0, -1), 30, .20), ((0, -.03, 1.68), (0, -.6, -1), 26, .15), ((-.17, -.02, 1.93), (-1, -.3, -.7), 14, .17), ((.17, -.02, 1.93), (1, -.3, -.7), 14, .17)):
            for _ in range(n_): v = (Vector(d) + Vector((rnd.gauss(0, .38), rnd.gauss(0, .38), rnd.gauss(0, .38)))).normalized(); pl.append((T(*c), l * S * rnd.uniform(.7, 1.2), v.to_track_quat('Y', 'Z').to_euler(), rnd.randrange(3)))
        W.put('scarecrow', *scatter('straw', [leaf_mesh(f'sw{i}', m, .10, 1, .12) for i, m in enumerate(st)], pl))
        ink = mat('ink', (.012, .012, .02), .35, coat=.3); cp = [blob('crowb', [((0, 0, .10), (.17, .10, .10)), ((.11, 0, .19), (.10, .085, .09)), ((.17, 0, .29), (.085, .075, .08)), ((-.16, 0, .07), (.12, .06, .045)), ((-.27, 0, .03), (.10, .05, .025))], res=.02)]; cp[0].data.materials.append(ink)
        cp += [blob('beak', [((.27, 0, .285), (.055, .028, .026)), ((.32, 0, .275), (.035, .018, .016))], res=.012), ball('ceye', (.205, -.065, .315), .021, mat('cw', (.9, .88, .8), .2), 12), ball('cpu', (.213, -.079, .315), .012, blk, 10), blob('cwing', [((-.02, -.09, .11), (.16, .03, .07)), ((-.16, -.075, .07), (.10, .02, .035))], res=.02), tubes('clegs', [([(x, y, .02), (x + .01, y, -.05)], .008) for x in (.02,) for y in (-.03, .03)], mat('cl', srgb('#D98A2E'), .6))]; cp[1].data.materials.append(mat('bk', srgb('#F2A234'), .5)); cp[4].data.materials.append(mat('ink2', (.02, .022, .04), .3, coat=.4)); W.put('crow', *place(cp, T(.62, -.02, 1.63), 1.25, 0))

    # -- the haystack with a pitchfork --
    if want('hay', 'ground'):
        p = land.at(392, 596); core = blob('core', [((0, 0, .30), (.66, .5, .42)), ((-.05, 0, .72), (.42, .36, .36)), ((.02, 0, 1.02), (.22, .2, .22))], res=.06); core.location = p; core.data.materials.append(mat('core', srgb('#B98A2F'), 1)); st = [mat(f'hy{i}', srgb(c), .7) for i, c in enumerate(['#EFC65C', '#D8A63C', '#FBE08C', '#C9A24A'])]; pl = []; me = core.data; me.calc_loop_triangles(); tr = me.loop_triangles; ar = np.array([t.area for t in tr]); ar /= ar.sum(); pick = np.random.default_rng(3).choice(len(tr), 9500, p=ar)
        for i in pick:
            t = tr[int(i)]; u, v = rnd.random(), rnd.random(); u, v = (1 - u, 1 - v) if u + v > 1 else (u, v); a, b_, c = (me.vertices[k].co for k in t.vertices); q = a + (b_ - a) * u + (c - a) * v; nn = t.normal
            dn = (Vector((0, 0, -1)) + nn * (.35 + rnd.uniform(-.2, .35)) + Vector((rnd.gauss(0, .45), rnd.gauss(0, .45), rnd.gauss(0, .2)))).normalized(); pl.append((p + q, rnd.uniform(.12, .26), dn.to_track_quat('Y', 'Z').to_euler(), rnd.randrange(4)))
        for _ in range(420): a, r = rnd.random() * 6.283, rnd.uniform(.55, 1.05); pl.append((land.on(p.x + r * math.cos(a) * 1.1, p.y + r * math.sin(a) * .8, rnd.uniform(.03, .09)), rnd.uniform(.12, .24), (rnd.uniform(-.2, .2), rnd.uniform(-.3, .3), rnd.random() * 6), rnd.randrange(4)))
        fk = mat('fork', srgb('#8E959C'), .35, metal=.8); f0 = p + Vector((.30, -.42, 0)); f1 = p + Vector((.62, -.30, 1.62)); dr = (f1 - f0).normalized(); sd = Vector((.95, .1, -.2)).normalized(); W.put('hay', core, *scatter('hays', [leaf_mesh(f'hs{i}', m, .055, 1, .16) for i, m in enumerate(st)], pl), tubes('shaft', [([f0 + dr * .55, f1], .02)], wood('sh', srgb('#B98A5A'), srgb('#8C6540'), (12, 12, 2)), 3), tubes('tines', [([f0 + dr * .56, f0 + dr * .42 + sd * k, f0 + dr * .10 + sd * k * 1.1], [.014, .012, .006]) for k in (-.13, -.045, .045, .13)], fk, 2))

    # -- the carrot bed: three ridges of dark earth (the tops are pieces of their own, used again and again) --
    if want('bed', 'ground'):
        nx, ny = 130, 110; xs, ys = np.linspace(-4.75, -.95, nx + 1), np.linspace(-.12, 3.85, ny + 1); X, Y = np.meshgrid(xs, ys); rows = sum(np.exp(-((Y - r) / .30) ** 4) for r in ROWS); ed = np.clip((X - xs[0]) / .22, 0, 1) * np.clip((xs[-1] - X) / .30, 0, 1); ed = ed * ed * (3 - 2 * ed); right = lambda y, k: -1.0 - .26 * (1 - k) + .07 * np.sin(y * 5.1 + 1); X = xs[0] + (X - xs[0]) * (right(Y, rows) - xs[0]) / (xs[-1] - xs[0]); Z = land.z(X, Y) - .03; Z = Z + ed * (rows * .20 + .02) + (fbm(X, Y, 3.2, 5) * .05 + fbm(X, Y, 9, 6) * .025) * ed; w = nx + 1; q = (np.arange(ny)[:, None] * w + np.arange(nx)[None]).ravel()
        W.put('bed', mesh('bed', np.stack([X, Y, Z], -1).reshape(-1, 3).tolist(), np.stack([q, q + 1, q + w + 1, q + w], -1).tolist(), mat('earth', srgb('#8A5A3A'), .95, noise_amt=.4, noise_scale=7, color2=srgb('#5E3A24')))); clod = mat('clod', srgb('#7A4E32'), 1); W.put('bed', *scatter('clods', [ball('clod', (0, 0, 0), (1, .8, .7), clod, 8)], [((x, y, float(land.z([x], [y])[0]) + .02 + .17 * sum(math.exp(-((y - r) / .30) ** 4) for r in ROWS)), rnd.uniform(.012, .035), (0, 0, rnd.random() * 6), 0) for x, y in ((rnd.uniform(-4.65, -1.38), rnd.uniform(0, 3.7)) for _ in range(500))]))
        # grass leans over its edges
        gb = [mat(f'gb{i}', srgb(c), .55) for i, c in enumerate(['#74AE3A', '#8CC248', '#5C9A32', '#B0CF5C'])]; pl = []
        for i in range(330):
            x, y = (rnd.uniform(-4.75, -1.15), -.12 + rnd.gauss(0, .035)) if i < 170 else (rnd.uniform(-4.75, -1.25), 3.84 + rnd.gauss(0, .06)) if i < 230 else (lambda y: (float(right(y, sum(math.exp(-((y - r) / .30) ** 4) for r in ROWS))) + rnd.gauss(.01, .035), y))(rnd.uniform(-.1, 3.85)); pl.append(((x, y, float(land.z([x], [y])[0]) - .03), rnd.uniform(.75, 1.3), (0, 0, rnd.random() * 6), rnd.randrange(4)))
        W.put('bed', *scatter('bedg', [tuft_mesh(f'bg{i}', gb, 26, .05, (.07, .15), .0075, 60 + i) for i in range(4)], pl))
    org = mat('org', srgb('#FF7F1E'), .45, sub=.15); lf = [mat(f'ct{i}', srgb(c), .55, sub=.08) for i, c in enumerate(['#4FA83A', '#6DC04A', '#3B8E33'])]
    for k in range(3):   # tops of three kinds; the third is the giant one
        if not want(f'top{k}'): continue
        p = land.at(20 + k * 60, 622); r = .068; W.put(f'top{k}', ball(f'cr{k}', p + Vector((0, 0, .01)), (r, r, r * .85), org, 24), tubes(f'crr{k}', [([p + Vector((r * .97 * math.cos(a), r * .97 * math.sin(a), .012)) for a in np.linspace(0, 6.283, 13)], .003)], mat(f'crd{k}', srgb('#D9600F'), .7), 1)); ln, pl = [], []; r2 = random.Random(50 + k)
        for i in range(8 + k):
            a = i / (8 + k) * 6.283 + r2.uniform(-.2, .2); L_ = r2.uniform(.26, .40); o = Vector((math.cos(a), math.sin(a), 0)); pts = [p + Vector((0, 0, r * .7)) + o * .012, p + Vector((0, 0, L_ * .55)) + o * L_ * .20, p + Vector((0, 0, L_ * .95)) + o * L_ * .55]; ln.append((pts, [.007, .005, .003]))
            for j in range(26):
                t = .30 + .70 * j / 25; q = pts[0].lerp(pts[1], t * 2) if t < .5 else pts[1].lerp(pts[2], t * 2 - 1); sd = Vector((-o.y, o.x, 0)) * (1 if j % 2 else -1); d = (sd + (pts[2] - pts[0]).normalized() * .7 + Vector((0, 0, r2.uniform(-.2, .3)))).normalized(); pl.append((q, (.085 if t < .8 else .06) * r2.uniform(.7, 1.15) * math.sin(math.pi * min(.95, .2 + t * .75)) ** .5, d.to_track_quat('Y', 'Z').to_euler(), r2.randrange(3)))
        W.put(f'top{k}', tubes(f'cst{k}', ln, lf[1], 1), *scatter(f'cl{k}', [leaf_mesh(f'cll{k}{i}', m, .42, 1, .15) for i, m in enumerate(lf)], pl))

    # -- the hen, facing left --
    if want('hen', 'ground'):
        p = land.at(352, 678); wh = mat('hw', srgb('#FFF9EE'), .75, sub=.25); wh2 = mat('hw2', srgb('#EFE3CC'), .8, sub=.2); redm = mat('comb', srgb('#DE2F26'), .5, sub=.2); yl = mat('yl', srgb('#F5A62E'), .5); h = [blob('henb', [((0, 0, .30), (.23, .18, .18)), ((-.12, 0, .34), (.16, .15, .17)), ((.14, 0, .36), (.16, .13, .14)), ((-.19, 0, .46), (.095, .09, .12)), ((-.22, 0, .58), (.088, .082, .088)), ((.24, 0, .44), (.09, .07, .10))], res=.025)]; h[0].data.materials.append(wh)
        for s in (-1, 1): w = blob(f'hwg{s}', [((0, 0, 0), (.16, .04, .10)), ((.13, 0, .02), (.10, .03, .06))], res=.02); w.data.materials.append(wh2); w.location = (.03, s * .165, .34); w.rotation_euler = (s * .18, -.10, 0); h += [w, ball(f'heye{s}', (-.265, s * .062, .605), .019, mat(f'he{s}', (.01, .008, .008), .1), 12)]
        h += [blob('hcomb', [((-.27, 0, .675), (.026, .018, .032)), ((-.225, 0, .70), (.03, .018, .042)), ((-.175, 0, .69), (.028, .018, .036))], res=.012), blob('hwat', [((-.292, -.012, .52), (.02, .016, .038)), ((-.292, .012, .52), (.02, .016, .038))], res=.012), blob('hbk', [((-.315, 0, .585), (.035, .024, .019)), ((-.345, 0, .578), (.022, .014, .011))], res=.01)]; h[-3].data.materials.append(redm); h[-2].data.materials.append(redm); h[-1].data.materials.append(yl)
        h.append(tubes('hlegs', [([(-.01, y, .15), (-.01, y, .015)], .014) for y in (-.065, .065)] + [([(-.01, y, .02), (-.01 + dx, y + dy, .008)], [.011, .007]) for y in (-.065, .065) for dx, dy in ((-.075, 0), (-.06, .045), (-.06, -.045), (.04, 0))], yl, 2)); fe = leaf_mesh('hfe', wh, .36, 1, .22); fe2 = leaf_mesh('hfe2', wh2, .36, 1, .22); pl = []
        for i in range(13): a = -.5 + i / 12 * 1.0; pl.append(((.25, a * .10, .44), rnd.uniform(.22, .29), Euler((1.02 - abs(a) * .3 + (i % 3) * .10, 0, -math.pi / 2 + a * .9)), i % 2))
        for i in range(24): u = i / 23; pl.append(((-.08 + (i % 8) * .032, -.172 - (i // 8) * .006, .40 - (i // 8) * .04), .11, Euler((-.45, .05, -math.pi / 2 - .1)), 1))
        hs = scatter('henf', [fe, fe2], pl); place(h + [hs[i] for i in range(0, len(hs), 2)], p, 1.12, .30); W.put('hen', *h, *hs)

    sky_clouds(W, ONLY, [(70, 130, 1.0, 11), (318, 214, .7, 8), (-104, 210, .9, 3), (506, 110, 1.05, 5)]); edge(W, rnd, ('#6A9F32', '#86B843', '#54882A'))
    W.casts = {'ground': ['barn', 'scarecrow', 'hay', 'hen', 'bed', 'crow'], 'barn': ['door']}
    finish(W, OUT, ONLY, SPP)

if __name__ == '__main__': build()
