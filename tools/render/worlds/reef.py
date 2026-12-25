# Under the sea: a sandy bed among corals, light falling from the surface; a jellyfish, a clownfish in its coral, a giant
# clam, a turtle taxi and a pirate chest. One look, used at any hour:  day
#   Blender -b -P worlds/reef.py -- <out> day [px] [spp] [layers,…]
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '..'), HERE]
from world import *
import winter
from winter import hazy, balls, halo, lamp
from beach import N, strip, star_fish, scallop
a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = int(a[3]) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
W = World(PX, 'day', horizon=430); rnd = random.Random(17); want = lambda n: not ONLY or n in ONLY
winter.HAZE = {'day': ('#2795C6', .86, 17)}
s = bpy.data.objects['sun']; s.rotation_euler = (math.radians(24), 0, math.radians(-62)); s.data.color = (.86, .98, 1.0); s.data.energy = 5.0; s.data.angle = math.radians(7); W.sc.view_settings.exposure = .22
t_ = W.sc.world.node_tree; bg = t_.nodes['Background']; bg.inputs[1].default_value = .72; co = t_.nodes.new('ShaderNodeTexCoord'); sp = t_.nodes.new('ShaderNodeSeparateXYZ'); r = t_.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .2; r.color_ramp.elements[1].position = .9
r.color_ramp.elements[0].color = (.10, .42, .62, 1); r.color_ramp.elements[1].color = (.55, .95, 1.0, 1); mr = t_.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1; t_.links.new(co.outputs['Generated'], sp.inputs[0]); t_.links.new(sp.outputs[2], mr.inputs[0]); t_.links.new(mr.outputs[0], r.inputs[0]); t_.links.new(r.outputs[0], bg.inputs[0])
f = bpy.data.lights.new('fill', 'SUN'); f.energy = 1.2; f.color = (1, .93, .86); f.angle = math.radians(60); f.use_shadow = False; o = link(bpy.data.objects.new('fill', f)); o.rotation_euler = (math.radians(66), 0, math.radians(-28)); o.visible_glossy = False

# the net of light the waves throw on everything below
def caust(m, k=1.0):
    n = N(m); p = n.n('NewGeometry'); q = n.n('Mapping', i0=p.outputs['Position'], i3=(1, 1, .35)).outputs[0]; wob = n.n('TexNoise'); wob.inputs['Scale'].default_value = 1.1; n.t.links.new(q, wob.inputs['Vector']); v = n.n('VectorMath', operation='ADD', i0=q, i1=wob.outputs['Color']).outputs[0]
    def net(sc): e = n.n('TexVoronoi', feature='SMOOTH_F1'); e.inputs['Scale'].default_value = sc; e.inputs['Smoothness'].default_value = .35; n.t.links.new(v, e.inputs['Vector']); f = n.n('TexVoronoi', feature='F1'); f.inputs['Scale'].default_value = sc; n.t.links.new(v, f.inputs['Vector']); return n.math('POWER', n.math('MULTIPLY', n.math('SUBTRACT', f.outputs['Distance'], e.outputs['Distance'], True), 6.0, True), 1.4)
    g = n.math('ADD', net(1.5), n.math('MULTIPLY', net(2.7), .6)); up = n.math('MULTIPLY', n.n('SeparateXYZ', i0=p.outputs['Normal']).outputs[2], 1.2, True); base = n.b.inputs['Base Color']; col = base.links[0].from_socket if base.links else tuple(base.default_value)[:3]
    n.to('Emission Color', n.mix(.35, col, (.8, 1, .95))); n.to('Emission Strength', n.math('MULTIPLY', n.math('MULTIPLY', g, up), 1.1 * k)); return m
def stuff(name, c, c2=None, rough=.75, sub=.15, sc=7, bump=0.0, k=1.0, fog=1.0):
    m = mat(name, srgb(c), rough, sub=sub); n = N(m); f_ = n.noise(sc, 5, .65); n.to('Base Color', n.mix(f_, srgb(c2 or c), srgb(c)))
    if bump: n.bump(f_, bump, .03)
    caust(m, k); return hazy(m, 'day', 9.0, fog)
def tubes(name, list_, m, seg=8):   # many branches as one curve
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = seg // 3; cu.use_fill_caps = True
    for pts, radii in list_:
        s_ = cu.splines.new('NURBS'); s_.points.add(len(pts) - 1); s_.use_endpoint_u = True; s_.order_u = min(4, len(pts))
        for p, co_, r_ in zip(s_.points, pts, radii): p.co = (*co_, 1); p.radius = r_
    o = link(bpy.data.objects.new(name, cu)); cu.materials.append(m); return o

def bed(x, y, gx, gy): return noise.noise(Vector((gx * .3, gy * .25, 6))) * .22 * sstep(3, 9, gy) + noise.noise(Vector((gx * .7, gy * .6, 3))) * .06
zat = lambda x, y: (lambda g: Vector((g.x, g.y, bed(x, y, g.x, g.y))))(W.G(x, y))

# ---- corals ----
def staghorn(group, base, h, m, tip, seed=1, spread=.55, r0=.05, depth=4, flat=.6):
    rn = random.Random(seed); out, tips = [], []
    def grow(p, d, l, r_, k):
        q = p + d * l * .5 + Vector((rn.uniform(-.05, .05) * l, rn.uniform(-.05, .05) * l, 0)); e = p + d * l + Vector((0, 0, .10 * l)); out.append(([p, q, e], [r_, r_ * .92, r_ * .82]))
        if k == 0 or l < .06: tips.append((e, r_ * .98)); return
        for i in range(rn.choice((2, 2, 3))): an = rn.uniform(-1, 1) * spread * 1.6; b_ = rn.uniform(-1, 1) * spread * flat; nd = (d + Vector((an, b_, rn.uniform(.05, .5)))).normalized(); grow(e, nd, l * rn.uniform(.66, .92), r_ * .84, k - 1)
    for i in range(3): grow(Vector(base) + Vector(((i - 1) * r0 * 1.6, 0, -.05)), Vector(((i - 1) * .5 + rn.uniform(-.1, .1), rn.uniform(-.2, .1), 1)).normalized(), h * .30, r0, depth)
    W.put(group, tubes(f'stag{seed}', out, m, 9), balls(f'stagt{seed}', tips, tip, 8, 12))
def seafan(group, base, h, m, seed=2, tilt=0.0):
    rn = random.Random(seed); out = []; b0 = Vector(base)
    def grow(p, an, l, r_, k):
        e = p + Vector((math.sin(an) * l, rn.uniform(-.02, .02), math.cos(an) * l)); out.append(([p, (p + e) / 2 + Vector((rn.uniform(-.1, .1) * l, 0, 0)), e], [r_, r_ * .9, r_ * .8]))
        if k == 0: return
        for sg in (-1, 1):
            if rn.random() < .93: grow(e, an + sg * rn.uniform(.20, .42), l * rn.uniform(.74, .90), max(.0055, r_ * .72), k - 1)
    for a_ in (-.35, .05, .42): grow(b0 - Vector((0, 0, .04)), a_ + tilt, h * .24, .028, 6)
    W.put(group, tubes(f'fan{seed}', out, m, 6))
def brain(group, p, r_, c, c2, seed=0, sq=.72):
    o = ball(f'brain{seed}', p, (r_, r_, r_ * sq), None, 64); m = mat(f'brain{seed}', srgb(c), .8, sub=.2); n = N(m); w = n.n('TexWave', wave_type='BANDS'); w.inputs['Scale'].default_value = 1.6 / 1; w.inputs['Distortion'].default_value = 14; w.inputs['Detail'].default_value = 2.5; w.inputs['Detail Scale'].default_value = 1.1; n.t.links.new(n.n('Mapping', i0=n.n('TexCoord').outputs['Object'], i1=(seed, 2, 1), i3=(1.1, 1.1, 1.1)).outputs[0], w.inputs['Vector'])
    n.to('Base Color', n.mix(w.outputs['Fac'], srgb(c2), srgb(c))); n.bump(w.outputs['Fac'], 1.0, .05 * r_ / .4); caust(m); hazy(m, 'day', 9.0); o.data.materials.append(m); W.put(group, o)
def sponge(group, p, r_, h, m, dark, lean=(0, 0), k=0):   # an open tube
    prof = [(r_ * .72, 0), (r_ * .95, h * .3), (r_ * 1.0, h * .7), (r_ * 1.08, h * .95), (r_ * 1.02, h), (r_ * .80, h * .985), (r_ * .72, h * .80), (r_ * .6, h * .5)]; vs, fs = [], []; NB = 26
    for (x, zz) in prof:
        for i in range(NB): an = i / NB * 6.2832; w = 1 + .06 * noise.noise(Vector((math.cos(an) * 2, math.sin(an) * 2 + k, zz * 5))); vs.append((p[0] + lean[0] * (zz / h) ** 1.4 + math.cos(an) * x * w, p[1] + lean[1] * zz / h + math.sin(an) * x * w, p[2] + zz))
    for j in range(len(prof) - 1):
        for i in range(NB): fs.append((j * NB + i, j * NB + (i + 1) % NB, (j + 1) * NB + (i + 1) % NB, (j + 1) * NB + i))
    fs.append(tuple((len(prof) - 1) * NB + i for i in range(NB))); W.put(group, mesh(f'sponge{group}{k}', vs, fs, m))
def anemone(group, p, r_, m, tip, seed=3):
    rn = random.Random(seed); out, tips = [], []
    for i in range(90):
        a_ = rn.random() * 6.2832; q = r_ * .75 * rn.random() ** .5; b0 = Vector(p) + Vector((math.cos(a_) * q, math.sin(a_) * q * .8, r_ * .30)); d = Vector((math.cos(a_) * q / r_ * 1.1 + rn.uniform(-.2, .2), math.sin(a_) * q / r_ * .8 + rn.uniform(-.2, .2), 1)).normalized(); l = r_ * rn.uniform(.75, 1.05); e = b0 + d * l; mid_ = b0 + d * l * .5 + Vector((rn.uniform(-.08, .08), 0, .02)) * r_; out.append(([b0, mid_, e], [r_ * .058, r_ * .062, r_ * .055])); tips.append((e, r_ * .078))
    W.put(group, tubes(f'anem{seed}', out, m, 8), balls(f'anemt{seed}', tips, tip, 7, 10), ball(f'anemb{seed}', Vector(p) + Vector((0, 0, r_ * .15)), (r_ * .8, r_ * .7, r_ * .3), m, 24))
PINK = stuff('pink', '#FF6F93', '#E84D78', bump=.4, sc=16); PTIP = stuff('ptip', '#FFC1CF', '#FFA9BE'); VIO = stuff('vio', '#B774F2', '#8A4BD0'); ORA = stuff('ora', '#FFA64A', '#F07E2C', bump=.7, sc=20); YEL = stuff('yel', '#FFD55A', '#EFB22E', bump=.6, sc=22); TURQ = stuff('turq', '#7FE3D8', '#4FBFC4'); LILA = stuff('lila', '#E3B8FF', '#C48CF0'); MAG = stuff('mag', '#F45AA8', '#C93788'); ROCK = stuff('rock', '#9C8F94', '#5F6478', rough=.95, sub=0, sc=2.2, bump=1.0); BLUEC = stuff('bluec', '#6FA0FF', '#4A74DE', bump=.4, sc=16); BTIP = stuff('btip', '#D6E4FF', '#B9D0FF')
def rock(group, p, r_, seed=0, m=ROCK):
    o = ball(f'rk{group}{seed}', p, r_, m, 48); bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); d = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new(f'rk{group}{seed}', 'CLOUDS'); tx.noise_scale = max(r_) * .55; tx.noise_depth = 4; d.texture = tx; d.strength = max(r_) * .5; d.texture_coords = 'GLOBAL'; W.put(group, o)

if want('ground'):
    m = mat('sand', srgb('#F3DDAE'), .92); n = N(m); g = n.noise(80, 3, .8); n.to('Base Color', n.mix(g, srgb('#D3A868'), srgb('#F6DDA6'))); rip = n.noise(1.0, 3, .55, n.obj(1.3, 6.5, 1), 1.2); n.bump(n.math('ADD', rip, n.math('MULTIPLY', g, .18)), .7, .055); caust(m, 1.5); hazy(m, 'day', 8.5, 1.0)
    # far away the bed melts into the water
    t = m.node_tree; out = next(q for q in t.nodes if q.type == 'OUTPUT_MATERIAL'); src = out.inputs[0].links[0].from_socket; ms = t.nodes.new('ShaderNodeMixShader'); tr = t.nodes.new('ShaderNodeBsdfTransparent'); vd = n.n('CameraData').outputs['View Distance']; t.links.new(n.math('DIVIDE', n.math('SUBTRACT', vd, 16.0), 24.0, True), ms.inputs[0]); t.links.new(src, ms.inputs[1]); t.links.new(tr.outputs[0], ms.inputs[2]); t.links.new(ms.outputs[0], out.inputs[0])
    W.put('ground', strip(W, 'bed', lambda x: 446, lambda x: 812, bed, m, None, 420, 300, p=1.4))
    # the reef on both sides, further back: rocks grown over with coral
    for q, (x, y, r_) in enumerate([(-60, 520, (1.9, 1.2, 1.2)), (-150, 540, (1.6, 1.1, 1.0)), (470, 524, (1.8, 1.2, 1.15)), (560, 545, (1.5, 1.1, 1.05)), (392, 506, (1.1, .8, .55)), (30, 505, (1.2, .8, .7))]): rock('ground', zat(x, y) + Vector((0, 0, r_[2] * .2)), r_, q)
    for q, (x, y, up, kind, sz) in enumerate([(-84, 524, 1.05, 'fan', 1.7), (-22, 522, .95, 'stagb', 1.3), (-170, 545, .85, 'stag', 1.3), (-124, 552, .5, 'sponge', .9), (466, 528, 1.0, 'stag', 1.4), (505, 530, 1.0, 'fanv', 1.7), (565, 552, .9, 'stagb', 1.2), (400, 508, .4, 'sponge', .8), (524, 566, .2, 'brain', .5), (-64, 566, .15, 'brain2', .42), (590, 590, .1, 'sponge', .7), (-190, 596, .1, 'brain', .5)]):
        p = zat(x, y) + Vector((0, -.25, up))
        if kind == 'fan': seafan('ground', p, sz, MAG, 20 + q)
        elif kind == 'fanv': seafan('ground', p, sz, VIO, 20 + q)
        elif kind == 'stag': staghorn('ground', p, sz, PINK, PTIP, 20 + q, r0=.065)
        elif kind == 'stagb': staghorn('ground', p, sz, BLUEC, BTIP, 20 + q, r0=.06)
        elif kind == 'brain': brain('ground', p, sz, '#C7D06A', '#7D9A3C', q)
        elif kind == 'brain2': brain('ground', p, sz, '#F2A6B8', '#C4688E', q)
        else:
            for i in range(5): sponge('ground', p + Vector(((i - 2) * .24 * sz, rnd.uniform(-.1, .1), -.15)), .12 * sz, (.55 + .5 * rnd.random()) * sz, YEL if q % 2 else ORA, None, ((i - 2) * .10, 0), q * 10 + i)
    # small life on the sand
    for i, c in enumerate(('#FFFFFF', '#FFB7C6', '#C9A27A')): W.put('ground', balls(f'bits{i}', [(zat(x, y) + Vector((0, 0, .008)), (rnd.uniform(.012, .03), rnd.uniform(.01, .022), .012)) for x, y in ((rnd.uniform(-200, 600), 545 + 230 * rnd.random()) for _ in range(46)) if abs(x - 200) > 108 or y < 580], stuff(f'bits{i}', c), 6, 8))
    star_fish(W, 'ground', zat(268, 706) + Vector((0, 0, .03)), .12, .5); scallop(W, 'ground', zat(124, 712) + Vector((0, 0, .02)), .13, (.75, .1, .3))
    gm = [stuff(f'sg{i}', c, sub=0) for i, c in enumerate(('#3FA872', '#63C287', '#2C8A66'))]; pr = [tuft_mesh(f'gt{i}', gm, 26, .08, (.22, .55), .014, 80 + i) for i in range(3)]; pl = []
    for cx, cy, r_ in ((-20, 586, 30), (404, 560, 26), (120, 530, 26), (292, 528, 30), (500, 612, 34), (-140, 620, 36)):
        for _ in range(9): x, y = cx + rnd.gauss(0, r_), cy + rnd.gauss(0, r_ * .22); pl.append((zat(x, y), rnd.uniform(.6, 1.2), (0, 0, rnd.random() * 6.28), rnd.randrange(3)))
    W.put('ground', *scatter('seagrass', pr, pl))
if want('far'):   # reefs in the blue, a sunken ship
    m = stuff('farrock', '#7E93A6', '#4C6C8C', rough=1, sub=0, sc=.6, bump=1.0, k=.6, fog=.62)
    for q, (x, dd, r_) in enumerate([(-170, 15, (4.4, 2, 5.2)), (-60, 19, (3.4, 2, 3.0)), (70, 24, (4.6, 2, 1.7)), (330, 23, (4.0, 2, 2.0)), (420, 18, (3.0, 2, 3.4)), (590, 15, (3.6, 2, 5.6)), (225, 30, (5.0, 2, 1.4))]): p = W.at(x, 430, dd); p.z = -.3; rock('far', p, r_, 50 + q, m)
    wd = stuff('wreck', '#8A7A6C', '#4E4A50', rough=1, sub=0, sc=1.5, bump=.8, k=.6, fog=.7); c = W.at(486, 430, 16); c.z = .5; vs, fs = [], []; NS, NV = 30, 10; l = 9.0
    for i in range(NS + 1):
        s_ = -1 + 2 * i / NS; wd_ = 1.1 * max(.03, 1 - abs(s_) ** 3) ** .7; kz = .5 * max(0, abs(s_) - .4) ** 2 * 3
        for j in range(NV + 1): v = -1 + 2 * j / NV; vs.append((s_ * l / 2, v * wd_, kz + 1.5 * abs(v) ** 2.2 + (.7 if s_ > .55 else 0) * abs(v) ** 3))
    for i in range(NS):
        for j in range(NV): q = i * (NV + 1) + j; fs.append((q, q + 1, q + NV + 2, q + NV + 1))
    hl = mesh('hull', vs, fs, wd); so = hl.modifiers.new('s', 'SOLIDIFY'); so.thickness = .12; ms_ = tubes('masts', [([(-1.6, 0, .4), (-1.6, 0, 4.6)], [.10, .05]), ([(1.3, 0, .4), (1.3, 0, 5.4)], [.11, .05]), ([(-2.7, 0, 3.3), (-.5, 0, 3.4)], [.05, .05]), ([(.0, 0, 4.1), (2.6, 0, 4.0)], [.05, .05]), ([(-4.4, 0, 1.9), (-6.2, 0, 2.9)], [.08, .03])], wd)
    for o in (hl, ms_): o.location = c; o.rotation_euler = (.24, -.10, -.35); W.put('far', o)
if want('surface'):   # the shining underside of the water, high above
    m = bpy.data.materials.new('surf'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); n = N.__new__(N); n.m, n.t, n.b = m, t, None; out = n.n('OutputMaterial'); q = n.obj(1, .55, 1); wob = n.n('TexNoise'); wob.inputs['Scale'].default_value = .5; t.links.new(q, wob.inputs['Vector']); v = n.n('VectorMath', operation='ADD', i0=q, i1=wob.outputs['Color']).outputs[0]
    e = n.n('TexVoronoi', feature='SMOOTH_F1'); e.inputs['Smoothness'].default_value = .5; e.inputs['Scale'].default_value = .75; t.links.new(v, e.inputs['Vector']); e2 = n.n('TexVoronoi', feature='F1'); e2.inputs['Scale'].default_value = .75; t.links.new(v, e2.inputs['Vector']); w = n.math('POWER', n.math('MULTIPLY', n.math('SUBTRACT', e2.outputs['Distance'], e.outputs['Distance'], True), 6.0, True), 1.2)
    vd = n.n('CameraData').outputs['View Distance']; fd = n.math('SUBTRACT', 1.0, n.math('DIVIDE', n.math('SUBTRACT', vd, 7.0), 15.0, True), True); al = n.math('MULTIPLY', n.math('ADD', n.math('MULTIPLY', w, .75), .10), n.math('POWER', fd, 1.5)); ms = n.n('MixShader', i0=al); t.links.new(n.n('BsdfTransparent').outputs[0], ms.inputs[1]); em = n.n('Emission'); em.inputs[0].default_value = (.85, 1, .97, 1); em.inputs[1].default_value = 1.5; t.links.new(em.outputs[0], ms.inputs[2]); t.links.new(ms.outputs[0], out.inputs[0])
    W.put('surface', mesh('surf', [(-40, -4, W.H + 6.2), (40, -4, W.H + 6.2), (40, 40, W.H + 6.2), (-40, 40, W.H + 6.2)], [(0, 1, 2, 3)], m, False))
if want('rays'):   # beams of light, soft at their edges
    m = bpy.data.materials.new('ray'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); n = N.__new__(N); n.m, n.t, n.b = m, t, None; out = n.n('OutputMaterial'); c_ = n.n('SeparateColor', i0=n.n('Attribute', attribute_name='A').outputs['Color']); ms = n.n('MixShader', i0=n.math('MULTIPLY', c_.outputs[0], .34)); t.links.new(n.n('BsdfTransparent').outputs[0], ms.inputs[1]); em = n.n('Emission'); em.inputs[0].default_value = (.90, 1, .96, 1); em.inputs[1].default_value = 1.5; t.links.new(em.outputs[0], ms.inputs[2]); t.links.new(ms.outputs[0], out.inputs[0])
    for q, (x0, x1, w0, w1, y1, k) in enumerate([(-70, 30, 46, 130, 600, .8), (70, 190, 30, 96, 640, .7), (150, 296, 60, 150, 660, 1.0), (262, 420, 26, 84, 600, .7), (360, 560, 54, 140, 620, .9), (-170, -120, 30, 90, 560, .6)]):
        vs, fs, at_ = [], [], []; I, J = 16, 20
        for j in range(J + 1):
            u = j / J; y = -205 + (y1 + 205) * u; cx = x0 + (x1 - x0) * u; w = w0 + (w1 - w0) * u
            for i in range(I + 1): v = i / I; vs.append(tuple(W.at(cx + w * (v - .5), y, 5 + q * .05))); b_ = k * math.sin(math.pi * v) ** 2 * (1 - u) ** .8 * min(1, u * 6 + .5) * (1 + .3 * math.sin(v * 17 + q)); at_ += [b_, b_, b_, 1]
        for j in range(J):
            for i in range(I): g_ = j * (I + 1) + i; fs.append((g_, g_ + 1, g_ + I + 2, g_ + I + 1))
        o = mesh(f'ray{q}', vs, fs, m); o.data.color_attributes.new('A', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', at_); W.put('rays', o)

def fish(group, p, s_, cols, face=1, k=0, bands=None):   # a round little fish; cols: body, belly, fins, dark
    b = blob(f'{group}b{k}', [((0, 0, 0), (.34, .17, .24)), ((.18, 0, -.01), (.24, .16, .20)), ((-.26, 0, .01), (.20, .09, .13))], .03)
    paint(b, lambda c: (srgb('#1E1C26') if bands and any(abs(abs(c.x - (x_ + .10 * c.z * c.z * 8)) - w_) < .016 for x_, w_ in bands) else srgb('#FFFFFF') if bands and any(abs(c.x - (x_ + .10 * c.z * c.z * 8)) < w_ for x_, w_ in bands) else mix(srgb(cols[1]), srgb(cols[0]), sstep(-.18, .02, c.z))))
    sk = skin_mat(f'{group}{k}'); sk.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .35; sk.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .4; b.data.materials.append(sk); fin = bpy.data.materials.get(cols[2]) or mat(cols[2], srgb(cols[2]), .5, sub=.2); blk = bpy.data.materials.get('blk') or mat('blk', (.012, .012, .016), .1, coat=1); wh = bpy.data.materials.get('whe') or mat('whe', (.98, .98, .98), .2, coat=.6); parts = [b]
    def finm(name, pts): o = mesh(name, pts, [tuple(range(len(pts)))], fin, False); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .022; bv = o.modifiers.new('b', 'BEVEL'); bv.width = .01; return o
    parts += [finm(f'{group}t{k}', [(-.38, 0, .05), (-.60, .0, .22), (-.66, 0, .16), (-.60, 0, .0), (-.66, 0, -.16), (-.60, 0, -.21), (-.38, 0, -.05)]), finm(f'{group}d{k}', [(.18, 0, .19), (.08, 0, .33), (-.10, 0, .35), (-.26, 0, .24), (-.30, 0, .10), (0, 0, .18)]), finm(f'{group}a{k}', [(.02, 0, -.20), (-.12, 0, -.32), (-.26, 0, -.22), (-.26, 0, -.08)]), finm(f'{group}p{k}', [(.08, -.18, .02), (-.06, -.25, .08), (-.12, -.26, -.02), (-.04, -.24, -.10), (.06, -.18, -.05)])]
    parts += [ball(f'{group}e{k}', (.275, -.115, .055), (.062, .035, .062), wh, 18), ball(f'{group}ep{k}', (.293, -.140, .055), (.038, .022, .042), blk, 16), ball(f'{group}eg{k}', (.305, -.160, .072), .011, mat('glint', (1, 1, 1), .2, emit=((1, 1, 1), 2)), 8), tube(f'{group}sm{k}', [(.40, -.075, -.045), (.375, -.105, -.065), (.335, -.128, -.055)], .008, blk, 6)]
    M = Matrix.Translation(p) @ Matrix.Scale(s_, 4) @ Matrix.Diagonal((face, 1, 1, 1))
    for o in parts: o.matrix_world = M @ o.matrix_basis
    W.put(group, *parts)

# ---- the coral garden on the left, and the clownfish that hides in it ----
if want('cor') or want('ground'):
    b0 = zat(38, 590); C = lambda x, y, zz: b0 + Vector((x, y, zz)); rock('cor', C(-.12, .15, .05), (.62, .42, .30), 70); staghorn('cor', C(.22, .02, .22), 1.05, PINK, PTIP, 5, .60, .052, 4); seafan('cor', C(-.42, .20, .25), 1.35, VIO, 6, -.12)
    for i, (x, h) in enumerate(((-.62, .62), (-.44, .84), (-.27, .56))): sponge('cor', C(x, -.12, .05), .105, h, ORA, None, ((i - 1) * .09, 0), 100 + i)
    brain('cor', C(-.36, -.42, .08), .22, '#D5D86E', '#8AA345', 90); anemone('cor', C(.47, -.32, .0), .26, TURQ, LILA, 8)
if want('fish'): fish('fish', W.at(60, 500, 7.7) + Vector((0, .5, 0)), .92, ('#FF7A1E', '#FFA94E', '#FF8A2B'), 1, 0, [(.13, .045), (-.12, .05), (-.36, .03)])

# ---- the giant clam ----
if any(want(q) for q in ('clamlow', 'clamtop', 'pearl', 'ground')):
    p = zat(36, 676) + Vector((0, 0, .17)); RX, RY, HH = .44, .36, .30; FO = 5; TI = -.16
    def valve(up):
        vs, fs = [], []; NA, NR = 120, 22
        for j in range(NR + 1):
            r_ = j / NR
            for i in range(NA): an = i / NA * 6.2832; fold = math.cos(an * FO + .4) * .5 + .5; w = (math.cos(an * FO + .4)) * .055 * r_ ** 2.5; dome = (1 - r_ ** 2.3) ** .75 * HH * (1.0 if up else .72) * (.86 + .14 * fold); rr = r_ * (1 + .05 * math.cos(an * FO + .4) * r_ ** 3); vs.append(tuple(p + Vector((math.cos(an) * RX * rr, math.sin(an) * RY * rr, w + (dome if up else -dome)))))
        for j in range(NR):
            for i in range(NA): fs.append((j * NA + i, j * NA + (i + 1) % NA, (j + 1) * NA + (i + 1) % NA, (j + 1) * NA + i))
        m = mat(f'valve{up}', srgb('#A893F5'), .5, sub=.2, coat=.25); n = N(m); w = n.n('TexWave', wave_type='RINGS', rings_direction='Z'); w.inputs['Scale'].default_value = 5; w.inputs['Distortion'].default_value = 1.5; n.t.links.new(n.n('Mapping', i0=n.n('NewGeometry').outputs['Position'], i1=tuple(-v for v in p)).outputs[0], w.inputs['Vector']); n.to('Base Color', n.mix(w.outputs['Fac'], srgb('#8468E0'), srgb('#CDBEFF'))); n.bump(w.outputs['Fac'], .5, .02); caust(m, .9); o = mesh(f'valve{up}', vs, fs, m); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .035; return o
    W.put('clamlow', valve(False)); W.put('clamtop', valve(True)); lip = stuff('lip', '#38D3E0', '#2C7FE0', sc=26, k=.6); pts = []   # its soft blue lips
    for i in range(121): an = i / 120 * 6.2832; pts.append(p + Vector((math.cos(an) * RX * .955, math.sin(an) * RY * .955, math.cos(an * FO + .4) * .052)))
    W.put('clamlow', tubes('lips', [(pts, [.030] * 121)], lip, 10), ball('flesh', p + Vector((0, .02, -.03)), (RX * .86, RY * .84, .05), stuff('flesh', '#F7B7DC', '#E48CC4', sc=9, k=.3), 40)); W.put('pearl', ball('pearl', p + Vector((.02, -.16, .055)), .068, mat('pearlm', (.97, .92, .95), .12, sub=.3, coat=1.0), 36))
    sd = blob('csand', [((-.2, -.16, -.35), (.58, .38, .16)), ((.25, -.14, -.35), (.58, .38, .16))], .05); sd.location = p; sd.data.materials.append(bpy.data.materials.get('sand') or stuff('sand', '#F3DDAE', '#E2C48C')); W.put('clamlow', sd)

# ---- the jellyfish ----
if any(want(q) for q in ('jbell', 'jtent')):
    p = W.at(350, 378, 5.6); BR = .40
    m = mat('bell', srgb('#FF6FD0'), .18, sub=.6, coat=.6, alpha=.86, emit=(srgb('#FF6FD0'), .20)); n = N(m); lw = n.n('LayerWeight'); lw.inputs[0].default_value = .35; n.to('Base Color', n.mix(lw.outputs['Facing'], srgb('#FF63C8'), srgb('#FFC6F0'))); n.to('Alpha', n.math('ADD', .74, n.math('MULTIPLY', lw.outputs['Facing'], .26))); vs, fs = [], []; NA, NR = 96, 20
    for j in range(NR + 1):
        t = j / NR; ph = t * 1.78; rr = math.sin(ph) * BR * (1 + .04 * t ** 6); zz = math.cos(ph) * BR * .92
        for i in range(NA): an = i / NA * 6.2832; sc_ = t ** 8; vs.append(tuple(p + Vector((math.cos(an) * rr * (1 + .02 * math.cos(an * 12) * sc_), math.sin(an) * rr, zz - .045 * abs(math.sin(an * 6)) * sc_))))
    for j in range(NR):
        for i in range(NA): fs.append((j * NA + i, j * NA + (i + 1) % NA, (j + 1) * NA + (i + 1) % NA, (j + 1) * NA + i))
    bl = mesh('bell', vs, fs, m); so = bl.modifiers.new('s', 'SOLIDIFY'); so.thickness = .02; W.put('jbell', bl, ball('jin', p + Vector((0, .05, .12)), (.20, .16, .13), mat('jinm', srgb('#FF6FD0'), .6, sub=.5, emit=(srgb('#FF6FD0'), .5)), 28)); ink = mat('ink', srgb('#4A1F56'), .15, coat=1); wh = mat('whe2', (1, 1, 1), .2, emit=((1, 1, 1), 1.6))
    W.put('jbell', balls('jdots', [(p + Vector((math.cos(a_) * BR * .80, -abs(math.sin(a_)) * BR * .52, .26 + .03 * math.sin(a_ * 3))), .022) for a_ in [.5 + q * .43 for q in range(6)]], mat('jd', (1, .95, 1), .3, emit=((1, .85, 1), 1.0)), 8, 12))
    tm = [mat(f'jt{i}', srgb(c), .4, sub=.4, alpha=.85, emit=(srgb(c), .35)) for i, c in enumerate(('#FF9BE4', '#C9A6FF', '#FFD6F7'))]; L1, L2 = [], []
    for q in range(15): an = q / 15 * 6.2832; x0, y0 = math.cos(an) * BR * .86, math.sin(an) * BR * .8; ph = q * 1.7; l = rnd.uniform(.62, .95); L1.append(([p + Vector((x0 * (1 - .18 * u) + .05 * math.sin(ph + u * 6.5), y0, -.10 - l * u)) for u in (0, .17, .34, .5, .67, .84, 1)], [.013, .012, .011, .010, .008, .006, .003]))
    for q in range(4): ph = q * 1.3; L2.append(([p + Vector(((q - 1.5) * .10 + .06 * math.sin(ph + u * 5.5), 0, -.06 - .78 * u)) for u in (0, .17, .34, .5, .67, .84, 1)], [.045, .050, .046, .042, .034, .024, .008]))
    W.put('jtent', tubes('jl1', L1[::2], tm[0], 8), tubes('jl2', L1[1::2], tm[1], 8), tubes('jl3', L2, tm[2], 10))

# ---- the turtle that works as a taxi ----
if any(want(q) for q in ('tshell', 'thead', 'tfar', 'tback', 'tnear')):
    p = W.at(352, 532, 5.5); T = lambda *q: p + Vector(q); skin = mat('tskin', srgb('#8FD07E'), .6, sub=.2); n = N(skin); v = n.n('TexVoronoi', feature='DISTANCE_TO_EDGE'); v.inputs['Scale'].default_value = 13; n.t.links.new(n.obj(), v.inputs['Vector']); n.to('Base Color', n.mix(n.math('MULTIPLY', v.outputs[0], 7, True), srgb('#5FAE62'), srgb('#A9E093'))); caust(skin, .7)
    sh = blob('tsh', [((0, 0, .02), (.36, .27, .21)), ((-.12, 0, .0), (.27, .24, .16)), ((.14, 0, .0), (.27, .24, .17))], .025); sh.scale = (1, 1, 1); sm = mat('tshm', srgb('#4FA05F'), .4, coat=.45); n = N(sm); v = n.n('TexVoronoi', feature='DISTANCE_TO_EDGE'); v.inputs['Scale'].default_value = 5.2; n.t.links.new(n.obj(1, 1, 1.15), v.inputs['Vector']); e = n.math('MULTIPLY', v.outputs[0], 9, True); n.to('Base Color', n.mix(e, srgb('#1F5F42'), n.mix(n.noise(6, 4, .6), srgb('#4E9C4E'), srgb('#B7D667')))); n.bump(e, .5, .02); caust(sm, .8); sh.location = p; sh.data.materials.append(sm)
    W.put('tshell', sh); rimp = [T(math.cos(k / 40 * 6.2832) * .405, math.sin(k / 40 * 6.2832) * .30, -.065 + .02 * math.cos(k / 40 * 12.566)) for k in range(41)]; W.put('tshell', tubes('trim', [(rimp, [.038] * 41)], stuff('trim', '#E8E3A6', '#B9C878', sc=14, k=.6), 10), ball('tbel', T(0, 0, -.10), (.35, .25, .08), stuff('tbel', '#F4EBB8', '#E2D48E', k=.3), 32))
    hd = blob('thd', [((0, 0, 0), (.165, .135, .13)), ((-.06, 0, -.03), (.13, .115, .095)), ((.17, 0, -.03), (.12, .085, .08))], .02); hd.location = T(-.50, -.03, .045); hd.data.materials.append(skin); blk = bpy.data.materials.get('blk') or mat('blk', (.012, .012, .016), .1, coat=1); H = lambda *q: T(-.50, -.03, .045) + Vector(q)
    W.put('thead', hd, ball('te', H(-.055, -.118, .035), (.036, .024, .044), blk, 18), ball('teg', H(-.064, -.142, .052), .011, mat('tg', (1, 1, 1), .2, emit=((1, 1, 1), 2)), 8), tube('tsm', [H(-.125, -.085, -.050), H(-.085, -.115, -.072), H(-.035, -.128, -.058)], .008, blk, 8), ball('tck', H(.0, -.128, -.028), (.034, .012, .022), mat('tckm', srgb('#FF9EB5'), .7), 14))
    def flip(name, pts, wid_, th=.03):   # a flipper: a leaf of flesh along the points
        vs, fs = [], []; NP = len(pts)
        for i, c in enumerate(pts):
            u = i / (NP - 1); d_ = (Vector(pts[min(NP - 1, i + 1)]) - Vector(pts[max(0, i - 1)])).normalized(); sd = Vector((-d_.z, 0, d_.x)); w_ = wid_ * math.sin(math.pi * min(.97, .22 + u * .74)) ** .8
            for k in range(12): an = k / 12 * 6.2832; vs.append(tuple(p + Vector(c) + sd * math.cos(an) * w_ + Vector((0, 1, 0)) * math.sin(an) * th))
        for i in range(NP - 1):
            for k in range(12): fs.append((i * 12 + k, i * 12 + (k + 1) % 12, (i + 1) * 12 + (k + 1) % 12, (i + 1) * 12 + k))
        fs += [tuple(range(12)), tuple((NP - 1) * 12 + k for k in range(12))]; o = mesh(name, vs, fs, skin); su = o.modifiers.new('s', 'SUBSURF'); su.render_levels = 2; return o
    W.put('tnear', flip('ff', [(-.24, -.24, -.06), (-.33, -.27, -.15), (-.44, -.29, -.24), (-.56, -.30, -.30), (-.66, -.30, -.32)], .092)); W.put('tfar', flip('ff2', [(-.22, .22, .02), (-.29, .24, .12), (-.38, .25, .22), (-.49, .26, .29), (-.58, .26, .32)], .085)); W.put('tback', flip('bf', [(.30, -.05, -.06), (.38, -.06, -.11), (.47, -.07, -.18), (.54, -.08, -.25)], .075))
    yl = mat('taxi', srgb('#FFC92E'), .4, coat=.4, emit=(srgb('#FFC92E'), .25)); W.put('tshell', box('tx', T(.0, -.05, .262), (.30, .13, .125), yl, bevel=.028), box('txb', T(.0, -.05, .200), (.34, .16, .03), blk, bevel=.01)); cu = bpy.data.curves.new('taxi', 'FONT'); cu.body = 'TAXI'; cu.size = .098; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = .004; cu.offset = .0022; tt = link(bpy.data.objects.new('taxit', cu)); tt.location = T(0, -.118, .263); tt.rotation_euler = (math.pi / 2, 0, 0); cu.materials.append(mat('txk', (.02, .02, .03), .6)); W.put('tshell', tt)

# ---- the pirate chest ----
if any(want(q) for q in ('chest', 'lid', 'ground')):
    p = zat(352, 662); M = Matrix.Translation(p + Vector((0, 0, -.05))) @ Matrix.Rotation(.10, 4, 'Z') @ Matrix.Rotation(-.055, 4, 'Y') @ Matrix.Scale(1.02, 4); wd = mat('chw', srgb('#A8683A'), .75); n = N(wd); f_ = n.noise(1.0, 5, .65, n.obj(1.4, 9, 9)); n.to('Base Color', n.mix(f_, srgb('#6E3F20'), srgb('#C98A52'))); n.bump(f_, .5, .02); caust(wd, .8); gd = mat('gold', srgb('#FFB828'), .28, metal=.3, coat=.5); caust(gd, .6); dk = mat('dkw', srgb('#4A2A18'), .9); CW, CD, CH = .78, .46, .40; ch = []
    for k in range(4): ch.append(box(f'cb{k}', (0, 0, .05 + k * .098), (CW, CD, .092), wd, bevel=.012))
    for sx in (-.285, .285): ch.append(box(f'cg{sx}', (sx, 0, CH * .5), (.085, CD + .025, CH + .01), gd, bevel=.012))
    ch += [box('cedge', (0, 0, CH + .003), (CW + .02, CD + .02, .025), gd, bevel=.01), box('lock', (0, -CD / 2 - .02, CH - .07), (.15, .04, .16), gd, bevel=.025), cyl('key', (0, -CD / 2 - .043, CH - .055), .022, .02, dk, rot=(math.pi / 2, 0, 0), seg=16, bevel=0), box('key2', (0, -CD / 2 - .043, CH - .095), (.016, .02, .06), dk, bevel=0)]
    co_ = []
    for k in range(60):   # gold and pearls heaped inside
        x, y = rnd.uniform(-.33, .33), rnd.uniform(-.17, .17); zz = CH + .015 + .10 * (1 - (x / .36) ** 2) * (1 - (y / .2) ** 2) * rnd.uniform(.5, 1); co_.append(cyl(f'coin{k}', (x, y, zz), .048, .012, gd, rot=(rnd.uniform(-.8, .8), rnd.uniform(-.8, .8), 0), seg=18, bevel=.003))
    ch += co_ + [balls('prl', [((rnd.uniform(-.28, .28), rnd.uniform(-.18, 0), CH + .09 + rnd.uniform(-.02, .02)), .030) for _ in range(9)], mat('prlm', (.97, .92, .95), .15, coat=1), 12, 18), ball('ruby', (.12, -.12, CH + .115), .042, mat('ruby', srgb('#E8234F'), .08, coat=1), 8)]
    for o in ch: o.matrix_world = M @ o.matrix_basis
    W.put('chest', *ch); vs, fs, mi = [], [], []; NA, LEN_ = 24, CW + .02; R1 = CD / 2 + .012; ld = []
    for (x0, x1, r_, m_) in [(-LEN_ / 2, LEN_ / 2, R1, wd), (-.33, -.24, R1 + .018, gd), (.24, .33, R1 + .018, gd), (-LEN_ / 2 - .004, -LEN_ / 2 + .035, R1 + .012, gd), (LEN_ / 2 - .035, LEN_ / 2 + .004, R1 + .012, gd)]:
        vs, fs = [], []
        for x in (x0, x1):
            for i in range(NA + 1): an = math.pi * i / NA; vs.append((x, -math.cos(an) * r_, CH + .02 + math.sin(an) * r_ * .92))
        for i in range(NA): fs.append((i, i + 1, NA + 2 + i, NA + 1 + i))
        fs += [tuple(range(NA, -1, -1)), tuple(NA + 1 + i for i in range(NA + 1)), (0, NA + 1, 2 * NA + 1, NA)]; ld.append(mesh('lidp', vs, fs, m_, False))
    ld += [box('lidf', (0, -CD / 2 - .008, CH + .035), (CW + .03, .03, .04), gd, bevel=.008), box('hasp', (0, -CD / 2 - .025, CH + .03), (.07, .03, .09), gd, bevel=.012)]
    for o in ld: o.matrix_world = M @ o.matrix_basis
    W.put('lid', *ld); sd = blob('chsand', [((-.32, -.20, -.12), (.52, .34, .19)), ((.30, -.22, -.13), (.54, .34, .18)), ((.05, -.30, -.13), (.5, .28, .16))], .05); sd.location = p; sd.data.materials.append(bpy.data.materials.get('sand') or stuff('sand', '#F3DDAE', '#E2C48C')); W.put('chest', sd)

# ---- kelp that sways, each its own ----
kel = [((112, 548), 1.9, 5), ((286, 546), 2.2, 6), ((-116, 600), 2.0, 7), ((486, 596), 2.3, 8)]
for k, ((x, y), h, sd) in enumerate(kel):
    if not want(f'kelp{k}'): continue
    rn = random.Random(sd); g0 = zat(x, y); lm = [stuff(f'klp{i}', c, sub=.1, fog=.8) for i, c in enumerate(('#3E9E6A', '#6CC27E', '#2B7F5E'))]; lf = [leaf_mesh(f'kl{k}{i}', m_, .34, 1, .35) for i, m_ in enumerate(lm)]; st = []; pl = []
    for q in range(3):
        b_ = g0 + Vector(((q - 1) * .16 + rn.uniform(-.04, .04), rn.uniform(-.1, .1), -.05)); hh = h * (1, .78, .9)[q] * rn.uniform(.9, 1.05); ph = rn.random() * 6; P_ = lambda u: b_ + Vector((.13 * math.sin(ph + u * 4.6) * (.3 + u) + (q - 1) * .12 * u, 0, hh * u)); st.append(([P_(u / 8) for u in range(9)], [.017 - .011 * u / 8 for u in range(9)]))
        for i in range(int(20 * hh / 2) + 6): u = .06 + .94 * i / (int(20 * hh / 2) + 5); sg = 1 if i % 2 else -1; pl.append((P_(u), rn.uniform(.24, .36) * (1.1 - .35 * u), Euler((rn.uniform(.5, 1.0), rn.uniform(-.5, .5), sg * rn.uniform(-2.0, -1.2))), rn.randrange(3)))
    W.put(f'kelp{k}', tubes(f'kst{k}', st, lm[2], 8), *scatter(f'kelpl{k}', lf, pl))
if want('school'):   # a shoal that passes by, far off
    rn = random.Random(4); pal = [('#FFD23F', '#FFE98A', '#F2A91E'), ('#5AB8FF', '#BFE6FF', '#2F7FD6')]
    for k in range(13): fish('school', W.at(452 + rn.uniform(-46, 60), 318 + rn.uniform(-26, 30), 9 + rn.uniform(-.6, .6)), rn.uniform(.30, .42), pal[k % 3 == 0], -1, k)
if want('near'):
    gm = [stuff(f'ng{i}', c, sub=0) for i, c in enumerate(('#2F8F66', '#4FB07A', '#1F6F58'))]; pr = [tuft_mesh(f'nt{i}', gm, 24, .12, (.35, .75), .020, 60 + i) for i in range(3)]; pl = []
    for cx in (-184, -140, -70, 476, 540, 586):
        for _ in range(7): pl.append((W.G(cx + rnd.gauss(0, 14), rnd.uniform(784, 812)), rnd.uniform(.6, 1.0), (0, 0, rnd.random() * 6.28), rnd.randrange(3)))
    W.put('near', *scatter('neargrass', pr, pl))
W.casts = {'ground': ['cor', 'clamlow', 'clamtop', 'chest', 'lid'], 'clamlow': ['clamtop'], 'clamtop': ['clamlow'], 'chest': ['lid']}
W.render(OUT, ONLY, SPP)
