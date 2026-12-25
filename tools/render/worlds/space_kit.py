# What the worlds of the night sky and the dinosaurs' valley share besides world.py: materials built from nodes, leaves
# that let light through, rocks, cratered ground, groves, planets that stay round.
from world import *
import mathutils

C = lambda h, k=1.0: tuple(v * k for v in srgb(h))
class Mat:   # a material built from nodes, shortly written: M.n('TexNoise', Scale=3, Vector=socket)
    def __init__(self, name, rough=.9, color=None, metal=0.0):
        self.m = bpy.data.materials.new(name); self.m.use_nodes = True; self.t = self.m.node_tree; self.b = self.t.nodes['Principled BSDF']; self.out = self.t.nodes['Material Output']; self.b.inputs['Roughness'].default_value = rough; self.b.inputs['Metallic'].default_value = metal
        if color: self.b.inputs['Base Color'].default_value = (*color, 1)
    def n(self, kind, **k):
        x = self.t.nodes.new('ShaderNode' + kind)
        for i, v in k.items():
            i = i.replace('_', ' '); s = x.inputs[int(i)] if i.isdigit() else x.inputs[i]
            if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, s)
            else: s.default_value = v
        return x
    def ln(self, a, b): self.t.links.new(a, self.b.inputs[b] if isinstance(b, str) else b)
    def math(self, op, a, b=0.0): x = self.n('Math', **{'0': a, '1': b}); x.operation = op; return x.outputs[0]
    def ramp(self, fac, stops):
        r = self.n('ValToRGB'); self.ln(fac, r.inputs[0]); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for x, (p, c) in zip(e, stops): x.position = p
        for x, (p, c) in zip(e, stops): x.color = (*c, 1)
        return r
    def noise(self, vec, scale, detail=5, rough=.5, dist=0.0): return self.n('TexNoise', Vector=vec, Scale=scale, Detail=detail, Roughness=rough, Distortion=dist).outputs[0]
    def co(self, k='Object'): return self.n('TexCoord').outputs[k]
    def bump(self, h, strength=.3, dist=.03): self.ln(self.n('Bump', Strength=strength, Distance=dist, Height=h).outputs[0], 'Normal')
    def rim(self, color, k=.4, blend=.4, pw=3): self.b.inputs['Emission Color'].default_value = (*color, 1); self.ln(self.math('MULTIPLY', self.math('POWER', self.n('LayerWeight', Blend=blend).outputs['Facing'], pw), k), 'Emission Strength')
# a leaf or a blade lets the light behind it through
def leafy(name, color, thru=.5, rough=.5):
    M = Mat(name, rough, color); x = M.n('MixShader', **{'0': thru, '1': M.b.outputs[0], '2': M.n('BsdfTranslucent', Color=(*color, 1)).outputs[0]}); M.ln(x.outputs[0], M.out.inputs[0]); return M.m
# dust or stone: two tones, and a fine grain
def dust(name, light, dark, bump=.25, scale=.7, grain=14):
    M = Mat(name, .95); co = M.co(); c = M.ramp(M.noise(co, scale, 6, .6), [(.32, C(dark)), (.68, C(light))]); M.ln(c.outputs[0], 'Base Color')
    M.bump(M.math('ADD', M.noise(co, grain, 6, .7), M.math('MULTIPLY', M.noise(co, grain * 3.4, 3, .6), .5)), bump); return M.m
def rock(name, loc, r, m, seed=1, flat=.7):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, location=(0, 0, 0)); o = bpy.context.object; o.name = name; sd = Vector((seed * 3.7, seed, 0))
    for v in o.data.vertices:
        p = v.co.normalized(); k = 1 + .42 * noise.noise(p * 1.1 + sd) + .16 * noise.noise(p * 2.7 + sd) + .05 * noise.noise(p * 7 + sd); v.co = Vector((p.x * 1.2, p.y, p.z * flat)) * k * r
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.append(m); o.location = loc; return o
# the ground as a net even on the screen: fine near, wide far; height(x, y) in metres
def net_ground(W, height, m, step=2.4, top=434.0, bottom=812, name='ground'):
    vs, fs = [], []; xs = [-236 + i * step for i in range(int(872 / step) + 1)]; ys = []; y = top
    while y < bottom: ys.append(y); y += step * (.35 + .65 * min(1, (y - W.h) / 60))
    for y in ys:
        for x in xs: p = W.G(x, y); vs.append((p.x, p.y, height(p.x, p.y)))
    n = len(xs)
    for j in range(len(ys) - 1):
        for i in range(n - 1): q = j * n + i; fs.append((q, q + n, q + n + 1, q + 1))
    return mesh(name, vs, fs, m)
# what craters (centre, radius, depth) add to the ground's height
def hollows(x, y, cr):
    h = 0
    for p, r, d in cr:
        q = math.hypot(x - p.x, y - p.y) / r
        if q < 2.2:
            q *= 1 + .07 * noise.noise(Vector((x * 1.4, y * 1.4, 8)))
            h += (d * (min(1, q) ** 2.4 - 1) if q < 1 else 0) + d * .42 * math.exp(-((q - 1.02) / (.16 if q < 1.02 else .38)) ** 2)
    return h
# worn mountains along the horizon, a gap of lower ones in the middle
def mountains(name, y, hh, m, seed=0, low=.35, N=260, M_=26, sharp=1.94):
    vs, fs = [], []; half = y * .85 + 10
    def ridge(x):
        t = x / half; v = sum((1 - abs(noise.noise(Vector((x * 5.2 / half * 2 ** o_ + seed * 9.7, 3.3 * seed + o_, 0))) * 2)) * .5 ** o_ / sharp for o_ in range(5)); return hh * (.18 + .85 * max(0, v - .28)) * (1.0 - low * math.exp(-(t / .32) ** 2))
    for j in range(M_ + 1):
        t = j / M_
        for k in range(N + 1): x = (k / N * 2 - 1) * half; q = ridge(x + .25 * hh * noise.noise(Vector((x * .5 / hh, t * 3, seed)))) * math.sin(t * math.pi / 2) ** 1.5; vs.append((x, y + t * hh * 1.6, q + .07 * hh * noise.noise(Vector((x * 1.6 / hh, t * 5, 7))) * t - .1))
    for j in range(M_):
        for k in range(N): q = j * (N + 1) + k; fs.append((q, q + 1, q + N + 2, q + N + 1))
    return mesh(name, vs, fs, m)
# a ball far from the picture's middle comes out as an egg: this presses it back
def rounded(W, o, x, y):
    dx, dy = (x - 200) / W.k, -(y - W.h) / W.k; r = math.hypot(dx, dy); c = 1 / math.sqrt(1 + r * r); f = math.atan2(dy, dx); T = Matrix.Translation(o.location); R_ = Matrix.Rotation(-f, 4, 'Y')
    bpy.context.view_layer.update(); mw = o.matrix_world.copy(); o.data.transform(mw.inverted() @ T @ R_ @ Matrix.Diagonal((c, 1, 1, 1)) @ R_.inverted() @ T.inverted() @ mw); return o
# round trees far off: all their leaves are one scatter; trees: (foot, radius, height)
def grove(name, trees, mats, n=420, size=.17, seed=1):
    rn = random.Random(seed); protos = [leaf_mesh(f'{name}p{i}', m, .7) for i, m in enumerate(mats)]; pl = []
    for foot, r, h in trees:
        lumps = [(Vector((rn.uniform(-.45, .45) * r, rn.uniform(-.3, .3) * r, h * rn.uniform(.35, .8))), r * rn.uniform(.45, .7)) for _ in range(6)]
        for _ in range(int(n * r * r)):
            c, q = rn.choice(lumps); v = Vector((rn.gauss(0, 1), rn.gauss(0, 1), rn.gauss(0, 1))).normalized(); pl.append((foot + c + v * q * rn.random() ** .2, size * rn.uniform(.7, 1.3), (rn.random() * 6, rn.random() * 6, rn.random() * 6), rn.randrange(len(mats))))
    return scatter(name, protos, pl)
