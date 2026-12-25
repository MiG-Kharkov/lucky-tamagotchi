# The Sakura dojo: a wooden veranda under a cherry tree, a lake and Mount Fuji far away, a gong.  day | dusk | night
# The other Japanese worlds (castle, castleGarden, dojoHall) take their helpers from here: from dojo import *
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from world import *
import numpy as np

def args():
    a = sys.argv[sys.argv.index('--') + 1:]
    return a[0], a[1], float(a[2]) if len(a) > 2 else 1.0, int(a[3]) if len(a) > 3 else 32, a[4].split(',') if len(a) > 4 and a[4] else None

# the same as W.render, but only the part of the frame where a piece is gets rendered: small things take seconds
def frame_of(W, objs):
    dg = bpy.context.evaluated_depsgraph_get(); x0, y0, x1, y1 = 1e9, 1e9, -1e9, -1e9
    for o in objs:
        if o.parent and o.parent.instance_type == 'FACES': continue                                     # a scattered thing: its host's faces say where
        if any(m.type == 'PARTICLE_SYSTEM' for m in o.modifiers): return None
        kids = [q for q in objs if q.parent == o]; r = 0.0
        if kids:
            vs = [o.matrix_world @ v.co for v in o.data.vertices]; big = max((f.area ** .5 for f in o.data.polygons), default=0) * max(o.matrix_world.to_scale())
            r = big * max(max(Vector(c).length for c in q.bound_box) for q in kids)
        else: e = o.evaluated_get(dg); vs = [e.matrix_world @ Vector(c) for c in e.bound_box]
        for v in vs:
            d = v.y - r + W.D
            if d < .5: return None
            m = r * W.k / d; x = 200 + v.x * W.k / (v.y + W.D); y = W.h + (W.H - v.z) * W.k / (v.y + W.D); x0, y0, x1, y1 = min(x0, x - m), min(y0, y - m), max(x1, x + m), max(y1, y + m)
    c = lambda v: min(1.0, max(0.0, v)); a = (c((x0 - 14 - X0) / WW), c((x1 + 14 - X0) / WW), c(1 - (y1 + 14 - Y0) / HH), c(1 - (y0 - 14 - Y0) / HH)); return a if a[1] - a[0] > .01 and a[3] - a[2] > .01 else None
def render(W, out, only=None, spp=56, quality=90):
    os.makedirs(out, exist_ok=True); bpy.context.view_layer.update(); every = [o for l in W.groups.values() for o in l]; R = W.sc.render
    for name, objs in W.groups.items():
        if only and name not in only: continue
        for o in every:
            shade = any(o in W.groups.get(g, []) for g in W.casts.get(name, [])); o.hide_render = (o not in objs and not shade) or o.get('proto_off', False); o.visible_camera = o in objs
            for m in o.modifiers:
                if m.type == 'PARTICLE_SYSTEM': m.show_render = o in objs
        try: f = frame_of(W, objs)
        except Exception as e: print('Error frame', name, e); f = None
        R.use_border = bool(f); R.use_crop_to_border = False
        if f: R.border_min_x, R.border_max_x, R.border_min_y, R.border_max_y = f
        W.sc.cycles.samples = spp; R.filepath = f'{out}/{name}.png'; bpy.ops.render.render(write_still=True); W.cut(out, name, quality)
    json.dump(W.places, open(f'{out}/places-{"_".join(only) if only else "all"}.json', 'w'))

# ---- helpers ----
# the sky as the scene's light and in every reflection: the horizon's colour, the zenith's, how strong
def sky_light(W, low, high, k=None):
    t = W.sc.world.node_tree; bg = t.nodes['Background']; co = t.nodes.new('ShaderNodeTexCoord'); s = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position = .0; r.color_ramp.elements[0].color = (*low, 1); r.color_ramp.elements[1].position = .55; r.color_ramp.elements[1].color = (*high, 1)
    t.links.new(co.outputs['Generated'], s.inputs[0]); t.links.new(s.outputs[2], r.inputs[0]); t.links.new(r.outputs[0], bg.inputs[0])
    if k: bg.inputs[1].default_value = k
# a mesh with a colour for every point (haze, snow on a mountain), a bit of its own light so that shade stays clean
def painted(name, vs, fs, cols, rough=.9, glow_=0.0, smooth_=True, m=None):
    o = mesh(name, vs, fs, None, smooth_); a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.array([(*c, 1) for c in cols], dtype=np.float32).ravel())
    if not m:
        m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; n = t.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'Col'
        t.links.new(n.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .2
        if glow_: t.links.new(n.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = glow_
    o.data.materials.append(m); return o
# thin leaves and petals: light comes through them; every copy gets its own tone between the colours
def petal_mat(name, cols, through=.45, glow_=.06, rough=.6):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new; L = t.links.new
    out, mx, tr, df, ad, em, oi, rp = N('ShaderNodeOutputMaterial'), N('ShaderNodeMixShader'), N('ShaderNodeBsdfTranslucent'), N('ShaderNodeBsdfPrincipled'), N('ShaderNodeAddShader'), N('ShaderNodeEmission'), N('ShaderNodeObjectInfo'), N('ShaderNodeValToRGB')
    e = rp.color_ramp.elements
    while len(e) < len(cols): e.new(.5)
    for i, c in enumerate(cols): e[i].position = i / max(1, len(cols) - 1); e[i].color = (*c, 1)
    L(oi.outputs['Random'], rp.inputs[0]); df.inputs['Roughness'].default_value = rough; mx.inputs[0].default_value = through; em.inputs[1].default_value = glow_
    for s in (tr, df, em): L(rp.outputs[0], s.inputs['Color'] if 'Color' in s.inputs else s.inputs['Base Color'])
    L(df.outputs[0], mx.inputs[1]); L(tr.outputs[0], mx.inputs[2]); L(mx.outputs[0], ad.inputs[0]); L(em.outputs[0], ad.inputs[1]); L(ad.outputs[0], out.inputs[0]); return m
# many tubes in one object: twigs, ropes, canes.  runs: [(points, radii)]
def tubes(name, runs, m, res=2):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = res; cu.resolution_u = 5; cu.use_fill_caps = True
    for pts, rad in runs:
        s = cu.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = True; s.order_u = min(4, len(pts))
        for p, co, r in zip(s.points, pts, rad if isinstance(rad, (list, tuple)) else [rad] * len(pts)): p.co = (*co, 1); p.radius = r
    o = link(bpy.data.objects.new(name, cu)); cu.materials.append(m); return o
# a turned thing: profile [(radius, height)…] round the z axis
def lathe(name, prof, m, seg=48, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    vs = [(r * math.cos(k / seg * 6.28318), r * math.sin(k / seg * 6.28318), z) for r, z in prof for k in range(seg)]
    fs = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(len(prof) - 1) for k in range(seg)]
    o = mesh(name, vs, fs, m); o.location = loc; o.rotation_euler = rot; o.scale = (scale,) * 3; return o
# boxes in one object: [(centre, size, turn round z)]; quick for planks, tiles, bars
def boxes(name, bs, m, bevel=.01, cols=None):
    vs, fs, cl = [], [], []
    for i, (c, s, *r) in enumerate(bs):
        q = len(vs); a = r[0] if r else 0; ca, sa = math.cos(a), math.sin(a)
        for dz in (-.5, .5):
            for dx, dy in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)): x, y = dx * s[0], dy * s[1]; vs.append((c[0] + x * ca - y * sa, c[1] + x * sa + y * ca, c[2] + dz * s[2]))
        fs += [(q + 3, q + 2, q + 1, q), (q + 4, q + 5, q + 6, q + 7), (q, q + 1, q + 5, q + 4), (q + 1, q + 2, q + 6, q + 5), (q + 2, q + 3, q + 7, q + 6), (q + 3, q, q + 4, q + 7)]
        if cols: cl += [cols[i]] * 8
    o = painted(name, vs, fs, cl, smooth_=False, m=m) if cols else mesh(name, vs, fs, m, False)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
    return o
# wood with a grain along one axis; planks painted with `painted` colours vary from board to board
def wood(name, c1, c2, axis='Y', rough=.45, coat=.0, scale=1.0, by_board=False, bump=.15):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; L = t.links.new
    co, mp, n, r = N('ShaderNodeTexCoord'), N('ShaderNodeMapping'), N('ShaderNodeTexNoise'), N('ShaderNodeValToRGB'); s = {'X': (.7, 16, 16), 'Y': (16, .7, 16), 'Z': (16, 16, .7)}[axis]
    mp.inputs['Scale'].default_value = tuple(x * scale for x in s); n.inputs['Detail'].default_value = 6; n.inputs['Roughness'].default_value = .6; n.inputs['Scale'].default_value = 1.0; n.inputs['Distortion'].default_value = .6
    r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .7; r.color_ramp.elements[0].color = (*c2, 1); r.color_ramp.elements[1].color = (*c1, 1)
    L(co.outputs['Object'], mp.inputs[0]); L(n.outputs['Fac'], r.inputs[0]); col = r.outputs[0]
    if by_board:
        v = N('ShaderNodeVertexColor'); v.layer_name = 'Col'; mu = N('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 1.0; L(r.outputs[0], mu.inputs[6]); L(v.outputs[0], mu.inputs[7]); col = mu.outputs[2]
        ad = N('ShaderNodeVectorMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = (37, 53, 71); L(v.outputs[0], ad.inputs[0]); L(mp.outputs[0], ad.inputs[2]); L(ad.outputs[0], n.inputs['Vector'])   # each board has its own grain
    else: L(mp.outputs[0], n.inputs['Vector'])
    L(col, b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .2
    if bump: bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02; L(n.outputs['Fac'], bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal'])
    return m
# still water: it mirrors what stands round it
def water_mat(name, col, rough=.06, wave=.25, scale=(1.2, 5, 1), trans=.0):
    m = mat(name, col, rough, trans=trans); t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Specular IOR Level'].default_value = .8
    co, mp, n, bp = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeMapping'), t.nodes.new('ShaderNodeTexNoise'), t.nodes.new('ShaderNodeBump')
    mp.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 3; bp.inputs['Strength'].default_value = wave; bp.inputs['Distance'].default_value = .1
    t.links.new(co.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs['Vector']); t.links.new(n.outputs['Fac'], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal']); return m

PINKS = [srgb('#FF96C0'), srgb('#FFB4D3'), srgb('#FFD0E4'), srgb('#FFF0F6')]
# a bunch of cherry blossoms: many five-petal flowers looking outwards from a ball of radius 1
def blossoms(name, m, n=13, petal=.42, seed=1):
    rnd = random.Random(seed); vs, fs = [], []
    for i in range(n):
        d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized(); c = d * rnd.uniform(.45, .95); q = (d + Vector((rnd.uniform(-.4, .4), rnd.uniform(-.4, .4), rnd.uniform(-.4, .4)))).to_track_quat('Z', 'Y'); s = petal * rnd.uniform(.8, 1.15); a0 = rnd.random() * 6.28
        for k in range(5):
            a = a0 + k * 1.2566; ca, sa = math.cos(a), math.sin(a); b = len(vs)
            for u, w, z in ((.05, .05, 0), (.55, .34, .1), (1.0, .26, .3)):
                for sg in (-1, 1): p = Vector((ca * u - sa * w * sg, sa * u + ca * w * sg, z)) * s; vs.append(tuple(c + q @ p))
            fs += [(b, b + 1, b + 3, b + 2), (b + 2, b + 3, b + 5, b + 4)]
    return mesh(name, vs, fs, m)
def bez(ps, n=14):   # a smooth line through a few points (Catmull–Rom)
    P_ = [Vector(p) for p in ps]; P_ = [P_[0] * 2 - P_[1]] + P_ + [P_[-1] * 2 - P_[-2]]; out = []
    for i in range(1, len(P_) - 2):
        a, b, c, d = P_[i - 1:i + 3]
        for k in range(n): t = k / n; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P_[-2]]
# a cherry tree by its boughs: [(points, thick at the root, at the tip, how many twigs, from where along it)], in metres
def sakura(name, boughs, bark, pm, seed=1, bunch=.17, twig=(1.0, 2.2), per=11, spread=.16, up=.35, protos=4):
    rnd = random.Random(seed); runs, pl = [], []
    for pts, r0, r1, n, t0 in boughs:
        L = bez(pts); m = len(L); wob = [Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * r0 * .16 for _ in L]
        runs.append(([p + w for p, w in zip(L, wob)], [r0 + (r1 - r0) * (i / (m - 1)) ** .75 for i in range(m)]))
        for j in range(n):
            t = t0 + (1 - t0) * (j + rnd.random()) / n; i = min(m - 2, int(t * (m - 1))); b = L[i]; along = (L[i + 1] - L[i]).normalized()
            d = (Vector((rnd.gauss(0, 1), rnd.gauss(0, .8), rnd.gauss(0, 1) + up)).normalized() + along * .75).normalized(); l = rnd.uniform(*twig) * (1.15 - .45 * t)
            droop = rnd.uniform(.05, .3); q = [b, b + d * l * .5 + Vector((0, 0, .05)), b + d * l + Vector((0, 0, -droop * l))]; line = bez(q, 5)
            rr = max(.012, r1 * .55); runs.append((line, [rr * (1 - .75 * k / (len(line) - 1)) for k in range(len(line))]))
            for k in range(per):
                u = .18 + .82 * (k + rnd.random()) / per; p = line[min(len(line) - 1, int(u * (len(line) - 1)))]
                p = p + Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))) * spread * (.6 + .6 * u); pl.append((p, bunch * rnd.uniform(.65, 1.3), (rnd.random() * 6, rnd.random() * 6, rnd.random() * 6), rnd.randrange(protos)))
    ob = scatter(name, [blossoms(f'{name}b{i}', pm, 13, .44, seed * 10 + i) for i in range(protos)], pl)
    return [tubes(name + 'w', runs, bark, 3)] + ob
# turn the sun: from which side it comes (degrees), how high, how strong, its colour
def sun_from(W, side, high, power=None, col=None, soft=3):
    o = bpy.data.objects['sun']; o.rotation_euler = (math.radians(90 - high), 0, math.radians(side)); o.data.angle = math.radians(soft)
    if power: o.data.energy = power
    if col: o.data.color = col
# a second, soft sun from the front, so that what faces us is never dull
def fill_from(W, side, high, power, col=(1, .93, .88), soft=30):
    l = bpy.data.lights.new('fill', 'SUN'); l.energy = power; l.color = col; l.angle = math.radians(soft); o = link(bpy.data.objects.new('fill', l)); o.rotation_euler = (math.radians(90 - high), 0, math.radians(side)); return o
# a cloud with a little light of its own: whiter, tinted by the hour
def bright_cloud(name, loc, size, seed, col=(1, .96, .97), k=.35):
    o = cloud(name, loc, size, seed); v = [n for n in o.data.materials[0].node_tree.nodes if n.type == 'PRINCIPLED_VOLUME'][0]; v.inputs['Emission Color'].default_value = (*col, 1); v.inputs['Color'].default_value = (*mix((1, 1, 1), col, .8), 1); v.inputs['Emission Strength'].default_value = k; return o
# single petals lying about
def petals_on(name, spots, pm, size=.03, seed=5):
    rnd = random.Random(seed); vs = [(-.3, -.5, .0), (.3, -.5, .0), (-.55, .1, .1), (.55, .1, .1), (-.3, .6, .22), (.3, .6, .22)]
    p = mesh(name + 'p', vs, [(0, 1, 3, 2), (2, 3, 5, 4)], pm); return scatter(name, [p], [(s, size * rnd.uniform(.7, 1.3), (rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), rnd.random() * 6.28), 0) for s in spots])
# a range of far hills: a wavy ridge, its foot lost in mist.  ridge(x) in metres, seen at depth y
def hills(name, depth, ridge, top, foot, half=None, glow_=.25, nx=150, rough_=.0, seed=0):
    half = half or depth * .78 + 10; vs, fs, cl, M = [], [], [], 12
    for j in range(M + 1):
        t = j / M
        for k in range(nx + 1):
            x = (k / nx * 2 - 1) * half; h = ridge(x); z = h * math.sin(t * 1.5708) + rough_ * h * noise.noise(Vector((x * 9 / half, t * 3 + seed, seed))) * t
            vs.append((x, depth - 6 + t * depth * .3, z - .2)); cl.append(mix(foot, top, sstep(.0, 1.0, t)))
    for j in range(M):
        for k in range(nx): q = j * (nx + 1) + k; fs.append((q, q + 1, q + nx + 2, q + nx + 1))
    return painted(name, vs, fs, cl, 1, glow_)
# Mount Fuji: long curved slopes, gullies, a cap of snow running down them
def fuji(name, W, peak, width, depth=300, rock='#6E7FC4', deep='#8FA0DA', snow_='#FFFFFF', foot='#D9D2F0', glow_=.3, snowline=.42, seed=4):
    top = W.at(*peak, depth); H = top.z; R_ = width / 2 * depth / W.k; nA, nR = 260, 46; vs, fs, cl = [], [], []; rk, dp, sn, ft = srgb(rock), srgb(deep), srgb(snow_), srgb(foot)
    crater = .085
    for i in range(nR + 1):
        u = i / nR; r = crater + (1 - crater) * u ** 1.35
        for k in range(nA + 1):
            a = math.pi + k / nA * math.pi                                   # the side that faces us
            g = noise.noise(Vector((math.cos(a) * 7.0, math.sin(a) * 7.0, seed))) + .55 * noise.noise(Vector((math.cos(a) * 19, math.sin(a) * 19, r * 2 + seed)))
            h = (1 - r) ** 1.75 * 1.18; h = min(h, (1 - crater) ** 1.75 * 1.18); h += g * .032 * math.sin(min(1, u * 2.2) * 1.5708) * (1 - u) ** .6; e = noise.noise(Vector((k * .21, seed, 2))) * .012 if i == 0 else 0
            vs.append((top.x + math.cos(a) * r * R_, depth - 6 + math.sin(a) * r * R_ * .35, H * (h + e)))
            line_ = snowline + g * .17 + .05 * noise.noise(Vector((k * .5, i * .3, 1))); s = sstep(line_ - .05, line_ + .05, h)
            cl.append(mix(mix(ft, mix(dp, rk, sstep(.2, .6, h)), sstep(.02, .30, h)), sn, s))
    for i in range(nR):
        for k in range(nA): q = i * (nA + 1) + k; fs.append((q, q + 1, q + nA + 2, q + nA + 1))
    return painted(name, vs, fs, cl, .95, glow_)

# land: a grid that is fine near us and coarse far off.  height(x, y), colour(x, y) in metres
def land(name, W, height, colour, y1=56, n=170, rough=.95, m=None, drop=None):
    vs, fs, cl = [], [], []
    for j in range(n + 1):
        y = -3.7 + (y1 + 3.7) * (j / n) ** 2.2; half = 5 + (y + 3.7) * .85
        for i in range(n + 1): x = (i / n * 2 - 1) * half; vs.append((x, y, height(x, y) - (drop(x, y) if drop else 0))); cl.append(colour(x, y))
    for j in range(n):
        for i in range(n): q = j * (n + 1) + i; fs.append((q, q + 1, q + n + 2, q + n + 1))
    return painted(name, vs, fs, cl, rough, m=m)
# a meadow's grass on it; keep(p) → how much of a tuft grows there (0: none)
def grass(name, W, height, keep, cols, n=16000, seed=3, h=(.06, .13), y0=436, far=50):
    rnd = random.Random(seed); ms = [mat(f'{name}{i}', srgb(c), .55) for i, c in enumerate(cols)]; tufts = [tuft_mesh(f'{name}t{i}', ms, 30, .055, h, .0072, i) for i in range(6)]; pl = []
    for _ in range(n):
        p = W.G(rnd.uniform(-215, 615), y0 + (806 - y0) * rnd.random() ** .8); k = keep(p)
        if k <= 0: continue
        p.z = height(p.x, p.y) - .01; s = rnd.uniform(.75, 1.35) * (1 + .5 * noise.noise(Vector((p.x * .9, p.y * .9, 0)))) * k; pl.append((p, s * (1 + max(0, 520 - (W.h + W.H * W.k / (p.y + W.D))) / far), (0, 0, rnd.random() * 6.28), rnd.randrange(6)))
    return scatter(name, tufts, pl)
# small round flowers with a yellow middle
def daisy_mesh(name, col, mid='#FFC928', N=8, wide=.24):
    vs, fs = [], []
    for k in range(N):
        an = k / N * 6.283; ca, sa = math.cos(an), math.sin(an); q = len(vs)
        for u, wv in ((.12, .10), (.62, wide), (1.0, wide * .5)): vs += [(ca * u - sa * wv, sa * u + ca * wv, .12 * u), (ca * u + sa * wv, sa * u - ca * wv, .12 * u)]
        fs += [(q, q + 1, q + 3, q + 2), (q + 2, q + 3, q + 5, q + 4)]
    f = mesh(name, vs, fs, mat(name, srgb(col), .5, sub=.2)); f.data.materials.append(mat(name + 'm', srgb(mid), .5)); b = ball(name + 'b', (0, 0, .1), (.22, .22, .13), f.data.materials[1], 12)
    bpy.context.view_layer.objects.active = f; f.select_set(True); b.select_set(True); bpy.ops.object.join(); f.select_set(False); return f

# ---------------------------------------------------------------- the dojo ----
def main():
    OUT, LIGHT, PX, SPP, ONLY = args(); W = World(PX, LIGHT); want = lambda n: not ONLY or n in ONLY; rnd = random.Random(11); night, dusk = LIGHT == 'night', LIGHT == 'dusk'
    sky_light(W, *{'day': ((1.0, .80, .82), (.46, .70, 1.0), .72), 'dusk': ((1.0, .50, .32), (.42, .36, .72), .8), 'night': ((.16, .20, .46), (.05, .08, .24), .9)}[LIGHT])
    if not night: sun_from(W, *((128, 44, 6.6) if not dusk else (170, 17, 2.7, (1.0, .50, .22), 9))); fill_from(W, -38, 38, 1.7 if not dusk else 1.1, (1, .93, .88) if not dusk else (1, .72, .62))       # it shines through the tree and throws its shade on the boards
    red = mat('lacquer', srgb('#D8382E'), .32, coat=.6, noise_amt=.18, noise_scale=3); black = mat('black', srgb('#2B2226'), .35, coat=.4); gold = mat('gold', srgb('#E9B04A'), .28, metal=1.0)
    bark = mat('bark', srgb('#7A5648'), .9, noise_amt=.5, noise_scale=7, color2=srgb('#4C3634')); pm = petal_mat('blossom', PINKS, glow_=.10 if not night else .03)
    EDGE = 508.0; dE = W.H * W.k / (EDGE - W.h); LOW = -.75      # the veranda's far edge, and how far below it the garden lies
    below = lambda x, d: Vector(((x - 200) * d / W.k, d - W.D, LOW))

    if want('ground'):
        # the boards run away from us, each its own tone, worn smooth
        bs, cl = [], []; w = .46
        for i in range(-34, 35):
            y = -3.7 - rnd.random() * 3
            while y < dE - W.D:
                l = rnd.uniform(3.2, 5.6); y1 = min(y + l, dE - W.D); v = rnd.uniform(.78, 1.08); bs.append(((i * w, (y + y1) / 2, -.05), (w - .014, y1 - y - .012, .1))); cl.append((v, v * rnd.uniform(.94, 1.0), v * rnd.uniform(.88, .98))); y = y1
        W.put('ground', boxes('floor', bs, wood('boards', srgb('#D89A62'), srgb('#A66A40'), 'Y', .34, .25, by_board=True), .012, cl), box('under', (0, (dE - W.D) / 2 - 3, -.2), (44, dE - W.D + 6, .1), black, bevel=0))
        beam = wood('beam', srgb('#7B4A32'), srgb('#5A3426'), 'X', .4, .2); yE = dE - W.D
        W.put('ground', box('edge', (0, yE + .12, .02), (44, .34, .2), beam, bevel=.05))
        # a low red railing with golden caps, open in the middle
        for a, b in ((-13.5, -4.6), (4.6, 13.5)):
            for x in np.linspace(a, b, 5): W.put('ground', cyl(f'post{x:.1f}', (x, yE + .1, .62), .13, 1.3, red, bevel=.02), lathe(f'cap{x:.1f}', [(.0, .42), (.03, .36), (.1, .25), (.135, .15), (.1, .06), (.15, .03), (.15, -.04), (.0, -.05)], gold, 20, (x, yE + .1, 1.3)))
            for z, r in ((1.02, .075), (.6, .05)): W.put('ground', cyl(f'rail{a}{z}', ((a + b) / 2, yE + .1, z), r, b - a, red, rot=(0, math.pi / 2, 0)))
        # the garden below: moss with fallen petals, round azaleas, the lake with its far shore in it
        moss = mat('moss', srgb('#7FAE4C'), .95, noise_amt=.35, noise_scale=.5, color2=srgb('#5E9444'))
        W.put('ground', mesh('lawn', [(-60, yE, LOW), (60, yE, LOW), (70, 50, LOW - .05), (-70, 50, LOW - .05)], [(0, 1, 2, 3)], moss))
        W.put('ground', mesh('lake', [(-420, 44, LOW - .1), (420, 44, LOW - .1), (420, 500, LOW - .1), (-420, 500, LOW - .1)], [(0, 1, 2, 3)], water_mat('water', {'day': srgb('#6FB6D8'), 'dusk': srgb('#8A7FB8'), 'night': srgb('#1E2A5E')}[LIGHT], .05, .10, (.10, .5, 1))))
        greens = [petal_mat(f'az{i}', [srgb(c) for c in cs], .2, .03) for i, cs in enumerate([('#4F8A3C', '#6FA848', '#8CC25A'), ('#E85A92', '#FF86B0', '#FFB0CC')])]
        shrubs = [(-150, 26, 1.9, 0), (-92, 23.5, 1.35, 1), (-20, 27, 1.5, 0), (120, 25, 1.0, 1), (168, 27, 1.4, 0), (292, 24.5, 1.15, 0), (440, 25, 1.5, 1), (512, 24, 1.8, 0), (580, 27, 2.0, 0), (330, 30, 1.5, 1), (60, 32, 1.6, 0)]
        lf = [leaf_mesh(f'lf{i}', g, .7, 1, .2) for i, g in enumerate(greens)]; pl = []
        for x, d, r, k in shrubs:
            c = below(x, d)
            for _ in range(int(900 * r)):
                v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), abs(rnd.gauss(0, .8)))).normalized(); p = c + Vector((v.x * r, v.y * r, v.z * r * .82)) * rnd.uniform(.88, 1.03); q = (v + Vector((0, 0, .5))).to_track_quat('Y', 'Z').to_euler(); q.x += rnd.uniform(-.6, .6); q.y += rnd.uniform(-1, 1)
                pl.append((p, rnd.uniform(.13, .22), q, k if rnd.random() < .82 else 0))
            W.put('ground', ball('core', tuple(c + Vector((0, 0, .1))), (r * .9, r * .9, r * .74), mat('core', srgb('#3E6A34') if k == 0 else srgb('#C24E7E'), 1), 16))
        W.put('ground', *scatter('azalea', lf, pl))
        # petals on the boards and on the moss
        sp = [W.G(rnd.uniform(-190, 590), 512 + 262 * rnd.random() ** 1.3, .012) for _ in range(170)] + [W.G(rnd.gauss(400, 70), rnd.uniform(515, 700), .012) for _ in range(90)]
        W.put('ground', *petals_on('fallen', [p for p in sp if (p - W.G(200, 650)).length > 1.3], pm, .062))
        W.put('ground', *petals_on('fallen2', [below(rnd.uniform(-200, 600), rnd.uniform(22, 48)) + Vector((0, 0, .04)) for _ in range(700)], pm, .12))
        # a round woven mat: his place
        c = W.G(200, 652); rush = mat('rush', srgb('#A9B77A'), .85, noise_amt=.2, noise_scale=30); rim = mat('rim', srgb('#E0678F'), .7); prof = []
        for i in range(26): r = .02 + i * .041; prof += [(r, .045), (r + .02, .08)]
        W.put('ground', lathe('mat', prof + [(1.09, .055)], rush, 90, c), lathe('matrim', [(1.07, .0), (1.07, .075), (1.11, .095), (1.17, .09), (1.2, .05), (1.2, 0)], rim, 90, c))

    if want('gong') or want('disc'):
        b = W.G(60, 553); s = W.unit(553); T = lambda x, y, z: b + Vector((x, y, z))        # s: metres in one drawing unit here
        half, top = 54 * s, 178 * s
        for sg in (-1, 1):
            W.put('gong', cyl(f'gp{sg}', T(sg * half, 0, top / 2), .115, top, red, r2=.095), cyl(f'gb{sg}', T(sg * half, 0, .12), .16, .26, black, bevel=.03), box(f'gf{sg}', T(sg * half, 0, .05), (.36, 1.0, .1), black, bevel=.03), lathe(f'gr{sg}', [(.0, .02), (.125, .02), (.125, -.06), (0, -.06)], gold, 24, T(sg * half, 0, top * .62)))
        def bow(name, z, hw, up, th, dp, m):    # a beam that turns up at its ends
            N = 24; vs, fs = [], []
            for i in range(N + 1):
                u = i / N * 2 - 1; x = u * hw; zz = z + up * abs(u) ** 2.6
                for dy, dz in ((-dp, -th), (dp, -th), (dp, th), (-dp, th)): vs.append((x, dy, zz + dz))
            for i in range(N):
                for k in range(4): q = i * 4; fs.append((q + k, q + (k + 1) % 4, q + 4 + (k + 1) % 4, q + 4 + k))
            fs += [(3, 2, 1, 0), (N * 4, N * 4 + 1, N * 4 + 2, N * 4 + 3)]; o = mesh(name, vs, fs, m, False); o.location = b; bv = o.modifiers.new('b', 'BEVEL'); bv.width = .025; bv.segments = 3; bv.limit_method = 'ANGLE'; bv.angle_limit = .7; return W.put('gong', o)
        bow('g1', top, half * 1.36, .17, .085, .15, red); bow('g2', top + .13, half * 1.44, .19, .05, .19, black); bow('g3', top - .42, half * 1.16, .0, .065, .08, red)
        for sg in (-1, 1): W.put('gong', box(f'ge{sg}', T(sg * half * 1.44, 0, top + .13 + .19), (.05, .42, .14), gold, bevel=.02))
        # the bronze: a lip, a hammered ring, the boss that sounds
        R0 = 38 * s; bronze = mat('bronze', srgb('#E0A04A'), .3, metal=1.0, noise_amt=.12, noise_scale=4, color2=srgb('#C98638')); t = bronze.node_tree; vo = t.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 11; bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .22; bp.inputs['Distance'].default_value = .02; t.links.new(vo.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], t.nodes['Principled BSDF'].inputs['Normal'])
        prof = [(0, .20), (.07, .195), (.15, .16), (.2, .10), (.235, .06), (.26, .045), (.55, .03), (.58, .05), (.62, .05), (.65, .03), (.86, .02), (.92, .06), (.97, .06), (1.0, .02), (1.0, -.12), (.9, -.14)]
        zc = top - .52 - R0; W.put('disc', lathe('disc', [(r * R0, z * R0) for r, z in prof], bronze, 72, T(0, -.02, zc), (math.pi / 2, 0, 0)))
        cord = mat('cord', srgb('#7A3FA0'), .7)
        for sg in (-1, 1):
            W.put('disc', tubes(f'rope{sg}', [([T(sg * R0 * .55, 0, top - .36), T(sg * R0 * .55, -.05, zc + R0 * .84)], .028)], cord)); W.put('gong', tubes(f'tas{sg}', [([T(sg * half * 1.12, -.1, top - .42), T(sg * half * 1.12, -.12, top - .72)], .02)], cord), lathe(f'tb{sg}', [(0, .06), (.05, .03), (.055, -.02), (.035, -.05), (.07, -.3), (0, -.3)], gold, 16, T(sg * half * 1.12, -.12, top - .74)))

    if want('lamp'):
        b = W.G(352, 574); T = lambda x, y, z: b + Vector((x, y, z)); dk = wood('dark', srgb('#5A3828'), srgb('#3E2620'), 'Z', .4, .3); warm = (1.0, .62, .26); pap = mat('paper', srgb('#FFF1D6'), .8, emit=((1.0, .60, .26), {'day': .25, 'dusk': 1.1, 'night': 2.4}[LIGHT])); h, r = 1.42, .27
        for x in (-r, r):
            for y in (-r, r): W.put('lamp', box('lp', T(x, y, h / 2), (.05, .05, h), dk, bevel=.01))
        W.put('lamp', box('pap', T(0, 0, .86), (r * 1.9, r * 1.9, .94), pap, bevel=.01), box('lt', T(0, 0, h + .02), (.72, .72, .06), dk, bevel=.02), box('lm', T(0, 0, .38), (.6, .6, .05), dk, bevel=.01), box('lb', T(0, 0, .05), (.7, .7, .08), dk, bevel=.02), lathe('knob', [(0, .1), (.05, .08), (.06, .04), (.03, 0), (0, 0)], gold, 16, T(0, 0, h + .05)))
        W.put('lamp', boxes('bars', [(T(x, -r - .005, .86), (.018, .02, .94)) for x in (-.09, .09)] + [(T(0, -r - .005, z), (.5, .02, .018)) for z in (.62, .86, 1.1)] + [(T(-r - .005, y, .86), (.02, .018, .94)) for y in (-.09, .09)], dk, 0))
    if LIGHT != 'day':
        l = bpy.data.lights.new('lampl', 'POINT'); l.energy = 26 if dusk else 60; l.color = (1, .62, .28); l.shadow_soft_size = .3; o = link(bpy.data.objects.new('lampl', l)); o.location = W.G(352, 574) + Vector((0, -.6, .8))

    if want('tree'):
        base = W.G(392, 541); D = base.y + W.D; A = lambda x, y, dd=0: W.at(x, y, D + dd)
        boughs = [([base + Vector((0, 0, -.1)), A(389, 478), A(376, 418), A(368, 360), A(376, 300)], .40, .27, 0, 1), ([A(370, 372), A(346, 316), A(318, 262), A(280, 206, -.4), A(222, 158, -.8), A(150, 120, -1.1), A(84, 108, -1.3)], .24, .035, 40, .28), ([A(318, 262), A(330, 200, .4), A(312, 130, .6), A(270, 62, .6), A(214, 14, .4)], .14, .03, 28, .2),
                  ([A(376, 300), A(384, 210), A(372, 120), A(384, 20), A(372, -74)], .23, .035, 40, .12), ([A(380, 268), A(430, 200, .4), A(494, 150, .6), A(566, 124, .4), A(640, 120)], .19, .035, 38, .16), ([A(374, 392), A(430, 330, -.5), A(484, 292, -.9), A(548, 280, -1.1), A(612, 290, -1.2)], .16, .03, 30, .28), ([A(384, 150), A(440, 80, .5), A(500, 20, .7), A(560, -40, .7)], .14, .03, 30, .08), ([A(354, 330), A(328, 306, -.8), A(304, 304, -1.2)], .08, .02, 12, .3),
                  ([A(372, 130), A(330, 40, -.4), A(290, -40, -.6)], .11, .025, 18, .15), ([A(440, 200), A(520, 220, .6), A(600, 210, .6)], .10, .025, 20, .1)]
        W.put('tree', *sakura('cherry', boughs, bark, pm, 3, bunch=.145, twig=(.7, 1.7), per=15, spread=.13))
        # the hole in the boards: a frame of beams, moss and petals inside
        fr = wood('frame', srgb('#7B4A32'), srgb('#5A3426'), 'X', .4, .2); q = .78
        W.put('treehole', boxes('hole', [((base.x, base.y - q, .04), (q * 2 + .16, .16, .12)), ((base.x, base.y + q, .04), (q * 2 + .16, .16, .12)), ((base.x - q, base.y, .04), (.16, q * 2, .12)), ((base.x + q, base.y, .04), (.16, q * 2, .12))], fr, .02))
        W.groups['tree'] += W.groups.pop('treehole'); W.put('tree', blob('mossy', [((0, 0, 0), (.72, .72, .13)), ((.2, -.2, .03), (.4, .35, .12)), ((-.25, .1, .02), (.4, .4, .12))], res=.05)); mo = W.groups['tree'][-1]; mo.location = base + Vector((0, 0, .0)); mo.data.materials.append(mat('mossb', srgb('#7DA843'), .95, noise_amt=.4, noise_scale=9)); W.put('tree', *petals_on('fallen3', [base + Vector((rnd.uniform(-.65, .65), rnd.uniform(-.7, .2), .13)) for _ in range(26)], pm, .06))
        if night: l = bpy.data.lights.new('up', 'AREA'); l.energy = 1500; l.color = (1.0, .66, .52); l.size = 3; o = link(bpy.data.objects.new('up', l)); o.location = A(330, 500, -5); o.rotation_euler = ((A(380, 120) - o.location)).to_track_quat('-Z', 'Y').to_euler()

    H = {'day': 0, 'dusk': 1, 'night': 2}[LIGHT]
    if want('fuji'):
        W.put('fuji', fuji('fuji', W, (172, 208), 780, 300, *[('#4F6AC2', '#6F8AD6', '#FFFFFF', '#C3CCF0'), ('#7A5FA8', '#9C78B8', '#FFD9C8', '#F2B9B4'), ('#38406E', '#444C80', '#B8C6F2', '#565E94')][H], glow_=[.34, .42, .12][H], snowline=[.50, .46, .44][H]))
    if want('far'):
        a, b, c = [('#93A8DA', '#DCD6F0'), ('#9A7FB4', '#F0B4B0'), ('#2E3C7C', '#46569A')][H], [('#86B5B0', '#CFE0E4'), ('#8A7098', '#D99AA0'), ('#25356A', '#384A86')][H], [('#7DB06E', '#B9D3A0'), ('#7C6A7E', '#B98890'), ('#1E3056', '#2C4270')][H]
        for i, (cs, d, hh, k) in enumerate([(a, 230, 15, 3.0), (b, 170, 9.5, 4.0), (c, 128, 4.6, 5.0)]):
            hf = d * .78 + 10; W.put('far', hills(f'hill{i}', d, lambda x: hh * (.62 + .55 * noise.noise(Vector((x / hf * k + i * 9.1, i * 3.3, 1))) + .10 * noise.noise(Vector((x / hf * k * 7, i, 4)))), srgb(cs[0]), srgb(cs[1]), hf, [.28, .22, .14][H], rough_=.25, seed=i))
        # cherry orchards along the far shore, pink clouds with a few pines between them
        pk = [petal_mat(f'op{i}', [srgb(x) for x in cs], .3, [.16, .1, .03][H]) for i, cs in enumerate([('#FF9CC0', '#FFB8D2', '#FFD6E6'), ('#6E9E6E', '#83B07C', '#9CC38C')])]; pr = [blossoms('orch0', pk[0], 10, .6, 31), blossoms('orch1', pk[1], 10, .5, 32)]; pl = []
        for i in range(74):
            x = rnd.uniform(-215, 615); d = rnd.uniform(108, 126); c0 = W.G(x, W.h + W.H * W.k / d); r = rnd.uniform(1.6, 3.4); k = 1 if rnd.random() < .22 else 0
            if k: r *= .8
            for _ in range(70):
                v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized() * rnd.random() ** .3; pl.append((c0 + Vector((v.x * r * 1.15, v.y * r, r * .75 + v.z * r * .8 * (1.5 if k else 1))), rnd.uniform(.45, .8), (rnd.random() * 6, rnd.random() * 6, 0), k))
        W.put('far', *scatter('orchard', pr, pl))
    for k, (x, y, sz, sd) in enumerate([(62, 26, .95, 3), (-112, 150, 1.1, 5), (486, 366, .7, 8)]):
        if want(f'cloud{k}'): W.put(f'cloud{k}', bright_cloud(f'cloud{k}', W.at(x, y, 14), sz * 1.5, sd, *[((1, .97, .98), 1.0), ((1, .66, .56), .4), ((.5, .6, 1), .06)][H]))
    W.casts = {'ground': ['tree', 'gong', 'disc', 'lamp', 'fuji', 'far'], 'gong': ['tree', 'disc'], 'disc': ['tree', 'gong']}
    render(W, OUT, ONLY, SPP)

if __name__ == '__main__': main()
