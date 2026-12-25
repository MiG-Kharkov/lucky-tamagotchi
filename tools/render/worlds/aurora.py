# Northern lights: snow, a frozen lake and mountains at night under curtains of light; a reindeer, a polar bear, a hare.
# It is always night there: one look, day.  The lights come in four colours (js/zones/aurora.js, PAL).
#   Blender -b -P worlds/aurora.py -- <out> day [px] [spp] [layers,…]
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from space_kit import *
a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = min(48, int(a[3])) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
W = World(PX, 'snownight'); rnd = random.Random(21)
want = lambda n: not ONLY or n in ONLY
sun = bpy.data.objects['sun']; sun.rotation_euler = tuple(math.radians(v) for v in (48, 0, 34)); sun.data.energy = 1.25; sun.data.color = (.62, .74, 1.0)   # the moon, from the front on the right
bg = bpy.context.scene.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.10, .17, .46, 1); bg.inputs[1].default_value = .72
W.sc.view_settings.exposure = .42

LK = W.G(226, 466); LX, LY = 21.0, 12.0          # the frozen lake
def lake(x, y): return math.hypot((x - LK.x) / LX, (y - LK.y) / LY) + .10 * math.sin(math.atan2(y - LK.y, (x - LK.x) * .6) * 5 + 1)
def height(x, y):
    f = sstep(1.0, 9.0, y + 1.5); h = noise.noise(Vector((x * .22, y * .20, 3))) * .55 * (.10 + f) + noise.noise(Vector((x * .8, y * .55, 9))) * .06 * (.3 + f)
    p = lake(x, y); h = h * sstep(1.0, 1.7, p) + .25 * sstep(1.0, 1.35, p) * (1 - sstep(1.5, 2.6, p)) - .9 * (1 - sstep(.90, 1.10, p))
    return h
def stand(x, y, up=0.0): p = W.G(x, y); p.z = height(p.x, p.y) + up; return p
def snow_mat(name='snow', c='#E6EEFC', c2='#CBD9F4'):
    M = Mat(name, .55); co = M.co(); r = M.ramp(M.noise(co, .9, 6, .6), [(.3, C(c2)), (.7, C(c))]); M.ln(r.outputs[0], 'Base Color'); M.b.inputs['Subsurface Weight'].default_value = .25; M.b.inputs['Subsurface Radius'].default_value = (.05, .07, .12)
    M.bump(M.math('ADD', M.math('MULTIPLY', M.noise(M.n('Mapping', Vector=co, Scale=(1, 2.6, 1)).outputs[0], 2.6, 5, .55), 1.4), M.math('MULTIPLY', M.noise(co, 60, 3, .7), .25)), .35, .06); return M.m
SNOW = snow_mat()
# the lights themselves, seen only by what they shine on: the ice mirrors them, the snow and the fur catch their edge
def lamp_sky():
    M = Mat('lamp'); u = M.n('SeparateXYZ', Vector=M.co()); c = M.ramp(M.math('ADD', M.math('MULTIPLY', u.outputs[2], .5), .5), [(0, C('#1B8C78')), (.25, C('#3FE6A6')), (.6, C('#4E7BFF')), (1, C('#5A3FC8'))]); str_ = M.math('MULTIPLY', M.math('ADD', M.noise(M.n('Mapping', Vector=M.co(), Scale=(5, 1, .5)).outputs[0], 1.6, 3), -.18), 2.6)
    M.ln(M.n('Emission', Color=c.outputs[0], Strength=str_).outputs[0], M.out.inputs[0]); o = mesh('lamp', [(-1, 0, -1), (1, 0, -1), (1, 0, 1), (-1, 0, 1)], [(0, 1, 2, 3)], M.m, False); o.location = (0, 95, 34); o.scale = (110, 1, 31); return o
W.put('lights', lamp_sky())

if want('ground'):
    W.put('ground', net_ground(W, height, SNOW))
    M = Mat('ice', .09); co = M.co(); w = M.noise(M.n('Mapping', Vector=co, Scale=(.35, 1.0, 1)).outputs[0], .42, 6, .6); k = M.ramp(w, [(.50, (0, 0, 0)), (.62, (1, 1, 1))]); cr = M.n('TexVoronoi', Vector=co, Scale=.32); cr.feature = 'DISTANCE_TO_EDGE'; ck = M.ramp(cr.outputs[0], [(.0, (1, 1, 1)), (.018, (0, 0, 0))])
    mx = M.n('MixRGB', Fac=k.outputs[0], Color1=(*C('#12365E'), 1), Color2=(*C('#D9E6FA'), 1)); m2 = M.n('MixRGB', Fac=M.math('MULTIPLY', ck.outputs[0], .35), Color1=mx.outputs[0], Color2=(*C('#BFE4FF'), 1)); M.ln(m2.outputs[0], 'Base Color'); M.ln(M.math('ADD', M.math('MULTIPLY', k.outputs[0], .6), .07), 'Roughness'); M.b.inputs['Coat Weight'].default_value = .6; M.b.inputs['Coat Roughness'].default_value = .06
    W.put('ground', mesh('ice', [(LK.x + LX * 1.25 * math.cos(q / 72 * 6.2832), LK.y + LY * 1.25 * math.sin(q / 72 * 6.2832), -.42) for q in range(72)], [tuple(range(72))], M.m, False))
    st = dust('stone', '#6C7694', '#4C5676', .4)
    for i, (x, y, r) in enumerate([(-130, 560, .45), (540, 600, .38), (484, 500, .5), (150, 500, .22)]): W.put('ground', rock(f'rk{i}', stand(x, y, r * .1), r, st, i + 5), rock(f'rs{i}', stand(x, y, r * .42), r * .92, SNOW, i + 5, .45))

# ---- mountains: rock where it is steep, snow where it lies; the furthest melt into the sky ----
if want('far'):
    for i, (y, hh, haze, lo) in enumerate([(110, 34, .30, .45), (52, 9.5, .10, .72)]):
        M = Mat(f'peak{i}', .8); g = M.n('NewGeometry'); s = M.n('SeparateXYZ', Vector=g.outputs['Normal']); k = M.ramp(M.math('ADD', s.outputs[2], M.math('MULTIPLY', M.math('SUBTRACT', M.noise(M.co(), .5 if i else .22, 7, .65), .5), .55)), [(.36, C('#33406E')), (.50, C('#D3E0F8'))]); M.ln(k.outputs[0], 'Base Color')
        e = M.n('Emission', Color=(*C('#33508F'), 1), Strength=.62); mx = M.n('MixShader', **{'0': haze, '1': M.b.outputs[0], '2': e.outputs[0]}); M.ln(mx.outputs[0], M.out.inputs[0]); W.put('far', mountains(f'peak{i}', y, hh, M.m, i + 6, lo, sharp=1.9))
# ---- firs under snow, away from the middle ----
def fir(group, foot, H, needles, seed):
    rn = random.Random(seed); n = 8; W.put(group, cyl(f'{group}t{seed}', foot + Vector((0, 0, H * .07)), H * .022, H * .2, mat('trunk', srgb('#4A3540'), .9), seg=12, bevel=0))
    for part, m, kr, dz in (('g', needles, 1.0, 0), ('s', SNOW, .86, .022)):
        vs, fs = [], []; M_ = 26
        for k in range(n):
            t = k / n; r = H * (.27 * (1 - t) ** .85 + .018) * kr; z = H * (.10 + .84 * t); top = z + H * .19 * (1 - t * .45); b = len(vs); rq = random.Random(seed * 50 + k)
            jag = [(1.0 if q % 2 else .70) * rq.uniform(.86, 1.12) for q in range(M_)]
            for j in range(5):
                u = j / 4
                for q in range(M_): an = q / M_ * 6.2832 + k; rr = r * (.06 + .94 * u) * (1 + (jag[q] - 1) * u * u); vs.append((rr * math.cos(an), rr * math.sin(an), top + (z - top) * u ** 1.25 - H * .035 * u * u * jag[q] + H * dz * (1 - u * .8)))
            for j in range(4):
                for q in range(M_): fs.append((b + j * M_ + q, b + (j + 1) * M_ + q, b + (j + 1) * M_ + (q + 1) % M_, b + j * M_ + (q + 1) % M_))
        o = mesh(f'{group}{part}{seed}', vs, fs, m); o.location = foot; o.rotation_euler = (rn.uniform(-.03, .03), rn.uniform(-.03, .03), rn.random() * 6); W.put(group, o)
if want('firs'):
    nd = mat('needles', srgb('#24564F'), .8, noise_amt=.4, noise_scale=5)
    for i, (x, y, H) in enumerate([(-150, 508, 6.4), (-92, 486, 6.6), (-186, 480, 9.0), (474, 500, 6.2), (532, 520, 6.6), (578, 488, 9.5), (430, 474, 6.0), (330, 456, 6.0), (356, 452, 7.5), (22, 458, 7.0), (52, 453, 6.0), (-24, 462, 8.2)]): fir('firs', stand(x, y, -.1), H, nd, i + 1)

# ---- fur ----
def hairy(o, col, length, count=2600, kids=60, comb=(0, -.2, -.5), seed=1, clump=.3, thick=.8, lens=None):
    paint(o, col); lg = weigh(o, 'len', lens) if lens else None; fur(o, length=length, count=count, kids=kids, comb=comb, clump=clump, rough=.04, seed=seed, thick=thick, len_group=lg); return o
black = mat('black', srgb('#17141F'), .12, coat=1); spark = mat('spark', (0, 0, 0), .5, emit=((1, 1, 1), 2.2))
class Rig:   # a beast is built facing the camera, then turned and set on its place
    def __init__(self, foot, S, turn): self.M = Matrix.Translation(foot) @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Scale(S, 4); self.S = S
    def p(self, *v): return self.M @ Vector(v)
    def body(self, name, balls, res=.05):
        o = blob(name, [(b[0], b[1] if isinstance(b[1], tuple) else (b[1],) * 3) + tuple(b[2:]) for b in balls], res); o.data.transform(self.M); return o
    def ball(self, name, at_, r, m, seg=24): o = ball(name, at_, r, m, seg); bpy.context.view_layer.update(); o.data.transform(self.M @ o.matrix_world); o.matrix_world = Matrix.Identity(4); return o
    def tube(self, name, pts, rs, m, seg=10): return tube(name, [self.p(*q) for q in pts], [r * self.S for r in (rs if isinstance(rs, list) else [rs] * len(pts))], m, seg)
    def local(self, co): return self.M.inverted() @ co

# ---- the polar bear: sits and looks at Lucky; a red scarf ----
BR = Rig(stand(367, 592), 1.02, -24); cream, ivory, shade = C('#FFF1D8'), C('#FFFAEC'), C('#E6DCD2')
def bearcol(co): q = BR.local(co); return mix(mix(ivory, cream, noise.noise(q * 2.4) * .5 + .5), shade, sstep(.5, .1, q.z) * .4)
if want('bear'):
    o = BR.body('bearb', [((0, .15, .50), (.70, .60, .55)), ((0, .02, 1.0), (.54, .46, .52)), ((0, -.16, .66), (.50, .42, .50)), ((-.46, -.30, .32), (.30, .42, .28)), ((.46, -.30, .32), (.30, .42, .28)), ((-.50, -.70, .15), (.18, .24, .15)), ((.50, -.70, .15), (.18, .24, .15)), ((-.40, -.30, .92), (.19, .22, .40)), ((.40, -.30, .92), (.19, .22, .40)), ((-.30, -.52, .60), (.16, .20, .26)), ((.30, -.52, .60), (.16, .20, .26)), ((-.24, -.62, .42), (.16, .17, .13)), ((.24, -.62, .42), (.16, .17, .13))], .045)
    W.put('bear', hairy(o, bearcol, 4.6, 5200, 70, (0, -.25, -.6), 3))
    for sx in (-1, 1):   # pads of the hind feet
        W.put('bear', BR.ball(f'pad{sx}', (sx * .50, -.945, .15), (.085, .03, .065), mat('pad', srgb('#5A5468'), .7)), *[BR.ball(f'toe{sx}{i}', (sx * .50 + (i - 1) * .085, -.94, .262 - abs(i - 1) * .02), (.032, .02, .03), bpy.data.materials['pad'], 16) for i in range(3)])
def head_len(co, n): q = BR.local(co); return .35 + .65 * sstep(.20, .55, math.hypot(q.x, (q.z - 1.62) * 1.1) if q.y < -.5 else 1)
if want('bearhead'):
    o = BR.body('bearh', [((0, -.18, 1.72), (.40, .38, .35)), ((0, -.10, 1.42), (.36, .34, .26)), ((-.20, -.36, 1.62), (.20, .20, .19)), ((.20, -.36, 1.62), (.20, .20, .19)), ((0, -.56, 1.60), (.19, .20, .155)), ((0, -.70, 1.62), (.13, .11, .11)), ((-.32, -.08, 2.02), (.13, .08, .13)), ((.32, -.08, 2.02), (.13, .08, .13))], .04)
    W.put('bearhead', hairy(o, bearcol, 3.6, 4200, 70, (0, .1, -.4), 5, lens=head_len), BR.ball('bnose', (0, -.815, 1.67), (.085, .05, .06), black), BR.ball('bns', (-.02, -.86, 1.695), (.022, .01, .012), spark, 10), BR.tube('bmouth', [(-.115, -.75, 1.585), (-.05, -.80, 1.535), (0, -.812, 1.585), (.05, -.80, 1.535), (.115, -.75, 1.585)], .012, black, 6))
    for sx in (-1, 1): W.put('bearhead', BR.ball(f'bear{sx}', (sx * .32, -.165, 2.02), (.065, .03, .07), mat(f'inear{sx}', srgb('#C9A9B4'), .9)))
    wool = Mat('wool', .95); u = wool.n('SeparateXYZ', Vector=wool.co()); an = wool.math('MULTIPLY', wool.math('ARCTAN2', u.outputs[0], u.outputs[1]), 2.55); st = wool.ramp(wool.math('FRACT', an), [(.0, C('#D92638')), (.70, C('#D92638')), (.74, C('#FFF4EC')), (.96, C('#FFF4EC')), (1, C('#D92638'))]); wool.ln(st.outputs[0], 'Base Color'); wool.bump(wool.noise(wool.n('Mapping', Vector=wool.co(), Scale=(1, 1, 4)).outputs[0], 16, 3), .8, .03)
    t = tube('scarf', [(math.cos(q / 24 * 6.2832) * .50, math.sin(q / 24 * 6.2832) * .47 - .12, 1.30 + .05 * math.sin(q * .5236 + 1)) for q in range(25)], .115, wool.m); t.matrix_world = BR.M; W.put('bearhead', t)
    kn = mat('red', srgb('#D92638'), .95); wh = mat('scw', srgb('#FFF4EC'), .95); tail = [(.22, -.62, 1.28), (.27, -.74, 1.08), (.28, -.76, .86), (.27, -.76, .70)]; W.put('bearhead', BR.ball('knot', (.20, -.60, 1.30), (.12, .09, .10), kn), BR.tube('sct', tail, [.07, .10, .105, .10], kn), *[BR.ball(f'scs{i}', (.275, -.755 + .01 * i, z), (.108, .092, .032), wh) for i, z in enumerate((.98, .80))])
if want('beareyes'):
    for sx in (-1, 1): W.put('beareyes', BR.ball(f'be{sx}', (sx * .165, -.525, 1.80), (.052, .036, .058), black), BR.ball(f'bs{sx}', (sx * .165 - .014, -.566, 1.822), .014, spark, 10))
if want('bearshut'):
    for sx in (-1, 1): W.put('bearshut', BR.tube(f'bz{sx}', [(sx * .165 - .065, -.535, 1.81), (sx * .165 - .03, -.575, 1.785), (sx * .165 + .03, -.575, 1.785), (sx * .165 + .065, -.535, 1.81)], .013, black, 6))

# ---- the reindeer ----
DR = Rig(stand(30, 560), 1.0, 54); brown, deep, pale = C('#8B5B3B'), C('#5E3B28'), C('#EADCC6')
def deercol(co):
    q = DR.local(co); n = noise.noise(q * 3) * .12; c = mix(brown, deep, sstep(1.05, .55, q.z + n) * .8 if q.y > -.62 else 0); c = mix(c, C('#A87850'), sstep(1.15, 1.4, q.z + n) * .6); c = mix(c, pale, sstep(.16, .05, abs(q.x) + abs(q.z - 1.2) * .25 + n) * (q.y < -.55) * .0)
    ruff = math.hypot(q.x / .30, (q.z - 1.18) / .42) if q.y < -.50 else 2; c = mix(c, pale, sstep(1.0, .55, ruff + n)); return mix(c, pale, sstep(.62, .85, q.y - (q.z - 1.0) * .3) * (q.z > .8) * .9)
if want('deer'):
    o = DR.body('deerb', [((0, .10, 1.05), (.31, .56, .32)), ((0, -.40, 1.10), (.28, .30, .35)), ((0, .52, 1.10), (.29, .30, .32)), ((0, -.62, 1.36), (.19, .22, .34), (.45, 0, 0)), ((0, -.80, 1.62), (.15, .18, .24), (.45, 0, 0)), ((0, -.66, 1.10), (.17, .18, .26)), ((0, .84, 1.22), (.07, .11, .10)), *[((sx * .17, y_, z_), (.115, .14, .24)) for sx in (-1, 1) for y_, z_ in ((-.38, .80), (.54, .82))]], .045)
    W.put('deer', hairy(o, deercol, 3.4, 5200, 60, (0, .15, -.6), 7)); lg = mat('leg', srgb('#5E3B28'), .85, noise_amt=.2); hoof = mat('hoof', srgb('#241B22'), .4)
    for sx in (-1, 1):
        for y_, b in ((-.38, 0), (.54, .10)): W.put('deer', DR.tube(f'lg{sx}{y_}', [(sx * .17, y_, .85), (sx * .165, y_ + b * .6, .55), (sx * .16, y_ + b, .40), (sx * .16, y_ + b * .4, .10)], [.10, .075, .058, .05], lg), DR.ball(f'hf{sx}{y_}', (sx * .16, y_ + b * .4 - .02, .05), (.065, .085, .06), hoof))
    band = mat('band', srgb('#C81E32'), .6); t = tube('collar', [(math.cos(q / 20 * 6.2832) * .245, -.60 + math.sin(q / 20 * 6.2832) * .225, 1.30 + .16 * math.sin(q / 20 * 6.2832)) for q in range(21)], .05, band); t.matrix_world = DR.M; W.put('deer', t)
if want('deerhead'):
    def hl(co, n): q = DR.local(co); return .4 + .6 * sstep(-1.1, -.9, q.y)
    o = DR.body('deerh', [((0, -.92, 1.86), (.165, .19, .165)), ((0, -1.10, 1.78), (.125, .18, .125)), ((0, -1.27, 1.73), (.105, .11, .095)), ((0, -.86, 1.72), (.13, .15, .16))], .035)
    W.put('deerhead', hairy(o, lambda co: (lambda q: mix(mix(C('#B07C52'), deep, sstep(-1.0, -1.2, q.y) * .35), pale, sstep(1.70, 1.62, q.z)))(DR.local(co)), 1.5, 2200, 50, (0, .3, -.3), 9, lens=hl)); horn = mat('horn', srgb('#D8B88A'), .6, noise_amt=.25, noise_scale=7)
    W.put('deerhead', DR.ball('dnose', (0, -1.375, 1.775), (.072, .06, .06), mat('dnose', srgb('#F0281E'), .15, coat=1, emit=(C('#FF3A20'), .5))), DR.ball('dns', (-.02, -1.43, 1.80), .013, spark, 10), DR.tube('dm', [(-.07, -1.31, 1.665), (0, -1.36, 1.65), (.07, -1.31, 1.665)], .008, black, 6))
    for sx in (-1, 1):
        lf_ = leaf_mesh(f'dear{sx}', mat(f'dear{sx}', srgb('#8B5B3B'), .9), .5, 1, .1); so = lf_.modifiers.new('s', 'SOLIDIFY'); so.thickness = .12; lf_.matrix_world = DR.M @ Matrix.Translation((sx * .13, -.82, 1.96)) @ Euler((.9, 0, -sx * 1.25)).to_matrix().to_4x4() @ Matrix.Scale(.27, 4); W.put('deerhead', lf_)
        W.put('deerhead', DR.ball(f'de{sx}', (sx * .135, -1.02, 1.90), (.028, .040, .040), black), DR.ball(f'ds{sx}', (sx * .158, -1.045, 1.915), .009, spark, 8))
        W.put('deerhead', DR.tube(f'an{sx}', [(sx * .07, -.84, 2.0), (sx * .22, -.72, 2.2), (sx * .44, -.60, 2.42), (sx * .50, -.62, 2.70), (sx * .38, -.72, 2.96)], [.042, .038, .034, .028, .010], horn), *[DR.tube(f'at{sx}{i}', p, r, horn, 8) for i, (p, r) in enumerate([([(sx * .10, -.82, 2.05), (sx * .13, -1.0, 2.16), (sx * .10, -1.12, 2.32)], [.03, .024, .008]), ([(sx * .28, -.68, 2.27), (sx * .30, -.85, 2.38), (sx * .27, -.92, 2.54)], [.028, .022, .008]), ([(sx * .47, -.60, 2.5), (sx * .62, -.62, 2.62), (sx * .68, -.66, 2.80)], [.028, .022, .008]), ([(sx * .49, -.63, 2.74), (sx * .56, -.72, 2.88), (sx * .55, -.78, 3.02)], [.024, .018, .007])])])
gold = mat('gold', srgb('#F7BE3E'), .22, metal=.85, coat=.5)
for i, (x, y, z) in enumerate([(-.17, -.77, 1.16), (0, -.83, 1.10), (.17, -.77, 1.16)]):
    if want(f'bell{i}'): W.put(f'bell{i}', DR.ball(f'bl{i}', (x, y, z), .058, gold, 20), DR.tube(f'bk{i}', [(x - .03, y - .045, z - .02), (x, y - .06, z - .025), (x + .03, y - .045, z - .02)], .009, black, 6))

# ---- the hare ----
HR = Rig(stand(374, 684), .74, -34); hw = lambda co: mix(C('#FFFFFF'), C('#D6DCEC'), sstep(.25, .0, HR.local(co).z) * .5)
if want('hare'):
    o = HR.body('hareb', [((0, .10, .24), (.23, .29, .23)), ((0, -.12, .28), (.17, .17, .22)), ((-.16, .10, .15), (.10, .20, .14)), ((.16, .10, .15), (.10, .20, .14)), ((-.14, -.16, .05), (.06, .13, .05)), ((.14, -.16, .05), (.06, .13, .05)), ((-.06, -.27, .10), (.045, .06, .10)), ((.06, -.27, .10), (.045, .06, .10)), ((0, .42, .24), (.09, .09, .09)), ((0, -.25, .56), (.145, .17, .14)), ((0, -.36, .52), (.10, .10, .085)), ((0, -.16, .42), (.13, .13, .16))], .03)
    W.put('hare', hairy(o, hw, 2.0, 4200, 60, (0, .3, -.4), 11, thick=.5, lens=lambda co, n: (lambda q: .25 + .75 * sstep(-.24, -.10, q.y) if q.z > .42 else 1)(HR.local(co))))
    for sx in (-1, 1):
        prf = [(.045, 0), (.06, .10), (.062, .22), (.05, .34), (.022, .43)]; e = HR.body(f'har{sx}', [((sx * (.07 + .05 * t), -.18 + .04 * t, .66 + .40 * t), (.052 * (1 - .35 * abs(t - .4)), .030, .09)) for t in (0, .2, .4, .6, .8, 1)], .022)
        W.put('hare', hairy(e, lambda co: mix(C('#FFFFFF'), C('#2A2433'), sstep(.90, .97, HR.local(co).z)), .9, 900, 40, (0, .1, .5), 13, thick=.45), HR.ball(f'hin{sx}', (sx * .095, -.205, .86), (.022, .012, .13), mat(f'hin{sx}', srgb('#E9A8B4'), .9), 16), HR.ball(f'he{sx}', (sx * .118, -.352, .60), (.030, .034, .040), black, 16), HR.ball(f'hs{sx}', (sx * .132, -.384, .618), .010, spark, 8))
    W.put('hare', HR.ball('hn', (0, -.462, .535), (.022, .014, .015), mat('hn', srgb('#E88A9C'), .5), 12))

# ---- the arctic fox that runs by with the lights on its tail ----
FX = Rig(stand(-30, 482), 1.55, 84)
if want('fox'):
    o = FX.body('foxb', [((0, .05, .62), (.15, .34, .16)), ((0, -.24, .64), (.14, .18, .17)), ((0, .34, .60), (.14, .18, .16)), ((0, -.46, .80), (.12, .14, .12)), ((0, -.60, .75), (.07, .10, .06)), ((-.07, -.40, .96), (.04, .03, .07)), ((.07, -.40, .96), (.04, .03, .07)), ((0, .62, .70), (.11, .20, .11)), ((0, .88, .78), (.12, .22, .12)), ((0, 1.10, .84), (.08, .14, .08)), ((-.07, -.42, .42), (.045, .12, .16), (-.8, 0, 0)), ((.07, -.52, .46), (.045, .14, .10), (-.9, 0, 0)), ((-.07, .50, .40), (.05, .14, .12), (.8, 0, 0)), ((.07, .60, .42), (.05, .16, .10), (.8, 0, 0))], .035)
    W.put('fox', hairy(o, lambda co: C('#F7F9FF'), 2.6, 2600, 50, (0, .5, -.2), 15), *[FX.ball(f'fe{sx}', (sx * .08, -.55, .82), .02, black, 12) for sx in (-1, 1)], FX.ball('fn', (0, -.70, .76), .025, black, 12))

# ---- the hole in the ice, and a bucket with a catch ----
IH = stand(44, 654); I_ = lambda x, y, z: IH + Vector((x, y, z))
if want('icehole'):
    ic = Mat('ice2', .15, C('#9CCBF0')); ic.b.inputs['Subsurface Weight'].default_value = .4; ic.b.inputs['Subsurface Radius'].default_value = (.05, .1, .2); ic.bump(ic.noise(ic.co(), 5, 4), .3, .03); N = 56
    def ring(name, r0, r1, z0, z1, m, wob, sd):
        vs, fs = [], []; K = 8
        for j in range(K + 1):
            t = j / K
            for q in range(N): an = q / N * 6.2832; r = (r0 + (r1 - r0) * t) * (1 + wob * noise.noise(Vector((math.cos(an) * 1.6, math.sin(an) * 1.6, sd)))); vs.append(tuple(I_(r * math.cos(an), r * math.sin(an) , z0 + (z1 - z0) * math.sin(t * math.pi) ** .7 * (1 + .5 * noise.noise(Vector((math.cos(an) * 3, math.sin(an) * 3, sd + 4)))) - .03 * t)))
        for j in range(K):
            for q in range(N): fs.append((j * N + q, (j + 1) * N + q, (j + 1) * N + (q + 1) % N, j * N + (q + 1) % N))
        return mesh(name, vs, fs, m)
    W.put('icehole', ring('rim', .33, .54, -.02, .10, SNOW, .16, 2), ring('lip', .29, .37, -.06, .035, ic.m, .16, 2)); wt = Mat('wat', .05, C('#06182E')); wt.bump(wt.noise(wt.co(), 5, 3), .08, .02); W.put('icehole', mesh('water', [tuple(I_(.40 * math.cos(q / 48 * 6.2832), .40 * math.sin(q / 48 * 6.2832), -.035)) for q in range(48)], [tuple(range(48))], wt.m, False))
    for i, (x, y, r) in enumerate([(-.50, -.24, .07), (-.60, -.08, .05), (.30, -.50, .06), (.12, -.57, .04)]): W.put('icehole', rock(f'chunk{i}', I_(x, y, .04), r, ic.m, 30 + i, .8))
    bk = mat('bucket', srgb('#2F6FCB'), .35, coat=.6); st = mat('hoop', srgb('#C9D4E6'), .3, metal=.8); b = Vector((.24, .74, 0)); W.put('icehole', cyl('bk', I_(b.x, b.y, .15), .115, .30, bk, r2=.155, seg=36, bevel=.01), cyl('bin', I_(b.x, b.y, .302), .143, .004, mat('bin', srgb('#12304F'), .3), seg=36, bevel=0), cyl('hoop', I_(b.x, b.y, .295), .158, .022, st, seg=36), tube('hand', [I_(b.x - .15, b.y, .29), I_(b.x - .15, b.y - .10, .17), I_(b.x, b.y - .19, .12), I_(b.x + .15, b.y - .10, .17), I_(b.x + .15, b.y, .29)], .009, st, 6))
    fi = mat('fish', srgb('#FF9A52'), .3, coat=.7, noise_amt=.2, noise_scale=12); f_ = ball('fish', I_(b.x + .01, b.y, .36), (.052, .035, .13), fi); vs = [(0, 0, 0), (-.075, 0, .10), (-.02, .006, .075), (.03, .006, .08), (.085, 0, .11)]; tl = mesh('tail', [tuple(I_(b.x + .01 + v[0], b.y + v[1], .46 + v[2])) for v in vs], [(0, 1, 2), (0, 2, 3), (0, 3, 4)], fi, False); tl.modifiers.new('s', 'SOLIDIFY').thickness = .012; W.put('icehole', f_, tl)

if want('near'):
    for i, (x, y, r) in enumerate([(-150, 812, .9), (-10, 836, .55), (560, 810, .95), (410, 838, .5)]): W.put('near', ball(f'nr{i}', W.G(x, y, -r * .12), (r * 1.7, r * .9, r * .42), SNOW, 48))

# ---- the curtains of light: a folded sheet each, rays along it, in the four colours of the zone ----
PAL = [('#7B5CFF', '#2FE69A', '#C8FFE6', '#B07CFF', '#FF7AD0'), ('#5C6BFF', '#FF5FC2', '#FFD6F1', '#6E8CFF', '#5CE1FF'), ('#4E7BFF', '#A06CFF', '#EADCFF', '#3FE6A6', '#B8FFE0'), ('#5C5CFF', '#2FD0F0', '#D4FBFF', '#FF8AD8', '#C07CFF')]
RIB = [(-250, 660, 286, 230, 118, .30, 1.7, 34, 0), (-230, 420, 158, 190, 150, 1.9, 1.3, 26, 7), (190, 640, 352, 120, 170, .8, 1.5, 20, 13)]   # from x, to x, lower edge y, tall, how far, phase, folds, wave, seed
def curtain(name, rib, cols):
    x0, x1, e, tall, D, ph, fo, wa, sd = rib; vs, uv, fs = [], [], []; N, K = 520, 10
    for i in range(N + 1):
        t = i / N; q = 6.2832 * t; x = x0 + (x1 - x0) * t + 52 * math.sin(q * fo + ph) + 17 * math.sin(q * 4.3 + sd); d = D * (1 + .17 * math.cos(q * fo + ph) + .05 * math.cos(q * 4.3 + sd)); y = W.h + (e - W.h) * (D / d) ** .7 + wa * math.sin(q * 1.15 + sd + 1) * .8 + 6 * math.sin(q * 5.1 + ph)
        for j in range(K + 1): v = j / K; vs.append(tuple(W.at(x + v * 14, y - tall * v, d))); uv.append((t, v))
    for i in range(N):
        for j in range(K): q = i * (K + 1) + j; fs.append((q, q + K + 1, q + K + 2, q + 1))
    M = Mat(name); s = M.n('SeparateXYZ', Vector=M.co('UV')); u, v = s.outputs[0], s.outputs[1]
    def n1(sc, det=2): n = M.n('TexNoise', Scale=1.0, Detail=det); n.noise_dimensions = '1D'; M.ln(M.math('ADD', M.math('MULTIPLY', u, sc), sd), n.inputs['W']); return n.outputs[0]
    tallr = M.math('ADD', M.math('MULTIPLY', n1(16, 3), 1.25), -.12); fall = M.math('DIVIDE', v, M.math('MAXIMUM', tallr, .12))          # some rays reach higher
    prof = M.math('MULTIPLY', M.math('MINIMUM', M.math('DIVIDE', v, .05), 1.0), M.math('EXPONENT', M.math('MULTIPLY', M.math('POWER', fall, 1.25), -2.6)))
    rays = M.math('ADD', M.math('MULTIPLY', n1(150, 2), 1.0), M.math('MULTIPLY', n1(38, 2), .75)); rays = M.math('MULTIPLY', M.math('MAXIMUM', M.math('SUBTRACT', rays, .42), 0.0), 1.9); ends = M.math('POWER', M.math('SINE', M.math('MULTIPLY', u, math.pi)), .7)
    top = M.ramp(v, [(.90, (1, 1, 1)), (1.0, (0, 0, 0))]).outputs[0]; al = M.math('MULTIPLY', M.math('MULTIPLY', M.math('MULTIPLY', prof, rays), ends), top); al = M.math('MINIMUM', M.math('MULTIPLY', al, 1.0), .92)
    c = M.ramp(v, [(0, C(cols[2])), (.07, C(cols[1])), (.34, C(cols[1])), (.72, C(cols[0])), (1, C(cols[0]))]); mx = M.n('MixShader', **{'0': al, '1': M.n('BsdfTransparent').outputs[0], '2': M.n('Emission', Color=c.outputs[0], Strength=1.0).outputs[0]}); M.ln(mx.outputs[0], M.out.inputs[0])
    o = mesh(name, vs, fs, M.m); l_ = o.data.uv_layers.new(name='UV')
    for l in o.data.loops: l_.data[l.index].uv = uv[l.vertex_index]
    return o
sheets = {f'rib{r}{p}': (r, p) for p in range(4) for r in range(3)}
sheets = {n: curtain(n, RIB[r], PAL[p][:3] if r == 0 else (PAL[p][3], PAL[p][4], PAL[p][2])) for n, (r, p) in sheets.items() if want(n)}; [setattr(o, 'hide_render', True) for o in sheets.values()]

beasts = ['bear', 'bearhead', 'deer', 'deerhead', 'hare', 'icehole']
W.casts = {g: ['lights'] for g in list(W.groups)}; W.casts['ground'] = ['lights', 'firs'] + beasts; # (no shadow of a head on its body: the necks would be black, and the heads move)
names = [n for n in W.groups if n != 'lights' and (not ONLY or n in ONLY)]
def go(some, tag): 
    if some: W.render(OUT, some, SPP); f = f'{OUT}/places-{"_".join(some)}.json'; os.replace(f, f'{OUT}/places-{"z-" + some[0] if ONLY else tag}.json')
for i in range(0, len(names), 8): go(names[i:i + 8], f'w{i}')
# the lights: soft, so half the size is enough; plain colours, the film look would bleach them
for o in bpy.data.objects: o.hide_render = True
v = W.sc.view_settings; v.view_transform = 'Standard'; v.look = 'None'; v.exposure = 0; W.sc.cycles.transparent_max_bounces = 40; W.places = {}; W.px = PX * .5; W.sc.render.resolution_x, W.sc.render.resolution_y = int(WW * W.px), int(HH * W.px)
W.groups = {n: [o] for n, o in sheets.items()}; W.casts = {}; names = list(sheets)
for i in range(0, len(names), 12): go(names[i:i + 12], f'l{i}')
