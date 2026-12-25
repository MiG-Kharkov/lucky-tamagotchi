# The night behind sleeping Lucky: a moonlit meadow with a pond, misty hills, a cottage with one window lit.  day only
#   Blender -b -P worlds/night.py -- <out> day [px] [spp] [layers,…]
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from world import *
a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = int(a[3]) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
W = World(PX, 'night'); rnd = random.Random(11)
want = lambda n: not ONLY or n in ONLY
# the moon stands behind on the right: it edges the grass and the leaves with light
sun = bpy.data.objects['sun']; sun.rotation_euler = tuple(math.radians(v) for v in (-58, 0, -30)); sun.data.energy = 2.9; sun.data.color = (.62, .74, 1.0)
bg = bpy.context.scene.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.085, .12, .34, 1); bg.inputs[1].default_value = .8
W.sc.view_settings.exposure = .25
MOON = (292, 22)

POND = (366, 552)                      # its middle on the drawing
pc = W.G(*POND)
def pond(x, y): return math.hypot((x - pc.x) / 1.5, (y - pc.y) / 2.1) + .10 * math.sin(math.atan2(y - pc.y, x - pc.x) * 3 + 1)   # < 1: water
def height(x, y):
    f = sstep(2.0, 9.0, y + 1.5); h = (noise.noise(Vector((x * .16, y * .13, 5))) * .34 + noise.noise(Vector((x * .5, y * .4, 2))) * .07) * (.18 + f)
    p = pond(x, y); return h * sstep(.9, 2.2, p) - .16 * (1 - sstep(.82, 1.12, p))
def ground_mesh(m, y0=-3.4, y1=70, nx=150, ny=170):
    vs, fs = [], []
    for j in range(ny + 1):
        t = j / ny; y = y0 + (y1 - y0) * t ** 2.4; half = 5.0 + (y - y0) * .85
        for i in range(nx + 1): x = (i / nx * 2 - 1) * half; vs.append((x, y, height(x, y)))
    for j in range(ny):
        for i in range(nx): q = j * (nx + 1) + i; fs.append((q, q + 1, q + nx + 2, q + nx + 1))
    return mesh('ground', vs, fs, m)
# a surface that fades into the mist lying in the valleys: thick at its foot (z0), thin at its top (z1)
def misty(name, color, mist, z0, z1, foot, top, rough=1.0, var=.3, scale=.4):
    m = mat(name, color, rough, noise_amt=var, noise_scale=scale); t = m.node_tree; b = t.nodes['Principled BSDF']; out = t.nodes['Material Output']
    g = t.nodes.new('ShaderNodeNewGeometry'); s = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeMapRange'); e = t.nodes.new('ShaderNodeEmission'); x = t.nodes.new('ShaderNodeMixShader')
    r.inputs['From Min'].default_value = z0; r.inputs['From Max'].default_value = z1; r.inputs['To Min'].default_value = foot; r.inputs['To Max'].default_value = top; r.interpolation_type = 'SMOOTHSTEP'
    e.inputs[0].default_value = (*mist, 1); t.links.new(g.outputs['Position'], s.inputs[0]); t.links.new(s.outputs['Z'], r.inputs['Value']); t.links.new(r.outputs[0], x.inputs[0])
    t.links.new(b.outputs[0], x.inputs[1]); t.links.new(e.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], out.inputs['Surface']); return m

# a leaf or a blade lets the light behind it through
def leafy(name, color, thru=.5, rough=.5):
    m = mat(name, color, rough); t = m.node_tree; tr = t.nodes.new('ShaderNodeBsdfTranslucent'); tr.inputs[0].default_value = (*color, 1); x = t.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value = thru
    t.links.new(t.nodes['Principled BSDF'].outputs[0], x.inputs[1]); t.links.new(tr.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], t.nodes['Material Output'].inputs['Surface']); return m
# round trees far off: all their leaves are one scatter; trees: (foot, radius, height)
def grove(name, trees, mats, n=420, size=.17, seed=1):
    rn = random.Random(seed); protos = [leaf_mesh(f'{name}p{i}', m, .7) for i, m in enumerate(mats)]; pl = []
    for foot, r, h in trees:
        lumps = [(Vector((rn.uniform(-.45, .45) * r, rn.uniform(-.3, .3) * r, h * rn.uniform(.35, .8))), r * rn.uniform(.45, .7)) for _ in range(6)]
        for _ in range(int(n * r * r)):
            c, q = rn.choice(lumps); v = Vector((rn.gauss(0, 1), rn.gauss(0, 1), rn.gauss(0, 1))).normalized(); pl.append((foot + c + v * q * rn.random() ** .2, size * rn.uniform(.7, 1.3), (rn.random() * 6, rn.random() * 6, rn.random() * 6), rn.randrange(len(mats))))
    return scatter(name, protos, pl)

if want('ground'):
    W.put('ground', ground_mesh(mat('soil', srgb('#1D4038'), .95, noise_amt=.4, noise_scale=1.2, color2=srgb('#143230'))))
    # still water with the moon in it: the disc hangs where the mirror shows it at the pond, and only the water sees it
    w = mat('water', (.012, .03, .075), .06); wn = w.node_tree.nodes; bump = wn.new('ShaderNodeBump'); nz = wn.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.0; bump.inputs['Strength'].default_value = .05
    tc = wn.new('ShaderNodeTexCoord'); mp = wn.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.9, 5, 1); w.node_tree.links.new(tc.outputs['Object'], mp.inputs[0]); w.node_tree.links.new(mp.outputs[0], nz.inputs['Vector'])
    w.node_tree.links.new(nz.outputs[0], bump.inputs['Height']); w.node_tree.links.new(bump.outputs[0], wn['Principled BSDF'].inputs['Normal'])
    N = 64; W.put('ground', mesh('water', [(pc.x + 1.75 * math.cos(k / N * 6.283), pc.y + 2.4 * math.sin(k / N * 6.283), -.055) for k in range(N)], [tuple(range(N))], w, False))
    eye = W.cam.location; hit_ = W.G(346, 552); hit_.z = -.055; d = hit_ - eye; d.z = -d.z; d.normalize()
    mo = ball('mirror', hit_ + d * 30, (.95, .95, 1.5), mat('mir', (0, 0, 0), 1, emit=((1, .93, .74), 9)), 24); W.put('mirror', mo); mo.visible_diffuse = False
    greens = [leafy(f'g{i}', srgb(c)) for i, c in enumerate(['#4C8A64', '#5F9F74', '#3F7A62', '#8ABFA0'])]
    tufts = [tuft_mesh(f't{i}', greens, 30, .055, (.07, .15), .0072, i) for i in range(6)]; pl = []
    for _ in range(24000):
        x, y = rnd.uniform(-215, 615), 432 + 374 * rnd.random() ** 1.15
        p = W.G(x, y); q = pond(p.x, p.y)
        if q < 1.04: continue
        p.z = height(p.x, p.y) - .01; s = rnd.uniform(.75, 1.35) * (1 + .5 * noise.noise(Vector((p.x * .9, p.y * .9, 0)))) * (1 + max(0, (520 - y)) / 60)
        if abs(x - 200) < 118 and 596 < y < 690: s *= .55
        pl.append((p, s, (0, 0, rnd.random() * 6.28), rnd.randrange(6)))
    W.put('ground', *scatter('grass', tufts, pl))
    # reeds at the far side of the pond, a few closed white flowers, stones at the water
    reed = [tuft_mesh(f'r{i}', greens[:3], 16, .05, (.35, .75), .009, 20 + i) for i in range(3)]; pl = []
    for _ in range(46):
        an = rnd.choice([rnd.uniform(.2, 1.2), rnd.uniform(2.3, 3.4)]); r = rnd.uniform(1.0, 1.14); x, y = pc.x + 1.5 * r * math.cos(an), pc.y + 2.1 * r * math.sin(an); pl.append((Vector((x, y, -.08)), rnd.uniform(.6, 1.1), (0, 0, rnd.random() * 6), rnd.randrange(3)))
    W.put('ground', *scatter('reed', reed, pl))
    st = mat('stone', srgb('#7C869C'), .85, noise_amt=.35, noise_scale=6)
    for i, (an, r, s) in enumerate([(3.6, 1.1, .17), (3.95, 1.13, .11), (5.6, 1.1, .14), (4.8, 1.12, .09), (.1, 1.1, .12)]):
        o = ball(f'st{i}', (pc.x + 1.5 * r * math.cos(an), pc.y + 2.1 * r * math.sin(an), .0), (s * 1.3, s, s * .7), st, 20); o.rotation_euler = (0, .1, an); W.put('ground', o)
    pm = mat('petal', srgb('#F2F4FF'), .5, sub=.3, emit=((.7, .8, 1), .12)); vs, fs = [], []; N = 6
    for k in range(N):
        an = k / N * 6.283; ca, sa = math.cos(an), math.sin(an); q = len(vs)
        for u, wv, z in ((.05, .10, 0), (.5, .30, .5), (.8, .10, 1.0)): vs += [(ca * u - sa * wv, sa * u + ca * wv, z), (ca * u + sa * wv, sa * u - ca * wv, z)]
        fs += [(q, q + 1, q + 3, q + 2), (q + 2, q + 3, q + 5, q + 4)]
    f = mesh('bud', vs, fs, pm); pl = []
    for _ in range(190):
        x, y = rnd.uniform(-205, 605), 455 + 330 * rnd.random() ** 1.0
        p = W.G(x, y)
        if (abs(x - 200) < 125 and 560 < y < 700) or pond(p.x, p.y) < 1.1: continue
        p.z = height(p.x, p.y) + rnd.uniform(.09, .15); pl.append((p, rnd.uniform(.03, .05) * (1 + max(0, 520 - y) / 90), (rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), rnd.random() * 6), 0))
    W.put('ground', *scatter('buds', [f], pl))

if want('far'):
    bands = [('#2E5A48', '#27506A', 26, 2.8, .32, .02), ('#2F5670', '#3F68A0', 48, 9.0, .62, .16), ('#48689C', '#5F80C0', 92, 26.0, .85, .42)]
    for i, (c, mist, y, hh, foot, top) in enumerate(bands):
        vs, fs, N, M = [], [], 100, 14; half = y * .85 + 12
        def ridge(x): return hh * (.55 + .45 * noise.noise(Vector((x * (1.6 / half) * 1.5 + i * 5.1 + 2.2, i, 0))))
        for j in range(M + 1):
            t = j / M
            for k in range(N + 1): x = (k / N * 2 - 1) * half; vs.append((x, y + t * y * .35, ridge(x) * math.sin(t * math.pi / 2) - .15))
        for j in range(M):
            for k in range(N): q = j * (N + 1) + k; fs.append((q, q + 1, q + N + 2, q + N + 1))
        ms = tuple(v * .8 for v in srgb(mist)); W.put('far', mesh(f'hill{i}', vs, fs, misty(f'hill{i}', srgb(c), ms, 0, hh * .95, foot, top)))
        bush = misty(f'bush{i}', srgb(['#2C5B40', '#2F5B5E', '#456896'][i]), ms, 0, hh * .95, foot * .7, top * .8, scale=1.4)
        trees = []
        for k in range([26, 40, 26][i]):
            x = rnd.uniform(-half * .8, half * .8); t = rnd.choice([.3, .62, .95]) + rnd.uniform(-.03, .03); r = rnd.uniform(.7, 1.3) * [.9, 1.5, 2.6][i]
            if i < 2:
                if i or not -9.5 < x < -3: trees.append((Vector((x, y + t * y * .35, ridge(x) * math.sin(t * math.pi / 2) - .25 * r)), r * 1.15, r * 2.0 * rnd.uniform(.8, 1.2)))
                continue
            W.put('far', far_tree(f'b{i}_{k}', (x, y + t * y * .35, ridge(x) * math.sin(t * math.pi / 2) - .1), r, bush, k, rnd.uniform(.8, 1.3)))
        if trees: W.put('far', *grove(f'grove{i}', trees, [leafy(f'gv{i}{q}', srgb(c), .4) for q, c in enumerate(['#2F6A56', '#3A7862', '#285A50'])] if i == 0 else [misty(f'gw{q}', srgb(c), ms, 0, hh * .95, foot * .75, top) for q, c in enumerate(['#3A7078', '#447C86', '#33646E'])], [900, 420][i], [.2, .34][i], i))
    cx, cy, cz = -5.9, 30, 2.2; wall = mat('lime', (.55, .60, .72), .9); thatch = mat('thatch', srgb('#6B5A52'), 1, noise_amt=.25, noise_scale=9); dark = mat('dk', srgb('#4A2A34'), .7); lit = mat('lit', (1, .8, .4), .5, emit=((1, .66, .26), 7))
    W.put('far', box('house', (cx, cy, cz), (3.4, 1.7, 1.15), wall, bevel=.05)); r = cyl('roof', (cx, cy, cz + 1.0), 1.55, 3.8, thatch, r2=1.55, rot=(0, math.pi / 2, 0), seg=3, bevel=.12); r.scale = (.62, 1, 1); W.put('far', r)
    W.put('far', box('door', (cx, cy - .87, cz - .18), (.42, .05, .8), dark), box('w1', (cx - 1.0, cy - .87, cz + .05), (.42, .05, .42), dark), box('w2', (cx + 1.0, cy - .87, cz + .05), (.46, .05, .46), lit), box('chim', (cx + 1.35, cy, cz + 1.6), (.36, .36, .7), wall))

# ---- a sleeping oak on the left, its leaves edged by the moon ----
if want('oak'):
    base = W.G(-52, 560); base.z = height(base.x, base.y) - .06; S = 1.45; bark = mat('bark', srgb('#4A3F4A'), .95, noise_amt=.45, noise_scale=12); T = lambda *p: Vector(base) + Vector(p) * S
    for i, (p, r) in enumerate([([(0, 0, 0), (.04, 0, .7), (-.05, .02, 1.3), (.03, 0, 1.9)], [.3, .22, .19, .14]), ([(0, 0, 1.1), (.4, -.1, 1.6), (.95, -.1, 2.0)], [.13, .1, .05]), ([(-.05, 0, 1.2), (-.5, .05, 1.7), (-1.0, .1, 2.1)], [.13, .1, .05])]): W.put('oak', tube(f'limb{i}', [T(*q) for q in p], [x * S for x in r], bark))
    lv = [leafy(f'lv{i}', srgb(c)) for i, c in enumerate(['#3F8062', '#549474', '#336A5A'])]
    W.put('oak', *crown('crown', base, [((-1.1, .1, 2.35), .75), ((-.45, .1, 2.95), .85), ((.45, 0, 2.85), .85), ((1.05, -.1, 2.3), .66), ((0, -.15, 2.2), .8)], lv, n=9000, size=.085, seed=5, scale=S))
    gg = [leafy(f'tg{i}', srgb(c)) for i, c in enumerate(['#4C8A64', '#5F9F74', '#3F7A62'])]; pr = [tuft_mesh(f'tt{i}', gg, 30, .06, (.08, .17), .0072, 70 + i) for i in range(3)]
    W.put('oak', *scatter('troot', pr, [(base + Vector((rnd.gauss(0, .32), -.14 - rnd.random() * .24, .03)), rnd.uniform(.9, 1.5), (0, 0, rnd.random() * 6), rnd.randrange(3)) for _ in range(50)]))

# ---- the moon: big, warm, with its seas and craters ----
if want('moon'):
    m = bpy.data.materials.new('moon'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); out = t.nodes.new('ShaderNodeOutputMaterial'); e = t.nodes.new('ShaderNodeEmission'); co = t.nodes.new('ShaderNodeTexCoord')
    n = t.nodes.new('ShaderNodeTexNoise'); n.noise_dimensions = '4D'; n.inputs['W'].default_value = 3.1; n.inputs['Scale'].default_value = 1.35; n.inputs['Detail'].default_value = 7; n.inputs['Roughness'].default_value = .55; r = t.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position = .41; r.color_ramp.elements[1].position = .54; r.color_ramp.elements[0].color = (.34, .33, .34, 1); r.color_ramp.elements[1].color = (1, .93, .76, 1)
    v = t.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 5.5; r2 = t.nodes.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position = .10; r2.color_ramp.elements[1].position = .22; r2.color_ramp.elements[0].color = (.84, .83, .82, 1)
    mu = t.nodes.new('ShaderNodeMixRGB'); mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = .8; e.inputs[1].default_value = 1.35
    t.links.new(co.outputs['Object'], n.inputs['Vector']); t.links.new(co.outputs['Object'], v.inputs['Vector']); t.links.new(n.outputs['Fac'], r.inputs[0]); t.links.new(v.outputs['Distance'], r2.inputs[0]); t.links.new(r.outputs[0], mu.inputs[1]); t.links.new(r2.outputs[0], mu.inputs[2])
    sp = t.nodes.new('ShaderNodeSeparateXYZ'); edge = t.nodes.new('ShaderNodeMapRange'); edge.inputs['From Min'].default_value = -.55; edge.inputs['From Max'].default_value = 0; mx = t.nodes.new('ShaderNodeMixRGB'); mx.inputs[2].default_value = (.70, .62, .50, 1)
    t.links.new(co.outputs['Object'], sp.inputs[0]); t.links.new(sp.outputs['Y'], edge.inputs['Value']); t.links.new(edge.outputs[0], mx.inputs[0]); t.links.new(mu.outputs[0], mx.inputs[1])
    t.links.new(mx.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], out.inputs[0]); k_ = 46 * 200 / W.k; o = ball('moon', W.at(*MOON, 200), (k_, k_ * .001, k_), m, 96); W.put('moon', o)

# ---- two thin clouds lit from behind by the moon ----
for k, (x, y, sz, sd) in enumerate([(238, 92, .8, 3), (40, 40, .95, 8), (-110, 150, .8, 5), (500, 130, 1.0, 11)]):
    if want(f'cloud{k}'): c = cloud(f'cloud{k}', W.at(x, y, 14), sz * 1.5, sd, density=6.5); c.scale.z *= .62; W.put(f'cloud{k}', c)

if want('near'):
    gm = [leafy(f'n{i}', srgb(c)) for i, c in enumerate(['#2C6450', '#3A785E', '#24524A'])]; pr = [tuft_mesh(f'nt{i}', gm, 34, .1, (.22, .46), .013, 40 + i) for i in range(4)]; pl = []
    for _ in range(170):
        x = rnd.choice([rnd.uniform(-210, 40), rnd.uniform(360, 610), rnd.uniform(-210, 610)]); y = rnd.uniform(775, 815); p = W.G(x, y); pl.append((p, rnd.uniform(.5, .95) * (.55 if 60 < x < 340 else 1), (0, 0, rnd.random() * 6), rnd.randrange(4)))
    W.put('near', *scatter('near', pr, pl))
W.casts = {'ground': ['oak', 'mirror']}
W.render(OUT, ONLY or [g for g in W.groups if g != 'mirror'], SPP)
