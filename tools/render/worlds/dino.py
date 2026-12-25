# Dino valley: a friendly volcano over a green valley, a long-necked dinosaur, an egg in a nest, a rock with fossils.
#   Blender -b -P worlds/dino.py -- <out> <day|dusk|night> [px] [spp] [layers,…]
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from space_kit import *
a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = min(48, int(a[3])) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
W = World(PX, LIGHT); rnd = random.Random(31); LAVA = dict(day=.95, dusk=3.4, night=4.2)[LIGHT]
want = lambda n: not ONLY or n in ONLY
if LIGHT == 'day': bpy.data.objects['sun'].data.color = (1.0, .86, .64)
black = mat('black', srgb('#1D1820'), .12, coat=1); spark = mat('spark', (0, 0, 0), .5, emit=((1, 1, 1), 2.0 if LIGHT != 'night' else 1.0))

# the mud patch with the giant's footprints, in the drawing's units
PRINTS = [(150, 683, 80), (206, 671, 96), (264, 682, 84)]
def mud(x, y): return math.hypot((x - 206) / 122, (y - 678) / 21) + .16 * noise.noise(Vector((x * .035, y * .09, 2)))
pr = [(W.G(x, y), math.radians(r)) for x, y, r in PRINTS]
def inprint(p, r, x, y):   # 0 in the middle of a print, 1 at its edge
    dx, dy = x - p.x, (y - p.y) * .92; c, s = math.cos(r), math.sin(r); u, v = (dx * s - dy * c) / .0108, (dx * c + dy * s) / .0108   # v runs along the foot, towards the toes
    return min([math.hypot(u / 11, (v + 7) / 9)] + [math.hypot((u * math.cos(k) - (v - 8) * math.sin(k)) / 5.2, (u * math.sin(k) + (v - 8) * math.cos(k)) / 11) for k in (-.5, 0, .5)])
# the lake at the foot of the jungle, where the dinosaurs drink
LK = W.G(262, 465); LX, LY = 11.0, 9.0
def lake(x, y): return math.hypot((x - LK.x) / LX, (y - LK.y) / LY) + .13 * math.sin(math.atan2(y - LK.y, x - LK.x) * 3 + 2) + .05 * math.sin(math.atan2(y - LK.y, x - LK.x) * 7)
def height(x, y):
    f = sstep(1.5, 9.0, y + 1.5); h = (noise.noise(Vector((x * .17, y * .14, 33))) * .42 + noise.noise(Vector((x * .5, y * .4, 9))) * .07) * (.14 + f)
    if y < .2:
        for p, r in pr:
            dx, dy = x - p.x, (y - p.y) * .92
            if dx * dx + dy * dy < .2:
                q = inprint(p, r, x, y)
                h += -.055 * (1 - sstep(.75, 1.12, q)) + .018 * math.exp(-((q - 1.3) / .22) ** 2)
    if y > 8: k = lake(x, y); h = h * sstep(1.0, 1.6, k) - .5 * (1 - sstep(.92, 1.1, k))
    return h
def stand(x, y, up=0.0): p = W.G(x, y); p.z = height(p.x, p.y) + up; return p
def back(p): d = p.y + W.D; return 200 + p.x * W.k / d, W.h + W.H * W.k / d      # the drawing's point of a place on the ground

# ---- ferns: an arching stalk with leaflets; fronds are scattered round every crown ----
def frond_mesh(name, m, n=17, arch=.55, w=.24):
    vs, fs = [], []; P_ = lambda t: Vector((0, t * (1 - .18 * t), arch * (t - 1.25 * t * t)))
    for i in range(1, n + 1):
        t = i / (n + 1); p = P_(t); l = w * math.sin(math.pi * min(.97, .12 + t * .86)) ** .8 * (1.0 if t < .8 else 1.0); hw = .42 / n
        for s in (-1, 1): q = len(vs); vs += [tuple(p + Vector((0, -hw * .8, 0))), tuple(p + Vector((s * l * .55, l * .16 + hw * .5, -.10 * l))), tuple(p + Vector((s * l, l * .42, -.34 * l))), tuple(p + Vector((s * l * .5, l * .34 + hw * 1.3, -.08 * l))), tuple(p + Vector((0, hw * .9, 0)))]; fs.append((q, q + 1, q + 2, q + 3, q + 4) if s > 0 else (q + 4, q + 3, q + 2, q + 1, q))
    K = 10
    for i in range(K + 1): t = i / K; p = P_(t); r = .010 * (1.1 - t); vs += [(p.x - r, p.y, p.z), (p.x + r, p.y, p.z)]
    b = len(vs) - 2 * (K + 1)
    for i in range(K): q = b + i * 2; fs.append((q, q + 1, q + 3, q + 2))
    return mesh(name, vs, fs, m)
FERN = [leafy(f'fern{i}', srgb(c), .45, .45) for i, c in enumerate(['#4F9E3E', '#6DB848', '#3B8640', '#8CCB55'])]
def ferns(group, name, crowns, n=13):   # crowns: (place, length, lift 0…1)
    pr_ = [frond_mesh(f'{name}p{i}', m, arch=.45 + .12 * i) for i, m in enumerate(FERN)]; pl = []
    for c, L, lift in crowns:
        for i in range(n): an = i / n * 6.2832 + rnd.uniform(-.2, .2); pl.append((c, L * rnd.uniform(.75, 1.15), (Matrix.Rotation(an, 3, 'Z') @ Matrix.Rotation(rnd.uniform(.15, .75) * lift + (.0 if i % 3 else .35 * lift), 3, 'X')), rnd.randrange(4)))
    W.put(group, *scatter(name, pr_, pl))
def tree_fern(group, foot, H, sd):
    lean = random.Random(sd).uniform(-.12, .12); top = foot + Vector((lean * H, 0, H)); bk = mat(f'fbark{sd}', srgb('#7A5638'), .95, noise_amt=.55, noise_scale=9); W.put(group, tube(f'{group}tr{sd}', [foot - Vector((0, 0, .1)), foot + Vector((-lean * H * .2, 0, H * .5)), top], [H * .045, H * .034, H * .030], bk)); return top

if want('ground'):
    g = net_ground(W, height, None, 1.7); GC, GD, MC, MD = C('#6E9A3A'), C('#4C7A2E'), C('#A9794E'), C('#7E5636')
    def gcol(co):
        x, y = back(co); k = noise.noise(co * 1.3) * .5 + .5; c = mix(mix(GD, GC, k), mix(MD, MC, k), sstep(1.30, 1.08, mud(x, y)) if y > 640 else 0)
        if y > 640: c = mix(c, C('#4E3320'), sstep(1.1, .75, min(inprint(p, r, co.x, co.y) for p, r in pr)) * .8)
        return mix(c, C('#B99A68'), sstep(1.22, 1.02, lake(co.x, co.y))) if co.y > 8 else c
    paint(g, gcol); M = Mat('soil', .9); M.ln(M.n('VertexColor').outputs[0], 'Base Color'); M.bump(M.noise(M.co(), 22, 5, .65), .35, .02); g.data.materials.append(M.m); W.put('ground', g)
    greens = [leafy(f'g{i}', srgb(c), .35) for i, c in enumerate(['#82B541', '#9CC850', '#669C38', '#BFD76A'])]; tufts = [tuft_mesh(f't{i}', greens, 30, .055, (.07, .15), .0074, i) for i in range(6)]; pl = []
    for _ in range(17000):
        x, y = rnd.uniform(-215, 615), 433 + 373 * rnd.random() ** .95; m_ = mud(x, y)
        if y > 640 and m_ < 1.0 + rnd.random() * .12: continue
        p = stand(x, y, -.01)
        if p.y > 8 and lake(p.x, p.y) < 1.10: continue
        s = rnd.uniform(.75, 1.35) * (1 + .5 * noise.noise(Vector((p.x * .9, p.y * .9, 0)))) * (1 + max(0, (520 - y)) / 60)
        if abs(x - 200) < 118 and 596 < y < 700: s *= .55
        if y > 640 and m_ < 1.4: s *= .7
        pl.append((p, s, (0, 0, rnd.random() * 6.28), rnd.randrange(6)))
    W.put('ground', *scatter('grass', tufts, pl))
    ferns('ground', 'gf', [(stand(x, y), L, 1) for x, y, L in [(-96, 560, .62), (-150, 600, .7), (-60, 690, .42), (118, 500, .6), (334, 498, .62), (560, 590, .7), (500, 640, .5), (596, 640, .6), (440, 700, .36), (-20, 520, .5), (108, 480, .7), (-180, 520, .9), (-126, 700, .5)]])
    fm = [mat(f'fl{i}', srgb(c), .5, sub=.2) for i, c in enumerate(['#FF8A4A', '#FFD34E', '#FF6FA0'])]; pt = []   # small bright bells in the grass
    for i, m in enumerate(fm): f = mesh(f'fb{i}', [(math.cos(k * 1.2566) * r, math.sin(k * 1.2566) * r, z) for r, z in ((.12, 0), (.5, .5), (.95, .72)) for k in range(5)], [(j * 5 + k, j * 5 + (k + 1) % 5, j * 5 + 5 + (k + 1) % 5, j * 5 + 5 + k) for j in range(2) for k in range(5)], m); pt.append(f)
    pl = []
    for _ in range(260):
        x, y = rnd.uniform(-205, 605), 448 + 340 * rnd.random() ** 1.1
        if (abs(x - 200) < 130 and 560 < y < 715) or (y > 640 and mud(x, y) < 1.15): continue
        pl.append((stand(x, y, rnd.uniform(.08, .15)), rnd.uniform(.03, .05) * (1 + max(0, 520 - y) / 90), (rnd.uniform(.2, .9), rnd.uniform(-.4, .4), rnd.random() * .8), rnd.randrange(3)))
    W.put('ground', *scatter('bells', pt, pl))

if want('ground'):
    wt = Mat('water', .05, C({'day': '#2E8C9A', 'dusk': '#5C5A86', 'night': '#101F48'}[LIGHT])); wt.bump(wt.noise(wt.n('Mapping', Vector=wt.co(), Scale=(.5, 1.6, 1)).outputs[0], 2.2, 4, .55), .16, .05)
    W.put('ground', mesh('lake', [(LK.x + LX * 1.3 * math.cos(q / 60 * 6.2832), LK.y + LY * 1.3 * math.sin(q / 60 * 6.2832), -.22) for q in range(60)], [tuple(range(60))], wt.m, False))

# ---- far hills, warm haze between them ----
def hazy(name, c, c2, haze, k, scale=.35):
    M = Mat(name, 1); r = M.ramp(M.noise(M.co(), scale, 6, .6), [(.35, C(c2)), (.68, C(c))]); M.ln(r.outputs[0], 'Base Color'); h = {'day': (C(haze), .9), 'dusk': (C('#E88A78'), .42), 'night': (C('#2B3F86'), .10)}[LIGHT]
    mx = M.n('MixShader', **{'0': k, '1': M.b.outputs[0], '2': M.n('Emission', Color=(*h[0], 1), Strength=h[1]).outputs[0]}); M.ln(mx.outputs[0], M.out.inputs[0]); return M.m
def band(group, i, y, hh, m, seed, dip=0.0, peak=1.7):
    vs, fs, N, K = [], [], 110, 14; half = y * .85 + 12
    def ridge(x): return hh * (.55 + .45 * noise.noise(Vector((x * (1.6 / half) * peak + seed * 7.3, seed, 0)))) * (1 - dip * math.exp(-((x / half - .1) / .3) ** 2))
    for j in range(K + 1):
        t = j / K
        for k in range(N + 1): x = (k / N * 2 - 1) * half; vs.append((x, y + t * y * .35, ridge(x) * math.sin(t * math.pi / 2) - .15 + .02 * hh * noise.noise(Vector((x * 6 / hh, t * 6, 1)))))
    for j in range(K):
        for k in range(N): q = j * (N + 1) + k; fs.append((q, q + 1, q + N + 2, q + N + 1))
    W.put(group, mesh(f'{group}h{i}', vs, fs, m)); return lambda x, t: Vector((x, y + t * y * .35, ridge(x) * math.sin(t * math.pi / 2) - .15))
if want('far'):
    band('far', 0, 170, 52, hazy('fh0', '#A9C4A0', '#93B3A0', '#B4DCE4', .52), 4, 0, 2.6); band('far', 1, 100, 19, hazy('fh1', '#8FBE72', '#76A864', '#CDE6CC', .30), 9)
# the jungle at the volcano's foot: in front of it
if want('wood'):
    at_ = band('wood', 2, 44, 4.6, hazy('fh2', '#86BC50', '#649C40', '#F0E8A8', .14), 12, .3); gm = [hazy(f'gv{i}', c, c, '#F0E8A8', .12) for i, c in enumerate(['#5E9E44', '#79B552', '#4A8A40'])]; tr = []
    for _ in range(58): x = rnd.uniform(-38, 42); t = rnd.choice([.12, .45, .8]) + rnd.uniform(-.05, .05); r = rnd.uniform(1.0, 1.9); tr.append((at_(x, t) - Vector((0, 0, .3)), r, r * rnd.uniform(1.5, 2.2)))
    W.put('wood', *grove('grove', tr, gm, 260, .34, 3)); tops = []
    for i, (x, y, H) in enumerate([(-168, 470, 9.5), (-112, 458, 9), (330, 452, 8), (468, 462, 9.5), (548, 474, 11), (412, 448, 9)]): p = W.G(x, y); tops.append((tree_fern('wood', p, H * .72, i), H * .42, .9))
    ferns('wood', 'wf', tops, 17)

# ---- the volcano: old red rock, green at its foot, a glowing mouth, a sleepy face ----
VX, VD = 128, 64.0; vu = VD / W.k; VB = W.at(VX, 446, VD); VH, VR, VC = 232 * vu, 178 * vu, 27 * vu     # its middle, distance; height, foot and crater
def prof(r):
    if r < VC: return VH * (.86 + .14 * (r / VC) ** 3)
    t = min(1, (r - VC) / (VR - VC)); return VH * (1 - t) ** 1.75
def vsurf(an, r):
    k = noise.noise(Vector((math.cos(an) * 3.2, math.sin(an) * 3.2, r * .16))); gul = (1 - abs(noise.noise(Vector((math.cos(an) * 5.5, math.sin(an) * 5.5, r * .05 + 3))) * 2)); t = min(1, max(0, (r - VC) / (VR - VC))); face = math.exp(-((an + math.pi / 2) / .52) ** 2) * sstep(.05, .2, t) * sstep(.75, .5, t)
    z = prof(r) - (1 - face) * (gul - .4) * VH * .050 * math.sin(math.pi * min(1, t * 1.15 + .04)) ** .7 + k * VH * .018 * (1 - face * .8)
    if r < VC * 1.35: z -= VH * .045 * max(0, math.cos(an + math.pi / 2)) * sstep(1.35, .95, r / VC)      # the rim is lower in front: the glow shows
    return z
if want('volcano'):
    vs, fs, N, K = [], [], 260, 90
    for j in range(K + 1):
        r = VR * 1.02 * (j / K) ** 1.25 + .001
        for i in range(N): an = i / N * 6.2832; vs.append((VB.x + r * math.cos(an), VB.y + r * math.sin(an), VB.z + vsurf(an, r)))
    for j in range(K):
        for i in range(N): fs.append((j * N + i, (j + 1) * N + i, (j + 1) * N + (i + 1) % N, j * N + (i + 1) % N))
    o = mesh('cone', vs, fs, None); GR, GR2, R1, R2, R3, TOP = C('#6FA33F'), C('#4B8236'), C('#94503E'), C('#6C382F'), C('#B87052'), C('#45272A')
    def vcol(co):
        q = co - VB; r = math.hypot(q.x, q.y); an = math.atan2(q.y, q.x); t = q.z / VH; n = noise.noise(co * .5) * .5 + noise.noise(co * 1.6) * .25; gul = 1 - abs(noise.noise(Vector((math.cos(an) * 5.5, math.sin(an) * 5.5, r * .05 + 3))) * 2)
        c = mix(R1, R3, sstep(-.2, .5, n)); c = mix(c, R2, sstep(.55, .95, gul) * .75); c = mix(c, mix(GR2, GR, n + .5), sstep(.34, .10, t + n * .22)); return mix(c, TOP, sstep(.80, .97, t + n * .08))
    paint(o, vcol); M = Mat('cone', .95); vc = M.n('VertexColor').outputs[0]; M.ln(vc, 'Base Color'); M.bump(M.math('ADD', M.noise(M.co(), 1.6, 8, .65), M.math('MULTIPLY', M.noise(M.co(), 7, 4, .6), .4)), .8, .35)
    h = {'day': (C('#F0E0C0'), .8), 'dusk': (C('#E88A78'), .40), 'night': (C('#2B3F86'), .10)}[LIGHT]; mx = M.n('MixShader', **{'0': .09, '1': M.b.outputs[0], '2': M.n('Emission', Color=(*h[0], 1), Strength=h[1]).outputs[0]}); M.ln(mx.outputs[0], M.out.inputs[0]); o.data.materials.append(M.m); W.put('volcano', o)
    lv = Mat('lava', .9, C('#A02A08')); n = lv.ramp(lv.noise(lv.co(), 1.3, 6, .6, .8), [(.35, C('#D01800')), (.55, C('#FF5408')), (.72, C('#FFAE28'))]); lv.ln(n.outputs[0], 'Emission Color'); lv.b.inputs['Emission Strength'].default_value = LAVA
    W.put('volcano', mesh('pool', [(VB.x + VC * 1.0 * math.cos(k / 40 * 6.2832), VB.y + VC * 1.0 * math.sin(k / 40 * 6.2832), VB.z + VH * .925) for k in range(40)], [tuple(range(40))], lv.m, False))
    def flow(name, an0, r0, r1, wd, sd):   # a stream that runs down a gully
        vs, fs, n_ = [], [], 46
        for i in range(n_ + 1):
            t = i / n_; r = VC * .80 + (r0 + (r1 - r0) * t) * (VR - VC); an = an0 + .09 * math.sin(t * 9 + sd) * t; w = wd * vu * (1 - .75 * t) * (1 + .3 * math.sin(t * 21 + sd))
            for s in (-1, -.5, 0, .5, 1): da = s * w / max(r, .1); z = vsurf(an + da, r); vs.append((VB.x + r * math.cos(an + da), VB.y + r * math.sin(an + da), VB.z + z + .16 * vu * 10 * (1 - s * s) ** .5 * .6 + .05))
        for i in range(n_):
            for k in range(4): q = i * 5 + k; fs.append((q, q + 5, q + 6, q + 1))
        W.put('volcano', mesh(name, vs, fs, lv.m))
    flow('flow0', -math.pi / 2 + .95, 0, .46, 9, 1); flow('flow1', -math.pi / 2 - 1.05, 0, .60, 8, 4); flow('flow2', -math.pi / 2 + .12, 0, .13, 10, 2)
    # the lava once more by itself, cut by the cone: evening and night (tools/render/grade.mjs) darken the pictures, the lava must glow on
    for k in [k for k in W.groups['volcano'] if k.name.startswith(('pool', 'flow'))]: W.put('lava', link(k.copy()))
    hm = bpy.data.materials.new('hold'); hm.use_nodes = True; ho = next(n for n in hm.node_tree.nodes if n.type == 'OUTPUT_MATERIAL'); hm.node_tree.links.new(hm.node_tree.nodes.new('ShaderNodeHoldout').outputs[0], ho.inputs[0])
    oc = o.copy(); oc.data = o.data.copy(); oc.data.materials.clear(); oc.data.materials.append(hm); W.put('lava', link(oc))
    lp = bpy.data.lights.new('lp', 'POINT'); lp.energy = 900 * LAVA; lp.color = (1, .45, .15); lp.shadow_soft_size = 2; lo = link(bpy.data.objects.new('lp', lp)); lo.location = VB + Vector((0, -VC * .2, VH * 1.08)); W.put('volcano', lo)
def onv(x, y, out=0.0):      # the point of the cone's front seen at the drawing's (x, y), a little out of it
    z = W.at(x, y, VD).z - VB.z; dx = (x - VX) * vu; lo_, hi = VC, VR
    for _ in range(40): r = (lo_ + hi) / 2; lo_, hi = (r, hi) if vsurf(-math.pi / 2, r) > z else (lo_, r)
    dy = -math.sqrt(max(.01, r * r - dx * dx)); k = 1 + (dy) / VD; return Vector((VB.x + dx * k, VB.y + dy - out * vu, W.H + (VB.z + z - W.H) * k))
rockd = mat('rockd', srgb('#4A2826'), .8)
FY = 322
if want('volcano'): W.put('volcano', tube('smile', [onv(VX + d, FY + 27 - (d / 17) ** 2 * 7, 1) for d in (-17, -9, 0, 9, 17)], 2.0 * vu, rockd), *[ball(f'chk{s}', onv(VX + s * 45, FY + 17, -2), (11 * vu, 5 * vu, 6.5 * vu), mat(f'chk{s}', srgb('#E8806E'), .9), 24) for s in (-1, 1)])
if want('voshut'):
    for s in (-1, 1): W.put('voshut', tube(f'lid{s}', [onv(VX + s * 26 + d, FY + 2 + (1 - (d / 12) ** 2) * 6, 2) for d in (-12, -6, 0, 6, 12)], 2.1 * vu, rockd))
if want('voopen'):
    for s in (-1, 1): e = onv(VX + s * 26, FY, 0); W.put('voopen', ball(f'vw{s}', e, (11.5 * vu, 6 * vu, 12.5 * vu), mat(f'vw{s}', srgb('#FFF6EA'), .3, coat=.6), 28), ball(f'vp{s}', e + Vector((0, -4.4 * vu, -1 * vu)), (7.2 * vu, 4 * vu, 8.2 * vu), black, 28), ball(f'vs{s}', e + Vector((2.6 * vu, -8.6 * vu, 3 * vu)), 2.2 * vu, spark, 12))
if want('smoke'):
    c = cloud('smoke', W.at(VX, 196, VD - 2), 34 * vu, 6, .9, 7.0); W.put('smoke', c)

for k, (x, y, sz, sd) in enumerate([(238, 40, .9, 3), (-96, 96, .9, 5), (520, 150, 1.0, 11)]):
    if want(f'cloud{k}'): W.put(f'cloud{k}', cloud(f'cloud{k}', W.at(x, y, 14), sz * 1.5, sd))

# ---- skin: painted, with small scales ----
def skin(name, rough=.55, scale=26, k=.35):
    M = Mat(name, rough); M.ln(M.n('VertexColor').outputs[0], 'Base Color'); v = M.n('TexVoronoi', Vector=M.co(), Scale=scale); M.bump(M.math('SUBTRACT', 1.0, v.outputs[0]), k, .02); M.b.inputs['Subsurface Weight'].default_value = .12; M.b.inputs['Subsurface Radius'].default_value = (.05, .08, .04); M.b.inputs['Coat Weight'].default_value = .12; return M.m
def flesh(name, balls, D, res, col, m):    # balls in the drawing's units: x, y, depth, (radius across, deep, high)
    u = D / W.k; bs = [(W.at(x, y, D) + Vector((0, dz * u, 0)), tuple(r * u for r in (rr if isinstance(rr, tuple) else (rr,) * 3))) for x, y, dz, rr in balls]; o = blob(name, bs, res); paint(o, lambda co: col(200 + co.x * W.k / (co.y + W.D), W.h - (co.z - W.H) * W.k / (co.y + W.D), co, (co.y + W.D - D) / u)); o.data.materials.append(m); return o
def chain(pts, n): # balls along a line: (x, y, depth, r)
    out = []
    for i in range(n): t = i / (n - 1) * (len(pts) - 1); k = min(int(t), len(pts) - 2); f = t - k; p = [pts[k][q] + (pts[k + 1][q] - pts[k][q]) * f for q in range(4)]; out.append((p[0], p[1], p[2], (p[3],) * 3))
    return out
# ---- the long-necked dinosaur: its neck and head stay where the slide needs them ----
BD = W.H * W.k / (604 - W.h); T1, T2, T3, TB, PK = C('#4FBFA2'), C('#37A08C'), C('#2C8579'), C('#CFEBC4'), C('#FF9FA8')
SPOTS = [(rnd.uniform(330, 500), rnd.uniform(486, 540), rnd.uniform(3, 7.5)) for _ in range(26)] + [(332, 484, 5), (322, 462, 4), (322, 440, 4.5), (313, 418, 3.6), (314, 400, 4), (307, 384, 3)]
def dcol(x, y, co, dz):
    n = noise.noise(co * 3) * .5; c = mix(T1, T2, sstep(-.3, .5, n)); s = max([sstep(1.15, .8, math.hypot((x - a_) / r, (y - b_) / (r * .8))) for a_, b_, r in SPOTS] + [0]); c = mix(c, T3, s * .75); return c
def bodycol(x, y, co, dz): return mix(dcol(x, y, co, dz), mix(TB, T1, .35), sstep(541, 556, y + noise.noise(co * 2) * 5) * (1 if x < 452 else 0) * sstep(12, 3, dz) * sstep(585, 566, y))
sk = skin('dsk')
if want('brachio'):
    legs = []
    for x, dz, r in ((350, -22, 14.5), (331, 20, 13.5), (424, -22, 16), (404, 22, 15)): legs += chain([(x, 545, dz, r * 1.12), (x - 1, 572, dz, r * .92), (x - 1, 594, dz, r)], 6)
    W.put('brachio', flesh('bod', [(388, 522, 0, (58, 44, 34)), (350, 520, 0, (32, 35, 33)), (336, 512, 0, (19, 22, 22)), (424, 524, 0, (36, 38, 34))] + legs + chain([(444, 520, 0, 25), (474, 540, -4, 18), (502, 566, -12, 12), (532, 586, -22, 7.5), (562, 592, -30, 3.5)], 16), BD, .04, bodycol, sk)); u = BD / W.k; nail = mat('nail', srgb('#F6EBD2'), .4)
    for x, dz, r in ((350, -22, 14.5), (331, 20, 13.5), (424, -22, 16), (404, 22, 15)): W.put('brachio', *[ball(f'nl{x}{i}', W.at(x - 1 + (i - 1) * 8, 602, BD) + Vector((0, (dz - r * 1.0 + abs(i - 1) * 2.5) * u, 0)), (3.4 * u, 2.6 * u, 4.2 * u), nail, 16) for i in range(3)])
if want('neck'): W.put('neck', flesh('nck', chain([(352, 540, 0, 18), (342, 526, 0, 19), (332, 506, 0, 17.5), (320, 470, 0, 14.5), (311, 430, 0, 12.6), (305, 396, 0, 11.6), (303, 374, 0, 11.4)], 22), BD, .03, dcol, sk))
if want('bhead'):
    def hcol(x, y, co, dz): c = mix(dcol(x, y, co, dz), TB, sstep(370, 377, y + noise.noise(co * 4) * 2) * .9); return mix(c, PK, sstep(1.0, .3, math.hypot((x - 305) / 6.5, (y - 369) / 4.4)) * .8 * (dz < 0))
    W.put('bhead', flesh('hed', [(300, 363, 0, (19, 14, 14)), (284, 367, 0, (14, 12, 9.5)), (276, 368, 0, (9, 10, 8)), (294, 353, 0, (9, 8, 6)), (304, 372, 0, (12, 11, 10))], BD, .022, hcol, sk)); u = BD / W.k; Hd = lambda x, y, dz: W.at(x, y, BD) + Vector((0, dz * u, 0)); gm = mat('gum', srgb('#1F5F58'), .6)
    W.put('bhead', tube('dsm', [Hd(270, 370, -7), Hd(277, 374.5, -10.2), Hd(287, 375.5, -11.8), Hd(296, 372, -12.8)], .9 * u, gm, 6), ball('nos', Hd(273, 363, -7.6), (1.7 * u, 1.2 * u, 1.3 * u), gm, 12), ball('nos2', Hd(268.5, 364, -3), (1.4 * u, 1.2 * u, 1.3 * u), gm, 12))
if want('beye'): u = BD / W.k; e = W.at(297, 359, BD) + Vector((0, -11.6 * u, 0)); W.put('beye', ball('dey', e, (5.0 * u, 3.4 * u, 5.4 * u), black, 28), ball('dey2', e + Vector((-1.6 * u, -3.0 * u, 2.0 * u)), 1.5 * u, spark, 12))

# ---- the egg in its nest; the shell is cut along a zigzag, the baby waits inside ----
ED = W.H * W.k / (592 - W.h); eu = ED / W.k; EB = W.at(54, 572, ED)
def egg(name, top):
    N, K = 104, 26; vs, fs = [], []; Hh = 83 * eu; zz = lambda q: Hh * (.565 + .055 * (abs((q / N * 13) % 1 * 2 - 1) * 2 - 1))
    rad = lambda z: 31.5 * eu * math.sqrt(max(0, 1 - ((z / Hh - .40) / (.40 if z / Hh < .40 else .60)) ** 2)) * (1.0 if z / Hh < .4 else 1 - .06 * (z / Hh - .4))
    for j in range(K + 1):
        for q in range(N): a_ = (1 - math.cos(j / K * math.pi / 2)) if not top else math.sin(j / K * math.pi / 2); z = zz(q) * a_ if not top else zz(q) + (Hh - zz(q)) * a_; r = rad(z); an = q / N * 6.2832; vs.append((r * math.cos(an), r * math.sin(an), z))
    for j in range(K):
        for q in range(N): fs.append((j * N + q, j * N + (q + 1) % N, (j + 1) * N + (q + 1) % N, (j + 1) * N + q))
    M = Mat(name, .42); co = M.n('Mapping', Vector=M.co(), Scale=(1 / eu / 40,) * 3).outputs[0]; v = M.n('TexVoronoi', Vector=co, Scale=2.6, Randomness=.9); s = M.math('LESS_THAN', M.math('ADD', v.outputs['Distance'], M.math('MULTIPLY', M.noise(co, 7, 3), .12)), .30); hue = M.n('SeparateXYZ', Vector=v.outputs['Color']).outputs[0]; sc = M.ramp(hue, [(.45, C('#5CC2A0')), (.55, C('#F59A62'))])
    mx = M.n('MixRGB', Fac=s, Color1=(*C('#FFF1D6'), 1), Color2=sc.outputs[0]); M.ln(mx.outputs[0], 'Base Color'); M.b.inputs['Subsurface Weight'].default_value = .15; M.b.inputs['Subsurface Radius'].default_value = (.06, .04, .02); M.b.inputs['Coat Weight'].default_value = .35; M.bump(M.noise(co, 60, 3), .12, .01)
    o = mesh(name, vs, fs, M.m); o.location = EB; so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = 1.6 * eu; so.offset = -1; W.put(name, o)
if want('eggbot'): egg('eggbot', False)
if want('eggtop'): egg('eggtop', True)
if want('baby'):
    B1, B2, B3 = C('#7ED26E'), C('#58B45C'), C('#DDF5B8'); col = lambda x, y, co, dz: mix(mix(mix(B1, B2, noise.noise(co * 6) * .5 + .4), B3, sstep(1.1, .6, math.hypot((x - 54) / 12, (y - 541) / 8)) * (dz < 0)), PK, max(sstep(1, .3, math.hypot((x - 54 - s * 15) / 4.5, (y - 535) / 3.2)) for s in (-1, 1)) * .8 * (dz < 0))
    W.put('baby', flesh('bab', [(54, 527, 0, (17, 15, 14)), (54, 536, -7, (13, 11, 8.5)), (54, 550, 2, (13, 12, 12)), (54, 558, 2, (15, 14, 10))], ED, .016, col, skin('bsk', .5, 40, .25))); Bb = lambda x, y, dz: W.at(x, y, ED) + Vector((0, dz * eu, 0)); sp = mat('spike', srgb('#FFA748'), .45)
    W.put('baby', *[cyl(f'sp{i}', Bb(54 + (i - 1) * 9, 512 + abs(i - 1) * 3, 1), 3.4 * eu, 8 * eu, sp, r2=.4 * eu, rot=(0, (i - 1) * .4, 0), seg=16, bevel=0) for i in range(3)], *[ball(f'by{s}', Bb(54 + s * 7.6, 527, -14.2), (3.9 * eu, 2.6 * eu, 4.4 * eu), black, 24) for s in (-1, 1)], *[ball(f'bz{s}', Bb(54 + s * 7.6 - 1.2, 525.4, -16.6), 1.2 * eu, spark, 10) for s in (-1, 1)], tube('bsm', [Bb(49, 538, -17), Bb(54, 540.6, -18), Bb(59, 538, -17)], .75 * eu, mat('bsm', srgb('#2F7A3E'), .6), 6))
straw = [mat(f'straw{i}', srgb(c), .85) for i, c in enumerate(['#C9964F', '#A87438', '#E0B56E', '#8E6233'])]
def nest(group, front):
    rn = random.Random(4 + front); pr_ = [mesh(f'{group}s{i}', [(-.5, -.012, 0), (.5, -.010, .02), (.5, .010, .02), (-.5, .012, 0), (0, 0, .03)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], m) for i, m in enumerate(straw)]; pl = []; c = W.G(54, 588)
    for _ in range(1500):
        an = rn.uniform(-math.pi, 0) if front else rn.uniform(0, math.pi); up = rn.random(); R0 = (.50 + .10 * up + rn.gauss(0, .035)); p = c + Vector((math.cos(an) * R0 * 1.0, math.sin(an) * R0 * .72, .02 + up * .20 + rn.gauss(0, .012))); pl.append((p, rn.uniform(.16, .36), (rn.gauss(0, .3), rn.gauss(0, .30), an + math.pi / 2 + rn.gauss(0, .35)), rn.randrange(4)))
    for _ in range(0 if front else 700): an, q = rn.uniform(0, 6.2832), .50 * rn.random() ** .5; pl.append((c + Vector((math.cos(an) * q, math.sin(an) * q * .74, .10 + rn.uniform(0, .02))), rn.uniform(.16, .34), (rn.gauss(0, .06), rn.gauss(0, .06), rn.uniform(0, 6.28)), rn.randrange(4)))   # the bed under the egg
    W.put(group, *scatter(group, pr_, pl))
    if not front: d = cyl('pit', c + Vector((0, 0, .05)), .52, .08, straw[3], seg=40); d.scale.y = .74; W.put(group, d)
if want('nest'): nest('nest', 0)
if want('nestfront'): nest('nestfront', 1); ferns('nestfront', 'nf', [(W.G(4, 594), .20, 1), (W.G(104, 594), .19, 1)], 9)

# ---- the rock with a bone and an ammonite in it ----
RF = stand(38, 494); rk = Mat('rk', .95); co = rk.co(); c = rk.ramp(rk.math('ADD', rk.noise(rk.n('Mapping', Vector=co, Scale=(.35, .35, 3.4)).outputs[0], 1.6, 6, .6), 0.0), [(.32, C('#6E523F')), (.5, C('#A07C5C')), (.68, C('#C9A47C'))]); rk.ln(c.outputs[0], 'Base Color'); rk.bump(rk.math('ADD', rk.noise(co, 3.2, 8, .65), rk.math('MULTIPLY', rk.noise(co, 14, 4), .3)), .7, .12); rk = rk.m
STONE = None
def ledges(d):   # old layers of stone, sides that stand in the ground
    for v in d.vertices:
        p = v.co; t = (p.z * 2.1 + .5 * noise.noise(p * .9)) % 1; k = 1 + .075 * (sstep(0, .25, t) - sstep(.55, 1, t)) + .10 * (1 - abs(noise.noise(p * 1.9 + Vector((5, 1, 2)))) * 2.4) * .5
        if p.z < 0: k *= 1 + .45 * (p.z / 1.4) ** 2
        v.co = Vector((p.x * k, p.y * k, p.z))
def stone():
    global STONE
    if STONE is None: STONE = rock('stone', RF + Vector((0, .2, 1.18)), 1.62, rk, 17, .86); STONE.hide_render = not want('fossil'); ledges(STONE.data); bpy.context.view_layer.update()
    return STONE
def onstone(x, y):   # the rock's face at the drawing's (x, y): the point and which way it looks
    o = stone(); eye = W.cam.location; d = (W.at(x, y, 20) - eye).normalized(); mi = o.matrix_world.inverted(); hit_, p, n, _ = o.ray_cast(mi @ eye, (mi.to_3x3() @ d).normalized()); return (o.matrix_world @ p, n) if hit_ else (RF, Vector((0, -1, 0)))
hollow = mat('hollow', srgb('#6E5644'), 1, noise_amt=.3); ru = 2.1 / (494 - 430)
BN, AM = (62, 447), (25, 466)
def boneat(): p, n = onstone(*BN); return p, n
if want('fossil'):
    W.put('fossil', stone()); p, n = boneat(); h = ball('hb', p + n * .02, (.86, .10, .30), hollow, 24); h.rotation_euler = (0, .38, math.atan2(n.x, -n.y)); p2, n2 = onstone(*AM); h2 = ball('ha', p2 + n2 * .02, (.44, .09, .44), hollow, 24); h2.rotation_euler = (0, 0, math.atan2(n2.x, -n2.y)); W.put('fossil', h, h2)
    ferns('fossil', 'rf', [(stand(-22, 498), 1.0, 1), (stand(94, 500), .7, 1), (stand(2, 510), .42, 1)], 11)
if want('bone'):
    p, n = boneat(); M_ = Matrix.Translation(p + n * .10) @ Euler((0, .38, math.atan2(n.x, -n.y))).to_matrix().to_4x4(); b = blob('bone', [((x, 0, 0), (.16, .10, .115)) for x in (-.36, -.24, -.12, 0, .12, .24, .36)] + [((s * .54, 0, k * .12), (.15, .11, .14)) for s in (-1, 1) for k in (-1, 1)], .03); b.matrix_world = M_; b.data.materials.append(mat('bonem', srgb('#FFF2D8'), .55, sub=.2, noise_amt=.12, noise_scale=5)); W.put('bone', b)
if want('ammo'):
    p, n = onstone(*AM); M_ = Matrix.Translation(p + n * .08) @ Euler((0, 0, math.atan2(n.x, -n.y))).to_matrix().to_4x4(); vs, fs, T, K = [], [], 190, 12; m = mat('shell', srgb('#E3B27A'), .4, coat=.4, noise_amt=.35, noise_scale=6, color2=srgb('#B9764A'))
    for i in range(T + 1):
        t = i / T; an = t * 6.2832 * 3.1; R0 = .035 + .30 * t ** 1.25; r = (.020 + .105 * t ** 1.15) * (1 + .13 * math.sin(t ** .8 * 150))
        for k in range(K): q = k / K * 6.2832; rr = R0 + r * math.cos(q); vs.append((rr * math.cos(an), r * .9 * math.sin(q), rr * math.sin(an)))
    for i in range(T):
        for k in range(K): fs.append((i * K + k, i * K + (k + 1) % K, (i + 1) * K + (k + 1) % K, (i + 1) * K + k))
    o = mesh('ammo', vs, fs, m); o.matrix_world = M_; W.put('ammo', o)

# ---- big ferns right at the glass, at the sides ----
if want('near'): ferns('near', 'nr', [(W.G(x, y), L, .9) for x, y, L in [(-60, 800, .55), (-150, 790, .7), (4, 830, .34), (398, 832, .34), (470, 800, .55), (566, 790, .7)]], 13)
W.casts = {'ground': ['brachio', 'neck', 'nest', 'nestfront', 'eggbot', 'eggtop', 'fossil'], 'brachio': ['bhead'], 'nest': ['eggbot', 'eggtop'], 'eggbot': ['nestfront'], 'eggtop': [], 'bhead': []}
names = [n for n in W.groups if not ONLY or n in ONLY]
for i in range(0, len(names), 10): W.render(OUT, names[i:i + 10], SPP); f = f'{OUT}/places-{"_".join(names[i:i + 10])}.json'; os.replace(f, f'{OUT}/places-{"z-" + names[i] if ONLY else i}.json')
