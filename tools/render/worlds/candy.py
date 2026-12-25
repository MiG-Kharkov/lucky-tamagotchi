# Candy land: rolling strawberry-icing hills with cream running down them, a biscuit path to a soft-serve mountain,
# swirl lollipops, sugared gumdrops, candy-floss trees.  day | dusk | night (the gumdrops glow like lanterns)
#   Blender -b -P worlds/candy.py -- <out> <light> [px] [spp] [layers,…]
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from world import *
a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = int(a[3]) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
W = World(PX, LIGHT); night = LIGHT == 'night'; rnd = random.Random(11)
want = lambda n: not ONLY or n in ONLY

# ---- helpers ----
def nodes(m): t = m.node_tree; return t, t.nodes['Principled BSDF']
def bump(m, scale, strength, detail=3, dist=.02, kind='noise'):
    t, b = nodes(m); co = t.nodes.new('ShaderNodeTexCoord'); n = t.nodes.new('ShaderNodeTexNoise' if kind == 'noise' else 'ShaderNodeTexVoronoi'); n.inputs['Scale'].default_value = scale
    if kind == 'noise': n.inputs['Detail'].default_value = detail
    u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = strength; u.inputs['Distance'].default_value = dist
    t.links.new(co.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal']); return m
def sugar(name, c, scale=60, glow=0.0):   # a jelly sweet rolled in sugar
    m = mat(name, c, .55, sub=.35, emit=(c, glow) if glow else None); t, b = nodes(m); b.inputs['Subsurface Radius'].default_value = (1, .5, .4); b.inputs['Subsurface Scale'].default_value = .25
    co = t.nodes.new('ShaderNodeTexCoord'); v = t.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = scale; r = t.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position = .16; r.color_ramp.elements[1].position = .42; r.color_ramp.elements[0].color = (*mix(c, (1, 1, 1), .8), 1); r.color_ramp.elements[1].color = (*c, 1)
    u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .5; u.inputs['Distance'].default_value = .02; u.invert = True
    t.links.new(co.outputs['Object'], v.inputs['Vector']); t.links.new(v.outputs['Distance'], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color']); t.links.new(r.outputs[0], b.inputs['Emission Color']); t.links.new(v.outputs['Distance'], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal'])
    return m
def lathe(name, prof, m, seg=40, fn=None):   # prof: [(radius, height)…] from the bottom up; fn(angle, k) bends the radius
    vs, fs, n = [], [], len(prof)
    for k, (r, z) in enumerate(prof):
        for i in range(seg): an = i / seg * 6.2832; q = r * (fn(an, k / (n - 1)) if fn else 1); vs.append((q * math.cos(an), q * math.sin(an), z))
    for k in range(n - 1):
        for i in range(seg): j = (i + 1) % seg; fs.append((k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i))
    vs += [(0, 0, prof[-1][1])]; fs += [((n - 1) * seg + i, (n - 1) * seg + (i + 1) % seg, len(vs) - 1) for i in range(seg)]
    return mesh(name, vs, fs, m)
def softserve(name, base, R_, H, m, tiers=4.5, seg=72, n=130, wave=0.0):   # a rope of ice cream winding up to a tip
    def r(t, an): ph = (t * tiers + an / 6.2832) % 1; return R_ * (1 - t) ** .8 * (.80 + .26 * math.sin(math.pi * ph) ** .55) * (1 + wave * math.cos(9 * an + t * 14))
    vs, fs = [], []
    for k in range(n + 1):
        t = k / n
        for i in range(seg): an = i / seg * 6.2832; q = r(min(t, .999), an); vs.append((q * math.cos(an) + .1 * R_ * t ** 6, q * math.sin(an), H * t))
    for k in range(n):
        for i in range(seg): j = (i + 1) % seg; fs.append((k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i))
    o = mesh(name, vs, fs, m); o.location = base; return o
def joined(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); return objs[0]

# ---- the land ----
HILLS = [(-9.4, 8.2, 5.0, 2.8, 2.5), (10.2, 8.0, 5.0, 2.7, 2.3), (-2.5, 18, 6.5, 3.4, 3.0), (-13, 21, 8, 4.4, 3.7), (13, 20, 7.5, 4.2, 3.1), (4, 33, 9, 5, 3.7), (-16, 38, 12, 6, 6.2), (24, 37, 12, 6, 5.9)]
def lift(x, y):
    z = cap = 0
    for cx, cy, rx, ry, h in HILLS:
        g = math.exp(-((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2); z += h * g; cap = max(cap, g)
    return z, cap
def height(x, y): return lift(x, y)[0] + noise.noise(Vector((x * .55, y * .5, 4))) * .05 + noise.noise(Vector((x * 1.7, y * 1.4, 8))) * .014
PINK, PINK2, CREAM = srgb('#F2679F'), srgb('#DE4585'), srgb('#FFF0DE')
def icing():
    m = mat('icing', PINK, .42, sub=.25, coat=.35); t, b = nodes(m); b.inputs['Subsurface Radius'].default_value = (1, .45, .4); b.inputs['Subsurface Scale'].default_value = .12; b.inputs['Coat Roughness'].default_value = .22
    N = lambda k: t.nodes.new(k); L = t.links.new
    geo = N('ShaderNodeNewGeometry'); cap = N('ShaderNodeAttribute'); cap.attribute_name = 'cap'
    big = N('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = .35; big.inputs['Detail'].default_value = 3; L(geo.outputs['Position'], big.inputs['Vector'])
    base = N('ShaderNodeValToRGB'); base.color_ramp.elements[0].position = .38; base.color_ramp.elements[1].position = .62; base.color_ramp.elements[0].color = (*PINK2, 1); base.color_ramp.elements[1].color = (*PINK, 1); L(big.outputs['Fac'], base.inputs[0])
    # cream on the hilltops, running down in drips
    mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.62, .16, .2); L(geo.outputs['Position'], mp.inputs['Vector'])
    dr = N('ShaderNodeTexNoise'); dr.inputs['Scale'].default_value = 1.0; dr.inputs['Detail'].default_value = 0; L(mp.outputs[0], dr.inputs['Vector'])
    ma = N('ShaderNodeMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = .8; ma.inputs[2].default_value = -.4; L(dr.outputs['Fac'], ma.inputs[0])
    ad = N('ShaderNodeMath'); L(cap.outputs['Fac'], ad.inputs[0]); L(ma.outputs[0], ad.inputs[1])
    edge = N('ShaderNodeValToRGB'); edge.color_ramp.elements[0].position = .60; edge.color_ramp.elements[1].position = .625; L(ad.outputs[0], edge.inputs[0])
    mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L(edge.outputs[0], mx.inputs[0]); L(base.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*CREAM, 1); L(mx.outputs[2], b.inputs['Base Color'])
    soft = N('ShaderNodeValToRGB'); soft.color_ramp.elements[0].position = .585; soft.color_ramp.elements[1].position = .68; soft.color_ramp.interpolation = 'EASE'; L(ad.outputs[0], soft.inputs[0])
    # the knife's long soft strokes
    wv = N('ShaderNodeTexNoise'); wv.inputs['Scale'].default_value = 1.0; wv.inputs['Detail'].default_value = 2; m2 = N('ShaderNodeMapping'); m2.inputs['Scale'].default_value = (.7, 3.2, 1); m2.inputs['Rotation'].default_value = (0, 0, .25); L(geo.outputs['Position'], m2.inputs['Vector']); L(m2.outputs[0], wv.inputs['Vector'])
    b1 = N('ShaderNodeBump'); b1.inputs['Strength'].default_value = .35; b1.inputs['Distance'].default_value = .1; L(wv.outputs['Fac'], b1.inputs['Height'])
    b2 = N('ShaderNodeBump'); b2.inputs['Strength'].default_value = .8; b2.inputs['Distance'].default_value = .12; L(soft.outputs[0], b2.inputs['Height']); L(b1.outputs[0], b2.inputs['Normal']); L(b2.outputs[0], b.inputs['Normal'])
    return m
JELLY = [srgb(c) for c in ['#E81E5E', '#17A36C', '#FF9F0A', '#6E3BE0', '#FF5C1A', '#1C8FE0']]
GLOW = .75 if night else 0
def dome(name, m):
    pr = [(.50, 0), (.525, .05), (.52, .14)] + [(.50 * math.cos(q) ** .8 + .012, .14 + .62 * math.sin(q) ** .92) for q in [i / 12 * 1.5 for i in range(1, 13)]]
    return lathe(name, pr, m, 40)
def drops(group, spots):   # sugared gumdrops: (x, y, width in the drawing's units, colour)
    for k, (x, y, w, c) in enumerate(spots):
        p = W.G(x, y); u = W.unit(y); o = dome(f'{group}gd{k}', sugar(f'{group}s{k}', JELLY[c], 34, GLOW)); s = w * u; p.z = height(p.x, p.y) - .04 * s; o.location = p; o.scale = (s, s, s * 1.05); o.rotation_euler = (rnd.uniform(-.06, .06), rnd.uniform(-.08, .08), rnd.random() * 6); W.put(group, o)

PATH = [(46, 772), (24, 716), (12, 664), (22, 618), (50, 581), (92, 552), (140, 531), (190, 515), (236, 502), (272, 491), (297, 481), (310, 472.5), (311, 465.5), (301, 460)]
if want('ground'):
    vs, fs, caps, nx, ny = [], [], [], 210, 260
    for j in range(ny + 1):
        y = -3.4 + 73 * (j / ny) ** 2.1; half = 5 + (y + 3.4) * .8
        for i in range(nx + 1): x = (i / nx * 2 - 1) * half; vs.append((x, y, height(x, y))); caps.append(lift(x, y)[1])
    for j in range(ny):
        for i in range(nx): q = j * (nx + 1) + i; fs.append((q, q + 1, q + nx + 2, q + nx + 1))
    g = mesh('ground', vs, fs, icing()); at_ = g.data.attributes.new('cap', 'FLOAT', 'POINT'); at_.data.foreach_set('value', caps); W.put('ground', g)
    # biscuits lead to the mountain
    bis = mat('biscuit', srgb('#D39A55'), .85, noise_amt=.35, noise_scale=5, color2=srgb('#B87838')); bump(bis, 14, .5, 6); choc = mat('choc', srgb('#4A2618'), .35, coat=.4); prot = []
    for v in range(3):
        r2 = random.Random(v); o = lathe(f'bis{v}', [(.40, 0), (.48, .03), (.50, .08), (.47, .125), (.38, .15), (.2, .165), (.02, .165)], bis, 44, lambda an, t, v=v: 1 + .05 * noise.noise(Vector((math.cos(an) * 1.6, math.sin(an) * 1.6, v * 5))))
        chips = [ball(f'chip{v}{i}', (math.cos(q) * r, math.sin(q) * r, .15), (.055, .05, .035), choc, 10) for i, (q, r) in enumerate([(i * 2.4 + r2.random(), .06 + .33 * (i / 8) ** .6) for i in range(9)])]; prot.append(joined([o] + chips))
    pl, last = [], None
    pts = [W.G(x, y) for x, y in PATH]
    for i in range(len(pts) - 1):
        for q in range(12):
            p = pts[i].lerp(pts[i + 1], q / 12)
            if last is None or (p - last).length > .98: last = p; e = .3; n_ = Vector((height(p.x - e, p.y) - height(p.x + e, p.y), height(p.x, p.y - e) - height(p.x, p.y + e), 2 * e)).normalized(); rot = n_.to_track_quat('Z', 'Y').to_matrix() @ Matrix.Rotation(rnd.random() * 6, 3, 'Z'); s = rnd.uniform(.80, .92); pl.append((Vector((p.x + rnd.uniform(-.07, .07), p.y, height(p.x, p.y) - .02)), s, rot, rnd.randrange(3)))
    W.put('ground', *scatter('path', prot, pl))
    # sprinkles, in drifts
    cols = ['#FF4F93', '#FFD23F', '#58C7F5', '#6FD08C', '#A27BFF', '#FFFFFF', '#FF8A3D']; sp = []
    for i, c in enumerate(cols): o = blob(f'spr{i}', [((q * .16, 0, 0), (.13, .13, .13)) for q in range(-3, 4)], res=.06); o.data.materials.append(mat(f'spr{i}', srgb(c), .3, sub=.1, coat=.5)); sp.append(o)
    pl = []
    while len(pl) < 1500:
        x, y = rnd.uniform(-215, 615), 436 + 350 * rnd.random() ** .8; p = W.G(x, y)
        if noise.noise(Vector((p.x * .33, p.y * .22, 5))) + rnd.uniform(-.35, .35) < .16: continue
        if any((p - c[0]).length < .5 for c in ()): continue
        if abs(x - 200) < 125 and 575 < y < 690 and rnd.random() < .7: continue
        p.z = height(p.x, p.y) + .015; pl.append((p, rnd.uniform(.055, .075) * (1 + max(0, 520 - y) / 70), (rnd.uniform(-.25, .25), rnd.uniform(-.2, .2), rnd.random() * 6.28), rnd.randrange(len(cols))))
    W.put('ground', *scatter('sprinkle', sp, pl))
    drops('ground', [(-58, 566, 74, 3), (-112, 590, 58, 2), (-14, 590, 44, 0), (452, 572, 82, 1), (516, 600, 62, 0), (384, 590, 46, 2), (-160, 508, 34, 1), (548, 512, 38, 3), (120, 487, 17, 1), (137, 489, 13, 2), (356, 474, 13, 3), (52, 470, 14, 0)])
    # candy-floss trees on the hills
    fl = [mat(f'floss{i}', srgb(c), 1, sub=.4, noise_amt=.25, noise_scale=1.5, color2=srgb(c2)) for i, (c, c2) in enumerate([('#FF9CC8', '#F873AF'), ('#93CCFA', '#66B2F0'), ('#CDA8FF', '#AC7DF0')])]
    for f_ in fl: bump(f_, 5, .9, 8, .25)
    stick = mat('stick', (.95, .93, .9), .6)
    for k, (x, y, r, c) in enumerate([(-72, 497, 1.05, 0), (-128, 487, .8, 1), (478, 494, 1.0, 2), (532, 489, .75, 0), (168, 452.5, 1.0, 1), (128, 452, .8, 0), (26, 452.5, 1.0, 2), (-20, 449, 1.2, 0), (398, 451, 1.15, 0), (440, 449.5, 1.5, 1)]):
        p = W.G(x, y); 
        # the point of the hill that is seen at (x, y): walk along the ray until it meets the land
        o0, d_ = W.cam.location.copy(), W.at(x, y, 1) - W.cam.location; t_ = 2.0
        while t_ < 90 and (o0 + d_ * t_).z > height((o0 + d_ * t_).x, (o0 + d_ * t_).y): t_ += .05
        p = o0 + d_ * t_
        W.put('ground', cyl(f'fst{k}', p + Vector((0, 0, .35 * r)), .07 * r, .9 * r, stick, r2=.05 * r, seg=12, bevel=0))
        o = far_tree(f'ft{k}', p + Vector((0, 0, .62 * r)), r * .82, fl[c], k + 20, 1.1); W.put('ground', o)

# ---- the lollipops ----
def swirl(group, x, yb, yh, r, c1, c2, turn=0, lean=0.0):
    p = W.G(x, yb); p.z = height(p.x, p.y); u = W.unit(yb); R_ = r * u; H = (yb - yh) * u; T = 3.0; ro = R_ / (T * 4) * 1.16; hub = Vector((0, 0, H)); parts = []
    for k, c in enumerate((c1, c2)):
        n = 130; pts = []
        for i in range(n + 1): t = i / n; th = t ** .75 * T * 6.2832; q = R_ * (.02 + .93 * th / (T * 6.2832)); an = th + math.pi * k + turn; pts.append(hub + Vector((math.cos(an) * q, 0, math.sin(an) * q)))
        m = mat(f'{group}c{k}', srgb(c), .22, sub=.3, coat=1.0, emit=(srgb(c), .22) if night else None); nodes(m)[1].inputs['Subsurface Radius'].default_value = (1, .5, .4); nodes(m)[1].inputs['Subsurface Scale'].default_value = .1
        o = tube(f'{group}{k}', pts, [ro * (.55 + .45 * min(1, i / 14)) * min(1, .25 + (n - i) / 9) for i in range(n + 1)], m, 14); o.scale = (1, 1.7, 1); parts.append(o)
    parts.append(cyl(f'{group}st', (0, 0, H * .47), R_ * .062, H * .98, mat(f'{group}stick', (.96, .94, .9), .45, sub=.1), seg=20, bevel=0))
    # a satin bow under the head
    bm = mat(f'{group}bow', srgb(c1), .4, coat=.3); zb = H - R_ * 1.06
    for s in (-1, 1):
        o = ball(f'{group}b{s}', (s * R_ * .19, -R_ * .1, zb + R_ * .02), (R_ * .17, R_ * .07, R_ * .115), bm, 20); o.rotation_euler = (0, s * -.35, 0); parts.append(o)
        parts.append(tube(f'{group}t{s}', [(s * R_ * .03, -R_ * .1, zb), (s * R_ * .11, -R_ * .13, zb - R_ * .14), (s * R_ * .13, -R_ * .1, zb - R_ * .3)], [R_ * .03, R_ * .035, R_ * .02], bm))
    parts.append(ball(f'{group}k', (0, -R_ * .13, zb), (R_ * .06, R_ * .05, R_ * .06), bm, 14))
    e = bpy.data.objects.new(group, None); link(e); e.location = p; e.rotation_euler = (0, lean, .12)
    for o in parts: o.parent = e
    W.put(group, *parts)
for g_, spec in {'lolly0': (52, 556, 398, 54, '#F04E92', '#FFF0E0', .4, -.05), 'lolly1': (352, 536, 372, 47, '#8E63E6', '#FFE9F6', 2.2, .06), 'lolly2': (-128, 552, 424, 42, '#2FB59A', '#FFF6DC', 1.0, .05), 'lolly3': (508, 556, 404, 50, '#FF9A2E', '#FFF6DC', 3.0, -.05)}.items():
    if want(g_) or want('ground'): swirl(g_, *spec)

# ---- far away: cream mountains ----
if want('far'):
    def cream(n, c, c2): m = mat(n, srgb(c), .6, sub=.3, noise_amt=.2, noise_scale=.12, color2=srgb(c2)); nodes(m)[1].inputs['Subsurface Scale'].default_value = .4; return m
    for i, (y, hh, c, c2, sd) in enumerate([(62, 6.2, '#F08DBC', '#E070A8', 2), (98, 13, '#CFA0E8', '#BC88DE', 6), (150, 24, '#B4AEF0', '#A39BE8', 9)]):
        half = y * .85 + 12; N, M = 120, 16; vs, fs = [], []
        def ridge(x): return hh * (.55 + .5 * noise.noise(Vector((x * 2.6 / half + sd, i, 0))))
        for j in range(M + 1):
            t = j / M
            for k in range(N + 1): x = (k / N * 2 - 1) * half; vs.append((x, y + t * y * .3, ridge(x) * math.sin(t * math.pi / 2) - .2))
        for j in range(M):
            for k in range(N): q = j * (N + 1) + k; fs.append((q, q + 1, q + N + 2, q + N + 1))
        W.put('far', mesh(f'h{i}', vs, fs, cream(f'h{i}', c, c2)))
    def saucy(n, c, top):   # strawberry sauce runs down from the tip
        m = mat(n, srgb(c), .5, sub=.3, coat=.25); t, b = nodes(m); b.inputs['Subsurface Scale'].default_value = .4; N = lambda k: t.nodes.new(k); L = t.links.new
        co = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.42, .42, .03); no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1; no.inputs['Detail'].default_value = 0; sx = N('ShaderNodeSeparateXYZ')
        L(co.outputs['Object'], mp.inputs['Vector']); L(mp.outputs[0], no.inputs['Vector']); L(co.outputs['Object'], sx.inputs[0]); f = N('ShaderNodeMath'); f.operation = 'MULTIPLY_ADD'; f.inputs[1].default_value = 16; L(no.outputs['Fac'], f.inputs[0]); L(sx.outputs['Z'], f.inputs[2])
        g = N('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = top + 8; L(f.outputs[0], g.inputs[0]); mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L(g.outputs[0], mx.inputs[0]); mx.inputs[6].default_value = (*srgb(c), 1); mx.inputs[7].default_value = (*srgb('#D92C68'), 1); L(mx.outputs[2], b.inputs['Base Color'])
        return m
    def P_(x, d, up=0.0): return Vector(((x - 200) * d / W.k, d - W.D, up))
    W.put('far', softserve('peak', P_(306, 74, 1.0), 9.6, 19.5, saucy('van', '#FFEBD2', 13.5), 4.2)); W.put('far', ball('cherry', P_(309, 74, 21.0), 1.5, mat('cherry', srgb('#E0284A'), .15, coat=1), 32), tube('stalk', [P_(309, 74, 22), P_(313, 74, 24.2), P_(321, 74, 25.6)], [.16, .13, .1], mat('stalk', srgb('#5E8F3C'), .6)))
    W.put('far', softserve('peak2', P_(-92, 96, 4), 9, 17, cream('mint', '#A8E8C8', '#84D6B0'), 4), softserve('peak3', P_(520, 104, 4), 11, 21, cream('lil', '#E3B2EC', '#D095E2'), 4.4))
    for k, (x, d, r, c) in enumerate([(88, 88, 7.5, '#F48AA6'), (57, 92, 6.2, '#FFD98A'), (120, 94, 5.2, '#A8D4FF')]):   # three scoops
        o = lathe(f'scoop{k}', [(1.12, 0), (1.18, .1), (1.08, .2), (1.02, .26)] + [(math.cos(q), .3 + math.sin(q)) for q in [i / 14 * 1.56 for i in range(15)]], cream(f'sc{k}', c, c), 60, lambda an, t, k=k: 1 + (.05 * math.sin(an * 11 + k) if t < .16 else .012 * noise.noise(Vector((an * 3, t * 9, k))))); o.location = P_(x, d, 1.6); o.scale = (r,) * 3; W.put('far', o)

# ---- candy-floss clouds ----
for k, (x, y, sz, sd, c) in enumerate([(118, 116, 1.15, 3, (1, .62, .80)), (316, 196, .8, 8, (1, .74, .86)), (-88, 214, .95, 5, (.86, .72, 1)), (512, 104, 1.15, 11, (1, .62, .80))]):
    if want(f'cloud{k}'):
        o = cloud(f'cloud{k}', W.at(x, y, 14), sz * 1.5, sd)
        for nd in o.data.materials[0].node_tree.nodes:
            if nd.type == 'PRINCIPLED_VOLUME': nd.inputs['Color'].default_value = (*c, 1); nd.inputs['Emission Color'].default_value = (*mix(c, W.L['sky'], .3), 1); nd.inputs['Emission Strength'].default_value = {'day': .22, 'dusk': .12, 'night': .03}[LIGHT]
        W.put(f'cloud{k}', o)

# ---- piped cream along the glass ----
if want('near'):
    cr = mat('piped', CREAM, .5, sub=.35, coat=.1); cp = mat('piped2', srgb('#FFB3D0'), .5, sub=.35, coat=.1); nodes(cr)[1].inputs['Subsurface Scale'].default_value = .08
    for k in range(17):
        x = -196 + k * 50 + rnd.uniform(-5, 5); mid = 60 < x < 340; y = 792 + rnd.uniform(-3, 3); s = rnd.uniform(.19, .21) * (.8 if mid else 1.15)
        o = softserve(f'kiss{k}', W.G(x, y, -.02), s, s * 1.05, cr if k % 2 else cp, 2.1, 60, 60, .05); o.rotation_euler = (rnd.uniform(-.05, .05), rnd.uniform(-.08, .08), rnd.random() * 6); W.put('near', o)
W.casts = {'ground': ['lolly0', 'lolly1', 'lolly2', 'lolly3']}
W.render(OUT, ONLY, SPP)
