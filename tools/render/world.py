# The kit of the worlds. A world is an 800×980 picture around the old 400×700 drawing: x from -200 to 600, y from -200
# to 780, the same units as the drawings, so spots, decorations and scenes keep their places. Layers, back to front:
#   sky (a gradient, a glow), far (hills, woods), ground (what Lucky sits on), then single things that answer taps, and
#   near (soft grass at the bottom edge). Each is rendered alone with nothing behind it, so the game can slide them
#   against each other and move the things.
# The camera looks a little down at a real ground: W(x, y) is the point of the ground seen at the drawing's (x, y).
import bpy, math, random, os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import Matrix, Euler

X0, Y0, WW, HH = -200, -200, 800, 980
HORIZON = 430.0        # where the ground meets the sky on the drawing
CAM_H, FOCAL = 2.6, None
SC = 100.0             # drawing units per metre at Lucky's feet (y = 640)

class World:
    def __init__(self, px=2.0, light='day', horizon=HORIZON):
        self.sc = sc = reset(); self.px, self.light, self.h = px, light, horizon
        sc.cycles.use_denoising = True; sc.cycles.volume_bounces = 14; sc.cycles.volume_step_rate = 1.0
        sc.render.use_simplify = False
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
        # a level camera with the picture shifted: verticals stay upright, the horizon sits where the drawing has it
        self.f = (640 - horizon) / SC / CAM_H                 # tan of the angle down to Lucky's feet, per metre of depth 1
        self.d0 = 1 / self.f * 0 + CAM_H * SC / (640 - horizon) * 1.0
        # at depth d a metre is k/d drawing units; at Lucky's depth D a metre is SC units and the ground is 640-horizon below
        self.D = 6.0; self.k = SC * self.D; self.H = (640 - horizon) / SC
        cam.location = (0, -self.D, self.H); cam.rotation_euler = (math.pi / 2, 0, 0)
        c = cam.data; c.type = 'PERSP'; c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36.0
        c.lens = 36.0 * self.k / WW
        c.shift_x = 0; c.shift_y = -((Y0 + HH / 2) - horizon) / WW
        c.clip_end = 2000
        sc.render.resolution_x, sc.render.resolution_y = int(WW * px), int(HH * px)
        self.cam = cam; self.groups = {}; self.places = {}; self.casts = {}   # casts: {layer: [things whose shadow falls on it]}
        self.lights()
    # the ground's point seen at the drawing's (x, y); up: how many metres above the ground it stands
    def G(self, x, y, up=0.0):
        d = self.H * self.k / max(2.0, y - self.h); return Vector(((x - 200) * d / self.k, d - self.D, up))
    def at(self, x, y, depth): return Vector(((x - 200) * depth / self.k, depth - self.D, self.H - (y - self.h) * depth / self.k))
    def unit(self, y): return self.H / max(2.0, y - self.h)          # metres per drawing unit for a thing standing at y
    def lights(self):
        L = {  # key colour and strength, direction it comes from, sky light
            'day':   dict(sun=(1.0, .90, .74), p=6.4, rot=(52, 0, -46), sky=(.60, .80, 1.0), s=.62, exp=.42),
            'dusk':  dict(sun=(1.0, .55, .28), p=3.4, rot=(76, 0, -58), sky=(.72, .58, .82), s=.7, exp=.3),
            'night': dict(sun=(.55, .68, 1.0), p=1.05, rot=(42, 0, 40), sky=(.10, .15, .36), s=.75, exp=.45),
            'snownight': dict(sun=(.55, .68, 1.0), p=.95, rot=(42, 0, 40), sky=(.13, .19, .44), s=.85, exp=.55),
            'snow':  dict(sun=(1.0, .90, .78), p=2.7, rot=(62, 0, -45), sky=(.70, .82, 1.0), s=.9, exp=.2),
        }[self.light]
        s = bpy.data.lights.new('sun', 'SUN'); s.energy = L['p']; s.color = L['sun']; s.angle = math.radians(4)
        o = bpy.data.objects.new('sun', s); o.rotation_euler = tuple(math.radians(a) for a in L['rot']); self.sc.collection.objects.link(o)
        w = bpy.data.worlds.new('w'); self.sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']
        bg.inputs[0].default_value = (*L['sky'], 1); bg.inputs[1].default_value = L['s']
        self.sc.view_settings.exposure = L['exp']; self.L = L
    def put(self, group, *objs):
        self.groups.setdefault(group, []).extend(objs); return objs[0] if objs else None
    def render(self, out, only=None, spp=64, quality=84):
        os.makedirs(out, exist_ok=True); every = [o for l in self.groups.values() for o in l]
        for name, objs in self.groups.items():
            if only and name not in only: continue
            for o in every:
                shade = any(o in self.groups.get(g, []) for g in self.casts.get(name, []))
                o.hide_render = (o not in objs and not shade) or o.get('proto_off', False); o.visible_camera = o in objs
                for m in o.modifiers:
                    if m.type == 'PARTICLE_SYSTEM': m.show_render = o in objs
            self.sc.cycles.samples = spp; r = self.sc.render; r.filepath = f'{out}/{name}.png'; mine = not r.use_border; f = None
            if mine and name not in ('ground', 'far', 'near', 'sky'):
                try: bpy.context.view_layer.update(); f = self.frame_of(objs)
                except Exception as e: print('no frame for', name, e)
            if f: r.use_border = True; r.use_crop_to_border = False; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = f
            bpy.ops.render.render(write_still=True)
            if f:
                r.use_border = False
                if self.touches(r.filepath, f): print('cut by its frame, whole picture again:', name); bpy.ops.render.render(write_still=True)
            self.cut(out, name, quality)
        f = f'{out}/places-{"_".join(only) if only else "all"}.json'; json.dump(self.places, open(f, 'w'))
    # the part of the picture where these things can be, as Cycles' border; None: could be anywhere
    def frame_of(self, objs):
        dg = bpy.context.evaluated_depsgraph_get(); x0, y0, x1, y1 = 1e9, 1e9, -1e9, -1e9
        for o in objs:
            if o.type not in ('MESH', 'CURVE', 'SURFACE', 'FONT', 'META') or any(m.type == 'NODES' or (m.type == 'PARTICLE_SYSTEM' and (m.particle_system.settings.type != 'HAIR' or m.particle_system.settings.render_type != 'PATH')) for m in o.modifiers) or o.instance_type == 'COLLECTION': return None
            if o.parent and o.parent.instance_type in ('FACES', 'VERTS'):
                if o.parent in objs: continue                                   # a scattered thing: its host says where
                return None
            kids = [q for q in objs if q.parent == o] if o.instance_type in ('FACES', 'VERTS') else []; r = 0.0
            if kids:
                vs = [o.matrix_world @ v.co for v in o.data.vertices]; big = max(1.0, max((q.area ** .5 for q in o.data.polygons), default=1)) * max(o.matrix_world.to_scale())
                r = big * max(max(Vector(c).length for c in q.bound_box) * max(q.scale) + q.location.length for q in kids)
            else: e = o.evaluated_get(dg); vs = [e.matrix_world @ Vector(c) for c in e.bound_box]
            r += max([m.particle_system.settings.hair_length * 1.2 * max(o.matrix_world.to_scale()) for m in o.modifiers if m.type == 'PARTICLE_SYSTEM'], default=0)     # fur stands out of it
            for v in vs:
                d = v.y - r + self.D
                if d < .5: return None
                m = r * self.k / d; d = v.y + self.D; x = 200 + v.x * self.k / d; y = self.h + (self.H - v.z) * self.k / d
                x0, y0, x1, y1 = min(x0, x - m), min(y0, y - m), max(x1, x + m), max(y1, y + m)
        c = lambda v: min(1.0, max(0.0, v)); f = (c((x0 - 14 - X0) / WW), c((x1 + 14 - X0) / WW), c(1 - (y1 + 14 - Y0) / HH), c(1 - (y0 - 14 - Y0) / HH))
        return f if f[1] - f[0] > .01 and f[3] - f[2] > .01 and (f[1] - f[0]) * (f[3] - f[2]) < .8 else None
    # does the picture reach the edge of its frame (and not the edge of the whole picture)?
    def touches(self, path, f):
        import numpy as np
        im = bpy.data.images.load(path); w, h = im.size; a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., 3]; bpy.data.images.remove(im)
        x0, x1, y0, y1 = round(f[0] * w), round(f[1] * w), round(f[2] * h), round(f[3] * h); a = a[y0:y1, x0:x1]; n = 3
        return any(e.size and e.max() > .05 for e in ([a[:, :n]] if x0 > 0 else []) + ([a[:, -n:]] if x1 < w else []) + ([a[:n]] if y0 > 0 else []) + ([a[-n:]] if y1 < h else []))
    def cut(self, out, name, quality):
        import numpy as np
        im = bpy.data.images.load(f'{out}/{name}.png'); w, h = im.size
        a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4); ys, xs = np.where(a[..., 3] > .004)
        if not len(xs): print('EMPTY', name); return
        x0, x1, y0, y1 = max(0, xs.min() - 1), min(w, xs.max() + 2), max(0, ys.min() - 1), min(h, ys.max() + 2); c = a[y0:y1, x0:x1]
        o = bpy.data.images.new(name, x1 - x0, y1 - y0, alpha=True); o.pixels = c.ravel().tolist()
        o.filepath_raw = f'{out}/{name}.webp'; o.file_format = 'WEBP'; o.save(quality=quality)
        p = self.px; self.places[name] = [round(X0 + x0 / p, 1), round(Y0 + (h - y1) / p, 1), round((x1 - x0) / p, 1), round((y1 - y0) / p, 1)]

# ---- stuff to build with ----
def mat(name, color, rough=.8, sub=0.0, metal=0.0, emit=None, noise_amt=0.0, noise_scale=6.0, color2=None, coat=0.0, trans=0.0, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Transmission Weight'].default_value = trans; b.inputs['Alpha'].default_value = alpha
    if sub: b.inputs['Subsurface Weight'].default_value = sub; b.inputs['Subsurface Radius'].default_value = (.08, .05, .03)
    if emit: b.inputs['Emission Color'].default_value = (*emit[0], 1); b.inputs['Emission Strength'].default_value = emit[1]
    if noise_amt:
        n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = noise_scale; n.inputs['Detail'].default_value = 5
        r = t.nodes.new('ShaderNodeValToRGB'); c2 = color2 or tuple(x * (1 - noise_amt) for x in color)
        r.color_ramp.elements[0].position = .35; r.color_ramp.elements[1].position = .68
        r.color_ramp.elements[0].color = (*c2, 1); r.color_ramp.elements[1].color = (*color, 1)
        co = t.nodes.new('ShaderNodeTexCoord'); t.links.new(co.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs['Fac'], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
    return m
def link(o): bpy.context.scene.collection.objects.link(o); return o
def mesh(name, vs, fs, m=None, smooth_=True):
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); me.update()
    if smooth_:
        for p in me.polygons: p.use_smooth = True
    o = link(bpy.data.objects.new(name, me))
    if m: me.materials.append(m)
    return o
def ball(name, loc, r, m, seg=32):
    r = r if isinstance(r, (tuple, list)) else (r, r, r)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc); o = bpy.context.object; o.name = name; o.scale = r
    for p in o.data.polygons: p.use_smooth = True
    if m: o.data.materials.append(m)
    return o
def tube(name, pts, radii, m, seg=10):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = seg // 3; cu.use_fill_caps = True
    s = cu.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = True; s.order_u = min(4, len(pts))
    for p, co, r in zip(s.points, pts, radii if isinstance(radii, (list, tuple)) else [radii] * len(pts)): p.co = (*co, 1); p.radius = r
    o = link(bpy.data.objects.new(name, cu)); cu.materials.append(m); return o
def box(name, loc, size, m, rot=(0, 0, 0), bevel=.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3
    if m: o.data.materials.append(m)
    return o
def cyl(name, loc, r, h, m, r2=None, rot=(0, 0, 0), seg=32, bevel=.01):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, location=loc, rotation=rot); o = bpy.context.object; o.name = name
    for p in o.data.polygons: p.use_smooth = len(p.vertices) == 4
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2
    if m: o.data.materials.append(m)
    return o

# many copies of a few originals, standing on points (a leaf, a blade, a flower). Each original hangs on a mesh with a
# little square for every copy: its place, turn and size are the copy's. Tens of thousands cost one object.
def scatter(name, protos, places):
    # places: (location, scale, rotation euler or matrix, which proto)
    n = len(protos); vs = [[] for _ in range(n)]
    for loc, s, rot, k in places:
        R = rot.to_matrix() if isinstance(rot, Euler) else rot if isinstance(rot, Matrix) else Euler(rot).to_matrix(); h = s / 2
        ax, ay = R @ Vector((h, 0, 0)), R @ Vector((0, h, 0)); L = Vector(loc)
        vs[k % n] += [L - ax - ay, L + ax - ay, L + ax + ay, L - ax + ay]
    out = []
    for k, p in enumerate(protos):
        if not vs[k]: p['proto_off'] = True; p.hide_render = True; continue
        me = bpy.data.meshes.new(f'{name}{k}'); me.from_pydata([tuple(v) for v in vs[k]], [], [(i, i + 1, i + 2, i + 3) for i in range(0, len(vs[k]), 4)]); me.update()
        host = link(bpy.data.objects.new(f'{name}{k}', me)); host.instance_type = 'FACES'; host.use_instance_faces_scale = True; host.instance_faces_scale = 1.0
        host.show_instancer_for_render = False; host.show_instancer_for_viewport = False
        p.parent = host; p.location = (0, 0, 0); out += [host, p]
    return out

# a leafy crown: leaves on a cloud of balls; petals for a cherry tree, needles are another matter
def leaf_mesh(name, m, w=.5, l=1.0, bend=.25):
    vs, fs, N = [], [], 5
    for i in range(N + 1):
        u = i / N; r = w * .5 * math.sin(math.pi * min(.98, .08 + u * .92)) ** .8
        for v in (-1, 0, 1): vs.append((v * r, u * l, -bend * u * u + (.08 * w if v == 0 else .0) * -1))
    for i in range(N):
        for j in range(2): a = i * 3 + j; fs.append((a, a + 1, a + 4, a + 3))
    return mesh(name, vs, fs, m)
def crown(name, centre, blobs, mats, n=2600, size=.09, seed=1, droop=.3, scale=1.0):
    rnd = random.Random(seed); protos = [leaf_mesh(f'{name}p{i}', m) for i, m in enumerate(mats)]; pl = []; tot = sum(b[1] ** 2 for b in blobs)
    for (off, r) in blobs:
        for _ in range(int(n * r * r / tot)):
            v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized(); rr = r * (rnd.random() ** .22)
            p = Vector(centre) + (Vector(off) + v * rr) * scale
            q = (v + Vector((0, 0, -droop))).to_track_quat('Y', 'Z').to_euler(); q.x += rnd.uniform(-.7, .7); q.y += rnd.uniform(-.9, .9); q.z += rnd.uniform(-.5, .5)
            pl.append((p, size * scale * rnd.uniform(.7, 1.3), q, rnd.randrange(len(mats))))
    return scatter(name, protos, pl)

def blade_mesh(name, m, w=.012, l=.2, bend=.5):
    vs, fs, N = [], [], 4
    for i in range(N + 1):
        u = i / N; r = w * (1 - u) ** .7
        vs += [(-r, bend * l * u * u, l * u * (1 - .15 * u)), (r, bend * l * u * u, l * u * (1 - .15 * u))]
    for i in range(N): a = i * 2; fs.append((a, a + 1, a + 3, a + 2))
    return mesh(name, vs, fs, m)
# a tuft: one object with many blades, so a meadow is a few thousand tufts
def tuft_mesh(name, mats, blades=26, spread=.05, h=(.07, .16), w=.0075, seed=1):
    rnd = random.Random(seed); vs, fs, mi = [], [], []
    for b in range(blades):
        a, r = rnd.random() * 6.283, spread * rnd.random() ** .5; x, y = r * math.cos(a), r * math.sin(a); l = rnd.uniform(*h); lean = rnd.uniform(.1, .65); d = rnd.random() * 6.283; k = len(vs); N = 3; ww = w * rnd.uniform(.7, 1.2)
        for i in range(N + 1):
            u = i / N; off = lean * l * u * u; rr = ww * (1 - u) ** .6; px, py = x + math.cos(d) * off, y + math.sin(d) * off; tx, ty = -math.sin(d) * rr, math.cos(d) * rr
            vs += [(px - tx, py - ty, l * u), (px + tx, py + ty, l * u)]
        for i in range(N): q = k + i * 2; fs.append((q, q + 1, q + 3, q + 2)); mi.append(rnd.randrange(len(mats)))
    o = mesh(name, vs, fs, None)
    for m in mats: o.data.materials.append(m)
    for p, i in zip(o.data.polygons, mi): p.material_index = i
    return o

# a cloud: a real bank of mist inside melted balls, thinner at the edges
def cloud(name, loc, size, seed=1, flat=.62, density=9.0):
    rnd = random.Random(seed); bs = [((0, 0, .05), (.95, .42, .2))]
    for i in range(26):
        t = rnd.uniform(-1, 1); top = (1 - abs(t) ** 1.6); r = rnd.uniform(.13, .3) * (.55 + .6 * top)
        bs.append(((t * 1.02, rnd.uniform(-.22, .22), .1 + rnd.random() * .62 * top * flat / .62), (r, r, r * .92)))
    o = blob(name, bs, res=.05, thr=.9); o.location = loc; o.scale = (size,) * 3
    d = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new(name, 'CLOUDS'); tx.noise_scale = .22; tx.noise_depth = 3; d.texture = tx; d.strength = .16; d.mid_level = .45; d.texture_coords = 'LOCAL'
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    out = t.nodes.new('ShaderNodeOutputMaterial'); v = t.nodes.new('ShaderNodeVolumePrincipled'); v.inputs['Color'].default_value = (1, 1, 1, 1); v.inputs['Anisotropy'].default_value = .35
    co = t.nodes.new('ShaderNodeTexCoord'); n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3.2; n.inputs['Detail'].default_value = 6; n.inputs['Roughness'].default_value = .62
    r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .36; r.color_ramp.elements[1].position = .60
    mu = t.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = density / size
    t.links.new(co.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs['Fac'], r.inputs[0]); t.links.new(r.outputs[0], mu.inputs[0]); t.links.new(mu.outputs[0], v.inputs['Density']); t.links.new(v.outputs[0], out.inputs['Volume'])
    o.data.materials.append(m); return o
# a round far tree: a few leafy lumps with a rough skin
def far_tree(name, loc, r, m, seed=1, tall=1.0):
    rnd = random.Random(seed); bs = [((rnd.uniform(-.5, .5), rnd.uniform(-.3, .3), .55 + rnd.uniform(-.2, .55) * tall), (rnd.uniform(.38, .62),) * 3) for _ in range(6)]
    o = blob(name, bs, res=.12); o.location = loc; o.scale = (r, r, r * tall); d = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new(name, 'CLOUDS'); tx.noise_scale = .16; d.texture = tx; d.strength = .22; d.texture_coords = 'LOCAL'
    o.data.materials.append(m); return o
