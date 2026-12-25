# The winter world's second place: an ice rink under fairy lights, a sledging hill, a hot chocolate stall, a snow fort and
# a bunny carved of ice.  day | dusk | night
#   Blender -b -P worlds/winterRink.py -- <out> <light> [px] [spp] [layers,…]
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '..'), HERE]
from world import *
from winter import *
a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = int(a[3]) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
W = World(PX, 'snow'); light_up(W, LIGHT); W.sc.view_settings.exposure -= .20 if LIGHT == 'day' else 0; rnd = random.Random(5); want = lambda n: not ONLY or n in ONLY; lit = LIGHT != 'day'
SNOW = hazy(snow_mat('snow', sparks={'day': 5, 'dusk': 2.2, 'night': 1.4}[LIGHT]), LIGHT, 22, .55); PUFF = hazy(snow_mat('puff', (.88, .92, .97), bump=.12), LIGHT, 22, .8)
BARK = hazy(mat('bark', srgb('#5B4334'), .95, noise_amt=.4, noise_scale=9), LIGHT, 22); NEED = [hazy(mat(f'need{i}', srgb(c), .6), LIGHT, 22, .9) for i, c in enumerate(GREENS)]; FIR = [BARK, PUFF, *NEED]
wood = mat('wood', srgb('#9A6237'), .8, noise_amt=.4, noise_scale=7); woodd = mat('woodd', srgb('#6B4226'), .85, noise_amt=.35, noise_scale=8); red = mat('red', srgb('#D8323A'), .5); white = mat('white', (.93, .93, .94), .6)
E = lambda day, dark: day if LIGHT == 'day' else dark

# ---- the rink, an oval of ice in the snow ----
CX, CY, RX, RY = 200, 632, 345, 124
def rim(x, y): an = math.atan2((y - CY) / RY, (x - CX) / RX); return math.hypot((x - CX) / RX, (y - CY) / RY) / (1 + .035 * math.sin(an * 3 + .6) + .02 * math.sin(an * 7))
def z(x, y, gx, gy):
    p = rim(x, y); f = sstep(3, 14, gy); h = noise.noise(Vector((gx * .13, gy * .10, 15))) * .7 * f + noise.noise(Vector((gx * .5, gy * .4, 2))) * .12 + noise.noise(Vector((gx * 1.1 + gy * .5, gy * 2.4, 8))) * .04
    return (h + .13) * sstep(1.0, 1.22, p) + .10 * math.exp(-((p - 1.08) / .06) ** 2) - .12 * (1 - sstep(.965, 1.02, p))
zat = lambda x, y: (lambda g: Vector((g.x, g.y, z(x, y, g.x, g.y))))(W.G(x, y))
HX, HY, HTOP = -5.4, 14.6, 5.3   # the sledging hill: a round top on the left, a run down to the ice
def run(t): return Vector((HX + .5 + 4.5 * t, HY - .5 - 3.1 * t ** 1.2, 0))
def hill(x, y):
    dx, dy = x - HX, y - HY; h = HTOP * math.exp(-(abs(dx / (3.7 if dx > 0 else 4.6)) ** 2.3) - (abs(dy / 3.6) ** 2.2)); h += noise.noise(Vector((x * .5, y * .5, 1))) * .22 * min(1, h)
    d = min((Vector((x, y, 0)) - run(k / 24)).length for k in range(25)) if -1.5 < dx < 6 else 9
    h -= .16 * math.exp(-(d / .55) ** 4) * min(1, h * 2); h += .10 * math.exp(-((d - .78) / .16) ** 2) * min(1, h * 2); return h - .12

if want('ground'):
    W.put('ground', screen_ground(W, 'ground', z, SNOW, ny=340))
    im = mat('ice', srgb('#A9D8EE'), .06, coat=.7); t = im.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Specular IOR Level'].default_value = .85; b.inputs['IOR'].default_value = 1.5
    co = t.nodes.new('ShaderNodeTexCoord'); n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .55; n.inputs['Detail'].default_value = 8; n.inputs['Distortion'].default_value = .8; t.links.new(co.outputs['Object'], n.inputs['Vector'])
    r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .34; r.color_ramp.elements[1].position = .74; r.color_ramp.elements[0].color = (*srgb('#57A9D4'), 1); r.color_ramp.elements[1].color = (*srgb('#C2E6F4'), 1); t.links.new(n.outputs['Fac'], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
    rr = t.nodes.new('ShaderNodeMapRange'); rr.inputs[1].default_value = .42; rr.inputs[2].default_value = .72; rr.inputs[3].default_value = .05; rr.inputs[4].default_value = .34; t.links.new(n.outputs['Fac'], rr.inputs[0]); t.links.new(rr.outputs[0], b.inputs['Roughness'])
    cs = [W.G(CX + math.cos(q / 96 * 6.2832) * RX * 1.07, min(850, CY + math.sin(q / 96 * 6.2832) * RY * 1.07)) for q in range(96)]; W.put('ground', mesh('ice', [(c.x, c.y, -.03) for c in cs], [tuple(reversed(range(96)))], im, False))
    sc = mat('scratch', (.94, .98, 1), .7)   # loops and long curves left by skates
    for q in range(30):
        c = W.G(rnd.uniform(-60, 460), 530 + 190 * rnd.random() ** 1.3); r0 = rnd.uniform(.5, 2.2); a0 = rnd.random() * 6.28; da = rnd.uniform(.8, 2.8); w = rnd.uniform(.006, .011)
        pts = [(c.x + math.cos(a0 + da * u) * r0 * 1.5, c.y + math.sin(a0 + da * u) * r0, -.0285) for u in [k / 9 for k in range(10)]]; W.put('ground', tube(f'scr{q}', pts, [w * math.sin(math.pi * min(.97, .06 + k / 9)) + .001 for k in range(10)], sc, 6))
    it = []   # crumbs of ice and snow dust
    for _ in range(240):
        p = W.G(rnd.uniform(-110, 510), 522 + 220 * rnd.random() ** 1.2)
        it.append((p + Vector((0, 0, -.025)), (rnd.uniform(.008, .03), rnd.uniform(.008, .03), rnd.uniform(.004, .010))))
    W.put('ground', balls('crumbs', it, PUFF, 5, 7))
    # the hill
    vs, fs = [], []; NX, NY = 130, 90
    for j in range(NY + 1):
        for i in range(NX + 1): x, y = HX - 9 + 17 * i / NX, HY - 6.5 + 13 * j / NY; vs.append((x, y, hill(x, y)))
    for j in range(NY):
        for i in range(NX): q = j * (NX + 1) + i; fs.append((q, q + 1, q + NX + 2, q + NX + 1))
    W.put('ground', mesh('hill', vs, fs, SNOW))
    protos = [fir_mesh(f'wood{i}', FIR, 6.0, [1.55, 1.8, 1.35][i], 11, 40 + i, 26) for i in range(3)]; pl = []
    for _ in range(460):
        y = 434.5 + 30 * rnd.random() ** 1.5; x = rnd.uniform(-215, 615)
        if rnd.random() > .55 + .5 * sstep(.2, .9, abs(x - 215) / 210): continue
        p = zat(x, y); p.z -= .15; pl.append((p, rnd.uniform(.7, 1.3), (rnd.uniform(-.03, .03), rnd.uniform(-.03, .03), rnd.random() * 6.28), rnd.randrange(3)))
    W.put('ground', *scatter('wood', protos, pl))
    mid = [fir_mesh(f'mid{i}', FIR, 6.0, [1.7, 1.5][i], 14, 50 + i, 62) for i in range(2)]; pl = []
    for k, (x, y, s) in enumerate([(160, 474, .62), (206, 469, .80), (252, 472, .68), (300, 482, .86), (342, 490, 1.05), (398, 482, 1.15), (446, 496, 1.0), (500, 488, 1.3), (548, 506, 1.1), (598, 498, 1.35)]):
        p = zat(x, y); p.z -= .1; pl.append((p, s, (0, 0, k * 1.7), k % 2))
    for k, (dx, dy, s) in enumerate([(-3.2, -1.2, .62), (-4.6, -2.2, .8), (-1.6, 2.4, .7), (-6.0, .2, .9), (-2.2, -3.6, .42), (.9, 2.6, .5)]): x, y = HX + dx, HY + dy; pl.append((Vector((x, y, hill(x, y) - .08)), s, (0, 0, k * 2.1), k % 2))
    W.put('ground', *scatter('mids', mid, pl))
if want('far'): mountains(W, LIGHT, peaks=[(-170, 60, 60), (-96, 54, 52), (-30, 40, 42), (10, 47, 40), (72, 34, 44), (124, 54, 50), (185, 60, 60)], seed=11)

# ---- the lights over the rink ----
posts = [(-86, 548), (98, 503), (300, 503), (486, 548)]; tops = []
if want('lights') or want('ground'):
    for q, (x, y) in enumerate(posts):
        p = zat(x, y); h = 4.55; tp = p + Vector((0, 0, h)); tops.append(tp)
        W.put('lights', cyl(f'pole{q}', p + Vector((0, 0, h / 2)), .055, h, woodd, r2=.045, seg=14), ball(f'polec{q}', tp, (.10, .10, .07), PUFF, 14), ball(f'polem{q}', p, (.32, .28, .16), PUFF, 18))
        for k in range(11): W.put('lights', cyl(f'str{q}{k}', p + Vector((0, 0, .35 + k * .40)), .0585, .16, red, seg=14, bevel=0))
    ends = [Vector((-9.5, 3, 4.6)), *tops, Vector((9.5, 3, 4.6))]; pts = []; wire = mat('wire', srgb('#2E3A46'), .7)
    for q in range(len(ends) - 1):
        A, B = ends[q], ends[q + 1]; sag = .16 * (B - A).length * .55; f = lambda t: A.lerp(B, t) - Vector((0, 0, sag * 4 * t * (1 - t))); W.put('lights', tube(f'wire{q}', [f(k / 12) for k in range(13)], .011, wire, 6)); cnt = 11 if q in (0, 1, 3, 4) else 10
        pts += [f((k + .5) / cnt) - Vector((0, 0, .085)) for k in range(cnt)]
    W.put('lights', *bulbs('fest', pts, .062, [(1, .66, .24), (1, .30, .46), (.42, .74, 1), (.45, .9, .42), (1, .48, .20)], E(2.6, 6), .30 if lit else 0, .5))
    from bpy_extras.object_utils import world_to_camera_view as see; bpy.context.view_layer.update(); print('Time: lights', [(round(X0 + v.x * WW), round(Y0 + (1 - v.y) * HH)) for v in (see(W.sc, W.cam, g) for g in pts) if -.02 < v.x < 1.02])
    if lit:
        for q, c in enumerate([(1, .62, .3), (1, .5, .45), (.7, .75, 1), (1, .62, .3), (1, .6, .3)]): m_ = ends[q].lerp(ends[q + 1], .5); lamp(m_ - Vector((0, .3, 1.0)), 75, c, .5)

# ---- the sled at the top ----
if want('sled') or want('ground'):
    p = run(.06); p.z = hill(p.x, p.y) + .12; q = run(.12); q.z = hill(q.x, q.y) + .12; sl = []; S = 1.25
    for k in range(4): sl.append(box(f'slat{k}', (-.02 * abs(k - 1.5), (k - 1.5) * .125, .25), (1.15 - .06 * abs(k - 1.5), .11, .035), red, bevel=.012))
    steel = mat('steel', srgb('#C9D2DC'), .3, metal=.9)
    for sd in (-1, 1): sl += [tube(f'runner{sd}', [(-.58, sd * .19, .02), (0, sd * .19, .0), (.45, sd * .19, .0), (.66, sd * .19, .08), (.74, sd * .19, .24), (.62, sd * .19, .30)], .018, steel)]; sl += [tube(f'leg{sd}{k}', [(x_, sd * .19, .02), (x_, sd * .17, .24)], .016, woodd) for k, x_ in enumerate((-.35, .3))]
    sl += [box('sbar', (.42, 0, .285), (.06, .46, .03), woodd, bevel=.01), box('sbar2', (-.38, 0, .285), (.06, .46, .03), woodd, bevel=.01), tube('rope', [(.66, -.19, .28), (.95, -.25, .12), (.98, 0, .02), (.95, .22, .12), (.66, .19, .28)], .012, mat('rope', srgb('#E8D9B8'), .9))]
    S = 1.5; d = q - p; M = Matrix.Translation(p) @ Matrix.Rotation(math.atan2(d.y, d.x), 4, 'Z') @ Matrix.Rotation(-math.atan2(d.z, math.hypot(d.x, d.y)) * .8, 4, 'Y') @ Matrix.Scale(S, 4)
    for o in sl: o.matrix_world = M @ o.matrix_basis
    W.put('sled', *sl)

# ---- the hot chocolate stall ----
if want('stall') or want('ground'):
    p = zat(386, 546); R_ = Matrix.Rotation(math.radians(-9), 4, 'Z'); K = 1.16; M = Matrix.Translation(p) @ R_ @ Matrix.Scale(K, 4); warm = mat('warmw', srgb('#D9A062'), .8, noise_amt=.3, noise_scale=6); st = []
    st += [box('floor', (0, .55, .03), (1.96, 1.5, .10), woodd), box('back', (0, 1.22, .95), (1.9, .06, 1.8), warm), box('sideL', (-.92, .60, .95), (.06, 1.25, 1.8), warm), box('sideR', (.92, .60, .95), (.06, 1.25, 1.8), warm)]
    for k in range(9): st.append(box(f'plank{k}', (-.84 + k * .21, -.06, .47), (.198, .06, .86), wood, bevel=.012))
    st += [box('counter', (0, -.10, .94), (2.12, .42, .07), warm, bevel=.02), box('shelf', (.0, 1.1, 1.32), (1.6, .2, .04), woodd)]
    for sd in (-1, 1): st.append(box(f'post{sd}', (sd * .92, -.08, 1.35), (.09, .09, .86), wood, bevel=.015))
    cols = ['#E2513B', '#F3E9DC', '#57B6C9', '#FFC23D', '#F28CB3']
    for k in range(7): st.append(cyl(f'jar{k}', (-.66 + k * .22, 1.08, 1.43), .065, .17, mat(f'jar{k}', srgb(cols[k % 5]), .4), seg=16))
    # the roof with its quilt of snow, a striped awning
    for sd in (-1, 1): st += [box(f'roof{sd}', (sd * .60, .52, 2.02), (1.42, 1.72, .07), woodd, rot=(0, sd * .52, 0)), box(f'rsn{sd}', (sd * .585, .52, 2.135), (1.44, 1.76, .19), PUFF, rot=(0, sd * .52, 0), bevel=.085)]
    st += [mesh('gable', [(-.98, -.12, 1.76), (.98, -.12, 1.76), (0, -.12, 2.30)], [(0, 1, 2)], wood, False), cyl('sign', (0, -.20, 1.98), .19, .05, mat('signb', srgb('#FFF3DF'), .7), rot=(math.pi / 2, 0, 0), seg=36), cyl('signr', (0, -.19, 1.98), .215, .04, woodd, rot=(math.pi / 2, 0, 0), seg=36)]
    st += [box('smug', (-.02, -.235, 1.975), (.15, .02, .13), red, bevel=.03), tube('smugh', [(.05, -.235, 2.01), (.115, -.235, 1.99), (.05, -.235, 1.94)], .013, red), ball('smar', (-.045, -.235, 2.05), (.035, .02, .03), white, 12), ball('smar2', (.02, -.235, 2.05), (.035, .02, .03), mat('pinkm', srgb('#FFC4DA'), .7), 12)]
    AW = 10
    for k in range(AW):   # the awning: stripes with a scalloped edge
        x0_, x1_ = -1.06 + 2.12 * k / AW, -1.06 + 2.12 * (k + 1) / AW; m_ = red if k % 2 == 0 else white; vs, fs = [], []
        for j in range(5): u = j / 4; vs += [(x0_, -.10 - .46 * u, 1.80 - .22 * u - .05 * math.sin(u * 3.14)), (x1_, -.10 - .46 * u, 1.80 - .22 * u - .05 * math.sin(u * 3.14))]
        for j in range(4): fs.append((j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2))
        o0 = len(vs); C = 8
        for j in range(C + 1): an = math.pi * j / C; vs.append(((x0_ + x1_) / 2 - math.cos(an) * (x1_ - x0_) / 2, -.562, 1.578 - .085 * math.sin(an)))
        fs.append(tuple(range(o0, o0 + C + 1))); o = mesh(f'aw{k}', vs, fs, m_, False); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .012; st.append(o)
    for k in range(9): st.append(ball(f'icl{k}', (-.95 + k * .24, -.36, 1.735), (.10, .10, .035), PUFF, 12))
    # on the counter: a pot, cups
    st += [cyl('pot', (.48, -.10, 1.10), .17, .25, mat('pot', srgb('#B9C2CE'), .25, metal=.8), seg=30), cyl('potc', (.48, -.10, 1.235), .15, .02, mat('choc', srgb('#5A3018'), .3), seg=30), tube('ladle', [(.50, -.12, 1.22), (.58, -.14, 1.36), (.66, -.16, 1.44)], .014, woodd)]
    for k in range(3): st.append(cyl(f'cup{k}', (.02 + k * .105 - .08, -.02, 1.035), .044, .11, white if k % 2 else red, r2=.052, seg=18))
    st += [box('menu', (-1.16, -.42, .36), (.44, .05, .66), mat('slate', srgb('#2E3B40'), .9), rot=(-.18, 0, 0)), box('menuf', (-1.16, -.40, .36), (.50, .04, .72), wood, rot=(-.18, 0, 0))]
    ch = mat('chalk', (.95, .95, .92), .9)
    for k, w_ in enumerate((.26, .20, .24)): st.append(tube(f'ch{k}', [(-1.16 - w_ / 2, -.47 + .018 * k + .02, .52 - k * .11), (-1.16 + w_ / 2, -.47 + .018 * k + .02, .525 - k * .11)], .009, ch))
    st.append(ball('smound', (0, -.25, -.03), (1.35, .42, .13), PUFF, 26)); hang = [(-.86 + k * .215, -.60, 1.515) for k in range(9)]; st += bulbs('sb', hang, .028, [(1, .66, .26), (1, .30, .36), (.42, .74, 1)], E(3, 7), .11 if lit else 0, .5)
    st.append(ball('inlamp', (0, .5, 1.62), .07, mat('inl', (1, .8, .5), .4, emit=((1, .62, .28), E(6, 12))), 16))
    for o in st: o.matrix_world = M @ o.matrix_basis
    W.put('stall', *st); lamp(M @ Vector((0, .35, 1.45)), E(45, 60), (1, .58, .26), .12)
    if lit: lamp(M @ Vector((0, -.9, 1.3)), 22, (1, .6, .3), .3)
    # a big red mug at the front of the counter, marshmallows on top
    mg = [cyl('mug', (-.56, -.22, 1.115), .125, .27, red, r2=.135, seg=36, bevel=.025), cyl('mugc', (-.56, -.22, 1.252), .115, .012, bpy.data.materials['choc'], seg=30, bevel=0), tube('mugh', [(-.44, -.22, 1.19), (-.335, -.22, 1.17), (-.335, -.22, 1.07), (-.44, -.22, 1.04)], .022, red), ball('mugr', (-.56, -.22, 1.245), (.136, .136, .018), red, 30)]
    for k, (dx, dy, c) in enumerate(((-.05, -.03, 0), (.045, -.05, 1), (0, .05, 0))): q = cyl(f'mm{k}', (-.56 + dx, -.22 + dy, 1.285), .043, .062, white if not c else bpy.data.materials['pinkm'], seg=18, bevel=.018, rot=(rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), 0)); mg.append(q)
    hm = [ball('mh1', (-.585, -.352, 1.135), (.034, .014, .034), white, 14), ball('mh2', (-.535, -.352, 1.135), (.034, .014, .034), white, 14), ball('mh3', (-.56, -.355, 1.098), (.036, .012, .038), white, 14)]
    for o in mg + hm: o.matrix_world = M @ o.matrix_basis
    W.put('mug', *mg, *hm)
    # a robin on the roof
    rb = blob('robin', [((0, 0, 0), (.115, .095, .10)), ((-.075, -.01, .095), (.074, .070, .070)), ((.09, 0, -.01), (.07, .05, .04))], .02); paint(rb, lambda c: srgb('#E8602C') if (c.x < -.02 and c.y < .03 and c.z < .115 and (c.x + .10) ** 2 + (c.z - .13) ** 2 > .0006 and c.z > -.05) else mix(srgb('#8A6547'), srgb('#F2E6D6'), sstep(-.03, -.09, c.z)))
    rm = skin_mat('robin'); rb.data.materials.append(rm); br = mat('rbb', srgb('#6E5240'), .8); rs = [rb, cyl('beak', (-.162, -.01, .097), .013, .05, mat('beak', srgb('#3A2A20'), .5), r2=.002, rot=(0, -math.pi / 2, 0), seg=10, bevel=0), ball('reye', (-.112, -.066, .118), .0115, mat('blk', (.01, .01, .012), .15, coat=1), 10), box('rtail', (.19, 0, .0), (.15, .05, .016), br, rot=(0, -.22, 0)), ball('rwing', (.045, -.078, .015), (.085, .025, .055), br, 16)]
    rs += [tube(f'rl{k}', [(.0 + k * .03, -.03 + k * .05, -.08), (.0 + k * .03, -.035 + k * .05, -.14)], .006, bpy.data.materials['beak']) for k in range(2)]
    MR = M @ Matrix.Translation((-.62, .05, 2.29)) @ Matrix.Scale(1.0, 4)
    for o in rs: o.matrix_world = MR @ o.matrix_basis
    W.put('robin', *rs)

# ---- the snow fort ----
if want('fort') or want('ground'):
    c = W.G(20, 622); c.z = .0; blocks = []; Rf = .72
    def ringat(an): return c + Vector((math.sin(an) * Rf * 1.0, -math.cos(an) * Rf * .62 + .3, 0))
    bw = .33
    for row in range(4):
        n_ = 7 if row % 2 == 0 else 6; idx = range(n_)
        for i in idx:
            if row == 3 and i % 2: continue
            an = math.radians(-82 + 164 * (i + (.5 if row % 2 else 0)) / 6); q = ringat(an); f = ringat(an + .02) - ringat(an - .02)
            o = box(f'blk{row}{i}', q + Vector((rnd.uniform(-.01, .01), rnd.uniform(-.015, .015), .12 + row * .205)), (bw * rnd.uniform(.94, 1.02) * (.82 if row == 3 else 1), .26, .20), PUFF, rot=(rnd.uniform(-.03, .03), rnd.uniform(-.03, .03), math.atan2(f.y, f.x)), bevel=.055); o.modifiers['b'].segments = 4; blocks.append(o)
    W.put('fort', *blocks); fr = ringat(math.radians(60)); it = []
    for k, (dx, dy, dz) in enumerate([(0, 0, 0), (.17, .02, 0), (.085, .0, .14), (.08, -.14, 0)]): it.append((ringat(math.radians(14)) + Vector((dx - .1, -.30 + dy, .08 + dz)), .088))
    W.put('fort', balls('sballs', it, PUFF, 14, 20)); mb = blob('fmound', [((-.45, -.05, -.04), (.45, .40, .13)), ((.08, -.34, -.05), (.55, .32, .12)), ((.52, -.05, -.05), (.38, .36, .12))], .07); mb.location = c; mb.data.materials.append(PUFF); W.put('fort', mb)
    fp = ringat(math.radians(33)) + Vector((0, .06, .62)); pk = mat('pink', srgb('#F0508F'), .8); W.put('flag', tube('fpole', [fp - Vector((0, 0, .3)), fp + Vector((0, 0, .85))], .021, woodd), ball('fball', fp + Vector((0, 0, .87)), .035, mat('gold', srgb('#FFC23D'), .3, metal=.7), 14))
    vs, fs = [], []
    for i in range(13): u = i / 12; hh = .30 * (1 - u) + .015; y_ = .05 * math.sin(u * 6.5) * u; vs += [tuple(fp + Vector((.02 + .46 * u, y_, .68 + hh * .5 - .03 * u))), tuple(fp + Vector((.02 + .46 * u, y_ + .01, .68 - hh * .5 - .03 * u)))]
    for i in range(12): fs.append((i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2))
    o = mesh('pennant', vs, fs, pk); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .012; W.put('flag', o)

# ---- a bunny carved of ice ----
if want('statue') or want('ground'):
    p = W.G(355, 660); p.z = -.02; K = 1.0; T = lambda *q: p + Vector(q) * K
    im2 = bpy.data.materials.new('carved'); im2.use_nodes = True; t = im2.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*srgb('#6FBFE6'), 1); b.inputs['Roughness'].default_value = .06; b.inputs['Transmission Weight'].default_value = .62; b.inputs['IOR'].default_value = 1.30; b.inputs['Coat Weight'].default_value = .8; b.inputs['Coat Roughness'].default_value = .04; b.inputs['Subsurface Weight'].default_value = .4; b.inputs['Subsurface Radius'].default_value = (.05, .10, .16)
    nn = t.nodes.new('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 7; nn.inputs['Detail'].default_value = 3; bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .35; bp.inputs['Distance'].default_value = .03; co = t.nodes.new('ShaderNodeTexCoord'); t.links.new(co.outputs['Object'], nn.inputs['Vector']); t.links.new(nn.outputs['Fac'], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    b.inputs['Emission Color'].default_value = (.35, .68, .95, 1); b.inputs['Emission Strength'].default_value = E(.05, .20)
    deep = mat('deep', srgb('#4E97C4'), .15, coat=.6)
    bd = blob('ibody', [((0, 0, .46), (.27, .23, .23)), ((0, -.04, .36), (.29, .24, .14)), ((0, -.02, .82), (.235, .21, .20)), ((-.075, -.19, .765), (.09, .07, .07)), ((.075, -.19, .765), (.09, .07, .07)), ((0, -.02, .64), (.16, .15, .12)), ((-.05, -.02, 1.01), (.05, .05, .05)), ((.05, -.02, 1.01), (.05, .05, .05))], .022); bd.location = p; bd.data.materials.append(im2)
    ped = [box('ped', T(0, 0, .115), (.78, .56, .23), PUFF, bevel=.06), box('ped2', T(0, 0, .02), (.94, .70, .09), PUFF, bevel=.04), ball('pedsnow', T(0, -.31, -.01), (.52, .12, .05), PUFF, 20), ball('ps2', T(-.30, -.10, .235), (.11, .14, .035), PUFF, 14), ball('ps3', T(.31, -.02, .235), (.10, .16, .035), PUFF, 14)]
    W.put('statue', bd, *ped); W.put('statue', *[ball(f'ft{sd}', T(sd * .155, -.25, .275), (.105, .13, .055), im2, 24) for sd in (-1, 1)], *[ball(f'pw{sd}', T(sd * .085, -.235, .50), (.055, .06, .085), im2, 20) for sd in (-1, 1)], ball('itail', T(.27, .05, .36), .085, im2, 20))
    W.put('statue', *[ball(f'ie{sd}', T(sd * .088, -.208, .872), (.029, .016, .034), deep, 18) for sd in (-1, 1)], ball('in', T(0, -.262, .815), (.030, .016, .020), deep, 16), tube('im', [T(-.05, -.245, .755), T(-.015, -.262, .745), T(0, -.262, .765), T(.015, -.262, .745), T(.05, -.245, .755)], .006, deep))
    for sd, nm in ((-1, 'earl'), (1, 'earr')):
        e = blob(nm, [((0, 0, 0), (.055, .05, .06)), ((sd * .060, -.02, -.10), (.072, .045, .12)), ((sd * .095, -.03, -.25), (.080, .045, .13)), ((sd * .105, -.04, -.36), (.074, .042, .10))], .02); e.location = T(sd * .185, -.05, .945); e.data.materials.append(im2); W.put(nm, e)

for k, (x, y, sz, sd) in enumerate([(286, 226, .72, 11), (120, 160, .7, 8), (-96, 92, 1.0, 5), (506, 130, 1.0, 11)]):
    if want(f'cloud{k}'): W.put(f'cloud{k}', cloud(f'cloud{k}', W.at(x, y, 14), sz * 1.5, sd))
if want('near'):
    dr = []
    for j in range(9):
        for i in range(121): x = -215 + 830 * i / 120; up = 26 * (abs(x - 200) / 400) ** 1.4 + 3 * noise.noise(Vector((x * .02, 1, 1))) - 6; g = W.G(x, 772 - up + j * 6); dr.append((g.x, g.y, .12 * math.sin(min(1, j / 4) * 1.57)))
    W.put('near', mesh('drift', dr, [(j * 121 + i, (j + 1) * 121 + i, (j + 1) * 121 + i + 1, j * 121 + i + 1) for j in range(8) for i in range(120)], SNOW))
W.casts = {'ground': ['lights', 'stall', 'fort', 'statue', 'earl', 'earr', 'sled', 'flag'], 'stall': ['mug'], 'statue': ['earl', 'earr']}
W.render(OUT, ONLY, SPP)
