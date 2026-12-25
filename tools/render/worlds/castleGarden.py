# The stone garden inside the castle's walls: raked white gravel flowing round mossy rocks and Lucky's flat stone, a koi
# pond with stepping stones, a stone lantern, a bamboo deer-scarer, a weeping cherry; the keep looks over the wall.
#   day | dusk | night.  The koi, the bamboo tube, the light in the lantern are pieces of their own (js/zones/loc-castleGarden.js)
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from castle import *

def main():
    OUT, LIGHT, PX, SPP, ONLY = args(); W = World(PX, LIGHT); want = lambda *n: not ONLY or any(k in ONLY for k in n); rnd = random.Random(21); H = {'day': 0, 'dusk': 1, 'night': 2}[LIGHT]; night = H == 2
    sky_light(W, *[((1.0, .88, .82), (.46, .70, 1.0), .72), ((1.0, .52, .34), (.46, .38, .72), .8), ((.16, .20, .46), (.05, .08, .24), .9)][H])
    if not night: sun_from(W, *((58, 27, 4.7, (1.0, .84, .62)) if H == 0 else (66, 14, 4.0, (1.0, .52, .28)))); fill_from(W, -40, 40, .9, (1, .92, .88) if H == 0 else (1, .72, .62))
    G = W.G; moss_c = [srgb('#6E9A3A'), srgb('#4E7C2C'), srgb('#8AB24A')]
    # islands: what the gravel flows round: (middle, half width, half depth)
    SEAT = (G(200, 651), 1.16, .84); LAN = (G(66, 505), 1.7, 1.25); TREE = (G(372, 512), 1.9, 1.4); ROCKR = (G(300, 538), .62, .45); R3 = (G(456, 600), 1.05, .8); R4 = (G(-120, 700), .9, .7); FT = (G(366, 612), .80, .52)
    isl = [SEAT, LAN, TREE, ROCKR, R3, R4, FT]
    # the pond's edge: a soft bean on the ground
    PC, PA, PB = G(24, 575) + Vector((0, .1, 0)), 1.62, 2.75
    def pond(x, y):    # below 1: in the water
        dx, dy = (x - PC.x) / PA, (y - PC.y) / PB; a = math.atan2(dy, dx); return (dx * dx + dy * dy) ** .5 / (1 + .10 * math.sin(a * 2 + .6) + .06 * math.sin(a * 3 + 2))
    if want('ground'):
        # the gravel: a grid even on the screen, ripples as real relief
        nx, ny = 560, 520; sx = np.linspace(-240, 640, nx + 1); sy = 431.5 + (800 - 431.5) * np.linspace(0, 1, ny + 1) ** 1.25; X, Y = np.meshgrid(sx, sy[::-1]); D = W.H * W.k / (Y - W.h); gx = (X - 200) * D / W.k; gy = D - W.D
        dist = np.full(gx.shape, 9.0)
        for c, a, b in isl: q = np.sqrt(((gx - c.x) / a) ** 2 + ((gy - c.y) / b) ** 2); dist = np.minimum(dist, (q - 1) * (a + b) / 2)
        an = np.arctan2((gy - PC.y) / PB, (gx - PC.x) / PA); pq = np.sqrt(((gx - PC.x) / PA) ** 2 + ((gy - PC.y) / PB) ** 2) / (1 + .10 * np.sin(an * 2 + .6) + .06 * np.sin(an * 3 + 2)); dist = np.minimum(dist, (pq - 1.13) * 2.0)
        lam = .235; ring = np.sin(6.2832 * dist / lam); line_ = np.sin(6.2832 * (gy + .10 * np.sin(gx * 1.1) + .05 * np.sin(gx * 2.3 + 1)) / lam); t = np.clip((dist - lam * 4.2) / .05, 0, 1); wv = ring * (1 - t) + line_ * t; amp = .040 * np.clip((24 - D) / 12, 0, 1)
        gz = wv * amp; gz = np.where(dist < 0, 0, gz); gz = np.where(pq < 1.03, -.75, gz); c1, c2 = np.array(srgb('#DDD0BE')), np.array(srgb('#A08F7C')); mixv = np.clip(.62 + .38 * wv, 0, 1)[..., None]; col = c1 * mixv + c2 * (1 - mixv)
        vs = np.stack([gx, gy, gz], -1).reshape(-1, 3).tolist(); i, j = np.meshgrid(np.arange(nx), np.arange(ny)); q = (j * (nx + 1) + i).ravel(); fs = np.stack([q, q + 1, q + nx + 2, q + nx + 1], -1).tolist()
        g = painted('gravel', vs, fs, col.reshape(-1, 3).tolist(), .95); t_ = g.data.materials[0].node_tree; n = t_.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 90; bp = t_.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .01; co = t_.nodes.new('ShaderNodeTexCoord'); t_.links.new(co.outputs['Object'], n.inputs['Vector']); t_.links.new(n.outputs[0], bp.inputs['Height']); t_.links.new(bp.outputs[0], t_.nodes['Principled BSDF'].inputs['Normal']); W.put('ground', g)
        # mossy islands, grown over with tiny leaves
        mm = petal_mat('moss', moss_c, .15, .02, .9); base_m = mat('mossb', srgb('#4E7A2C'), .95); pl = []
        def island(c, a, b, h, n):
            o = ball('isl', c + Vector((0, 0, -.02)), (a * .97, b * .97, h), base_m, 40); W.put('ground', o)
            for _ in range(n):
                an = rnd.random() * 6.2832; r = rnd.random() ** .5 * .99; p = c + Vector((math.cos(an) * r * a, math.sin(an) * r * b, h * (1 - r * r) ** .5 - .02)); pl.append((p, rnd.uniform(.035, .07), (rnd.uniform(-.2, 1.1), rnd.uniform(-.5, .5), rnd.random() * 6.28), 0))
        island(LAN[0], LAN[1], LAN[2], .20, 5200); island(TREE[0], TREE[1], TREE[2], .26, 6200); island(R3[0], R3[1], R3[2], .16, 2600); island(R4[0], R4[1], R4[2], .14, 2000)
        W.put('ground', *scatter('moss', [leaf_mesh('mo', mm, .6, 1, .3)], pl))
        # rocks: rough, with moss on their tops
        def rock(name, p, sx_, sy_, sz, seed, lean=0.0, moss_=.35):
            r2 = random.Random(seed); o = ball(name, (0, 0, 0), 1, None, 56); k0 = r2.random() * 20; cl = []
            for v in o.data.vertices:
                c = v.co.copy(); f = 1 + .34 * noise.noise(c * .9 + Vector((k0, 0, 0))) + .16 * noise.noise(c * 2.3 + Vector((0, k0, 0))) + .05 * noise.noise(c * 7 + Vector((0, 0, k0))); c *= f; c = Vector((c.x * sx_, c.y * sy_, max(-.25, c.z) * sz)); c.x += lean * c.z; v.co = c
            o.data.update()
            for v in o.data.vertices: m_ = sstep(.45, .75, v.normal.z + .5 * noise.noise(v.co * 3 + Vector((k0, 1, 2)))) * sstep(sz * (1 - moss_ * 1.6), sz * .95, v.co.z); g_ = .5 + .8 * noise.noise(v.co * 5 + Vector((k0, 5, 1))); cl.append(mix(mix(srgb('#6F6A72'), srgb('#A39C9C'), g_), srgb('#6C933C'), m_))
            a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
            for i_, c in enumerate(cl): a.data[i_].color = (*c, 1)
            if 'rockm' not in bpy.data.materials:
                m = mat('rockm', (1, 1, 1), .9); t2 = m.node_tree; nn = t2.nodes.new('ShaderNodeVertexColor'); nn.layer_name = 'Col'; t2.links.new(nn.outputs[0], t2.nodes['Principled BSDF'].inputs['Base Color']); nz = t2.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 9; nz.inputs['Detail'].default_value = 8; b2 = t2.nodes.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = .5; b2.inputs['Distance'].default_value = .04; t2.links.new(nz.outputs[0], b2.inputs['Height']); t2.links.new(b2.outputs[0], t2.nodes['Principled BSDF'].inputs['Normal'])
            o.data.materials.append(bpy.data.materials['rockm']); o.location = p; W.put('ground', o)
        rock('rk1', ROCKR[0], .62, .46, .62, 3, .1); rock('rk2', TREE[0] + Vector((-1.35, -.55, .05)), .50, .42, .62, 5); rock('rk3', R3[0] + Vector((-.1, 0, .05)), .62, .5, 1.15, 8, .12); rock('rk4', R3[0] + Vector((.62, -.2, .05)), .42, .36, .5, 9); rock('rk5', LAN[0] + Vector((1.15, -.2, .08)), .45, .38, .55, 11); rock('rk6', LAN[0] + Vector((-1.2, .3, .08)), .6, .45, .9, 12); rock('rk7', R4[0] + Vector((0, 0, .03)), .6, .5, .7, 14)
        # the pond: water, a deep green bed, a ring of stones
        W.put('ground', mesh('water', [(PC.x + math.cos(k / 72 * 6.2832) * PA * 1.12, PC.y + math.sin(k / 72 * 6.2832) * PB * 1.12, -.14) for k in range(72)], [tuple(range(72))], water_mat('pondw', [srgb('#3F9AA6'), srgb('#5E7A9A'), srgb('#1B3560')][H], .04, .06, (1.6, 1.6, 1)), False))
        for k in range(30):
            an = k / 30 * 6.2832 + rnd.uniform(-.05, .05); e = 1.04 * (1 + .10 * math.sin(an * 2 + .6) + .06 * math.sin(an * 3 + 2)); s = rnd.uniform(.20, .33); rock(f'ed{k}', PC + Vector((math.cos(an) * PA * e, math.sin(an) * PB * e, -.05)), s * 1.15, s, s * .72, 30 + k, 0, .2)
        # reeds and irises at its far side
        ir = [mat('irl', srgb('#5E943C'), .5)]; pr = [tuft_mesh(f'ir{k}', ir, 15, .09, (.35, .75), .016, 80 + k) for k in range(2)]; sp = [(PC + Vector((math.cos(a_) * PA * 1.12, math.sin(a_) * PB * 1.10, 0)), rnd.uniform(.8, 1.15), (0, 0, rnd.random() * 6), rnd.randrange(2)) for a_ in [1.9 + rnd.uniform(-.35, .35) for _ in range(6)] + [2.75 + rnd.uniform(-.25, .25) for _ in range(5)]]; W.put('ground', *scatter('iris', pr, sp)); fl = daisy_mesh('irf', '#7C5CD6', '#F6D24A', 5, .42)
        W.put('ground', *scatter('irisf', [fl], [(p + Vector((rnd.uniform(-.12, .12), -.08, .62 * s_ + rnd.uniform(-.1, .1))), .11, (.9, rnd.uniform(-.3, .3), rnd.random()), 0) for p, s_, _, _ in sp for _ in range(2)]))
        # the wall of the garden: white, on a stone foot, under a little tiled roof
        yW = 22.0; pw = mat('wallw', srgb('#FFF7EC'), .9, noise_amt=.07, noise_scale=.8, emit=((1, .95, .9), [.08, .06, 0][H])); tl = mat('wtile', srgb('#5E6A80'), .42, noise_amt=.25, noise_scale=2, color2=srgb('#454F66')); bm = wood('wbeam', srgb('#6B4030'), srgb('#4A2C24'), 'X', .6)
        W.put('ground', box('wall', (0, yW, 1.55), (60, .5, 2.5), pw, bevel=.02), box('foot', (0, yW - .08, .22), (60, .75, .5), stones_mat('wst', srgb('#A8A1A2'), srgb('#7F7A84'), 1.5), bevel=.04), box('wb', (0, yW - .27, 2.5), (60, .1, .14), bm, bevel=.01), *[box(f'wp{x}', (x, yW - .27, 1.5), (.18, .1, 2.0), bm, bevel=.01) for x in range(-27, 30, 6)])
        rs = [([Vector((x * .34, yW - .95, 2.72)), Vector((x * .34, yW - .5, 2.95)), Vector((x * .34, yW, 3.32))], .085) for x in range(-85, 86)]; W.put('ground', tubes('wribs', rs, tl, 1), mesh('wroof', [(-30, yW - .95, 2.66), (30, yW - .95, 2.66), (30, yW, 3.26), (-30, yW, 3.26), (-30, yW - .95, 2.58), (30, yW - .95, 2.58)], [(0, 1, 2, 3), (4, 5, 1, 0)], tl, False), cyl('wrid', (0, yW, 3.38), .16, 60, tl, rot=(0, 1.5708, 0)), *[ball(f'we{x}', (x * .34, yW - .97, 2.72), (.09, .03, .09), tl, 10) for x in range(-85, 86, 1)])
        # clipped azaleas along it
        az = [leaf_mesh(f'az{i}', petal_mat(f'azm{i}', [srgb(c) for c in cs], .2, [.04, .03, .008][H]), .7, 1, .2) for i, cs in enumerate([('#3F7A34', '#5E9A40', '#7DB354'), ('#E85A92', '#FF86B0', '#FFB0CC')])]; pl = []
        for x, d, r, k in ((-150, 25.5, 1.5, 0), (-84, 25, 1.2, 1), (-18, 26.2, 1.35, 0), (132, 26, 1.15, 0), (176, 25.6, .9, 1), (232, 26, 1.25, 0), (285, 25.4, .95, 1), (462, 25.6, 1.3, 0), (520, 25, 1.4, 1), (585, 25.6, 1.5, 0)):
            c = Vector(((x - 200) * d / W.k, d - W.D, 0)); W.put('ground', ball('core', c + Vector((0, 0, .1)), (r * .9, r * .8, r * .72), mat('core', srgb('#35602C') if k == 0 else srgb('#B8486F'), 1), 16))
            for _ in range(int(900 * r)): v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), abs(rnd.gauss(0, .8)))).normalized(); q_ = (v + Vector((0, 0, .5))).to_track_quat('Y', 'Z').to_euler(); q_.x += rnd.uniform(-.6, .6); pl.append((c + Vector((v.x * r, v.y * r * .9, v.z * r * .8)) * rnd.uniform(.9, 1.04), rnd.uniform(.12, .2), q_, k if rnd.random() < .85 else 0))
        W.put('ground', *scatter('azalea', az, pl))
        # Lucky's flat stone
        st = mat('seat', srgb('#9C9498'), .85, noise_amt=.35, noise_scale=5, color2=srgb('#7F7880')); N = 56; ring_ = [1 + .07 * noise.noise(Vector((math.cos(i_ / N * 6.283) * 1.6, math.sin(i_ / N * 6.283) * 1.6, 4))) for i_ in range(N)]; vs = []
        for zz, kk in ((-.1, 1.0), (.10, 1.0), (.15, .965), (.17, .90)): vs += [(math.cos(i_ / N * 6.283) * SEAT[1] * ring_[i_] * kk, math.sin(i_ / N * 6.283) * SEAT[2] * ring_[i_] * kk, zz) for i_ in range(N)]
        fs = [(q_ * N + i_, q_ * N + (i_ + 1) % N, (q_ + 1) * N + (i_ + 1) % N, (q_ + 1) * N + i_) for q_ in range(3) for i_ in range(N)] + [tuple(3 * N + i_ for i_ in range(N))]; o = mesh('seat', vs, fs, st); o.location = SEAT[0]; W.put('ground', o)
        pm = petal_mat('fallp', PINKS, .3, .06); W.put('ground', *petals_on('fallen', [G(rnd.gauss(400, 80), rnd.uniform(500, 740), .04) for _ in range(150)] + [G(rnd.uniform(-190, 590), rnd.uniform(520, 770), .04) for _ in range(60)], pm, .055))
    if want('steps'):
        st = mat('stp', srgb('#9A9398'), .85, noise_amt=.3, noise_scale=6)
        for k, (x, y, a, b) in enumerate([(-28, 552, .46, .36), (18, 588, .44, .33), (64, 622, .44, .32)]): c = G(x, y); W.put('steps', lathe(f'sp{k}', [(0, .06), (.86, .06), (.97, .02), (1.0, -.04), (.98, -.3)], st, 40, c)); W.groups['steps'][-1].scale = (a, b, 1)
    # koi from above in the water: white, orange and gold.  A slim body with a bend in it, a flowing tail; the whole fish
    # leans to the camera, which looks along the water: so its back and its tail are seen
    def koi(group, c, turn, col, spot, s, bend=.05, lean=.62):
        B = lambda x: bend * math.sin(x * 5.2)
        body = blob('kb', [((x, B(x), 0), (rx, ry, rz)) for x, rx, ry, rz in ((.30, .13, .078, .07), (.16, .17, .098, .088), (-.02, .19, .094, .085), (-.20, .17, .068, .064), (-.36, .13, .040, .044), (-.47, .08, .026, .032))], res=.018); a = body.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for i_, v in enumerate(body.data.vertices): t = sstep(.0, .06, noise.noise(Vector((v.co.x * 5 + s * 9, v.co.y * 5, 1))) + .05); a.data[i_].color = (*mix(col, spot, t), 1)
        m = mat('koim', (1, 1, 1), .25, coat=.7); t2 = m.node_tree; nn = t2.nodes.new('ShaderNodeVertexColor'); nn.layer_name = 'Col'; t2.links.new(nn.outputs[0], t2.nodes['Principled BSDF'].inputs['Base Color']); body.data.materials.append(m)
        fm = petal_mat('fin', [mix(col, (1, 1, 1), .25), mix(col, (1, 1, 1), .6)], .5, .05)
        def fin(root, way, ln, wd, n=9):
            # a rounded fan from its root
            v = [(root[0], root[1], 0)]; ang0 = math.atan2(way[1], way[0])
            for q in range(n): u = q / (n - 1) * 2 - 1; r = ln * (1 - .16 * u * u + .03 * math.cos(q * 2.6)); v.append((root[0] + math.cos(ang0 + u * wd) * r, root[1] + math.sin(ang0 + u * wd) * r, .012 * math.cos(q * 2.2)))
            o = mesh('f', v, [(0, q, q + 1) for q in range(1, n)], fm); return o
        fins = [fin((-.46, B(-.46)), (-1, .42), .27, .34), fin((-.46, B(-.46)), (-1, -.42), .27, .34), fin((.16, B(.16) + .07), (-.55, 1), .19, .42), fin((.16, B(.16) - .07), (-.55, -1), .19, .42), fin((-.14, B(-.14) + .05), (-.9, .7), .10, .4), fin((-.14, B(-.14) - .05), (-.9, -.7), .10, .4)]
        eyes = [ball('ke', (.35, B(.35) + y, .052), .018, mat('keye', (.01, .01, .01), .1), 10) for y in (.062, -.062)]
        e = link(bpy.data.objects.new('k', None)); e.location = c; e.rotation_euler = (Matrix.Rotation(lean, 4, 'X') @ Matrix.Rotation(turn, 4, 'Z')).to_euler(); e.scale = (s, s, s)
        for o in [body, *fins, *eyes]: o.parent = e; W.put(group, o)
    O_, WH_, RD, GO = srgb('#FF7A1E'), (.95, .94, .92), srgb('#E23A22'), srgb('#FFBE2E')
    for nm, x, y, a, c1, c2, s in (('koi0', 42, 543, -.35, O_, WH_, 1.2), ('koi1', 66, 572, 2.85, WH_, RD, 1.1), ('koi2', 4, 590, .3, GO, WH_, 1.0)):
        if want(nm): koi(nm, G(x, y) + Vector((0, 0, -.10)), a, c1, c2, s)
    if want('koij'): e0 = G(56, 566); koi('koij', e0 + Vector((0, 0, .3)), 0, O_, WH_, 1.2); W.groups['koij'][0].parent.rotation_euler = (1.0, -.25, .1)

    # ---- the stone lantern ----
    LB = LAN[0] + Vector((-.05, -.35, .16)); gr = mat('granite', srgb('#A8A2A4'), .9, noise_amt=.3, noise_scale=14, color2=srgb('#7E787E')); L = lambda z, x=0, y=0: LB + Vector((x, y, z))
    lit = mat('llight', (1, .8, .5), .6, emit=((1, .58, .24), [3, 5, 7][H]))
    if want('lantern'):
        six = lambda nm, z, h, r, r2=None, m=gr, b=.03: W.put('lantern', cyl(nm, L(z + h / 2), r, h, m, r2=r2, seg=6, bevel=b, rot=(0, 0, .5236)))
        six('l1', 0, .22, .58, .50); W.put('lantern', lathe('post', [(0, .2), (.30, .2), (.32, .28), (.21, .36), (.19, .75), (.235, .80), (.235, .86), (.19, .91), (.20, 1.28), (.30, 1.36), (0, 1.36)], gr, 40, L(0))); six('l3', 1.34, .22, .34, .56)
        # the fire box: open in front
        for a in range(6): an = a * 1.0472; W.put('lantern', box(f'fp{a}', L(1.80, math.cos(an) * .36, math.sin(an) * .36), (.11, .11, .52), gr, (0, 0, an), .015))
        six('l4', 1.55, .07, .44); six('l5', 2.02, .08, .44)
        if H: W.put('lantern', ball('flame', L(1.78), (.24, .24, .2), lit, 20))
        else: W.put('lantern', box('dk', L(1.8, 0, .1), (.5, .3, .5), mat('dk', srgb('#4A3E48'), 1), bevel=0))
        n = 6; vs, fs = [], []     # the roof: six sides that curl up at the corners
        for j in range(7):
            t = j / 6
            for k in range(48): an = k / 48 * 6.2832; c6 = math.cos(((an + .5236) % 1.0472) - .5236); r = (.86 * (1 - t) ** 1.25 + .10) / c6 * .92; vs.append((math.cos(an) * r, math.sin(an) * r, 2.10 + .52 * t ** .8 + .10 * (1 - t) ** 3 * ((1 / c6 - 1) / .155) ** 1.5))
        fs = [(j * 48 + k, j * 48 + (k + 1) % 48, (j + 1) * 48 + (k + 1) % 48, (j + 1) * 48 + k) for j in range(6) for k in range(48)] + [tuple(range(47, -1, -1))]; o = mesh('lroof', vs, fs, gr); o.location = LB; W.put('lantern', o); W.put('lantern', lathe('jewel', [(0, 0), (.13, .0), (.15, .06), (.10, .10), (.13, .16), (.14, .23), (.09, .31), (.0, .40)], gr, 32, L(2.62)))
        mp = petal_mat('lmoss', moss_c, .15, .02, .9); W.put('lantern', *scatter('lm', [leaf_mesh('lml', mp, .6, 1, .3)], [(L(2.16 + .42 * (1 - r) ** 1.0 + .02, math.cos(a) * r * .8, math.sin(a) * r * .8), rnd.uniform(.03, .06), (rnd.uniform(0, 1), rnd.uniform(-.4, .4), rnd.random() * 6.28), 0) for a, r in [(rnd.gauss(3.6, .5), rnd.uniform(.25, .95)) for _ in range(260)]]))
    if want('llight'): W.put('llight', box('ll', L(1.79, 0, -.1), (.42, .3, .40), lit, bevel=.04))
    if H: l = bpy.data.lights.new('lanl', 'POINT'); l.energy = 30 if H == 1 else 90; l.color = (1, .58, .26); l.shadow_soft_size = .2; o = link(bpy.data.objects.new('lanl', l)); o.location = L(1.7, 0, -.9)

    # ---- the deer-scarer ----
    bam = mat('bam', srgb('#7FB04A'), .35, coat=.4, noise_amt=.3, noise_scale=3, color2=srgb('#5C8E36')); bamd = mat('bamd', srgb('#4E7A30'), .4, coat=.3); FB = G(366, 616); d = FB.y + W.D; F = lambda x, y, dy=0.0: W.at(x, y, d + dy); cut_ = mat('cut', srgb('#E6D9A8'), .7)
    def cane(nm, group, a, b, r, k=3):
        W.put(group, tubes(nm, [([a, (a + b) / 2, b], r)], bam, 5), tubes(nm + 'j', [([a + (b - a) * (i_ / k) - (b - a).normalized() * .012, a + (b - a) * (i_ / k) + (b - a).normalized() * .012], r * 1.12) for i_ in range(1, k)], bamd, 4))
    if want('fountain'):
        cane('p1', 'fountain', F(330, 622), F(330, 548), .042, 2); cane('p2', 'fountain', F(330, 622, .28), F(330, 548, .28), .042, 2); W.put('fountain', tubes('axle', [([F(330, 560, -.08), F(330, 560, .36)], .018)], bamd, 3)); cane('p3', 'fountain', F(392, 622, .35), F(392, 494, .35), .06, 3); cane('p4', 'fountain', F(400, 500, .3), F(366, 514, .1), .036, 1)
        rk = mat('bas', srgb('#8E878C'), .9, noise_amt=.35, noise_scale=7, color2=srgb('#69636C')); c = G(368, 618); W.put('fountain', lathe('basin', [(0, .10), (.27, .16), (.30, .33), (.36, .37), (.44, .35), (.50, .2), (.50, .0), (.46, -.05)], rk, 44, c), lathe('bw', [(0, .31), (.30, .31)], water_mat('bwm', [srgb('#6FC4D6'), srgb('#7F8AB0'), srgb('#24406E')][H], .04, .08, (4, 4, 1)), 40, c), ball('knk', G(312, 618) + Vector((0, 0, .05)), (.20, .16, .16), rk, 24))
        fr = petal_mat('fern', [srgb('#4E8A34'), srgb('#7DB34C')], .35, .02); W.put('fountain', *scatter('fern', [leaf_mesh('fe', fr, .16, 1, .5)], [(G(398, 622) + Vector((rnd.uniform(-.14, .14), rnd.uniform(-.1, .1), 0)), rnd.uniform(.3, .5), (rnd.uniform(.5, 1.2), 0, rnd.uniform(-1.8, 1.8)), 0) for _ in range(26)]))
    if want('tube'):
        a, b = F(292, 560, .14), F(368, 560, .14); cane('tb', 'tube', a, b, .066, 3); W.put('tube', cyl('mouth', b + Vector((.004, 0, 0)), .055, .012, mat('hol', srgb('#3A4A22'), .9), rot=(0, 1.5708, 0), seg=24, bevel=0), cyl('rim', b, .066, .02, cut_, rot=(0, 1.5708, 0), seg=24, bevel=0))

    # ---- the weeping cherry ----
    TB = TREE[0] + Vector((.15, .1, .18)); DT = TB.y + W.D; A = lambda x, y, dd=0: W.at(x, y, DT + dd); bark = mat('bark', srgb('#74544A'), .9, noise_amt=.5, noise_scale=7, color2=srgb('#48332F'))
    if want('trunk'): W.put('trunk', tubes('tk', [([TB - Vector((0, 0, .1)), A(366, 452), A(380, 400), A(374, 340)], [.40, .27, .22, .19]), ([TB + Vector((-.1, -.1, -.1)), TB + Vector((-.5, -.3, -.06))], [.2, .03]), ([TB + Vector((.1, -.1, -.1)), TB + Vector((.55, -.3, -.06))], [.2, .03])], bark, 5))
    if want('crown'):
        bg = [([A(378, 392), A(374, 330), A(362, 250), A(350, 190)], .19, .06), ([A(376, 350), A(330, 270, -.4), A(270, 216, -.8), A(214, 206, -1.0)], .13, .03), ([A(374, 330), A(420, 240, -.3), A(480, 190, -.6), A(548, 190, -.8)], .13, .03), ([A(364, 262), A(320, 186, .4), A(286, 150, .6), A(236, 146, .7)], .09, .025), ([A(360, 250), A(396, 170, .4), A(446, 130, .5), A(500, 140, .5)], .09, .025), ([A(376, 360), A(410, 300, -.8), A(452, 270, -1.3), A(500, 280, -1.5)], .1, .025), ([A(378, 372), A(346, 318, -.9), A(312, 290, -1.4), A(282, 292, -1.6)], .09, .02), ([A(352, 200), A(340, 140), A(350, 100)], .06, .02)]
        pm = petal_mat('weep', PINKS, .45, [.12, .08, .03][H]); runs, pl = [], []; rr = random.Random(4)
        for pts, r0, r1 in bg:
            ln = bez(pts); m_ = len(ln); runs.append((ln, [r0 + (r1 - r0) * (i_ / (m_ - 1)) ** .75 for i_ in range(m_)]))
            for _ in range(int(ln_ := sum((q_ - p_).length for p_, q_ in zip(ln, ln[1:])) * 34)): i_ = min(m_ - 1, int((.30 + .70 * rr.random()) * m_)); pl.append((ln[i_] + Vector((rr.gauss(0, .24), rr.gauss(0, .24), rr.gauss(.05, .20))), rr.uniform(.12, .20), (rr.random() * 6, rr.random() * 6, rr.random() * 6), rr.randrange(4)))
            for _ in range(26):
                t = .22 + .78 * rr.random(); b = ln[min(m_ - 1, int(t * (m_ - 1)))]; out = Vector((rr.uniform(-.55, .55), rr.uniform(-.7, .5), rr.uniform(.05, .3))); l = rr.uniform(1.2, 4.4) * (.75 + .4 * t); e = b + out; strand = bez([b, e, e + Vector((out.x * .25, 0, -l * .5)), e + Vector((out.x * .15 + rr.uniform(-.08, .08), 0, -l))], 8); strand = [p for p in strand if p.z > .75]; 
                if len(strand) < 4: continue
                runs.append((strand, [.022 * (1 - .75 * i_ / len(strand)) for i_ in range(len(strand))])); n_ = int(sum((q_ - p).length for p, q_ in zip(strand, strand[1:])) * 11)
                for q_ in range(n_): f = (q_ + rr.random()) / n_; i_ = min(len(strand) - 2, int(f * (len(strand) - 1))); p = strand[i_] + (strand[i_ + 1] - strand[i_]) * rr.random(); pl.append((p + Vector((rr.gauss(0, .055), rr.gauss(0, .055), rr.gauss(0, .03))), rr.uniform(.075, .15) * (1.25 - .5 * f), (rr.random() * 6, rr.random() * 6, rr.random() * 6), rr.randrange(4)))
        W.put('crown', tubes('wd', runs, bark, 2), *scatter('wp', [blossoms(f'wb{k}', pm, 9, .52, 90 + k) for k in range(4)], pl))
    if H == 2: l = bpy.data.lights.new('up', 'AREA'); l.energy = 700; l.color = (1.0, .66, .52); l.size = 2.5; o = link(bpy.data.objects.new('up', l)); o.location = A(318, 505, -3.5); o.rotation_euler = (A(370, 240) - o.location).to_track_quat('-Z', 'Y').to_euler()

    if want('far'):
        a, b = [('#8AA4D8', '#E2E4F2'), ('#8E78B4', '#F2B6A6'), ('#38406E', '#565E94')][H], [('#8FB0A0', '#DDE4DC'), ('#8E7296', '#E2A090'), ('#2A3560', '#3E4A7E')][H]
        for i, (cs, d_, hh, k) in enumerate([(a, 300, 70, 2.6), (b, 170, 22, 3.4)]): hf = d_ * .78 + 10; W.put('far', hills(f'hill{i}', d_, lambda x: hh * (.6 + .6 * noise.noise(Vector((x / hf * k + i * 5.1 + 7, i * 3.3, 1))) + .08 * noise.noise(Vector((x / hf * k * 7, i, 4)))), srgb(cs[0]), srgb(cs[1]), hf, [.3, .22, .14][H], rough_=.3, seed=i + 2))
        c = Vector(((150 - 200) * 84 / W.k, 78, 1.0)); keep(W, 'far', c, -26, 1.02, [0, 2.5, 6][H])
        # pines behind the wall, flat dark clouds of needles
        nd = petal_mat('needle', [srgb(c_) for c_ in ('#2F6038', '#3F7A42', '#5E9450')], .1, [.03, .03, .008][H]); pr = [blossoms('nb', nd, 14, .5, 77)]; bk = mat('pbark', srgb('#6E4A3A'), .9, noise_amt=.4, noise_scale=6); pl, tr = [], []
        for x, d_, s in ((20, 34, 1.0), (-120, 36, 1.25), (300, 38, .95), (470, 35, 1.2), (560, 38, 1.0)):
            f = Vector(((x - 200) * d_ / W.k, d_ - W.D, 0)); sg = rnd.choice((-1, 1)); top = f + Vector((sg * .7, 0, 6.2)) * s; tr.append(([f, f + Vector((-sg * .5, 0, 2.2)) * s, f + Vector((sg * .5, 0, 4.2)) * s, top], [.3 * s, .24 * s, .16 * s, .05]))
            for px, pz, r in ((sg * .7, 6.3, 1.25), (-sg * 1.3, 5.2, 1.25), (sg * 2.0, 4.9, 1.35), (-sg * .3, 5.7, 1.0), (-sg * 1.9, 3.9, 1.1), (sg * 1.2, 3.8, 1.0)):
                c = f + Vector((px, rnd.uniform(-.4, .4), pz)) * s; tr.append(([f + Vector((px * .25, 0, pz - .7)) * s, c - Vector((0, 0, .15))], [.09 * s, .03]))
                for _ in range(170): v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized() * rnd.random() ** .35; pl.append((c + Vector((v.x * r, v.y * r * .8, abs(v.z) * r * .42)) * s, rnd.uniform(.17, .28) * s, (rnd.random() * 6, rnd.random() * 6, 0), 0))
        W.put('far', tubes('ptr', tr, bk, 3), *scatter('pine', pr, pl))
    for k, (x, y, sz, sd) in enumerate([(66, 70, 1.0, 3), (-120, 20, 1.0, 5), (330, -30, .85, 8), (530, 60, 1.0, 11)]):
        if want(f'cloud{k}'): W.put(f'cloud{k}', bright_cloud(f'cloud{k}', W.at(x, y, 14), sz * 1.5, sd, *[((1, .97, .97), 1.0), ((1, .66, .56), .5), ((.30, .34, .62), .02)][H]))
    W.casts = {'ground': ['lantern', 'trunk', 'crown', 'fountain', 'tube', 'steps', 'far'], 'fountain': ['tube', 'crown'], 'trunk': ['crown'], 'lantern': []}
    render(W, OUT, ONLY, SPP)
if __name__ == '__main__': main()
