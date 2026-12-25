# What Lucky wears on his head: the wardrobe's hats, the holiday hats, the things of the scenes. One function each.
#   run.sh wear_head.py <out dir> <ids, groups or all> [px per unit 4] [samples 64]      groups: wardrobe season props zones
#   node pack.mjs wear <out dir>
# Everything is built in the units of his sheet (200×210, kit.py) under his own light, and sits on his own head: bunny.py's
# head, tuft and ears stand here as a hole in the picture, hair by hair, so a rim sinks into the fur and what goes round
# the head is hidden by it. The fur under a hat is pressed down (cover). A soft shadow on the fur is baked into the picture.
#   A builder makes things round 0, 0, 0 (x right, y away from us, z up) and `seat`s them; `part('under')` starts a layer.
#   Names: js/wear3d.js. A thing of the scenes is `prop_<id>` here and prop-<id> there; `part('__cls')` is what moves.
#   36 samples are clean enough: 6 to 40 s a picture, up to 4.6 GB. Not here, for they are pictures of their worlds already:
#   crowHead, henHead, gardenPondDuckling, auroraOwlHead, skyCloudHat, candyFactoryGummy (js/zones).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import icons as I
from world import *
import numpy as np, json, traceback, functools
from math import sin, cos, pi, hypot, atan2, radians as rad
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
import time, resource
from icons import spline, corners, star_pts, heart_pts, oval, rrect

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, NAMES = argv[0], argv[1] if len(argv) > 1 else 'all'
PX, SPP = int(argv[2]) if len(argv) > 2 else 4, int(argv[3]) if len(argv) > 3 else 64
os.makedirs(OUT, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__)); IMG = os.path.join(HERE, '../../img/lucky'); K = 1 / SHEET

# ---- his head, exactly as it was rendered (the same hairs), and his light ----
_a = sys.argv; sys.argv = ['x', '--', OUT, 'layers', str(PX), '32', '0.42']; B = {'__file__': os.path.join(HERE, 'bunny.py'), '__name__': 'bunny'}
exec(open(os.path.join(HERE, 'bunny.py')).read().split('# ---- the body')[0], B); sys.argv = _a
SC, CAM = B['sc'], B['sc'].camera; HEAD, TUFT, EARS = B['head'], B['tuft'], [B['parts']['ear-l'][0], B['parts']['ear-r'][0]]
V = SC.view_settings; V.view_transform = 'Khronos PBR Neutral'; V.look = 'None'; V.exposure = -.28   # true colours: AgX makes small things pale
SC.cycles.film_transparent_glass = True; SC.cycles.transparent_max_bounces = 24; SC.cycles.samples = SPP
# metal and gloss see a room (bright above, a dim floor); everything else his even light
t = SC.world.node_tree; bg = t.nodes['Background']; N_ = lambda k: t.nodes.new('ShaderNode' + k); co, se, mr, r_, lp, mx = N_('TexCoord'), N_('SeparateXYZ'), N_('MapRange'), N_('ValToRGB'), N_('LightPath'), N_('MixRGB')
mr.inputs['From Min'].default_value = -1; t.links.new(co.outputs['Generated'], se.inputs[0]); t.links.new(se.outputs[2], mr.inputs[0]); t.links.new(mr.outputs[0], r_.inputs[0]); e = r_.color_ramp.elements
e[0].position, e[0].color, e[1].position, e[1].color = .15, (.34, .24, .20, 1), .84, (1.7, 1.68, 1.7, 1); q = e.new(.46); q.color = (.52, .42, .42, 1); q = e.new(.56); q.color = (1.15, 1.12, 1.16, 1)
mx.inputs[1].default_value = (.97, .96, .98, 1); t.links.new(lp.outputs['Is Glossy Ray'], mx.inputs[0]); t.links.new(r_.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], bg.inputs[0])

def skin(o, d):   # the surface of the fur: the skin raised a little
    c = link(bpy.data.objects.new(o.name + '_s', o.data.copy())); n = [v.normal.copy() for v in c.data.vertices]
    for v, k in zip(c.data.vertices, n): v.co += k * d * K
    c.is_shadow_catcher = True; c.hide_render = True; return c
SKIN = skin(HEAD, 2.4); SKINS = [SKIN] + [skin(o, 1.6) for o in EARS]
bpy.context.view_layer.update(); DG = bpy.context.evaluated_depsgraph_get()
TREE = BVHTree.FromPolygons([v.co for v in SKIN.data.vertices], [p.vertices for p in SKIN.data.polygons])
ETREE = [BVHTree.FromPolygons([v.co for v in o.data.vertices], [p.vertices for p in o.data.polygons]) for o in SKINS[1:]]
FUR = [HEAD, TUFT] + EARS
def hairs(o):   # his hairs as they were rendered, taken once as lines: (n, 5, 3); then the thing is only its skin
    p = o.particle_systems[0].settings; p.child_percent = p.rendered_child_count; p.display_percentage = 100; bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = e.particle_systems[0]; n0, n1 = len(q.particles), len(q.child_particles); f = q.co_hair
    a = np.array([f(e, particle_no=i, step=k)[:] for i in range(n0, n0 + n1) for k in (0, 2, 4, 6, 8)], np.float32).reshape(-1, 5, 3); o.modifiers.clear(); t = KDTree(len(o.data.vertices)); [t.insert(v.co, v.index) for v in o.data.vertices]; t.balance()
    near = np.array([t.find(c)[1] for c in a[:, 0].tolist()], np.int32); o.vertex_groups.new(name='bare'); m = o.modifiers.new('bare', 'MASK'); m.vertex_group = 'bare'; m.invert_vertex_group = True; o.is_holdout = True; return a, near
HAIRS = {o.name: hairs(o) for o in FUR}
KEEP, KEEPM = set(bpy.data.objects), set(bpy.data.materials)
def load(k):   # his pictures, to keep the shadow on him
    im = bpy.data.images.load(os.path.join(IMG, k + '.webp')); w, h = im.size; a = np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1, :, 3]; bpy.data.images.remove(im); return a
AT = json.load(open(os.path.join(IMG, 'places.json'))); SIL = {k: load(k) for k in ('head', 'ear-l', 'ear-r')}

def shown(tree, x, y, d0=-300):   # the point that we see at x, y of the sheet, and which way it faces
    p, n, *_ = tree.ray_cast(P(x, y, d0), Vector((0, 1, 0))); return (p, n) if p else (None, None)
def on(x, y, up=0.0, ears=False):   # on his fur (or an ear); past its edge: beside it
    best = None
    for t in ([TREE] + ETREE if ears else [TREE]):
        p, n = shown(t, x, y)
        if p and (best is None or p.y < best[0].y): best = (p, n)
    if not best:
        d = Vector((x - 100, 0, 88 - y)).normalized(); p, n, *_ = TREE.ray_cast(P(100, 88, 0) + d * 3, -d); best = (P(x, y, -4), d)
    return best[0] + best[1] * up * K, best[1]
def round_(a, y, up=0.0):   # on the head at the angle a (degrees; -90 is before him, 0 his right side for us) at the height y
    d = Vector((cos(rad(a)), sin(rad(a)), 0)); o = P(100, y, 2); p, n, *_ = TREE.ray_cast(o + d * 4, -d); return p + n * up * K, n

# ---- the registry, layers ----
WEAR, GROUPS = {}, {}
GROUP = ['wardrobe']
def wear(ears=False, shade=.85, looks=None, spp=1, q=68, cover=9, pad=5, tuft=True, glass=False):
    # ears: they hide it too; tuft: so does the tuft between them; shade: how dark its shadow is on him; cover: how near it presses the fur
    def deco(f):
        n = f.__name__.rstrip('_').replace('prop_', 'prop-'); o = dict(ears=ears, shade=shade, spp=spp, q=q, cover=cover, pad=pad, tuft=tuft, glass=glass)
        for k in (looks or ['']): WEAR[n + (f'_{k}' if k != '' else '')] = (functools.partial(f, k) if looks else f, o); GROUPS.setdefault(GROUP[0], []).append(n + (f'_{k}' if k != '' else ''))
        return f
    return deco
PARTS, NOW, SEEN, SAT, HIDES, LIDS = {}, ['head'], set(), set(), {}, []
def fresh(): return [o for o in bpy.data.objects if o not in KEEP and o not in SEEN]
def flush(): n = fresh(); SEEN.update(n); PARTS.setdefault(NOW[0], []).extend(n)
def part(name, hides=()): flush(); NOW[0] = name; HIDES[name] = hides   # hides: the layers that stand before it
def roots(l): return [o for o in l if o.parent is None]
def move(objs, loc=(0, 0, 0), rot=(0, 0, 0), s=1):   # several things moved as one: loc in units of the sheet, rot in degrees
    objs = objs if isinstance(objs, (list, tuple)) else [objs]; e = link(bpy.data.objects.new('g', None)); bpy.context.view_layer.update()
    for o in objs:
        while o.parent and o.parent is not e: o = o.parent
        if o is not e: o.parent = e
    e.location = tuple(a * K for a in loc); e.rotation_euler = tuple(rad(a) for a in rot); e.scale = s if isinstance(s, tuple) else (s,) * 3; return e
def seat(x, y, d=0, rx=0, ry=0, rz=0, s=1, lid=None, brim=False):   # what was built round the origin goes to x, y of the sheet; rx: leans to us; ry: leans to the right; lid: his head is inside from this height up; brim: no hair of his comes up round it
    l = [o for o in roots(fresh()) if o not in SAT]; e = move(l, rot=(0, 0, rz)); f = move(e, rot=(rx, 0, 0)); g = move(f, rot=(0, ry, 0), s=s); g.location = P(x, y, d); SAT.add(g); bpy.context.view_layer.update(); LIDS.append(((e if brim else g).matrix_world.inverted(), lid * K, brim)) if lid is not None else None; return g
def stand(objs, p, n, spin=0, s=1):   # what faces +z, put at a point to look along n
    e = move(objs); e.location = p; e.rotation_mode = 'QUATERNION'; e.rotation_quaternion = Vector(n).to_track_quat('Z', 'Y') @ Euler((0, 0, rad(spin))).to_quaternion(); e.scale = (s,) * 3; return e
def tree_of(objs):   # to put things on what is there already
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); vs, fs = [], []
    for o in objs:
        if o.type not in ('MESH', 'CURVE'): continue
        e = o.evaluated_get(dg); me = e.to_mesh(); k = len(vs); vs += [e.matrix_world @ v.co for v in me.vertices]; fs += [[k + i for i in p.vertices] for p in me.polygons]; e.to_mesh_clear()
    return BVHTree.FromPolygons(vs, fs)
def face(n, k=.6): return (Vector(n).normalized() * (1 - k) + Vector((0, -1, 0)) * k).normalized()   # turned a little more to us

# ---- stuff ----
def C(c): return srgb(c) if isinstance(c, str) else tuple(c)
def dk(c, k=.75): return tuple(x * k for x in C(c))
# a material: two shades mixed by a grain, a finer grain for the finger; painted: the colours are on the thing (tint)
def stuff(c='#FFFFFF', c2=None, scale=5, rough=.8, bump=0.0, bscale=55, dist=.4, sheen=0.0, coat=0.0, metal=0.0, sub=0.0, emit=0.0, stretch=(1, 1, 1), lo=.34, hi=.68, painted=False, alpha=1.0):
    m = bpy.data.materials.new('stuff'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; N = lambda k: t.nodes.new('ShaderNode' + k); L = t.links.new
    co, mp, oi, n, r, mu = N('TexCoord'), N('Mapping'), N('ObjectInfo'), N('TexNoise'), N('ValToRGB'), N('Math'); n.noise_dimensions = '4D'; n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 4; mp.inputs['Scale'].default_value = stretch
    mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 37; L(co.outputs['Object'], mp.inputs[0]); L(mp.outputs[0], n.inputs['Vector']); L(oi.outputs['Random'], mu.inputs[0]); L(mu.outputs[0], n.inputs['W']); L(n.outputs[0], r.inputs[0])
    e = r.color_ramp.elements; e[0].position, e[1].position = lo, hi; c = C(c); c2 = C(c2) if c2 else dk(c, .8); e[0].color, e[1].color = (*c2, 1), (*c, 1); out = r.outputs[0]
    if painted:
        at, mm = N('VertexColor'), N('MixRGB'); at.layer_name = 'Col'; mm.blend_type = 'MULTIPLY'; mm.inputs[0].default_value = 1; e[0].color, e[1].color = (.84, .82, .82, 1), (1, 1, 1, 1); L(at.outputs[0], mm.inputs[1]); L(out, mm.inputs[2]); out = mm.outputs[0]
    L(out, b.inputs['Base Color'])
    if bump:
        bn, u = N('TexNoise'), N('Bump'); bn.inputs['Scale'].default_value = bscale; bn.inputs['Detail'].default_value = 3; L(mp.outputs[0], bn.inputs['Vector']); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = dist * K; L(bn.outputs[0], u.inputs['Height']); L(u.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .12; b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Sheen Roughness'].default_value = .4; b.inputs['Alpha'].default_value = alpha
    if sheen: b.inputs['Sheen Tint'].default_value = (*mix(c, (1, 1, 1), .55), 1) if not painted else (1, 1, 1, 1)
    if sub: b.inputs['Subsurface Weight'].default_value = sub; b.inputs['Subsurface Radius'].default_value = (.09, .05, .035)
    if emit: L(out, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
    return m
def felt(c='#FFFFFF', c2=None, **k): return stuff(c, c2, **{'scale': 9, 'rough': .95, 'bump': .7, 'bscale': 60, 'dist': 1.0, 'sheen': .35, **k})
def cloth(c='#FFFFFF', c2=None, **k): return stuff(c, c2 or dk(c, .88), **{'scale': 3, 'rough': .8, 'bump': .4, 'bscale': 130, 'dist': .5, 'sheen': .3, **k})
def silk(c='#FFFFFF', **k): return stuff(c, dk(c, .82), **{'scale': 4, 'rough': .36, 'sheen': .4, 'coat': .15, **k})
def wool(c='#FFFFFF', **k): return stuff(c, dk(c, .8), **{'scale': 14, 'rough': .95, 'bump': .6, 'bscale': 80, 'dist': .8, 'sheen': .5, **k})
def gloss(c='#FFFFFF', **k): return stuff(c, dk(c, .9), **{'scale': 3, 'rough': .24, 'coat': .8, 'sub': .06, **k})
def gold(c='#F6BE3C', **k): return stuff(c, dk(c, .84), **{'scale': 5, 'rough': .24, 'metal': .92, 'bump': .12, 'bscale': 9, 'dist': .6, **k})
def light(c, p=2.0): return mat('light', C(c), .5, emit=(C(c), p))
def tint(o, cols):   # a colour (linear) for every point
    me = o.data; a = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); i = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', i); c = np.ones((len(i), 4), np.float32); c[:, :3] = np.clip(np.asarray(cols, np.float32), 0, 1)[i]
    a.data.foreach_set('color', c.ravel()); me.color_attributes.active_color = a; me.color_attributes.render_color_index = 0; me.update(); return o
def lerp(a, b, t): t = np.clip(t, 0, 1)[..., None]; return np.asarray(C(a)) * (1 - t) + np.asarray(C(b)) * t
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---- shapes (all measures in units of the sheet) ----
def orb(x, y, z, r, m, seg=28): return ball('orb', (x * K, y * K, z * K), tuple(q * K for q in r) if isinstance(r, tuple) else r * K, m, seg)
def tor(R_, r, m, z=0, flat=1, rot=(0, 0, 0)): return I.ring('tor', R_ * K, r * K, m, (0, 0, z * K), rot, (1, flat, 1))
def _skin(name, X, m, ends, col, solid=0, sub=0):   # rows × round of points → a closed tube
    n, s = X.shape[:2]; i, j = np.meshgrid(np.arange(n - 1), np.arange(s), indexing='ij'); k = (j + 1) % s; f = np.stack([i * s + j, i * s + k, (i + 1) * s + k, (i + 1) * s + j], -1).reshape(-1, 4).tolist()
    if ends: f += [list(range(s))[::-1], list(range((n - 1) * s, n * s))]
    o = mesh(name, (X.reshape(-1, 3) * K).tolist(), f, m)
    if col is not None: tint(o, col.reshape(-1, 3))
    return o
# turned on a wheel: the profile (radius, height) from the rim up; disp(a, s, r) raises the surface, s is the way along the profile; warp bends it all
def turned(prof, m, seg=220, n=90, disp=None, flat=1.0, warp=None, col=None, sm=8, ends=False):
    p = np.array(spline(prof, sm) if sm else prof, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; s = np.linspace(0, d[-1], n); p = np.stack([np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])], 1)
    g = np.gradient(p, axis=0); g /= np.maximum(np.hypot(g[:, 0], g[:, 1]), 1e-6)[:, None]; A = (np.arange(seg) * 2 * pi / seg)[None, :]; S, R_ = s[:, None], p[:, :1]; h = disp(A, S, R_) if disp else 0
    r = np.maximum(0, R_ + g[:, 1:] * h) + 0 * A; z = p[:, 1:] - g[:, :1] * h + 0 * A; x, y = r * np.cos(A), r * np.sin(A) * flat
    if warp: x, y, z = warp(x, y, z)
    return _skin('turned', np.stack([x, y, z], -1), m, ends, col(A + 0 * S, S + 0 * A, R_ + 0 * A) if col else None)
# along a line: points (x, y, z, radius); disp(a, u, r) as above
def swept(path, m, seg=120, n=70, disp=None, flat=1.0, col=None, ends=True, sm=8):
    p = np.array(spline(path, sm), float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[:, :3], axis=0), axis=1))]; s = np.linspace(0, d[-1], n); p = np.stack([np.interp(s, d, p[:, i]) for i in range(4)], 1); X = np.zeros((n, seg, 3)); A = np.arange(seg) * 2 * pi / seg; u = None
    tan = np.gradient(p[:, :3], axis=0); tan /= np.linalg.norm(tan, axis=1)[:, None]
    for i in range(n):
        if u is None: u = np.array([1., 0, 0]) if abs(tan[0][0]) < .8 else np.array([0, 0, 1.])
        u = u - tan[i] * u.dot(tan[i]); u /= np.linalg.norm(u); w = np.cross(tan[i], u); r = np.maximum(.01, p[i, 3] + (disp(A, s[i], p[i, 3]) if disp else 0)); X[i] = p[i, :3] + (r * np.cos(A))[:, None] * u + (r * np.sin(A) * flat)[:, None] * w
    return _skin('swept', X, m, ends, col(A[None, :] + 0 * s[:, None], s[:, None] + 0 * A[None, :], p[:, 3:] + 0 * A[None, :]) if col else None)
def grid(f, nu, nv, m, thick=1.0, sub=1, col=None, world=False):   # a bent sheet: f(u, v) → a point; world: it is a place in the scene already
    vs = [tuple(f(i / nu, j / nv)) for i in range(nu + 1) for j in range(nv + 1)]; vs = vs if world else [tuple(q * K for q in v) for v in vs]; o = mesh('grid', vs, [(i * (nv + 1) + j, i * (nv + 1) + j + 1, (i + 1) * (nv + 1) + j + 1, (i + 1) * (nv + 1) + j) for i in range(nu) for j in range(nv)], m)
    if col: tint(o, [col(i / nu, j / nv) for i in range(nu + 1) for j in range(nv + 1)])
    if thick: s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = thick * K; s.offset = 0
    if sub: b = o.modifiers.new('b', 'SUBSURF'); b.levels = b.render_levels = sub
    return o
def rope(pts, r, m, n=5): return I.pipe('rope', [tuple(q * K for q in p) for p in pts], [q * K for q in r] if isinstance(r, (list, tuple)) else r * K, m, n)
def cushion(pts, h, m, k=2.0, back=.5, f=None, N=130, rings=11, c=(0, 0)): return I.puff('cushion', [(x * K, z * K) for x, z in pts], h * K, m, k=k, back=back, N=N, rings=rings, f=f, c=(c[0] * K, c[1] * K))   # an outline (x, z) that faces us, stuffed
def up(o): return move(o, rot=(-90, 0, 0))   # what faces us, laid to look up (+z), for `stand`
def stitches(pts, m, l=2.6, gap=2.0, r=.42):   # a seam along places in the scene
    p = np.array([tuple(q) for q in pts], float) / K; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; at = lambda s: tuple(np.interp(s, d, p[:, i]) * K for i in range(3)); out, s = [], 0
    while s + l <= d[-1]: out.append([at(s + l * k / 3) for k in range(4)]); s += l + gap
    return I.strands('seam', out, r * K, m) if out else None
def woolly(p=.12, rough=.55):   # hairs with a little light of their own: white wool stays white
    m = fur_mat('woolly', rough=rough, radial=.8); t = m.node_tree; h = next(q for q in t.nodes if q.type == 'BSDF_HAIR_PRINCIPLED'); at = next(q for q in t.nodes if q.type == 'VERTEX_COLOR'); em, ad, out = t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeAddShader'), next(q for q in t.nodes if q.type == 'OUTPUT_MATERIAL')
    em.inputs[1].default_value = p; t.links.new(at.outputs[0], em.inputs[0]); t.links.new(h.outputs[0], ad.inputs[0]); t.links.new(em.outputs[0], ad.inputs[1]); t.links.new(ad.outputs[0], out.inputs[0]); return m
def fluff(o, c, length=5, count=1600, kids=50, comb=(0, 0, -.1), clump=.3, rough=.05, thick=.6, normal=1.0, seed=1, c2=None):   # real hairs
    a, b = C(c), C(c2) if c2 else dk(c, .9); o.data.materials.clear(); n = len(o.data.vertices); r = np.random.default_rng(seed).random(n)[:, None]; tint(o, np.array(a) * r + np.array(b) * (1 - r)); o.data.materials.append(skin_mat('root')); o.data.materials.append(woolly(.16)); fur(o, length=length, count=count, kids=kids, comb=comb, clump=clump, rough=rough, seed=seed, thick=thick, normal=normal); o['fluff'] = length; return o
def nap(o, l=1.5, count=2400, kids=26, thick=.48, seed=2):   # the fuzz of felt and fleece, on a thing that is painted or of one colour
    me = o.data
    if 'Col' not in me.color_attributes: c = next(q for q in me.materials[0].node_tree.nodes if q.type == 'VALTORGB').color_ramp.elements[1].color[:3]; tint(o, [c] * len(me.vertices))
    if len(me.materials) < 2: me.materials.append(woolly(.06, .6))
    fur(o, length=l, count=count, kids=kids, comb=(0, 0, -.35), clump=0, rough=.03, seed=seed, thick=thick); return o
def pom(x, y, z, r, c, length=None, c2=None, seed=1, **k):   # a woolly bobble
    l = length or r * .5; o = orb(x, y, z, r - l * .72, None, 24); return fluff(o, c, l, **{'count': int(60 * r + 300), 'kids': 46, 'comb': (0, 0, -.12), 'clump': .55, 'rough': .06, 'thick': .8, 'seed': seed, 'c2': c2, **k})

# knitting: columns of little v's; s is the way up, a the angle
def stocking(cols, row=5.0, h=1.0):
    def f(a, s, r): q = a / (2 * pi) * cols; c = np.abs(q - np.floor(q) - .5); leg = np.sqrt(np.clip(1 - (np.abs(c - .25) * 4) ** 2, 0, 1)); ph = s / row + c * 1.5; return h * leg * (.45 + .55 * np.sqrt(np.clip(np.abs(np.sin(pi * ph)), 0, 1))) * np.clip(r / 14, .1, 1)
    return f
def ribs(cols, h=1.2, row=3.2): return lambda a, s, r: h * np.sqrt(np.abs(np.cos(a * cols / 2))) * (.8 + .2 * np.abs(np.sin(pi * s / row + 1.2 * np.abs(np.sin(a * cols / 2)))))
# straw: plaits laid round and round, sewn together
def plait(w=4.4, l=5.0, h=.8):
    def f(a, s, r):
        row = np.floor(s / w); q = s / w - row; k = row[:, 0].astype(int); n = np.array([round(2 * pi * max(5, r[k == i].mean()) / l) if (k == i).any() else 1 for i in range(k.max() + 1)])[k][:, None]
        return h * (np.abs(np.sin(pi * q)) ** .55) * (.35 + .65 * np.sqrt(np.abs(np.sin(a * n / 2 + (q - .5) * 2 * np.where(row % 2 > 0, 1, -1)))))
    return f

# ---- flowers: they look along +z, about 1 across the petals' length; made once and turned to us ----
PET = {}
def petal_mat():
    if 'm' not in PET or PET['m'].name not in bpy.data.materials: PET['m'] = stuff(painted=True, scale=6, rough=.55, sub=.22, sheen=.35, emit=.05)
    return PET['m']
# n petals: w wide, l long; colours from the heart to the edge; cup lifts them, curl bends the tips down, notch splits the end, wave ruffles
def petals(n, w, l, c0, c1, r0=.10, cup=.25, curl=.15, notch=0, wave=0, fold=.12, z=0, turn=0, pw=.8, sharp=.6, jit=0, NU=9, NV=8, vein=.0, thick=.035, split=.35, seed=1):
    vs, fs, cs = [], [], []; R_ = random.Random(seed); c0, c1 = C(c0), C(c1)
    for i in range(n):
        a = 2 * pi * i / n + turn + R_.uniform(-jit, jit); ca, sa = cos(a), sin(a); k = len(vs); lj = l * (1 + R_.uniform(-jit, jit) * .5); ph = R_.random() * 6
        for iu in range(NU + 1):
            u = iu / NU; wd = w * max(.03, sin(pi * min(.985, u ** pw * .93 + .05))) ** sharp * (.35 + .65 * min(1, u * 2.4))
            for iv in range(NV + 1):
                v = iv / NV * 2 - 1; rr = r0 + lj * (u - notch * u ** 3 * max(0, 1 - abs(v) * 1.8) - .10 * v * v * u); x = v * wd; h = z + cup * lj * u - curl * lj * u ** 3 + fold * w * v * v * u + wave * sin(v * 7 + ph + u * 2) * u * u * lj; vs.append((ca * rr - sa * x, sa * rr + ca * x, h))
                q = mix(c0, c1, sstep(.0, split * 2, u)); cs.append(tuple(t * (1 - vein * (abs(sin(v * 9)) < .35) * (1 - u * .6)) for t in q))
        for iu in range(NU):
            for iv in range(NV): b = k + iu * (NV + 1) + iv; fs.append((b, b + NV + 1, b + NV + 2, b + 1))
    o = tint(mesh('petals', vs, fs, petal_mat()), cs); s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = thick; s.offset = 0; return o
def seeds(r, h, c, n=60, s=.055, dome=.5, c2=None):   # the heart of a flower: small beads in a spiral
    g = stuff(c, c2 or dk(c, .7), scale=9, rough=.7, sub=.1); b = [ball('h', (0, 0, h - .05), (r, r, r * dome), g, 16)]; d = ball('d', (0, 0, 0), s, g, 8); pl = []
    for i in range(n): q = r * ((i + .5) / n) ** .5; a = i * 2.39996; pl.append(((q * cos(a), q * sin(a), h - .05 + dome * (max(0, r * r - q * q)) ** .5), 1, (0, 0, 0), 0))
    return b + scatter('seeds', [d], pl)
def leaf(c='#4FA647', w=.34, l=1.0, cup=.2, curl=.35, c2=None): return [petals(1, w, l, c2 or dk(c, .72), c, r0=0, cup=cup, curl=curl, fold=.5, pw=.75, sharp=.8, vein=.12, split=.3)]
def primrose(c, c0=None, eye='#FFD75E'): return [petals(5, .44, .78, c0 or mix(C(c), (1, 1, 1), .45), c, notch=.16, cup=.24, curl=.12, sharp=.5, vein=.05), *seeds(.21, .16, eye, 26, .05, .7)]
def daisy(c='#FFFDF6', eye='#FFC62E', n=13): return [petals(n, .15, .82, dk(c, .9), c, cup=.12, curl=.12, sharp=.45, z=.02), petals(n, .14, .70, dk(c, .9), c, cup=.26, curl=.12, sharp=.45, z=.05, turn=.24), *seeds(.27, .18, eye, 54, .045, .6, '#E08A14')]
def rose(c):
    d = dk(c, .62); L_ = mix(C(c), (1, 1, 1), .22); return [petals(6, .46, .74, d, L_, cup=.18, curl=.34, sharp=.42, wave=.03), petals(5, .42, .56, d, c, cup=.55, curl=.32, sharp=.42, z=.06, turn=.5), petals(4, .36, .36, d, c, cup=1.0, curl=.36, sharp=.42, z=.10, turn=.2), petals(3, .26, .20, d, mix(C(c), (1, 1, 1), .1), cup=1.9, curl=.5, sharp=.42, z=.14, r0=.04)]
def poppy(c='#E3242F'): k = '#2A1D2C'; return [petals(3, .74, .86, '#7A0F1C', c, cup=.30, curl=.10, sharp=.42, wave=.05, vein=.08, split=.16), petals(3, .66, .74, '#7A0F1C', mix(C(c), (1, .3, .2), .25), cup=.52, curl=.12, sharp=.42, wave=.05, z=.04, turn=1.05, vein=.08, split=.18), *seeds(.19, .30, '#7FA653', 20, .035, .8), *stamens(26, .34, .34, k)]
def cornflower(c='#2F6FE0'): return [petals(9, .20, .84, dk(c, .55), c, cup=.30, curl=.05, pw=1.5, sharp=.8, notch=.32, wave=.05), petals(8, .17, .60, dk(c, .55), mix(C(c), (1, 1, 1), .16), cup=.60, curl=.05, pw=1.5, sharp=.8, notch=.3, turn=.35, z=.04), *stamens(20, .20, .42, '#5B2FA8'), *seeds(.14, .20, '#3C1F86', 16, .04, .8)]
def sunflower(c='#FFC21F'): return [petals(15, .15, .60, '#E08A10', c, r0=.40, cup=.10, curl=.12, sharp=.7), petals(15, .15, .54, '#E8960F', '#FFD446', r0=.38, cup=.28, curl=.14, sharp=.7, turn=.21, z=.04), *seeds(.46, .14, '#6A3B1C', 120, .045, .36, '#3A1E0E')]
def frangipani(): return [petals(5, .46, .84, '#FFC01E', '#FFFBF2', cup=.18, curl=.14, sharp=.55, fold=.05, split=.34, wave=.02, z=.02)]
def stamens(n, r, h, c): m = stuff(c, None, 6, rough=.7); L_ = [[(0, 0, .1), (r * .6 * cos(a), r * .6 * sin(a), h * .8), (r * cos(a), r * sin(a), h)] for a in [i * 2.39996 for i in range(n)]]; d = ball('an', (0, 0, 0), .035, m, 8); return [I.strands('st', L_, .012, m)] + scatter('an', [d], [(l[2], 1, (0, 0, 0), 0) for l in L_])
def hibiscus(c='#FF3F5E'): y = stuff('#FFD23F', None, 6, rough=.6); return [petals(5, .56, .90, '#8E0F30', c, cup=.24, curl=.16, sharp=.42, wave=.05, vein=.07, split=.2), I.pipe('p', [(0, 0, .05), (.10, .06, .5), (.22, .14, .85)], [.05, .035, .03], stuff('#FFB0A8', None, 6)), *scatter('po', [ball('d', (0, 0, 0), .05, y, 8)], [((.12 + .11 * q + .06 * cos(q * 40), .07 + .08 * q + .06 * sin(q * 40), .55 + .33 * q), 1, (0, 0, 0), 0) for q in [i / 18 for i in range(19)]])]
def shamrock(c='#3FA64A'): return [petals(3, .56, .80, dk(c, .55), c, notch=.24, cup=.20, curl=.14, sharp=.42, r0=.04, fold=.02, vein=.06, turn=pi / 2, split=.3)]

# a wreath laid over his forehead: [(x, y, flower, size, spin)…]; leaves and a twig between them
def bough(ends, mid, y0=70, r=1.5, c='#5E8F3A'):   # the twig: from x0 to x1, its top at y = mid
    p = [on(x, y0 - (y0 - mid) * (1 - ((x - 100) / ((ends[1] - ends[0]) / 2)) ** 2), .6)[0] / K for x in np.linspace(ends[0], ends[1], 15)]; g = felt(c); w = random.Random(4)
    return [rope([Vector(q) + Vector((0, 0, 1.6 * sin(i * 1.7 + k * 2.1))) + Vector((0, -1.2 * cos(i * 1.7 + k * 2.1), 0)) for i, q in enumerate(p)], r, g, 5) for k in range(3)]
def foliage(places, cols=('#5DB84C', '#7FCF58', '#4AA349'), s=13.5):   # (x, y, turn on the picture, size)
    for i, (x, y, a, k) in enumerate(places): p, n = on(x, y, 1.2); d = Vector((cos(rad(a)), 0, sin(rad(a)))); f = face(n, .5); q = move(leaf(cols[i % len(cols)])); q.rotation_mode = 'QUATERNION'; X = d - f * d.dot(f); X.normalize(); q.rotation_quaternion = Matrix((X, f.cross(X), f)).transposed().to_quaternion(); q.location = p; q.scale = (s * k * K,) * 3
def flowers_on(places, k=.62, lift=2.2):
    for x, y, f, s, sp in places: p, n = on(x, y, lift); stand(f, p, face(n, k), sp, s * K)

# ================= the wardrobe =================
BELTS = ['#FFFFFF', '#FFE14D', '#FF9F43', '#4CD37B', '#4D9BFF', '#9B6BFF', '#2E2A33', '#FF5FA2']   # js/i18n.js
PINK, ROSE, YELLOW, VIOLET, GREEN, RED, BLUE, CREAM = '#FF5FA2', '#E23D86', '#FFD23F', '#A987FF', '#58B84C', '#E2313B', '#3F8FF0', '#FFF1DC'
def star(x, y, r, m, p=None, n=None, h=1.6, spin=0, s=1): return stand(up(cushion(corners(star_pts(5, r, r * .5), r * .12), h, m, 1.7, .3)), p, n, spin, s)

def headcloth(m, sm, k=1):   # tied round his head: low over the forehead, above the ears, the ends fly out behind (k: which side)
    Y = lambda a: 55 + 11.5 * max(0, -sin(a)) ** 1.15 - 8 * max(0, sin(a))
    def f(u, v): a = 2 * pi * u; return round_(a * 180 / pi, Y(a) + (v - .5) * 13, 1.6 + .9 * sin(pi * v) + .5 * sin(v * 9 + 2.2 * sin(a * 2 + 1)) * sin(pi * v))[0]
    grid(f, 90, 12, m, 1.4, 1, world=True)
    for v in (.12, .88): stitches([round_(a, Y(rad(a)) + (v - .5) * 13, 3.05)[0] for a in range(-176, -3, 3)], sm, 2.4, 1.8, .36)
    def tail(P_, w0, w1, tw):
        q = [np.array((100 + k * (c[0] - 100), *c[1:])) for c in spline(P_, 8)]
        def f(u, v):
            t = min(len(q) - 1.001, u * (len(q) - 1)); i = int(t); p = q[i] + (q[i + 1] - q[i]) * (t - i); d = q[min(len(q) - 1, i + 1)] - q[max(0, i - 1)]; d /= np.linalg.norm(d); w = w0 + (w1 - w0) * u; s = (v - .5) * w; e = 2.6 * (.5 - abs(v - .5)) * (u > .97)
            return P(p[0] - d[1] * s - d[0] * e, p[1] + d[0] * s - d[1] * e, p[2] + 2.4 * sin(u * 7 + tw) + s * .35 * sin(u * 5 + tw))
        grid(f, 40, 8, m, 1.1, 1, world=True); [stitches([f(u, v) + Vector((0, -.95 * K, 0)) for u in np.linspace(.05, .96, 40)], sm, 2.4, 1.8, .36) for v in (.14, .86)]
    tail([(126, 50, 12), (142, 45, 8), (160, 36, 4), (178, 38, 1), (194, 31, -2)], 8, 12.5, 0); tail([(126, 53, 10), (143, 52, 6), (160, 53, -2), (176, 62, -8), (190, 61, -10)], 8, 12.5, 2); o = orb(0, 0, 0, (5, 5, 5.6), m); o.location = P(100 + k * 37, 49.5, 4)
    return on(100, 66.5, 3.2)
@wear(looks=range(8), ears=True)
def headband(i):   # the ninja's band in the colour of his belt
    c = BELTS[i]; w = i == 0; sm = cloth({0: '#FF8FC0', 6: '#8E88A0', 1: '#C98A12', 2: '#B85A10'}.get(i, mix(C(c), (1, 1, 1), .55))); p, n = headcloth(cloth(c if not w else '#FFFDFB', dk(c, .86) if i != 6 else '#1E1B24', bump=.5), sm)
    stand([turned([(8.0, -.6), (8.2, .4), (7.4, 1.3), (4, 1.7), (0, 1.8)], felt('#FFFFFF' if not w else PINK), 60, 24)], p, n); q = p + n * 1.7 * K; star(0, 0, 5.4, felt(c if not w else '#FFFFFF', bump=.3), q, n, 1.3); stitches([p + (Matrix.Rotation(a, 3, n) @ Vector((0, 0, 1)).cross(n).normalized()) * 6.8 * K + n * 1.6 * K for a in np.linspace(0, 6.4, 40)], sm, 1.6, 1.3, .3)

def tied(m, edge=None, knot=None, tails=True, w=21, h=13, fat=6.5, fall=0):   # a bow that faces us; fall: how far its ends come to us
    out = []; fold = lambda X, Z, s: (1.7 * cos(atan2(Z, abs(X)) * 10) * math.exp(-(hypot(X, Z) / K / (w * .62)) ** 2) - 2.6 * math.exp(-((abs(X) / K - w * .62) ** 2 + (Z / K) ** 2) / 40) * s) * K
    for k in (-1, 1):
        pts = [(k * x, z) for x, z in corners([(0, -3.4, 1), (w * .55, -h * .92, 5), (w, -h, 5), (w * 1.1, 0, 9), (w, h, 5), (w * .55, h * .92, 5), (0, 3.4, 1)], 3)]; out.append(cushion(pts, fat, m, 2.3, .7, fold, 150, 14, (k * w * .58, 0)))
        if edge: q = I.even(pts, 60); out.append(rope([(x, -.4, z) for x, z in q if abs(x) > 3], .95, edge, 1))
        if tails: out.append(move(grid(lambda u, v: (k * (2 + 9 * u + (v - .5) * (4 + 6 * u)) * w / 21, 1.5 - 1.8 * sin(u * 4) - fall * u, -2 - 15 * u - (1.8 * abs(v - .5) * 2 - 1) * (u > .95) * -1.6), 14, 6, m, 1.2)))
    o = orb(0, -fat * .55, 0, (4.6, 4.4, 5.4), knot or m); out.append(o); return out
@wear()
def bow(): tied(silk(PINK, bump=.35, bscale=120), silk('#FFD3E6'), silk('#E8468F')); p, n = on(69, 50, 1); seat(66, 49, p.y / K - 3, 0, -17, -14, 1.2)

@wear()
def flowers():
    bough((56, 144), 47); foliage([(52, 73, 215, 1), (66, 53, 130, .9), (70, 66, 250, .8), (88, 43, 110, .9), (90, 57, 265, .75), (112, 43, 70, .9), (112, 57, 280, .75), (134, 53, 50, .9), (130, 66, 290, .8), (148, 73, -35, 1), (79, 45, 120, .8), (122, 45, 60, .8)])
    flowers_on([(58, 65, rose('#FF86BE'), 13.5, 10), (76, 51, daisy(YELLOW, '#F08A24', 12), 14.5, 0), (100, 45, rose('#FF4F98'), 16.5, 40), (124, 51, primrose('#B08BFF', '#F1E8FF'), 15, 20), (142, 65, rose('#FF86BE'), 13.5, 70), (88, 53, primrose('#FFFFFF'), 7.5, 0), (112, 53, primrose('#FFFFFF'), 7.5, 30), (66, 61, primrose('#8FCBFF', '#FFFFFF'), 7, 10), (134, 61, primrose('#8FCBFF', '#FFFFFF'), 7, 50)])

def coronet(r, h, n, m, dip=.5, flare=.16, flat=.9, th=1.7):   # a crown with n points, one of them before us
    H = lambda a: h * (dip + (1 - dip) * abs(((a / (2 * pi) + .25) * n % 1) * 2 - 1) ** 1.35)
    def f(u, v): a = 2 * pi * u; q = r * (1 + flare * (v * H(a) / h) ** 1.5); return q * cos(a), q * sin(a) * flat, v * H(a)
    grid(f, 16 * n, 14, m, th, 1); q = r * (1 + flare); return [(q * cos(a), q * sin(a) * flat, h) for a in [2 * pi * k / n - pi / 2 for k in range(n)]]
def jewel(p, r, c): return [turned([(r, 0), (r * .98, r * .3), (r * .62, r * .72), (0, r * .86)], stuff(c, dk(c, .8), rough=.05, coat=1, sub=.1, emit=.10), 40, 20), tor(r * 1.05, r * .2, gold())]
@wear(shade=.8)
def crown():
    g = gold(); r = 30; tips = coronet(r, 30, 8, g, .46); tor(r + .3, 1.9, g, 1.2, .9); tor(r + .7, 1.2, g, 10, .9)
    for x, y, z in tips: orb(x, y, z + 1.6, 2.7, g)
    for k in range(40): a = 2 * pi * k / 40; orb((r + 1.7) * cos(a), (r + 1.7) * sin(a) * .9, 10, .9, gold('#FFE08A'), 10)
    for a, s, c in ((-90, 4.0, '#FF3D8E'), (-135, 3.0, '#38BDF8'), (-45, 3.0, '#38BDF8'), (-112.5, 1.9, '#FFF4FA'), (-67.5, 1.9, '#FFF4FA'), (-158, 1.9, '#FFF4FA'), (-22, 1.9, '#FFF4FA')): n = Vector((cos(rad(a)), sin(rad(a)) / .9, .05)); stand(jewel(None, s, c), Vector(((r + 1.0) * cos(rad(a)), (r + 1.0) * sin(rad(a)) * .9, 5.8 if s < 3.5 else 6.4)) * K, n)
    seat(100, 46.5, -2, 10, s=1.12)

@wear()
def pompom():
    turned([(46, 0), (47.5, 8), (46, 17), (40, 26), (29, 32.5), (14, 36), (0, 37)], wool('#FF6FB2', bump=.35), 720, 190, stocking(40, 5.2, 1.7), .88); turned([(44, -7.5), (48.5, -7), (50.5, -2), (50.5, 4), (48.5, 8.4), (45, 9)], wool('#FFD3E6', bump=.35), 720, 60, ribs(52, 1.7), .88)
    pom(0, 0, 44, 13.5, '#FFFFFF', 6.5, '#FFE6F1'); seat(100, 62, 0, 9, lid=-2)

def cone(r, h, m, col=None, seg=300, n=170, flat=1): return turned([(r, 0), (r * .5, h * .5), (.6, h)], m, seg, n, None, flat, None, col, 0)
def garland(r, c, c2=None): fluff(tor(r, 2.3, felt(c), .6), c, 3.4, 1100, 34, (0, 0, -.08), .5, thick=.75, c2=c2)
@wear(tuft=False)
def party():
    a, b = C('#7F5CFF'), C('#FFCE3A'); cone(21, 54, stuff(painted=True, rough=.32, coat=.35, scale=3), lambda A, S, R_: lerp(a, b, step(.60, .64, ((S / 13.5 + A / (2 * pi)) % 1)))); garland(21, PINK, '#FF9CC8'); pom(0, 0, 55, 8.8, PINK, 4.6, '#FF9CC8', 3); seat(115, 49, -10, 9, 14, lid=-1)

@wear()
def carrotHat():
    rg = [6, 15, 23, 32, 41]; c = felt('#FF8420', '#F06A0C', emit=.04); o = turned([(30, 0), (32, 5), (31, 16), (27, 29), (20, 41), (11, 49), (0, 51)], c, 240, 150, lambda a, s, r: -1.7 * sum(np.exp(-((s - q) / 1.3) ** 2) * step(-.25, .35, np.cos(a - 4.3 - i * 1.9)) for i, q in enumerate(rg)) + .5 * np.sin(a * 5 + s * .1), .92); nap(o, 1.3, 2600, 34)
    turned([(29, -3), (32.5, -2.6), (34, .5), (33, 3.6), (30, 4)], wool('#FF9A3E'), 500, 40, ribs(40, 1.3), .92)
    for i, (x, y, z, w) in enumerate([(-17, -3, 17, 6), (16, -3, 18, 6), (-9, 3, 26, 6.5), (10, 2, 25, 6.5), (0, -2, 30, 7)]): q = swept([(0, 0, 47, 2.2), (x * .35, y * .5, 47 + z * .45, w * .55), (x * .8, y, 47 + z * .8, w * .8), (x, y, 47 + z, .6)], felt(['#3E9A3E', '#5DB843', '#4CAF46', '#63C04A', '#6FCB52'][i]), 40, 30, None, .42); nap(q, 1.1, 300, 30)
    seat(99, 58, 0, 9, -8, lid=-1)

def button_eye(r, p=.56): return [turned([(r, 0), (r, r * .3), (r * .8, r * .55), (0, r * .7)], gloss('#FFFFFF', rough=.2), 40, 16), move(turned([(r * p, 0), (r * (p - .06), r * .2), (0, r * .28)], gloss('#1E1922', rough=.1), 32, 12), (r * .1, -r * .06, r * .62)), move(orb(0, 0, 0, r * .16, light('#FFFFFF', 1.5), 12), (-r * .12, r * .22, r * .92))]
@wear()
def frogHat():
    c = '#63C552'; m = felt(c); o = turned([(46, 0), (47.5, 7), (45.5, 16), (39, 24.5), (27, 30.5), (13, 33.5), (0, 34)], m, 240, 90, None, .88); nap(o, 1.7, 3600, 30)
    r = turned([(45, -5), (49, -4.5), (50.5, -1), (49.5, 3.2), (46, 4.2)], felt('#4DAE41'), 240, 40, None, .88); nap(r, 1.4, 1800, 36)
    for k in (-1, 1): e = orb(k * 24, -9, 32, (13.5, 11.5, 13.5), m, 40); nap(e, 1.6, 900, 30); move(up_eye(8.4), (k * 24 + k * -.6, -19.6, 33.0))
    seat(100, 62, 0, 9, lid=-2); T = tree_of(roots_all()); L_ = [shown(T, x, 47 + 6.5 * (1 - ((x - 100) / 15) ** 2))[0] + Vector((0, -.5 * K, 0)) for x in np.linspace(85, 115, 15)]; I.pipe('smile', L_, .95 * K, felt('#2F7A2C'), 2)
    for x in (72, 128): p, n = shown(T, x, 52); stand([turned([(5, 0), (4.6, .8), (0, 1.2)], felt('#FF9DB5'), 40, 12)], p, n)
def up_eye(r): return move(button_eye(r), rot=(90, 0, 0))
def roots_all(): return [o for o in fresh()]

@wear()
def viking():
    st = stuff('#C3CAD8', '#9AA3B8', 7, rough=.30, metal=.88, bump=.25, bscale=16, dist=.8); dr = stuff('#8E97AE', '#747C94', 7, rough=.34, metal=.85, bump=.2, bscale=16, dist=.8); go = gold('#E7B048')
    turned([(44, 0), (45, 8), (43, 18), (36.5, 28), (25, 35), (12, 38.5), (0, 39)], st, 200, 80, None, .88)
    for rz in (0, 90): move(grid(lambda u, v: (46.4 * cos(pi * u) * max(1e-6, abs(cos(pi * u))) ** -.2, (v - .5) * 9.5, 40.6 * sin(pi * min(u, 1 - 1e-6)) ** .8), 50, 6, dr, 1.4), rot=(0, 0, rz), s=(1, .88, 1) if rz == 0 else (.88, 1, 1))
    turned([(43, -6), (47.6, -5.6), (49, -3), (49, 3.4), (47.6, 6), (44, 6.4)], dr, 200, 40, None, .88, sm=3); tor(48.6, 1.1, go, -5, .88); tor(48.6, 1.1, go, 5.4, .88)
    for k in range(16): a = 2 * pi * (k + .5) / 16; orb(49.6 * cos(a), 49.6 * sin(a) * .88, .2, 2.0, go, 16)
    for k in range(1, 6): a = pi * k / 6; orb(0, -47 * .88 * cos(a) * max(1e-6, abs(cos(a))) ** -.2, 41.2 * sin(a) ** .8, 1.5, go, 14)
    for k in (-1, 1): h = swept([(k * 38, -2, 12, 9.4), (k * 50, -3, 14, 8.8), (k * 60, -4, 22, 7.2), (k * 65, -5, 34, 4.8), (k * 63, -6, 47, 2.4), (k * 60, -6, 53, .7)], stuff(painted=True, rough=.42, coat=.25, sub=.15, scale=9), 60, 90, lambda a, s, r: .35 * np.sin(s * 1.5) * (r > 2), 1, lambda A, S, R_: lerp('#FFF4DC', '#B98A5A', step(38, 66, S) * .9 + .12 * np.sin(S * 1.5))); move(tor(9.6, 1.9, go), (k * 44, -2.6, 12.4), (0, 82 * k, 0))
    seat(100, 60, 0, 9, lid=-3)

@wear(shade=.75)
def chefHat():
    m = cloth('#F3F0F6', '#E6E1EC', bump=.25, sheen=.1); turned([(34, -4), (36.6, -3.4), (37.2, 2), (36.6, 14), (35, 15.5)], m, 200, 40, None, .92)
    turned([(34, 14), (39, 16), (47, 21), (52, 31), (50, 42), (41, 50), (27, 54), (12, 53.5), (0, 51)], m, 480, 150, lambda a, s, r: 3.0 * np.cos(a * 15) * np.exp(-((s - 9) / 13) ** 2) + 5.2 * np.sqrt(np.abs(np.cos(a * 2.5 + .5))) * step(8, 34, s) * np.clip(r / 30, 0, 1) + 1.5 * np.cos(a * 9 + s * .13) * step(16, 46, s) * np.clip(r / 30, 0, 1), .9)
    seat(100, 55, 0, 8, -4, lid=-2); T = tree_of(roots_all())
    for y in (44.5, 56): Q = [shown(T, x, y - .0022 * (x - 100) ** 2)[0] for x in np.linspace(68, 132, 40)]; stitches([q + Vector((0, -.25 * K, 0)) for q in Q if q], cloth('#A99CBE'), 2.6, 2.0, .36)

@wear()
def unicorn():
    h = 59; o = swept([(0, 0, -4, 11.6), (0, 0, 12, 9.4), (0, 0, 30, 6.0), (0, 0, 46, 2.8), (0, 0, h, .5)], stuff(painted=True, rough=.22, coat=.8, sub=.15, metal=.25, scale=3), 120, 260, lambda a, s, r: r * .17 * np.abs(np.sin((a - s * .42) * 1.0)) ** .7, 1, lambda A, S, R_: lerp(lerp('#FF8CC8', '#FFF3FA', step(.12, .6, np.abs(np.sin(A - S * .42)))), '#FFD76A', step(30, 62, S) * .75)); seat(100, 55, -24, 9)
    foliage([(74, 57, 170, .9), (82, 47, 130, .8), (126, 57, 10, .9), (118, 47, 50, .8), (88, 62, 230, .7), (112, 62, 310, .7)])
    flowers_on([(80, 56, primrose('#B08BFF', '#F1E8FF'), 14, 0), (120, 56, primrose('#FFCB34', '#FFF3C4', '#FF8A3A'), 14, 30), (100, 61, rose('#FF6FB0'), 11.5, 0), (67, 64, primrose('#FFFFFF'), 7.5, 20), (133, 64, primrose('#8FCBFF', '#FFFFFF'), 7.5, 40), (89.5, 63, primrose('#FFFFFF'), 5.5, 0), (111, 63, primrose('#FFFFFF'), 5.5, 30)], .7, 4)

def strawhat(c, c2, prof, flat=.92): m = stuff(painted=True, scale=22, rough=.62, sheen=.15, bump=.3, bscale=70); d = plait(4.6, 5.4, 1.5); return turned(prof, m, 560, 230, d, flat, None, lambda A, S, R_: lerp(c2, c, .15 + d(A[:1], S[:, :1], R_[:, :1]) / 1.5 * .9))
HATP = [(38, -2.6), (56, -2.0), (59.5, -.6), (59, 1.2), (50, 1.6), (40, 2.6), (37.6, 7), (36.6, 16), (34.5, 26), (28, 34), (16, 38.6), (0, 39.5)]
def band(prof, m, flat=.92, **k): return turned(prof, m, 200, 24, None, flat, sm=3, **k)
@wear()
def sunhat():
    strawhat('#FFDD85', '#C98F2E', HATP); band([(38.2, 3.6), (40, 4.4), (39.4, 13.5), (37.6, 14.6)], silk(PINK)); seat(100, 56, 0, 11, 0, lid=-5, brim=True); T = tree_of(roots_all()); p, n = shown(T, 125, 51)
    for a, k in ((200, 1), (330, 1), (250, .9)): d = Vector((cos(rad(a)), 0, sin(rad(a)))); f = face(n, .6); q = move(leaf()); X = (d - f * d.dot(f)).normalized(); q.rotation_mode = 'QUATERNION'; q.rotation_quaternion = Matrix((X, f.cross(X), f)).transposed().to_quaternion(); q.location = p + f * 1.4 * K; q.scale = (12 * k * K,) * 3
    stand(daisy(), p + n * 2.4 * K, face(n, .7), 0, 13 * K); p, n = shown(T, 112, 55); stand(primrose('#FF8FC2'), p + n * 1.5 * K, face(n, .7), 0, 6.5 * K)

@wear()
def safari():
    m = cloth('#EBDCB0', '#D8C594', bump=.5); d = cloth('#C9B27A'); turned([(38, -3.4), (52, -5.6), (56.5, -5.4), (57, -3.6), (50, -1.0), (42.5, 1.2), (41.5, 7), (40, 18), (35, 29.5), (26, 37), (13, 41), (0, 41.6)], m, 240, 130, lambda a, s, r: -.8 * np.exp(-((((a / (2 * pi) * 8 + .5) % 1) - .5) * r / 1.2) ** 2) * (s > 26), .9); band([(42.2, 2.4), (43.6, 3.2), (42.9, 11), (41.4, 12)], stuff('#7A4C30', '#5F3822', 8, rough=.5, coat=.2, bump=.4, bscale=30), .9)
    for k in range(8):
        a = 2 * pi * (k + .5) / 8 
        for s in (-1, 1): b = a + s * .055; stitches([Vector((q[0] * cos(b), q[0] * sin(b) * .9, q[1])) * K for q in spline([(42.8, 13), (40.7, 18), (35.7, 29.8), (26.5, 37.4), (13.3, 41.5)], 8)], d, 2.4, 1.9, .34)
    orb(0, 0, 42.4, (4.4, 4.4, 2.6), d); stitches([Vector((54.5 * cos(a), 54.5 * sin(a) * .9, -3.0)) * K for a in np.linspace(pi, 2 * pi, 90)], cloth('#A98F56'), 2.6, 2, .36)
    seat(100, 57, 0, 11, lid=-5, brim=True); T = tree_of(roots_all()); p, n = shown(T, 100, 53); b = slab_('buckle', rrect(9, 8, 2), 1.2, gold('#D9A94E'), .4, [rrect(5, 4, 1)]); stand(up(b), p + n * .8 * K, n)
def slab_(name, pts, h, m, bevel=.4, holes=()): return I.slab(name, [(x * K, z * K) for x, z in pts], h * K, m, bevel * K, [[(x * K, z * K) for x, z in l] for l in holes], grow=False)

@wear()
def dinoHood():   # the upper jaw of a kind green dinosaur: teeth round the rim, a crest on top
    c = '#58BE4C'; m = felt(c); o = turned([(46, 0), (48, 7), (46.5, 16), (41, 25), (30, 31.5), (14, 34.6), (0, 35)], m, 240, 90, None, .88); nap(o, 1.7, 3600, 30); q = turned([(45, -5), (49.4, -4.5), (51, -1), (50, 3.2), (46, 4.2)], felt('#43A33A'), 240, 40, None, .88); nap(q, 1.4, 1800, 36)
    for i in range(-4, 5): a = rad(-90 + i * 15.5); w = cushion(corners([(-4.6, 2.5, .8), (4.6, 2.5, .8), (0, -8.2, 1.4)], 1), 1.7, felt('#FFFCF2', '#F2EBDC', emit=.05), 2, .8); move(w, (48.6 * cos(a), 48.6 * .88 * sin(a), -3.6), (0, 0, i * 15.5))
    for i, a in enumerate((-66, -40, -14, 14, 40, 66)): s = (.8, .98, 1.12, 1.12, .98, .8)[i]; q = cushion(corners([(-9, -4, 1.6), (9, -4, 1.6), (0, 15.5, 2.6)], 2), 3.8, felt('#FF9635', '#F07C1C'), 2, 1); nap(q, 1.1, 500, 34); move(q, (46.5 * sin(rad(a)), 0, 1.5 + 33 * cos(rad(a)) ** .8), (0, a * .86, 0), s)
    seat(100, 60, 0, 9, lid=-2); T = tree_of([o])
    for k in (-1, 1):
        p, n = shown(T, 100 + k * 21, 43); e = orb(0, 0, 0, (11.8, 11.4, 6.4), m); nap(e, 1.4, 700, 30); stand([e, move(button_eye(8.6, .68), (-k * .5, -.8, 4.0))], p, face(n, .5)); p, n = shown(T, 100 + k * 6.5, 54); stand([orb(0, 0, 0, (1.9, 1.4, 1.0), felt('#2C7A28'), 14)], p + n * .6 * K, n)
        for x, y, z in ((39, 45, 2.7), (34, 37, 2.0), (43, 53, 2.0)): p, n = shown(T, 100 + k * x, y); stand([turned([(z, 0), (z * .9, .7), (0, 1)], felt('#97E080'), 24, 8)], p + n * .6 * K, n) if p else None

@wear()
def cowboy():
    m = felt('#B97440', '#9C5C2E', sheen=.4); LIFT = lambda x, y, r: 15 * step(36, 62, r) * (np.abs(x) / np.maximum(r, 1)) ** 2.2 - 3.5 * step(34, 60, r) * (np.abs(y) / np.maximum(r, 1)) ** 2
    def warp(x, y, z):
        r = np.hypot(x, y); zz = z + LIFT(x, y, r) * (z < 8); h = step(12, 38, z); zz = zz - 8.5 * np.exp(-(x / 8.5) ** 2) * h * (1 - .25 * step(-10, 30, y)); pin = np.exp(-(((np.abs(x) - 24) / 9) ** 2)) * step(6, -26, y) * h; return x * (1 - .20 * pin), y * (1 + 0 * x), zz - 1.5 * pin
    o = turned([(36, -1.6), (56, -1.6), (63, -.8), (64.5, .5), (63, 1.6), (50, 1.6), (38.5, 2.4), (36, 8), (34.8, 20), (33, 32), (28, 38.5), (14, 40), (0, 40)], m, 260, 150, None, .88, warp); nap(o, .9, 3000, 28, .38)
    band([(36.6, 3.4), (38.4, 4.2), (37.3, 13), (35.4, 14)], stuff('#5A3520', '#432616', 8, rough=.45, coat=.25, bump=.4, bscale=30), .88)
    rim = [(63.8 * cos(a), 63.8 * sin(a) * .88) for a in np.linspace(0, 2 * pi, 121)]; rope([(x, y, .3 + float(LIFT(np.array(x), np.array(y), np.array(hypot(x, y))))) for x, y in rim], 1.0, felt('#7D4824'), 1)
    seat(100, 57, 0, 12, lid=-5, brim=True); T = tree_of(roots_all()); p, n = shown(T, 100, 40); star(0, 0, 8, gold(), p + n * .4 * K, face(n, .5), 2.4)
    for x in (71, 129): p, n = shown(T, x, 53.5); stand(jewel(None, 2.0, '#38C6C8'), p + n * .3 * K, n) if p else None

def drape(cols, side, x0, y0, dx, L_, w=6.2, seed=2):   # ribbons that fall from behind the flowers over his ear
    k = random.Random(seed)
    for i, c in enumerate(cols):
        t = i / max(1, len(cols) - 1); q = k.uniform(0, 6); l = L_ * (1 - .20 * abs(t - .4) + .06 * sin(i * 2.4)); X = lambda u: x0 + side * (dx * (t - .3) * u ** .8 + 7 * u + 2.2 * sin(u * 6 + q) * u); Y = lambda u: y0 + l * u; D = [on(X(u), Y(u), 0, True)[0].y / K for u in np.linspace(0, 1, 12)]; D = [min(D[max(0, j - 1):j + 2]) for j in range(12)]
        def f(u, v): h = .004; tx, ty = X(u + h) - X(u), Y(u + h) - Y(u); g = hypot(tx, ty); s = (v - .5) * w * (1 - .22 * abs(sin(u * 5 + q))); return P(X(u) - ty / g * s, Y(u) + tx / g * s + (abs(v - .5) * 5 - 1.2) * (u > .985), float(np.interp(u, np.linspace(0, 1, 12), D)) - 8.5 - i * .7 - 1.6 * (1 + sin(u * 8 + q)) + (v - .5) * w * .55 * sin(u * 6 + q))
        grid(f, 46, 6, silk(c), .7, 1, world=True)
@wear(shade=.55)
def ribbonWreath():
    drape(['#4CB84C', '#FF5FA2', '#FFD23F', '#3F8FF0'], -1, 53, 66, 26, 74, seed=2); drape(['#4CB84C', '#A987FF', '#FFD23F', '#E2313B'], 1, 147, 66, 26, 74, seed=5)
    bough((55, 145), 44, 68); foliage([(50, 71, 215, .9), (62, 52, 140, .9), (66, 66, 250, .8), (77, 41, 120, .9), (92, 36, 100, .9), (108, 36, 80, .9), (123, 41, 60, .9), (138, 52, 40, .9), (134, 66, 290, .8), (150, 71, -35, .9), (92, 55, 262, .7), (110, 55, 280, .7), (78, 58, 255, .7), (122, 58, 285, .7)])
    flowers_on([(57, 64, poppy(), 12.5, 0), (69.5, 52, sunflower(), 12, 0), (84, 45, cornflower(), 12, 0), (100, 42.5, poppy(), 16, 30), (116, 45, primrose('#FF7AB8'), 13, 0), (130.5, 52, sunflower(), 12, 10), (143, 64, poppy(), 12.5, 50), (77, 58, daisy(), 7, 0), (91.5, 56, daisy(), 6.5, 0), (108.5, 56, daisy(), 6.5, 0), (123, 58, cornflower(), 7.5, 0)], .66)

@wear(tuft=False, pad=6)
def headphones():
    d = stuff('#4A3758', '#3A2B46', 6, rough=.5, bump=.4, bscale=40, coat=.15); g = gloss(PINK); s = stuff('#D9D4E4', None, 5, rough=.22, metal=.9)
    arc = lambda R1, R2, y=0, n=25: [(R1 * cos(a), y, R2 * sin(a)) for a in np.linspace(pi, 0, n)]; I.group([rope(arc(52, 61), 4.6, d, 3)], (0, -4 * K, 0), (0, 0, 0), (1, 1.7, 1)); rope([(x, y - 4, z + .3) for x, y, z in arc(52, 65.6)][2:-2], 1.3, g, 3); I.group([rope(arc(49, 57.4)[6:-6], 4.0, felt('#FF9CC8'), 3)], (0, -4 * K, 0), s=(1, 2.0, 1))
    for k in (-1, 1):
        c = [turned([(0, -7), (13, -7), (17, -5), (18.2, -1), (17, 3), (12, 4.4), (0, 4.4)], felt('#574267'), 100, 40, lambda a, s, r: .5 * np.cos(a * 14) * (r > 11), 1), turned([(16.8, 2.4), (18, 4), (17.8, 8), (15, 11.5), (9, 13), (0, 13.4)], g, 100, 50), tor(17.5, 1.1, s, 4), tor(9.4, 1.0, s, 13), turned([(8.6, 12.6), (7.8, 14), (0, 14.6)], gloss('#FFE3F0'), 60, 14), move(cushion(corners(star_pts(5, 5.4, 2.7), .7), 1.2, g, 1.7, .3), (0, 0, 14.6), (-90, 0, 90 * k))]; D = min(on(100 + k * x, y, 0, True)[0].y / K for x in (40, 50, 58) for y in (80, 92, 104)) + 2
        e = move(c, s=(1, .9, 1)); e = move(e, rot=(0, 86 * k, 0)); e = move(e, (k * 51, D, -5), (0, 0, -k * 52)); rope([(k * 51.8, -4, 10), (k * 56, D * .5, 12), (k * 56, D + 2, 8)], 2.4, s, 4)
    seat(100, 88, 0, 0)

@wear()
def cap():
    b = cloth('#3F8DF2', '#2F78DA', bump=.5); d = cloth('#2C66C8', '#2457B2', bump=.5); w = cloth('#CFE3FF'); pr = [(38, -2), (39.6, 0), (40, 7), (38.5, 17), (33.5, 26.5), (24, 33.5), (12, 37), (0, 37.6)]
    turned(pr, b, 240, 100, lambda a, s, r: -.8 * np.exp(-((((a / (2 * pi) * 6) % 1) - .5) * r / 1.1) ** 2), .92); orb(0, 0, 38, (3.8, 3.8, 2.4), d)
    for k in range(6):
        for s in (-1, 1): a = 2 * pi * (k + .5) / 6 + s * .06; stitches([Vector(((q[0] + .35) * cos(a), (q[0] + .35) * sin(a) * .92, q[1] + .2)) * K for q in spline(pr[2:-1], 8)], w, 2.2, 1.8, .32)
    V_ = lambda u, v: (lambda a: ((38.6 + v * (31 * (max(0, cos(a * 1.12)) ** .55)) ) * sin(a), -(38.6 * .92 + v * 31 * (max(0, cos(a * 1.12)) ** .55)) * cos(a) * 1.0, -1.2 - 5.5 * v * v + 3.2 * (abs(a) / 1.3) ** 2 * -v - .6))((u - .5) * 2 * 1.32)
    grid(V_, 40, 12, d, 2.2, 1); [stitches([Vector(V_(u, v)) * K + Vector((0, 0, 1.35 * K)) for u in np.linspace(.08, .92, 60)], w, 2.4, 1.8, .34) for v in (.35, .6, .85)]
    seat(98, 57, 0, 11, 0, 47, lid=-6, brim=True); T = tree_of(roots_all()); p, n = shown(T, 90, 41); stand([turned([(9.2, -2.6), (9.2, .6), (8.4, 1.2), (0, 1.6)], felt('#FFFFFF'), 60, 14)], p + n * 2.3 * K, n); star(0, 0, 6.6, felt(YELLOW, '#F5B81E'), p + n * 3.8 * K, n, 1.6)

@wear()
def mortarboard():
    m = felt('#3B3550', '#2C2740', sheen=.25); g = silk('#FFC933'); turned([(31, -5), (33, -4.4), (33, 6), (31, 15), (0, 16)], m, 160, 40, None, .92, sm=3); b = box('board', (0, 0, 17.6 * K), (72 * K, 72 * K, 3.0 * K), m, (0, 0, pi / 4), .7 * K); band([(33, -3.6), (34, -3), (34, .4), (33, 1)], silk('#FFC933'))
    orb(0, 0, 20.2, (4, 4, 2), g); c = [(0, 0, 21), (10, -8, 20.4), (20, -17, 20.2), (28.5, -24.5, 20), (30.6, -26.6, 17.5), (31, -27, 10), (31, -27, -1)]; rope(c, 1.05, g, 6); rope([(x + .8 * sin(i * 2), y, z + .5) for i, (x, y, z) in enumerate(c)], .7, silk('#FFE28A'), 6)
    orb(31, -27, -2, 2.9, g); k = random.Random(3); I.strands('tas', [[tuple(q * K for q in p) for p in ((31 + x * .5, -27 + y * .5, -2), (31 + x, -27 + y, -8), (31 + x * 1.35, -27 + y * 1.3, -16 + k.uniform(-1, 1)))] for x, y in [(3.2 * k.uniform(-1, 1), 3 * k.uniform(-1, 1)) for _ in range(90)]], .42 * K, g); move(tor(2.5, .8, silk('#FFE28A')), (31, -27, -5.4))
    seat(100, 51, -2, 19, lid=-3)

def spangles(T, l, m=None):   # small stars and dots sewn on: (x, y, size, colour)
    for i, (x, y, r, c) in enumerate(l):
        p, n = shown(T, x, y)
        if p: star(0, 0, r, m or gold(c), p + n * .2 * K, n, max(.8, r * .22), i * 23) if r > 2.4 else stand([orb(0, 0, 0, (r, r, r * .5), m or gold(c), 14)], p + n * .2 * K, n)
@wear()
def wizardHat():
    m = felt('#6C48D6', '#5232B4', sheen=.45); d = lambda a, s, r: .9 * np.sin(s * .9 + 1.5 * np.sin(a * 2)) * np.clip((s - 24) / 20, 0, 1) * np.clip(r / 10, 0, 1)
    o = swept([(0, 0, 0, 37.5), (0, 0, 10, 34.5), (-1, 0, 24, 26), (-3, 0, 38, 17.5), (-3, -1, 50, 11), (3, -2, 61, 6.6), (12, -3, 65, 3.6), (19, -4, 61, 1.2)], m, 200, 150, d, .92); nap(o, .9, 2400, 28, .38)
    o = turned([(34, -1.8), (52, -1.8), (56.5, -.6), (56.5, .8), (50, 1.6), (36, 2.2)], m, 220, 50, None, .92, lambda x, y, z: (x, y, z + 2.2 * np.sin(np.arctan2(y, x) * 3 + .6) * step(38, 56, np.hypot(x, y / .92)))); nap(o, .9, 1600, 28, .38); band([(37.4, 1.6), (38.8, 2.4), (37.2, 9), (35.4, 9.8)], gold('#F6BE3C', rough=.34))
    orb(20, -4, 58, 4, gold()); seat(100, 57, 0, 11, lid=-5, brim=True); T = tree_of(roots_all()); spangles(T, [(98, 32, 7.4, '#FFD04A'), (118, 43, 5, '#FFE08A'), (80, 43, 4.2, '#FFE08A'), (90, 18, 3.8, '#FFD04A'), (106, 45, 1.7, '#FFE9A8'), (88, 34, 1.5, '#FFE9A8'), (107, 20, 1.5, '#FFE9A8'), (72, 50, 1.4, '#FFE9A8'), (128, 50, 1.4, '#FFE9A8')])

# ================= the holidays' hats =================
GROUP[0] = 'season'
WHITE = '#FFFDFA'
def trim(r, t, c=WHITE, l=4.2, flat=.9, z=0, c2='#F1ECF4'):   # a roll of white fur round the rim
    o = tor(r, t - l * .55, None, z, flat); return fluff(o, c, l, 1800, 40, (0, 0, -.05), .5, .06, .75, 1.0, 4, c2)
@wear()
def prop_santaHat():
    m = felt('#E02A35', '#C01B28', sheen=.7); d = lambda a, s, r: (1.0 * np.sin(s * .42 + 1.4 * np.sin(a * 2 + s * .05)) * np.clip((s - 14) / 24, 0, 1)) * np.clip(r / 14, 0, 1)
    o = swept([(0, 0, 0, 37), (1, 0, 10, 35.5), (4, 0, 24, 29.5), (12, -1, 37, 22), (26, -3, 44, 15), (41, -6, 41, 10), (51, -9, 31, 6.5), (55, -11, 21, 4)], m, 200, 160, d, .92); nap(o, 1.6, 3600, 30)
    trim(37.5, 7.2, z=1); pom(56, -12, 13, 11, WHITE, 5.5, '#F1ECF4', 5); seat(100, 53, 0, 8, -8, lid=-2)

@wear()
def prop_witchHat():
    m = felt('#6B35A8', '#4F2283', sheen=.45); d = lambda a, s, r: 1.0 * np.sin(s * .8 + 1.7 * np.sin(a * 2 + 1)) * np.clip((s - 22) / 20, 0, 1) * np.clip(r / 10, 0, 1)
    o = swept([(0, 0, 0, 35.5), (0, 0, 12, 32), (0, 0, 26, 24), (2, 0, 40, 16), (8, -1, 54, 10), (18, -2, 65, 6), (29, -4, 70, 3), (35, -5, 67, 1)], m, 200, 150, d, .92); nap(o, .9, 2400, 28, .38)
    o = turned([(32, -1.8), (50, -1.8), (54.5, -.6), (54.5, .8), (48, 1.6), (34, 2.2)], m, 220, 50, None, .92, lambda x, y, z: (x, y, z + 2.6 * np.sin(np.arctan2(y, x) * 3 + 2.0) * step(36, 54, np.hypot(x, y / .92)))); nap(o, .9, 1600, 28, .38)
    band([(35.4, 1.6), (37.2, 2.4), (35, 11), (33, 12)], silk('#FF8A24')); orb(36, -5, 65.5, 3.6, gold('#FFD04A')); seat(99, 56, 0, 11, -6, lid=-5, brim=True); T = tree_of(roots_all()); p, n = shown(T, 98, 51.5); stand(up(slab_('buckle', rrect(15, 12.5, 2.5), 1.8, gold(), .6, [rrect(9, 6.5, 1.4)])), p + n * .9 * K, n)
    spangles(T, [(92, 30, 5.6, '#FFD75E'), (112, 25, 3.8, '#FFE08A'), (108, 38, 1.6, '#FFE9A8'), (80, 40, 1.6, '#FFE9A8'), (99, 17, 1.6, '#FFE9A8'), (119, 41, 3.2, '#FFE08A')])

def hoop(x0, x1, top, y0, r, m, w=1.0):   # a hairband over the top of his head
    p = [on(x, y0 - (y0 - top) * (1 - ((x - (x0 + x1) / 2) / ((x1 - x0) / 2)) ** 2) ** .8, .8)[0] / K for x in np.linspace(x0, x1, 21)]; return rope(p, r, m, 4)
def heart(r, h, m): return cushion([(x * r, z * r) for x, z in heart_pts(1, 80)], h, m, 2.1, .7)
@wear()
def prop_heartBand():
    hoop(55, 145, 43, 70, 3.4, silk(PINK));
    part('__pp-boing', hides=()); w = stuff('#E8E2F0', None, 5, rough=.2, metal=.95)
    for k, c in ((-1, RED), (1, PINK)):
        b = on(100 + k * 22, 45.5, 2.6)[0] / K; e = Vector((k * 40, b.y, (202 - 24))); a = Vector((b.x, b.y, b.z)); L_ = (e - a).length; ax = (e - a).normalized(); s1 = ax.cross(Vector((0, 1, 0))).normalized(); s2 = ax.cross(s1); N = 90; rope([a + (e - a) * (i / N) + (s1 * cos(i / N * 2 * pi * 6) + s2 * sin(i / N * 2 * pi * 6)) * 2.5 for i in range(N + 1)], .62, w, 1); orb(a.x, a.y, a.z, (4.2, 3.6, 3.2), silk(c)); h = heart(13.5, 6, felt(c, sheen=.8)); nap(h, 1.4, 1100, 40); move(h, (e.x, e.y, e.z + 8), (0, k * 14, 0))

@wear()
def prop_leprechaunHat():
    m = felt('#2FA152', '#22803F', sheen=.45); o = turned([(33, 0), (32.6, 10), (33.4, 30), (35.6, 48), (35, 50.5), (30, 50), (0, 49)], m, 220, 120, None, .92, sm=3); nap(o, 1.0, 3600, 34, .36); o = turned([(31, -1.8), (47, -1.4), (51.5, .6), (51.6, 2.2), (46, 1.8), (34, 1.8)], m, 220, 50, None, .92, lambda x, y, z: (x, y, z + 5.5 * step(34, 52, np.hypot(x, y)) * (np.abs(x) / 52) ** 2)); nap(o, 1.0, 1900, 34, .36)
    band([(33.4, 3), (35, 3.6), (34.6, 15), (33, 16)], stuff('#2E2833', '#211C26', 7, rough=.42, coat=.3, bump=.3, bscale=30)); seat(100, 54, 0, 10, -8, lid=-5, brim=True); T = tree_of(roots_all()); p, n = shown(T, 99, 49); stand(up(slab_('buckle', rrect(17, 14.5, 2.5), 2.2, gold(), .7, [rrect(10, 7.5, 1.4)])), p + n * 1.0 * K, n, 8)
    p, n = shown(T, 113, 24); q = stand(shamrock('#B4F296'), p + n * 1.6 * K, face(n, .5), 12, 10 * K); d = Vector((.45, 0, -1)); I.pipe('st', [p + n * 1.4 * K, p + n * 1.8 * K + d * 6 * K, p + n * 1.4 * K + d * 11 * K + Vector((2 * K, 0, 0))], .9 * K, felt('#95DC7C'), 3)

@wear()
def prop_flowerCrown():
    bough((57, 143), 46, 68, 1.3, '#6BA548'); foliage([(53, 71, 215, .9), (67, 54, 130, .85), (69, 65, 250, .8), (89, 42, 110, .85), (90, 56, 265, .7), (111, 42, 70, .85), (111, 56, 280, .7), (133, 54, 50, .85), (131, 65, 290, .8), (147, 71, -35, .9)], ('#7CC96A', '#96D67E', '#62B85C'))
    flowers_on([(60, 63, primrose('#FFA6CB', '#FFF2F7'), 11.5, 0), (79, 50, daisy('#FFF3A6', '#FF9E3A', 12), 12, 0), (100, 45.5, primrose('#9ADCFF', '#FFFFFF'), 13.5, 36), (121, 50, rose('#FFA6CB'), 11.5, 0), (140, 63, primrose('#CDB8FF', '#FFFFFF'), 11.5, 20), (69, 57, primrose('#FFFFFF'), 5.5, 0), (90, 48, primrose('#FFFFFF'), 5.5, 0), (110.5, 48, primrose('#FFFFFF'), 5.5, 0), (131, 57, primrose('#FFFFFF'), 5.5, 0)])

@wear(tuft=False)
def prop_partyHat():
    a, b = C('#7F5CFF'), C('#FFCE3A'); cone(22.5, 58, stuff(painted=True, rough=.3, coat=.4, scale=3), lambda A, S, R_: lerp(a, b, step(.63, .67, (S / 14.5) % 1))); garland(22.5, '#FF5FA8', '#FF9CC8'); g = gold('#FFD75E')
    for i in range(26): t = i * 2.39996; e = 1 - 1.6 * (i + .5) / 26; q = (1 - e * e) ** .5; I.strands('f', [[(0, 0, 58 * K), (q * cos(t) * 7 * K, q * sin(t) * 7 * K, (58 + 7 * max(e, -.2)) * K), (q * cos(t) * 13.5 * K, q * sin(t) * 13.5 * K, (58 + 13.5 * max(e, -.35)) * K)]], .55 * K, [g, silk(PINK), silk('#7FD6FF')][i % 3])
    orb(0, 0, 58, 4.4, silk(PINK)); seat(102, 50, -9, 9, 12, lid=-1)

@wear(tuft=False)
def prop_bdayHat():
    def col(A, S, R_): row = np.floor(S / 9.5); q = (S / 9.5 - row - .5) * 9.5; z = ((A / (2 * pi) * 8 + row * .5) % 1 - .5) * 2 * pi * R_ / 8; return lerp(C('#FF4F9E'), (1, 1, 1), 1 - step(2.3, 2.9, np.hypot(q, z)))
    cone(23, 58, stuff(painted=True, rough=.32, coat=.35, scale=3), col, 360, 200); garland(23, '#35C3F0', '#8FE0FA'); pom(0, 0, 58, 9.4, '#FFD23F', 5, '#FFB92E', 2, thick=1.0); seat(98, 50, -9, 9, -13, lid=-1)

@wear()
def prop_goggles():
    b = stuff('#2E86E0', '#2470C2', 5, rough=.4, coat=.3); f = lambda u, v: on(54 + 92 * u, 71 - 21 * (1 - (2 * u - 1) ** 2) ** .8 + (v - .5) * 6.5, 1.8)[0]; grid(f, 50, 4, b, 1.6, 1, world=True); pk = gloss('#FF5FA2')
    lens = stuff('#8FE0FF', '#5DBDF2', 2, rough=.05, coat=1, metal=.25, emit=.08)
    for k in (-1, 1):
        o = rrect(27, 20, 9.4, 12); r = rope([(x, 0, z) for x, z in o] + [(o[0][0], 0, o[0][1])], 2.5, pk, 1); c = cushion([(x * .94, z * .92) for x, z in o], 3.0, lens, 2.4, .5); s = cushion([(x * 1.02, z * 1.02) for x, z in o], 1.4, stuff('#2B2F45', None, 5, rough=.6), 5, 5); h = move(orb(0, 0, 0, (3.6, .5, 1.3), light('#FFFFFF', 1.2), 14), (-5.5, -2.6, 4.6), (0, -24, 0)); p, n = on(100 + k * 16.5, 51.5, 4.2); d = p / K; move([r, c, s, h], (d.x, d.y, d.z), (-(math.degrees(atan2(n.z, -n.y))) * .55, 0, k * 16))
    p, n = on(100, 50, 6.0); d = p / K; rope([(d.x - 4.5, d.y + 1, d.z + 1), (d.x, d.y - 1.4, d.z + 2.2), (d.x + 4.5, d.y + 1, d.z + 1)], 1.9, pk, 5); p, n = on(146, 67, 9, True); stand(frangipani(), p, face(n, .8), 18, 15 * K); foliage_on([(156, 77, -40, .9), (137, 75, 200, .8)])
def foliage_on(l, s=11, cols=('#4FA647', '#6BBE4F')):   # leaves on an ear
    for i, (x, y, a, k) in enumerate(l): p, n = on(x, y, 4.0, True); d = Vector((cos(rad(a)), 0, sin(rad(a)))); f = face(n, .6); X = (d - f * d.dot(f)).normalized(); q = move(leaf(cols[i % len(cols)])); q.rotation_mode = 'QUATERNION'; q.rotation_quaternion = Matrix((X, f.cross(X), f)).transposed().to_quaternion(); q.location = p; q.scale = (s * k * K,) * 3

@wear()
def prop_vinok():
    bough((54, 146), 43, 69, 1.7); foliage([(49, 73, 215, 1), (60, 53, 140, 1), (65, 68, 250, .85), (75, 41, 125, .95), (90, 35, 105, .9), (110, 35, 75, .9), (125, 41, 55, .95), (140, 53, 40, 1), (135, 68, 290, .85), (151, 73, -35, 1), (87, 57, 262, .75), (113, 57, 280, .75), (77, 60, 250, .7), (123, 60, 290, .7)])
    flowers_on([(57, 65, poppy(), 11, 0), (68.5, 53, cornflower(), 10, 0), (82, 46, poppy(), 12, 30), (118, 46, poppy(), 12, 0), (131.5, 53, cornflower(), 10, 0), (143, 65, poppy(), 11, 50), (100, 42, sunflower(), 16.5, 0), (75, 60, daisy(), 6, 0), (125, 60, daisy(), 6, 0), (92, 57, daisy(), 5.5, 0), (108.5, 57, cornflower(), 6, 0)], .68)
    part('__pp-ribbons', hides=('head',))
    for i, (c, x1, y1, ph) in enumerate([('#3FA64A', 147, 130, 0), ('#1F5FD0', 157, 134, 1.3), ('#FFD21F', 168, 128, 2.4), ('#E2313B', 179, 122, 3.4)]):
        x0, y0 = 141 + i * 2.6, 64 - i * 1.5; X = lambda u: x0 + (x1 - x0) * u ** .62 + 2.6 * sin(u * 6 + ph) * u; Y = lambda u: y0 + (y1 - y0) * u
        def f(u, v): h = .004; tx, ty = X(u + h) - X(u), Y(u + h) - Y(u); g = hypot(tx, ty); s = (v - .5) * 7.2 * (.7 + .3 * u); return P(X(u) - ty / g * s, Y(u) + tx / g * s + (abs(v - .5) * 5 - 1.2) * (u > .985), -39 + i * 1.8 + 2.4 * sin(u * 7 + ph) + (v - .5) * 5 * sin(u * 5 + ph))
        grid(f, 40, 6, silk(c), .7, 1, world=True)

# ================= what he wears for a moment =================
GROUP[0] = 'props'
@wear()
def prop_tophat():
    m = felt('#3A2A45', '#2A1D33', sheen=.5, bump=.4); o = turned([(29.5, 0), (28.6, 8), (28.2, 24), (30.4, 41), (30, 43), (26, 43.2), (0, 42.4)], m, 220, 120, None, .92, sm=3); nap(o, .8, 3000, 34, .32); o = turned([(28, -1.6), (41, -1.4), (45.5, .4), (45.6, 2), (41, 1.7), (30, 1.8)], m, 220, 50, None, .92, lambda x, y, z: (x, y, z + 5 * step(29, 46, np.hypot(x, y)) * (np.abs(x) / 46) ** 2)); nap(o, .8, 1600, 34, .32)
    band([(30, 2.6), (31.4, 3.2), (30.4, 12.5), (29, 13.4)], silk(PINK)); seat(100, 49, 0, 10, 5, lid=-5, brim=True); T = tree_of(roots_all()); p, n = shown(T, 116, 42); stand(up(move(tied(silk('#FF86BA'), None, None, False, 10, 6.5, 3.6), s=1)), p + n * 1.5 * K, face(n, .4), 0)

def snowm(): return stuff('#F6FAFF', '#DDE9FA', 6, rough=.6, bump=.5, bscale=30, dist=1.2, sub=.3, emit=.03)
def heap(balls, res=1.6, seed=1):   # a heap of snow: balls (x, y, depth, radii) in the units of the sheet, melted and grainy
    o = blob('heap', [(P(x, y, d), tuple(q * K for q in r)) for x, y, d, r in balls], res=res * K, thr=.6); o.data.materials.append(snowm()); smooth(o, 2); s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1; q = o.modifiers.new('d', 'DISPLACE'); x = bpy.data.textures.new('sn', 'CLOUDS'); x.noise_scale = .09; x.noise_depth = 3; q.texture = x; q.strength = 1.5 * K; q.texture_coords = 'GLOBAL'; return o
def flakes(l, seed=1):   # crumbs of snow on the fur
    k = random.Random(seed); m = snowm()
    for x, y, r in l:
        p, n = on(x, y, 1.4, True); q = orb(0, 0, 0, (r, r * .8, r * .7), m, 12); q.location = p; q.rotation_euler = (k.random() * 3, k.random() * 3, k.random() * 3)
def drift(l, th=.55): heap([(x, y, on(x, y, up, True)[0].y / K, (rx, max(4.5, rx * th), rz)) for x, y, rx, rz, up in l])   # snow that lies on him: x, y, how wide, how high, how far out
@wear(cover=8, tuft=False, shade=.5)
def prop_snowcap():
    drift([(100, 46, 24, 10, 1), (83, 48, 15, 9, 1), (117, 48, 15, 9, 1), (100, 38, 19, 9, -3), (86, 39, 13, 8, -3), (114, 39, 13, 8, -3), (70, 53, 10, 6, 1), (130, 53, 10, 6, 1), (92, 55, 10, 5, 1), (111, 54, 8, 5, 1)]); flakes([(66, 63, 1.7), (80, 64, 1.4), (97, 66, 1.6), (118, 63, 1.9), (134, 62, 1.5), (58, 70, 1.4), (142, 70, 1.6), (106, 62, 1.2)])
@wear(cover=5, shade=.35)
def prop_earSnow():
    for k in (-1, 1): drift([(100 + k * x, y, rx, rz, up) for x, y, rx, rz, up in ((44, 63, 11, 6, .5), (52, 68, 11, 6.5, .5), (37, 58, 8, 5, .5), (58, 76, 8, 6, .5), (62, 85, 5, 5, .3), (49, 76, 5, 4, .3))])
    flakes([(37, 98, 1.9), (45, 97, 1.6), (39, 112, 2.4), (52, 118, 1.8), (44, 132, 2.2), (57, 88, 1.6), (163, 100, 1.8), (154, 98, 1.8), (162, 114, 2.4), (148, 121, 1.6), (157, 134, 2.0), (144, 88, 1.6)])

@wear(shade=0, spp=2, pad=4, q=60, glass=True)
def prop_helmet():   # a bubble of clear glass: only its shine and its edge
    m = bpy.data.materials.new('glass'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; lw, r1, r2 = (t.nodes.new('ShaderNode' + n) for n in ('LayerWeight', 'ValToRGB', 'ValToRGB')); lw.inputs[0].default_value = .5
    for r_, st in ((r1, ((0, '#DDF4FF'), (.6, '#BFEAFF'), (.9, '#8FD0FF'), (1, '#FFFFFF'))), (r2, ((0, .025), (.45, .04), (.72, .14), (.90, .42), (1, .85)))):
        while len(r_.color_ramp.elements) < len(st): r_.color_ramp.elements.new(.5)
        for e, (p, v) in zip(r_.color_ramp.elements, st): e.position = p; e.color = (*srgb(v), 1) if isinstance(v, str) else (v, v, v, 1)
        t.links.new(lw.outputs['Facing'], r_.inputs[0])
    t.links.new(r1.outputs[0], b.inputs['Base Color']); t.links.new(r2.outputs[0], b.inputs['Alpha']); b.inputs['Roughness'].default_value = .04; b.inputs['Coat Weight'].default_value = 0; t.links.new(r1.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .12; b.inputs['Specular IOR Level'].default_value = .25
    o = orb(0, 0, 108, 71, m, 96); g = light('#FFFFFF', 1.35)
    def arc(a0, a1, r, w0): pts = [(r * cos(rad(a)), -48, 108 + r * sin(rad(a))) for a in np.linspace(a0, a1, 14)]; return rope(pts, [w0 * sin(pi * min(.97, max(.03, i / 13))) ** .6 for i in range(14)], g, 3)
    arc(112, 160, 59, 3.0); arc(100, 107, 59.5, 2.4); arc(-52, -22, 62, 1.5); s = stuff('#D8DDEA', '#AEB6CB', 6, rough=.25, metal=.9)
    C_ = lambda a, q=0: ((40 + q) * cos(a), (40 + q) * sin(a), 41 + 8 * sin(a)); rope([C_(a) for a in np.linspace(pi, 2 * pi, 30)], 4.6, s, 2); [orb(*C_(a, 4.2), 1.8, gold(), 12) for a in np.linspace(pi * 1.08, pi * 1.92, 9)]
    move(turned([(6.5, 0), (6, 2.4), (2.6, 4), (0, 4.2)], s, 40, 16), (0, 0, 177)); rope([(0, 0, 178), (0, 0, 194)], 1.3, s, 2); orb(0, 0, 196, 5.2, gloss(PINK, emit=.12))

@wear(cover=6, tuft=False)
def prop_star():
    p = P(100, 28, -10); stand(up(cushion(corners(star_pts(5, 19, 9.8), 2.6), 7.5, gold('#FFC93A', rough=.3, metal=.55, emit=.14), 1.7, .7)), p, Vector((0, -1, .12)), 0)
@wear(tuft=False)
def prop_crown():   # shamrocks all round
    bough((60, 140), 46, 67, 1.3, '#3E8E3E'); foliage([(72, 57, 140, .7), (91, 47, 110, .7), (109, 47, 70, .7), (128, 57, 40, .7)], ('#2F8A3E',))
    flowers_on([(64, 60, shamrock('#46B24F'), 12.5, 24), (81, 48, shamrock('#5CC75F'), 13, 8), (100, 43.5, shamrock('#46B24F'), 15, 0), (119, 48, shamrock('#5CC75F'), 13, -8), (136, 60, shamrock('#46B24F'), 12.5, -24)], .7, 3)
@wear(cover=0, shade=.4)
def prop_petals():   # cherry petals that fell on him
    for i, (x, y, a, s) in enumerate([(80, 50, 20, 1.1), (118, 46, -30, 1.1), (100, 39, 60, 1), (46, 84, 10, 1.05), (154, 96, -20, 1.1), (64, 60, 45, 1), (133, 60, 100, .9), (92, 60, 200, .85), (150, 72, 160, .85), (40, 112, 70, .85)]): p, n = on(x, y, 3.4, True); stand([petals(1, .52, 1, '#FF7FB4', '#FFD0E4', r0=-.5, cup=.35, curl=.1, notch=.2, sharp=.55, pw=1.1, fold=.5, seed=i)], p, face(n, .45), a, 12.5 * s * K)
@wear(cover=4)
def prop_flower(): p, n = on(148, 59, 12, True); foliage_on([(156, 70, -45, 1), (138, 68, 205, .9)]); stand(primrose('#FF6FB2', '#FFD9EA'), p, face(n, .75), 10, 16.5 * K)
@wear(cover=4)
def prop_cloverEar():
    p, n = on(151, 57, 8, True); a = on(141, 79, 1.0, True)[0]; I.pipe('st', [p, (p + a) / 2 + Vector((3 * K, -1 * K, 0)), a], 1.3 * K, felt('#3E9A44'), 4); stand(shamrock('#46B24F'), p, face(n, .75), 6, 16.5 * K)

# ================= the scenes of the places =================
GROUP[0] = 'zones'
@wear()
def prop_strawHat():
    strawhat('#FBD777', '#BD8328', [(35, -2.6), (47, -2.2), (50.5, -.6), (50, 1.2), (43, 1.6), (36, 2.6), (34.2, 7), (33.2, 16), (31, 25), (25, 32), (14, 36), (0, 37)]); band([(34.8, 3.4), (36.6, 4.2), (35.6, 12.5), (33.8, 13.4)], silk('#DB3F35')); seat(100, 54, 0, 11, -5, lid=-5, brim=True); T = tree_of(roots_all())
    for x, y, a in ((66, 58, 200), (63, 55, 170), (139, 55, -20), (128, 61, -50)): p, n = shown(T, x, y); I.strands('st', [[p, p + Vector((cos(rad(a)) * 6, -1, sin(rad(a)) * 6 + 1)) * K, p + Vector((cos(rad(a)) * 11, -2, sin(rad(a)) * 12)) * K]], .5 * K, stuff('#F0CB6A', None, 9, rough=.6)) if p else None
@wear(cover=0, shade=.6)
def prop_hayHead():
    k = random.Random(7); L_ = [[], [], []]
    for i in range(70):
        x = 100 + k.gauss(0, 15); y = 45 + abs(k.gauss(0, 5)) + abs(x - 100) * .22; p, _ = on(x, y, k.uniform(-1, 3)); a = rad(90 - (x - 100) * 1.9 + k.gauss(0, 30)); l = k.uniform(10, 27); d = Vector((cos(a), k.uniform(-.7, .3), sin(a))); b = Vector((k.uniform(-1, 1), 0, k.uniform(-1, .2))) * l * .16; L_[i % 3].append([p, p + d * l * .5 * K + b * .4 * K, p + d * l * K + b * K])
    [I.strands('hay', l, r * K, stuff(c, None, 14, rough=.6, sub=.1), .7) for l, c, r in zip(L_, ('#F3CF6B', '#DDAA42', '#C9B25A'), (.72, .62, .55))]
@wear(ears=True)
def prop_dojoHallBand(): p, n = headcloth(cloth('#FFFDFB', '#EADFEA', bump=.5), cloth('#FF9DC2'), -1); stand([turned([(6.8, -.6), (6.8, .5), (5.8, 1.3), (0, 1.6)], felt('#FF5C8A'), 50, 14)], p, n)
@wear()
def prop_fairyCap():   # the owl's: midnight violet with little stars
    m = felt('#4A3A78', '#362A5C', sheen=.35); g = silk('#FFC933'); turned([(30, -5), (32, -4.4), (32, 6), (30, 15), (0, 16)], m, 160, 40, None, .92, sm=3); box('board', (0, 0, 17.6 * K), (74 * K, 74 * K, 3.0 * K), m, (0, 0, pi / 4), .7 * K); band([(32, -3.6), (33, -3), (33, .4), (32, 1)], silk('#B59BFF'))
    e = [(34.6 * c, 34.6 * s) for c, s in ((1, 1), (-1, 1), (-1, -1), (1, -1), (1, 1))]; r = [(x * cos(pi / 4) - y * sin(pi / 4), x * sin(pi / 4) + y * cos(pi / 4)) for x, y in e]; rope([(x, y, 19.3) for x, y in r], .55, silk('#B59BFF'), 1)
    orb(0, 0, 20.2, (4, 4, 2), g); c = [(0, 0, 21), (12, -6, 20.4), (24, -13, 20.2), (35, -19.2, 20), (37, -20.6, 17.5), (37.4, -21, 10), (37.4, -21, 2)]; rope(c, 1.05, g, 6); orb(37.4, -21, 1, 2.9, g); k = random.Random(3); I.strands('tas', [[tuple(q * K for q in p) for p in ((37.4 + x * .5, -21 + y * .5, 1), (37.4 + x, -21 + y, -5), (37.4 + x * 1.35, -21 + y * 1.3, -13 + k.uniform(-1, 1)))] for x, y in [(3.2 * k.uniform(-1, 1), 3 * k.uniform(-1, 1)) for _ in range(90)]], .42 * K, g); move(tor(2.5, .8, silk('#FFE28A')), (37.4, -21, -2.4))
    seat(100, 50, -2, 19, lid=-3); T = tree_of(roots_all()); spangles(T, [(78, 34, 3.6, '#FFE08A'), (112, 37, 1.5, '#FFE9A8'), (90, 26, 1.5, '#FFE9A8'), (103, 38, 2.9, '#FFE08A'), (70, 31, 1.3, '#FFE9A8'), (118, 27, 3.0, '#FFE08A')])
@wear()
def prop_fairyBellHat():   # a bluebell, upside down
    def col(A, S, R_): return lerp(lerp('#A9A4FF', '#6F6BE8', step(0, 60, S)), '#5A55D0', .55 * np.exp(-(((np.abs(((A / (2 * pi) * 6) % 1) - .5) - .5) * 2 * pi * R_ / 6 / 1.1) ** 2)))
    m = stuff(painted=True, scale=5, rough=.5, sub=.25, sheen=.5, coat=.1); fl = lambda x, y, z: (lambda r, a: (x * (1 + .10 * np.cos(a * 6) * step(14, 0, z)), y * (1 + .10 * np.cos(a * 6) * step(14, 0, z)), z - 5.5 * np.cos(a * 6) * step(12, 0, z)))(np.hypot(x, y), np.arctan2(y, x))
    o = turned([(44, 3.5), (40, 4), (36, 9), (31.5, 20), (28, 33), (24, 44), (16, 51), (0, 53)], m, 300, 110, lambda a, s, r: .9 * np.cos(a * 6) * step(4, 30, s) * np.clip(r / 20, 0, 1), .92, fl, col); s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = 1.3 * K
    for i in range(6): a = 2 * pi * i / 6 + .3; q = swept([(0, 0, 52, 3.4), (10 * cos(a), 9 * sin(a), 52.4, 4.6), (21 * cos(a), 19 * sin(a), 47, 3.8), (27 * cos(a), 25 * sin(a), 38, .5)], felt('#58B26E'), 30, 24, None, .35)
    swept([(0, 0, 50, 3.4), (0, 0, 60, 2.6), (3, 0, 68, 2.2), (11, 0, 74, 2.0), (17, 0, 72, 2.6)], felt('#3F9558'), 40, 40); seat(100, 56, 0, 8, -4, lid=-5, brim=True)

def eyes(l, r, c='#1C1622'):   # beady eyes: [(x, y depth, z)…]
    for x, y, z in l: orb(x, y, z, (r, r * .7, r), gloss(c, rough=.08), 20); orb(x - r * .3, y - r * .55, z + r * .4, r * .3, light('#FFFFFF', 1.5), 10)
def bird_feet(c, xs, z=0, y=-4, s=1): m = gloss(c, rough=.4); [rope([(x, y, z + 6 * s), (x, y, z)], 1.2 * s, m, 2) or [rope([(x, y, z + .4), (x + d * 3.4 * s, y - 4.6 * s, z - .6)], [1.2 * s, .9 * s], m, 1) for d in (-1, 0, 1)] for x in xs]
def plumage(o, col, l=3.4, seed=3, count=2200, comb=(.3, 0, -.6)): me = o.data; cs = [col(o.matrix_world @ v.co) for v in me.vertices]; o.data.materials.clear(); tint(o, cs); me.materials.append(skin_mat('root')); me.materials.append(woolly(.10)); fur(o, length=l, count=count, kids=44, comb=comb, clump=.4, rough=.02, seed=seed, thick=.8); o['fluff'] = l; return o
def lump(balls, res=1.8, it=5): o = blob('lump', [(Vector((x, y, z)) * K, tuple(q * K for q in r), *([tuple(rad(a) for a in t[0])] if t else [])) for x, y, z, r, *t in balls], res=res * K); smooth(o, it); return o
@wear(cover=5, tuft=False, shade=.4)
def prop_jungleFrogHead():
    m = stuff(painted=True, scale=9, rough=.3, coat=.55, sub=.2, bump=.25, bscale=26, dist=.8); o = lump([(0, 0, 9, (17, 14, 10)), (0, -7, 17, (15, 12, 9.5)), (-9, -7, 26, (6.4, 6, 6.2)), (9, -7, 26, (6.4, 6, 6.2)), (-15, -3, 6, (7, 9, 6)), (15, -3, 6, (7, 9, 6))]); o.data.materials.append(m)
    tint(o, [mix(mix(C('#4FB93C'), C('#8EDC4E'), sstep(8, 26, v.co.z / K)), C('#F1F6C4'), sstep(-.35, -.8, v.normal.z * .5 + v.normal.y * .55) * sstep(19, 12, v.co.z / K)) for v in o.data.vertices])
    for k in (-1, 1): orb(k * 9.2, -10.4, 27, (4.9, 3.2, 4.9), gloss('#FFF3B8', rough=.12), 28); eyes([(k * 8.8, -13.2, 27)], 2.7); orb(k * 13, -16.4, 17, (2.8, .9, 1.9), felt('#FF9EB0'), 16); [orb(k * 14 + d * 3.2, -13 - (1 - abs(d)) * 1.5, .6, (2.0, 2.8, 1.5), stuff('#FFB03A', None, 6, rough=.35, coat=.5), 14) for d in (-1, 0, 1)]
    T = tree_of([o]); I.pipe('sm', [shown_local(T, x, 16.5 - 3.0 * (1 - (x / 10) ** 2)) for x in np.linspace(-10, 10, 13)], .55 * K, felt('#2C6B26'), 2); seat(100, 44, -8, 4)
def shown_local(T, x, z): p, *_ = T.ray_cast(Vector((x * K, -3, z * K)), Vector((0, 1, 0))); return p + Vector((0, -.15 * K, 0)) if p else Vector((x * K, -10 * K, z * K))
@wear(cover=5, tuft=False, shade=.4)
def prop_jungleToucanHead():   # it looks to our left
    bk = C('#26222E'); o = lump([(6, 0, 20, (14, 11, 12), (0, 28, 0)), (-5, -1, 34, (9.5, 9, 9.5)), (0, 0, 27, (10, 9, 9)), (18, 1, 12, (8, 6, 6), (0, 30, 0))]); plumage(o, lambda c: mix(bk, C('#FFF2B0'), sstep(1.15, .85, hypot((c.x / K + 9) / 9, (c.z / K - 27) / 10)) * (c.y < 2 * K)), 2.4, comb=(.5, 0, -.6))
    swept([(16, 2, 12, 5), (24, 3, 5, 4.6), (32, 4, -2, 4.4), (35, 4, -5, 2.4)], felt('#26222E'), 40, 20, None, .4); q = swept([(12, -9, 25, 3), (18, -9.5, 17, 5.4), (23, -8, 8, 3.6), (26, -7, 4, .6)], felt('#3A3448'), 40, 30, None, .35); nap(q, 1.2, 500, 30)
    swept([(-11, -2, 33.5, 5.6), (-20, -2, 35, 6.0), (-31, -2, 33, 5.0), (-39, -2, 28, 2.8), (-42, -2, 24, .8)], stuff(painted=True, rough=.2, coat=.9, sub=.1, scale=3), 60, 90, None, .55, lambda A, S, R_: lerp(lerp('#FFB21E', '#FF7A1A', step(8, 24, S)), '#E5332E', step(27, 31, S)) * 1.0)
    rope([(-12, -6, 32.4), (-21, -5.8, 32.8), (-31, -5.2, 30.4), (-39, -3.6, 25.6)], .5, felt('#8A3A12'), 5); move(tor(5.9, .9, felt('#2FA84C')), (-12.4, -2, 33.6), (0, 96, 0), (1, .6, 1))
    orb(-6, -8.6, 36.5, (4.0, 2.0, 4.0), stuff('#5FC8F5', None, 7, rough=.4, sub=.1), 22); eyes([(-6.4, -10.2, 36.5)], 2.0); bird_feet('#6FA8DC', (0, 8), 2, -5); seat(98, 45, -8, 0)
@wear(cover=5, tuft=False, shade=.4)
def prop_beachPierGull():   # it looks to our right
    W_, G_ = C('#FFFFFF'), C('#AEBCCD'); o = lump([(0, 0, 18, (19, 11, 11.5), (0, -10, 0)), (15, -1, 30, (9, 8.4, 9)), (12, 0, 24, (8, 8, 8)), (-16, 0, 16, (9, 6, 6))]); plumage(o, lambda c: W_, 2.6, comb=(-.6, 0, -.3))
    for y in (-10.5, 9): q = swept([(9, y, 20, 3), (0, y - .8, 21, 7.4), (-13, y, 18, 6), (-24, y * .7, 14.5, 3), (-31, y * .5, 13, .5)], stuff(painted=True, rough=.85, sheen=.3), 50, 50, lambda a, s, r: .35 * np.sin(s * 1.4), .34, lambda A, S, R_: lerp('#B4C1D1', '#3C4454', step(27, 32, S))); nap(q, 1.2, 700, 30)
    swept([(22, -1.4, 30, 3.2), (28, -1.4, 29.6, 2.7), (33, -1.4, 28, 1.9), (35, -1.4, 26, .5)], stuff('#FFB02E', None, 4, rough=.3, coat=.6), 30, 30, None, .8); orb(32, -2.6, 27, 1.1, felt('#E8413A'), 10); eyes([(18, -10.6, 32.5)], 2.1); bird_feet('#FFA83A', (-2, 6), 0, -5); seat(98, 43, -8, 0)
@wear(cover=5, tuft=False, shade=.4)
def prop_irishCliffsPuffinHead():   # it looks to our left
    bk, W_ = C('#2B2733'), C('#FFFFFF'); o = lump([(3, 0, 17, (12.5, 11, 15), (0, 8, 0)), (-2, -1, 36, (10, 9.4, 9.6)), (1, 0, 28, (10, 9.4, 9)), (13, 1, 7, (6, 5, 5))])
    def col(c): x, y, z = c / K; w = max(sstep(1.1, .9, hypot((x + 3) / 10, (z - 14) / 13)) * (y < 3), sstep(1.1, .9, hypot((x + 5.5) / 6.4, (z - 36) / 6.6)) * (y < 2)); return mix(bk, W_, w)
    plumage(o, col, 2.0, comb=(.2, 0, -.7)); q = swept([(7, -9, 25, 3), (11.5, -9.6, 17, 5.2), (15, -7, 7, 3.4), (17, -5, 2, .6)], felt('#3A3546'), 40, 30, None, .36); nap(q, 1.1, 500, 30)
    swept([(-9.5, -2, 35, 7.0), (-14, -2, 35, 6.8), (-20, -2, 33.4, 5.0), (-25, -2, 30.5, 2.4), (-26.5, -2, 29, .6)], stuff(painted=True, rough=.24, coat=.8, scale=3), 60, 70, None, .42, lambda A, S, R_: lerp(lerp(lerp('#5C6F92', '#FFD34A', step(3.4, 4, S)), '#FF6A22', step(5.6, 6.2, S)), '#E8452A', step(13, 16, S)))
    eyes([(-5.5, -9.8, 38)], 2.0); I.pipe('b', [Vector(q) * K for q in ((-9, -9.6, 40.6), (-5, -10.4, 41.6), (-1.6, -9.6, 40.2))], .5 * K, felt('#3A3040'), 3); orb(-9.6, -6, 31, (1.8, 1.4, 1.8), gloss('#FFB52E'), 12); bird_feet('#FF7A2A', (-2, 6), 0, -6); seat(100, 45, -8, 0)
@wear()
def prop_jungleHibiscusEar(): p, n = on(150, 58, 13, True); foliage_on([(160, 71, -50, 1.15), (138, 69, 205, 1.05), (156, 48, 45, .8)], 13, ('#2F9A4A', '#46B454')); stand(hibiscus(), p, face(n, .8), 14, 18 * K)

@wear(cover=5, tuft=False)
def prop_dinoHood():   # the crest of a Luckysaurus
    for i, (a, s) in enumerate(((-54, .9), (-28, 1.06), (0, 1.24), (28, 1.06), (54, .9))): q = cushion(corners([(-11, -5, 2), (11, -5, 2), (0, 20, 2.6)], 2), 4.6, felt('#5CC058', '#46A846'), 2, 1); nap(q, 1.4, 900, 36); w = cushion(corners([(-5, -1, 1.4), (5, -1, 1.4), (0, 11, 1.6)], 1.4), 1.6, felt('#A9E69C'), 2, .3); e = move([q, move(w, (0, -4.2, 0))], (0, 0, 0), (12, a, 0), s); e.location = P(100 + 47 * sin(rad(a)), 87 - 45 * cos(rad(a)), -16)
    for a in (-41, -14, 14, 41): r = rad(a); p, n = on(100 + 42 * sin(r), 86 - 37 * cos(r), 1.0); q = turned([(5.6, -.5), (5, 1.6), (0, 3)], felt('#7FD477'), 40, 14); nap(q, 1.0, 200, 30); stand(q, p, n)
@wear(cover=5)
def prop_dinoLeaf():   # a leaf of a tree fern blew on to him
    n = 11; vs, fs, cs = [], [], []
    for i in range(1, n):
        u = i / n; l = 15 * sin(pi * (u * .82 + .12)) ** .8
        for k in (-1, 1):
            b = len(vs); x0 = 44 * u - 22; z0 = 5 * sin(u * pi)
            for j in range(7): t = j / 6; w = 2.7 * sin(pi * min(.97, t * .9 + .12)) ** .7; X = x0 + t * l * .45; Y = k * t * l; Z = z0 - 4.5 * t * t; vs += [(X - w, Y, Z), (X, Y, Z + .7), (X + w, Y, Z)]; cs += [mix(C('#2F8F3C'), C('#8AD659'), t * .8 + .1)] * 3
            for j in range(6): q = b + j * 3; fs += [(q, q + 1, q + 4, q + 3), (q + 1, q + 2, q + 5, q + 4)]
    o = tint(mesh('fern', [tuple(q * K for q in v) for v in vs], fs, petal_mat()), cs); s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = .5 * K; r = rope([(-30, 0, -1), (-22, 0, 0), (0, 0, 5.4), (22, 0, .4)], [1.5, 1.4, 1.1, .5], felt('#6FAE3E'), 5); p, n = on(114, 45, 6); move(move([o, r], rot=(52, 0, 0)), (p.x / K, p.y / K, p.z / K), (0, 24, 0), .92)

@wear()
def prop_beachPierBucket():   # a sand bucket, upside down: a knight
    m = gloss('#FF5A48', rough=.3); d = gloss('#E23A34', rough=.3); turned([(38.5, 0), (35, 26), (31, 53), (29, 55.5), (0, 55.5)], m, 200, 90, lambda a, s, r: .8 * np.exp(-((s - 14) / 1.6) ** 2) + .8 * np.exp(-((s - 46) / 1.6) ** 2), .92, sm=2); turned([(37, -3.4), (41.5, -3), (42.4, 0), (41.5, 3.4), (38, 4)], d, 200, 30, None, .92); tor(28.6, 1.6, d, 55.4, .92)
    seat(100, 55, 0, 9, -5, lid=-7, brim=True); T = tree_of(roots_all()); p, n = shown(T, 103, 27); star(0, 0, 9, gloss('#FFD03A'), p + n * .2 * K, n, 2.2, 8); sd = stuff('#F3C983', '#D9A65C', 30, rough=.95, bump=.8, bscale=90, dist=1); k = random.Random(6)
    for x, y, r in ((92, -1.5, 5), (100, -3, 6), (108, -1, 4.5), (117, 1.5, 3)): q = orb(0, 0, 0, (r, r, r * .55), sd, 16); q.location = P(x, y + 1.5, -10)
    for i in range(26): p, n = shown(T, k.uniform(72, 128), k.choice((k.uniform(2, 14), k.uniform(44, 58)))); (setattr(orb(0, 0, 0, k.uniform(.5, 1.0), sd, 8), 'location', p) if p else None)
    b = rope([(63, 0, 0), (57, 0, -14), (60, 0, -28), (69, 0, -36)], 1.6, gloss('#FFCB34'), 6); b.location = Vector((-100 * K, -30 * K, (202 - 56) * K)); orb(-37, -30, 202 - 56, 2.6, d)
@wear()
def prop_beachPierCap():   # the lighthouse keeper's
    w = cloth('#FFFFFF', '#EEF1F6', bump=.3, emit=.04); n_ = cloth('#2A3C70', '#1F2D56'); turned([(35, 9), (41, 14), (45.5, 21), (44, 27), (34, 31.5), (18, 33), (0, 33.4)], w, 240, 80, lambda a, s, r: .7 * np.sin(a * 13) * np.exp(-((s - 5) / 6) ** 2), .92); tor(45.4, .8, n_, 21, .92); turned([(36, -3), (37.6, -2.4), (37.6, 10), (36, 11)], n_, 200, 30, None, .92, sm=3)
    V_ = lambda u, v: (lambda a: ((37 + v * 15 * max(0, cos(a * 1.15)) ** .6) * sin(a), -(34.4 + v * 15 * max(0, cos(a * 1.15)) ** .6) * cos(a), -2.4 - 5 * v * v))((u - .5) * 2.5); grid(V_, 40, 10, gloss('#1D2340', rough=.16), 1.7, 1); rope([(37.9 * cos(a), 37.9 * .92 * sin(a) - .6, .4) for a in np.linspace(-pi + .35, -.35, 30)], 1.15, gold(), 2)
    [orb(k * 35.6, -13.4, .4, 2.3, gold()) for k in (-1, 1)]; seat(100, 56, 0, 9, -5, lid=-8, brim=True); T = tree_of(roots_all()); p, n = shown(T, 99, 38); g = gold(); q = [rope([(0, 0, 7), (0, 0, -7)], 1.15, g, 1), rope([(-3.6, 0, 4), (3.6, 0, 4)], 1.0, g, 1), rope([(-6.4, 0, -2.2), (-4.4, 0, -6), (0, 0, -7.4), (4.4, 0, -6), (6.4, 0, -2.2)], 1.1, g, 5), move(tor(1.9, .8, g), (0, 0, 8.8), (90, 0, 0))]; stand(up(q), p + n * .7 * K, n, 5)
@wear()
def prop_winterRinkCrown():   # the king of the snow fort: snowballs on the points
    g = gold(); r = 30; tips = coronet(r, 28, 8, g, .46, .2); tor(r + .3, 1.8, g, 1.2, .9); tor(r + .7, 1.2, g, 10, .9); sn = snowm()
    for x, y, z in tips: orb(x, y, z + 2, (4.4, 4.4, 4.1), sn, 20)
    for a, s, c in ((-90, 4.0, '#38BDF8'), (-135, 3.0, '#FF3D8E'), (-45, 3.0, '#FF3D8E'), (-112.5, 1.9, '#FFFFFF'), (-67.5, 1.9, '#FFFFFF'), (-158, 1.9, '#FFFFFF'), (-22, 1.9, '#FFFFFF')): n = Vector((cos(rad(a)), sin(rad(a)) / .9, .05)); stand(jewel(None, s, c), Vector(((r + 1.0) * cos(rad(a)), (r + 1.0) * sin(rad(a)) * .9, 6)) * K, n)
    seat(99, 47, -2, 10, -8)
def lily(c='#FF9CCB'): return [petals(8, .25, .95, '#FFF0F6', c, cup=.45, curl=-.05, sharp=.8, split=.7), petals(8, .22, .78, '#FFF6FA', mix(C(c), (1, 1, 1), .2), cup=.85, curl=-.05, sharp=.8, turn=.4, z=.04, split=.7), petals(6, .18, .55, '#FFFFFF', mix(C(c), (1, 1, 1), .4), cup=1.5, curl=0, sharp=.8, z=.06, split=.7), *stamens(18, .18, .34, '#FFC62E'), *seeds(.14, .16, '#FFC62E', 16, .04, .7)]
@wear()
def prop_gardenPondLilyCrown():
    bough((58, 142), 46, 67, 1.5, '#4E9A48')
    for x, y, s, a in ((60, 66, 9, 30), (84, 52, 10, 200), (115, 52, 10, 0), (140, 66, 9, 120)): p, n = on(x, y, 1.6); stand([petals(1, 1.0, 1.7, '#3F9A4C', '#66BE5E', r0=-.85, cup=.05, curl=0, sharp=.35, fold=.08, vein=.10, pw=1.0, NV=12)], p, face(n, .55), a, s * K)
    flowers_on([(69, 55, lily(), 14, 0), (100, 44, lily('#FF7FBC'), 17, 12), (131, 55, lily(), 14, 30)], .6, 3)
@wear(cover=4)
def prop_auroraAntlers():
    m = felt('#C99A62', '#A87842', sheen=.5); hoop(56, 144, 46, 70, 3.0, felt('#D8323C'))
    for k in (-1, 1):
        for pts in ([(24, 0, 6.2), (30, 14, 6.0), (39, 29, 5.6), (52, 43, 4.8), (57, 47, 2.6)], [(33, 20, 4.8), (45, 23, 4.6), (55, 20, 4.2), (59, 17, 2.4)], [(42, 34, 4.6), (43, 45, 4.4), (41, 53, 3.8), (39, 56, 2.2)]): q = swept([(k * x, 0, z, r) for x, z, r in pts], m, 50, 40); q.location = Vector((0, -10 * K, (202 - 53) * K)); nap(q, 1.6, 900, 40)
    p = on(100, 53, 6)[0]; stand([turned([(0, 0), (3, .4), (5.6, 3), (6, 6), (4.6, 9.2), (0, 10.4)], gold(), 60, 40)], p, Vector((0, 0, 1))); o = orb(0, 0, 0, 1.5, gold('#C98A1E'), 12); o.location = p + Vector((0, -2 * K, .6 * K)); q = tied(silk('#E2313B'), None, None, False, 11, 7, 3.6); e = move(q); e.location = p + Vector((0, -1 * K, 11 * K))
@wear(tuft=False)
def prop_villageComb():   # a cock's comb of red velvet
    pts = corners([(-25, -4, 4), (-28, 9, 6), (-22, 17, 6), (-17, 12, 3), (-14, 25, 7), (-5, 31, 7), (-1, 21, 3), (4, 34, 7), (14, 33, 7), (15, 20, 3), (22, 27, 6), (29, 19, 6), (27, 5, 6), (25, -4, 4)], 4); o = cushion(pts, 8, felt('#E5232E', '#C41722', sheen=.8), 2.2, .9, None, 200); nap(o, 1.7, 2600, 40); move(o, (0, on(100, 50)[0].y / K + 3, 202 - 47), (6, 0, 0))
@wear(cover=4)
def prop_spaceMoonAntennae():
    g = felt('#63D47A', '#4DBB66'); hoop(56, 144, 45, 70, 3.2, g); part('__lsm-antball'); [orb(k * 40, -14, 202 - 9, 8.8, stuff('#C6FF8E', '#9BEF6A', 4, rough=.2, coat=.8, sub=.2, emit=.55), 32) for k in (-1, 1)]; [orb(k * 40 - 3, -21, 202 - 5.4, (2.4, 1.2, 2), light('#FFFFFF', 1.3), 12) for k in (-1, 1)]; part('head')
    for k in (-1, 1): b = on(100 + k * 17, 47, 1.5)[0] / K; q = [(b.x, b.y, b.z), (b.x + k * 5, -16, b.z + 13), (k * 31, -14, 202 - 20), (k * 38, -14, 202 - 12)]; rope(q, [2.6, 2.0, 1.7, 1.6], g, 8); orb(b.x, b.y, b.z, (4.2, 4, 3.4), g); [move(tor(2.7 - i * .25, .7, felt('#A5F0A8')), tuple(spline(q, 8)[5 + i * 6])) for i in range(3)]

SPR = ['#FF5FA2', '#FFD23F', '#5CC8FF', '#6FD487', '#B08BFF', '#FF9336']
def sprinkle(p, n, a, c, l=6.4, r=1.5): t = Vector((cos(rad(a)), 0, -sin(rad(a)))); t = (t - n * t.dot(n)).normalized() * (l / 2 - r) * K; b = p + n * r * .7 * K; return I.pipe('spr', [b - t, b + t], r * K, gloss(c, rough=.22), 2), [setattr(orb(0, 0, 0, r, gloss(c, rough=.22), 12), 'location', b + t * s) for s in (-1, 1)]
@wear(cover=0, shade=.7)
def prop_candyFactorySprinkles():
    for i, (x, y, a) in enumerate([(78, 50, 30), (96, 43, -20), (112, 51, 60), (125, 47, 10), (88, 60, -50), (106, 62, 20), (70, 64, 70), (132, 61, -30), (55, 80, 40), (146, 82, -60), (47, 100, 15), (153, 104, -35), (86, 47, 80), (118, 62, -70), (62, 58, -10), (140, 70, 25), (40, 118, 60), (160, 124, 20), (100, 52, 45)]): p, n = on(x, y, 1.4, True); sprinkle(p, n, a, SPR[i % 6], 9.5, 2.0)
def cream(): return stuff('#FFFAF3', '#FBEAE0', 5, rough=.35, coat=.35, sub=.35, emit=.03)
@wear(cover=6)
def prop_candyFactoryCherry():   # whipped cream and a cherry
    m = cream(); wr = lambda a, s, r: 2.6 * np.abs(np.cos(a * 4.5 + s * .16)) * np.clip(r / 14, 0, 1); turned([(29, -4), (32, 0), (31, 6), (25, 11)], m, 240, 60, wr, .85); turned([(23, 6), (24.5, 10), (21, 16), (14, 19.5), (0, 20)], m, 240, 60, wr, .85)
    c = stuff('#E0182C', '#B80E20', 4, rough=.08, coat=1, sub=.15); turned([(0, 17), (6, 17.4), (11.6, 23), (12, 30), (8, 35.4), (2.5, 34.6), (0, 33.6)], c, 80, 50); orb(-4.6, -10.2, 31, (2.4, 1, 2.8), light('#FFFFFF', 1.3), 14); swept([(0, 0, 33, 1.0), (2, 0, 43, 1.0), (8, 0, 53, 1.1), (15, 0, 58, 1.9)], felt('#5E9A3A'), 24, 30); q = move(leaf('#5DB04A')); q.rotation_euler = (rad(60), rad(-20), 0); q.location = Vector((13, 0, 56)) * K; q.scale = (13 * K,) * 3
    seat(100, 50, 0, 7, lid=-2); T = tree_of(roots_all()); [(lambda pn: sprinkle(pn[0], pn[1], a, SPR[i % 6], 6.4, 1.35) if pn[0] else None)(shown(T, x, y)) for i, (x, y, a) in enumerate([(76, 47, 30), (87, 51, -40), (99, 49, 70), (113, 51, 10), (124, 46, -60), (83, 40, 80), (117, 39, 40)])]
@wear()
def prop_candyFactoryScoop():   # strawberry ice cream, melting a little
    m = stuff('#FF9CC6', '#F57FB2', 7, rough=.45, coat=.3, sub=.3, bump=.6, bscale=20, dist=1.4); drip = lambda x, y, z: (x, y, z - step(12, 0, z) * (3.4 * np.sin(np.arctan2(y, x) * 7) + 3.0 * np.sin(np.arctan2(y, x) * 11 + 1) + 5 * np.exp(-((np.arctan2(y, x) + 2.3) / .13) ** 2) + 6 * np.exp(-((np.arctan2(y, x) + .8) / .12) ** 2)))
    o = turned([(38, -3), (42, -2), (43.5, 2), (41, 8), (38, 18), (31, 29), (18, 36.5), (0, 38.5)], m, 260, 110, lambda a, s, r: 1.0 * np.sin(a * 3 + s * .2) * np.clip(r / 20, 0, 1), .9, drip); lumpy_(o, 2.4, .16); seat(100, 57, 0, 8, lid=-9, brim=True); T = tree_of(roots_all()); [(lambda pn: sprinkle(pn[0], pn[1], a, SPR[(i + 1) % 6], 7.4, 1.6) if pn[0] else None)(shown(T, x, y)) for i, (x, y, a) in enumerate([(87, 38, 30), (108, 29, -40), (117, 44, 60), (97, 49, -10), (78, 50, 70), (128, 53, 20), (95, 27, 80), (107, 55, -60)])]
def lumpy_(o, amount, size): d = o.modifiers.new('d', 'DISPLACE'); x = bpy.data.textures.new('lump', 'CLOUDS'); x.noise_scale = size; d.texture = x; d.strength = amount * K; d.mid_level = .5; d.texture_coords = 'LOCAL'; return o
@wear()
def prop_candyFactoryBow():   # tied like a real sweet, with dots
    q = tied(silk(PINK), silk('#FFD0E4'), silk('#E23D86'), True, 34, 17, 9, 13); T = tree_of(roots_all()); w = silk('#FFFFFF')
    for x, z in ((-28, 8), (-28, -7), (-17, 3), (-20, -10), (-19, 11), (28, 8), (28, -7), (17, 3), (20, -10), (19, 11), (-10, -4), (10, -4)): p, n, *_ = T.ray_cast(Vector((x * K, -3, z * K)), Vector((0, 1, 0))); stand([turned([(2.3, -.2), (2.2, .4), (0, .7)], w, 24, 8)], p, n if n.y < 0 else -n) if p else None
    p, n = on(100, 48, 1); seat(100, 45, p.y / K - 2, 0, 0)

# ================= the work =================
def box_of(objs):   # x0, y0, x1, y1 on the sheet
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); lo, hi = [], []; mine = set(o.name for o in objs)
    for i in dg.object_instances:
        o = i.object
        if o.type not in ('MESH', 'CURVE') or not i.show_self or (i.parent or o).name not in mine: continue
        me = o.to_mesh(); n = len(me.vertices)
        if n: a = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', a); m = np.array(i.matrix_world); a = a.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]; f = o.get('fluff', 0) * K; lo.append(a.min(0) - f); hi.append(a.max(0) + f)
        o.to_mesh_clear()
    lo, hi = np.min(lo, 0), np.max(hi, 0); return lo[0] * SHEET + 100, 202 - hi[2] * SHEET, hi[0] * SHEET + 100, 202 - lo[2] * SHEET
def view(b):
    x0, y0, x1, y1 = [round(v) for v in b]; w, h = x1 - x0, y1 - y0; CAM.data.ortho_scale = max(w, h) / SHEET; CAM.location = P((x0 + x1) / 2, (y0 + y1) / 2, -900); SC.render.resolution_x, SC.render.resolution_y = w * PX, h * PX; return x0, y0, x1, y1
def pixels(tag, spp):
    f = f'{OUT}/_{tag}.png'; SC.cycles.samples = max(8, int(spp)); SC.render.filepath = f; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f); w, h = im.size; a = np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1]; bpy.data.images.remove(im); os.remove(f); return a
def coat(objs, reach, box, only):   # his hairs before and round the hat, as a hole in the picture; those under it lie flat
    t = tree_of([o for o in objs if o.type in ('MESH', 'CURVE') and not o.hide_render]); out = []; X0, Y0, X1, Y1 = box
    for o in only:
        vs = o.data.vertices; co = np.empty(len(vs) * 3, np.float32); vs.foreach_get('co', co); co = co.reshape(-1, 3); inside = np.zeros(len(vs), bool); L_, near = HAIRS[o.name]; off = np.zeros(len(L_), bool)
        for M, z, brim in LIDS: m = np.array(M)[2]; inside |= co @ m[:3] + m[3] > z; off |= (L_ @ m[:3] + m[3] > z).any(1) if brim else L_[:, 0] @ m[:3] + m[3] > z
        g = o.vertex_groups['bare']; g.add(range(len(vs)), 0.0, 'REPLACE'); g.add([int(i) for i in np.where(inside)[0]], 1.0, 'REPLACE') if inside.any() else None
        hit = np.array([any(t.ray_cast(v.co - d * .5 * K, d, reach * K)[0] for d in (v.normal, (v.normal + Vector((0, 0, .8))).normalized())) for v in vs]) if reach else inside
        x, y = L_[:, 0, 0] * SHEET + 100, 202 - L_[:, 0, 2] * SHEET; out.append(L_[~off & ~hit[near] & (x > X0 - 9) & (x < X1 + 9) & (y > Y0 - 9) & (y < Y1 + 9)])
    a = np.concatenate(out); n = len(a)
    if not n: return
    d = np.gradient(a, axis=1); d = np.stack([-d[..., 2], 0 * d[..., 0], d[..., 0]], -1); d /= np.maximum(np.linalg.norm(d, axis=-1, keepdims=True), 1e-6); w = (.0042 * (1 - np.arange(5) / 4 * .85))[None, :, None]; p = np.stack([a - d * w, a + d * w], 2).reshape(-1, 3)   # flat ribbons that face us
    i = (np.arange(n)[:, None] * 10 + np.arange(4)[None, :] * 2).ravel(); f = np.stack([i, i + 1, i + 3, i + 2], -1).ravel().astype(np.int32); me = bpy.data.meshes.new('coat'); me.vertices.add(len(p)); me.vertices.foreach_set('co', p.astype(np.float32).ravel()); me.loops.add(len(f)); me.loops.foreach_set('vertex_index', f); me.polygons.add(len(i)); me.polygons.foreach_set('loop_start', np.arange(0, len(f), 4, dtype=np.int32)); me.update(); me.materials.append(COATM)
    o = link(bpy.data.objects.new('coat', me)); o.is_holdout = True; return o
COATM = mat('coat', C('#D98742'), .9); KEEPM.add(COATM)
def crop(k, X0, Y0, h, w):   # one of his pictures, seen through this one's window
    x, y, *_ = AT[k]; a = SIL[k]; xs = np.round((X0 + (np.arange(w) + .5) / PX - x) * 4 - .5).astype(int); ys = np.round((Y0 + (np.arange(h) + .5) / PX - y) * 4 - .5).astype(int); ok = ((ys >= 0) & (ys < a.shape[0]))[:, None] & ((xs >= 0) & (xs < a.shape[1]))[None, :]; return a[np.clip(ys, 0, a.shape[0] - 1)][:, np.clip(xs, 0, a.shape[1] - 1)] * ok
def polish(a, n=9):   # clear glass without the grain of the render (grain makes the file five times as big)
    p = np.concatenate([a[..., :3] * a[..., 3:], a[..., 3:]], 2); b = p
    for _ in range(3):
        for ax in (0, 1): e = np.pad(b, [(n // 2 + 1, n // 2) if i == ax else (0, 0) for i in range(3)], mode='edge'); c = np.cumsum(e, ax, dtype=np.float64); b = (np.take(c, range(n, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - n), ax)) / n
    near = np.abs(b[..., 3:] - a[..., 3:]); k = step(.10, .03, near) * step(.5, .3, a[..., 3:]) * (a[..., 3:] > .004); p = p * (1 - k) + b * k; return np.concatenate([p[..., :3] / np.maximum(p[..., 3:], 1e-4), p[..., 3:]], 2).astype(np.float32)
def write(a, name, x0, y0, q, places, steps=20):
    a[..., 3] = np.round(a[..., 3] * steps) / steps; ys, xs = np.where(a[..., 3] > .02)
    if not len(xs): print('EMPTY', name); return
    r0, r1, c0, c1 = max(0, ys.min() - 1), min(a.shape[0], ys.max() + 2), max(0, xs.min() - 1), min(a.shape[1], xs.max() + 2); c = a[r0:r1, c0:c1]; im = bpy.data.images.new(name, c1 - c0, r1 - r0, alpha=True); im.pixels = c[::-1].ravel().tolist(); im.filepath_raw = f'{OUT}/{name}.webp'; im.file_format = 'WEBP'; im.save(quality=q); bpy.data.images.remove(im)
    places[name] = [round(float(v), 2) for v in (x0 + c0 / PX, y0 + r0 / PX, (c1 - c0) / PX, (r1 - r0) / PX)]
def clear():
    for o in list(bpy.data.objects):
        if o not in KEEP: bpy.data.objects.remove(o)
    PARTS.clear(); SEEN.clear(); SAT.clear(); HIDES.clear(); LIDS.clear(); PET.clear(); NOW[0] = 'head'
    for l in (bpy.data.meshes, bpy.data.curves, bpy.data.particles): [l.remove(x) for x in list(l) if not x.users]
    for x in list(bpy.data.materials):
        if x not in KEEPM and not x.users: bpy.data.materials.remove(x)
def shoot(name, o, places):
    alls = [q for l in PARTS.values() for q in l]
    for k, objs in PARTS.items():
        if not objs: continue
        n = name + (k if k.startswith('__') else '' if name.startswith('prop-') else '-' + k); back = k == 'back'
        for q in alls: q.hide_render = not (q in objs or any(q in PARTS.get(h, []) for h in HIDES.get(k, ()))) or q.get('proto_off', False); q.is_holdout = q not in objs; q.visible_camera = True
        b = box_of([q for q in objs if q.type != 'EMPTY']); pad = o['pad']; X0, Y0, X1, Y1 = view((b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad + 8))
        for f in FUR: f.hide_render = back or (f in EARS and not o['ears']) or (f is TUFT and not o['tuft'])
        fur_ = None if back else coat(objs, o['cover'], (X0, Y0, X1, Y1), [f for f in FUR if not f.hide_render]); a = pixels(n, SPP * o['spp']); h, w = a.shape[:2]
        if fur_: bpy.data.objects.remove(fur_)
        if o['glass']: a = polish(a)
        if o['shade'] and not back and not k.startswith('__'):   # what the hat takes from the light on his fur
            for f in FUR: f.hide_render = True
            for f in SKINS: f.hide_render = False
            for q in objs: q.visible_camera = False
            s = pixels(n + '_s', max(16, SPP // 2))[..., 3]
            for f in SKINS: f.hide_render = True
            sil = crop('head', X0, Y0, h, w)
            if k != 'under': sil = np.maximum(sil, np.maximum(crop('ear-l', X0, Y0, h, w), crop('ear-r', X0, Y0, h, w)))
            x = X0 + (np.arange(w) + .5) / PX; y = Y0 + (np.arange(h) + .5) / PX; eye = np.minimum(np.hypot(x[None, :] - 79.5, y[:, None] - 90), np.hypot(x[None, :] - 120.5, y[:, None] - 90)); s = np.clip((s - .06) * 1.06 * o['shade'], 0, .46) * step(.3, .95, sil) * step(13, 21, eye) * step(0, 6, np.minimum(np.minimum(x - X0, X1 - x)[None, :], (Y1 - y)[:, None])); s = np.round(s * 40) / 40
            ta = a[..., 3:]; tb = s[..., None]; T = ta + tb * (1 - ta); a = np.concatenate([np.where(T > 0, (a[..., :3] * ta + np.array([.20, .075, .03]) * tb * (1 - ta)) / np.maximum(T, 1e-4), 0), T], 2)
        write(a, n, X0, Y0, o['q'], places, 40 if o['glass'] else 20)
names = [n for q in NAMES.split(',') for n in (list(WEAR) if q == 'all' else GROUPS.get(q) or [k for k in WEAR if k == q or k.startswith(q + '_')])]; pf = f'{OUT}/places-all.json'; places = json.load(open(pf)) if os.path.exists(pf) else {}
for n in names:
    t0 = time.time()
    try: clear(); f, o = WEAR[n]; f(); flush(); bpy.context.view_layer.update(); shoot(n, o, places)
    except Exception: traceback.print_exc(); print('Error', n)
    json.dump(places, open(pf, 'w')); print(f'Time: {n} {time.time() - t0:.0f} s, {resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e9:.1f} GB', flush=True)
