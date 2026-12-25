# The garden's second place, the pond: the same meadow, a wooden bridge over the narrows, a weeping willow with a rowing
# boat under it, water lilies in the bay, ducks.  day | dusk | night | snow | snownight
#   run.sh worlds/gardenPond.py <out> <light> [px] [spp] [layers,…]
# The helpers at the top (water, many small parts in one mesh, a sky for the reflections, ducks) serve the Irish hills,
# the farm, the cliffs and the jungle too: they import them from here.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from world import *
import numpy as np

# ---- helpers ----
# the final pictures: a quick small look first finds where a layer lies, then only that part is rendered in full
def finish(W, out, only, spp, quality=78):
    r = W.sc.render; names = [n for n in W.groups if not only or n in only]
    for n in names:
        r.use_border = False
        if spp > 30 and n not in ('ground', 'far', 'near'):
            r.resolution_percentage = 10; W.places.pop(n, None); W.render(f'{out}/probe', [n], 6); r.resolution_percentage = 100; p = W.places.pop(n, None)
            if p is None: continue
            w, h = int(r.resolution_x * .1), int(r.resolution_y * .1); x0, y0 = (p[0] - X0) * W.px / w, (p[1] - Y0) * W.px / h; x1, y1 = x0 + p[2] * W.px / w, y0 + p[3] * W.px / h; m = .015
            if (x1 - x0) * (y1 - y0) < .7: r.use_border = True; r.use_crop_to_border = False; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = max(0, x0 - m), min(1, x1 + m), max(0, 1 - y1 - m), min(1, 1 - y0 + m)
        W.render(out, [n], spp, quality); os.remove(f'{out}/places-{n}.json')
    r.use_border = False; json.dump({n: W.places[n] for n in names if n in W.places}, open(f'{out}/places-{"_".join(only) if only else "all"}.json', 'w'))
def args():
    a = sys.argv[sys.argv.index('--') + 1:]
    return a[0], a[1], float(a[2]) if len(a) > 2 else 1.0, int(a[3]) if len(a) > 3 else 32, a[4].split(',') if len(a) > 4 else None
# metres from the edge of a polygon, inside is below zero; points and polygon in metres
def sdf(px, py, poly):
    px, py = np.asarray(px, float), np.asarray(py, float); best = np.full(px.shape, 1e9); ins = np.zeros(px.shape, bool); n = len(poly)
    for i in range(n):
        (ax, ay), (bx, by) = poly[i], poly[(i + 1) % n]; ex, ey = bx - ax, by - ay
        t = np.clip(((px - ax) * ex + (py - ay) * ey) / (ex * ex + ey * ey + 1e-9), 0, 1)
        best = np.minimum(best, np.hypot(px - ax - t * ex, py - ay - t * ey))
        c = (ay > py) != (by > py); ins ^= c & (px < (bx - ax) * (py - ay) / ((by - ay) if by != ay else 1e-9) + ax)
    return np.where(ins, -best, best)
# a closed smooth line through points (Catmull-Rom)
def loop(pts, n=8):
    out = []; m = len(pts)
    for i in range(m):
        p = [Vector(pts[(i + k) % m]) for k in (-1, 0, 1, 2)]
        for j in range(n):
            t = j / n; out.append(tuple(.5 * (2 * p[1] + (p[2] - p[0]) * t + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * t * t + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * t ** 3)))
    return out
# a sheet of ground from the glass to y1, fine near and coarse far; z(x, y) takes arrays
def sheet(name, m, z, y0=-3.4, y1=70, nx=200, ny=240, half=lambda y, y0: 5.0 + (y - y0) * .85, pw=2.4):
    t = np.linspace(0, 1, ny + 1); ys = y0 + (y1 - y0) * t ** pw; u = np.linspace(-1, 1, nx + 1)
    X = np.stack([u * half(y, y0) for y in ys]); Y = np.repeat(ys[:, None], nx + 1, 1); Z = z(X, Y); w = nx + 1
    vs = np.stack([X, Y, Z], -1).reshape(-1, 3).tolist(); q = (np.arange(ny)[:, None] * w + np.arange(nx)[None]).ravel()
    return mesh(name, vs, np.stack([q, q + 1, q + w + 1, q + w], -1).tolist(), m)
def fbm(X, Y, s, seed=0.0):   # noise over arrays
    f = np.vectorize(lambda a, b: noise.noise(Vector((a * s, b * s, seed)))); return f(X, Y)
# hilly land: heights on a grid (fn takes arrays), and which of its points is seen at the drawing's (x, y)
class Land:
    def __init__(self, W, fn, x0=-70, x1=70, y0=-4, y1=80, step=.25):
        self.W, self.x0, self.y0, self.st = W, x0, y0, step; X, Y = np.meshgrid(np.arange(x0, x1 + step, step), np.arange(y0, y1 + step, step)); self.H = np.asarray(fn(X, Y), float)
    def z(self, X, Y):
        a = np.clip((np.asarray(X, float) - self.x0) / self.st, 0, self.H.shape[1] - 1.001); b = np.clip((np.asarray(Y, float) - self.y0) / self.st, 0, self.H.shape[0] - 1.001); i, j = a.astype(int), b.astype(int); u, v = a - i, b - j; H = self.H
        return H[j, i] * (1 - u) * (1 - v) + H[j, i + 1] * u * (1 - v) + H[j + 1, i] * (1 - u) * v + H[j + 1, i + 1] * u * v
    def seen(self, xs, ys, far=70.0):   # → X, Y, Z, depth; depth 0 where only the sky is seen
        W = self.W; xs, ys = np.asarray(xs, float), np.asarray(ys, float); ds = np.geomspace(2.6, far, 420); hit = np.zeros(xs.shape); todo = np.ones(xs.shape, bool)
        for a, b in zip(ds[:-1], ds[1:]):
            m = (a + b) / 2; X, Y = (xs - 200) * m / W.k, m - W.D; under = todo & (self.z(X, Y) >= W.H - (ys - W.h) * m / W.k); hit[under] = m; todo &= ~under
        X, Y = (xs - 200) * hit / W.k, hit - W.D; return X, Y, self.z(X, Y), hit
    def at(self, x, y, up=0.0): X, Y, Z, d = self.seen([x], [y]); return Vector((X[0], Y[0], Z[0] + up))
    def on(self, x, y, up=0.0): return Vector((x, y, float(self.z([x], [y])[0]) + up))
    def draw(self, p): d = p[1] + self.W.D; return 200 + p[0] * self.W.k / d, self.W.h + (self.W.H - p[2]) * self.W.k / d   # where a point falls on the drawing
# colours painted on a mesh's points (linear rgb rows), and a material that wears them with some noise
def tint(o, rgb, name='Tint'):
    a = o.data.color_attributes.new(name, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([np.asarray(rgb, float), np.ones((len(rgb), 1))], 1).ravel())
def tint_mat(name, rough=.95, amt=.25, scale=1.2, bump=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; L = t.links.new; b.inputs['Roughness'].default_value = rough
    at = N('ShaderNodeVertexColor'); at.layer_name = 'Tint'; co = N('ShaderNodeTexCoord'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 6; L(co.outputs['Object'], n.inputs[0])
    r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .33; r.color_ramp.elements[1].position = .68; k = 1 - amt; r.color_ramp.elements[0].color = (k, k, k, 1); r.color_ramp.elements[1].color = (1, 1, 1, 1); L(n.outputs[0], r.inputs[0])
    mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; L(at.outputs[0], mx.inputs[6]); L(r.outputs[0], mx.inputs[7]); L(mx.outputs[2], b.inputs['Base Color'])
    if bump: bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = bump; bu.inputs['Distance'].default_value = .05; L(n.outputs[0], bu.inputs['Height']); L(bu.outputs[0], b.inputs['Normal'])
    return m
# a wall of loose stones along a line on the ground: pts in metres, z from land
def stones(land, pts, rnd, rows=3, size=.17, step=.30):
    pl = []; k = 0
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
        n = max(1, int(math.hypot(bx - ax, by - ay) / step)); a = math.atan2(by - ay, bx - ax)
        for i in range(n):
            for r in range(rows):
                t = (i + (r % 2) * .5 + rnd.uniform(-.12, .12)) / n; p = land.on(ax + (bx - ax) * t, ay + (by - ay) * t, size * (.45 + r * 1.05)); pl.append((p, size * rnd.uniform(.9, 1.25), (rnd.uniform(-.25, .25), rnd.uniform(-.25, .25), a + rnd.uniform(-.3, .3)), rnd.randrange(3)))
    return pl
# tufts, thinner and bigger with distance, where keep(x, y, d) says how big (0: none)
def meadow(W, land, group, mats, rnd, n, y0=434, y1=806, keep=lambda x, y, X, Y: 1.0, h=(.07, .15), w=.0072, name='grass', limit=26):
    xs = np.array([rnd.uniform(-215, 615) for _ in range(n)]); ys = np.array([y0 + (y1 - y0) * rnd.random() ** .85 for _ in range(n)]); X, Y, Z, d = land.seen(xs, ys); pl = []
    for x, y, a, b, c, e in zip(xs, ys, X, Y, Z, d):
        if not e or b > limit: continue
        s = keep(x, y, a, b)
        if s: pl.append(((a, b, c - .01), s * rnd.uniform(.75, 1.35) * (1 + .5 * noise.noise(Vector((a * .9, b * .9, 0)))) * (1 + max(0, e - 9) / 16) * (.55 if abs(x - 200) < 118 and 596 < y < 690 else 1), (0, 0, rnd.random() * 6.28), rnd.randrange(6)))
    W.put(group, *scatter(name, [tuft_mesh(f'{name}{i}', mats, 30, .055, h, w, i) for i in range(6)], pl))
def blossoms(W, land, group, rnd, n, protos, choose, y0=445, y1=790, size=(.022, .042), keep=lambda x, y, X, Y: True, name='daisy'):
    xs = np.array([rnd.uniform(-205, 605) for _ in range(n)]); ys = np.array([y0 + (y1 - y0) * rnd.random() ** 1.05 for _ in range(n)]); X, Y, Z, d = land.seen(xs, ys)
    W.put(group, *scatter(name, protos, [((a, b, c + rnd.uniform(.08, .14)), rnd.uniform(*size) * (1 + max(0, e - 9) / 14), (rnd.uniform(.3, .9), rnd.uniform(-.3, .3), rnd.random() * .8), rnd.choice(choose)) for x, y, a, b, c, e in zip(xs, ys, X, Y, Z, d) if e and not (abs(x - 200) < 120 and 560 < y < 700) and keep(x, y, a, b)]))
# soft grass right at the glass
def edge(W, rnd, cols=('#5C9A30', '#79B441', '#48862A'), n=150):
    gm = [mat(f'n{i}', srgb(c), .5) for i, c in enumerate(cols)]; pr = [tuft_mesh(f'nt{i}', gm, 34, .1, (.22, .46), .013, 40 + i) for i in range(4)]; pl = []
    for _ in range(n):
        x = rnd.choice([rnd.uniform(-210, 40), rnd.uniform(360, 610), rnd.uniform(-210, 610)]); pl.append((W.G(x, rnd.uniform(775, 815)), rnd.uniform(.45, .85) * (.5 if 60 < x < 340 else 1), (0, 0, rnd.random() * 6), rnd.randrange(4)))
    W.put('near', *scatter('near', pr, pl))
def sky_clouds(W, ONLY, spots):
    for k, (x, y, sz, sd) in enumerate(spots):
        if not ONLY or f'cloud{k}' in ONLY: W.put(f'cloud{k}', cloud(f'cloud{k}', W.at(x, y, 14), sz * 1.5, sd))
def join(objs):   # one object of several meshes
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].select_set(False); return objs[0]
# many boxes in one mesh: (centre, size, rotation)
def boxes(name, items, m, bevel=.012):
    vs, fs = [], []
    for loc, size, rot in items:
        R_ = Euler(rot).to_matrix(); k = len(vs)
        for sx, sy, sz in ((-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)):
            vs.append(tuple(Vector(loc) + R_ @ Vector((sx * size[0] / 2, sy * size[1] / 2, sz * size[2] / 2))))
        fs += [tuple(k + i for i in f) for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
    o = mesh(name, vs, fs, m, False)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2
    return o
# many tubes in one curve: (points, radii)
def tubes(name, lines, m, res=2, order=3):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = res; cu.use_fill_caps = True; cu.resolution_u = 6
    for pts, radii in lines:
        s = cu.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = True; s.order_u = min(order, len(pts))
        for p, co, r in zip(s.points, pts, radii if isinstance(radii, (list, tuple)) else [radii] * len(pts)): p.co = (*co, 1); p.radius = r
    o = link(bpy.data.objects.new(name, cu)); cu.materials.append(m); return o
# what mirrors see: a sky lighter at the horizon, and the sun's or the moon's own glow (at the drawing's x, y)
def mirror_sky(W, low, high, lamp=None, k=1.0, earth=(.10, .16, .04)):
    t = W.sc.world.node_tree; out = t.nodes['World Output']; bg = t.nodes['Background']; N = t.nodes.new; L = t.links.new
    co = N('ShaderNodeTexCoord'); sep = N('ShaderNodeSeparateXYZ'); L(co.outputs['Generated'], sep.inputs[0])
    half = N('ShaderNodeMath'); half.operation = 'MULTIPLY_ADD'; half.inputs[1].default_value = half.inputs[2].default_value = .5; L(sep.outputs[2], half.inputs[0])   # below the horizon they see the earth
    ramp = N('ShaderNodeValToRGB'); e = ramp.color_ramp.elements; e[0].position = .47; e[0].color = (*earth, 1); e[1].position = .5; e[1].color = (*low, 1); q = e.new(.81); q.color = (*high, 1); L(half.outputs[0], ramp.inputs[0])
    b2 = N('ShaderNodeBackground'); b2.inputs[1].default_value = k; col = ramp.outputs[0]
    if lamp:
        (x, y), c, size = lamp; d = Vector((x - 200, W.k, W.h - y)).normalized()
        dot = N('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; dot.inputs[1].default_value = d; L(co.outputs['Generated'], dot.inputs[0])
        r2 = N('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position = 1 - size; r2.color_ramp.elements[1].position = 1 - size * .06; r2.color_ramp.elements[0].color = (0, 0, 0, 1); r2.color_ramp.elements[1].color = (*c, 1); L(dot.outputs['Value'], r2.inputs[0])
        ad = N('ShaderNodeVectorMath'); ad.operation = 'ADD'; L(col, ad.inputs[0]); L(r2.outputs[0], ad.inputs[1]); col = ad.outputs[0]
    L(col, b2.inputs[0]); lp = N('ShaderNodeLightPath'); mx = N('ShaderNodeMixShader'); L(lp.outputs['Is Glossy Ray'], mx.inputs[0]); L(bg.outputs[0], mx.inputs[1]); L(b2.outputs[0], mx.inputs[2]); L(mx.outputs[0], out.inputs[0])
# still water: deep is its colour far from the shore, shallow at it (painted in 'Col': 1 deep, 0 shore)
def water_mat(name, deep, shallow, rough=.04, wave=.12, scale=(1.4, 5.0), spec=.5):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; L = t.links.new
    at = N('ShaderNodeVertexColor'); at.layer_name = 'Col'; r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*shallow, 1); r.color_ramp.elements[1].color = (*deep, 1); r.color_ramp.elements[1].position = .8
    L(at.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['IOR'].default_value = 1.33; b.inputs['Specular IOR Level'].default_value = spec
    co = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale[0], scale[1], 1); n = N('ShaderNodeTexNoise'); n.inputs['Detail'].default_value = 3; n.inputs['Scale'].default_value = 1.0
    bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = wave; bu.inputs['Distance'].default_value = .1; L(co.outputs['Object'], mp.inputs[0]); L(mp.outputs[0], n.inputs[0]); L(n.outputs[0], bu.inputs['Height']); L(bu.outputs[0], b.inputs['Normal']); return m
def grey(o, vals, name='Col'):   # one number a vertex, for the shaders
    a = o.data.color_attributes.new(name, 'FLOAT_COLOR', 'POINT'); v = np.clip(np.asarray(vals, float).ravel(), 0, 1); a.data.foreach_set('color', np.stack([v, v, v, np.ones_like(v)], -1).ravel())
# wood with a grain along the piece
def wood(name, c, c2, scale=(2, 14, 14), rough=.75):
    m = mat(name, c, rough); t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; L = t.links.new
    co = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale; n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 6; n.inputs['Distortion'].default_value = .6
    r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .33; r.color_ramp.elements[1].position = .66; r.color_ramp.elements[0].color = (*c2, 1); r.color_ramp.elements[1].color = (*c, 1)
    L(co.outputs['Object'], mp.inputs[0]); L(mp.outputs[0], n.inputs[0]); L(n.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color'])
    bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = .25; bu.inputs['Distance'].default_value = .02; L(n.outputs[0], bu.inputs['Height']); L(bu.outputs[0], b.inputs['Normal']); return m
def flower_protos(cols=('#FFFFFF', '#FFE34D', '#FF9CC4', '#C9A7FF'), heart='#FFC928'):
    cen = mat('cen', srgb(heart), .5); out = []
    for i, c in enumerate(cols):
        vs, fs, mi, N = [], [], [], 7
        for k in range(N):
            an = k / N * 6.283; ca, sa = math.cos(an), math.sin(an); q = len(vs)
            for u, wv in ((.12, .10), (.62, .24), (1.0, .10)): vs += [(ca * u - sa * wv, sa * u + ca * wv, .12 * u), (ca * u + sa * wv, sa * u - ca * wv, .12 * u)]
            fs += [(q, q + 1, q + 3, q + 2), (q + 2, q + 3, q + 5, q + 4)]; mi += [0, 0]
        q = len(vs); vs += [(math.cos(a / 8 * 6.283) * .22, math.sin(a / 8 * 6.283) * .22, .14) for a in range(8)] + [(0, 0, .24)]
        fs += [(q + a, q + (a + 1) % 8, q + 8) for a in range(8)]; mi += [1] * 8
        o = mesh(f'fl{i}', vs, fs, mat(f'pet{i}', srgb(c), .5, sub=.2)); o.data.materials.append(cen)
        for p, j in zip(o.data.polygons, mi): p.material_index = j
        out.append(o)
    return out
# a swimming duck, facing left, 1 m long before scaling; its water line at z = 0
def duck(name, body, bill, wing, eye):
    parts = [blob(name, [((.02, 0, .10), (.40, .24, .2)), ((.36, 0, .2), (.16, .12, .1)), ((.5, 0, .28), (.08, .06, .06)), ((-.26, 0, .22), (.17, .15, .18)), ((-.33, 0, .38), (.1, .1, .14)), ((-.36, 0, .53), (.155, .14, .145))], res=.03)]
    parts[0].data.materials.append(body)
    for s in (-1, 1):
        w = blob(f'{name}w{s}', [((.06, 0, 0), (.24, .05, .115)), ((.27, 0, .05), (.13, .035, .06))], res=.03); w.data.materials.append(wing); w.location = (.05, s * .215, .17); w.rotation_euler = (s * .22, -.12, s * -.1); parts.append(w)
        e = ball(f'{name}e{s}', (-.43, s * .105, .575), .03, eye, 16); parts.append(e)
    b = blob(f'{name}b', [((-.53, 0, .5), (.07, .07, .035)), ((-.62, 0, .485), (.06, .075, .022))], res=.02); b.data.materials.append(bill); parts.append(b); return parts
def place(parts, loc, s=1.0, turn=0.0):   # a group of parts moved, scaled and turned together
    M = Matrix.Translation(Vector(loc)) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Scale(s, 4)
    bpy.context.view_layer.update()
    for p in parts: p.matrix_world = M @ p.matrix_world
    return parts
# rolling land to the horizon with hedges and round trees: (colour, colour 2, how far, how high)
def hills(W, group, cols, bush, rnd, counts=(26, 44, 34), seed=0.0, gap=None):
    tops = []
    for i, (c, c2, y, hh) in enumerate(cols):
        half = y * .85 + 12; N, M = 110, 16
        ridge = lambda x, i=i, hh=hh, half=half: hh * (.55 + .45 * noise.noise(Vector((x * (1.6 / half) * 1.7 + i * 7.3 + seed, i + seed, 0)))); vs, fs = [], []
        for j in range(M + 1):
            t = j / M
            for k in range(N + 1): x = (k / N * 2 - 1) * half; vs.append((x, y + t * y * .35, ridge(x) * math.sin(t * math.pi / 2) - .15))
        for j in range(M):
            for k in range(N): q = j * (N + 1) + k; fs.append((q, q + 1, q + N + 2, q + N + 1))
        W.put(group, mesh(f'hill{i}', vs, fs, mat(f'hill{i}', srgb(c), 1, noise_amt=.3, noise_scale=.35, color2=srgb(c2)))); tops.append((ridge, y))
        bm = mat(f'bush{i}', srgb(bush[i]), 1, noise_amt=.35, noise_scale=1.4)
        for k in range(counts[i]):
            x = rnd.uniform(-half * .8, half * .8); t = rnd.choice([.3, .62, .95]) + rnd.uniform(-.03, .03); r = rnd.uniform(.7, 1.3) * [.9, 1.5, 2.6][i]
            if gap and gap(i, x, y + t * y * .35): continue
            W.put(group, far_tree(f'b{i}_{k}', (x, y + t * y * .35, ridge(x) * math.sin(t * math.pi / 2) - .1), r, bm, k, rnd.uniform(.8, 1.3)))
    return tops

# ---- the pond ----
def build():
    OUT, LIGHT, PX, SPP, ONLY = args(); W = World(PX, LIGHT); snow = LIGHT.startswith('snow'); night = LIGHT.endswith('night'); dusk = LIGHT == 'dusk'; rnd = random.Random(11)
    WATER = -.13
    mirror_sky(W, *{'day': ((.62, .84, 1.0), (.10, .34, .82)), 'dusk': ((1.0, .56, .34), (.24, .24, .55), ((300, 372), (4.5, 2.3, .8), .02)), 'night': ((.10, .15, .38), (.015, .025, .10), ((290, 40), (1.6, 1.8, 2.2), .02)),
                    'snow': ((.72, .84, .96), (.22, .42, .72)), 'snownight': ((.13, .18, .42), (.02, .03, .12), ((290, 40), (1.6, 1.8, 2.2), .02))}[LIGHT])
    shore = [(-290, 473), (-100, 471), (80, 473), (260, 470), (430, 473), (700, 471), (700, 516), (600, 520), (520, 526), (440, 530), (380, 534), (320, 541), (262, 546), (218, 536), (186, 516), (160, 505), (134, 506), (122, 519), (112, 540), (100, 566), (94, 592), (96, 616), (88, 640), (52, 660), (0, 669), (-70, 672), (-150, 668), (-290, 672), (-290, 545), (-180, 536), (-112, 527), (-76, 517), (-70, 505), (-92, 494), (-150, 488), (-290, 485)]
    poly = [tuple(W.G(x, y).xy) for x, y in loop(shore, 5)]
    def height(X, Y):
        d = sdf(X, Y, poly); far = np.clip((np.asarray(Y) + 1.5 - 2) / 7, 0, 1); far = far * far * (3 - 2 * far)
        land = (fbm(X, Y, .16, 3) * .34 + fbm(X, Y, .5, 9) * .07) * (.18 + far * .5); k = np.clip(d / (.35 + np.clip(np.asarray(Y), 0, 30) * .03), 0, 1); k = k * k * (3 - 2 * k)
        return np.where(d > 0, WATER - .02 + (.15 + land) * k, WATER - .02 - np.minimum(.6, -d * .6)), d
    h1 = lambda x, y: float(height(np.array([x]), np.array([y]))[0][0]); inwater = lambda x, y: float(sdf(np.array([x]), np.array([y]), poly)[0])
    SNOW = mat('snow', (.90, .93, .98), .55, sub=.25, noise_amt=.05, noise_scale=3) if snow else None
    greens = [mat(f'g{i}', srgb(c), .55) for i, c in enumerate(['#6FAE3C', '#86C04B', '#589A33', '#A3CF5B'])]

    # -- the ground, the water in it, grass and flowers --
    g = sheet('ground', SNOW or mat('soil', srgb('#4E7D2C'), .95, noise_amt=.4, noise_scale=1.2, color2=srgb('#3A6424')), lambda X, Y: height(X, Y)[0], y1=42, nx=240, ny=300); W.put('ground', g)
    if not snow:   # a damp dark rim where the grass meets the water
        V = np.array([v.co[:2] for v in g.data.vertices]); d = sdf(V[:, 0], V[:, 1], poly); grey(g, np.clip(d / .3, 0, 1)); t = g.data.materials[0].node_tree; b = t.nodes['Principled BSDF']; src = b.inputs['Base Color'].links[0].from_socket
        at = t.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'; mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; t.links.new(at.outputs[0], mx.inputs[0]); mx.inputs[6].default_value = (*srgb('#6B5A3A'), 1); t.links.new(src, mx.inputs[7])
        grey(g, np.clip((V[:, 1] - 3) / 20, 0, .9), 'Far'); a2 = t.nodes.new('ShaderNodeVertexColor'); a2.layer_name = 'Far'; m2 = t.nodes.new('ShaderNodeMix'); m2.data_type = 'RGBA'; t.links.new(a2.outputs[0], m2.inputs[0]); t.links.new(mx.outputs[2], m2.inputs[6]); m2.inputs[7].default_value = (*srgb('#8DB750'), 1); t.links.new(m2.outputs[2], b.inputs['Base Color'])   # and paler far off, like the hills
    w = sheet('water', water_mat('water', *((srgb('#1F6E8C'), srgb('#5E9C86')) if not snow else (srgb('#2A5A78'), srgb('#9CC3D6'))), wave=.10), lambda X, Y: X * 0 + WATER, y1=40, nx=220, ny=280); W.put('ground', w)
    V = np.array([v.co[:2] for v in w.data.vertices]); grey(w, np.clip(-sdf(V[:, 0], V[:, 1], poly) / 1.3, 0, 1))
    if snow:   # thin ice along the banks
        ice = mat('ice', (.80, .90, .97), .22, sub=.2, noise_amt=.18, noise_scale=2.4, color2=(.62, .78, .9)); V = np.array([v.co[:2] for v in w.data.vertices]); d = -sdf(V[:, 0], V[:, 1], poly); rim = .42 + fbm(V[:, 0], V[:, 1], .9, 2) * .5
        ic = w.copy(); ic.data = w.data.copy(); link(ic); ic.data.materials.clear(); ic.data.materials.append(ice); W.put('ground', ic)
        for v, z in zip(ic.data.vertices, WATER + np.clip((rim - d) * .12, -.05, .014)): v.co.z = z   # it dips under the water where it ends
    N = 15500; xs = np.array([rnd.uniform(-215, 615) for _ in range(N)]); ys = np.array([434 + 372 * rnd.random() ** .8 for _ in range(N)]); P_ = [W.G(x, y) for x, y in zip(xs, ys)]; hz, hd = height(np.array([p.x for p in P_]), np.array([p.y for p in P_]))
    if not snow:
        tufts = [tuft_mesh(f't{i}', greens, 30, .055, (.07, .15), .0072, i) for i in range(6)]; pl = []
        for x, y, p, z, d in zip(xs, ys, P_, hz, hd):
            if d < .03 or z < WATER + .02 or p.y > 24: continue
            s = rnd.uniform(.75, 1.35) * (1 + .5 * noise.noise(Vector((p.x * .9, p.y * .9, 0)))) * (1 + max(0, (520 - y)) / 60) * (1.45 if d < .22 else 1)
            if abs(x - 200) < 118 and 596 < y < 690: s *= .55
            pl.append(((p.x, p.y, z - .01), s, (0, 0, rnd.random() * 6.28), rnd.randrange(6)))
        W.put('ground', *scatter('grass', tufts, pl)); pl = []
        for x, y, p, z, d in list(zip(xs, ys, P_, hz, hd))[:620]:
            if d < .25 or (abs(x - 200) < 120 and 560 < y < 700): continue
            pl.append(((p.x, p.y, z + rnd.uniform(.08, .14)), rnd.uniform(.022, .042) * (1 + max(0, 520 - y) / 90), (rnd.uniform(.3, .9), rnd.uniform(-.3, .3), rnd.random() * .8), rnd.choice([0, 0, 0, 1, 1, 2, 3])))
        W.put('ground', *scatter('daisy', flower_protos(), pl))
        # petals from the apple tree on the water
        pet = leaf_mesh('petal', mat('petal', srgb('#FFD3E4'), .6, sub=.2), .8, 1, .15); pl = []
        for _ in range(70):
            x, y = rnd.uniform(-190, 90), rnd.uniform(560, 664); p = W.G(x, y)
            if inwater(p.x, p.y) < -.12: pl.append(((p.x, p.y, WATER + .012), .038, (rnd.uniform(-.1, .1), 0, rnd.random() * 6), 0))
        W.put('ground', *scatter('petals', [pet], pl))
    else:
        stem = mat('dry', srgb('#8C7A55'), .9); pr = [tuft_mesh(f'd{i}', [stem], 9, .03, (.06, .15), .004, i) for i in range(3)]; pl = []
        for x, y, p, z, d in list(zip(xs, ys, P_, hz, hd))[:420]:
            if d < .1 or y < 520 or (abs(x - 200) < 130 and y > 560): continue
            pl.append(((p.x, p.y, z - .02), rnd.uniform(.7, 1.4), (0, 0, rnd.random() * 6), rnd.randrange(3)))
        W.put('ground', *scatter('dry', pr, pl))
    # stones in the edge of the bay
    st = [mat(f'st{i}', srgb(c), .9, noise_amt=.35, noise_scale=7) for i, c in enumerate(['#9A968C', '#85827B', '#ADA79A'])]; pr = [ball(f'peb{i}', (0, 0, 0), (1, .8, .55), st[i], 14) for i in range(3)]; pl = []
    line = [q for q in loop(shore, 10) if -230 < q[0] < 130 and 520 < q[1] < 680]
    for k in range(64):
        x, y = rnd.choice(line); p = W.G(x + rnd.gauss(0, 5), y + rnd.gauss(0, 2)); pl.append(((p.x, p.y, WATER + .015), rnd.uniform(.04, .11) * (1.3 if k % 5 == 0 else 1), (rnd.uniform(-.2, .2), 0, rnd.random() * 6), rnd.randrange(3)))
    W.put('ground', *scatter('pebble', pr, pl))
    if snow: W.put('ground', *scatter('pebsn', [ball('ps', (0, 0, 0), (1, .8, .3), SNOW, 14)], [((q[0][0], q[0][1], q[0][2] + q[1] * .4), q[1] * .9, q[2], 0) for q in pl]))
    # the same dry-stone wall, on the far side of the water
    pl = [((-26 + i * .24 / 3 * 1.0, 28.6 + .4 * math.sin(i * .02), .12 + (i % 3) * .3), rnd.uniform(.26, .36), (rnd.random() * .4, rnd.random() * .3, rnd.random()), rnd.randrange(3)) for i in range(660)]; W.put('ground', *scatter('wall', [ball(f'wl{i}', (0, 0, 0), (.62, .5, .46), st[i], 12) for i in range(3)], pl))
    if snow: W.put('ground', tubes('wallcap', [([(-26 + i * 1.8, 28.6 + .4 * math.sin(i * 1.8 / .08 * .02), 1.0 + rnd.uniform(-.05, .05)) for i in range(32)], .2)], SNOW))
    # reeds: by the point behind him and in the corner of the bay
    reed = [mat(f'r{i}', srgb(c) if not snow else srgb('#B9A878'), .6) for i, c in enumerate(['#7FA544', '#9DBB55', '#6B9038'])]; tail = mat('tail', srgb('#6E4326'), .9)
    for grp, spots in (('reeds', ((-36, 663, 9, 26), (-168, 660, 7, 24))), ('ground', ((142, 503, 6, 14), (-120, 497, 6, 18), (470, 526, 7, 22), (560, 521, 6, 20)))):
      lines, heads = [], []; pr = [tuft_mesh(f'{grp}rt{i}', reed, 12, .10, (.45, .85), .013, 90 + i) for i in range(3)]; pl = []
      for cx, cy, n, sp in spots:
        for _ in range(n):
            p = W.G(cx + rnd.gauss(0, sp * .5), cy + rnd.gauss(0, 2)); hh = rnd.uniform(.75, 1.15); q = Vector((p.x + rnd.uniform(-.08, .08), p.y, WATER + hh)); lines.append(([(p.x, p.y, WATER - .05), (p.x, p.y, WATER + hh * .5), q], [.011, .009, .007])); heads.append((q, hh)); pl.append(((p.x, p.y, WATER - .04), rnd.uniform(.8, 1.15), (0, 0, rnd.random() * 6), rnd.randrange(3)))
      W.put(grp, tubes(f'{grp}rs', lines, reed[0]), tubes(f'{grp}tl', [([q, q + Vector((.004, 0, .09)), q + Vector((.008, 0, .19))], [.024, .03, .02]) for q, _ in heads], tail), *scatter(f'{grp}rd', pr, pl))
      if snow: W.put(grp, *scatter(f'{grp}sn', [ball('rs', (0, 0, 0), (1, .7, .5), SNOW, 14)], [((q[0][0], q[0][1] - .03, WATER + .01), rnd.uniform(.05, .10), (0, 0, rnd.random() * 6), 0) for q in pl[::2]]))

    # -- far away: the garden's own hills and cottage, seen from the water --
    cols = [('#9CC257', '#7FA946', 34, 2.6), ('#8DBE77', '#6FA35F', 56, 8.5), ('#9FC6B4', '#86B0A2', 98, 24.0)] if not snow else [('#EAF0F8', '#D5DFEC', 34, 2.6), ('#DDE7F3', '#C6D4E6', 56, 8.5), ('#CFDCEC', '#B9CADF', 98, 24.0)]
    bush = ['#5E8F46', '#5F9468', '#7EA98F'] if not snow else ['#C4D3E4', '#B9CADD', '#B4C6DA']; cx, cy = -9.2, 38
    tops = hills(W, 'far', cols, bush, rnd, seed=4.1, gap=lambda i, x, y: i == 0 and abs(x - cx) < 3.4 and y < cy + 1.5)
    cz = tops[0][0](cx) * math.sin((cy - 34) / (34 * .35) * math.pi / 2) + .75
    wall = mat('lime', (.93, .91, .86), .9); thatch = mat('thatch', srgb('#B98F52') if not snow else (.93, .95, .99), 1, noise_amt=.25, noise_scale=9); dark = mat('dk', srgb('#7A2F2A'), .7); lit = mat('lit', (1, .8, .4), .5, emit=((1, .72, .32), .4 if LIGHT in ('day', 'snow') else 9))
    r = cyl('roof', (cx, cy, cz + 1.12), 1.7, 4.3, thatch, r2=1.7, rot=(0, math.pi / 2, 0), seg=3, bevel=.12); r.scale = (.62, 1, 1)
    W.put('far', box('house', (cx, cy, cz), (3.9, 1.9, 1.35), wall, bevel=.05), r, box('door', (cx, cy - .97, cz - .18), (.5, .05, .95), dark), box('w1', (cx - 1.15, cy - .97, cz + .08), (.5, .05, .5), lit), box('w2', (cx + 1.15, cy - .97, cz + .08), (.5, .05, .5), lit), box('chim', (cx + 1.5, cy, cz + 1.75), (.4, .4, .8), wall))

    # -- the bridge: an arch of planks from the point behind him to the left bank --
    oak, oak2 = wood('oak', srgb('#B98350'), srgb('#8A5A34')), wood('oak2', srgb('#C9965F'), srgb('#9C6A3E'), (14, 2, 14)); a0, a1 = W.G(-88, 511), W.G(150, 511); L_ = (a1.x - a0.x) / 2; mx, my = (a0.x + a1.x) / 2, a0.y; arch = lambda u: .02 + 1.0 * (1 - u * u) ** .9 if abs(u) < 1 else .02; wd = .62
    ang = lambda u: -math.atan2(arch(min(1, u + .03)) - arch(max(-1, u - .03)), .06 * L_); us = [-1 + 2 * (i + .5) / 27 for i in range(27)]
    W.put('bridge', boxes('planks', [((mx + u * L_, my, arch(u)), (2 * L_ / 27 * .9 / max(.6, math.cos(ang(u))), 2 * wd + .16, .055), (0, ang(u), 0)) for u in us], oak2, .014))
    pu = [-.94, -.63, -.31, 0, .31, .63, .94]; fine = [-1 + 2 * i / 16 for i in range(17)]
    for s in (-1, 1):
        W.put('bridge', tubes(f'beam{s}', [([(mx + u * L_, my + s * wd, arch(u) - .10) for u in fine], .075)], oak), tubes(f'rail{s}', [([(mx + u * L_, my + s * wd, arch(u) + .62) for u in fine], .042), ([(mx + u * L_, my + s * wd, arch(u) + .34) for u in fine], .026)], oak), boxes(f'posts{s}', [((mx + u * L_, my + s * wd, arch(u) + .29), (.085, .085, .80), (0, 0, 0)) for u in pu], oak, .02))
        if snow: W.put('bridge', tubes(f'rsn{s}', [([(mx + u * L_, my + s * wd, arch(u) + .67) for u in fine], .04)], SNOW))
    if snow: W.put('bridge', boxes('dsn', [((mx + u * L_, my, arch(u) + .05), (2 * L_ / 27 * 1.1, 2 * wd - .1, .05), (0, ang(u), 0)) for u in us], SNOW, .02))

    # -- the willow: strands of narrow leaves over the water --
    b0 = W.G(438, 556); b0.z = h1(b0.x, b0.y) - .08; T = lambda *p: b0 + Vector(p); bark = mat('bark', srgb('#7D6348'), .95, noise_amt=.45, noise_scale=9)
    W.put('willow', tubes('trunk', [([T(0, 0, .05), T(.10, 0, .9), T(-.06, 0, 1.9), T(-.02, 0, 2.7)], [.44, .30, .27, .25]), ([T(-.03, 0, 2.3), T(-.5, -.1, 3.2), T(-1.05, -.15, 4.0), T(-1.5, -.1, 4.4)], [.19, .15, .10, .05]), ([T(0, 0, 2.4), T(.5, .1, 3.3), T(1.1, .1, 4.1), T(1.7, .1, 4.4)], [.19, .15, .09, .05]), ([T(0, 0, 2.5), T(.05, .1, 3.6), T(-.15, .1, 4.8), T(-.1, .1, 5.2)], [.18, .14, .09, .05]), ([T(0, -.05, 2.5), T(.25, -.6, 3.4), T(.4, -1.0, 4.3)], [.14, .10, .05])], bark, 4))
    lv = [mat(f'wl{i}', srgb(c), .55, sub=.15) for i, c in enumerate(['#A6CB4E', '#8DB944', '#C2DA6A', '#78A63A'])] if not snow else [mat('frost', srgb('#D9E4EE'), .6, sub=.2), mat('straw', srgb('#C9B47A'), .7)]
    groups = {'willow': ([], []), 'strands': ([], [])}; bulbs = []
    for i in range(330 if not snow else 250):
        a = rnd.random() * 6.283; rr = rnd.random() ** .5; dx, dy = math.cos(a) * rr * 2.25, math.sin(a) * rr * 1.7; top = Vector((dx * .72, dy * .72, 4.35 + 1.35 * math.sqrt(max(0, 1 - rr * rr)) + rnd.uniform(-.15, .15))); out = Vector((math.cos(a), math.sin(a) * .8, 0)) * rnd.uniform(.25, .65); end = rnd.uniform(1.0, 2.5) + (1 - rr) * 1.6
        if dx > .2 and dy < .3 and rnd.random() < .5: end += .7
        p = [top, top + out * .7 + Vector((0, 0, .12)), top + out * 1.15 + Vector((0, 0, -.7)), top + out * 1.25 + Vector((rnd.uniform(-.08, .08), 0, -(top.z - end) * .6)), Vector((top.x + out.x * 1.22 + rnd.uniform(-.12, .12), top.y + out.y * 1.2, end))]; p = [T(*q) for q in p]
        G_ = groups['strands' if dy < -.35 and i % 2 else 'willow']; G_[0].append((p, [.020, .015, .010, .007, .004])); ln = (p[0] - p[-1]).length; m = int(ln * (17 if not snow else 9))
        for q in range(m):
            t = (q + rnd.random()) / m * 3.999; j = int(t); f = t - j; v = p[j].lerp(p[j + 1], f); yaw = rnd.random() * 6.283
            G_[1].append((v + Vector((rnd.gauss(0, .02), rnd.gauss(0, .02), 0)), rnd.uniform(.15, .25) * (.75 if t < 1 else 1), Euler((-1.15 + rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), yaw)), rnd.randrange(len(lv))))
        if snow and i % 3 == 0:
            for q in range(5): t = rnd.random() * 3.6 + .3; j = int(t); bulbs.append((p[j].lerp(p[j + 1], t - j) + Vector((0, -.05, 0)), .045, (0, 0, 0), rnd.randrange(3)))
    for k, (ln, pl) in groups.items():
        W.put(k, tubes(f'{k}t', ln, lv[1] if snow else mat(f'twig{k}', srgb('#9DAF4C'), .7), 1)); W.put(k, *scatter(f'{k}l', [leaf_mesh(f'{k}p{i}', m, .17 if not snow else .1, 1, .12) for i, m in enumerate(lv)], pl))
    if snow: W.put('willow', *scatter('bulbs', [ball(f'bl{i}', (0, 0, 0), 1, mat(f'bulb{i}', c, .3, emit=(c, 5 if LIGHT == 'snow' else 7)), 10) for i, c in enumerate([(1, .72, .3), (1, .86, .55), (1, .55, .35)])], bulbs))
    if snow: W.put('willow', ball('drift', b0 + Vector((0, -.05, -.04)), (1.15, .92, .20), SNOW, 48))
    else:
        W.put('willow', *scatter('wroot', [tuft_mesh(f'wt{i}', greens, 30, .06, (.08, .17), .0072, 70 + i) for i in range(3)], [(b0 + Vector((math.cos(a) * .56, math.sin(a) * .60, .03)), rnd.uniform(.9, 1.5), (0, 0, rnd.random() * 6), rnd.randrange(3)) for a in [-3.1 + 3.1 * i / 64 for i in range(65)]]))

    # -- the boat, pulled up on the grass --
    red, white, inside = mat('red', srgb('#C4281A'), .38, coat=.35), mat('white', srgb('#F6EFE2'), .5), wood('ins', srgb('#C8935C'), srgb('#9A6438'), (3, 12, 12)); LN, NU, NV = 1.0, 28, 10; vs, fs = [], []
    beam = lambda u: .43 * (1 - abs(u) ** 2.6) ** .62 * (1 - .12 * max(0, u)) + .012; top = lambda u: .44 + .16 * u * u; keel = lambda u: .02 + .20 * abs(u) ** 3
    for i in range(NU + 1):
        u = -1 + 2 * i / NU
        for j in range(NV + 1): v = -1 + 2 * j / NV; s_ = abs(v) ** .75; vs.append((u * LN * (1 + .06 * s_), math.copysign(beam(u) * min(1, (1 - (1 - s_) ** 2.2)), v), keel(u) + (top(u) - keel(u)) * s_ ** 1.9))
    for i in range(NU):
        for j in range(NV): q = i * (NV + 1) + j; fs.append((q, q + 1, q + NV + 2, q + NV + 1))
    hull = mesh('hull', vs, fs, red); hull.data.materials.append(inside); so = hull.modifiers.new('s', 'SOLIDIFY'); so.thickness = .035; so.offset = 1; so.material_offset = 1; so.material_offset_rim = 1; so.use_even_offset = True
    us = [-1 + 2 * i / 20 for i in range(21)]; parts = [hull, tubes('gun', [([(u * LN * 1.06, s * (beam(u) + .008), top(u) + .012) for u in us], .030) for s in (-1, 1)], white), tubes('band', [([(u * LN * 1.05, s * (beam(u) * .985 + .02), top(u) - .085) for u in us[1:-1]], .011) for s in (-1, 1)], white)]
    parts += [boxes('bench', [((x, 0, .42), (.17, 2 * beam(x) - .06, .035), (0, 0, 0)) for x in (-.45, .12, .62)], inside, .01)]
    parts += [tubes('oars', [([(-.95, -.52, .52), (.2, -.36, .50), (1.0, -.22, .56)], .022), ([(-.8, .50, .52), (.3, .34, .50), (1.05, .20, .57)], .022)], white), boxes('blades', [((-1.12, -.545, .52), (.36, .13, .025), (.5, 0, .14)), ((-.97, .525, .52), (.36, .13, .025), (-.5, 0, -.14))], red, .01)]
    tx = bpy.data.curves.new('name', 'FONT'); tx.body = 'LUCKY'; tx.size = .21; tx.align_x = 'CENTER'; tx.align_y = 'CENTER'; to = link(bpy.data.objects.new('name', tx)); bpy.context.view_layer.update()
    nm = bpy.data.meshes.new_from_object(to.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(to); nm.materials.append(white)   # the name, laid on the hull's curved side
    for v in nm.vertices:
        x, z = v.co.x - .40, v.co.y + .255; u = x / 1.04; s_ = min(1, max(.02, (z - keel(u)) / (top(u) - keel(u))) ** (1 / 1.9)); v.co = (x, -beam(u) * min(1, 1 - (1 - s_) ** 2.2) - .052, z)
    parts.append(link(bpy.data.objects.new('name', nm)))
    if snow: parts.append(boxes('bsn', [((x, 0, .455), (.17, 2 * beam(x) - .1, .05), (0, 0, 0)) for x in (-.45, .12, .62)], SNOW, .02))
    p = W.G(392, 640); p.z = h1(p.x, p.y) - .03; place(parts, p, .84, math.radians(-14)); W.put('boat', *parts)
    if not snow: W.put('boat', *scatter('bgrass', [tuft_mesh(f'bt{i}', greens, 30, .06, (.08, .17), .0072, 170 + i) for i in range(3)], [(p + Vector((rnd.uniform(-.85, .85), -.36 - rnd.random() * .12 + 0, .01)), rnd.uniform(.7, 1.15), (0, 0, rnd.random() * 6), rnd.randrange(3)) for _ in range(40)]))

    # -- water lilies: pads, a bud, and the flower that opens --
    padm = [mat(f'pad{i}', srgb(c), .35, noise_amt=.2, noise_scale=5, coat=.2) for i, c in enumerate(['#5AA84A', '#74B84F', '#4A9648'])]
    def pad(r, k):
        vs, fs, N = [(0, 0, 0)], [], 30
        for q in (.55, 1.0):
            for i in range(N + 1): a = .16 + i / N * (6.283 - .32); vs.append((math.cos(a) * r * q, math.sin(a) * r * q, .004 + (.03 * r if q == 1 else 0) + .012 * math.sin(a * 6) * q * r))
        for i in range(N): fs += [(0, 1 + i, 2 + i), (1 + i, N + 2 + i, N + 3 + i, 2 + i)]
        return mesh('pad', vs, fs, padm[k % 3])
    for k, (x, y, r, a) in enumerate([(22, 566, .40, .4), (74, 604, .33, 2.6), (22, 626, .36, 4.6), (-46, 594, .42, 1.2), (-112, 622, .40, 3.0), (-22, 642, .22, 5.2), (58, 574, .24, 5.5), (-88, 570, .34, 2.0), (-160, 590, .3, .9), (48, 640, .24, .6)]):
        p = W.G(x, y, 0); o = pad(r, k); o.location = (p.x, p.y, WATER + .015); o.rotation_euler = (0, 0, a); W.put('lily', o)
        if snow: s = pad(r * .8, k); s.data.materials[0] = SNOW; s.location = (p.x, p.y, WATER + .035); s.rotation_euler = (0, 0, a); s.scale.z = 1.5; W.put('lily', s)
    def lily(group, x, y, s, open_=1.0, tint=0):
        c = W.G(x, y); c.z = WATER + .03; cols = [mat(f'{group}pt{q}', srgb(h), .45, sub=.35) for q, h in enumerate((['#FFC2DC', '#FF9CC6', '#FFE6F0'] if not snow else ['#EAF3FF', '#CFE2F7', '#FFFFFF']))]; pl = []
        for ring, (n, tilt, ln) in enumerate(((9, .18, 1.0), (8, .55, .94), (7, .95, .82), (5, 1.25, .62))):
            for i in range(n): a = i / n * 6.283 + ring * .35; el = tilt * open_ + (1 - open_) * 1.35; q = Euler((el, 0, a - math.pi / 2)); pl.append((c + Vector((math.cos(a), math.sin(a), 0)) * .05 * s, ln * s, q, ring % 3))
        W.put(group, *scatter(f'{group}{x}', [leaf_mesh(f'{group}{x}p{q}', m, .42, 1, -.18) for q, m in enumerate(cols)], pl), ball(f'{group}{x}c', c + Vector((0, 0, .09 * s)), (.17 * s, .17 * s, .12 * s), mat(f'{group}ce', srgb('#FFC928'), .6, sub=.2), 16))
    lily('flower', 76, 603, .27); lily('lily', -50, 592, .24); lily('lily', -116, 620, .17, .35); lily('lily', 26, 566, .15, .3)

    # -- the ducks: mother and three little ones --
    eye = mat('eye', (.01, .008, .006), .12); bill = mat('bill', srgb('#F79A2C'), .45); fl = 1.0
    W.put('duck', *place(duck('mother', mat('dw', srgb('#FFFDF6'), .7, sub=.25), bill, mat('dw2', srgb('#F1EADB'), .75, sub=.2), eye), Vector((*W.G(343, 521).xy, WATER)), 1.12))
    for k, (x, y) in enumerate([(377, 526), (393, 521), (410, 525)]): W.put(f'chick{k}', *place(duck(f'little{k}', mat(f'dy{k}', srgb('#FFD84A'), .75, sub=.25), bill, mat(f'dy2{k}', srgb('#F2BE2E'), .8, sub=.2), eye), Vector((*W.G(x, y).xy, WATER)), .56))

    # -- clouds, and soft grass at the glass --
    sky_clouds(W, ONLY, [(86, 120, 1.05, 5), (296, 214, .7, 8), (-96, 226, .85, 3), (500, 90, 1.0, 11)])
    if not snow: edge(W, rnd)
    W.casts = {'ground': ['reeds', 'bridge', 'willow', 'strands', 'boat', 'lily', 'flower', 'far'], 'willow': ['strands'], 'strands': ['willow'], 'boat': ['willow', 'strands'], 'lily': ['flower']}
    finish(W, OUT, ONLY, SPP)

if __name__ == '__main__': build()
