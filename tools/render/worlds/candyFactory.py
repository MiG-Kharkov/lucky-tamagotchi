# The sweet factory: a great hall of sugar tiles and candy-cane columns. Chocolate falls from a cliff of chocolate bars
# into a river, a cupcake house, an ice-cream machine, gummy bears, a belt of sweets in front.  One look: day (indoors)
#   Blender -b -P worlds/candyFactory.py -- <out> day [px] [spp] [layers,…]
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from world import *
a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = int(a[3]) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
W = World(PX, 'day', horizon=352.0); rnd = random.Random(21)   # the camera stands higher than outdoors: the floor reaches up to the far wall
want = lambda *n: not ONLY or any(x in ONLY for x in n)
# soft light from high windows on the left, a warm hall round it
su = bpy.data.objects['sun']; su.data.energy = 3.7; su.data.color = (1, .92, .82); su.data.angle = math.radians(14); su.rotation_euler = (math.radians(46), 0, math.radians(-38))
bg_ = W.sc.world.node_tree.nodes['Background']; bg_.inputs[0].default_value = (1, .86, .90, 1); bg_.inputs[1].default_value = .66; W.sc.view_settings.exposure = .32

# ---- helpers ----
def nodes(m): t = m.node_tree; return t, t.nodes['Principled BSDF']
def bump(m, scale, strength, dist=.03, detail=5, stretch=(1, 1, 1)):
    t, b = nodes(m); co = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = strength; u.inputs['Distance'].default_value = dist
    t.links.new(co.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs['Vector']); t.links.new(n.outputs[0], u.inputs['Height']); t.links.new(u.outputs[0], b.inputs['Normal']); return m
def lathe(name, prof, m, seg=40, fn=None):
    vs, fs, n = [], [], len(prof)
    for k, (r, z) in enumerate(prof):
        for i in range(seg): an = i / seg * 6.2832; q = r * (fn(an, k / (n - 1)) if fn else 1); vs.append((q * math.cos(an), q * math.sin(an), z))
    for k in range(n - 1):
        for i in range(seg): j = (i + 1) % seg; fs.append((k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i))
    vs += [(0, 0, prof[-1][1])]; fs += [((n - 1) * seg + i, (n - 1) * seg + (i + 1) % seg, len(vs) - 1) for i in range(seg)]
    return mesh(name, vs, fs, m)
def softserve(name, base, R_, H, m, tiers=4.5, seg=72, n=130, wave=0.0):
    def r(t, an): ph = (t * tiers + an / 6.2832) % 1; return R_ * (1 - t) ** .8 * (.80 + .26 * math.sin(math.pi * ph) ** .55) * (1 + wave * math.cos(9 * an + t * 14))
    vs, fs = [], []
    for k in range(n + 1):
        t = k / n
        for i in range(seg): an = i / seg * 6.2832; q = r(min(t, .999), an); vs.append((q * math.cos(an) + .1 * R_ * t ** 6, q * math.sin(an), H * t))
    for k in range(n):
        for i in range(seg): j = (i + 1) % seg; fs.append((k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i))
    o = mesh(name, vs, fs, m); o.location = base; return o
def slab(name, outline, y0, y1, m, bevel=.01, seg=2):
    n = len(outline); vs = [(x, y0, z) for x, z in outline] + [(x, y1, z) for x, z in outline]
    fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    o = mesh(name, vs, fs, m, False)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'
    return o
def archway(w, h, n=14): r = w / 2; return [(-r, 0), (r, 0)] + [(r * math.cos(q), h - r + r * math.sin(q)) for q in [i / n * math.pi for i in range(n + 1)]]
def ring(c, r, m, name, rad, ry=1.0, n=28): return tube(name, [Vector(c) + Vector((r * math.cos(q), 0, r * ry * math.sin(q))) for q in [i / n * 6.2832 for i in range(n + 1)]], rad, m, 10)
def empty(name, loc, s=1.0, rot=(0, 0, 0)): e = link(bpy.data.objects.new(name, None)); e.location = loc; e.scale = (s,) * 3; e.rotation_euler = rot; return e
def under(e, objs):
    for o in objs:
        if o.parent is None: o.parent = e
    return objs
def glossy(n, c, r=.25, **k): return mat(n, srgb(c) if isinstance(c, str) else c, r, coat=1, sub=.2, **k)
FL = lambda y: W.H * W.k / (y - W.h)     # how deep the floor is at the drawing's y
CREAM, PINK, ROSE, LILAC, MINT = '#FFF0DE', '#FF9CC4', '#EE4D8E', '#B99AF0', '#8FE0C0'
CANDY = ['#FF4F93', '#FFC928', '#46BFF2', '#58CC8A', '#9B72FF', '#FF8A3D']

# ---- the hall: wall, windows, columns, lamps, a glass pipe full of sweets ----
WD = 36.0; wu = WD / W.k; V = lambda x, y, dd=0.0: W.at(x, y, WD + dd)
if want('far'):
    wall = mat('wall', srgb('#F8B6C5'), .8, noise_amt=.12, noise_scale=.12, color2=srgb('#EC9AB6')); p0 = V(200, 404); W.put('far', box('wall', (0, p0.y + .5, 20), (90, 1, 44), wall, bevel=0))
    # outside: a hazy morning over the sweet hills
    pane = mat('pane', (.02, .02, .02), .9, emit=((1, 1, 1), 1.25)); t, b = nodes(pane); co = t.nodes.new('ShaderNodeTexCoord'); se = t.nodes.new('ShaderNodeSeparateXYZ'); mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs['From Max'].default_value = 19; rp = t.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (1, .86, .80, 1); rp.color_ramp.elements[1].color = (.42, .72, 1, 1); q = rp.color_ramp.elements.new(.45); q.color = (.86, .93, 1, 1)
    t.links.new(co.outputs['Object'], se.inputs[0]); t.links.new(se.outputs['Z'], mr.inputs['Value']); t.links.new(mr.outputs[0], rp.inputs[0]); t.links.new(rp.outputs[0], b.inputs['Emission Color']); far_ = lambda n, c, e=.8: mat(n, (.02, .02, .02), .9, emit=(srgb(c), e))
    h1, h2, wt, l1, l2 = far_('hill1', '#FFB4D2', 1.15), far_('hill2', '#FF86B8', 1.15), far_('haze', '#FFFFFF', 1.1), far_('lol1', '#A488FF', 1.1), far_('lol2', '#5FD6AE', 1.1)
    def outside(k, b, ww, hh, sd):   # two hills, lollipop trees, a cloud, all flat against the pane
        cu = lambda x, a_, f, z: z + a_ * math.sin(x * f + sd); xs = [(-.5 + i / 24) * ww for i in range(25)]; ob = [slab(f'hl{k}a', [(-ww / 2, 0), (ww / 2, 0)] + [(x, cu(x, .7, .55, hh * .30)) for x in xs[::-1]], -.03, 0, h1, 0), slab(f'hl{k}b', [(-ww / 2, 0), (ww / 2, 0)] + [(x, cu(x, .8, .42, hh * .20)) for x in [q + 0 for q in xs[::-1]]], -.06, -.03, h2, 0)]
        for i, (fx, z, q, m) in enumerate([(.14, .43, .62, l1), (.30, .36, .46, l2), (-.30, .42, .52, l2)]): ob += [cyl(f'ls{k}{i}', (fx * ww, -.02, hh * (z - .065)), .07, hh * .13, wt, bevel=0, seg=10), ball(f'lb{k}{i}', (fx * ww, -.11, hh * z), (q, .02, q), m, 24)]
        ob += [ball(f'cl{k}{i}', (dx * ww, 0, hh * .70 + dz), (q, .02, q * .72), wt, 24) for i, (dx, dz, q) in enumerate([(-.16, 0, .9), (-.02, .35, 1.15), (.13, 0, .85)])]
        for o in ob: o.location = Vector(o.location) + b
        return ob
    fr = mat('frame', srgb(CREAM), .55, coat=.2)
    for k, (x, w, top) in enumerate([(-112, 128, 40), (232, 150, 4), (532, 128, 40)]):   # tall windows, round at the top
        b = V(x, 330, -.35); ww, hh = w * wu, (330 - top) * wu; W.put('far', *[(setattr(o, 'location', b), o)[1] for o in (slab(f'pane{k}', archway(ww, hh, 24), 0, .1, pane, 0), slab(f'mull{k}', [(-.16, 0), (.16, 0), (.16, hh), (-.16, hh)], -.16, .02, fr, .03), *[slab(f'bar{k}{q}', [(-ww / 2, z), (ww / 2, z), (ww / 2, z + .26), (-ww / 2, z + .26)], -.14, .02, fr, .03) for q, z in enumerate([hh * .30, hh * .60])])])
        W.put('far', *outside(k, b, ww, hh, k * 2.1))
        W.put('far', tube(f'arch{k}', [b + Vector(p) for p in [(-ww / 2, -.2, -.4), (-ww / 2, -.2, hh * .3), (-ww / 2, -.2, hh - ww / 2)] + [(ww / 2 * math.cos(q), -.2, hh - ww / 2 + ww / 2 * math.sin(q)) for q in [math.pi - i / 16 * math.pi for i in range(1, 16)]] + [(ww / 2, -.2, hh - ww / 2), (ww / 2, -.2, hh * .3), (ww / 2, -.2, -.4)]], .42, fr, 12), box(f'sill{k}', b + Vector((0, -.4, -.35)), (ww + 1.8, 1.1, .6), fr, bevel=.15))
    # the skirting: a row of piped cream, and biscuit panels under the windows
    bi = mat('bisc', srgb('#E0A866'), .85, noise_amt=.25, noise_scale=1.4); W.put('far', box('panel', (0, p0.y - .1, 1.35), (90, .5, 3.3), bi, bevel=.05))
    for i in range(44): W.put('far', ball(f'dotp{i}', V(-214 + i * 19.4, 347, -.6), .62, fr, 20))
    # candy-cane columns
    def cane(name, x, d, r, m1, m2, z1=34, turns=9):
        seg, rows = 60, 420; vs, fs, mi = [], [], []; c = Vector(((x - 200) * d / W.k, d - W.D, 0))
        for k in range(rows + 1):
            for i in range(seg): an = (i / seg - k / rows * turns) * 6.2832; vs.append((c.x + r * math.cos(an), c.y + r * math.sin(an), z1 * k / rows))
        for k in range(rows):
            for i in range(seg): j = (i + 1) % seg; fs.append((k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i)); mi.append(i * 3 < seg)
        o = mesh(name, vs, fs, m2); o.data.materials.append(m1); o.data.polygons.foreach_set('material_index', [int(q) for q in mi]); return [o, cyl(name + 'b', (c.x, c.y, .55), r * 1.5, 1.1, fr, bevel=.2, seg=48), cyl(name + 'b2', (c.x, c.y, 1.3), r * 1.25, .5, m1, bevel=.15, seg=48)]
    wh = glossy('cw', '#FFF8F0'); rs = glossy('cr', '#EE3F80')
    for k, (x, d) in enumerate([(76, 31), (420, 31), (-196, 27), (606, 27)]): W.put('far', *cane(f'col{k}', x, d, 1.02, rs, wh))
    # round lamps like boiled sweets
    for k, (x, y, r, c) in enumerate([(148, 74, 14, '#FFC46A'), (318, 34, 17, '#FF9DBE'), (18, 26, 17, '#B9A2FF'), (470, 70, 15, '#8FE3C4'), (-68, 78, 13, '#FFC46A')]):
        d = 25; c0 = W.at(x, y, d); q = r * d / W.k; W.put('far', ball(f'lamp{k}', c0, q, mat(f'lamp{k}', srgb(c), .2, coat=1, sub=.3, emit=(srgb(c), 1.1)), 36), cyl(f'lcap{k}', c0 + Vector((0, 0, q)), q * .34, q * .3, mat('brass', srgb('#D9A24E'), .3, metal=.8), seg=24), tube(f'cord{k}', [c0 + Vector((0, 0, q)), c0 + Vector((0, 0, 24))], .06, fr))

# ---- the floor of sugar tiles, the river's banks ----
RIVER = [(57, 497, 20), (55, 530, 25), (47, 566, 31), (43, 604, 40), (46, 640, 50), (46, 684, 62), (40, 730, 76), (34, 790, 92)]   # its middle and half width at each y
def riv(y):
    for (x0, y0, h0), (x1, y1, h1) in zip(RIVER, RIVER[1:]):
        if y <= y1: t = max(0, (y - y0) / (y1 - y0)); t = t * t * (3 - 2 * t) * .4 + t * .6; return x0 + (x1 - x0) * t, h0 + (h1 - h0) * t
    return RIVER[-1][0], RIVER[-1][2]
choc = mat('choc', srgb('#5B2E1A'), .22, coat=1, sub=.05); t_, b_ = nodes(choc); b_.inputs['Coat Roughness'].default_value = .08; bump(choc, 1.4, .35, .10, 3, (1, .5, 1))
if want('ground'):
    fl = mat('tiles', srgb('#FFE4E6'), .24, coat=.55); t, b = nodes(fl); N = lambda k: t.nodes.new(k); L = t.links.new; b.inputs['Coat Roughness'].default_value = .12
    geo = N('ShaderNodeNewGeometry'); mp = N('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, math.pi / 4); mp.inputs['Location'].default_value = (.35, .2, .5); L(geo.outputs['Position'], mp.inputs[0]); ch = N('ShaderNodeTexChecker'); ch.inputs['Scale'].default_value = .82; ch.inputs[1].default_value = (*srgb('#FFEDE6'), 1); ch.inputs[2].default_value = (*srgb('#F7A9C6'), 1); L(mp.outputs[0], ch.inputs['Vector'])
    no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.4; no.inputs['Detail'].default_value = 5; L(geo.outputs['Position'], no.inputs['Vector']); mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = .22; L(ch.outputs[0], mx.inputs[6]); L(no.outputs['Fac'], mx.inputs[7]); L(mx.outputs[2], b.inputs['Base Color'])
    W.put('ground', mesh('floor', [(-60, -4, 0), (60, -4, 0), (60, 32, 0), (-60, 32, 0)], [(0, 1, 2, 3)], fl))
    # the river: chocolate between two rolls of icing
    vs, fs, NY, NX = [], [], 90, 24; lft, rgt = [], []
    for j in range(NY + 1):
        y = 493 + 300 * j / NY; x, h_ = riv(y); wob = 3.2 * math.sin(y * .045); L0, R0 = W.G(x - h_ + wob, y, .05), W.G(x + h_ - wob * .6, y, .05); lft.append(L0); rgt.append(R0)
        for i in range(NX + 1): vs.append(tuple(L0.lerp(R0, i / NX)))
    for j in range(NY):
        for i in range(NX): q = j * (NX + 1) + i; fs.append((q, q + NX + 1, q + NX + 2, q + 1))
    W.put('ground', mesh('river', vs, fs, choc)); ic = mat('icing', srgb('#FFC2DA'), .4, sub=.3, coat=.4)
    for n_, l in (('bl', lft), ('br', rgt)): W.put('ground', tube(n_, [p + Vector((0, 0, .02)) for p in l[::5]], [.115 + .02 * math.sin(i * 1.7) for i in range(len(l[::5]))], ic, 14))
    # the cliff: great chocolate bars, stacked; cream runs over its top
    bars = [mat('bar0', srgb('#6A3820'), .38, coat=.35), mat('bar1', srgb('#8A5230'), .42, coat=.3), mat('bar2', srgb('#F3DDC0'), .45, coat=.25)]
    def slabbar(name, x, y, z, w, d, h, m, rot=0):   # a bar with squares pressed into its face
        e = empty(name, (x, y, z), 1, (0, 0, rot)); ob = [box(name + 'b', (0, 0, h / 2), (w, d, h), m, bevel=.05)]; n = max(1, round(w / .62)); r = max(1, round(h / .5))
        for i in range(n):
            for k in range(r): ob.append(box(f'{name}{i}{k}', (-w / 2 + (i + .5) * w / n, -d / 2 - .01, (k + .5) * h / r), (w / n * .80, .10, h / r * .74), m, bevel=.045))
        W.put('ground', *under(e, ob))
    y0 = FL(497) - W.D + .75; u = FL(497) / W.k; X = lambda x: (x - 200) * u
    slabbar('ba', X(-8), y0, 0, 2.5, 1.5, 1.05, bars[0], .03); slabbar('bb', X(-150), y0 - .1, 0, 2.9, 1.5, .92, bars[1], -.05); slabbar('bc', X(-34), y0 + .15, 1.05, 2.2, 1.3, .9, bars[1], -.04); slabbar('bd', X(-170), y0 + .1, .92, 2.4, 1.3, .95, bars[2], .05); slabbar('be', X(-96), y0 + .2, 1.92, 2.3, 1.1, .72, bars[0], .03); slabbar('bf', X(74), y0 + .15, 0, .95, 1.3, .80, bars[2], .02)
    W.put('ground', box('ledge', (X(57), y0 + .25, 1.27), (1.0, 1.2, 2.54), bars[0], bevel=.06), softserve('cr1', (X(-10), y0 + .1, 1.95), .52, .72, mat('crm', srgb(CREAM), .5, sub=.3), 2.4), softserve('cr2', (X(-128), y0 + .1, 2.64), .46, .62, bpy.data.materials['crm'], 2.4), ball('ch1', (X(-10) + .04, y0 + .05, 2.72), .15, glossy('chy', '#E0203F', .1), 24))
    # a strawberry-lace of gumdrops along the far bank, few and big
    def drop(name, x, y, w, c):
        p = W.G(x, y); s = w * W.unit(y); m = mat(name, srgb(c), .55, sub=.35); t, b = nodes(m); co = t.nodes.new('ShaderNodeTexCoord'); v = t.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 30; r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .16; r.color_ramp.elements[1].position = .42; r.color_ramp.elements[0].color = (*mix(srgb(c), (1, 1, 1), .8), 1); r.color_ramp.elements[1].color = (*srgb(c), 1); t.links.new(co.outputs['Object'], v.inputs['Vector']); t.links.new(v.outputs['Distance'], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
        o = lathe(name, [(.50, 0), (.525, .05), (.52, .14)] + [(.50 * math.cos(q) ** .8 + .012, .14 + .62 * math.sin(q) ** .92) for q in [i / 12 * 1.5 for i in range(1, 13)]], m, 40); o.location = p; o.scale = (s,) * 3; W.put('ground', o)
    for k, (x, y, w, c) in enumerate([(-70, 560, 62, 4), (-118, 590, 74, 0), (-40, 588, 40, 1), (470, 560, 70, 3), (520, 590, 56, 5), (440, 476, 30, 1), (106, 452, 20, 5), (124, 456, 15, 3), (260, 440, 18, 4)]): drop(f'gd{k}', x, y, w, CANDY[c])
    # the marshmallow stool of the first bear
    p = W.G(364, 607); u = W.unit(607); mw = mat('mallow', srgb('#FFF3F4'), .8, sub=.5); W.put('ground', lathe('stool', [(17 * u, 0), (21 * u, 2 * u), (22 * u, 10 * u), (21 * u, 19 * u), (17 * u, 22 * u), (.1 * u, 22.5 * u)], mw, 48)); W.groups['ground'][-1].location = p
    # the belt's frame: striped front, rollers
yb = lambda y, z: (W.H - z) * W.k / (y - W.h) - W.D     # the depth at which something z high is seen at y
BZ = .30; B0, B1 = yb(677.5, BZ), yb(659, BZ)
if want('belt'):
    rub = mat('rubber', srgb('#A78BE8'), .55, coat=.15); lil = glossy('panel', '#F6EDFF', .3); pk = glossy('pk', '#F0609C', .3); mid = (B0 + B1) / 2; w_ = B1 - B0
    W.put('belt', box('top', (0, mid, BZ - .03), (12, w_, .06), rub, bevel=.025), box('front', (0, B0 - .02, BZ - .20), (12, .06, .26), lil, bevel=.02), box('rail', (0, B0 - .03, BZ - .045), (12, .07, .05), pk, bevel=.02), box('rail2', (0, B0 - .03, BZ - .33), (12, .08, .06), pk, bevel=.02), box('back', (0, B1 + .01, BZ - .0), (12, .05, .07), pk, bevel=.02))
    br = mat('brs', srgb('#E8B04E'), .25, metal=.8)
    for i in range(27): x = -4.4 + i * .34; W.put('belt', cyl(f'rl{i}', (x, B0 - .06, BZ - .19), .075, .05, br, rot=(math.pi / 2, 0, 0), seg=24, bevel=.012), cyl(f'rk{i}', (x, B0 - .09, BZ - .19), .028, .03, pk, rot=(math.pi / 2, 0, 0), seg=16, bevel=.008))

# ---- the falling chocolate and its foam ----
SD = FL(497); su_ = SD / W.k; S_ = lambda x, y, dd=0.0: W.at(x, y, SD + dd)
if want('stream'):
    vs, fs, NN, M = [], [], 50, 60
    for j in range(M + 1):
        t = j / M; y = 371 + 129 * t; w = 23 + 11 * t ** 1.5
        for i in range(NN + 1): s = i / NN; vs.append(S_(57 + (s - .5) * w + .8 * math.sin(t * 6), y, -.02 - .22 * math.sin(s * math.pi) - .05 * math.sin(s * 19 + 1.2 * math.sin(t * 4)) - .16 * math.sin(min(1, t * 7) * 1.57) + .22 * max(0, 1 - t * 14)))
    for j in range(M):
        for i in range(NN): q = j * (NN + 1) + i; fs.append((q, q + 1, q + NN + 2, q + NN + 1))
    m = mat('fallc', srgb('#7E4522'), .30, coat=.6); bump(m, 3, .5, .08, 3, (4, 4, .4)); W.put('stream', mesh('fall', vs, fs, m))
if want('splash'):
    fo = mat('foam', srgb('#F6DEC0'), .5, sub=.4, coat=.4); r_ = random.Random(3); W.put('splash', *[ball(f'fo{i}', S_(57 + 27 * math.cos(q) * s, 501 + 5 * math.sin(q) * s - h, -.35 - .02 * i), r * su_, fo, 18) for i, (q, s, h, r) in enumerate([(r_.random() * 6.28, r_.uniform(.35, 1), r_.uniform(0, 7), r_.uniform(2.4, 5.6)) for _ in range(26)])])
if want('boat'):   # a strawberry-chocolate boat with a wafer sail
    p = W.G(44, 604, .06); u = W.unit(604); e = empty('bo', p, u, (0, 0, .28)); hull = mat('hull', srgb('#F2689F'), .3, coat=.7, sub=.15); wf = mat('wafer', srgb('#F0BE74'), .75, noise_amt=.2, noise_scale=.4); t, b = nodes(wf); ck = t.nodes.new('ShaderNodeTexBrick'); ck.inputs['Scale'].default_value = .16; ck.offset = 0; ck.inputs['Mortar Size'].default_value = .06; ck.inputs['Color1'].default_value = ck.inputs['Color2'].default_value = (1, 1, 1, 1); ck.inputs['Mortar'].default_value = (0, 0, 0, 1); co = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (math.pi / 2, 0, 0); t.links.new(co.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], ck.inputs['Vector']); bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 1; bu.inputs['Distance'].default_value = .8; t.links.new(ck.outputs['Color'], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal'])
    vs, fs, A_, B_ = [], [], 28, 10
    for j in range(B_ + 1):
        v = j / B_
        for i in range(A_ + 1): t = i / A_ * 2 - 1; w = 11 * (1 - abs(t) ** 2.6); vs.append((29 * t * (.80 + .20 * v), w * math.cos(math.pi * (1 - v * .5)) * -1 * (1 if True else 0), 0)); vs[-1] = (29 * t * (.78 + .22 * v ** .6), -w * v ** .55, 14 * v + 3.5 * abs(t) ** 3 * v)
    n_ = len(vs); vs += [(x, -y, z) for x, y, z in vs]
    for o_ in (0, n_):
        for j in range(B_):
            for i in range(A_): q = o_ + j * (A_ + 1) + i; fs.append((q, q + 1, q + A_ + 2, q + A_ + 1))
    h_ = mesh('hull', vs, fs, hull); sol = h_.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 1.6; h_.location = (0, 0, -3)
    dk = slab('deck', [(29 * .98 * t, 0) for t in (-.92, .92)] + [(26, 1), (-26, 1)], -6, 6, mat('deck', srgb('#8A5230'), .5), 0); dk.location = (0, 0, 6.5)
    sail = slab('sail', [(2.5, 14), (25, 14), (19, 24), (11, 37), (2.5, 46)], -.9, .9, wf, .5); flag = slab('flag', [(-1, 50), (-15, 45), (-1, 40)], -.5, .5, glossy('flag', '#F0508E'), .3)
    W.put('boat', *under(e, [h_, dk, sail, flag, cyl('mast', (0, 0, 28), 1.5, 48, mat('mast', srgb('#F7D9A8'), .6), seg=14, bevel=.3), ball('mtop', (0, 0, 52), 2.6, glossy('mt', '#FFC928'), 16), tube('rail', [(29 * t, -11.2 * (1 - abs(t) ** 2.6) , 11.2 + 3.5 * abs(t) ** 3) for t in [i / 10 * 2 - 1 for i in range(11)]], 1.15, mat('crem2', srgb(CREAM), .5, sub=.3))]))

# ---- the cupcake house (its middle x 160, foot y 409): one unit here is one of the drawing's ----
HX, HY = 160, 409; hd = FL(HY); hu = hd / W.k; HP = Vector(((HX - 200) * hu, hd - W.D, 0)); HE = lambda n, rot=0: empty(n, HP, hu, (0, 0, rot)); hz = lambda y: HY - y
if want('cake', 'top', 'cherry', 'cdoor', 'ginger', 'arm'):
    lamp = mat('wlamp', srgb('#FFD884'), .4, emit=((1, .74, .36), 1.6)); wht = mat('icw', srgb('#FFF4EC'), .45, sub=.3, coat=.3); FR = -46   # the doorway stands at the front of the wrapper
if want('cake'):
    wr = mat('wrap', srgb('#F2609C'), .5, coat=.2); e = HE('e1'); pl = lambda an, t: 1 + .045 * (abs(((an * 28 / 6.2832) % 1) - .5) * 4 - 1)
    ob = [lathe('wrapper', [(40, 0), (40.5, 1), (44, 30), (48, 60), (51.5, 90), (52.5, 96), (50, 96.5)], wr, 336, pl)]
    fz = slab('frame', archway(40, 47), -2, 14, wht, 1.2); fz.location = (0, FR, 0); dk = slab('dark', archway(30, 41), -.4, 1.5, mat('dk', srgb('#8A4A22'), .8, emit=((1, .55, .2), .35)), 0); dk.location = (0, FR - 2, 0); st = lathe('stepc', [(26, 0), (28, 1.4), (27, 3.6), (0.5, 4)], mat('stepb', srgb('#D9A056'), .8), 40); st.location = (0, FR - 6, 0); ob += [fz, dk, st]
    for s in (-1, 1): q = (s * 29, -40, 62); w1 = ball(f'wp{s}', q, (7.5, 3, 7.5), lamp, 24); ob += [w1, ring((q[0], q[1] - 2, q[2]), 8.2, wht, f'wr{s}', 1.7), box(f'wx{s}', (q[0], q[1] - 3, q[2]), (15, 1.2, 1.3), wht, bevel=.2), box(f'wy{s}', (q[0], q[1] - 3, q[2]), (1.3, 1.2, 15), wht, bevel=.2)]
    W.put('cake', *under(e, ob))
if want('top'):   # thick pink cream in a swirl, sprinkles on it
    e = HE('e2', .3); cr = mat('cream', srgb('#FFB3D2'), .45, sub=.35, coat=.25); sk = lathe('skirt', [(46, 88), (58, 90), (62, 97), (60, 106), (50, 112)], cr, 120, lambda an, t: 1 + .035 * math.sin(an * 11) * (1 - t)); sw = softserve('swirl', (0, 0, 100), 60, 74, cr, 3.1, 96, 150); r_ = random.Random(8); ob = [sk, sw]; pr = []; pl = []
    for i, c in enumerate(CANDY + ['#FFFFFF']): o = blob(f'sp{i}', [((q * .16, 0, 0), (.13, .13, .13)) for q in range(-3, 4)], res=.06); o.data.materials.append(mat(f'sp{i}', srgb(c), .3, coat=.5)); pr.append(o)
    for i in range(150):
        t = r_.uniform(.02, .82); an = r_.uniform(3.0, 6.4) - .3; ph = (t * 3.1 + an / 6.2832) % 1; r = 60 * (1 - t) ** .8 * (.80 + .26 * math.sin(math.pi * ph) ** .55) + .5; pl.append(((r * math.cos(an), r * math.sin(an), 100 + 74 * t), 6.5, Vector((math.cos(an), math.sin(an), .5)).to_track_quat('Z', 'Y').to_matrix() @ Matrix.Rotation(r_.random() * 6, 3, 'Z'), r_.randrange(7)))
    W.put('top', *under(e, ob + scatter('spr', pr, pl)))
if want('cherry'): e = HE('e3'); W.put('cherry', *under(e, [ball('cher', (2, 0, 180), (12.5, 12.5, 11.5), glossy('cher', '#D9183A', .08), 36), tube('stalk', [(2, 0, 190), (5, 0, 201), (14, 0, 211)], [1.3, 1.1, 1.5], mat('stk', srgb('#5E8F3C'), .6))]))
if want('cdoor'):
    e = HE('e4'); wd = mat('cdw', srgb('#A5602F'), .5, coat=.3, noise_amt=.2, noise_scale=.2); o = slab('leaf', archway(29, 40.4), -1.6, .4, wd, .5); ob = [o] + [box(f'gr{k}', (x, -1.8, 13), (.9, .9, 25), mat('grv', srgb('#6E3A1A'), .7), bevel=.2) for k, x in enumerate((-5, 5))] + [ball('kn', (10, -3.2, 18), 2.1, glossy('kn', '#FFC928'), 16), ring((0, -1.9, 29), 5.2, wht, 'dw', 1.0), ball('dg', (0, -1.6, 29), (5, 1, 5), lamp, 20)]
    for o in ob: o.location = Vector(o.location) + Vector((0, FR - 4, 0))
    W.put('cdoor', *under(e, ob))
gb = mat('ginger', srgb('#C9803C'), .85, sub=.1, noise_amt=.2, noise_scale=.4); ice = mat('gice', srgb('#FFFFFF'), .5)
if want('ginger'):
    e = HE('e5'); FY = FR - 3.6; ob = [ball('gh', (0, FY, 26), (7.4, 2, 7.4), gb, 28), *[ball(f'gl{s}', (s * 4.4, FY, 5.5), (3.8, 1.9, 6.2), gb, 20) for s in (-1, 1)], ball('gb', (0, FY, 13.5), (7, 2.1, 8), gb, 24), ball('ga', (-8, FY, 15.5), (5.4, 1.7, 2.9), gb, 18)]
    ob += [ball(f'ge{s}', (s * 2.7, FY - 2, 27.5), (1.1, .6, 1.4), mat('gey', srgb('#3A1C0E'), .3), 12) for s in (-1, 1)] + [tube('gm', [(-3, FY - 2.0, 24.2), (0, FY - 2.3, 22.6), (3, FY - 2.0, 24.2)], .55, ice), ball('gb1', (0, FY - 2.2, 16), 1.2, glossy('gbt', '#F0508E'), 12), ball('gb2', (0, FY - 2.2, 11.5), 1.2, bpy.data.materials['gbt'], 12)] + [tube(f'gc{s}', [(s * 4.4 - 2.6, FY - 1.8, 3), (s * 4.4, FY - 2.2, 3.7), (s * 4.4 + 2.6, FY - 1.8, 3)], .5, ice) for s in (-1, 1)]; W.put('ginger', *under(e, ob))
if want('arm'): e = HE('e6'); q = ball('gar', (9.6, FR - 4.4, 19), (6.2, 1.7, 2.9), gb, 18); q.rotation_euler = (0, -.75, 0); W.put('arm', *under(e, [q]))

# ---- the ice-cream machine (its middle x 346, foot y 411) ----
MX, MY = 346, 411; md = FL(MY); mu = md / W.k; MP = Vector(((MX - 200) * mu, md - W.D, 0)); ME = lambda n: empty(n, MP, mu)
if want('machine', 'nozzle', 'cone', 'swirl', 'swirl2', 'lever'):
    en = mat('enamel', srgb('#FFF4EE'), .25, coat=.8); pkm = glossy('mpk', '#F47BAE'); br = mat('mbr', srgb('#E8B04E'), .25, metal=.8); wf2 = mat('wf2', srgb('#E9AE62'), .75); t, b = nodes(wf2); w1 = t.nodes.new('ShaderNodeTexWave'); w1.bands_direction = 'DIAGONAL'; w1.inputs['Scale'].default_value = .22; co = t.nodes.new('ShaderNodeTexCoord'); bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .9; bu.inputs['Distance'].default_value = .9; t.links.new(co.outputs['Object'], w1.inputs['Vector']); t.links.new(w1.outputs['Fac'], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal'])
if want('machine'):
    ob = [box('mbody', (0, 0, 72), (92, 60, 116), en, bevel=16), box('mfoot', (0, 0, 9), (84, 54, 14), pkm, bevel=4)]; ob[0].modifiers['b'].segments = 8
    # icing over its top, dripping
    vs, fs = [], []; drips = [7, 14, 5, 11, 17, 8, 4, 12, 9]; r_ = random.Random(2)
    ob += [box('mice', (0, 0, 126), (97, 65, 20), pkm, bevel=9)] + [ball(f'dr{i}', (-43 + i * 10.7, -30.5, 118 - q), (5.6, 4.2, 8 + q * .5), pkm, 20) for i, q in enumerate(drips)]; ob[2].modifiers['b'].segments = 6
    for i, (x, c) in enumerate([(-27, '#FF9CC4'), (0, '#FFE9B0'), (27, '#8FE0C0')]): ob += [ball(f'gl{i}', (x, -31, 98), (11.5, 6, 11.5), glossy(f'gl{i}', c, .1), 28), ring((x, -34, 98), 12, br, f'gr{i}', 1.5)]
    ob += [box('mpan', (-22, -31, 74), (36, 4, 17), mat('pan', srgb('#D9CBF5'), .4), bevel=3), *[ball(f'bt{i}', (-34 + i * 12, -34.5, 74), (3.9, 2, 3.9), glossy(f'bt{i}', c), 18) for i, c in enumerate(['#FF4F93', '#FFC928'])], box('mniche', (19, -30.5, 48), (38, 3, 60), mat('niche', srgb('#E4C2D8'), .6), bevel=1.4), box('mtray', (19, -37, 20), (36, 16, 4), br, bevel=1.4)]
    ob += [cyl('dial', (-22, -32, 44), 10, 3, en, rot=(math.pi / 2, 0, 0), seg=32, bevel=.6), ring((-22, -34, 44), 10, br, 'dialr', 1.4), tube('hand', [(-22, -35, 44), (-16, -35, 49)], 1.1, pkm)]
    # the sign on top: a big cone with two scoops
    cn = cyl('scone', (0, 0, 150), 2, 40, wf2, r2=19, seg=40, bevel=.5); ob += [cn, ball('sc1', (0, 0, 180), (22, 20, 19), mat('sc1', srgb('#FF9CC4'), .7, sub=.3, noise_amt=.12, noise_scale=.2), 36), ball('sc2', (1, 0, 203), (17, 16, 15.5), mat('sc2', srgb('#9BE6C8'), .7, sub=.3, noise_amt=.12, noise_scale=.2), 36), ball('sc3', (3, 0, 221), 6.5, glossy('sc3', '#E0203F', .1), 24)] + [ball(f'scd{i}', (22 * math.cos(q), 19 * math.sin(q), 170 + 2 * math.sin(i * 2.1)), (6.5, 6, 5.5), bpy.data.materials['sc1'], 16) for i, q in enumerate([i / 10 * 6.283 for i in range(10)])]
    W.put('machine', *under(ME('m1'), ob))
if want('nozzle'): W.put('nozzle', *under(ME('m2'), [cyl('nz1', (19, -39, 78), 11, 8, pkm, seg=32, bevel=1.5), cyl('nz2', (19, -39, 70), 4.5, 10, br, r2=8, seg=32, bevel=.6)]))
CX = 19
if want('cone'): W.put('cone', *under(ME('m3'), [cyl('cn', (CX, -40, 35), 1.4, 26, wf2, r2=9.4, seg=36, bevel=.3), tube('cnr', [(CX + 9.4 * math.cos(q), -40 + 9.4 * math.sin(q), 48) for q in [i / 20 * 6.2832 for i in range(21)]], 1.1, wf2)]))
for g_, c in (('swirl', '#FF8FBE'), ('swirl2', '#FF9A35')):
    if want(g_): W.put(g_, *under(ME('m' + g_), [softserve(g_ + 's', (CX, -40, 47), 12.4, 18, mat(g_, srgb(c), .45, sub=.35, coat=.3), 2.8)]))
if want('lever'): W.put('lever', *under(ME('m4'), [tube('lv', [(44, -20, 86), (52, -22, 100), (57, -22, 113)], 2.0, br), ball('lvb', (57.5, -22, 116), 6.2, glossy('lvb', '#F0407F', .15), 24), ball('lvp', (44, -20, 86), 4, br, 16)]))

# ---- the peppermint wheel on the wall: it turns ----
if want('wheel'):
    c = V(76, 208, -7); r = 5.6 * .55; vs = []; e = empty('whe', W.at(20, 236, 30), 1); R_ = 27 * 30 / W.k; seg = 72
    for g in range(6):
        for q, m in ((0, 'wr'), (1, 'ww')):
            pts = [(0, 0)]; a0 = (g * 2 + q) / 12 * 6.2832
            for s in range(13): rr = R_ * s / 12; an = a0 + .9 * (s / 12) ** 1.2; pts.append((rr * math.cos(an), rr * math.sin(an)))
            for s in range(1, 6): an = a0 + .9 + s / 6 * .5236; pts.append((R_ * math.cos(an), R_ * math.sin(an)))
            for s in range(12, 0, -1): rr = R_ * s / 12; an = a0 + .5236 + .9 * (s / 12) ** 1.2; pts.append((rr * math.cos(an), rr * math.sin(an)))
            mm = bpy.data.materials.get(m) or glossy(m, '#EE3F80' if q == 0 else '#FFF8F0'); W.put('wheel', *under(e, [slab(f'sg{g}{q}', pts[1:], -.18, .18, mm, .03)]))
    W.put('wheel', *under(e, [ring((0, 0, 0), R_, glossy('wrm', '#FFF8F0'), 'wrim', .22, 1, 48), ball('whub', (0, -.2, 0), (.34, .2, .34), glossy('whb', '#FFC928'), 24)]))

# ---- gummy bears: b1 on the stool, b2 and b3 in front ----
def bear(group, x, y, s, c, up=0.0, turn=0.0):   # s: how many of the drawing's units its unit is; 42 of them tall
    p = W.G(x, y, up); u = W.unit(y) * s; e = empty(group, p, u, (0, 0, turn)); m = mat(group, srgb(c), .12, sub=.35, coat=1, trans=.35); t, b = nodes(m); b.inputs['Subsurface Radius'].default_value = (1, .8, .6); b.inputs['Subsurface Scale'].default_value = .2; b.inputs['Emission Color'].default_value = (*srgb(c), 1); b.inputs['Emission Strength'].default_value = .10
    bs = [((0, 0, 13), (11, 8.5, 12)), ((0, -1, 29.5), (10, 8.8, 9.4)), ((-7.4, 0, 38), (4.6, 3.4, 4.6)), ((7.4, 0, 38), (4.6, 3.4, 4.6)), ((0, -8.4, 27), (4.4, 3.2, 3.4)), ((-10.5, -5.5, 18), (3.8, 5.6, 4.0)), ((10.5, -5.5, 18), (3.8, 5.6, 4.0)), ((-6.6, -7, 4.6), (4.6, 7.4, 4.6)), ((6.6, -7, 4.6), (4.6, 7.4, 4.6))]
    o = blob(group + 'g', [(tuple(q / 20 for q in p_), tuple(q / 20 for q in r)) for p_, r in bs], res=.05, thr=.72); o.scale = (20,) * 3; smooth(o, 6); o.data.materials.append(m); dk = mat(group + 'd', mix(srgb(c), (0, 0, 0), .62), .15, coat=1)
    W.put(group, *under(e, [o] + [ball(f'{group}e{q}', (q * 4, -9.0, 32), (1.5, .9, 1.7), dk, 14) for q in (-1, 1)] + [ball(group + 'n', (0, -11.6, 28.4), (1.9, 1, 1.4), dk, 14)]))
BEARS = {'b1': (364, 607, 1.38, '#2FBF4B', 22.5, .10), 'b2': (337, 657, 1.38, '#F0284E', 0, .22), 'b3': (390, 658, 1.38, '#FFA410', 0, -.25)}
for g_, (x, y, s, c, up, tr) in BEARS.items():
    if want(g_, 'ground'): bear(g_, x, y, s, c, up * W.unit(y), tr)

# ---- eight sweets that ride the belt ----
def sweet(i, objs): e = empty(f'sw{i}', Vector(((24 + i * 50 - 200) * (B0 + B1 + 2 * W.D) / 2 / W.k, (B0 + B1) / 2, BZ)), .01 * 1.32, (0, 0, .15 * (1 if i % 2 else -1))); W.put(f'sw{i}', *under(e, objs))
def wrapped(i, c, c2=None):
    m, m2 = glossy(f'wp{i}', c, .18), glossy(f'wq{i}', c2 or c, .3); st = glossy(f'wz{i}', '#FFFFFF', .2); ob = [ball(f'wb{i}', (0, 0, 7), (8.4, 7, 7), m, 28)]
    for s in (-1, 1):
        q = lathe(f'wt{i}{s}', [(1.4, 0), (3.2, 2.5), (6.4, 7)], m2, 48, lambda an, t: 1 + .16 * math.sin(an * 9) * t); q.location = (s * 7.4, 0, 7); q.rotation_euler = (0, s * math.pi / 2, 0); so = q.modifiers.new('s', 'SOLIDIFY'); so.thickness = .5; ob.append(q)
    return ob + [tube(f'wl{i}{k}', [(x + 1.6 * math.sin(q * 1.2), -7.15 * math.cos(q) * math.sqrt(max(.05, 1 - (x / 8.4) ** 2)), 7 + 7.1 * math.sin(q) * math.sqrt(max(.05, 1 - (x / 8.4) ** 2))) for q in [-1.1 + k2 * .3 for k2 in range(9)]], .8, st, 6) for k, x in enumerate((-3.4, 2.6))]
def macaron(i, c): m = mat(f'mc{i}', srgb(c), .75, sub=.2); return [lathe(f'mb{i}', [(8, 0), (9.4, .6), (9.8, 2.6), (9.2, 4.0)], m, 40, lambda an, t: 1 + .02 * math.sin(an * 23)), cyl(f'mf{i}', (0, 0, 5.4), 8.8, 3.2, mat(f'mfc{i}', srgb(CREAM), .6, sub=.3), seg=36, bevel=.9), lathe(f'mt{i}', [(9.2, 6.6), (9.9, 7.4), (9.6, 9.4), (7.6, 11.6), (4, 12.7), (.4, 13)], m, 40, lambda an, t: 1 + (.02 * math.sin(an * 23) if t < .3 else 0))]
if want('sw0'): sweet(0, wrapped(0, '#F0408A'))
if want('sw1'):
    bpy.ops.mesh.primitive_torus_add(major_radius=7.4, minor_radius=4.4, major_segments=48, minor_segments=20, location=(0, 0, 4.2)); o = bpy.context.object; o.data.materials.append(mat('dough', srgb('#D9964E'), .8)); [setattr(q, 'use_smooth', True) for q in o.data.polygons]
    bpy.ops.mesh.primitive_torus_add(major_radius=7.4, minor_radius=4.5, major_segments=48, minor_segments=20, location=(0, 0, 5.2)); g = bpy.context.object; g.scale = (1, 1, .86); g.data.materials.append(glossy('dgl', '#FF7DB4', .2)); [setattr(q, 'use_smooth', True) for q in g.data.polygons]; r_ = random.Random(4)
    dots = [tube(f'dsp{k}', [(7.4 * math.cos(q) - 1.1 * math.cos(w), 7.4 * math.sin(q) - 1.1 * math.sin(w), 9.0), (7.4 * math.cos(q) + 1.1 * math.cos(w), 7.4 * math.sin(q) + 1.1 * math.sin(w), 9.0)], .55, glossy(f'dsm{k}', CANDY[k % 6]), 6) for k, (q, w) in enumerate([(k * .52 + r_.random() * .3, r_.random() * 6) for k in range(12)])]; sweet(1, [o, g] + dots)
if want('sw2'): m = mat('cbar', srgb('#5E3019'), .3, coat=.6); sweet(2, [box('cb', (0, 0, 2.6), (22, 14, 5), m, bevel=1)] + [box(f'cb{i}{j}', (-7 + i * 7, -3.4 + j * 6.8, 5.6), (5.8, 5.6, 2.2), m, bevel=.8) for i in range(3) for j in range(2)])
if want('sw3'): sweet(3, macaron(3, '#7FD9B2'))
if want('sw4'): sweet(4, wrapped(4, '#FF8A1F', '#3FB54E'))   # the carrot sweet
if want('sw5'):
    ob = []
    for k, c in enumerate(('#7C4FE8', '#FFF4FA')): ob.append(tube(f'll{k}', [((1.2 + 7.2 * i / 60) * math.cos(i / 60 * 14 + math.pi * k), -1, 10 + (1.2 + 7.2 * i / 60) * math.sin(i / 60 * 14 + math.pi * k)) for i in range(61)], 1.75, glossy(f'll{k}', c, .15), 10))
    e = [tube('lst', [(6, 0, 4), (20, 2, .8)], .95, mat('lst', (.96, .94, .9), .5))]; sweet(5, ob + e)
if want('sw6'): sweet(6, macaron(6, '#FF9CC4'))
if want('sw7'): sweet(7, wrapped(7, '#9468F0'))
# ---- shafts of light from the windows: sheets of light, clear at their edges and at the foot ----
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
if want('beam'): W.put('beam', shaft('b0', (170, 292, 30), (90, 262, 600), (1, .95, .86), .72, 14, 3), shaft('b1', (-150, -60, 60), (-60, 80, 640), (1, .95, .86), .66, 14, 6))
W.casts = {'ground': ['cake', 'machine', 'b1', 'b2', 'b3', 'boat', 'top']}
W.render(OUT, ONLY, SPP)
