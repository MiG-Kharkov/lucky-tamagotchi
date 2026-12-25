# The fairy forest: a moonlit glade between two old trees. A hollow tree with a fairy's door and an owl, glowing
# mushrooms, bluebells, a ring of toadstools; the trunks behind fade into the mist.
#   day (a lilac twilight) | dusk (rose) | night (blue, and the mushrooms glow)
#   Blender -b -P worlds/fairy.py -- <out> <light> [px] [spp] [layers,…]
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from world import *
a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = int(a[3]) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
W = World(PX, LIGHT); night = LIGHT == 'night'; rnd = random.Random(5)
want = lambda *n: not ONLY or any(x in ONLY for x in n)

# ---- its own light: the moon behind the trees, a soft light from the glade in front ----
LK = {'day': dict(rim=(1, .84, .90), p=4.6, sky=(.50, .50, .86), s=.95, fill=(.86, .80, 1), f=1.5, exp=.55, mist='#A79BDD', glow=.55),
      'dusk': dict(rim=(1, .58, .42), p=4.8, sky=(.60, .42, .70), s=.8, fill=(1, .76, .80), f=1.1, exp=.5, mist='#E7A0B4', glow=.7),
      'night': dict(rim=(.52, .74, 1), p=2.3, sky=(.10, .16, .40), s=.85, fill=(.45, .55, 1), f=.42, exp=.55, mist='#3A4C9C', glow=1.5)}[LIGHT]
su = bpy.data.objects['sun']; su.data.color = LK['rim']; su.data.energy = LK['p']; su.rotation_euler = (math.radians(-48), 0, math.radians(-26)); su.data.angle = math.radians(5)
f2 = bpy.data.lights.new('fill', 'SUN'); f2.energy = LK['f']; f2.color = LK['fill']; f2.angle = math.radians(40); o_ = link(bpy.data.objects.new('fill', f2)); o_.rotation_euler = (math.radians(48), 0, math.radians(-30))
bg_ = W.sc.world.node_tree.nodes['Background']; bg_.inputs[0].default_value = (*LK['sky'], 1); bg_.inputs[1].default_value = LK['s']; W.sc.view_settings.exposure = LK['exp']; MIST = srgb(LK['mist'])

sp_ = bpy.data.lights.new('pool', 'SPOT'); sp_.energy = {'day': 1500, 'dusk': 1300, 'night': 800}[LIGHT]; sp_.color = LK['rim']; sp_.spot_size = math.radians(34); sp_.spot_blend = .9; sp_.shadow_soft_size = .6; so = link(bpy.data.objects.new('pool', sp_)); so.location = (1.6, 4.5, 10); aim(so, (.1, .2, 0))
# ---- helpers ----
def nodes(m): t = m.node_tree; return t, t.nodes['Principled BSDF']
def bump(m, scale, strength, dist=.03, detail=5, stretch=(1, 1, 1)):
    t, b = nodes(m); co = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = strength; u.inputs['Distance'].default_value = dist
    t.links.new(co.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs['Vector']); t.links.new(n.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal']); return m
def misty(name, c, f, **k): m = mat(name, mix(c, MIST, f * .5), 1, emit=(MIST, f * (.55 if not night else .42)), **k); return m   # something far: the mist lies over it
def lathe(name, prof, m, seg=40, fn=None):
    vs, fs, n = [], [], len(prof)
    for k, (r, z) in enumerate(prof):
        for i in range(seg): an = i / seg * 6.2832; q = r * (fn(an, k / (n - 1)) if fn else 1); vs.append((q * math.cos(an), q * math.sin(an), z))
    for k in range(n - 1):
        for i in range(seg): j = (i + 1) % seg; fs.append((k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i))
    vs += [(0, 0, prof[-1][1])]; fs += [((n - 1) * seg + i, (n - 1) * seg + (i + 1) % seg, len(vs) - 1) for i in range(seg)]
    return mesh(name, vs, fs, m)
def slab(name, outline, y0, y1, m, bevel=.01):   # an outline in x, z pushed back from y0 to y1
    n = len(outline); vs = [(x, y0, z) for x, z in outline] + [(x, y1, z) for x, z in outline]
    fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    o = mesh(name, vs, fs, m, False)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
    return o
def archway(w, h, n=14): r = w / 2; return [(-r, 0), (r, 0)] + [(r * math.cos(q), h - r + r * math.sin(q)) for q in [i / n * math.pi for i in range(n + 1)]]
def joined(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); return objs[0]
def moved(at, *objs):
    for o in objs: o.location = Vector(o.location) + Vector(at)
    return objs
def height(x, y): f = sstep(1.5, 8, y + 1); return noise.noise(Vector((x * .22, y * .2, 1))) * .5 * f + noise.noise(Vector((x * .9, y * .8, 5))) * .05 * (.4 + f)
def bark(name, c, c2, moss='#4E8F5A', top=1.3):   # ridged bark, mossy near the ground
    m = mat(name, srgb(c), .95); t, b = nodes(m); N = lambda k: t.nodes.new(k); L = t.links.new
    co = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (5, 5, .7); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.6; n.inputs['Detail'].default_value = 7; L(co.outputs['Object'], mp.inputs[0]); L(mp.outputs[0], n.inputs['Vector'])
    r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .36; r.color_ramp.elements[1].position = .64; r.color_ramp.elements[0].color = (*srgb(c2), 1); r.color_ramp.elements[1].color = (*srgb(c), 1); L(n.outputs['Fac'], r.inputs[0])
    big = N('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 1.7; big.inputs['Detail'].default_value = 5; L(co.outputs['Object'], big.inputs['Vector']); sx = N('ShaderNodeSeparateXYZ'); L(co.outputs['Object'], sx.inputs[0])
    f = N('ShaderNodeMath'); f.operation = 'MULTIPLY_ADD'; f.inputs[1].default_value = -1 / top; f.inputs[2].default_value = .15; L(sx.outputs['Z'], f.inputs[0]); s = N('ShaderNodeMath'); L(f.outputs[0], s.inputs[0]); L(big.outputs['Fac'], s.inputs[1]); e = N('ShaderNodeValToRGB'); e.color_ramp.elements[0].position = .36; e.color_ramp.elements[1].position = .52; L(s.outputs[0], e.inputs[0])
    mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L(e.outputs[0], mx.inputs[0]); L(r.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*srgb(moss), 1); L(mx.outputs[2], b.inputs['Base Color'])
    u = N('ShaderNodeBump'); u.inputs['Strength'].default_value = .9; u.inputs['Distance'].default_value = .05; L(n.outputs['Fac'], u.inputs['Height']); L(u.outputs[0], b.inputs['Normal']); return m
def trunk(name, base, r0, r1, H_, m, seed=0, lean=.12, seg=150, n=130, roots=.62):   # an old trunk: roots spread at its foot, ridges run up it, it opens again where the boughs begin
    def rad(an, z):
        q = z / H_; r = r1 + (r0 - r1) * math.exp(-z / (.22 * H_)) + (r0 - r1) * .5 * sstep(.8, 1.05, q)
        r += roots * r0 * math.exp(-z / (.09 * H_)) * max(0, math.cos(an * 5 + 1.1 * seed + .7 * noise.noise(Vector((an, seed, 0))))) ** 2.2
        return r * (1 + .07 * noise.noise(Vector((math.cos(an) * 3.2, math.sin(an) * 3.2, z * .5 + seed))) + .045 * math.sin(an * 13 + 2.4 * noise.noise(Vector((z * .8, an * 2, seed)))))
    vs, fs = [], []
    for k in range(n + 1):
        z = H_ * (k / n) ** 1.35 - .08; cx = lean * math.sin(z * .9 + seed); 
        for i in range(seg): an = i / seg * 6.2832; r = rad(an, max(0, z)); vs.append((cx + r * math.cos(an), r * math.sin(an), z))
    for k in range(n):
        for i in range(seg): j = (i + 1) % seg; fs.append((k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i))
    o = mesh(name, vs, fs, m); o.location = base; o['rad'] = 0; return o, lambda z: (lean * math.sin(z * .9 + seed), rad(4.712, z))
GL = LK['glow']
def lamp(name, c, k): return mat(name, c, .6, emit=(c, k))
WARM = (1, .66, .26)

# ---- far: trunks in the mist, a wood without end, with a gap for the moon ----
if want('far'):
    ROW = {'day': ['#C3B4DC', '#8F80B0', '#5B4C78'], 'dusk': ['#EDB0BE', '#B07A98', '#6E4668'], 'night': ['#5265B8', '#34438E', '#1E2862']}[LIGHT]; LV = {'day': ['#B4B8DA', '#7C9CB0', '#3F7078'], 'dusk': ['#E3A6B4', '#A07898', '#5C567C'], 'night': ['#4A68B4', '#2A5084', '#17385C']}[LIGHT]
    for row, (d, n, rr, gap, tall) in enumerate([(84, 22, 1.0, 30, 1.2), (48, 13, .95, 52, 1.2), (28, 9, .78, 92, 1.2)]):
        k_ = .62 if not night else .8
        m = mat(f'tr{row}', srgb(ROW[row]), 1, emit=(srgb(ROW[row]), k_ * (.9 - .25 * row)), noise_amt=.22, noise_scale=1.0); lf = mat(f'lf{row}', srgb(LV[row]), 1, emit=(srgb(LV[row]), k_ * (.8 - .3 * row)), noise_amt=.4, noise_scale=1.1); q0 = d / W.k
        for k in range(n):
            x = -215 + (k + .5) * 830 / n + rnd.uniform(-16, 16)
            if abs(x - 226) < gap: continue
            b = Vector(((x - 200) * q0, d - W.D, 0)); r_ = rr * rnd.uniform(.55, 1.5); hh = 700 * q0; ln = rnd.uniform(-.06, .06) * hh; wb = rnd.uniform(-.02, .02) * hh
            W.put('far', tube(f'ft{row}_{k}', [b + Vector((0, 0, -.5)), b + Vector((0, 0, hh * .03)), b + Vector((ln * .2 + wb, 0, hh * .2)), b + Vector((ln * .5 - wb, 0, hh * .5)), b + Vector((ln, 0, hh))], [r_ * 2.1, r_ * 1.25, r_, r_ * .85, r_ * .7], m, 9))
            for q in range(3):
                z = hh * rnd.uniform(.3, .62); w_ = rnd.choice((-1, 1)); lx = ln * z / hh; L_ = r_ * rnd.uniform(4, 8); W.put('far', tube(f'fb{row}_{k}{q}', [b + Vector((lx, 0, z)), b + Vector((lx + w_ * L_ * .4, -r_, z + L_ * .22)), b + Vector((lx + w_ * L_ * .75, -r_, z + L_ * .62)), b + Vector((lx + w_ * L_, -r_, z + L_ * 1.25))], [r_ * .34, r_ * .26, r_ * .16, r_ * .05], m, 7))
        for k in range([30, 24, 18][row]):   # leaves above
            x = rnd.uniform(-215, 615); y = rnd.uniform(-215, 90)
            if abs(x - 230) < 92 - 12 * row: continue
            r_ = rnd.uniform(26, 52) * q0; W.put('far', far_tree(f'fl{row}_{k}', W.at(x, y, d) - Vector((0, 0, r_ * .4)), r_, lf, k + 40 * row, .8))
        for k in range([26, 20, 14][row]):   # undergrowth
            x = -215 + (k + .5) * 830 / [26, 20, 14][row] + rnd.uniform(-12, 12); r_ = rnd.uniform(20, 34) * q0 * [1, .95, .9][row] * (.62 if abs(x - 226) < 70 else 1); W.put('far', far_tree(f'fu{row}_{k}', Vector(((x - 200) * q0, d - W.D, -.25 * r_)), r_, lf, k + 90 + 40 * row, .85))

# ---- the forest floor ----
LEAF = [mat(f'lf{i}', srgb(c), .6, sub=.12) for i, c in enumerate(['#2B8A62', '#46AA72', '#1F6F62', '#7CCB86', '#3F8F8E'])]
for m_ in LEAF: nodes(m_)[1].inputs['Specular IOR Level'].default_value = .25
def fern_mesh(name, m, n=8, seed=1):
    r_ = random.Random(seed); vs, fs = [], []
    for f in range(n):
        an = f / n * 6.283 + r_.uniform(-.25, .25); L_ = r_.uniform(.75, 1.1); up = r_.uniform(.7, 1.1); ca, sa = math.cos(an), math.sin(an)
        for k in range(17):
            t = .12 + k / 16 * .88; q = L_ * t; z = up * (t - .78 * t * t) * 1.25; w = .24 * math.sin(math.pi * min(1, t * .92 + .06)) ** .8 * (1 - .35 * t); 
            for s in (-1, 1):
                i = len(vs); e = .028; fx, fz = q + w * .55, z - w * .35
                for (rr_, tt, zz) in ((q - e, 0, z), (q + e, 0, z), (fx + e * .4, s * w, fz), (fx - e * .4, s * w * .96, fz)): vs.append((ca * rr_ - sa * tt, sa * rr_ + ca * tt, zz))
                fs.append((i, i + 1, i + 2, i + 3))
    return mesh(name, vs, fs, m)
def toad(name, c, k=1.0):   # a small toadstool, one unit tall
    st = lathe(name + 's', [(.13, 0), (.10, .3), (.085, .62), (.09, .7)], mat(name + 's', srgb('#FFF1DE'), .6, sub=.3, emit=(c, GL * .12 * k)), 16)
    cp = lathe(name + 'c', [(.05, .62), (.40, .60), (.45, .64), (.42, .74), (.30, .88), (.13, .97), (.01, 1.0)], mat(name + 'c', c, .35, sub=.4, coat=.5, emit=(c, GL * .6 * k)), 28); sp = [ball(f'{name}d{i}', (math.cos(q) * r, math.sin(q) * r, z), (.055, .055, .03), mat(name + 'd', (1, .97, .92), .6), 8) for i, (q, r, z) in enumerate([(4.2, .27, .9), (5.3, .33, .84), (3.4, .35, .82), (4.8, .1, .985), (1.2, .28, .89)])]
    return joined([st, cp] + sp)
CAPS = ['#FF7FC4', '#6FE3FF', '#B58CFF', '#FFD84D', '#7CF0A6']; DEEP = [srgb(c) for c in ['#E6127E', '#0A98DC', '#6426E6', '#F79A00', '#0DB956']]
if want('ground'):
    vs, fs, nx, ny = [], [], 120, 120
    for j in range(ny + 1):
        y = -3.4 + 34 * (j / ny) ** 2.0; half = 5 + (y + 3.4) * .85
        for i in range(nx + 1): x = (i / nx * 2 - 1) * half; vs.append((x, y, height(x, y)))
    for j in range(ny):
        for i in range(nx): q = j * (nx + 1) + i; fs.append((q, q + 1, q + nx + 2, q + nx + 1))
    moss = mat('moss', srgb('#38925E'), 1, noise_amt=.5, noise_scale=1.3, color2=srgb('#1E5E4E')); bump(moss, 9, .8, .06); W.put('ground', mesh('floor', vs, fs, moss))
    # moss tufts: short and dense, longer at the edges of the glade
    greens = [mat(f'g{i}', srgb(c), .7, sub=0) for i, c in enumerate(['#3AA262', '#5CC47A', '#23805A', '#94DE8E'])]
    for m_ in greens: nodes(m_)[1].inputs['Specular IOR Level'].default_value = .2
    tf = [tuft_mesh(f't{i}', greens, 26, .07, (.05, .12), .009, i) for i in range(6)]; pl = []
    for _ in range(11000):
        x, y = rnd.uniform(-215, 615), 436 + 372 * rnd.random() ** .8; p = W.G(x, y); q = noise.noise(Vector((p.x * .7, p.y * .7, 2)))
        s = rnd.uniform(.6, 1.2) * (1 + .7 * q) * (1 + max(0, 520 - y) / 50); e = max(0, 1 - ((x - 205) / 150) ** 2 - ((y - 655) / 62) ** 2); s *= 1 - .62 * min(1, e * 2)
        p.z = height(p.x, p.y) - .01; pl.append((p, s, (0, 0, rnd.random() * 6.28), rnd.randrange(6)))
    W.put('ground', *scatter('tuft', tf, pl))
    # clover and small white stars in the moss
    lp = leaf_mesh('clv', LEAF[1], .95, 1, .1); pl = []
    for _ in range(30):
        cx, cy = rnd.uniform(-190, 590), rnd.uniform(560, 770)
        for _ in range(40):
            p = W.G(cx + rnd.gauss(0, 15), cy + rnd.gauss(0, 7)); p.z = height(p.x, p.y) + rnd.uniform(.04, .09)
            for k in range(3): pl.append((p, .034, (rnd.uniform(-.2, .3), 0, k * 2.094 + rnd.random() * .3), 0))
    W.put('ground', *scatter('clover', [lp], pl))
    st = mat('star', (1, .97, .92), .5, sub=.2, emit=((1, .9, .85), .25 if not night else .5)); vs, fs = [], []
    for k in range(5):
        an = k / 5 * 6.283; ca, sa = math.cos(an), math.sin(an); q = len(vs)
        for u, wv in ((.05, .05), (.6, .26), (1, .02)): vs += [(ca * u - sa * wv, sa * u + ca * wv, .15 * u), (ca * u + sa * wv, sa * u - ca * wv, .15 * u)]
        fs += [(q, q + 1, q + 3, q + 2), (q + 2, q + 3, q + 5, q + 4)]
    sf = mesh('sf', vs, fs, st); pl = []
    for _ in range(260):
        x, y = rnd.uniform(-205, 605), 452 + 330 * rnd.random()
        if abs(x - 205) < 130 and 560 < y < 712 or noise.noise(Vector((x * .013, y * .02, 7))) < -.02: continue
        p = W.G(x, y); p.z = height(p.x, p.y) + rnd.uniform(.06, .12); pl.append((p, rnd.uniform(.028, .045) * (1 + max(0, 520 - y) / 80), (rnd.uniform(.3, .8), rnd.uniform(-.3, .3), rnd.random()), 0))
    W.put('ground', *scatter('stars', [sf], pl))
    # ferns round the glade
    fe = [fern_mesh(f'fern{i}', LEAF[i], 8 + i, i) for i in range(3)]; pl = []
    for x, y, s in [(140, 566, .62), (168, 540, .55), (118, 548, .7), (258, 536, .5), (284, 552, .62), (-86, 640, .8), (-40, 652, .62), (-130, 610, .9), (-170, 660, .8), (430, 566, .9), (470, 600, .8), (520, 580, 1.0), (560, 640, .85), (412, 536, .8), (232, 505, .6), (196, 498, .6), (300, 512, .7), (60, 512, .8), (-60, 520, 1.0), (-150, 520, 1.1), (470, 520, 1.0), (560, 520, 1.2), (150, 492, .7), (90, 494, .8), (262, 492, .7), (340, 498, .8), (20, 640, .4), (142, 604, .36)]:
        p = W.G(x, y); p.z = height(p.x, p.y) - .02; pl.append((p, s * rnd.uniform(.9, 1.1), (0, 0, rnd.random() * 6), rnd.randrange(3)))
    W.put('ground', *scatter('ferns', fe, pl))
    # the fairy ring round the place where Lucky sits
    ring = [toad(f'ring{i}', c) for i, c in enumerate([DEEP[0], DEEP[2], DEEP[1]])]; pl = []
    for i in range(16):
        t = i / 16 * 6.283 + .1; p = W.G(203 + math.cos(t) * 138 + rnd.uniform(-5, 5), 664 + math.sin(t) * 40); p.z = height(p.x, p.y) - .01; pl.append((p, rnd.uniform(.17, .27), (rnd.uniform(-.12, .12), rnd.uniform(-.12, .12), rnd.random() * .8), i % 3))
    for x, y, s, k in [(-52, 668, .3, 0), (-36, 676, .2, 1), (470, 652, .34, 2), (492, 660, .22, 0), (150, 512, .3, 1), (164, 515, .2, 0), (286, 500, .3, 2), (-118, 566, .4, 1), (430, 520, .4, 0), (236, 478, .3, 0), (112, 480, .34, 2)]: p = W.G(x, y); p.z = height(p.x, p.y) - .01; pl.append((p, s, (0, 0, rnd.random()), k))
    W.put('ground', *scatter('ring', ring, pl))
    # stepping stones to the fairy's door
    sm = mat('stone', srgb('#8E88B8'), .9, noise_amt=.35, noise_scale=4); bump(sm, 7, .6)
    for k, (x, y, r) in enumerate([(72, 616, .30), (104, 632, .27), (128, 652, .30)]): p = W.G(x, y); W.put('ground', ball(f'sst{k}', (p.x, p.y, height(p.x, p.y) + .01), (r, r * .8, .06), sm, 24))
    # the tree on the right, and its boughs over the glade
    B = W.G(392, 546); B.z = 0; bk = bark('barkr', '#8A6668', '#4E384C', '#4F9A62', 1.2); t_, _ = trunk('rt', B, .62, .40, 9.6, bk, 3, .1, 110, 100); W.put('ground', t_)
    T = lambda x, y, d=0: W.at(x, y, B.y + W.D + d)
    for i, (p, r) in enumerate([([(388, 150), (346, 76), (312, 6), (290, -60)], [.3, .22, .14, .06]), ([(392, 90), (440, 10), (510, -50), (590, -70)], [.3, .2, .12, .06]), ([(394, 170), (450, 120), (500, 110), (560, 90)], [.2, .14, .09, .05]), ([(338, 60), (318, 66), (296, 60)], [.08, .05, .025])]): W.put('ground', tube(f'rb{i}', [T(x, y, -.1 * i) for x, y in p], r, bk))
    u = (B.y + W.D) / W.k; W.put('ground', *crown('rc', T(392, 20), [((dx * u, dd, -dy * u), r * u) for dx, dy, r, dd in [(-52, -70, 52, 0), (0, -110, 84, .3), (90, -60, 84, 0), (170, 10, 70, -.2), (-84, -128, 50, .2), (60, 60, 56, -.4), (140, 80, 50, -.3), (204, -90, 80, 0)]], LEAF, n=11500, size=.135, seed=5, droop=.5))
    # ivy hangs from the bough
    iv = leaf_mesh('ivy', LEAF[3], .8, 1, .2); pl = []
    for x, y, l in [(326, 60, 80), (300, 58, 44), (430, 60, 110), (352, 100, 60)]:
        for q in range(int(l / 5)): p = T(x + 4 * math.sin(q * .7 + x), y + q * 5, -.5); pl.append((p, .15 * rnd.uniform(.7, 1.1), (rnd.uniform(1.8, 2.6), rnd.uniform(-.6, .6), rnd.uniform(-1, 1) + (1.6 if q % 2 else -1.6)), 0))
    W.put('ground', *scatter('ivy', [iv], pl))

# ---- the hollow tree ----
BX, BY = 38, 592; TB = W.G(BX, BY); TB.z = 0; U = W.unit(BY); D_ = TB.y + W.D
Z = lambda y: (BY - y) * U   # the height on the trunk of the drawing's y
tb = bark('bark', '#A87C6E', '#5E3F4C', '#4F9A62', 1.0)
tr, front = trunk('ht', TB, .92, .60, 8.4, tb, 0, .10)
def on(x, y, out=0.0):   # the point of its front seen at the drawing's (x, y)
    d = D_
    for _ in range(4): d = TB.y - front(max(0, W.at(x, y, d).z))[1] - out + W.D
    return W.at(x, y, d)
FX = lambda x, dy: Vector(((x - 200) * (D_ - dy) / W.k, TB.y - dy, 0))   # on the ground, dy in front of its middle
if want('tree'):
    W.put('tree', tr); T = lambda x, y, d=0: W.at(x, y, D_ + d)
    for i, (p, r) in enumerate([([(30, 60), (-40, -20), (-120, -70), (-196, -90)], [.42, .3, .18, .08]), ([(40, 40), (70, -40), (112, -92), (156, -122)], [.36, .24, .14, .05]), ([(34, 40), (24, -60), (40, -150), (30, -210)], [.4, .28, .2, .1]), ([(8, 110), (-60, 80), (-120, 86), (-180, 70)], [.2, .14, .09, .04]), ([(66, 90), (108, 52), (140, 48)], [.16, .1, .04])]): W.put('tree', tube(f'hb{i}', [T(x, y, -.12 * i) for x, y in p], r, tb))
    W.put('tree', *crown('hc', T(20, 0), [((dx * U, dd, -dy * U), r * U) for dx, dy, r, dd in [(0, -110, 100, .3), (-90, -60, 90, 0), (-170, -30, 74, 0), (70, -90, 74, 0), (118, -120, 46, .1), (98, -26, 34, -.3), (112, 34, 24, -.3), (-110, 70, 56, -.4), (-190, 70, 60, -.2), (0, -10, 70, -.6), (-60, 20, 50, -.6)]], LEAF, n=15000, size=.108, seed=8, droop=.5))
    iv = leaf_mesh('ivyh', LEAF[3], .8, 1, .2); pl = []
    for x, y, l in [(78, 60, 150), (-8, 100, 170), (106, 48, 70), (134, 52, 40), (-70, 100, 90)]:
        for q in range(int(l / 5)): p = T(x + 4 * math.sin(q * .6 + x), y + q * 5, -1.05); pl.append((p, .115 * rnd.uniform(.7, 1.1), (rnd.uniform(1.8, 2.6), rnd.uniform(-.6, .6), rnd.uniform(-1, 1) + (1.6 if q % 2 else -1.6)), 0))
    W.put('tree', *scatter('ivyh', [iv], pl))
    # the owl's hollow
    c = on(44, 420); W.put('tree', ball('hollow', c + Vector((0, .05, 0)), (.375, .10, .45), mat('dark', srgb('#1B1022'), 1), 40), tube('lip', [c + Vector((.385 * math.cos(q), -.03 - .03 * math.sin(q), .455 * math.sin(q))) for q in [i / 30 * 6.2832 for i in range(31)]], [.075 + .02 * math.sin(i * 1.3) for i in range(31)], tb, 12))
    # the fairy's house: a porch with an arched doorway, warm inside
    P = FX(52, 1.10); wood = mat('wood', srgb('#B98A55'), .7, noise_amt=.35, noise_scale=6); bump(wood, 6, .5, .02, 5, (4, 4, .6))
    W.put('tree', *moved(P, slab('porch', archway(.86, .92), .06, .7, tb, .03), slab('in', archway(.60, .76), .045, .07, lamp('in', WARM, 2.2 if not night else 3.4), 0), slab('dim', [(-.2, 0), (.2, 0), (.2, .02), (-.2, .02)], .04, .05, wood, 0)))
    W.put('tree', *moved(P, tube('jamb', [(-.335, .03, -.02), (-.335, .03, .25), (-.335, .03, .44)] + [(.335 * math.cos(q), .03, .47 + .335 * math.sin(q)) for q in [math.pi - i / 12 * math.pi for i in range(13)]] + [(.335, .03, .44), (.335, .03, .25), (.335, .03, -.02)], .05, wood, 12)))
    w0 = on(52, 506, .15); W.put('tree', ball('pane', w0, (.13, .05, .13), lamp('pane', WARM, 2.0 if not night else 3.6), 24), tube('ringw', [w0 + Vector((.145 * math.cos(q), -.02, .145 * math.sin(q))) for q in [i / 20 * 6.2832 for i in range(21)]], .032, wood), box('cr1', w0 + Vector((0, -.055, 0)), (.27, .02, .022), wood, bevel=.004), box('cr2', w0 + Vector((0, -.055, 0)), (.022, .02, .27), wood, bevel=.004))
    sm = mat('step', srgb('#A9A2CC'), .9, noise_amt=.3, noise_scale=5); bump(sm, 8, .5); W.put('tree', *moved(P, ball('step1', (0, -.10, .0), (.42, .2, .075), sm, 28), ball('step2', (.03, -.30, -.03), (.50, .22, .07), sm, 28)))
    # a lantern on a root, and toadstools by the step
    l0 = FX(100, 1.22) + Vector((0, 0, .02)); ir = mat('iron', srgb('#3C2E44'), .5, metal=.6); W.put('tree', *moved(l0, cyl('lb', (0, 0, .03), .10, .05, ir, seg=16), cyl('lg', (0, 0, .15), .07, .18, lamp('lg', WARM, 2.6 if not night else 5), seg=16, bevel=0), cyl('lr', (0, 0, .29), .11, .10, ir, r2=.02, seg=16), tube('lh', [(-.05, 0, .33), (0, 0, .42), (.05, 0, .33)], .01, ir)), *[cyl(f'lp{k}', l0 + Vector((.075 * math.cos(k * 1.571), .075 * math.sin(k * 1.571), .15)), .009, .2, ir, seg=6, bevel=0) for k in range(4)])
    ts = [toad('dt0', srgb('#FF3B48')), toad('dt1', DEEP[3])]; pl = [(FX(x, dy), s, (0, r, 0), k) for x, dy, s, r, k in [(2, 1.25, .30, -.1, 0), (-12, 1.3, .20, .12, 0), (-52, 1.1, .26, 0, 1), (124, 1.0, .20, .1, 0)]]; W.put('tree', *scatter('dts', ts, pl))
    # moss and grass at its foot
    gg = [mat(f'tg{i}', srgb(c), .6) for i, c in enumerate(['#3FA878', '#5CC48C', '#2C8268'])]; pr = [tuft_mesh(f'tt{i}', gg, 28, .07, (.05, .13), .009, 70 + i) for i in range(3)]; pl = []
    for _ in range(170):
        an = rnd.uniform(3.2, 6.2); r = rnd.uniform(1.12, 1.55); x = TB.x + r * math.cos(an)
        if abs(x - P.x) < .42: continue
        pl.append((Vector((x, TB.y + r * .95 * math.sin(an), .0)), rnd.uniform(.9, 1.5), (0, 0, rnd.random() * 6), rnd.randrange(3)))
    W.put('tree', *scatter('foot', pr, pl))
DP = FX(52, 1.10)
if want('door'):   # five painted planks, iron hinges, a round pane, a brass knob
    paintm = [mat(f'pl{i}', srgb(c), .6, noise_amt=.18, noise_scale=7) for i, c in enumerate(['#E8506F', '#DF4566', '#EC5C78'])]; ps = []
    for i in range(5):
        x0, x1 = -.295 + i * .118 + .004, -.295 + (i + 1) * .118 - .004; tp = lambda x: .46 + math.sqrt(max(0, .30 ** 2 - x * x)); ps.append(slab(f'plank{i}', [(x0, .012), (x1, .012)] + [(x1 + (x0 - x1) * q / 5, tp(x1 + (x0 - x1) * q / 5)) for q in range(6)], -.02, .03, paintm[i % 3], .008))
    ir = mat('hinge', srgb('#3C2E44'), .45, metal=.7)
    ps += [box(f'hg{k}', (-.10, -.032, z), (.36, .018, .035), ir, bevel=.008) for k, z in enumerate((.17, .50))] + [ball('knob', (.21, -.05, .33), .032, mat('brass', srgb('#FFC23A'), .25, metal=.9), 16), ball('eye', (.0, -.025, .60), (.075, .02, .075), lamp('eye', WARM, 1.6 if not night else 3), 20), tube('eyer', [(.082 * math.cos(q), -.03, .60 + .082 * math.sin(q)) for q in [i / 16 * 6.2832 for i in range(17)]], .014, ir)]
    W.put('door', *moved(DP, *ps))

# ---- the owl ----
OC = on(44, 420, .08); br, br2, pale_ = mat('ow1', srgb('#CE8E58'), .9), mat('ow2', srgb('#9A6342'), .9), mat('ow3', srgb('#FBE6C6'), .9)
def feathers(name, c, r, mats, n, size, seed, keep=lambda v: True):
    r_ = random.Random(seed); pr = [leaf_mesh(f'{name}{i}', m, .55, 1, .1) for i, m in enumerate(mats)]; pl = []
    for i in range(n):
        q = r_.random() * 6.283; z = r_.uniform(-1, 1); s = math.sqrt(1 - z * z); v = Vector((s * math.cos(q), s * math.sin(q), z))
        if v.y > .35 or not keep(v): continue
        p = Vector(c) + Vector((v.x * r[0], v.y * r[1], v.z * r[2])); nr = Vector((v.x / r[0], v.y / r[1], v.z / r[2])).normalized(); down = (Vector((0, 0, -1)) - nr * (-nr.z)).normalized() if abs(nr.z) < .98 else Vector((0, -1, 0)); yv = (down + nr * .22).normalized(); xv = yv.cross(nr).normalized(); R_ = Matrix((xv, yv, xv.cross(yv))).transposed(); pl.append((p + nr * .004, size * r_.uniform(.8, 1.2), R_, r_.randrange(len(mats))))
    return scatter(name, pr, pl)
o_c = lambda x, y, out=0.0: W.at(x, y, OC.y - out + W.D)
if want('owl'):
    b = o_c(44, 432, .06); h_ = o_c(44, 405, .12)
    W.put('owl', ball('obody', b, (.235, .16, .31), br2, 32), ball('ohead', h_, (.255, .19, .205), br2, 32), *feathers('fb', b, (.24, .165, .315), [br, br2], 520, .085, 1, lambda v: not (abs(v.x) < .6 and v.y < -.3)), *feathers('fc', b, (.236, .166, .312), [pale_, pale_, mat('ow4', srgb('#E2B98A'), .9)], 1500, .07, 2, lambda v: abs(v.x) < .62 and v.y < -.3), *feathers('fh', h_, (.26, .195, .21), [br, br2, br], 560, .062, 3))
    for s in (-1, 1):
        W.put('owl', cyl(f'tuft{s}', h_ + Vector((s * .175, -.02, .20)), .06, .17, br2, r2=.004, rot=(0, s * .42, 0), seg=12, bevel=0)); w_ = ball(f'wing{s}', b + Vector((s * .215, -.05, .0)), (.06, .11, .235), br2, 24); w_.rotation_euler = (0, s * -.16, 0); W.put('owl', w_, *feathers(f'fw{s}', b + Vector((s * .215, -.05, .0)), (.065, .115, .24), [br2, br], 190, .085, 5 + s))
EY = [(34.6, 404), (53.4, 404)]
if want('owlface'):
    cream = mat('disc', srgb('#FBE9CD'), .9, noise_amt=.15, noise_scale=14, color2=srgb('#E8C79C')); amb = mat('iris', srgb('#FF9A08'), .5, emit=(srgb('#FF8A08'), .35 if not night else .8)); blk = mat('pup', (.01, .008, .012), .08, coat=1); wh = lamp('cat', (1, 1, 1), 1.2)
    for k, (x, y) in enumerate(EY):
        s = -1 if k == 0 else 1; e = o_c(x, y, .30); d = ball(f'disc{k}', e + Vector((s * .005, .05, 0)), (.135, .045, .14), cream, 32); d.rotation_euler = (0, 0, s * .18); W.put('owlface', d, ball(f'iris{k}', e, (.078, .045, .078), amb, 28), ball(f'pup{k}', e + Vector((-s * .004, -.03, 0)), (.046, .026, .046), blk, 24), ball(f'ct{k}', e + Vector((-.02, -.055, .024)), .012, wh, 10))
    be = o_c(44, 409, .36); W.put('owlface', cyl('beak', be + Vector((0, 0, -.02)), .038, .10, mat('beak', srgb('#F08A24'), .4, coat=.3), r2=.004, rot=(math.pi + .25, 0, 0), seg=14, bevel=0))
if want('owlrim'):   # the lip in front of its feet, and the claws holding it
    c = on(44, 420, .12); W.put('owlrim', tube('rim', [c + Vector((.40 * math.cos(q), -.10, .455 * math.sin(q) + .02)) for q in [math.pi * 1.12 + i / 14 * math.pi * .76 for i in range(15)]], [.03 + .055 * math.sin(math.pi * i / 14) for i in range(15)], tb, 12)); cl = mat('claw', srgb('#E88A2A'), .5)
    for s in (-1, 1):
        for k in range(3): q = c + Vector((s * .085 + (k - 1) * .042, -.13, -.375)); W.put('owlrim', tube(f'cl{s}{k}', [q + Vector((0, .04, .05)), q + Vector((0, -.055, .035)), q + Vector((0, -.06, -.03))], [.02, .021, .009], cl))

# ---- the glowing mushrooms: every colour they may take ----
def shroom(group, x, y, r, c, tilt=0.0, seed=1):
    p = W.G(x, y); p.z = height(p.x, p.y) - .02; u = W.unit(y); s = r * u; e = link(bpy.data.objects.new(group, None)); e.location = p; e.scale = (s,) * 3; e.rotation_euler = (0, tilt, 0)
    stem = lathe(group + 's', [(.30, 0), (.34, .06), (.27, .3), (.215, .6), (.21, .9), (.25, 1.02)], bump(mat(group + 's', srgb('#FFF0DD'), .6, sub=.4, emit=(mix(c, (1, .9, .8), .5), GL * .16)), 5, .4, .04, 4, (3, 3, .5)), 36, lambda an, t: 1 + .05 * math.sin(an * 7 + 3 * t))
    sk = lathe(group + 'k', [(.225, .80), (.36, .72), (.385, .70), (.36, .735), (.22, .83)], mat(group + 'k', srgb('#FFF4E6'), .6, sub=.3), 48, lambda an, t: 1 + (.05 * math.sin(an * 11) if .2 < t < .8 else 0))
    # under the cap: pale gills with light between them
    vs, fs = [], []; N = 132
    for i in range(N): an = i / N * 6.2832; h = .05 if i % 2 else 0; vs += [(.2 * math.cos(an), .2 * math.sin(an), .99 + h * .5), (.93 * math.cos(an), .93 * math.sin(an), .915 + h)]
    for i in range(N): j = (i + 1) % N; fs.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    gi = mesh(group + 'g', vs, fs, mat(group + 'g', mix(c, (1, .92, .85), .62), .7, emit=(mix(c, (1, .9, .8), .35), GL * .55)), False)
    pr = [(.90, .90), (.985, .905), (1.01, .94), (.99, 1.0)] + [(.985 * math.cos(q) ** .85, 1.0 + .66 * math.sin(q) ** .95) for q in [i / 16 * 1.555 for i in range(1, 17)]]
    cm = mat(group + 'c', c, .28, sub=.3, coat=.7, emit=(c, GL * .5)); t, b = nodes(cm); b.inputs['Subsurface Radius'].default_value = (1, .6, .6); b.inputs['Subsurface Scale'].default_value = .15; cp = lathe(group + 'c', pr, cm, 64, lambda an, t: 1 + .012 * math.sin(an * 5 + seed))
    dots = []; dm = mat(group + 'd', (1, .98, .95), .5, sub=.2, emit=((1, .95, .92), GL * .3)); r_ = random.Random(seed)
    for q, lt, w in [(4.45, .62, .15), (5.35, .36, .12), (3.65, .40, .13), (4.95, 1.02, .125), (4.05, 1.0, .09), (5.9, .72, .11), (3.05, .78, .10), (4.75, .22, .075), (5.75, .20, .06), (3.25, .17, .07), (1.5, .7, .13), (4.2, .16, .05)]:
        n_ = Vector((math.cos(lt) * math.cos(q), math.cos(lt) * math.sin(q), math.sin(lt))); o = ball(f'{group}d{len(dots)}', (.985 * math.cos(lt) ** .85 * math.cos(q), .985 * math.cos(lt) ** .85 * math.sin(q), 1.0 + .66 * math.sin(lt) ** .95), (w, w * .92, .035), dm, 16); o.rotation_euler = Vector((n_.x, n_.y, n_.z * 1.35)).to_track_quat('Z', 'Y').to_euler(); dots.append(o)
    parts = [stem, sk, gi, cp] + dots
    for o in parts: o.parent = e
    W.put(group, *parts)
SH = [(350, 688, 45, 0), (299, 676, 23, .10), (394, 694, 17, -.08)]   # x, foot, radius
OWN = [0, 1, 2]
for n, (x, y, r, tl) in enumerate(SH):
    for c in range(5):
        if want(f'm{n}c{c}') or (c == OWN[n] and want('ground')): shroom(f'm{n}c{c}', x, y, r, DEEP[c], tl, n + 1)

# ---- the bluebells: their stems and leaves, and one bell of each blue to hang on them ----
BD = W.G(345, 562); bd = BD.y + W.D; bu = bd / W.k; Q = lambda x, y, d=0: W.at(x, y, bd + d)
STEMS = [(312, 562, 320, 494, 1), (340, 564, 344, 476, 1), (366, 562, 366, 500, 1), (328, 563, 314, 522, -1)]
if want('stems'):
    sg = mat('stem', srgb('#4FA86A'), .5, sub=.1); lg = [mat(f'bl{i}', srgb(c), .5, sub=.1) for i, c in enumerate(['#2F8F66', '#4DB57E'])]
    for i, (bx, by, tx, ty, s) in enumerate(STEMS): W.put('stems', tube(f'st{i}', [Q(bx, by), Q(bx - s * 2, (by + ty) / 2), Q(tx - s, ty + 8), Q(tx + s * 9, ty - 4), Q(tx + s * 21, ty - 1), Q(tx + s * 28, ty + 7)], [1.7 * bu, 1.5 * bu, 1.3 * bu, 1.1 * bu, .9 * bu, .6 * bu], sg))
    for i, (bx, tx, ty, w) in enumerate([(306, 288, 520, 6), (318, 300, 502, 6), (332, 330, 498, 6), (350, 372, 508, 7), (358, 392, 520, 7), (322, 340, 528, 6), (370, 398, 536, 6)]):
        vs, fs = [], []; N = 10
        for k in range(N + 1): t = k / N; x = bx + (tx - bx) * t ** 1.7; y = 564 + (ty - 564) * (t ** .8); ww = w * math.sin(math.pi * min(.97, .16 + t * .84)) ** .7; vs += [Q(x - ww / 2, y, -.12), Q(x, y + 1, .0 - .05), Q(x + ww / 2, y, -.12)]
        for k in range(N):
            for j in range(2): q = k * 3 + j; fs.append((q, q + 1, q + 4, q + 3))
        W.put('stems', mesh(f'bl{i}', vs, fs, lg[i % 2]))
for i, c in enumerate(['#5B57E8', '#8E6BFF']):   # hung at (320 + 40 i, 500), 17 high
    if want(f'bell{i}'):
        cc = srgb(c); vs = []; seg = 48; prof = [(.10, 0), (.30, -.04), (.42, -.18), (.45, -.40), (.44, -.62), (.52, -.80), (.70, -.92), (.80, -.95)]; m = mat(f'bell{i}', cc, .4, sub=.4, coat=.25, emit=(cc, GL * .35), noise_amt=.2, noise_scale=2); nodes(m)[1].inputs['Subsurface Scale'].default_value = .1
        b = lathe(f'bell{i}', [(r, z) for r, z in prof], m, seg, lambda an, t: 1 + (.16 * abs(math.cos(an * 3)) if t > .8 else .05 * math.cos(an * 6) * t)); b.data.polygons.foreach_set('use_smooth', [True] * len(b.data.polygons)); cp = ball(f'cup{i}', (0, 0, -.02), (.14, .14, .10), mat('cup', srgb('#4FA86A'), .5), 14); cl = ball(f'clap{i}', (0, 0, -.92), .10, mat('clap', srgb('#FFE9A0'), .5, emit=(srgb('#FFD96A'), GL * .6)), 12)
        e = link(bpy.data.objects.new(f'be{i}', None)); e.location = Q(320 + 40 * i, 500, -.3); e.scale = (21 * bu,) * 3; e.rotation_euler = (.16, 0, .2)
        for o in (b, cp, cl): o.parent = e
        W.put(f'bell{i}', b, cp, cl)

# ---- dark ferns and grass right at the glass ----
if want('near'):
    dk = [mat(f'dk{i}', srgb(c), .7) for i, c in enumerate(['#1F6A5C', '#2A8168', '#185249'])]; fe = [fern_mesh(f'nf{i}', dk[i], 9, 60 + i) for i in range(3)]; pl = []
    for x, y, s in [(-150, 800, .52), (-60, 806, .44), (10, 812, .34), (380, 812, .33), (450, 806, .44), (540, 800, .54), (-190, 790, .5), (590, 796, .5)]: pl.append((W.G(x, y), s, (0, 0, rnd.random() * 6), rnd.randrange(3)))
    W.put('near', *scatter('nferns', fe, pl)); pr = [tuft_mesh(f'nt{i}', dk, 30, .1, (.12, .3), .012, 40 + i) for i in range(4)]
    W.put('near', *scatter('ngrass', pr, [(W.G(rnd.uniform(-210, 610), rnd.uniform(786, 815)), rnd.uniform(.4, .75), (0, 0, rnd.random() * 6), rnd.randrange(4)) for _ in range(120)]))

# ---- shafts of moonlight: sheets of light, clear at their edges and at the foot ----
def shaft(name, top, foot, c, k, d=9.0, seed=0):   # top and foot: (x left, x right, y)
    vs, fs, u_, v_, N, M = [], [], [], [], 16, 16
    for j in range(M + 1):
        v = j / M
        for i in range(N + 1): u = i / N; l = top[0] + (foot[0] - top[0]) * v; q = top[1] + (foot[1] - top[1]) * v; vs.append(W.at(l + (q - l) * u, top[2] + (foot[2] - top[2]) * v, d)); u_.append(u); v_.append(v)
    for j in range(M):
        for i in range(N): q = j * (N + 1) + i; fs.append((q, q + 1, q + N + 2, q + N + 1))
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N_ = lambda q: t.nodes.new(q); L = t.links.new
    o = mesh(name, vs, fs, m)
    for n_, l in (('u', u_), ('v', v_)): o.data.attributes.new(n_, 'FLOAT', 'POINT').data.foreach_set('value', l)
    def mth(op, a_, b_): q = N_('ShaderNodeMath'); q.operation = op; [L(x, q.inputs[i]) if hasattr(x, 'node') else setattr(q.inputs[i], 'default_value', x) for i, x in enumerate((a_, b_))]; return q.outputs[0]
    def attr(n_): q = N_('ShaderNodeAttribute'); q.attribute_name = n_; return q.outputs['Fac']
    u, v = attr('u'), attr('v'); cb = N_('ShaderNodeCombineXYZ'); L(mth('MULTIPLY', u, 7.0), cb.inputs[0]); L(mth('MULTIPLY', v, .8), cb.inputs[1]); cb.inputs[2].default_value = seed; no = N_('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1; no.inputs['Detail'].default_value = 2; L(cb.outputs[0], no.inputs['Vector'])
    edge = mth('POWER', mth('MULTIPLY', mth('MULTIPLY', u, mth('SUBTRACT', 1.0, u)), 4.0), 1.6); fall = mth('MULTIPLY', mth('POWER', mth('SUBTRACT', 1.0, v), 1.1), mth('MINIMUM', mth('MULTIPLY', v, 9.0), 1.0)); al = mth('MULTIPLY', mth('MULTIPLY', mth('MULTIPLY', edge, fall), mth('ADD', mth('MULTIPLY', no.outputs['Fac'], 1.3), -.1)), k)
    e = N_('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); e.inputs[1].default_value = 1.0; tr_ = N_('ShaderNodeBsdfTransparent'); mx = N_('ShaderNodeMixShader'); L(al, mx.inputs[0]); L(tr_.outputs[0], mx.inputs[1]); L(e.outputs[0], mx.inputs[2]); out = N_('ShaderNodeOutputMaterial'); L(mx.outputs[0], out.inputs[0]); return o
if want('beam'):
    bc = {'day': (1, .93, .86), 'dusk': (1, .80, .66), 'night': (.62, .78, 1)}[LIGHT]
    W.put('beam', shaft('b0', (208, 244, 40), (70, 250, 660), bc, .85, 9.0, 1), shaft('b1', (226, 262, 40), (236, 380, 640), bc, .60, 9.3, 5), shaft('b2', (196, 226, 40), (-70, 60, 600), bc, .50, 9.6, 9))

W.casts = {'ground': ['tree', 'm0c0', 'm1c1', 'm2c2'], 'tree': []}
W.render(OUT, ONLY, SPP)
