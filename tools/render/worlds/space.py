# Outer space: a little violet planet of dust and craters under a glowing nebula, a ringed giant in the sky.  day only
#   Blender -b -P worlds/space.py -- <out> day [px] [spp] [layers,…]
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from space_kit import *
a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = int(a[3]) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
W = World(PX, 'day'); rnd = random.Random(5)
want = lambda n: not ONLY or n in ONLY
# a near star low on the left, and the nebula's own violet light all round
sun = bpy.data.objects['sun']; sun.rotation_euler = tuple(math.radians(v) for v in (57, 0, -62)); sun.data.energy = 5.2; sun.data.color = (1.0, .74, .58); sun.data.angle = math.radians(2)
bg = bpy.context.scene.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.24, .15, .72, 1); bg.inputs[1].default_value = .40
W.sc.view_settings.exposure = .08

# craters: (x, y on the drawing, radius in metres, depth)
CR = [(330, 606, .78, .30), (354, 516, 1.0, .34), (52, 640, .56, .22), (-112, 548, 1.5, .5), (505, 640, 1.0, .36), (128, 480, 1.3, .36), (-60, 470, 1.6, .4), (445, 474, 2.0, .5), (250, 462, 1.6, .3), (556, 520, .9, .3), (-150, 680, .7, .24)]
cr = [(W.G(x, y), r, d) for x, y, r, d in CR]
def height(x, y):
    f = sstep(1.5, 9.0, y + 1.0); h = (noise.noise(Vector((x * .22, y * .16, 4))) * .42) * (.12 + f) + noise.noise(Vector((x * 1.1, y * 1.1, 1))) * .035 + noise.noise(Vector((x * 3.4, y * 3.4, 6))) * .010 + max(0, y - 14) * .035 * (.2 + noise.noise(Vector((x * .045, y * .03, 2))))
    return h + hollows(x, y, cr)
# a bunch of crystals that glow from inside: (lean, length, width) each
def crystals(group, foot, S, hue, seed):
    rn = random.Random(seed); M = Mat(f'cry{group}', .12); g = M.n('SeparateXYZ', Vector=M.co()).outputs[2]
    c = M.ramp(g, [(0, C(hue[0])), (.55, C(hue[1])), (1, C(hue[2]))]); fr = M.n('LayerWeight', Blend=.35).outputs['Facing']; M.ln(c.outputs[0], 'Base Color'); M.ln(c.outputs[0], 'Emission Color'); M.ln(M.math('ADD', M.math('MULTIPLY', M.math('SUBTRACT', 1.0, fr), .55), .16), 'Emission Strength'); M.b.inputs['Coat Weight'].default_value = 1; M.b.inputs['Coat Roughness'].default_value = .05
    for i, (lx, ly, l, w, ox, oy) in enumerate([(-.05, .1, 1.5, .20, 0, 0), (.34, -.05, 1.05, .16, .24, -.05), (-.42, 0, .95, .15, -.26, -.04), (.62, -.2, .62, .12, .40, -.18), (-.72, -.25, .55, .11, -.42, -.2), (.08, -.45, .55, .12, .06, -.30), (.2, .3, 1.15, .14, .16, .2)]):
        vs, fs = [], []; n = 6
        for z, r in ((-.25, w * .8), (l * .74, w), (l, .012)):
            for q in range(n): an = q / n * 6.283 + i; vs.append((r * math.cos(an) * (1.15 if q % 3 else .9), r * math.sin(an), z))
        for j in range(2):
            for q in range(n): fs.append((j * n + q, j * n + (q + 1) % n, (j + 1) * n + (q + 1) % n, (j + 1) * n + q))
        fs.append(tuple(range(2 * n, 3 * n))); o = mesh(f'{group}{i}', vs, fs, M.m, False); b = o.modifiers.new('b', 'BEVEL'); b.width = .012; b.segments = 2
        o.location = foot + Vector((ox, oy, 0)) * S; o.scale = (S,) * 3; o.rotation_euler = (-ly, lx, rn.random()); W.put(group, o)

if want('ground'):
    W.put('ground', net_ground(W, height, dust('dust', '#A48FD6', '#7560AE')))
    st = dust('stone', '#8F7CC4', '#5D4C96', .4)
    for i, (x, y, r) in enumerate([(-24, 690, .24), (396, 566, .20), (412, 574, .11), (-170, 610, .42), (590, 585, .55), (160, 500, .16), (222, 486, .2), (22, 500, .22), (446, 700, .26), (300, 486, .12), (84, 556, .09), (286, 700, .06), (120, 706, .05), (366, 660, .07)]):
        p = W.G(x, y); p.z = height(p.x, p.y) + r * .25; W.put('ground', rock(f'rk{i}', p, r, st, i + 2))
    pl = []; pb = rock('peb', (0, 0, 0), 1, st, 40)
    for _ in range(230):
        x, y = rnd.uniform(-210, 610), 450 + 330 * rnd.random()
        p = W.G(x, y); p.z = height(p.x, p.y) + .004; pl.append((p, rnd.uniform(.006, .02), (rnd.random() * 6, rnd.random() * 6, 0), 0))
    W.put('ground', *scatter('pebbles', [pb], pl))
for g, x, y, S, hue, sd in [('crystal0', 26, 566, .92, ('#1F4FD8', '#1FC4F0', '#9CFFF0'), 1), ('crystal1', 498, 556, 1.25, ('#7A1FD0', '#FF3FB8', '#FFB0E4'), 2)]:
    p = W.G(x, y); p.z = height(p.x, p.y) - .02; crystals(g, p, S, hue, sd)

# ---- the edge of the little planet: worn mountains, thinner and more lilac the further off ----
if want('far'):
    for i, (y, hh, c, c2, em) in enumerate([(70, 8.5, '#7A66B8', '#5E4C9C', .10), (34, 3.0, '#8E7ACB', '#6B59AC', .03)]):
        m = dust(f'mount{i}', c, c2, .3); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (*C('#7F5CE8'), 1); b.inputs['Emission Strength'].default_value = em; W.put('far', mountains(f'mount{i}', y, hh, m, i))

# ---- planets ----
def planet(group, x, y, r, m, depth=150, rot=(0, 0, 0)):
    R0 = r * depth / W.k; o = ball(group, W.at(x, y, depth), R0, m, 96); o.rotation_euler = rot; rounded(W, o, x, y); W.put(group, o); return o, R0
if want('planet0'):   # the giant: soft bands of cream, rose and lilac, and its rings
    x, y, r = 312, 196, 56; tilt = (math.radians(-7), math.radians(-17), 0)
    M = Mat('giant', .8); co = M.co(); z = M.n('SeparateXYZ', Vector=co).outputs[2]; w1 = M.noise(M.n('Mapping', Vector=co, Scale=(1.1, 1.1, 4.5)).outputs[0], 2.0, 6, .6, .8)
    v = M.math('ADD', M.math('MULTIPLY', z, .5), M.math('ADD', M.math('MULTIPLY', w1, .10), .45))
    c = M.ramp(v, [(0, C('#B05C9E')), (.12, C('#F0A7B8')), (.22, C('#C97BB4')), (.31, C('#FFD9C0')), (.40, C('#F29C9C')), (.47, C('#FFE9D2')), (.55, C('#E88BA8')), (.63, C('#FFC9B4')), (.72, C('#A978D0')), (.82, C('#F3B4CE')), (1, C('#8C5CC0'))])
    M.ln(c.outputs[0], 'Base Color'); lw = M.n('LayerWeight', Blend=.4).outputs['Facing']; M.b.inputs['Emission Color'].default_value = (*C('#FF9BD8'), 1); M.ln(M.math('MULTIPLY', M.math('POWER', lw, 3), .35), 'Emission Strength')
    o, R0 = planet('planet0', x, y, r, M.m, rot=tilt)
    M = Mat('ring', .9); co = M.co(); d = M.n('VectorMath', **{'0': co}); d.operation = 'LENGTH'; q = d.outputs['Value']; n = M.n('TexNoise', Scale=16, Detail=4); n.noise_dimensions = '1D'; M.ln(q, n.inputs['W'])
    c = M.ramp(n.outputs[0], [(.3, C('#B765E8')), (.5, C('#FFD3A0')), (.7, C('#FF9A78'))]); M.ln(c.outputs[0], 'Base Color')
    al = M.ramp(M.math('SUBTRACT', M.math('DIVIDE', q, 2.4), 0), [(.56, (0, 0, 0)), (.585, (.55, .55, .55)), (.70, (.9, .9, .9)), (.80, (.95, .95, .95)), (.815, (.08, .08, .08)), (.835, (.7, .7, .7)), (.94, (.6, .6, .6)), (.97, (0, 0, 0))])
    M.ln(M.math('MULTIPLY', al.outputs[0], M.math('ADD', M.math('MULTIPLY', n.outputs[0], .7), .45)), 'Alpha'); M.b.inputs['Emission Strength'].default_value = .42; M.ln(c.outputs[0], 'Emission Color')
    K = 128; vs = [(rr * math.cos(k / K * 6.2832), rr * math.sin(k / K * 6.2832), 0) for rr in (1.3, 2.36) for k in range(K)]; fs = [(k, (k + 1) % K, K + (k + 1) % K, K + k) for k in range(K)]
    g = mesh('ring', vs, fs, M.m, False); g.location = W.at(x, y, 150); g.scale = (R0,) * 3; g.rotation_euler = tilt; rounded(W, g, x, y); W.put('planet0', g)
if want('planet1'):   # a warm sea world with green land and swirling clouds
    M = Mat('sea', .45); co = M.co(); l = M.ramp(M.noise(co, 1.5, 8, .55, .3), [(.50, C('#1F6FD8')), (.535, C('#3FB6E8')), (.55, C('#5CCB74')), (.72, C('#B8D66A'))]); cl = M.ramp(M.noise(M.n('Mapping', Vector=co, Scale=(1, 1, 2.2), Location=(4, 0, 0)).outputs[0], 1.9, 8, .62, 1.4), [(.52, (0, 0, 0)), (.68, (1, 1, 1))])
    mx = M.n('MixRGB', Fac=cl.outputs[0], Color1=l.outputs[0], Color2=(1, 1, 1, 1)); M.ln(mx.outputs[0], 'Base Color'); lw = M.n('LayerWeight', Blend=.45).outputs['Facing']; M.b.inputs['Emission Color'].default_value = (*C('#7FD8FF'), 1); M.ln(M.math('MULTIPLY', M.math('POWER', lw, 3), .9), 'Emission Strength')
    planet('planet1', 62, 296, 27, M.m, rot=(.3, .2, 1.1))
if want('planet2'):   # an orange world of craters, over on the left
    M = Mat('rust', .95); co = M.co(); c = M.ramp(M.noise(co, 1.8, 7, .6, .6), [(.35, C('#B0482E')), (.55, C('#EE8A4C')), (.72, C('#FFC98A'))]); v = M.n('TexVoronoi', Vector=co, Scale=3.2); k = M.ramp(v.outputs['Distance'], [(.08, (.62, .55, .55)), (.24, (1, 1, 1))]); mx = M.n('MixRGB', Fac=.7, Color1=c.outputs[0], Color2=k.outputs[0]); mx.blend_type = 'MULTIPLY'; M.ln(mx.outputs[0], 'Base Color')
    b = M.n('Bump', Strength=.6, Distance=2.0, Height=k.outputs[0]); M.ln(b.outputs[0], 'Normal'); planet('planet2', -112, 150, 38, M.m, rot=(0, .4, .5))
if want('planet3'):   # a small mint moon on the right
    M = Mat('mint', .8); co = M.co(); c = M.ramp(M.noise(M.n('Mapping', Vector=co, Scale=(1, 1, 3), Rotation=(.4, .3, 0)).outputs[0], 1.8, 6, .6, 1.0), [(.35, C('#2FA39A')), (.55, C('#8CE8CF')), (.7, C('#E6FFF2'))]); M.ln(c.outputs[0], 'Base Color'); planet('planet3', 520, 318, 24, M.m)

# ---- the nebula: clouds of light with dark dust in front ----
if want('nebula'):
    M = Mat('nebula'); co = M.n('Mapping', Vector=M.co(), Scale=(1, 1, 1.25), Rotation=(0, .5, 0)).outputs[0]
    warp = M.n('VectorMath', **{'0': co, '1': M.n('VectorMath', **{'0': M.n('TexNoise', Vector=co, Scale=1.6, Detail=4).outputs[1], '1': (.55, .55, .55)}).outputs[0]}); warp = warp.outputs[0]
    big = M.noise(warp, 1.25, 9, .56); fil = M.noise(warp, 3.1, 10, .62, .5); hue = M.noise(co, .9, 3, .5)
    s = M.n('SeparateXYZ', Vector=co); band = M.math('SUBTRACT', 1.0, M.math('MULTIPLY', M.math('ABSOLUTE', M.math('ADD', s.outputs[2], -.05)), 1.15))   # a band across the sky
    den = M.math('MULTIPLY', M.math('ADD', M.math('MULTIPLY', big, 1.5), -.52), M.math('MAXIMUM', band, 0.0))
    den = M.math('MULTIPLY', den, M.math('ADD', M.math('MULTIPLY', fil, 1.7), -.25)); d2 = M.ramp(den, [(.02, (0, 0, 0)), (.26, (.42, .42, .42)), (.52, (1, 1, 1))])
    c = M.ramp(hue, [(.36, C('#2E7BFF')), (.45, C('#7A45FF')), (.53, C('#FF4FB0')), (.64, C('#FF8A7A'))]); core = M.n('MixRGB', Fac=M.math('MULTIPLY', M.math('POWER', d2.outputs[0], 2.6), .75), Color1=c.outputs[0], Color2=(*C('#FFD9F0'), 1))
    e = M.n('Emission', Color=core.outputs[0], Strength=1.0); tr = M.n('BsdfTransparent'); mix_ = M.n('MixShader', **{'0': M.math('MULTIPLY', d2.outputs[0], .95), '1': tr.outputs[0], '2': e.outputs[0]}); M.ln(mix_.outputs[0], M.out.inputs[0])
    D = 500; k = D / W.k; o = mesh('nebula', [(-1.05, 0, -1), (1.05, 0, -1), (1.05, 0, 1), (-1.05, 0, 1)], [(0, 1, 2, 3)], M.m, False); o.location = W.at(200, 150, D); o.scale = (400 * k,) * 3; W.put('nebula', o)

if want('near'):
    st2 = dust('stone2', '#6C5AA6', '#47387E', .4)
    for i, (x, y, r) in enumerate([(-150, 806, .5), (-60, 822, .4), (470, 818, .44), (570, 800, .55), (18, 830, .3), (392, 832, .3)]): p = W.G(x, y); W.put('near', rock(f'nr{i}', p, r, st2, 60 + i, .6))
W.casts = {'ground': ['crystal0', 'crystal1']}
neb = W.groups.pop('nebula', []); [setattr(o, 'hide_render', True) for o in neb]
if W.groups: W.render(OUT, ONLY and [n for n in ONLY if n != 'nebula'], SPP)
if neb:   # its own pass in plain colours: the film look would bleach it
    for o in bpy.data.objects: o.hide_render = True
    v = W.sc.view_settings; v.view_transform = 'Standard'; v.look = 'None'; v.exposure = 0; W.groups = {'nebula': neb}; W.casts = {}; W.render(OUT, ['nebula'], SPP)
