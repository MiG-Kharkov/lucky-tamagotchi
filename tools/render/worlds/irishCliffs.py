# The cliffs over the Atlantic: a green cliff top with a thatched cottage, puffins on the edge, headlands going away into
# the haze with the surf at their feet, a stone circle on the first of them, a harp.  day | dusk | night
#   run.sh worlds/irishCliffs.py <out> <light> [px] [spp] [layers,…]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gardenPond import *
SEA = -17.0

# a headland: its foot's line in metres (seen from the sea, the far end first), how high its edge is, how it is coloured
def headland(name, line, top, rnd, haze, hc, seed, ns=300, nz=84, back=60):
    P = [Vector((x, y, 0)) for x, y in line]; pts = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for j in range(12): t = j / 12; pts.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    pts.append(P[-1]); ln = [0]
    for p, q in zip(pts[:-1], pts[1:]): ln.append(ln[-1] + (q - p).length)
    vs, cs, fs = [], [], []; W_ = ns + 1; layers = [srgb(c) for c in ('#8E8274', '#6D6257', '#A39684', '#7B7064', '#B0A390', '#5F554C')]; grass, grass2 = srgb('#7DB24C'), srgb('#5C9440')
    for j in range(nz + 1 + 10):
        for i in range(ns + 1):
            s = ln[-1] * i / ns; k = min(len(ln) - 2, int(np.searchsorted(ln, s, 'right')) - 1); f = (s - ln[k]) / max(1e-6, ln[k + 1] - ln[k]); p = pts[k].lerp(pts[k + 1], f); t = (pts[min(len(pts) - 1, k + 2)] - pts[max(0, k - 1)]).normalized(); n = Vector((-t.y, t.x, 0)); n = n if n.y < 0 or (abs(n.y) < .3 and n.x > 0) else -n
            h = top(s / ln[-1]) + noise.noise(Vector((s * .09, seed, 1))) * 1.6
            if j <= nz:
                u = j / nz; z = SEA - .5 + (h - SEA + .5) * u; zz = z + noise.noise(Vector((s * .03, z * .08, seed + 9))) * 1.6
                o = noise.noise(Vector((s * .13, z * .05, seed))) * 2.3 + noise.noise(Vector((s * .45, z * .16, seed + 3))) * 1.0 + noise.noise(Vector((s * .05, zz * 1.15, seed + 5))) * 1.25 + (1 - u) ** 1.5 * 2.6 - .25 * max(0, u - .9) * 10
                q = p + n * o; vs.append((q.x, q.y, z)); g = layers[int(abs(noise.noise(Vector((seed, 3.3, zz * .62)))) * 14) % 6]; g = mix(g, tuple(x * .72 for x in g), .5 + noise.noise(Vector((s * .26 + z * .17, z * .28 - s * .15, 7))) * .9)
                w = noise.noise(Vector((s * .20 + z * .12, z * .45 - s * .10, 11))) + (u - .80) * 2.2; c = mix(g, grass2, sstep(.12, .34, w)); c = mix(c, (.80, .79, .74), .55 * sstep(.34, .5, noise.noise(Vector((s * .45 + z * .2, z * 1.5 - s * .12, 21)))) * (1 if u < .8 else 0)); c = mix(c, (.10, .10, .09), .55 * sstep(.12, .0, u))
            else:
                b = (j - nz) / 10; q = p + Vector((-.45, .89, 0)) * (b ** 1.4 * back); vs.append((q.x, q.y, h + .3 + (b ** 1.1) * 1.2 + noise.noise(Vector((q.x * .08, q.y * .08, seed))) * 1.1 * min(1, b * 4))); c = mix(grass, grass2, .5 + noise.noise(Vector((q.x * .12, q.y * .12, 2))) * .9)
            cs.append(mix(c, hc, haze))
    for j in range(nz + 10):
        for i in range(ns): q = j * W_ + i; fs.append((q, q + 1, q + W_ + 1, q + W_))
    o = mesh(name, vs, fs, tint_mat(name, .95, .12, .5)); tint(o, cs); return o, pts
# broken white water along a headland's foot
def surf(name, pts, w, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; L = t.links.new; b.inputs['Base Color'].default_value = (.93, .97, 1, 1); b.inputs['Roughness'].default_value = .8
    at = N('ShaderNodeVertexColor'); at.layer_name = 'Col'; co = N('ShaderNodeTexCoord'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .55; n.inputs['Detail'].default_value = 7; n.inputs['Roughness'].default_value = .7; ad = N('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .72; r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .82; r.color_ramp.elements[1].position = 1.0
    L(co.outputs['Object'], n.inputs[0]); L(at.outputs[0], ad.inputs[0]); L(n.outputs[0], ad.inputs[2]); L(ad.outputs[0], r.inputs[0]); mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = strength; L(r.outputs[0], mu.inputs[0]); L(mu.outputs[0], b.inputs['Alpha'])
    vs, g, fs = [], [], []; R_ = 7
    for i, p in enumerate(pts):
        t_ = (pts[min(len(pts) - 1, i + 1)] - pts[max(0, i - 1)]).normalized(); n_ = Vector((-t_.y, t_.x, 0)); n_ = n_ if n_.y < 0 or (abs(n_.y) < .3 and n_.x > 0) else -n_
        for j in range(R_): q = p + n_ * (j / (R_ - 1) * w * (1 + .5 * noise.noise(Vector((i * .4, 0, 0)))) - 1.5); vs.append((q.x, q.y, SEA + .12)); g.append(1 - j / (R_ - 1))
    for i in range(len(pts) - 1):
        for j in range(R_ - 1): q = i * R_ + j; fs.append((q, q + R_, q + R_ + 1, q + 1))
    o = mesh(name, vs, fs, m); grey(o, g); return o
# a standing stone: a rough slab
def megalith(name, loc, w, h, d, m, seed, lean=0.0):
    o = blob(name, [((0, 0, h * .18), (w * .56, d * .56, h * .24)), ((w * .04, 0, h * .5), (w * .5, d * .5, h * .28)), ((-w * .03, 0, h * .80), (w * .40, d * .42, h * .20))], res=max(.012, h * .035)); o.location = loc; o.rotation_euler = (0, lean, seed * 1.3)
    q = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new(name, 'VORONOI'); tx.noise_scale = h * .28; tx.distance_metric = 'DISTANCE'; q.texture = tx; q.strength = h * .10; q.texture_coords = 'LOCAL'; o.data.materials.append(m); return o
# a puffin, facing left, 1 m tall before scaling
def puffin(name):
    ink, white = (.012, .012, .02), (.90, .89, .86); b = blob(name, [((.02, 0, .33), (.19, .17, .22)), ((.10, 0, .24), (.15, .13, .13)), ((-.01, 0, .52), (.145, .135, .14)), ((-.05, 0, .74), (.145, .135, .14))], res=.022)
    def col(c):
        x, y, z = c; back = x + .10 - abs(y) * .55 + (z - .35) * .12
        if z < .60: return mix(white, ink, sstep(.055, .085, back) if z < .52 else max(sstep(.055, .085, back), sstep(.53, .56, z)))
        if z < .635: return ink
        face = math.hypot((x + .10) / .125, (z - .735) / .095); return mix((.80, .79, .80), ink, max(sstep(.92, 1.05, face), sstep(.0, .03, .02 - abs(y) - (x + .19) * .9)))
    paint(b, col); b.data.materials.append(skin_mat(name)); out = [b]; bk = ball(f'{name}bk', (-.215, 0, .725), (.125, .040, .098), None, 40); paint(bk, lambda c: (.10, .15, .24) if c.x > -.215 else (1.0, .62, .05) if c.x > -.232 else (.93, .13, .02) if c.x < -.262 or c.x > -.250 else (1.0, .62, .05)); s = skin_mat(f'{name}bk'); s.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .35; bk.data.materials.append(s); out.append(bk)
    org = mat(f'{name}o', srgb('#F4731C'), .5); wing = mat(f'{name}w', (.02, .02, .03), .7)
    for sd in (-1, 1):
        out += [ball(f'{name}r{sd}', (-.115, sd * .112, .765), (.030, .016, .030), mat(f'{name}rr{sd}', srgb('#E0392B'), .5), 16), ball(f'{name}e{sd}', (-.122, sd * .119, .765), .020, mat(f'{name}ee{sd}', (.005, .005, .005), .08), 14)]
        w = blob(f'{name}wg{sd}', [((0, 0, 0), (.075, .035, .15)), ((.05, 0, -.12), (.05, .025, .10))], res=.02); w.data.materials.append(wing); w.location = (.075, sd * .155, .38); w.rotation_euler = (sd * -.12, -.22, 0); out.append(w)
        out += [cyl(f'{name}l{sd}', (-.01, sd * .075, .07), .02, .14, org, seg=10)]; ft = [(-.01, sd * .075, .018), (-.15, sd * .075 - .055, .012), (-.165, sd * .075, .016), (-.15, sd * .075 + .055, .012)]; out.append(mesh(f'{name}f{sd}', ft, [(0, 1, 2), (0, 2, 3)], org, False))
    t = blob(f'{name}t', [((.24, 0, .17), (.10, .06, .03))], res=.02); t.data.materials.append(wing); t.rotation_euler = (0, .1, 0); out.append(t); return out

def build():
    OUT, LIGHT, PX, SPP, ONLY = args(); W = World(PX, LIGHT, horizon=408.0); W.cam.data.clip_end = 9000; night, dusk = LIGHT == 'night', LIGHT == 'dusk'; rnd = random.Random(41); want = lambda *n: not ONLY or any(x in ONLY for x in n)
    mirror_sky(W, *{'day': ((.60, .82, .98), (.10, .34, .80)), 'dusk': ((1.0, .56, .34), (.24, .24, .55), ((262, 384), (4.5, 2.3, .8), .02)), 'night': ((.10, .15, .38), (.015, .025, .10), ((296, 44), (1.6, 1.8, 2.2), .02))}[LIGHT], earth=(.05, .16, .22))
    hc = {'day': srgb('#BBD6E6'), 'dusk': srgb('#D9A2A0'), 'night': srgb('#2C3C70')}[LIGHT]
    rim = loop([(-16, 1.5), (-8, 2.1), (-5, 1.75), (-3.4, 2.35), (-2.2, 2.9), (-1.5, 4.2), (-1.45, 6.5), (-.7, 10.5), (-.9, 14), (.5, 19), (1.4, 26), (4, 33), (9, 40), (22, 46), (62, 50), (62, -12), (-16, -12)], 6)
    def raw(X, Y): return (fbm(X, Y, .16, 33) * .5 + fbm(X, Y, .5, 7) * .09) * (.10 + (lambda f: f * f * (3 - 2 * f))(np.clip((Y - 1) / 9, 0, 1))) + 1.75 * np.exp(-((X - 9.5) / 6.5) ** 2 - ((Y - 19) / 8) ** 2) + 1.3 * np.exp(-((X - 22) / 9) ** 2 - ((Y - 26) / 9) ** 2)
    flat = float(raw(np.array([7.6]), np.array([16.6]))[0])
    def fn(X, Y):
        X, Y = np.asarray(X, float), np.asarray(Y, float); d = -sdf(X, Y, rim); m = np.clip(1.75 - np.sqrt(((X - 7.2) / 4.0) ** 2 + ((Y - 16.9) / 2.6) ** 2), 0, .7) / .7; h = raw(X, Y) * (1 - m) + flat * m
        return np.where(d > 0, h - .16 * np.clip(1 - d / .5, 0, 1) ** 2, h - .16 + d * 5 + fbm(X, Y, 2.5, 4) * .5)
    land = Land(W, fn, y1=52, step=.1, x0=-20, x1=40)

    # -- the cliff top --
    if want('ground'):
        g = sheet('ground', tint_mat('turf', .95, .26, 1.3, .2), land.z, y1=50, nx=260, ny=300, half=lambda y, y0: 6 + (y - y0) * .9); V = np.array([v.co[:2] for v in g.data.vertices]); d = -sdf(V[:, 0], V[:, 1], rim) + fbm(V[:, 0], V[:, 1], 2.2, 3) * .10; far = np.clip((V[:, 1] - 7) / 12, 0, 1)[:, None]
        C = np.array(srgb('#4C7F2E')) * (1 - far) + np.array(srgb('#84B64C')) * far; k = np.clip((.10 - d) / .08, 0, 1)[:, None]; tint(g, C * (1 - k) + np.array(srgb('#8B7F70')) * k); W.put('ground', g)
        import bmesh; bm = bmesh.new(); bm.from_mesh(g.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v, q in zip(bm.verts, d) if q < -.9], context='VERTS'); bm.to_mesh(g.data); bm.free()
        gr = [mat(f'g{i}', srgb(c), .55) for i, c in enumerate(['#6AAA3A', '#84BE48', '#568F33', '#A6CC5C'])]; D = lambda a, b: -float(sdf(np.array([a]), np.array([b]), rim)[0])
        meadow(W, land, 'ground', gr, rnd, 14500, y0=446, keep=lambda x, y, a, b: 0 if D(a, b) < .03 else 1.15 if D(a, b) < .3 else 1.0, limit=17)
        blossoms(W, land, 'ground', rnd, 260, flower_protos(('#FFFFFF', '#FFE34D')), [0, 0, 1], keep=lambda x, y, a, b: b < 10 and D(a, b) > .3)
        # sea pinks: little round heads in cushions along the edge
        pk = [ball(f'pk{i}', (0, 0, 0), (1, 1, .8), mat(f'pk{i}', srgb(c), .7, sub=.2), 10) for i, c in enumerate(['#FF8FBC', '#F26FA8', '#FFB4D2'])]; pl, st = [], []
        for cx, cy, n in ((-5.6, 1.45, 26), (-4.5, 1.55, 30), (-3.05, 2.05, 26), (-1.62, 3.7, 30), (-1.72, 3.0, 22), (-1.05, 5.4, 26), (-7.4, 1.6, 26), (-.45, 9.4, 26), (3.4, .9, 22), (4.6, 2.6, 24)):
            for _ in range(n): x, y = cx + rnd.gauss(0, .22), cy + rnd.gauss(0, .13); p = land.on(x, y); h = rnd.uniform(.10, .20); pl.append((p + Vector((0, 0, h)), rnd.uniform(.020, .032) * (1 + max(0, y - 3) * .05), (0, 0, 0), rnd.randrange(3))); st.append(([p, p + Vector((rnd.gauss(0, .01), 0, h))], .0035))
        W.put('ground', *scatter('pinks', pk, pl), tubes('pinkst', st, gr[2], 1))
        sm = [mat(f'st{i}', srgb(c), .95, noise_amt=.4, noise_scale=6) for i, c in enumerate(['#A5A199', '#8A877F', '#BBB5A8'])]; pr = []
        for i in range(3): o = ball(f'sto{i}', (0, 0, 0), (1.15, .85, .62), sm[i], 14); q = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new(f'sto{i}', 'CLOUDS'); tx.noise_scale = .7; q.texture = tx; q.strength = .28; pr.append(o)
        pl = stones(land, [(.1, 11.2), (2.5, 10.9), (5, 11.0), (8, 10.6), (12, 10.9), (17, 10.4), (24, 11)], rnd, 4, .15, .26) + stones(land, [(13.8, 11), (14.4, 15), (15.5, 21), (15, 27)], rnd, 3, .15, .28); W.put('ground', *scatter('walls', pr, pl))
        W.put('ground', *scatter('rocks', pr, [(land.on(x, y, .02), s, (rnd.random(), rnd.random(), rnd.random() * 6), i % 3) for i, (x, y, s) in enumerate([(-2.35, 2.72, .13), (-2.15, 2.86, .09), (-1.38, 4.9, .16), (-1.30, 5.2, .10), (-6.6, 1.5, .18), (-6.3, 1.45, .10), (2.7, 4.2, .20), (2.95, 4.05, .12)])]))

    # -- the ocean and the headlands: the farther, the paler --
    if want('far', 'head', 'surf', 'stonesB', 'stonesF'):
        nose = [[(-12, 124), (-8.5, 110), (-8, 101), (-11, 94), (-18, 90), (-23, 82), (-32, 79), (-38, 69), (-50, 66), (-60, 54), (-90, 54)], [(6, 178), (13, 164), (12.5, 154), (2, 149), (-12, 153), (-28, 146), (-60, 152), (-120, 146)], [(38, 290), (50, 262), (46, 246), (26, 240), (0, 246), (-40, 238)]]
        ed = [lambda u: 3.4 + 30 * u * u, lambda u: 9 + 14 * u, lambda u: 15 + 12 * u]; tops = []
        for i in range(3):
            o, pts = headland(f'cliff{i}', nose[i], ed[i], rnd, (.06, .40, .66)[i], hc, i * 7.7 + 2, ns=(420, 420, 200)[i], nz=(110, 96, 56)[i]); W.put('head' if i == 0 else 'far', o); tops += [v.co.copy() for v in o.data.vertices[111 * 421:]] if i == 0 else []; W.put('surf' if i == 0 else 'far', surf(f'surf{i}', pts, (11, 12, 12)[i], (.95, .7, .4)[i]))
        sea = sheet('sea', water_mat('sea', srgb('#125A78'), srgb('#3B9FA6'), rough=.10, wave=.55, scale=(.16, .42)), lambda X, Y: X * 0 + SEA, y0=4, y1=7600, nx=90, ny=170, half=lambda y, y0: 30 + (y - y0) * .75, pw=3.2); V = np.array([v.co[:2] for v in sea.data.vertices]); d = np.full(len(V), 1e9)
        for l in nose: d = np.minimum(d, np.abs(sdf(V[:, 0], V[:, 1], l + [(l[-1][0], l[-1][1] + 80), (l[0][0], l[0][1] + 40)])))
        grey(sea, np.clip(d / 24, 0, 1)); W.put('far', sea)
        isle = blob('isle', [((-14, 0, 0), (26, 12, 7)), ((8, 0, 2), (15, 10, 11)), ((26, 0, 0), (14, 9, 6))], res=1.6); isle.location = (130, 560, SEA); isle.data.materials.append(mat('isle', mix(srgb('#6E7F72'), hc, .72), 1)); W.put('far', isle)
    # the stone circle on the first headland, back stones and front stones: somebody can stand between them
    if want('stonesB', 'stonesF', 'head'):
        gm = [mat(f'mg{i}', srgb(c), .95, noise_amt=.35, noise_scale=1.4) for i, c in enumerate(['#7C766B', '#69645A', '#8C8578'])]; cx, cy = -20.4, 103.0; turf_ = mat('mound', mix(mix(srgb('#7DB24C'), srgb('#5C9440'), .5), hc, .06), .95); hz = lambda x, y: sum(v.z for v in sorted(tops, key=lambda v: (v.x - x) ** 2 + (v.y - y) ** 2)[:4]) / 4 - .15
        for i in range(10):
            a = i / 10 * 6.283 + .25; x, y = cx + math.cos(a) * 7.6, cy + math.sin(a) * 5.0; h = (3.2, 2.4, 4.0, 2.9, 3.7, 2.5, 4.3, 3.0, 3.6, 2.7)[i]; W.put('stonesF' if math.sin(a) < 0 else 'stonesB', megalith(f'meg{i}', (x, y, hz(x, y)), 1.9 + (i % 3) * .35, h * 1.25, 1.2, gm[i % 3], i, (-.06, .08, 0, -.05, .04)[i % 5]), ball(f'mound{i}', (x, y - .3, hz(x, y) + .05), (1.75, 1.3, .62), turf_, 20))

    # -- the cottage --
    if want('cottage', 'door', 'ground'):
        b = land.on(7.35, 17.2, -.12); T = -.10; w, dp, hh = 5.3, 2.7, 1.95; lime = mat('lime', (.93, .92, .88), .9, noise_amt=.06, noise_scale=3); red = mat('red', srgb('#D0242F'), .4, coat=.3); fr = mat('fr', srgb('#FFFDF5'), .5); dk = mat('dk', (.05, .035, .03), 1); lit = mat('lit', (1, .8, .45), .5, emit=((1, .70, .30), {'day': .35, 'dusk': 5, 'night': 8}[LIGHT])); parts = []; f = -dp / 2
        parts += [boxes('walls', [((0, 0, hh / 2), (w, dp, hh), (0, 0, 0))], lime, .06), boxes('plinth', [((0, 0, .10), (w + .06, dp + .06, .2), (0, 0, 0))], mat('pl', srgb('#8F8A80'), .95), .03)]
        def pane(x, z, w_, h_): return [boxes('win', [((x, f - .02, z), (w_, .05, h_), (0, 0, 0))], lit, 0), boxes('frame', [((x + s * w_ / 2, f - .05, z), (.07, .08, h_ + .07), (0, 0, 0)) for s in (-1, 1)] + [((x, f - .05, z + s * h_ / 2), (w_ + .07, .08, .07), (0, 0, 0)) for s in (-1, 1)] + [((x, f - .05, z), (.035, .06, h_), (0, 0, 0)), ((x, f - .05, z), (w_, .06, .035), (0, 0, 0)), ((x, f - .12, z - h_ / 2 - .07), (w_ + .24, .22, .06), (0, 0, 0))], fr, .008)]
        parts += pane(-1.55, 1.12, .78, .70) + pane(1.55, 1.12, .78, .70); parts += [boxes('hole', [((0, f - .012, .86), (.84, .03, 1.62), (0, 0, 0))], dk, 0), boxes('dframe', [((s * .48, f - .04, .84), (.11, .10, 1.72), (0, 0, 0)) for s in (-1, 1)] + [((0, f - .04, 1.72), (1.07, .10, .11), (0, 0, 0))], fr, .01), boxes('low', [((0, f - .055, .45), (.84, .05, .82), (0, 0, 0)), ((0, f - .075, .84), (.88, .08, .06), (0, 0, 0))], red, .012), boxes('step', [((0, f - .28, .05), (1.2, .45, .1), (0, 0, 0))], mat('step', srgb('#A8A297'), .95), .02)]
        door = [boxes('upper', [((0, f - .055, 1.28), (.84, .05, .78), (0, 0, 0)), ((0, f - .08, 1.28), (.58, .03, .5), (0, 0, 0))], red, .012), ball('knob', (.32, f - .11, 1.0), .035, mat('knob', srgb('#FFD23F'), .3, metal=.8), 12)]
        # the thatch: a thick round roof of straw
        tm = mat('thm', srgb('#B8893F'), 1); vs, fs = [], []; NU, NV = 44, 24; rz = lambda u, v: hh - .10 + 1.62 * (1 - abs(v) ** 1.75) * (1 - abs(u) ** 7 * .55); rx = lambda u, v: u * (w / 2 + .34) * (1 - .10 * (1 - abs(v)) * abs(u)); ry = lambda v: v * (dp / 2 + .34)
        for i in range(NU + 1):
            for j in range(NV + 1): u, v = -1 + 2 * i / NU, -1 + 2 * j / NV; vs.append((rx(u, v), ry(v), rz(u, v)))
        for i in range(NU):
            for j in range(NV): q = i * (NV + 1) + j; fs.append((q, q + NV + 1, q + NV + 2, q + 1))
        roof = mesh('roof', vs, fs, tm); so = roof.modifiers.new('s', 'SOLIDIFY'); so.thickness = .26; so.offset = -1; parts.append(roof); sm = [mat(f'th{i}', srgb(c), .8) for i, c in enumerate(['#E3BB62', '#CFA24A', '#F2D184', '#B98C3C'])]; pl = []
        for _ in range(5200):
            u, v = rnd.uniform(-1, 1), -abs(rnd.random() ** .8) * 1.0; e = .02; p = Vector((rx(u, v), ry(v), rz(u, v))); q = Vector((rx(u, v - e), ry(v - e), rz(u, v - e) if v > -.98 else rz(u, v) - .06)); d = (q - p).normalized() + Vector((rnd.gauss(0, .08), 0, rnd.uniform(.0, .10))); pl.append((p + Vector((0, 0, .015)), rnd.uniform(.20, .38), d.normalized().to_track_quat('Y', 'Z').to_euler(), rnd.randrange(4)))
        ht = scatter('thatch', [leaf_mesh(f'thl{i}', m, .10, 1, .03) for i, m in enumerate(sm)], pl); rope = mat('rope', srgb('#8A6428'), .9); xs = np.linspace(-1, 1, 23); parts.append(tubes('ridge', [([(rx(x, 0), 0, rz(x, 0) + .05) for x in np.linspace(-.97, .97, 12)], .09)] + [([(rx(x, 0), ry(-.30 if i % 2 else -.12), rz(x, -.30 if i % 2 else -.12) + .045) for i, x in enumerate(xs)], .022), ([(rx(x, 0), ry(-.12 if i % 2 else -.30), rz(x, -.12 if i % 2 else -.30) + .045) for i, x in enumerate(xs)], .022)], rope, 2, 2))
        ch = mat('chim', srgb('#D8D2C6'), .95, noise_amt=.2, noise_scale=5); parts += [boxes('chims', [((x, .1, 3.55), (.52, .52, 1.0), (0, 0, 0)) for x in (-2.0, 1.95)] + [((x, .1, 4.06), (.64, .64, .12), (0, 0, 0)) for x in (-2.0, 1.95)], ch, .03), cyl('pot', (-2.0, .1, 4.24), .13, .26, mat('cpot', srgb('#B5603A'), .8), r2=.11, seg=20)]
        fl = [ball(f'ger{i}', (0, 0, 0), 1, mat(f'ger{i}', srgb(c), .6, sub=.2), 10) for i, c in enumerate(['#E8323C', '#FF6A5A', '#4E9A3C'])]; bx = [((x + rnd.uniform(-.40, .40), f - .16 + rnd.uniform(-.05, .05), .80 + rnd.uniform(-.02, .09)), rnd.uniform(.035, .055), (0, 0, 0), rnd.choice([0, 0, 1, 2, 2])) for x in (1.55,) for _ in range(60)] + [((x + rnd.gauss(0, .12), f - .32 + rnd.gauss(0, .07), .36 + abs(rnd.gauss(0, .10))), rnd.uniform(.04, .065), (0, 0, 0), rnd.choice([0, 0, 1, 2, 2])) for x in (-.86, .86) for _ in range(46)]; hg = scatter('geran', fl, bx); parts += [cyl(f'pt{x}', (x, f - .32, .17), .13, .34, mat(f'pt{x}', srgb('#C0683C'), .85), r2=.17, seg=20) for x in (-.86, .86)]
        tf = mat('turf', srgb('#5E4030'), 1, noise_amt=.4, noise_scale=6); parts.append(boxes('turfs', [((-w / 2 - .45 + rnd.uniform(-.03, .03) + (k % 3 - 1) * .27, f + .25 + rnd.uniform(-.05, .05), .08 + (k // 3) * .14), (.25, .5, .12), (0, 0, rnd.uniform(-.12, .12))) for k in range(12)], tf, .02))
        hosts = [q[i] for q in (ht, hg) for i in range(0, len(q), 2)]; place(parts + hosts, b, 1.0, T); place(door, b, 1.0, T); W.put('cottage', *parts, *ht, *hg); W.put('door', *door); print('Time: AT chimney', land.draw(b + Matrix.Rotation(T, 3, 'Z') @ Vector((-2.0, .1, 4.4))), 'sill', land.draw(b + Matrix.Rotation(T, 3, 'Z') @ Vector((-1.40, f - .16, .80))), 'door', land.draw(b + Vector((0, f, 1.28))))
        gt = [mat(f'cgr{i}', srgb(c), .6) for i, c in enumerate(['#7DB843', '#92C64E'])]; W.put('cottage', *scatter('cg', [tuft_mesh(f'cgt{i}', gt, 26, .09, (.10, .22), .010, 60 + i) for i in range(3)], [(land.on(b.x + rnd.uniform(-3.3, 2.9), b.y - rnd.uniform(1.45, 1.62) - .02), rnd.uniform(.8, 1.2), (0, 0, rnd.random() * 6), rnd.randrange(3)) for _ in range(90) if True]))

    # -- the puffins: one looks left, one looks right --
    for n, x, tn in (('puffinL', 48, .62), ('puffinR', 18, 2.55)):
        if want(n): W.put(n, *place(puffin(n), land.at(x, 588), .56, tn))

    # -- the harp (its strings are drawn: they move) --
    if want('harp', 'ground'):
        p = land.at(356, 652); S = 1.22; gold = mat('gild', srgb('#F0B93A'), .28, metal=.75); wd = wood('hw', srgb('#B9702F'), srgb('#8A4C1E'), (9, 9, 2.2), .35); wd.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .5; T = lambda x, z, y=0.0: p + Vector((x, y, z)) * S
        sb = [(-.36, .06), (-.31, .98)]; vs = []
        for (x, z), wx, wy in ((sb[0], .10, .17), (sb[1], .055, .085)): vs += [T(x - wx, z, -wy), T(x + wx, z, -wy * .8), T(x + wx, z, wy * .8), T(x - wx, z, wy)]
        W.put('harp', (lambda o: (setattr(o.modifiers.new('b', 'BEVEL'), 'width', .03), o)[1])(mesh('sound', vs, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (3, 2, 1, 0), (4, 5, 6, 7)], wd, False)))
        neck = [(-.33, .97), (-.24, 1.08), (-.08, 1.07), (.08, .98), (.22, .97), (.34, 1.05), (.40, 1.10)]; pillar = [(.40, 1.10), (.45, .92), (.44, .66), (.33, .38), (.10, .16), (-.16, .05), (-.34, .03)]
        W.put('harp', tubes('neck', [([T(*q) for q in neck], [.050 * S, .056 * S, .05 * S, .046 * S, .046 * S, .05 * S, .05 * S])], wd, 5, 4), tubes('pillar', [([T(*q) for q in pillar], [.05 * S, .052 * S, .055 * S, .055 * S, .052 * S, .055 * S, .06 * S])], wd, 5, 4)); W.put('harp', tubes('inlay', [([T(x - .012, z + .012, -.052) for x, z in pillar[1:-1]], .010 * S), ([T(x, z + .004, -.052) for x, z in neck[1:-1]], .010 * S)], gold, 2, 4))
        sp = [T(.40 + .075 * (1 - t) * math.cos(t * 11), 1.13 + .075 * (1 - t) * math.sin(t * 11), -.02) for t in np.linspace(0, .85, 26)]; W.put('harp', tubes('curl', [(sp, .020 * S)], gold, 3), *[ball(f'stud{i}', T(-.36 - .072 + (.05 + .0) * (i / 5) * .55 + .045, .16 + i * .15, -.165 + i * .017), .014 * S, gold, 10) for i in range(6)], ball('foot', T(-.30, .035), (.16 * S, .13 * S, .05 * S), wd, 24))
        st = []
        for i in range(10):
            t = .10 + i * .083; k = t * (len(neck) - 1); j = int(k); a = Vector(neck[j]).lerp(Vector(neck[j + 1]), k - j); z = .90 - i * .082; q = (sb[0][0] + (sb[1][0] - sb[0][0]) * (z - .06) / .92 + .07, z); st.append([round(v, 1) for v in (*land.draw(T(a.x, a.y - .04)), *land.draw(T(*q)))])
        print('Time: AT strings', st); gg = [mat(f'hg{i}', srgb(c), .55) for i, c in enumerate(['#6AAA3A', '#84BE48', '#568F33'])]; W.put('harp', *scatter('hgr', [tuft_mesh(f'hgt{i}', gg, 28, .06, (.07, .14), .0075, 80 + i) for i in range(3)], [(land.on(p.x + rnd.uniform(-.62, .30), p.y - .20 - rnd.random() * .06), rnd.uniform(.7, 1.2), (0, 0, rnd.random() * 6), rnd.randrange(3)) for _ in range(34)]))
    # -- a stone with ogham notches, and the puddle the rain left --
    if want('ogham', 'ground'):
        p = land.at(26, 668, -.05); m = mat('ogm', srgb('#ACA59A'), .95, noise_amt=.35, noise_scale=9); o = megalith('ogham', p, .36, .76, .24, m, .1, -.04); W.put('ogham', o); cut = mat('cut', srgb('#6E675E'), 1); W.put('ogham', tubes('notch', [([p + Vector((x0, y0, z)), p + Vector((x1, y1, z + dz))], .008) for z, x0, x1, y0, y1, dz in [(.14 + i * .037, .04, .15, -.150, -.115, .0) for i in range(4)] + [(.33 + i * .037, -.03, .06, -.150, -.150, .0) for i in range(2)] + [(.45 + i * .037, .03, .14, -.135, -.105, .02) for i in range(4)]], cut, 1))
        mo = [mat(f'mo{i}', srgb(c), .9) for i, c in enumerate(['#8FA84A', '#B9B85A'])]; W.put('ogham', *scatter('moss', [ball(f'mos{i}', (0, 0, 0), (1, .5, 1), mo[i], 8) for i in range(2)], [(p + Vector((-.10 + rnd.gauss(0, .035), -.118 + rnd.uniform(-.01, .01), .30 + rnd.gauss(0, .11))), rnd.uniform(.008, .02), (0, 0, 0), rnd.randrange(2)) for _ in range(40)])); gg = [mat(f'og{i}', srgb(c), .55) for i, c in enumerate(['#6AAA3A', '#84BE48', '#568F33'])]; W.put('ogham', *scatter('ogr', [tuft_mesh(f'ogt{i}', gg, 28, .05, (.07, .15), .0075, 90 + i) for i in range(3)], [(land.on(p.x + rnd.uniform(-.26, .26), p.y - .17 - rnd.random() * .05), rnd.uniform(.8, 1.3), (0, 0, rnd.random() * 6), rnd.randrange(3)) for _ in range(30)]))
    if want('puddle'):
        c = land.at(84, 684, .035); n = 60; wm = water_mat('pud', srgb('#4E89A4'), srgb('#6FA9BE'), wave=.03); vs = [tuple(c)] + [tuple(c + Vector((math.cos(a) * .36 * (1 + .14 * math.sin(a * 3 + 1) + .07 * math.sin(a * 5)), math.sin(a) * .23 * (1 + .10 * math.sin(a * 4)), 0))) for a in [i / n * 6.283 for i in range(n)]]; o = mesh('puddle', vs, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], wm); grey(o, [1] + [0] * n); W.put('puddle', o)

    # -- clouds: the rain cloud is grey --
    sky_clouds(W, ONLY, [(-92, 120, 1.0, 3), (330, 96, .85, 8), (506, 176, 1.05, 11)])
    if want('rain'):
        o = cloud('rain', W.at(118, 214, 14), 1.55, 5, density=13); o.data.materials[0].node_tree.nodes['Principled Volume'].inputs['Color'].default_value = (.62, .69, .78, 1); W.put('rain', o)
    edge(W, rnd, ('#5E9C32', '#7DB544', '#4A8429')); W.casts = {'ground': ['cottage', 'harp', 'ogham'], 'far': ['head'], 'head': ['stonesF', 'stonesB'], 'cottage': ['door']}
    finish(W, OUT, ONLY, SPP)

if __name__ == '__main__': build()
