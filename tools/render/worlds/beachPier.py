# The seaside's second place: a wooden pier going out to sea, a red-and-white lighthouse on the rocks, a striped beach
# hut, a sandcastle and a message in a bottle.  day | dusk | night
#   Blender -b -P worlds/beachPier.py -- <out> <light> [px] [spp] [layers,…]
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '..'), HERE]
from world import *
from beach import *
a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = int(a[3]) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
W = World(PX, 'day', horizon=405); light_up(W, LIGHT, 196 if LIGHT == 'night' else 226); rnd = random.Random(21); want = lambda n: not ONLY or n in ONLY; lit = LIGHT != 'day'; GLOW = .9 if LIGHT == 'night' else 0
S = Shore(W, lambda x: 492 + 7 * math.sin((x - 60) / 105) - (x - 200) * .010)
def dune(x, y, gx, gy):
    return noise.noise(Vector((gx * .35, gy * .3, 14))) * .10 * sstep(508, 560, y) + noise.noise(Vector((gx * 1.1, gy * 1.9, 3))) * .035 * sstep(508, 540, y) - .09 * (1 - sstep(-4, 20, y - S.line(x))) + .22 * math.exp(-((gx + 6.2) / 2.2) ** 2 - ((gy - 3.4) / 2.0) ** 2)
zat = lambda x, y: (lambda g: Vector((g.x, g.y, dune(x, y, g.x, g.y))))(W.G(x, y))
def boards(name, c, c2, sc=(1.2, 14, 14), rough=.85):   # wood along x
    m = mat(name, srgb(c), rough); n = N(m); f = n.noise(1.0, 5, .65, n.obj(*sc)); n.to('Base Color', n.mix(f, srgb(c2), srgb(c))); n.bump(f, .35, .02); return m
plank = boards('plank', '#C99A68', '#8A6240', (.8, 9, 9)); beam = boards('beam', '#8F6844', '#5E412A', (9, 9, .9)); beamx = boards('beamx', '#9A704A', '#66472E', (.9, 9, 9)); WHITE = mat('paintw', (.92, .92, .91), .55); RED = mat('paintr', srgb('#DE3B34'), .5); SAND = None
rope = mat('rope', srgb('#E6D3A6'), .95); iron = mat('iron', srgb('#2E3448'), .45, metal=.4); glassy = mat('glass', (.75, .9, .95), .08, coat=.8)

if want('ground'):
    SAND = sand_mat(LIGHT); wet = lambda x, y, gx, gy: (1 - sstep(8, 26 + 5 * math.sin(x / 41) + 3 * math.sin(x / 17), y - S.line(x)), 0, 0, 1)
    W.put('ground', strip(W, 'sand', lambda x: S.line(x) - 22, lambda x: 812, dune, SAND, wet, 430, 330, p=1.25)); sea(W, S, LIGHT, GLOW)
    for i, c in enumerate(('#FFFFFF', '#F7B9A8', '#B99A7A', '#8E8A86')):
        it = []
        for _ in range(55):
            x, y = rnd.uniform(-200, 600), 520 + 260 * rnd.random() ** 1.3
            if abs(x - 200) < 112 and y > 575: continue
            p = zat(x, y); r = rnd.uniform(.010, .026); it.append((p + Vector((0, 0, r * .3)), (r * rnd.uniform(.9, 1.5), r, r * .6)))
        W.put('ground', balls(f'bits{i}', it, mat(f'bits{i}', srgb(c), .6), 6, 8))
    gm = [mat(f'dg{i}', srgb(c), .6) for i, c in enumerate(['#8FAE4F', '#B7C46A', '#6F9444'])]; pr = [tuft_mesh(f'dt{i}', gm, 34, .10, (.22, .52), .009, 50 + i) for i in range(3)]; pl = []
    for (cx, cy, r) in [(-150, 556, 30), (-185, 600, 26), (500, 566, 22), (560, 580, 34), (598, 630, 26), (-90, 574, 18)]:
        for _ in range(15): x, y = cx + rnd.gauss(0, r), cy + rnd.gauss(0, r * .28); pl.append((zat(x, y), rnd.uniform(.7, 1.3), (0, 0, rnd.random() * 6.28), rnd.randrange(3)))
    W.put('ground', *scatter('dgrass', pr, pl))
if want('wash') or want('roll'): wash(W, S, LIGHT, GLOW)
if want('far') or want('ground'):
    for q in [(486, 86, 84, 460, 3), (560, 70, 128, 400, 5), (-138, 84, 70, 520, 13), (-60, 36, 34, 640, 21), (222, 40, 24, 760, 8)]: karst(W, LIGHT, 'far', *q)

# ---- the pier: from the sand on the left out over the sea ----
A, B = Vector((-5.3, 1.6, .66)), Vector((-1.15, 26.5, 1.12)); D = (B - A); LEN = D.length; d = D.normalized(); s = Vector((d.y, -d.x, 0)).normalized(); HWD = .92   # s: to its right
P = lambda t, off=0.0, up=0.0: A + D * t + s * off + Vector((0, 0, up))
if want('deck') or want('ground'):
    vs, fs = [], []; nP = 118   # planks across, one mesh
    for k in range(nP):
        t0, t1 = (k + .06) / nP, (k + .94) / nP; j = rnd.uniform(-.025, .025); u = rnd.uniform(-.008, .008); q = len(vs)
        for t in (t0, t1):
            for sd in (-1, 1): vs += [P(t, sd * (HWD + j), u), P(t, sd * (HWD + j), u - .06)]
        fs += [(q, q + 4, q + 6, q + 2), (q, q + 2, q + 3, q + 1), (q + 4, q + 5, q + 7, q + 6), (q + 2, q + 6, q + 7, q + 3), (q, q + 1, q + 5, q + 4)]
    pm = mat('planks', srgb('#C99A68'), .85); n = N(pm); n.to('Base Color', n.mix(n.noise(1.0, 5, .7, n.obj(3, 3, 3)), srgb('#94704A'), srgb('#DDB07C'))); W.put('deck', mesh('planks', [tuple(v) for v in vs], fs, pm, False))
    for sd in (-1, 1): W.put('deck', tube(f'long{sd}', [P(0, sd * .82, -.14), P(1, sd * .82, -.14)], .075, beam))
    top = []
    for k in range(9):
        t = .005 + k / 8 * .985
        for sd in (-1, 1):
            b_ = P(t, sd * (HWD + .02)); W.put('deck', cyl(f'pile{k}{sd}', Vector((b_.x, b_.y, (b_.z + .95 - .9) / 2)), .085, b_.z + .95 + .9, beam, r2=.075, seg=14), ball(f'cap{k}{sd}', Vector((b_.x, b_.y, b_.z + .95)), (.10, .10, .05), beam, 12)); top.append((k, sd, Vector((b_.x, b_.y, b_.z + .82))))
        if k % 2 == 0 and k: b0, b1 = P(t, -HWD, -.2), P(t, HWD, -.95); W.put('deck', tube(f'x{k}', [b0, b1], .045, beam))
    for sd in (-1, 1):
        r_ = [p for (k, q, p) in top if q == sd]
        for k in range(8):
            for dz, rr in ((0, .024), (-.38, .020)): p0, p1 = r_[k] + Vector((0, 0, dz)), r_[k + 1] + Vector((0, 0, dz)); W.put('deck', tube(f'rope{sd}{k}{dz}', [p0, p0.lerp(p1, .3) - Vector((0, 0, .13)), p0.lerp(p1, .7) - Vector((0, 0, .13)), p1], rr, rope, 8))
    for (k, sd, p) in top:   # lanterns on every second post
        if k % 2 or (k == 8 and sd == 1): continue
        q = p + Vector((0, 0, .30)); W.put('deck', cyl(f'la{k}{sd}', q + Vector((0, 0, .11)), .085, .06, iron, r2=.02, seg=6, bevel=.004), cyl(f'lb{k}{sd}', q - Vector((0, 0, .10)), .075, .03, iron, seg=6, bevel=.004), ball(f'lc{k}{sd}', q, (.058, .058, .085), mat(f'll{k}{sd}', (1, .82, .55), .3, emit=((1, .60, .24), 11 if lit else .5)), 14))
        if lit:
            W.put('deck', halo(f'lh{k}{sd}', q, .42 + .05 * k, (1, .62, .26), .5))
            if k in (0, 4, 8) and sd == -1: lamp(q + Vector((.5, 0, .1)), 32 + 14 * k, (1, .60, .28), .25)
# the post with the sign and the lifebuoy at its beginning
if want('post') or want('ground'):
    p = zat(50, 548); W.put('post', cyl('spost', p + Vector((0, 0, .68)), .052, 1.46, beam, seg=16), ball('spostc', p + Vector((0, 0, 1.42)), (.06, .06, .035), beam, 14), box('board', p + Vector((0, -.07, 1.22)), (.62, .05, .30), mat('blue', srgb('#2E77C8'), .5), bevel=.03)); w_ = lambda *q: p + Vector((0, -.112, 1.22)) + Vector(q)
    W.put('post', tube('an1', [w_(0, 0, .09), w_(0, 0, -.085)], .014, WHITE), tube('an2', [w_(-.055, 0, .045), w_(.055, 0, .045)], .012, WHITE), tube('an3', [w_(-.085, 0, -.02), w_(-.06, 0, -.075), w_(0, 0, -.09), w_(.06, 0, -.075), w_(.085, 0, -.02)], .013, WHITE), tube('an4', [w_(math.cos(q_ / 10 * 6.283) * .022, 0, .105 + math.sin(q_ / 10 * 6.283) * .022) for q_ in range(11)], .009, WHITE))
    sm = blob('pm', [((0, 0, -.05), (.26, .2, .1))], .04); sm.location = p; sm.data.materials.append(SAND or sand_mat(LIGHT)); W.put('post', sm)
    for q in range(8):   # the ring: red and white by turns
        an = [6.2832 * (q + u) / 8 for u in (0, .25, .5, .75, 1)]; W.put('buoy', tube(f'ring{q}', [p + Vector((math.cos(k) * .19, -.13, .74 + math.sin(k) * .19)) for k in an], .062, RED if q % 2 else WHITE, 14))
    W.put('buoy', tube('bline', [p + Vector((-.12, -.10, .98)), p + Vector((0, -.07, 1.07)), p + Vector((.12, -.10, .98))], .010, rope))
# the gull on the last post
if want('gull') or want('ground'):
    q0 = P(.99, HWD + .02, .98); Kg = .98; T = lambda *q: q0 + Vector(q) * Kg; gw = mat('gwh', (.93, .94, .95), .7, sub=.1); gg = mat('ggr', srgb('#A5B1C2'), .7); gd = mat('gdk', srgb('#353C4C'), .7); go_ = mat('gor', srgb('#FFA02A'), .5)
    b = blob('gb', [((0, 0, .36), (.30, .17, .17)), ((.20, 0, .46), (.15, .13, .15)), ((.27, 0, .66), (.125, .115, .12)), ((-.24, 0, .38), (.18, .09, .08))], .03); b.location = q0; b.scale = (Kg,) * 3; b.data.materials.append(gw); W.put('gull', b)
    for sd in (-1, 1): o = ball(f'gwing{sd}', T(-.08, sd * .135, .41), (.27, .055, .12), gg, 22); o.rotation_euler = (0, .16, 0); W.put('gull', o, tube(f'gleg{sd}', [T(.02, sd * .06, .22), T(.03, sd * .06, .0)], .014, go_), ball(f'geye{sd}', T(.315, sd * .098, .69), .021, mat('geye', (.01, .01, .015), .15, coat=1), 12))
    W.put('gull', ball('gtail', T(-.42, 0, .39), (.13, .055, .03), gd, 14), cyl('gbill', T(.455, 0, .645), .036, .17, go_, r2=.008, rot=(0, math.pi / 2 + .18, 0), seg=14, bevel=0), ball('gspot', T(.50, -.018, .622), .012, RED, 8))

# ---- the lighthouse on its rocks ----
LH = W.G(324, 466); LK = 1.0; TT = lambda *q: LH + Vector(q)
if want('tower') or want('rocks') or want('ground') or want('lantern'):
    H, R0, R1 = 7.4, .98, .66; N_ = 40; bands = 6; vs, fs, mi = [], [], []
    for j in range(61):
        t = j / 60; r = R0 + (R1 - R0) * t ** .85
        for i in range(N_): vs.append(tuple(TT(math.cos(i / N_ * 6.2832) * r, math.sin(i / N_ * 6.2832) * r, .55 + t * H)))
    for j in range(60):
        for i in range(N_): fs.append((j * N_ + i, j * N_ + (i + 1) % N_, (j + 1) * N_ + (i + 1) % N_, (j + 1) * N_ + i)); mi.append((j // 10) % 2)
    rough_ = mat('lred', srgb('#DB3A33'), .55, noise_amt=.12, noise_scale=3); rw = mat('lwhite', (.92, .91, .88), .6, noise_amt=.10, noise_scale=2)
    o = mesh('towr', vs, fs, None); [o.data.materials.append(m) for m in (rough_, rw)]; o.data.polygons.foreach_set('material_index', mi); W.put('tower', o)
    zt = .55 + H; W.put('tower', cyl('base', TT(0, 0, .40), 1.2, .5, mat('stone', srgb('#B8B2A6'), .9, noise_amt=.3, noise_scale=3), r2=1.06, seg=40, bevel=.05), cyl('gal', TT(0, 0, zt + .06), .98, .14, iron, seg=40, bevel=.03), cyl('gal2', TT(0, 0, zt - .10), .78, .2, iron, r2=.94, seg=40, bevel=.02))
    for q in range(16): an = q / 16 * 6.2832; W.put('tower', cyl(f'rl{q}', TT(math.cos(an) * .92, math.sin(an) * .92, zt + .36), .018, .52, iron, seg=8, bevel=0))
    for dz in (.35, .62): W.put('tower', tube(f'rr{dz}', [TT(math.cos(k / 24 * 6.2832) * .92, math.sin(k / 24 * 6.2832) * .92, zt + dz) for k in range(25)], .020, iron, 8))
    for zz, r_ in ((2.35, .84), (4.95, .76)):   # small windows
        W.put('tower', box(f'win{zz}', TT(-.10, -r_ - .0, zz), (.32, .10, .50), WHITE, bevel=.04), box(f'wip{zz}', TT(-.10, -r_ - .045, zz), (.21, .05, .37), mat(f'wl{zz}', srgb('#4F7FA8'), .15, coat=.6) if not lit else mat(f'wl{zz}', (1, .8, .5), .4, emit=((1, .62, .28), 5)), bevel=.02))
    W.put('tower', box('door', TT(-.12, -.99, 1.05), (.50, .14, .98), mat('doorb', srgb('#2F6F93'), .6), bevel=.05), box('doorf', TT(-.12, -.96, 1.06), (.66, .12, 1.12), WHITE, bevel=.05))
    # the lantern room
    zl = zt + .14; lampm = mat('lampm', (1, .9, .6), .3, emit=((1, .72, .34), 26 if lit else 4)); W.put('lantern', cyl('lglass', TT(0, 0, zl + .42), .50, .82, mat('lglassm', (1, .93, .72), .10, coat=.6, alpha=.40, emit=((1, .80, .45), 2.2 if lit else .35)), seg=32, bevel=0), ball('lamp', TT(0, 0, zl + .42), (.21, .21, .28), lampm, 24))
    for q in range(8): an = q / 8 * 6.2832 + .2; W.put('lantern', cyl(f'lb{q}', TT(math.cos(an) * .51, math.sin(an) * .51, zl + .42), .022, .84, iron, seg=8, bevel=0))
    W.put('lantern', cyl('lbase', TT(0, 0, zl + .04), .56, .12, iron, seg=36, bevel=.02), cyl('lring', TT(0, 0, zl + .85), .60, .08, iron, seg=36, bevel=.02), cyl('cupola', TT(0, 0, zl + 1.12), .62, .50, rough_, r2=.12, seg=36, bevel=.03), ball('cball', TT(0, 0, zl + 1.42), .10, iron, 16), cyl('cpin', TT(0, 0, zl + 1.66), .018, .4, iron, seg=8, bevel=0))
    if lit: W.put('lantern', halo('lhalo', TT(0, -.6, zl + .42), 1.55, (1, .80, .48), .55)); lamp(TT(0, -1.3, zl + .3), 160, (1, .72, .4), .4)
    rk = mat('rockm', srgb('#8A8C93'), .95); n = N(rk); geo = n.n('NewGeometry'); up = n.n('SeparateXYZ', i0=geo.outputs['Normal']).outputs[2]; c_ = n.mix(n.noise(1.1, 7, .7), srgb('#5E6270'), srgb('#B9B4AC')); wetb = n.n('SeparateXYZ', i0=geo.outputs['Position']).outputs[2]; n.to('Base Color', n.mix(n.math('MULTIPLY', n.math('SUBTRACT', .42, wetb), 2.4, True), c_, srgb('#4B5A4C'))); n.bump(n.noise(1.6, 8, .72), .9, .14)
    for q, (dx, dy, r, h) in enumerate([(-.2, .3, 1.9, .75), (1.7, -.2, 1.3, .9), (-1.75, -.3, 1.05, .62), (.55, -1.35, 1.0, .46), (2.9, -.7, .95, .55), (-2.75, -.7, .62, .34), (1.75, -1.6, .75, .40), (-1.1, -1.45, .55, .30), (3.9, -.2, .7, .45)]):
        o = ball(f'rock{q}', TT(dx, dy, -.05), (r, r * .85, h), rk, 48); bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); dm = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new(f'rk{q}', 'VORONOI'); tx.noise_scale = .75; dm.texture = tx; dm.strength = .62; dm.mid_level = .35; dm.texture_coords = 'GLOBAL'; W.put('rocks', o)
    fo = mat('foamr', (.95, .98, 1), .8); it = []
    for _ in range(170): an = rnd.uniform(3.0, 6.4); rr = rnd.uniform(.97, 1.12); it.append((TT(.6 + math.cos(an) * 3.6 * rr, -.6 + math.sin(an) * 1.75 * rr, .06), (rnd.uniform(.04, .15), rnd.uniform(.04, .10), .025)))
    W.put('rocks', balls('rfoam', it, fo, 6, 8))
    # what the sea and the tower hide of the rocks is cut out of their picture
    hold = bpy.data.materials.new('hold'); hold.use_nodes = True; t = hold.node_tree; t.links.new(t.nodes.new('ShaderNodeHoldout').outputs[0], next(q for q in t.nodes if q.type == 'OUTPUT_MATERIAL').inputs[0])
    for o in (mesh('hsea', [tuple(TT(x, y, .045)) for x, y in ((-8, -6), (8, -6), (8, 6), (-8, 6))], [(0, 1, 2, 3)], hold, False), cyl('hbase', TT(0, 0, .40), 1.2, .5, hold, r2=1.06, seg=40, bevel=0), cyl('htow', TT(0, 0, .55 + H / 2), R0, H, hold, r2=R1, seg=40, bevel=0)):
        o.visible_shadow = o.visible_diffuse = o.visible_glossy = o.visible_transmission = False; W.put('rocks', o)

# ---- the beach hut ----
if want('hut') or want('ground'):
    p = zat(374, 606); K = 1.14; R_ = Matrix.Rotation(math.radians(-10), 4, 'Z'); M = Matrix.Translation(p) @ R_ @ Matrix.Scale(K, 4); h = []; aqua = mat('aqua', srgb('#46B9D6'), .6); yell = mat('yell', srgb('#FFC93A'), .55); coral = mat('coralr', srgb('#F2685E'), .6)
    h += [box('hfloor', (0, .42, .10), (1.16, 1.06, .07), plank, bevel=.015), box('hstep', (0, -.24, .045), (.56, .26, .07), plank, bevel=.015), box('hback', (0, .46, .74), (.92, .86, 1.22), WHITE, bevel=0)] + [cyl(f'hleg{q}', (sx * .48, sy, .03), .035, .18, beam, seg=10) for q, (sx, sy) in enumerate(((-1, .0), (1, .0), (-1, .86), (1, .86)))]
    for k in range(9): h.append(box(f'hst{k}', (-.448 + k * .112, .02, .74), (.108, .05, 1.22), aqua if k % 2 == 0 else WHITE, bevel=.008))
    for k in range(8): h.append(box(f'hsd{k}', (-.475, .08 + k * .108, .74), (.05, .104, 1.22), aqua if k % 2 else WHITE, bevel=.008))
    h.append(mesh('hgab', [(-.50, .0, 1.35), (.50, .0, 1.35), (0, .0, 1.80)], [(0, 1, 2)], WHITE, False))
    for sd in (-1, 1): h += [box(f'hroof{sd}', (sd * .335, .42, 1.565), (.82, 1.16, .055), coral, rot=(0, sd * .73, 0), bevel=.015), box(f'htrim{sd}', (sd * .335, -.165, 1.55), (.84, .03, .10), WHITE, rot=(0, sd * .73, 0), bevel=.012)]
    h += [ball('hh1', (-.045, -.035, 1.52), (.06, .02, .06), coral, 16), ball('hh2', (.045, -.035, 1.52), (.06, .02, .06), coral, 16), ball('hh3', (0, -.036, 1.468), (.075, .018, .07), coral, 16), box('hdoorway', (.10, -.012, .60), (.42, .03, .92), mat('dark', srgb('#3A2838'), .9), bevel=0), box('hfr', (.10, .0, .61), (.50, .035, 1.0), yell, bevel=.012)]
    # a towel and a mask on the wall, a surfboard leaning by it, a ball on the step
    h += [box('towel', (-.29, -.035, .82), (.20, .03, .46), mat('towel', srgb('#FF8FC0'), .95), bevel=.012), box('tw1', (-.29, -.052, .74), (.202, .01, .05), WHITE, bevel=0), box('tw2', (-.29, -.052, .88), (.202, .01, .05), WHITE, bevel=0), ball('peg', (-.29, -.05, 1.06), .02, beam, 10)]
    sb = ball('surf', (-.66, -.02, .74), (.155, .035, .74), mat('surf', srgb('#FFE08A'), .3, coat=.6), 40); sb.rotation_euler = (.06, .13, 0); ss = ball('surf2', (-.66, -.035, .74), (.05, .034, .70), mat('surf2', srgb('#F0588F'), .3, coat=.6), 30); ss.rotation_euler = (.06, .13, 0); h += [sb, ss]
    for o in h: o.matrix_world = M @ o.matrix_basis
    W.put('hut', *h)
    dr = [box('hdoor', (.10, -.045, .60), (.42, .035, .92), yell, bevel=.012)] + [box(f'hdl{k}', (.10 - .14 + k * .14, -.066, .60), (.006, .01, .88), mat('dlin', srgb('#D99A1E'), .6), bevel=0) for k in range(3)] + [cyl('hport', (.10, -.07, .84), .085, .03, WHITE, rot=(math.pi / 2, 0, 0), seg=30, bevel=.008), cyl('hport2', (.10, -.082, .84), .06, .03, mat('port', srgb('#8FD6F0'), .1, coat=.8) if not lit else mat('port', (1, .8, .5), .4, emit=((1, .62, .28), 6)), rot=(math.pi / 2, 0, 0), seg=30, bevel=0), ball('hknob', (.25, -.08, .58), .022, mat('brass', srgb('#C98E3A'), .3, metal=.8), 12)]
    for o in dr: o.matrix_world = M @ o.matrix_basis
    W.put('door', *dr)
    fl = [cyl('hpole', (0, -.10, 2.02), .012, .5, beam, seg=8, bevel=0)]; vs, fs = [], []
    for i in range(9): u = i / 8; vs += [(.012 + .26 * u, -.10 + .025 * math.sin(u * 6), 2.25 - .06 * u), (.012 + .26 * u, -.10 + .025 * math.sin(u * 6), 2.25 - .17 + .06 * u)]
    for i in range(8): fs.append((i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2))
    f2 = mesh('hflag', vs, fs, yell); so = f2.modifiers.new('s', 'SOLIDIFY'); so.thickness = .008
    for o in fl: o.matrix_world = M @ o.matrix_basis; W.put('hut', o)
    f2.matrix_world = M @ f2.matrix_basis; W.put('hutflag', f2)
    if lit:
        bs = bulbs('hb', [M @ Vector((sd * (.02 + .60 * k / 6), -.20, 1.80 - .535 * k / 6)) for sd in (-1, 1) for k in range(7)], .020, [(1, .66, .26), (1, .42, .52), (1, .76, .42)], 6, .09, .5); W.put('hut', *bs); lamp(M @ Vector((0, -.8, 1.3)), 13, (1, .62, .32), .25)

# ---- the sandcastle ----
if want('castle') or want('ground'):
    p = zat(36, 652); CS = mat('csand', srgb('#EFC98A'), .95); n = N(CS); g = n.noise(60, 3, .8); n.to('Base Color', n.mix(g, srgb('#D9A964'), srgb('#F8DDA6'))); n.bump(g, .6, .012); T = lambda x, y, zz: p + Vector((x, y, zz)); C = []
    def tw_(x, y, z0, r, h, r2=None, notch=7, g=C):   # a bucket of sand turned out, battlements on top
        r2 = r2 or r * .84; g.append(cyl('tw', T(x, y, z0 + h / 2), r, h, CS, r2=r2, seg=36, bevel=.014)); g.append(cyl('twl', T(x, y, z0 + h * .56), r * .945, .022, CS, seg=36, bevel=.009))
        for q in range(notch): an = q / notch * 6.2832 + .3; g.append(box('mer', T(x + math.cos(an) * r2 * .80, y + math.sin(an) * r2 * .80, z0 + h + .022), (r2 * .42, r2 * .42, .06), CS, rot=(0, 0, an), bevel=.010))
    mo = blob('cmound', [((0, 0, -.03), (.62, .46, .12)), ((-.3, -.12, -.04), (.34, .3, .10)), ((.32, -.1, -.04), (.34, .3, .10))], .045); mo.location = p; mo.data.materials.append(CS); C.append(mo)
    tw_(-.36, -.02, .04, .165, .42); tw_(.36, -.02, .04, .165, .42); tw_(0, .12, .06, .215, .62, notch=8); tw_(0, .12, .68, .125, .26, notch=6)
    C += [box('cwall', T(0, -.02, .19), (.62, .14, .30), CS, bevel=.02)] + [box(f'cm{q}', T(-.21 + q * .14, -.02, .365), (.07, .12, .06), CS, bevel=.010) for q in range(4)]
    dk = mat('cdark', srgb('#A8743A'), .95); shp = mat('pinksh', srgb('#FFA9C6'), .45); wh = mat('whsh', (.95, .94, .92), .5)
    C += [box('gate', T(0, -.092, .125), (.13, .02, .13), dk, bevel=.0), cyl('gatea', T(0, -.092, .19), .065, .02, dk, rot=(math.pi / 2, 0, 0), seg=24, bevel=0), box('keep', T(0, -.086, .50), (.055, .02, .09), dk, bevel=.01)] + [box(f'slit{sd}', T(sd * .36, -.172, .30), (.034, .03, .09), dk, bevel=.008) for sd in (-1, 1)]
    C += [ball(f'cs{q}', T(-.24 + q * .08 if q < 2 else .08 + q * .055, -.108, .26 + .02 * (q % 2)), (.026, .012, .026), shp if q % 2 else wh, 10) for q in range(5)] + [cyl('cpole', T(0, .12, 1.10), .009, .34, beam, seg=8, bevel=0)]
    W.put('castle', *C); vs, fs = [], []
    for i in range(9): u = i / 8; hh = .15 * (1 - u) + .008; y_ = .12 + .02 * math.sin(u * 6); vs += [tuple(T(.012 + .21 * u, y_, 1.19 + hh / 2)), tuple(T(.012 + .21 * u, y_, 1.19 - hh / 2))]
    for i in range(8): fs.append((i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2))
    f3 = mesh('cflag', vs, fs, mat('pinkf', srgb('#FF5FA2'), .7)); so = f3.modifiers.new('s', 'SOLIDIFY'); so.thickness = .007; W.put('cflag', f3)
    nt = []; tw_(.36, -.02, .50, .10, .26, notch=6, g=nt); nt.append(cyl('npole', T(.36, -.02, .92), .008, .24, beam, seg=8, bevel=0)); f4 = mesh('nflag', [tuple(T(.368, -.02, 1.04)), tuple(T(.368, -.02, .93)), tuple(T(.52, -.03, .985))], [(0, 1, 2)], mat('blu', srgb('#36B5E8'), .7), False); so = f4.modifiers.new('s', 'SOLIDIFY'); so.thickness = .007; W.put('newtower', *nt, f4)
    # the spade stuck in beside it, a red pail
    q0 = zat(98, 664); W.put('pail', tube('spst', [q0 + Vector((.02, 0, .10)), q0 + Vector((.07, .02, .42))], .017, mat('spw', srgb('#FFC93A'), .5)), box('spb', q0 + Vector((.012, 0, .07)), (.13, .025, .17), mat('spo', srgb('#FF7A2F'), .4), rot=(.12, .15, 0), bevel=.012), tube('sph', [q0 + Vector((.02, .02, .43)), q0 + Vector((.125, .02, .415))], .018, mat('spo2', srgb('#FF7A2F'), .4)))

# ---- a bottle with a letter, washed up in front ----
if want('bottle') or want('ground'):
    p = zat(350, 668) + Vector((0, 0, .062)); M = Matrix.Translation(p) @ Matrix.Rotation(.16, 4, 'Z') @ Matrix.Rotation(-.10, 4, 'Y'); prof = [(-.20, .0), (-.20, .055), (-.185, .068), (.02, .068), (.075, .050), (.10, .028), (.17, .026), (.175, .033), (.195, .033), (.197, .022)]; vs, fs = [], []; NB = 32
    for (x, r) in prof:
        for i in range(NB): vs.append((x, math.cos(i / NB * 6.2832) * r, math.sin(i / NB * 6.2832) * r))
    for j in range(len(prof) - 1):
        for i in range(NB): fs.append((j * NB + i, j * NB + (i + 1) % NB, (j + 1) * NB + (i + 1) % NB, (j + 1) * NB + i))
    gl = mat('bglass', srgb('#7FE0BE'), .06, coat=1.0, alpha=.42); bt = mesh('bot', vs, fs, gl); pap = mat('paper', srgb('#FFF1D0'), .9)
    o_ = [bt, cyl('cork', (.215, 0, 0), .025, .06, mat('cork', srgb('#C08A55'), .9, noise_amt=.4, noise_scale=40), rot=(0, math.pi / 2, 0), seg=18, bevel=.005), cyl('note', (-.07, 0, -.012), .034, .19, pap, rot=(0, math.pi / 2, 0), seg=24, bevel=.003), cyl('nband', (-.07, 0, -.012), .036, .025, mat('nb', srgb('#FF4F8B'), .7), rot=(0, math.pi / 2, 0), seg=24, bevel=0), ball('shine', (-.09, -.035, .058), (.085, .006, .006), mat('shine', (1, 1, 1), .3, emit=((1, 1, 1), 1.0)), 12)]
    for o in o_: o.matrix_world = M @ o.matrix_basis
    W.put('bottle', *o_); ww = leaf_mat('weed', srgb('#4E8F3F')); wd = [leaf_mesh(f'wl{q}', ww, .3, 1, .4) for q in range(2)]
    W.put('weed', *scatter('weeds', wd, [(p + Vector((-.24 + rnd.gauss(0, .07), .03 + rnd.gauss(0, .03), -.05)), rnd.uniform(.10, .22), (rnd.uniform(.1, 1.1), rnd.uniform(-.4, .4), rnd.random() * 6.28), rnd.randrange(2)) for _ in range(26)]))
    star_fish(W, 'weed', zat(402, 652) + Vector((0, 0, .03)), .085, .9)
if want('sail'):   # a small sailing boat far off
    c = W.G(236, 411.5); hl = blob('shull', [((q * .5, 0, .15 + .05 * abs(q)), (.75, .42, .28)) for q in (-2, -1, 0, 1, 2)], .12); hl.location = c; hl.scale = (4.2,) * 3; hl.data.materials.append(WHITE); sc_ = 4.2; T = lambda *q: c + Vector(q) * sc_
    W.put('sail', hl, cyl('smast', T(0, 0, 1.9), .05 * sc_, 3.4 * sc_, beam, seg=8, bevel=0), mesh('ssail', [tuple(T(.08, 0, .55)), tuple(T(1.25, 0, .6)), tuple(T(.08, 0, 3.55))], [(0, 1, 2)], WHITE, False), mesh('ssail2', [tuple(T(-.08, 0, .55)), tuple(T(-1.0, 0, .6)), tuple(T(-.08, 0, 3.1))], [(0, 1, 2)], mat('pinks', srgb('#FF7AB8'), .7), False))
if want('bird0'): gull(W, 'bird0', W.at(112, 330, 14), .82, LIGHT, .62)
if want('bird1'): gull(W, 'bird1', W.at(212, 306, 14), .56, LIGHT, .3)
for k, (x, y, sz, sd) in enumerate([(120, 196, .8, 11), (236, 262, .55, 8), (-96, 110, 1.0, 5), (500, 128, 1.05, 11)]):
    if want(f'cloud{k}'): W.put(f'cloud{k}', cloud(f'cloud{k}', W.at(x, y, 14), sz * 1.5, sd))
if want('near'):
    gm = [mat(f'ng{i}', srgb(c), .6) for i, c in enumerate(['#8FAE4F', '#B7C46A', '#6F9444'])]; pr = [tuft_mesh(f'nt{i}', gm, 34, .12, (.30, .62), .012, 60 + i) for i in range(3)]; pl = []
    for cx in (-184, -150, -80, 490, 548, 590):
        for _ in range(9): pl.append((W.G(cx + rnd.gauss(0, 15), rnd.uniform(782, 812)), rnd.uniform(.6, 1.05), (0, 0, rnd.random() * 6.28), rnd.randrange(3)))
    W.put('near', *scatter('neargrass', pr, pl))
W.casts = {'ground': ['deck', 'post', 'buoy', 'tower', 'lantern', 'rocks', 'hut', 'door', 'castle', 'bottle', 'far', 'gull'], 'deck': ['post'], 'hut': ['door'], 'tower': ['lantern'], 'rocks': ['tower']}
W.render(OUT, ONLY, SPP)
