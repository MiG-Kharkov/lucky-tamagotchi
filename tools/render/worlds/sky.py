# The sky islands: Lucky's grassy island above a sea of clouds. A little island pours its waterfall into the clouds, a
# rainbow runs down from it as a slide, a striped balloon is tied to a post, two cloud sheep float over the grass.
#   day | dusk | night (the balloon glows, a window is lit on the far island)
#   Blender -b -P worlds/sky.py -- <out> <light> [px] [spp] [layers,…]
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from world import *
a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = int(a[3]) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
W = World(PX, LIGHT); night, dusk = LIGHT == 'night', LIGHT == 'dusk'; rnd = random.Random(9)
want = lambda *n: not ONLY or any(x in ONLY for x in n)

# ---- helpers ----
def nodes(m): t = m.node_tree; return t, t.nodes['Principled BSDF']
def bump(m, scale, strength, dist=.03, detail=5, stretch=(1, 1, 1)):
    t, b = nodes(m); co = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = strength; u.inputs['Distance'].default_value = dist
    t.links.new(co.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs['Vector']); t.links.new(n.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal']); return m
def empty(name, loc, s=1.0, rot=(0, 0, 0)): e = link(bpy.data.objects.new(name, None)); e.location = loc; e.scale = (s,) * 3; e.rotation_euler = rot; return e
def under(e, objs):
    for o in objs:
        if o.parent is None: o.parent = e
    return objs
def softcloud(name, loc, size, seed, density=9.0, flat=.62, glow=1.0):   # the kit's cloud with its own light inside: sunny at the top, blue underneath
    o = cloud(name, loc, size, seed, flat, density); lo, hi, st = {'day': ((.30, .56, 1), (1, .97, .93), .19), 'dusk': ((.62, .30, .72), (1, .66, .56), .15), 'night': ((.08, .14, .46), (.34, .46, .95), .07)}[LIGHT]
    t = o.data.materials[0].node_tree; v = next(q for q in t.nodes if q.type == 'PRINCIPLED_VOLUME'); d = v.inputs['Density'].links[0].from_socket; g = t.nodes.new('ShaderNodeMath'); g.operation = 'MULTIPLY'; g.inputs[1].default_value = st * glow
    co = t.nodes.new('ShaderNodeTexCoord'); se = t.nodes.new('ShaderNodeSeparateXYZ'); mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -.10; mr.inputs['From Max'].default_value = .62; mr.interpolation_type = 'SMOOTHSTEP'; rp = t.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (*lo, 1); rp.color_ramp.elements[1].color = (*hi, 1)
    for a_, b_ in ((co.outputs['Object'], se.inputs[0]), (se.outputs['Z'], mr.inputs['Value']), (mr.outputs[0], rp.inputs[0]), (rp.outputs[0], v.inputs['Emission Color']), (d, g.inputs[0]), (g.outputs[0], v.inputs['Emission Strength'])): t.links.new(a_, b_)
    return o
GREENS = ['#6DB83C', '#8BCB4E', '#55A236', '#A9D860']
greens = [mat(f'g{i}', srgb(c), .6) for i, c in enumerate(GREENS)]
def rock(name, c='#B58E72', c2='#7E5D50'):
    m = mat(name, srgb(c), .95, noise_amt=.4, noise_scale=1.6, color2=srgb(c2)); return bump(m, 3.2, 1.0, .12, 8, (1, 1, 2.2))

# ---- a floating island, one unit wide each way; its top may lean towards us ----
def isle(name, seed, depth=1.15, n_tuft=700, tuft=.16):
    r_ = random.Random(seed); nz = lambda x, y, z: noise.noise(Vector((x, y, z + seed * 3.1)))
    edge = lambda an: 1 + .16 * nz(math.cos(an) * 1.3, math.sin(an) * 1.3, 0) + .06 * nz(math.cos(an) * 4, math.sin(an) * 4, 3)
    seg, vs, fs = 96, [], []
    for k in range(13):   # the top, a soft dome
        u = k / 12
        for i in range(seg): an = i / seg * 6.2832; q = u * edge(an); x, y = q * math.cos(an), q * math.sin(an); vs.append((x, y, .10 * (1 - u ** 3) + .04 * nz(x * 2, y * 2, 5) * (1 - u) - (.03 if u == 1 else 0)))
    for k in range(12):
        for i in range(seg): j = (i + 1) % seg; fs.append((k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i))
    top = mesh(name + 't', vs, fs, mat(name + 'soil', srgb('#5C9A34'), .95, noise_amt=.35, noise_scale=3)); vs, fs = [], []; R_ = 30
    for k in range(R_ + 1):   # the rock below, hanging like a root
        t = k / R_
        for i in range(seg):
            an = i / seg * 6.2832; c, s = math.cos(an), math.sin(an); q = edge(an) * (1.0 - t ** 1.35) ** .82 * (1 + .30 * nz(c * 2.2, s * 2.2, t * 2.2) * min(1, t * 5)) * (.97 if k == 0 else 1); q = max(.0, q) * (1 - .10 * abs(math.sin(t * 15 + 2 * nz(c, s, 8))) * min(1, t * 4))
            vs.append((q * c, q * s, -.03 - depth * t * (1 + .28 * nz(c * 1.6, s * 1.6, 9))))
    for k in range(R_):
        for i in range(seg): j = (i + 1) % seg; fs.append((k * seg + i, (k + 1) * seg + i, (k + 1) * seg + j, k * seg + j))
    body = mesh(name + 'r', vs, fs, rock(name + 'rock')); pr = [tuft_mesh(f'{name}tf{i}', greens, 24, .06, (.08, .17), .011, 30 + i) for i in range(4)]; pl = []
    for i in range(n_tuft):
        an = r_.random() * 6.283; u = r_.random() ** .45; q = u * edge(an); rim = u > .9; pl.append(((q * math.cos(an), q * math.sin(an), .10 * (1 - u ** 3) - .01 - (.02 if rim else 0)), tuft / .16 * r_.uniform(.7, 1.3), (r_.uniform(.5, 1.2) * -math.sin(an) if rim else 0, r_.uniform(.5, 1.2) * math.cos(an) if rim else 0, r_.random() * 6 if not rim else 0), r_.randrange(4)))
    return [top, body] + scatter(name + 'g', pr, pl)

# ---- the sea of clouds ----
if want('far'):
    k = 0
    for d, n, z, s0, sp in [(300, 9, -9, 26, .55), (150, 8, -8, 17, .6), (80, 7, -7.2, 11, .7), (46, 6, -5.6, 7.2, .8)]:
        half = 440 * d / W.k
        for i in range(n):
            x = (-1 + (i + .5 + rnd.uniform(-.25, .25)) * 2 / n) * half; s = s0 * rnd.uniform(.85, 1.3); W.put('far', softcloud(f'sea{k}', Vector((x, d - W.D + rnd.uniform(-.1, .1) * d, z + rnd.uniform(-.3, .5) * s0 * .12)), s, 20 + k, 18, .8, 1.1)); k += 1

# ---- islands far off, one with a cottage ----
def place(e_at, d): return W.at(*e_at, d)
if want('isle0'):
    e = empty('i0', W.at(214, 344, 40), 2.35, (.20, 0, .4)); tr = [mat(f'tr{i}', srgb(c), 1, noise_amt=.35, noise_scale=3) for i, c in enumerate(['#6FAE58', '#8CC46A'])]
    ws = mat('ws', (.95, .92, .86), .9); rf = mat('rf', srgb('#D8644E'), .85, noise_amt=.2); lit = mat('lit', (1, .8, .4), .5, emit=((1, .66, .26), 9 if night else 5 if dusk else .3))
    ob = isle('a', 3, 1.2, 500, .11) + [far_tree('at0', (-.52, .1, .16), .27, tr[0], 3, 1.2), far_tree('at1', (-.28, .3, .16), .20, tr[1], 4, 1.1), far_tree('at2', (.62, .15, .12), .16, tr[1], 5, 1.0), cyl('atk', (-.52, .1, .15), .035, .22, mat('tk', srgb('#7A5A44'), .9), seg=10, bevel=0)]
    ho = [box('hs', (.18, -.05, .21), (.42, .30, .26), ws, bevel=.01), box('wi', (.09, -.205, .23), (.085, .02, .10), lit, bevel=0), box('do', (.27, -.205, .18), (.09, .02, .19), mat('do', srgb('#5E7FB8'), .7), bevel=0), box('ch', (.31, .02, .52), (.06, .06, .16), ws, bevel=0)]
    vs = [(-.05, -.24, .33), (.41, -.24, .33), (.41, .14, .33), (-.05, .14, .33), (-.03, -.05, .54), (.39, -.05, .54)]; ho.append(mesh('roof', vs, [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4), (0, 3, 2, 1)], rf, False)); W.put('isle0', *under(e, ob + ho))
if want('isle1'):
    e = empty('i1', W.at(292, 398, 62), 1.9, (.16, 0, 1)); tr = mat('trb', srgb('#7DBA66'), 1, noise_amt=.35, noise_scale=3); W.put('isle1', *under(e, isle('b', 8, 1.0, 260, .12) + [far_tree('bt0', (-.2, 0, .16), .34, tr, 9, 1.2), far_tree('bt1', (.3, .1, .14), .24, tr, 10, 1.0)]))
if want('isle2'):
    e = empty('i2', W.at(516, 300, 34), 2.9, (.20, 0, 2)); tr = mat('trc', srgb('#6FAE58'), 1, noise_amt=.35, noise_scale=3); W.put('isle2', *under(e, isle('c', 14, 1.25, 600, .11) + [far_tree('ct0', (-.35, .1, .16), .3, tr, 19, 1.3), far_tree('ct1', (.05, .25, .16), .22, tr, 20, 1.0), far_tree('ct2', (.5, 0, .14), .18, tr, 21, 1.1)]))

# ---- Lucky's island ----
A, B_, YC, EX = 7.3, 12.6, -1.0, 2.6
def rim(x, y): return (abs(x / A) ** EX + abs(max(0, y - YC) / B_) ** EX) ** (1 / EX)   # 1 at the edge
def height(x, y):
    q = rim(x, y) + .05 * noise.noise(Vector((x * .5, y * .5, 2))); f = sstep(1.5, 8, y + 1); return noise.noise(Vector((x * .2, y * .17, 6))) * .34 * f + noise.noise(Vector((x * .6, y * .5, 2))) * .05 - 2.6 * max(0, q - .93) ** 1.2 - 60 * max(0, q - 1.02)
if want('ground'):
    vs, fs, nx, ny = [], [], 170, 170
    for j in range(ny + 1):
        y = -3.4 + 16.4 * (j / ny) ** 1.5
        for i in range(nx + 1): x = (i / nx * 2 - 1) * 8.4; vs.append((x, y, height(x, y)))
    for j in range(ny):
        for i in range(nx):
            q = j * (nx + 1) + i
            if min(vs[q][2], vs[q + nx + 2][2]) > -5: fs.append((q, q + 1, q + nx + 2, q + nx + 1))
    W.put('ground', mesh('land', vs, fs, mat('soil', srgb('#4F8A2E'), .95, noise_amt=.4, noise_scale=1.2, color2=srgb('#3A6A26'))))
    tufts = [tuft_mesh(f't{i}', greens, 30, .055, (.07, .15), .0072, i) for i in range(6)]; pl = []
    while len(pl) < 13500:
        x, y = rnd.uniform(-215, 615), 488 + 320 * rnd.random() ** .85; p = W.G(x, y)
        q = rim(p.x, p.y)
        if q > 1.0: continue
        p.z = height(p.x, p.y) - .01; s = rnd.uniform(.75, 1.35) * (1 + .5 * noise.noise(Vector((p.x * .9, p.y * .9, 0)))) * (1 + max(0, 560 - y) / 90) * (1.25 if q > .92 else 1)
        if abs(x - 200) < 118 and 596 < y < 690: s *= .55
        pl.append((p, s, (0, 0, rnd.random() * 6.28), rnd.randrange(6)))
    W.put('ground', *scatter('grass', tufts, pl))
    cen = mat('cen', srgb('#FFC928'), .5); prot = []
    for i, c in enumerate(['#FFFFFF', '#FFE34D', '#FF8FBC', '#BFD9FF']):
        pm = mat(f'pet{i}', srgb(c), .5, sub=.2); vs, fs = [], []
        for k in range(7):
            an = k / 7 * 6.283; ca, sa = math.cos(an), math.sin(an); q = len(vs)
            for u, wv in ((.12, .10), (.62, .24), (1.0, .10)): vs += [(ca * u - sa * wv, sa * u + ca * wv, .12 * u), (ca * u + sa * wv, sa * u - ca * wv, .12 * u)]
            fs += [(q, q + 1, q + 3, q + 2), (q + 2, q + 3, q + 5, q + 4)]
        f = mesh(f'fl{i}', vs, fs, pm); q = ball(f'c{i}', (0, 0, .1), (.2, .2, .12), cen, 12); bpy.ops.object.select_all(action='DESELECT'); f.select_set(True); q.select_set(True); bpy.context.view_layer.objects.active = f; bpy.ops.object.join(); prot.append(f)
    pl = []
    for _ in range(520):
        x, y = rnd.uniform(-205, 605), 500 + 290 * rnd.random(); p = W.G(x, y)
        if abs(x - 200) < 122 and 560 < y < 705 or rim(p.x, p.y) > .95 or noise.noise(Vector((x * .012, y * .02, 4))) < -.05: continue
        p.z = height(p.x, p.y) + rnd.uniform(.08, .14); pl.append((p, rnd.uniform(.024, .044) * (1 + max(0, 560 - y) / 90), (rnd.uniform(.3, .9), rnd.uniform(-.3, .3), rnd.random() * .8), rnd.choice([0, 0, 0, 1, 1, 2, 3])))
    W.put('ground', *scatter('daisy', prot, pl))
    lp = leaf_mesh('clv', mat('clover', srgb('#4F9A46'), .6), .9, 1, .1); pl = []
    for _ in range(24):
        cx, cy = rnd.uniform(-190, 590), rnd.uniform(580, 770)
        for _ in range(44):
            p = W.G(cx + rnd.gauss(0, 14), cy + rnd.gauss(0, 7)); p.z = height(p.x, p.y) + rnd.uniform(.05, .1)
            for k in range(3): pl.append((p, .028, (rnd.uniform(-.2, .3), 0, k * 2.094 + rnd.random() * .3), 0))
    W.put('ground', *scatter('clover', [lp], pl))
    # the post for the balloon's rope, a few white stones at the edge
    p = W.G(372, 524); p.z = height(p.x, p.y); u = W.unit(524); wd = bump(mat('post', srgb('#A8744C'), .85, noise_amt=.35, noise_scale=9), 9, .6, .02, 5, (3, 3, .5)); W.put('ground', cyl('post', p + Vector((0, 0, 15 * u)), 5.6 * u, 34 * u, wd, seg=20), ball('pcap', p + Vector((0, 0, 32 * u)), (6.6 * u, 6.6 * u, 2.6 * u), wd, 20), tube('wind', [p + Vector((6.3 * u * math.cos(q), 6.3 * u * math.sin(q), (23 + q * .5) * u)) for q in [i * .5 for i in range(38)]], .9 * u, mat('rope', srgb('#D9B98C'), .9)))
    st = [mat(f'st{i}', srgb(c), .95, noise_amt=.3, noise_scale=6) for i, c in enumerate(['#C9C6C0', '#AFAAA4'])]
    for k, (x, y, r) in enumerate([(-96, 548, .26), (-70, 556, .16), (478, 556, .28), (510, 552, .17), (236, 514, .16), (118, 518, .20)]): q = W.G(x, y); o = ball(f'sto{k}', (q.x, q.y, height(q.x, q.y) + r * .3), (r * 1.3, r, r * .75), st[k % 2], 16); o.rotation_euler = (0, 0, k); W.put('ground', o)

# ---- the little island with the waterfall ----
FD = 12.0; fu = FD / W.k; F = lambda x, y, dd=0.0: W.at(x, y, FD + dd)
if want('falls'):
    e = empty('fe', F(64, 344), 1.0, (.30, .03, 0)); e.scale = (66 * fu, 50 * fu, 66 * fu); ob = isle('f', 21, 1.36, 900, .125)
    bk = bump(mat('fbk', srgb('#8A6248'), .95, noise_amt=.4, noise_scale=8), 8, .8); lv = [mat(f'flv{i}', srgb(c), .6, sub=.1) for i, c in enumerate(['#5DAE4A', '#7CC75A', '#469A44', '#9ADB6E'])]
    W.put('falls', *under(e, ob)); t0 = F(84, 338); q = lambda x, y, dd=0: F(x, y, dd)
    W.put('falls', tube('ft', [q(88, 338), q(86, 318), q(92, 300), q(90, 286)], [4.2 * fu, 3.0 * fu, 2.4 * fu, 1.4 * fu], bk), tube('ft2', [q(88, 312), q(76, 300), q(68, 294)], [2.0 * fu, 1.5 * fu, .8 * fu], bk), *crown('fc', F(90, 282), [((-16 * fu, 0, 6 * fu), 17 * fu), ((4 * fu, 0, 16 * fu), 20 * fu), ((18 * fu, 0, 2 * fu), 16 * fu), ((-2 * fu, -.1, -4 * fu), 15 * fu), ((-26 * fu, 0, -8 * fu), 10 * fu)], lv, n=5200, size=.065, seed=4, droop=.4))
    iv = leaf_mesh('fiv', lv[1], .8, 1, .2); pl = []
    for x, y, l in [(50, 358, 46), (71, 360, 62), (60, 360, 30), (126, 354, 26)]:   # ivy hanging over the edge, close to the rock
        for k in range(int(l / 1.8)):
            yy = y + k * 1.8; xx = x + 1.8 * math.sin(k * .5 + x); t_ = max(0, (yy - 350) / 90); q = .97 * max(.05, 1 - t_ ** 1.35) ** .82; pl.append((F(xx, yy, -math.sqrt(max(.01, q * q - ((xx - 64) / 66) ** 2)) - .06), .10 * rnd.uniform(.7, 1.15) * (1 - .4 * k * 1.8 / l), (rnd.uniform(1.8, 2.6), rnd.uniform(-.6, .6), rnd.uniform(-1, 1) + (1.4 if k % 2 else -1.4)), 0))
    W.put('falls', *scatter('fivy', [iv], pl))
def curtain(name, path, m):   # a sheet of water along a path of (x, y, width, how near), folded into strands
    vs, fs, N, M = [], [], 60, 90
    for j in range(M + 1):
        t = j / M * (len(path) - 1); i0 = min(int(t), len(path) - 2); f = t - i0; P = [path[max(0, min(len(path) - 1, i0 + q))] for q in (-1, 0, 1, 2)]
        x, y, w, dd = [.5 * (2 * b_ + (c_ - a_) * f + (2 * a_ - 5 * b_ + 4 * c_ - d_) * f * f + (3 * b_ - a_ - 3 * c_ + d_) * f ** 3) for a_, b_, c_, d_ in zip(*P)]; tt = j / M
        for i in range(N + 1): s = i / N; vs.append(F(x + (s - .5) * w + .8 * math.sin(tt * 6 + s * 3), y, dd - min(1, w / 20) * (.08 * math.sin(s * math.pi) + .05 * noise.noise(Vector((s * 9, tt * 1.4, 1))) + .02 * noise.noise(Vector((s * 24, tt * 3, 4))))))
    for j in range(M):
        for i in range(N): q = j * (N + 1) + i; fs.append((q, q + 1, q + N + 2, q + N + 1))
    return mesh(name, vs, fs, m)
if want('water'):
    wa = mat('water', srgb('#8FD6FF'), .12, coat=.6, emit=(srgb('#8CD2FF'), .10 if not night else .12)); t, b = nodes(wa); co = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (14, 6, .8); n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.4; n.inputs['Detail'].default_value = 4; r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .40; r.color_ramp.elements[1].position = .62; r.color_ramp.elements[0].color = (*srgb('#5BB8F2'), 1); r.color_ramp.elements[1].color = (.95, .99, 1, 1)
    t.links.new(co.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs['Vector']); t.links.new(n.outputs['Fac'], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
    # it wells up on the grass, bends over the edge and falls
    W.put('water', curtain('wf', [(60, 337, 3, -.25), (49, 341, 8, -.42), (36, 346, 15, -.62), (26, 351, 21, -.84), (22, 358, 24, -.97), (21.5, 390, 25, -1.0), (21, 440, 27, -1.0), (20.5, 492, 30, -1.0)], wa))
if want('mist'):
    for k, (x, y, s, sd) in enumerate([(22, 490, .62, 31), (48, 494, .46, 32), (-4, 496, .46, 33), (14, 484, .38, 34)]): W.put('mist', softcloud(f'mi{k}', F(x, y, -1.25 - .1 * k), s, sd, 10, .7))

# ---- the rainbow slide: seven glassy ribbons side by side (js/worlds/sky.js draws the same lines) ----
BOW = ['#FF3B45', '#FF8A1F', '#FFD226', '#2FC46A', '#22AEF5', '#2E5DF5', '#8A4DF5']
def bez(t): P = [(98, 356), (100, 440), (80, 540), (20, 622)]; s = 1 - t; w = (s ** 3, 3 * s * s * t, 3 * s * t * t, t ** 3); return sum(a * p[0] for a, p in zip(w, P)), sum(a * p[1] for a, p in zip(w, P))
def lane(i, t): x, y = bez(t); x2, y2 = bez(min(1, t + .01)); x1, y1 = bez(max(0, t - .01)); dx, dy = x2 - x1, y2 - y1; l = math.hypot(dx, dy); g = (3 - i) * (3.7 + 3.6 * t); return x + dy / l * g, y - dx / l * g
if want('slide'):
    for i, c in enumerate(BOW):
        pts, rd = [], []
        for k in range(41): t = k / 40; x, y = lane(i, t); dd = FD - .4 + (6.9 - FD + .4) * t ** .8; pts.append(W.at(x, y, dd)); rd.append((3.7 + 3.6 * t) * .56 * dd / W.k)
        W.put('slide', tube(f'bow{i}', pts, rd, mat(f'bow{i}', srgb(c), .12, sub=.35, coat=1, emit=(srgb(c), .12 if not night else .35)), 12))
    W.put('slide', *[softcloud(f'top{k}', F(x, y, -.75), s, sd, 14) for k, (x, y, s, sd) in enumerate([(98, 354, .42, 41), (108, 360, .28, 42)])])
if want('foot'): W.put('foot', *[softcloud(f'foot{k}', W.at(x, y, 6.6 - .1 * k), s, sd, 15) for k, (x, y, s, sd) in enumerate([(16, 634, .50, 51), (44, 640, .32, 52), (-12, 642, .34, 53)])])

# ---- the balloon ----
BX, BYc = 344, 300; L_ = lambda x, y, dd=0.0: W.at(x, y, FD + dd)
if want('balloon'):
    c = L_(BX, BYc); R_ = 56 * fu; G = 12; seg = G * 8; cols = ['#F2456E', '#FFF3DC', '#FFC63A', '#FFF3DC', '#3FA4EE', '#FFF3DC']; gl = 1.25 if night else .35 if dusk else .03
    ms = [mat(f'silk{i}', srgb(x), .55, sub=.12, coat=.12, emit=(mix(srgb(x), (1, .6, .2), .25), gl)) for i, x in enumerate(cols)]
    prof = [(.16, -1.34), (.19, -1.28), (.30, -1.12), (.50, -.86), (.72, -.54), (.90, -.20), (.99, .14), (1.0, .42), (.93, .70), (.76, .93), (.50, 1.09), (.22, 1.16), (.02, 1.175)]; vs, fs, mi = [], [], []
    fine = []
    for k in range(len(prof) - 1):
        for s in range(4): t = s / 4; fine.append((prof[k][0] + (prof[k + 1][0] - prof[k][0]) * t, prof[k][1] + (prof[k + 1][1] - prof[k][1]) * t))
    fine.append(prof[-1])
    for r_, z in fine:
        for i in range(seg): an = i / seg * 6.2832; q = r_ * (.955 + .06 * abs(math.sin(an * G / 2)) ** .7); vs.append((q * math.cos(an), q * math.sin(an), z))
    for k in range(len(fine) - 1):
        for i in range(seg): j = (i + 1) % seg; fs.append((k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i)); mi.append((i // 8) % 6)
    o = mesh('envelope', vs, fs, None); [o.data.materials.append(m) for m in ms]; o.data.polygons.foreach_set('material_index', mi); s_ = o.modifiers.new('s', 'SMOOTH'); s_.iterations = 3; o.location = c; o.scale = (R_,) * 3; o.rotation_euler = (0, 0, .22); W.put('balloon', o)
    bnd = mat('band', srgb('#D42F5C'), .6); W.put('balloon', cyl('collar', c + Vector((0, 0, -1.34 * R_)), .20 * R_, .07 * R_, bnd, seg=32)); ro = mat('ro', srgb('#D9B98C'), .9)
    b0 = L_(BX, 394); w_, h_, d_ = 32 * fu, 20 * fu, 24 * fu; wk = mat('wicker', srgb('#C98E52'), .8, noise_amt=.35, noise_scale=20); t, b = nodes(wk); wv = t.nodes.new('ShaderNodeTexWave'); wv.bands_direction = 'Z'; wv.inputs['Scale'].default_value = 14; ch = t.nodes.new('ShaderNodeTexChecker'); ch.inputs['Scale'].default_value = 26; co = t.nodes.new('ShaderNodeTexCoord'); u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .8; u.inputs['Distance'].default_value = .02; t.links.new(co.outputs['Object'], ch.inputs['Vector']); t.links.new(ch.outputs['Fac'], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal'])
    W.put('balloon', box('basket', b0, (w_, d_, h_), wk, bevel=.05), box('brim', b0 + Vector((0, 0, h_ / 2)), (w_ * 1.08, d_ * 1.1, 3.6 * fu), mat('leather', srgb('#8A5636'), .6), bevel=.03), cyl('burn', L_(BX, 378), 3 * fu, 4 * fu, mat('steel', srgb('#9AA0B0'), .3, metal=.9), seg=16))
    for sx in (-1, 1):
        for sy in (-1, 1): W.put('balloon', tube(f'rp{sx}{sy}', [b0 + Vector((sx * w_ * .46, sy * d_ * .42, h_ * .5)), c + Vector((sx * .17 * R_, sy * .12 * R_, -1.33 * R_))], .55 * fu, ro))
def bag(group, x, y):
    p = L_(x, y, -.28); m = mat(group + 'sack', srgb('#CDA97C'), .9, noise_amt=.25, noise_scale=12); W.put(group, ball(group + 'b', p, (6.4 * fu, 5.6 * fu, 8.0 * fu), m, 24), cyl(group + 'n', p + Vector((0, 0, 8.4 * fu)), 2.4 * fu, 3.4 * fu, m, r2=4 * fu, seg=14, bevel=0), tube(group + 'r', [p + Vector((2.7 * fu * math.cos(q), 2.7 * fu * math.sin(q), 7.4 * fu)) for q in [i / 12 * 6.2832 for i in range(13)]], .7 * fu, mat(group + 'tie', srgb('#7C5636'), .8)))
if want('bag'): bag('bag', 327, 399)
if want('balloon'): bag('balloon', 361, 399)

# ---- the cloud sheep, facing left ----
def sheep(group, x, y, w, seed):   # its middle and width in the drawing's units
    dd = W.H * W.k / (y + w * .34 - W.h); u = dd / W.k * w / 100; e = empty(group, W.at(x, y, dd), 1); e.scale = (u,) * 3; e.rotation_euler = (.05, 0, .30); r_ = random.Random(seed); bs = [((2, 0, 0), (30, 22, 19))]
    for i in range(34):   # the fleece: curls all over the cloud
        q = r_.random() * 6.283; z = r_.uniform(-.75, 1); s = math.sqrt(1 - z * z); r = r_.uniform(7.5, 11.5); bs.append(((2 + 28 * s * math.cos(q), 19 * s * math.sin(q), 2 + 17 * z), (r, r, r)))
    bs += [((-20, -4, 21), (8, 8, 8)), ((-27, -3, 19), (6.5, 7, 6.5)), ((-14, -5, 24), (6.5, 6.5, 6.5))]   # the curl on its brow
    o = blob(group + 'f', [((p[0] / 50, p[1] / 50, p[2] / 50), tuple(q / 50 for q in r)) for p, r in bs], res=.028, thr=.8); o.scale = (50,) * 3; m = mat(group + 'wool', (.97, .97, 1.0), 1, sub=.5, emit=({'day': (.75, .85, 1), 'dusk': (1, .72, .76), 'night': (.35, .45, .9)}[LIGHT], .10)); nodes(m)[1].inputs['Subsurface Radius'].default_value = (.9, .95, 1); nodes(m)[1].inputs['Subsurface Scale'].default_value = .1; bump(m, 3.2, .7, .10, 6)
    o.data.materials.append(m); fc = mat(group + 'face', srgb('#8E9CC4'), .75, sub=.15); dk = mat(group + 'leg', srgb('#6C7AA6'), .8); blk = mat(group + 'eye', (.012, .012, .03), .06, coat=1); wh = mat(group + 'wh', (1, 1, 1), .3, emit=((1, 1, 1), 1)); pk = mat(group + 'pk', srgb('#FF9DBB'), .9)
    parts = [o]; head = ball(group + 'h', (-32, -10, 3), (12, 11, 14.5), fc, 36); head.rotation_euler = (0, .18, 0); parts.append(head)
    mz = ball(group + 'm', (-36, -16, -3.5), (8, 7, 6.5), mat(group + 'mz', srgb('#A9B6D8'), .8, sub=.15), 24); parts.append(mz)
    for s, ex in ((-1, -40.6), (1, -30.0)): parts += [ball(f'{group}e{s}', (ex, -19.2 if s > 0 else -16.8, 5.4), (2.9, 2.0, 3.5), blk, 20), ball(f'{group}g{s}', (ex - .8, -21.0 if s > 0 else -18.6, 7.0), .95, wh, 10)]
    for s, ex, ey in ((-1, -44, -6), (1, -20.5, -13)): er = ball(f'{group}a{s}', (ex, ey, 7.5), (7.5, 3, 3.8), fc, 20); er.rotation_euler = (0, s * .5, 0); parts.append(er)
    parts += [ball(group + 'n', (-39.5, -22, -2.2), (2.2, 1.4, 1.5), dk, 14), ball(group + 'c', (-27, -19.6, -1.6), (2.6, 1.2, 1.9), pk, 14)]
    for lx, ly in ((-15, -9), (-6, 8), (14, -9), (21, 8)): parts.append(cyl(f'{group}l{lx}', (lx, ly, -25), 3.1, 17, dk, r2=3.6, seg=16, bevel=1.0))
    for p in parts: p.parent = e
    W.put(group, *parts)
SHEEP = {'sheep1': (346, 548, 104, 5), 'sheep2': (366, 634, 80, 6)}
for g_, s_ in SHEEP.items():
    if want(g_, 'ground'): sheep(g_, *s_)

# ---- clouds that drift and answer ----
for k, (x, y, sz, sd) in enumerate([(168, 132, .95, 3), (-96, 176, .9, 5), (500, 88, 1.1, 11), (300, 196, .6, 8)]):
    if want(f'cloud{k}'): W.put(f'cloud{k}', softcloud(f'cloud{k}', W.at(x, y, 14), sz * 1.5, sd))

# ---- grass right at the glass, and wisps of cloud at the corners ----
if want('near'):
    gm = [mat(f'n{i}', srgb(c), .55) for i, c in enumerate(['#5C9A30', '#79B441', '#48862A'])]; pr = [tuft_mesh(f'nt{i}', gm, 34, .1, (.22, .46), .013, 40 + i) for i in range(4)]; pl = []
    for _ in range(150): x = rnd.choice([rnd.uniform(-210, 40), rnd.uniform(360, 610), rnd.uniform(-210, 610)]); pl.append((W.G(x, rnd.uniform(775, 815)), rnd.uniform(.45, .85) * (.5 if 60 < x < 340 else 1), (0, 0, rnd.random() * 6), rnd.randrange(4)))
    W.put('near', *scatter('near', pr, pl))
W.casts = {'ground': ['sheep1', 'sheep2']}
W.render(OUT, ONLY, SPP)
