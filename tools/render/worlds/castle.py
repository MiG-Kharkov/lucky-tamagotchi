# The ninja castle: a white keep with grey tiled roofs over autumn woods, bamboo, red lanterns, a path of flat stones.  day | dusk | night
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dojo import *

# ---- a Japanese keep, built round (0, 0) with its front towards -y ----
class Keep:
    def __init__(self, W, group, at, turn, scale, night=0.0, tile='#5E6A80', tile2='#454F66'):
        self.W, self.g = W, group; self.e = link(bpy.data.objects.new('keep', None)); self.e.location = at; self.e.rotation_euler = (0, 0, math.radians(turn)); self.e.scale = (scale,) * 3
        self.wall = mat('plaster', srgb('#FFFAF0'), .85, noise_amt=.05, noise_scale=1.5, emit=((1, .97, .93), .10 if not night else .0)); self.tile = mat('tiles', srgb(tile), .42, noise_amt=.25, noise_scale=2.5, color2=srgb(tile2)); self.ridge = mat('ridge', srgb(tile2), .4)
        self.beam = wood('kbeam', srgb('#6B4030'), srgb('#4A2C24'), 'X', .6); self.gold = mat('kgold', srgb('#F0B94A'), .25, metal=1.0); self.dark = mat('kdark', srgb('#3A2F3A'), .5, emit=((1, .66, .28), night) if night else None)
    def put(self, *os_):
        for o in os_: o.parent = self.e; self.W.put(self.g, o)
    def roof(self, name, w, d, z, rise, over, tw, td, flare=.45, step=.36):
        hw, hd, a, b = w / 2 + over, d / 2 + over, tw / 2, td / 2; NS, NT = 22, 8; ribs = []
        def pt(side, s, t):    # side 0 front, 1 right, 2 back, 3 left; s along the eave, t up the slope
            along, out = (hw + (a - hw) * t, hd + (b - hd) * t) if side % 2 == 0 else (hd + (b - hd) * t, hw + (a - hw) * t)
            h = z + rise * (.45 * t + .55 * t * t) + flare * abs(s) ** 3.5 * (1 - t) ** 2; p = (s * along, -out)
            for _ in range(side): p = (-p[1], p[0])
            return Vector((p[0], p[1], h)), along
        vs, fs = [], []
        for side in range(4):
            q0 = len(vs)
            for j in range(NT + 1):
                for i in range(NS + 1): vs.append(tuple(pt(side, i / NS * 2 - 1, j / NT)[0]))
            for j in range(NT):
                for i in range(NS): q = q0 + j * (NS + 1) + i; fs.append((q, q + 1, q + NS + 2, q + NS + 1))
            full = (hw if side % 2 == 0 else hd); n = int(full / step)
            for k in range(-n, n + 1):
                x = k * step; line = []
                for j in range(NT * 2 + 1):
                    t = j / (NT * 2); al = (hw + (a - hw) * t) if side % 2 == 0 else (hd + (b - hd) * t)
                    if abs(x) > al - .02: break
                    line.append(pt(side, x / al, t)[0] + Vector((0, 0, .045)))
                if len(line) > 2: ribs.append((line, .075))
        o = mesh(name, vs, fs, self.tile, False); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .14; so.offset = -1; self.put(o, tubes(name + 'r', ribs, self.tile, 1))
        hips = [([pt(sd, 1, t / 8)[0] + Vector((0, 0, .09)) for t in range(9)], [.13] * 9) for sd in range(4)]; self.put(tubes(name + 'h', hips, self.ridge, 2))
        ends = [lathe(f'{name}e{sd}', [(0, .16), (.12, .1), (.15, 0), (.1, -.1), (0, -.14)], self.gold, 12, pt(sd, 1, 0)[0] + Vector((0, 0, .1))) for sd in range(4)]; self.put(*ends)
        self.put(*[box(f'{name}f{sd}', (0, 0, z + .0), (hw * 1.86, hd * 1.86, .16), self.beam, bevel=.02) for sd in range(1)])
    def storey(self, name, w, d, z, h, wins=4, winsd=3):
        self.put(box(name, (0, 0, z + h / 2), (w, d, h), self.wall, bevel=.04)); self.put(box(name + 'b', (0, 0, z + .16), (w + .12, d + .12, .32), self.beam, bevel=.03), box(name + 'b2', (0, 0, z + h * .84), (w + .08, d + .08, .14), self.beam, bevel=.02))
        wd, br = [], []
        for n, L, side in ((wins, w, 0), (winsd, d, 1), (winsd, d, 3)):
            for i in range(n):
                x = (i - (n - 1) / 2) * L / (n + .15); ww, wh = L / n * .46, h * .40; zc = z + h * .52; off = (d if side == 0 else w) / 2 + .02
                f = lambda u, o_, zz: ((u, -o_, zz) if side == 0 else (o_, u, zz) if side == 1 else (-o_, u, zz)); sz = lambda a_, b_, c_: (a_, b_, c_) if side == 0 else (b_, a_, c_)
                wd.append((f(x, off, zc), sz(ww, .06, wh))); br += [(f(x + k * ww / 4, off + .05, zc), sz(ww * .085, .05, wh)) for k in (-1.0, 0, 1.0)] + [(f(x, off + .05, zc + sg * wh / 2), sz(ww * 1.14, .1, .07)) for sg in (-1, 1)]
        self.put(boxes(name + 'w', wd, self.dark, 0), boxes(name + 'wb', br, self.wall, 0))
    def gable(self, name, x, y, z, w, h, depth, side=0, emblem=True):    # a little roof looking out of a big one
        N = 10; vs, fs, ribs = [], [], []; f = lambda u: h * (1 - abs(u)) ** 1.25 + .1 * abs(u) ** 6
        T = (lambda p: Vector((x + p[0], y + p[1], z + p[2]))) if side == 0 else (lambda p: Vector((x - p[1] * side, y + p[0], z + p[2])))
        for j in (0, 1):
            for i in range(N * 2 + 1): u = i / N - 1; vs.append(tuple(T((u * w / 2, j * depth, f(u)))))
        for i in range(N * 2): fs.append((i, i + 1, i + 2 * N + 2, i + 2 * N + 1))
        o = mesh(name, vs, fs, self.tile, False); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .16; s.offset = 0; self.put(o)
        for i in range(1, N * 2): u = i / N - 1; ribs.append(([T((u * w / 2, 0, f(u) + .1)), T((u * w / 2, depth, f(u) + .1))], .07))
        self.put(tubes(name + 'r', ribs, self.tile, 1), tubes(name + 'e', [([T((u / N * w / 2, -.03, f(u / N) - .02)) for u in range(-N, N + 1)], .11)], self.ridge, 2), tubes(name + 't', [([T((0, -.1, h + .12)), T((0, depth, h + .12))], .14)], self.ridge, 2))
        tri = [tuple(T((u / N * w / 2 * .9, .22, max(-.05, f(u / N) * .9 - .06)))) for u in range(-N, N + 1)]; self.put(mesh(name + 'w', tri + [tuple(T((0, .22, -.1)))], [(i, i + 1, 2 * N + 1) for i in range(2 * N)], self.wall, False))
        if emblem: # Lucky's crest: a golden bunny's head
            for dx, dz, rx, rz in ((0, .30, .17, .15), (-.09, .56, .055, .17), (.09, .56, .055, .17)): b = ball(name + 'm', T((dx * h * .75, .16, dz * h * .75)), (.05, .05, .05), self.gold, 16); b.scale = (rx * h * .75, .05, rz * h * .75) if side == 0 else (.05, rx * h * .75, rz * h * .75); self.put(b)
def stones_mat(name, c1, c2, scale=1.4, gap='#5C5560', depth=.5):
    m = mat(name, c1, .9); t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; L = t.links.new; co, v, d, r, r2, mx, bp = N('ShaderNodeTexCoord'), N('ShaderNodeTexVoronoi'), N('ShaderNodeTexVoronoi'), N('ShaderNodeValToRGB'), N('ShaderNodeValToRGB'), N('ShaderNodeMix'), N('ShaderNodeBump')
    d.feature = 'DISTANCE_TO_EDGE'; mx.data_type = 'RGBA'
    for x in (v, d): x.inputs['Scale'].default_value = scale; x.inputs['Randomness'].default_value = .8; L(co.outputs['Object'], x.inputs['Vector'])
    sp = N('ShaderNodeSeparateColor'); L(v.outputs['Color'], sp.inputs[0]); L(sp.outputs[0], r.inputs[0]); r.color_ramp.elements[0].color = (*c2, 1); r.color_ramp.elements[1].color = (*c1, 1)
    r2.color_ramp.elements[0].position = .0; r2.color_ramp.elements[1].position = .09; L(d.outputs[0], r2.inputs[0]); L(r2.outputs[0], mx.inputs[0]); mx.inputs[6].default_value = (*srgb(gap), 1); L(r.outputs[0], mx.inputs[7]); L(mx.outputs[2], b.inputs['Base Color'])
    bp.inputs['Strength'].default_value = depth; bp.inputs['Distance'].default_value = .12; L(r2.outputs[0], bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal']); return m
def stone_base(name, w0, d0, w1, d1, h, m):   # battered walls, steeper towards the top
    vs, fs, N = [], [], 8
    for j in range(N + 1):
        t = j / N; k = 1 - (1 - t) ** 1.7; w, d = w0 + (w1 - w0) * k, d0 + (d1 - d0) * k; vs += [(-w / 2, -d / 2, t * h), (w / 2, -d / 2, t * h), (w / 2, d / 2, t * h), (-w / 2, d / 2, t * h)]
    for j in range(N):
        for k in range(4): q = j * 4; fs.append((q + k, q + (k + 1) % 4, q + 4 + (k + 1) % 4, q + 4 + k))
    fs.append((N * 4, N * 4 + 1, N * 4 + 2, N * 4 + 3)); return mesh(name, vs, fs, m, False)
def keep(W, group, at, turn, scale, night=0.0, base=4.4):
    K = Keep(W, group, at, turn, scale, night); z = base
    K.put(stone_base('stones', 18, 16, 13.6, 11.6, base, stones_mat('ishi', srgb('#B9B2B0'), srgb('#8E8894'), .95)))
    K.storey('s1', 12.4, 10.4, z, 2.7, 5, 4); K.roof('r1', 12.4, 10.4, z + 2.6, 1.75, 1.35, 9.4, 7.6); K.gable('g1', 0, -6.0, z + 2.9, 5.6, 2.1, 3.0); K.gable('g1r', 7.1, 0, z + 2.9, 4.6, 1.8, 3.0, 1, False); z += 4.1
    K.storey('s2', 9.6, 7.8, z, 2.2, 4, 3); K.roof('r2', 9.6, 7.8, z + 2.1, 1.4, 1.2, 7.0, 5.4); z += 3.35
    K.storey('s3', 7.2, 5.6, z, 2.0, 3, 2); K.roof('r3', 7.2, 5.6, z + 1.9, 1.3, 1.1, 5.0, 3.8); K.gable('g3', 0, -3.55, z + 2.1, 3.4, 1.5, 2.0, 0, False); z += 3.05
    K.storey('s4', 5.2, 4.0, z, 1.9, 3, 2); K.roof('r4', 5.2, 4.0, z + 1.8, 2.0, 1.15, 3.6, .1, .5)
    top = z + 3.85; K.put(cyl('rg', (0, 0, top), .2, 3.9, K.ridge, rot=(0, math.pi / 2, 0)))
    for sg in (-1, 1): K.put(tubes(f'fish{sg}', [([(sg * 1.8, 0, top), (sg * 1.95, 0, top + .5), (sg * 1.75, 0, top + .95), (sg * 1.4, 0, top + 1.25)], [.26, .24, .16, .05]), ([(sg * 1.5, 0, top + 1.1), (sg * 1.65, 0, top + 1.45)], [.08, .03])], K.gold))
    # the gate under the first roof
    K.put(box('gate', (0, -5.25, base + 1.0), (2.2, .2, 2.0), K.beam, bevel=.04), box('gate2', (0, -5.3, base + 2.05), (2.8, .5, .22), K.beam, bevel=.03)); return K

# ---- bamboo: jointed canes with leaves in bunches ----
def bamboo(name, canes, cane_m, leaf_m, seed=1, leaves=46, size=.30):
    # canes: (foot, height, thickness, lean x)
    rnd = random.Random(seed); runs, rings, pl, tw = [], [], [], []
    for f, h, r, lean in canes:
        n = max(4, int(h / .62)); P_ = lambda t: Vector(f) + Vector((lean * t * t + lean * 1.1 * max(0, t - .6) ** 1.5 * 3, .1 * lean * t, h * (t - .10 * max(0, t - .6) ** 2 * 6)))
        for i in range(n): a, b = P_(i / n), P_((i + 1) / n); rr = r * (1 - .92 * (i / n) ** 1.7); runs.append(([a, (a + b) / 2, b], [rr * 1.06, rr * .95, rr * 1.06])); rings.append(([b - Vector((0, 0, .015)), b + Vector((0, 0, .015))], rr * 1.22))
        for _ in range(leaves):
            t = .34 + .66 * rnd.random() ** .7; b = P_(t); d = Vector((rnd.gauss(0, 1), rnd.gauss(0, .7), rnd.uniform(-.1, .5))).normalized(); l = rnd.uniform(.35, 1.1) * (h / 6); e = b + d * l; tw.append(([b, e], [r * .14, .006]))
            for _ in range(6):
                q = (d + Vector((rnd.uniform(-.7, .7), rnd.uniform(-.7, .7), rnd.uniform(-1.3, -.1)))).to_track_quat('Y', 'Z').to_euler(); q.y += rnd.uniform(-1, 1); pl.append((b + (e - b) * rnd.uniform(.45, 1.05), size * rnd.uniform(.7, 1.25), q, 0))
    return [tubes(name + 'c', runs, cane_m, 4), tubes(name + 'j', rings, mat(name + 'j', srgb('#C9D98A'), .5), 3), tubes(name + 't', tw, cane_m, 1)] + scatter(name, [leaf_mesh(name + 'l', leaf_m, .17, 1.0, .22)], pl)
# a paper lantern: ribbed, red, black caps, a golden tassel; hangs from z = 0
def chochin(name, loc, s, paper, black, gold):
    prof = [(0, -.14)] + [(.16, -.14), (.17, -.2)] + [((.17 + .30 * math.sin(math.pi * min(1, max(0, (i + 1) / 22))) ** .62) * (1 + (.0 if i % 2 else .025)), -.2 - i / 20 * .86) for i in range(21)] + [(.17, -1.08)]
    cap = lambda z: [(0, z + .05), (.19, z + .05), (.2, z), (.19, z - .05), (0, z - .05)]
    a = [lathe(name, prof[1:], paper, 40, loc, scale=s), lathe(name + 'c', cap(-.16), black, 32, loc, scale=s), lathe(name + 'd', cap(-1.11), black, 32, loc, scale=s), tubes(name + 'r', [([Vector(loc), Vector(loc) + Vector((0, 0, -.14 * s))], .018 * s)], black)]
    return a + [lathe(name + 't', [(0, -1.16), (.05, -1.18), (.05, -1.24), (.03, -1.27), (.075, -1.62), (0, -1.62)], gold, 16, loc, scale=s)]
# maple leaves in puffs on boughs: the cherry's way with other leaves
def star_leaf(name, m):
    vs, fs = [(0, 0, 0)], []; N = 5
    for i in range(N):
        a = math.pi * (.5 + (i - 2) * .36); l = [.72, .95, 1.1, .95, .72][i]; vs.append((math.cos(a) * l, math.sin(a) * l, -.12)); a2 = a + math.pi * .18; vs.append((math.cos(a2) * .42, math.sin(a2) * .42, .03))
    vs.append((math.cos(math.pi * -.42) * .35, -.12, 0)); vs.append((-.25, -.1, 0)); k = len(vs)
    ring = [k - 2] + list(range(1, k - 2)) + [k - 1]
    for a, b in zip(ring, ring[1:]): fs.append((0, a, b))
    return mesh(name, vs, fs, m)
def maple(name, boughs, bark, m, seed=1, size=.12, twig=(.6, 1.5), per=26, spread=.2):
    rnd = random.Random(seed); runs, pl = [], []
    for pts, r0, r1, n, t0 in boughs:
        L = bez(pts); M = len(L); runs.append((L, [r0 + (r1 - r0) * (i / (M - 1)) ** .75 for i in range(M)]))
        for j in range(n):
            t = t0 + (1 - t0) * (j + rnd.random()) / n; i = min(M - 2, int(t * (M - 1))); d = (Vector((rnd.gauss(0, 1), rnd.gauss(0, .8), rnd.gauss(0, .45) + .1)).normalized() + (L[i + 1] - L[i]).normalized() * .7).normalized(); l = rnd.uniform(*twig); e = L[i] + d * l; runs.append(([L[i], (L[i] + e) / 2 + Vector((0, 0, .05)), e], [r1 * .6, r1 * .4, .006]))
            for k in range(per): u = rnd.uniform(.2, 1.1); pl.append((L[i] + (e - L[i]) * u + Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, .5))) * spread, size * rnd.uniform(.7, 1.3), (rnd.uniform(.3, 1.5), rnd.uniform(-.6, .6), rnd.random() * 6.28), 0))
    return [tubes(name + 'w', runs, bark, 2)] + scatter(name, [star_leaf(name + 'l', m)], pl)

def main():
    OUT, LIGHT, PX, SPP, ONLY = args(); W = World(PX, LIGHT); want = lambda n: not ONLY or n in ONLY; rnd = random.Random(5); H = {'day': 0, 'dusk': 1, 'night': 2}[LIGHT]; night = H == 2
    sky_light(W, *[((1.0, .88, .74), (.48, .70, 1.0), .72), ((1.0, .50, .30), (.45, .36, .70), .8), ((.16, .20, .46), (.05, .08, .24), .9)][H])
    if not night: sun_from(W, *((48, 36, 5.0, (1.0, .87, .66)) if H == 0 else (62, 13, 4.0, (1.0, .52, .26))))
    def hill(x, y): return (noise.noise(Vector((x * .14, y * .12, 3))) * .35 + noise.noise(Vector((x * .5, y * .4, 9))) * .06) * (.12 + sstep(3, 14, y)) + sstep(14, 34, y) * 1.1
    def ground_at(x, y): p = W.G(x, y); p.z = hill(p.x, p.y); return p
    # the way from Lucky to the castle: a curve on the ground, in metres
    way = bez([W.G(200, 800), W.G(200, 660), W.G(214, 560) + Vector((.5, 0, 0)), W.G(286, 508), W.G(330, 486), W.G(300, 468), W.G(262, 458)], 30); wayw = lambda y: 1.35 - .1 * sstep(0, 12, y)
    def off_way(p): return min(((p.x - q.x) ** 2 + (p.y - q.y) ** 2) ** .5 for q in way[::3])

    if want('ground'):
        nx, ny, vs, fs, cl = 170, 170, [], [], []; g1, g2, dirt = srgb('#6B963A'), srgb('#4E7C2E'), srgb('#C9A97A')
        for j in range(ny + 1):
            y = -3.6 + 56 * (j / ny) ** 2.2; half = 5 + (y + 3.6) * .85
            for i in range(nx + 1):
                x = (i / nx * 2 - 1) * half; p = Vector((x, y, hill(x, y))); d = off_way(p) + noise.noise(Vector((x * 1.6, y * 1.6, 0))) * .22; t = 1 - sstep(wayw(y) - .15, wayw(y) + .2, d); vs.append((x, y, p.z - .05 * t)); cl.append(mix(mix(g2, g1, .5 + noise.noise(Vector((x * .5, y * .4, 4)))), dirt, t))
        for j in range(ny):
            for i in range(nx): q = j * (nx + 1) + i; fs.append((q, q + 1, q + nx + 2, q + nx + 1))
        W.put('ground', painted('ground', vs, fs, cl, .95))
        greens = [mat(f'g{i}', srgb(c), .55) for i, c in enumerate(['#6B9E36', '#84B244', '#527F2C', '#AEBB4E'])]; tufts = [tuft_mesh(f't{i}', greens, 30, .055, (.06, .13), .0072, i) for i in range(6)]; pl = []
        for _ in range(16000):
            p = ground_at(rnd.uniform(-215, 615), 436 + 370 * rnd.random() ** .8); d = off_way(p) - wayw(p.y)
            if d < .02 + rnd.random() * .22: continue
            s = rnd.uniform(.75, 1.35) * (1 + .5 * noise.noise(Vector((p.x * .9, p.y * .9, 0)))); pl.append((p - Vector((0, 0, .01)), s * (1 + max(0, 520 - (430 + W.H * W.k / (p.y + W.D))) / 50), (0, 0, rnd.random() * 6.28), rnd.randrange(6)))
        W.put('ground', *scatter('grass', tufts, pl))
        # flat stones on the way, big and calm; a round one is Lucky's
        st = [mat(f'fs{i}', srgb(c), .8, noise_amt=.35, noise_scale=5) for i, c in enumerate(['#A39A96', '#8F8789', '#B0A69C'])]
        def slab(name, p, rx, ry, seed_, m, h=.09):
            r2 = random.Random(seed_); N = 40; k0 = r2.random() * 9; ring = [1 + .13 * noise.noise(Vector((math.cos(i / N * 6.283) * 1.3 + k0, math.sin(i / N * 6.283) * 1.3, k0))) for i in range(N)]; vs2, fs2 = [], []
            for zz, kk in ((-.05, 1.0), (h * .7, 1.0), (h, .94), (h + .008, .6)): vs2 += [(math.cos(i / N * 6.283) * rx * ring[i] * kk, math.sin(i / N * 6.283) * ry * ring[i] * kk, zz) for i in range(N)]
            for q in range(3): fs2 += [(q * N + i, q * N + (i + 1) % N, (q + 1) * N + (i + 1) % N, (q + 1) * N + i) for i in range(N)]
            fs2.append(tuple(3 * N + i for i in range(N))); o = mesh(name, vs2, fs2, m); o.location = p; o.rotation_euler = (0, 0, r2.uniform(-.25, .25)); W.put('ground', o)
        slab('seat', W.G(200, 654), 1.32, 1.1, 3, st[2], .1)
        n = 0; last = -1.9
        for q in way:
            if q.y - last < 1.75 or q.y < 1.0: continue
            last = q.y; n += 1; p = Vector((q.x, q.y, hill(q.x, q.y) - .03)); slab(f'sl{n}', p, rnd.uniform(.82, 1.0), rnd.uniform(.58, .7), n, st[n % 3])
        for sg, x, y in ((-1, 66, 700), (1, 344, 708), (-1, 96, 760), (1, 312, 764)): slab(f'sb{x}', W.G(x, y) - Vector((0, 0, .03)), .42, .34, x, st[x % 3], .07)
        # fallen maple leaves
        mm = petal_mat('mleaf', [srgb(c) for c in ('#D8412A', '#F0702E', '#F6A53A', '#E2553A')], .3, .05); sp = [(ground_at(rnd.uniform(-190, 590), 500 + 272 * rnd.random() ** 1.2) + Vector((0, 0, .1)), rnd.uniform(.05, .085), (rnd.uniform(-.4, .4), rnd.uniform(-.4, .4), rnd.random() * 6.28), 0) for _ in range(150)] + [(ground_at(rnd.gauss(-20, 60), rnd.uniform(505, 720)) + Vector((0, 0, .1)), rnd.uniform(.05, .09), (rnd.uniform(-.4, .4), rnd.uniform(-.4, .4), rnd.random() * 6.28), 0) for _ in range(130)]
        W.put('ground', *scatter('fall', [star_leaf('fl', mm)], [q for q in sp if (q[0] - W.G(200, 650)).length > 1.3]))
        # the lanterns' post: two beams and a cross-arm
        red = mat('lacquer', srgb('#C9362C'), .35, coat=.5); blk = mat('black', srgb('#2B2226'), .4, coat=.3); p = ground_at(66, 548); h = 2.75
        W.put('ground', cyl('po', p + Vector((0, 0, h / 2)), .085, h, blk, r2=.07), box('arm', p + Vector((0, 0, h - .1)), (2.2, .11, .11), blk, bevel=.03), box('cap', p + Vector((0, 0, h + .1)), (2.5, .5, .07), red, bevel=.03), cyl('foot', p + Vector((0, 0, .1)), .15, .22, mat('ft', srgb('#9A938F'), .9), bevel=.03))

    if want('lamp0') or want('lamp1'):
        blk = mat('black', srgb('#2B2226'), .4, coat=.3); gold = mat('gold', srgb('#E9B04A'), .3, metal=1.0); p = ground_at(66, 548); lp = petal_mat('lpaper', [srgb('#E8362E'), srgb('#F0483A')], .35, [.10, .5, .55][H])
        for k, sg in enumerate((-1, 1)): W.put(f'lamp{k}', *chochin(f'lamp{k}', p + Vector((sg * .78, -.02, 2.6 - .1 * k)), .86, lp, blk, gold))
    if H:
        for sg in (-1, 1): l = bpy.data.lights.new('ll', 'POINT'); l.energy = 22 if H == 1 else 55; l.color = (1, .45, .22); l.shadow_soft_size = .35; o = link(bpy.data.objects.new('ll', l)); o.location = ground_at(66, 548) + Vector((sg * .78, -.7, 1.9))
        l = bpy.data.lights.new('kl', 'AREA'); l.energy = 2600 if H == 1 else 3000; l.color = (1, .58, .28); l.size = 8; o = link(bpy.data.objects.new('kl', l)); c = W.G(196, 462); o.location = c + Vector((-4, -13, 1.5)); o.rotation_euler = (c + Vector((0, 0, 11)) - o.location).to_track_quat('-Z', 'Y').to_euler()

    if want('pagoda'):
        c = W.G(190, 463); c.z = hill(c.x, c.y) - .6; keep(W, 'pagoda', c, 27, .93, [0, 2.5, 5][H])
    if want('bamboo'):
        cm = mat('cane', srgb('#6FA53C'), .38, coat=.3, noise_amt=.3, noise_scale=2, color2=srgb('#4C8030')); lm = petal_mat('bleaf', [srgb(c) for c in ('#3F7E2C', '#5E9C38', '#86BC48')], .4, [.02, .02, .008][H]); r3 = random.Random(8); cs = []
        for x, y, h, r in ((352, 520, 6.6, .085), (374, 540, 7.6, .10), (396, 516, 8.2, .10), (418, 548, 7.2, .11), (446, 524, 8.6, .11), (470, 552, 7.6, .12), (500, 520, 8.8, .11), (528, 556, 7.4, .12), (560, 530, 8.4, .12), (596, 556, 7.6, .12), (384, 500, 9.6, .10), (432, 500, 10.0, .11), (484, 498, 10.0, .11), (540, 500, 9.8, .11)): cs.append((ground_at(x, y) - Vector((0, 0, .05)), h, r, r3.uniform(-.7, .5)))
        W.put('bamboo', *bamboo('bam', cs, cm, lm, 4, 38, .34))
    if want('maple'):
        b = ground_at(-62, 556) - Vector((0, 0, .1)); D = b.y + W.D; A = lambda x, y, dd=0: W.at(x, y, D + dd); bark = mat('mbark', srgb('#6E5046'), .9, noise_amt=.4, noise_scale=8); mm = petal_mat('maple', [srgb(c) for c in ('#C9301F', '#E8502A', '#F47C2E', '#F9A93E')], .45, [.09, .08, .015][H])
        W.put('maple', *maple('maple', [([b, A(-56, 490), A(-66, 420), A(-60, 360)], .30, .2, 0, 1), ([A(-64, 410), A(-30, 340), A(6, 288, -.4), A(40, 262, -.8)], .15, .03, 30, .25), ([A(-60, 366), A(-50, 280), A(-20, 200), A(2, 150)], .17, .03, 34, .2), ([A(-62, 380), A(-110, 310), A(-160, 270), A(-220, 250)], .16, .03, 34, .2), ([A(-56, 330), A(-90, 230), A(-100, 160), A(-120, 100)], .15, .03, 34, .2), ([A(-64, 420), A(-120, 390, -.5), A(-180, 370, -.8)], .1, .03, 20, .2)], bark, mm, 2, .115, (.6, 1.6), 30, .2))

    if want('far'):
        a, b = [('#7892CE', '#DCE3F2'), ('#8E78B4', '#F2B6A6'), ('#2C3A7A', '#46569A')][H], [('#7FA58C', '#D3DFD6'), ('#8E7296', '#E2A090'), ('#253468', '#384A86')][H]
        for i, (cs, d, hh, k) in enumerate([(a, 260, 88, 2.6), (b, 150, 17, 3.6)]):
            hf = d * .78 + 10; W.put('far', hills(f'hill{i}', d, lambda x: hh * (.60 + .62 * noise.noise(Vector((x / hf * k + i * 5.1 + 2, i * 3.3, 1))) + .10 * noise.noise(Vector((x / hf * k * 7, i, 4)))), srgb(cs[0]), srgb(cs[1]), hf, [.3, .22, .14][H], rough_=.3, seed=i + 2))
        # the autumn woods round the castle's hill
        cols = [('#D9552E', '#EE7E36', '#F6A443'), ('#E7B23E', '#F0C658', '#F7DA7C'), ('#6E8F4A', '#84A454', '#9CB866'), ('#B93A2C', '#D44F34', '#E56A40')]; ms = [petal_mat(f'wd{i}', [srgb(x) for x in cs], .3, [.14, .08, .02][H]) for i, cs in enumerate(cols)]; pr = [blossoms(f'w{i}', m, 10, .6, 41 + i) for i, m in enumerate(ms)]; pl = []; c = W.G(190, 463)
        for i in range(120):
            x = rnd.uniform(-215, 615); d = rnd.uniform(46, 92); y = d - W.D; p = Vector(((x - 200) * d / W.k, y, sstep(60, 92, d) * 2.0)); r = rnd.uniform(1.5, 2.9) * (d / 60) ** .5; k = rnd.choice([0, 0, 1, 1, 2, 2, 2, 3])
            for _ in range(80): v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized() * rnd.random() ** .3; pl.append((p + Vector((v.x * r * 1.1, v.y * r, r * .8 + v.z * r * .95)), rnd.uniform(.34, .62) * (d / 60) ** .5, (rnd.random() * 6, rnd.random() * 6, 0), k))
        W.put('far', *scatter('woods', pr, pl))
    if want('near'):
        gm = [mat(f'n{i}', srgb(c), .5) for i, c in enumerate(['#6F9A34', '#8CB645', '#567E2C'])]; pr = [tuft_mesh(f'nt{i}', gm, 34, .1, (.2, .42), .013, 40 + i) for i in range(4)]
        W.put('near', *scatter('near', pr, [(W.G(rnd.choice([rnd.uniform(-210, 70), rnd.uniform(330, 610)]), rnd.uniform(778, 812)), rnd.uniform(.45, .85), (0, 0, rnd.random() * 6), rnd.randrange(4)) for _ in range(120)]))
    for k, (x, y, sz, sd) in enumerate([(70, 40, 1.0, 3), (322, -20, .8, 8), (-120, -10, 1.0, 5), (520, 60, 1.0, 11)]):
        if want(f'cloud{k}'): W.put(f'cloud{k}', bright_cloud(f'cloud{k}', W.at(x, y, 14), sz * 1.5, sd, *[((1, .97, .96), 1.0), ((1, .66, .54), .5), ((.30, .34, .62), .02)][H]))
    W.casts = {'ground': ['bamboo', 'maple', 'lamp0', 'lamp1', 'pagoda'], 'far': ['pagoda'], 'bamboo': [], 'pagoda': []}
    render(W, OUT, ONLY, SPP)
if __name__ == '__main__': main()
