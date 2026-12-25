# The seaside: a bay with limestone islands, a leaning palm, a crab and shells, a longtail boat at rest.  day | dusk | night
#   Blender -b -P worlds/beach.py -- <out> <light> [px] [spp] [layers,…]
# The sea, the sand and the palm at the top are used by beachPier.py too; the lights and the haze come from winter.py.
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '..'), HERE]
from world import *
import winter
from winter import hazy, balls, halo, lamp, bulbs
winter.HAZE = {'day': ('#8FC9EA', .90, 1000), 'dusk': ('#DB8A8C', .62, 800), 'night': ('#2B4283', .32, 800)}

def light_up(W, light, sun_x=262, key=-100):
    L = {'day': ((44, 0, key), (1.0, .90, .74), 7.2, 1.5, (.26, .54, 1.0), (.50, .80, 1.0), .50, .12, 1.0, (1, .95, .86), 15, (1, .95, .82), 4.0),
         'dusk': ((72, 0, key - 8), (1.0, .50, .22), 8.0, 2.5, (.30, .32, .82), (1.0, .50, .42), .50, .22, .7, (1, .70, .58), 5, (1, .55, .22), 5.0),
         'night': ((46, 0, 128), (.52, .66, 1.0), 1.25, 3.0, (.05, .10, .32), (.16, .24, .55), .75, .42, .26, (.62, .74, 1), 13, (.80, .88, 1), 1.6)}[light]
    s = bpy.data.objects['sun']; d = s.data; t = W.sc.world.node_tree; bg = t.nodes['Background']
    s.rotation_euler = tuple(math.radians(a) for a in L[0]); d.color = L[1]; d.energy = L[2]; d.angle = math.radians(L[3]); bg.inputs[1].default_value = L[6]; W.sc.view_settings.exposure = L[7]
    f = bpy.data.lights.new('fill', 'SUN'); f.energy = L[8]; f.color = L[9]; f.angle = math.radians(60); f.use_shadow = False; o = link(bpy.data.objects.new('fill', f)); o.rotation_euler = (math.radians(64), 0, math.radians(-30)); o.visible_glossy = False
    # the path of light on the water, under the sun of the sky (only the shine of it)
    g = bpy.data.lights.new('path', 'SUN'); g.energy = L[12]; g.color = L[11]; g.angle = math.radians(3); o = link(bpy.data.objects.new('path', g)); az, el = math.atan((sun_x - 200) / W.k), math.radians(L[10])
    o.rotation_euler = Vector((-math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), -math.sin(el))).to_track_quat('-Z', 'Y').to_euler(); o.visible_diffuse = False; o.visible_transmission = False
    co = t.nodes.new('ShaderNodeTexCoord'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .0; r.color_ramp.elements[1].position = .55
    r.color_ramp.elements[0].color = (*L[5], 1); r.color_ramp.elements[1].color = (*L[4], 1); t.links.new(co.outputs['Generated'], sp.inputs[0]); t.links.new(sp.outputs[2], r.inputs[0]); t.links.new(r.outputs[0], bg.inputs[0])

# a sheet of ground between two lines of the picture; attr(x, y, gx, gy) → four numbers its material can read ('A')
def strip(W, name, top, bot, z, m, attr=None, nx=420, ny=160, x0=-215, x1=615, p=1.2):
    vs, fs, at = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x = x0 + (x1 - x0) * i / nx; a, b = top(x), bot(x); y = a + (b - a) * (j / ny) ** p; g = W.G(x, y); vs.append((g.x, g.y, z(x, y, g.x, g.y)))
            if attr: at.extend(attr(x, y, g.x, g.y))
    for j in range(ny):
        for i in range(nx): q = j * (nx + 1) + i; fs.append((q, q + nx + 1, q + nx + 2, q + 1))
    o = mesh(name, vs, fs, m)
    if attr: o.data.color_attributes.new('A', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', at)
    return o

class N:   # short hands for a material's nodes
    def __init__(s, m): s.m, s.t = m, m.node_tree; s.b = s.t.nodes.get('Principled BSDF')
    def n(s, kind, **kw):
        q = s.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items():
            if k[0] == 'i' and k[1:].isdigit(): (s.t.links.new(v, q.inputs[int(k[1:])]) if hasattr(v, 'links') else setattr(q.inputs[int(k[1:])], 'default_value', v))
            else: setattr(q, k, v)
        return q
    def math(s, op, a, b=0.0, clamp=False): return s.n('Math', operation=op, i0=a, i1=b, use_clamp=clamp).outputs[0]
    def ramp(s, f, *stops):
        q = s.n('ValToRGB', i0=f); e = q.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for k, (p, c) in zip(e, stops): k.position = p; k.color = (*c, 1) if len(c) == 3 else c
        return q.outputs[0]
    def noise(s, scale, detail=5, rough=.6, vec=None, dist=0.0):
        q = s.n('TexNoise'); q.inputs['Scale'].default_value = scale; q.inputs['Detail'].default_value = detail; q.inputs['Roughness'].default_value = rough; q.inputs['Distortion'].default_value = dist
        s.t.links.new(vec or s.obj(), q.inputs['Vector']); return q.outputs['Fac']
    def obj(s, sx=1, sy=1, sz=1): q = s.n('TexCoord').outputs['Object']; return s.n('Mapping', i0=q, i3=(sx, sy, sz)).outputs[0]
    def attr(s): c = s.n('SeparateColor', i0=s.n('Attribute', attribute_name='A').outputs['Color']); return c.outputs[0], c.outputs[1], c.outputs[2]
    def mix(s, f, a, b): q = s.n('MixRGB', i0=f); [s.t.links.new(v, q.inputs[i]) if hasattr(v, 'links') else setattr(q.inputs[i], 'default_value', (*v, 1)) for i, v in ((1, a), (2, b))]; return q.outputs[0]
    def bump(s, h, strength, dist): q = s.n('Bump'); q.inputs['Strength'].default_value = strength; q.inputs['Distance'].default_value = dist; s.t.links.new(h, q.inputs['Height']); s.to('Normal', q.outputs[0]); return q
    def to(s, name, v): s.t.links.new(v, s.b.inputs[name]) if hasattr(v, 'links') else setattr(s.b.inputs[name], 'default_value', v)

def sand_mat(light):   # A: wet, footprint shade
    m = mat('sand', srgb('#F0D29B'), .9); n = N(m); wet, dark, _ = n.attr(); g = n.noise(95, 3, .8); big = n.noise(1.1, 4)
    dry = n.mix(g, srgb('#DDB06C'), srgb('#F7D9A0')); dry = n.mix(n.math('MULTIPLY', big, .35), dry, srgb('#D3A15E')); col = n.mix(wet, dry, srgb('#9C7040')); n.to('Base Color', col); n.to('Roughness', n.math('SUBTRACT', .92, n.math('MULTIPLY', wet, .62)))
    rip = n.noise(1.0, 4, .6, n.obj(1.6, 7.5, 1), 1.0); h = n.math('ADD', n.math('MULTIPLY', rip, n.math('SUBTRACT', 1.0, wet)), n.math('MULTIPLY', g, .22)); n.bump(h, .55, .045); return m

def sea_mat(light, glow=0.0):   # A: how far from the shore (0…1), foam, how much sand shines through
    c = {'day': ('#7FF0DF', '#12C4C2', '#0487C6', '#0A62B4'), 'dusk': ('#E0B0A0', '#4E96B0', '#3A68AC', '#54509C'), 'night': ('#4E86A8', '#1F5A8C', '#143C74', '#122E62')}[light]
    m = mat('sea', srgb(c[1]), .07); n = N(m); far, foam, thin = n.attr(); n.to('IOR', 1.33); n.to('Specular IOR Level', .22)
    col = n.ramp(far, (0, srgb(c[0])), (.16, srgb(c[1])), (.48, srgb(c[2])), (1, srgb(c[3])))
    lace = n.n('TexVoronoi', feature='DISTANCE_TO_EDGE'); lace.inputs['Scale'].default_value = 3.0; n.t.links.new(n.obj(1, 1.8, 1), lace.inputs['Vector']); web = n.math('SUBTRACT', 1.0, n.math('MULTIPLY', lace.outputs[0], 5.0), True)
    f = n.math('MULTIPLY', foam, n.math('ADD', web, n.noise(5, 5, .7)), True); f = n.math('MULTIPLY', n.math('SUBTRACT', f, .42, True), 3.2, True)
    n.to('Base Color', n.mix(f, col, (.93, .97, .98))); n.to('Roughness', n.math('ADD', .07, n.math('MULTIPLY', f, .6)))
    w = n.math('ADD', n.math('ADD', n.noise(1.0, 5, .62, n.obj(.42, 1.5, 1), .4), n.math('MULTIPLY', n.noise(1.0, 3, .6, n.obj(.09, .34, 1)), 1.6)), n.math('MULTIPLY', f, .4)); vd = n.n('CameraData').outputs['View Distance']
    b = n.bump(w, .5, .22); n.t.links.new(n.math('DIVIDE', 7.0, n.math('ADD', vd, 5.0), True), b.inputs['Strength'])
    n.to('Alpha', n.math('MAXIMUM', n.math('SUBTRACT', 1.0, thin), f))
    if glow: n.to('Emission Color', (.12, .75, .95, 1)); n.to('Emission Strength', n.math('MULTIPLY', f, glow))
    return m

# the shore's line in the picture, and how far a place of the sea is from it, in metres
class Shore:
    def __init__(s, W, line): s.W, s.line = W, line
    def off(s, x, y): return s.W.G(x, y).y - s.W.G(x, s.line(x)).y
def sea(W, S, light, glow=0.0, group='ground', top=None):
    foam = lambda x, d, gx: max(.95 * math.exp(-((d - .25) / .5) ** 2), (.60 + .35 * noise.noise(Vector((gx * .35, 3, 1)))) * math.exp(-((d - 3.2 - .8 * noise.noise(Vector((gx * .22, 7, 2)))) / .55) ** 2), (.42 + .6 * noise.noise(Vector((gx * .2, 1, 5)))) * math.exp(-((d - 8.5 - 1.6 * noise.noise(Vector((gx * .12, 9, 2)))) / .9) ** 2))
    def at(x, y, gx, gy): d = S.off(x, y); return (min(1, max(0, d) / 120) ** .5, foam(x, d, gx), .92 * (1 - sstep(-.6, 5.0, d)), 1)
    def z(x, y, gx, gy): d = S.off(x, y); q = 3.2 + .8 * noise.noise(Vector((gx * .22, 7, 2))); return .02 + .11 * math.exp(-((d - q - .35) / .5) ** 2) + .05 * math.sin(d * .9 + noise.noise(Vector((gx * .15, gy * .1, 0))) * 3) * sstep(3, 9, d) * sstep(60, 20, d)
    return W.put(group, strip(W, 'sea', lambda x: W.h + .35, lambda x: S.line(x) + 7, z, sea_mat(light, glow), at, 430, 190, p=1.0))
# a thin sheet of water that slides up the sand and back in the game, foam at its lip; and a small wave rolling in
def wash(W, S, light, glow=0.0):
    m = sea_mat(light, glow); lip = lambda x: S.line(x) + 13 + 4.5 * math.sin(x / 31) + 3 * math.sin(x / 13 + 2)
    def at(x, y, gx, gy): t = (y - S.line(x) + 12) / (lip(x) - S.line(x) + 12); return (.05, 1.15 * sstep(.62, .96, t) + .25 * sstep(.1, .6, t), 1 - .5 * sstep(0, .5, t) * (1 - .3 * t), 1)
    W.put('wash', strip(W, 'wash', lambda x: S.line(x) - 12, lip, lambda x, y, gx, gy: .035, m, at, 430, 26, p=1))
    def at2(x, y, gx, gy): d = S.off(x, y); e = sstep(-.35, .3, noise.noise(Vector((gx * .17, 4, 4)))); return (.12, 1.5 * e * math.exp(-((d - 5.0) / .5) ** 2), 1 - .55 * e * math.exp(-((d - 5.2) / .75) ** 2), 1)
    W.put('roll', strip(W, 'roll', lambda x: S.line(x) - 27, lambda x: S.line(x) - 12, lambda x, y, gx, gy: .03 + .16 * math.exp(-((S.off(x, y) - 5.2) / .5) ** 2), m, at2, 430, 26, p=1))

def leaf_mat(name, c, light=0.35):
    m = mat(name, c, .5); n = N(m); tr = n.n('BsdfTranslucent', i0=(c[0] * 1.5, c[1] * 1.35, c[2] * .7, 1)); mx = n.n('MixShader', i0=light); out = next(q for q in m.node_tree.nodes if q.type == 'OUTPUT_MATERIAL')
    n.t.links.new(n.b.outputs[0], mx.inputs[1]); n.t.links.new(tr.outputs[0], mx.inputs[2]); n.t.links.new(mx.outputs[0], out.inputs[0]); return m

# a coconut palm: trunk through the points, a crown of feather leaves at its end; one mesh for the crown
def palm(W, group, pts, R0, L, seed=1, fronds=19, mats=None, bark=None):
    rnd = random.Random(seed); out = []
    if not bark:
        bark = mat('palmbark', srgb('#A98A6B'), .95); n = N(bark); w = n.n('TexWave', wave_type='BANDS', bands_direction='Z'); w.inputs['Scale'].default_value = 2.6; w.inputs['Distortion'].default_value = 1.6; w.inputs['Detail'].default_value = 3; n.t.links.new(n.obj(), w.inputs['Vector']); n.to('Base Color', n.mix(w.outputs['Fac'], srgb('#6E5440'), srgb('#C2A583'))); n.bump(w.outputs['Fac'], .8, .03)
    out.append(tube(group + '_trunk', pts, [R0 * k for k in (1.55, 1.05, .9, .82, .78, .86)[:len(pts)]], bark, 14)); top = Vector(pts[-1])
    mats = mats or [leaf_mat(f'frond{i}', srgb(c)) for i, c in enumerate(['#3F8F3A', '#5FAE45', '#2F7A36', '#7CC24F'])] + [mat('rib', srgb('#A9B85A'), .6)]
    vs, fs, mi = [], [], []
    for k in range(fronds):
        az = k * 2.39996 + rnd.uniform(-.2, .2); t = k / (fronds - 1); el = math.radians(66 - 92 * t ** .85 + rnd.uniform(-7, 7)); l = L * rnd.uniform(.88, 1.1); dr = .34 + .30 * math.cos(el) * rnd.uniform(.8, 1.25)
        h = Vector((math.cos(az), math.sin(az), 0)); sd = Vector((-math.sin(az), math.cos(az), 0)); up = Vector((0, 0, 1)); mt = rnd.randrange(4)
        P = lambda u: top + h * (l * u * math.cos(el) * (1 - .12 * u)) + up * (l * (u * math.sin(el) - dr * u * u))
        q = len(vs)
        for i in range(11):
            u = i / 10; w = .018 * L * (1 - u * .85); c = P(u); vs += [c - sd * w, c + sd * w]
            if i: fs.append((q + i * 2 - 2, q + i * 2 - 1, q + i * 2 + 1, q + i * 2)); mi.append(4)
        M = 44
        for i in range(M):
            u = .13 + .87 * i / (M - 1); c = P(u); tan = (P(min(1, u + .02)) - P(u - .02)).normalized(); ll = L * .34 * (math.sin(math.pi * min(.97, .16 + u * .80)) ** .55) * rnd.uniform(.85, 1.1)
            for s in (-1, 1):
                d = (sd * s * .78 + tan * (.50 + .5 * u) - up * rnd.uniform(.18, .55)).normalized(); wd = tan * (L * .0135); q = len(vs); sag = rnd.uniform(.10, .30) * ll
                for v, wk in ((0, .5), (.3, 1.0), (.68, .8), (1.0, .06)): e = c + d * (ll * v) - up * (sag * v * v); vs += [e - wd * wk, e + wd * wk]
                for v in range(3): a_ = q + v * 2; fs.append((a_, a_ + 1, a_ + 3, a_ + 2)); mi.append(mt if rnd.random() < .7 else rnd.randrange(4))
    o = mesh(group + '_crown', [tuple(v) for v in vs], fs, None)
    for m in mats: o.data.materials.append(m)
    o.data.polygons.foreach_set('material_index', mi); out.append(o)
    nut = mat('nut', srgb('#8A5A34'), .7, noise_amt=.35, noise_scale=14); g = mat('nutg', srgb('#7FA23C'), .5)
    for i in range(6): a_ = i / 6 * 6.28 + .5; r = R0 * 1.12; out.append(ball(f'{group}nut{i}', top + Vector((math.cos(a_) * r * 1.35, math.sin(a_) * r * 1.35, -r * 1.05 - (i % 2) * r * .5)), (r * .95, r * .95, r * 1.12), nut if i % 3 else g, 18))
    W.put(group, *out); return out

# a limestone island standing out of the sea: walls of pale rock, a green cap
def karst(W, light, group, x, w, h, d, seed):
    k = d / W.k; rnd = random.Random(seed); c = W.at(x, W.h, d); c.z = 0; wm, hm = w * k, h * k; bs = []
    for i in range(9):
        t = rnd.uniform(-1, 1); hh = hm * (1 - .55 * abs(t) ** 1.3) * rnd.uniform(.55, 1.05); r = wm * rnd.uniform(.15, .26)
        for q in range(3): bs.append(((t * wm * .40, rnd.uniform(-.1, .1) * wm, hh * (.12 + .33 * q)), (r * (1.12 - .1 * q), r, hh * .34)))
    m = bpy.data.materials.get('karst')
    if not m:
        m = mat('karst', (.7, .68, .6), .95); n = N(m); geo = n.n('NewGeometry'); up = n.n('SeparateXYZ', i0=geo.outputs['Normal']).outputs[2]
        rock = n.mix(n.noise(1.0, 6, .7, n.obj(.30, .30, .05)), srgb('#8D8676'), srgb('#EADFC8')); green = n.mix(n.noise(.55, 5, .7), srgb('#2E6B38'), srgb('#7DB04C'))
        f = n.math('ADD', up, n.math('MULTIPLY', n.math('SUBTRACT', n.noise(.16, 6, .75), .5), 2.0)); f = n.math('MULTIPLY', n.math('SUBTRACT', f, .16), 5.0, True); n.to('Base Color', n.mix(f, rock, green)); n.bump(n.noise(.5, 6, .75), 1.0, 1.2); hazy(m, light, 60, 1)
    s = 10.0 / wm; o = blob(f'karst{seed}', [(tuple(v * s for v in l_), tuple(v * s for v in r_)) for l_, r_ in bs], .22); o.scale = (1 / s,) * 3; o.location = c
    dd = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new(f'k{seed}', 'CLOUDS'); tx.noise_scale = 1.1; tx.noise_depth = 4; dd.texture = tx; dd.strength = 1.5; dd.texture_coords = 'LOCAL'; o.data.materials.append(m); return W.put(group, o)

def gull(W, group, loc, s, light, flap=.5):   # a seagull on the wing, seen from below its side
    white = mat('gw', (.93, .94, .96), .7, sub=.1); grey = mat('gg', srgb('#A9B5C4'), .7); dark = mat('gd', srgb('#3A4150'), .7); bill = mat('gb', srgb('#FFA52E'), .5); L = Vector(loc); T = lambda *p: L + Vector(p) * s
    b = blob(group + 'b', [((0, 0, 0), (.30, .12, .12)), ((.26, 0, .05), (.12, .095, .095)), ((-.30, 0, .02), (.16, .07, .04))], .035); b.location = L; b.scale = (s,) * 3; b.data.materials.append(white); out = [b, cyl(group + 'k', T(.41, -.01, .035), .032 * s, .11 * s, bill, r2=.004, rot=(0, math.pi / 2 + .15, 0), seg=10, bevel=0), ball(group + 'e', T(.30, -.085, .08), .014 * s, dark, 8)]
    for sd in (-1, 1):
        vs, fs, mi = [], [], []
        for i in range(11):
            u = i / 10; ch = .17 * (1 - u ** 2.2) + .015; y = sd * (.05 + .78 * u); z = flap * (.62 * math.sin(u * 2.0) - .18 * u); xx = .06 - .22 * u * u; vs += [T(xx + ch * .5, y, z), T(xx - ch * .1, y, z + .015), T(xx - ch * .8, y, z - .01)]
            if i: q = (i - 1) * 3; fs += [(q, q + 1, q + 4, q + 3), (q + 1, q + 2, q + 5, q + 4)]; mi += [2, 2] if i > 8 else [0, 1]
        w = mesh(f'{group}w{sd}', [tuple(v) for v in vs], fs, None); [w.data.materials.append(m) for m in (white, grey, dark)]; w.data.polygons.foreach_set('material_index', mi); so = w.modifiers.new('s', 'SOLIDIFY'); so.thickness = .018 * s; out.append(w)
    W.put(group, *out); return out

def star_fish(W, group, p, s, rot=0.0):
    o = blob(group + 's', [((0, 0, 0), (.30, .30, .16))] + [((math.cos(a) * r, math.sin(a) * r, -.012 * q), (.21 - .034 * q, .21 - .034 * q, .13 - .02 * q)) for k in range(5) for a in [k * 1.25664 + rot] for q, r in enumerate((.25, .45, .63, .78, .90))], .05); o.scale = (s,) * 3; o.location = p; o.rotation_euler = (.38, 0, 0)
    m = mat('starf', srgb('#FF8A34'), .75, sub=.2, noise_amt=.18, noise_scale=6); n = N(m); v = n.n('TexVoronoi'); v.inputs['Scale'].default_value = 9; n.t.links.new(n.obj(), v.inputs['Vector']); n.bump(v.outputs['Distance'], .55, .05); o.data.materials.append(m); W.put(group, o)
    R_ = Euler((.38, 0, 0)).to_matrix(); W.put(group, balls(group + 'd', [(Vector(p) + R_ @ (Vector((math.cos(k * 1.25664 + rot) * r, math.sin(k * 1.25664 + rot) * r, .165 - .11 * r)) * s), .030 * s * (1.1 - .5 * r)) for k in range(5) for r in (.12, .26, .40, .54, .68, .82)], mat('stard', srgb('#FFE2B0'), .6)))
def scallop(W, group, p, s, rot=(.95, 0, 0), c=('#FFF3EE', '#FF9FBC', '#F2718F')):
    vs, fs, A = [], [], 90; Rm = Euler(rot).to_matrix(); cols = []
    for j in range(17):
        r = j / 16
        for i in range(A + 1):
            an = math.radians(-72 + 144 * i / A); rib = abs(math.sin((i / A) * math.pi * 9)); rr = r * (1 - .10 * (abs(an) / 1.25) ** 2) * (1 + .035 * rib * r); z = .34 * math.sin(math.pi * min(1, r * .92 + .04)) ** .8 * math.cos(an * .75) + .05 * rib * r ** .8
            vs.append(tuple(Vector(p) + Rm @ (Vector((math.sin(an) * rr, math.cos(an) * rr, z)) * s))); f = .5 + .5 * math.sin(r * 21); cols.append(mix(mix(srgb(c[0]), srgb(c[1]), sstep(.15, .9, r) * .85 + .15 * f), srgb(c[2]), .5 * (1 - rib) * r + .35 * sstep(.86, 1, r)))
    for j in range(16):
        for i in range(A): q = j * (A + 1) + i; fs.append((q, q + A + 1, q + A + 2, q + 1))
    o = mesh(group + 'sh', vs, fs, None); m = mat('scal', (1, 1, 1), .28, sub=.15, coat=.4); n = N(m); n.to('Base Color', n.n('Attribute', attribute_name='Col').outputs['Color']); o.data.materials.append(m); o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', [v for q in cols for v in (*q, 1)])
    so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .035 * s; W.put(group, o)
    for sd in (-1, 1): W.put(group, ball(f'{group}h{sd}', Vector(p) + Rm @ (Vector((sd * .13, .03, .06)) * s), (.15 * s, .07 * s, .07 * s), m, 16))
    return o

def crab(W, group, p, s):
    red = mat('crab', srgb('#F0432F'), .35, sub=.15, coat=.35, noise_amt=.2, noise_scale=10); pale = mat('crabp', srgb('#FFB08A'), .5); white = mat('crw', (.97, .97, .97), .2, coat=.8); blk = mat('crb', (.012, .012, .016), .12, coat=1); T = lambda *q: Vector(p) + Vector(q) * s
    b = blob(group + 'b', [((0, 0, .27), (.40, .28, .20)), ((-.20, 0, .29), (.22, .22, .15)), ((.20, 0, .29), (.22, .22, .15)), ((0, -.10, .22), (.30, .20, .13))], .04); b.location = p; b.scale = (s,) * 3; b.data.materials.append(red); out = [b]
    for sd in (-1, 1):
        out += [tube(f'{group}st{sd}', [T(sd * .12, -.16, .40), T(sd * .14, -.20, .54)], .030 * s, red), ball(f'{group}ey{sd}', T(sd * .145, -.21, .60), .098 * s, white, 24), ball(f'{group}pu{sd}', T(sd * .135, -.272, .605), (.058 * s, .045 * s, .064 * s), blk, 20), ball(f'{group}gl{sd}', T(sd * .135 - .02, -.318, .632), .017 * s, mat('gl', (1, 1, 1), .2, emit=((1, 1, 1), 2)), 10)]
        for q, (dy, l) in enumerate(((.10, 1.0), (.02, 1.08), (-.07, .98))): out.append(tube(f'{group}l{sd}{q}', [T(sd * .32, dy, .24), T(sd * .52 * l, dy - .03, .34), T(sd * .66 * l, dy - .06, .16), T(sd * .72 * l, dy - .08, .0)], [.045 * s, .042 * s, .032 * s, .012 * s], red))
        out.append(tube(f'{group}a{sd}', [T(sd * .30, -.16, .28), T(sd * .50, -.30, .32), T(sd * .52, -.36, .46)], [.055 * s, .06 * s, .055 * s], red))   # the claws, raised as if to wave
        out += [ball(f'{group}c{sd}', T(sd * .53, -.38, .56), (.125 * s, .09 * s, .14 * s), red, 24), tube(f'{group}c1{sd}', [T(sd * .60, -.38, .62), T(sd * .66, -.39, .74), T(sd * .57, -.39, .86)], [.062 * s, .058 * s, .012 * s], red), tube(f'{group}c2{sd}', [T(sd * .47, -.38, .64), T(sd * .43, -.39, .73), T(sd * .50, -.39, .84)], [.045 * s, .042 * s, .010 * s], pale)]
    out.append(tube(f'{group}sm', [T(-.09, -.295, .30), T(-.03, -.318, .265), T(.03, -.318, .265), T(.09, -.295, .30)], .011 * s, blk)); out += [ball(f'{group}bl{sd}', T(sd * .19, -.268, .32), (.05 * s, .02 * s, .03 * s), pale, 12) for sd in (-1, 1)]
    W.put(group, *out); return out

def longtail(W, group, p, l, light, turn=0.0):   # a Thai boat, its high prow tied with ribbons
    vs, fs, NS, NV = [], [], 44, 12
    keel = lambda s: 1.0 * max(0, -s - .25) ** 2.1 * l * .30 + .16 * max(0, s - .55) ** 2 * l
    wid = lambda s: l * .088 * max(.02, 1 - abs(s) ** (2.6 if s < 0 else 5)) ** .75
    for i in range(NS + 1):
        s = -1 + 2 * i / NS
        for j in range(NV + 1): v = -1 + 2 * j / NV; vs.append((s * l / 2, math.copysign(abs(v) ** .7, v) * wid(s), keel(s) + l * .078 * abs(v) ** 2.2 * (1 if s > -.85 else 1 - (abs(s) - .85) * 3)))
    for i in range(NS):
        for j in range(NV): q = i * (NV + 1) + j; fs.append((q, q + 1, q + NV + 2, q + NV + 1))
    wood = mat('hull', srgb('#A5642F'), .5, coat=.25); n = N(wood); n.to('Base Color', n.mix(n.noise(1.0, 5, .65, n.obj(.8, 9, 9)), srgb('#6E3D1E'), srgb('#C98546'))); hull = mesh(group + 'hull', vs, fs, wood); so = hull.modifiers.new('s', 'SOLIDIFY'); so.thickness = l * .008; out = [hull]
    rim = mat('rim', srgb('#2FA7A0'), .5); K = lambda s, sd: ((s * l / 2, sd * wid(s) * 1.01, keel(s) + l * .079 * (1 if s > -.85 else 1 - (abs(s) - .85) * 3)))
    for sd in (-1, 1): out.append(tube(f'{group}rim{sd}', [K(-1 + 2 * i / 24, sd) for i in range(25)], l * .0062, rim))
    q = Vector((-.5 * l, 0, keel(-1) + l * .03)); out.append(tube(group + 'prow', [q + Vector((.03 * l, 0, -.02 * l)), q + Vector((-.012 * l, 0, .045 * l)), q + Vector((-.028 * l, 0, .105 * l))], [l * .016, l * .013, l * .006], wood))
    for i, c in enumerate(('#FF4F8B', '#FFD23F', '#3CC46B', '#4D9BFF')):   # ribbons
        z_ = .012 + .017 * i; out.append(tube(f'{group}rb{i}', [q + Vector((-.012 * l - z_ * .2 * l + math.cos(a) * l * .017, math.sin(a) * l * .017, (.02 + z_) * l)) for a in [k / 8 * 6.283 for k in range(9)]], l * .0075, mat(f'rb{i}', srgb(c), .8)))
        out.append(tube(f'{group}rt{i}', [q + Vector((-.02 * l, -.017 * l, (.02 + z_) * l)), q + Vector(((-.035 + .01 * i) * l, -.028 * l, (-.02 + z_) * l)), q + Vector(((-.02 + .014 * i) * l, -.03 * l, (-.075 + z_ * .6) * l))], [l * .006, l * .007, l * .004], bpy.data.materials[f'rb{i}']))
    post = mat('bpost', srgb('#7A4A2A'), .8); cloth = mat('awn', srgb('#F4EBDC'), .9)
    for s in (.02, .52):
        for sd in (-1, 1): out.append(tube(f'{group}po{s}{sd}', [(s * l / 2, sd * wid(s) * .9, l * .07), (s * l / 2, sd * wid(s) * .9, l * .235)], l * .0055, post))
    aw, af = [], []
    for i in range(9):
        for j in range(9): v = -1 + j / 4; aw.append(((-.06 + .68 * i / 8) * l / 2, v * wid(.2) * 1.12, l * (.235 + .035 * (1 - v * v))))
    for i in range(8):
        for j in range(8): a_ = i * 9 + j; af.append((a_, a_ + 1, a_ + 10, a_ + 9))
    o = mesh(group + 'awn', aw, af, cloth); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = l * .006; out.append(o)
    for i, s in enumerate((-.25, .75)): out.append(box(f'{group}seat{i}', (s * l / 2, 0, l * .052 + keel(s)), (l * .05, wid(s) * 1.7, l * .008), post))
    R_ = Matrix.Rotation(turn, 4, 'Z'); M = Matrix.Translation(p) @ R_
    for o in out: o.matrix_world = M @ o.matrix_basis
    if light != 'day':
        lp = M @ (q + Vector((.10 * l, -.02 * l, .075 * l))); out += [ball(group + 'lan', lp, l * .017, mat('lan', (1, .7, .3), .5, emit=((1, .55, .18), 14)), 16), halo(group + 'lh', lp, l * .085, (1, .62, .26), .55)]; lamp(lp + Vector((0, -.5, .1)), 60, (1, .6, .28), .2)
    W.put(group, *out); return out

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = int(a[3]) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
    W = World(PX, 'day', horizon=405); light_up(W, LIGHT, 322 if LIGHT == 'night' else 262); rnd = random.Random(11); want = lambda n: not ONLY or n in ONLY; lit = LIGHT != 'day'; GLOW = .9 if LIGHT == 'night' else 0
    S = Shore(W, lambda x: 488 + 9 * math.sin((x + 40) / 128) + (x - 200) * .012)

    trail = []   # his own steps, from the water's edge to where he sits
    for k in range(15):
        t = k / 14; f = lambda t: W.G(-120 + 250 * t + 40 * math.sin(t * 3), 536 + 66 * t ** 1.2); c = f(t); d = (f(t + .02) - c).normalized(); s = Vector((-d.y, d.x, 0)); trail += [(c + d * .15 + s * .10, .07), (c + d * .15 - s * .10, .07), (c - d * .07 + s * .03, .045), (c - d * .2 - s * .02, .045)]
    def dune(x, y, gx, gy):
        h = noise.noise(Vector((gx * .35, gy * .3, 4))) * .10 * sstep(505, 560, y) + noise.noise(Vector((gx * 1.1, gy * 1.9, 9))) * .035 * sstep(505, 540, y) - .09 * (1 - sstep(-4, 20, y - S.line(x)))
        h += .16 * math.exp(-((gx + 3.05) / .75) ** 2 - ((gy - 2.45) / .7) ** 2)   # a rise where the palm grows
        if 525 < y < 625:
            for c, r in trail:
                q = (gx - c.x) ** 2 + (gy - c.y) ** 2
                if q < .05: h += -.06 * math.exp(-q / (r * r)) + .022 * math.exp(-((math.sqrt(q) - r * 1.7) / .03) ** 2)
        return h
    zat = lambda x, y: (lambda g: Vector((g.x, g.y, dune(x, y, g.x, g.y))))(W.G(x, y))
    if want('ground'):
        wet = lambda x, y, gx, gy: (1 - sstep(8, 27 + 5 * math.sin(x / 47) + 3 * math.sin(x / 19), y - S.line(x)), 0, 0, 1)
        W.put('ground', strip(W, 'sand', lambda x: S.line(x) - 22, lambda x: 812, dune, sand_mat(LIGHT), wet, 430, 330, p=1.25)); sea(W, S, LIGHT, GLOW)
        longtail(W, 'ground', W.G(486, 476) + Vector((0, 0, -.12)), 5.6, LIGHT, math.radians(14))
        # bits of shell and pebbles
        for i, c in enumerate(('#FFFFFF', '#F7B9A8', '#B99A7A', '#8E8A86')):
            it = []
            for _ in range(60):
                x, y = rnd.uniform(-200, 600), 516 + 262 * rnd.random() ** 1.3
                if abs(x - 200) < 112 and y > 575: continue
                p = zat(x, y); r = rnd.uniform(.010, .026); it.append((p + Vector((0, 0, r * .3)), (r * rnd.uniform(.9, 1.5), r, r * .6)))
            W.put('ground', balls(f'bits{i}', it, mat(f'bits{i}', srgb(c), .6), 6, 8))
        # dune grass at the sides
        gm = [mat(f'dg{i}', srgb(c), .6) for i, c in enumerate(['#8FAE4F', '#B7C46A', '#6F9444'])]; pr = [tuft_mesh(f'dt{i}', gm, 34, .10, (.22, .52), .009, 50 + i) for i in range(3)]; pl = []
        for (cx, cy, r) in [(-120, 560, 34), (-160, 590, 30), (520, 556, 26), (585, 580, 36), (560, 620, 30)]:
            for _ in range(15): x, y = cx + rnd.gauss(0, r), cy + rnd.gauss(0, r * .28); pl.append((zat(x, y), rnd.uniform(.7, 1.3), (0, 0, rnd.random() * 6.28), rnd.randrange(3)))
        W.put('ground', *scatter('dgrass', pr, pl))
    if want('wash') or want('roll'): wash(W, S, LIGHT, GLOW)
    if want('far') or want('ground'):
        for q in [(392, 92, 128, 420, 3), (452, 60, 66, 520, 5), (330, 34, 38, 620, 8), (-118, 112, 96, 460, 13), (-30, 40, 44, 640, 21), (580, 84, 104, 480, 34)]: karst(W, LIGHT, 'far', *q)

    if want('palm') or want('ground'):
        b0 = zat(-14, 574); T = lambda x, y, z: b0 + Vector((x, y, z)); pts = [T(-.05, 0, -.2), T(.05, 0, .5), T(.02, .02, 1.5), T(.25, .04, 2.6), T(.72, .05, 3.5), T(1.12, .05, 4.1)]
        palm(W, 'palm', pts, .125, 2.05, 4); nut = bpy.data.materials['nut']
        for q, (x, y) in enumerate(((36, 590), (20, 602))): W.put('palm', ball(f'fall{q}', zat(x, y) + Vector((0, 0, .10)), (.13, .13, .12), nut, 20))
        gg = [mat(f'pg{i}', srgb(c), .6) for i, c in enumerate(['#8FAE4F', '#A9BE5E'])]; W.put('palm', *scatter('pgr', [tuft_mesh('pgt', gg, 30, .09, (.12, .34), .008, 77)], [(b0 + Vector((rnd.gauss(0, .3), -.2 - rnd.random() * .16, .0)), rnd.uniform(.6, 1.1), (0, 0, rnd.random() * 6), 0) for _ in range(16)]))
        if lit:   # little lights wound round the trunk
            lp = []
            for q in range(44):
                t = q / 43 * .86 + .05; k = t * 4.999; i = int(k); f = k - i; c = Vector(pts[i]).lerp(Vector(pts[i + 1]), f); an = q * 1.05; lp.append(c + Vector((math.cos(an) * .17, math.sin(an) * .17, .0)))
            W.put('palm', *bulbs('pl', lp, .028, [(1, .66, .26), (1, .42, .52), (1, .76, .42)], 6, .15, .5))
            for z_ in (1, 2.6): lamp(b0 + Vector((.3, -.7, z_)), 14, (1, .62, .32), .3)
    if want('shell0') or want('ground'): scallop(W, 'shell0', zat(326, 556) + Vector((0, .05, -.03)), .52, (.98, .10, -.18))
    if want('shell1') or want('ground'): star_fish(W, 'shell1', zat(50, 640) + Vector((0, 0, .05)), .27, .35)
    if want('crab') or want('ground'): crab(W, 'crab', zat(346, 612) - Vector((0, 0, .015)), .56)
    if want('gull'): gull(W, 'gull', W.at(170, 262, 14), 1.05, LIGHT, .62)
    for k, (x, y, sz, sd) in enumerate([(214, 176, .8, 5), (352, 246, .62, 8), (-104, 96, 1.0, 5), (520, 150, 1.0, 11)]):
        if want(f'cloud{k}'): W.put(f'cloud{k}', cloud(f'cloud{k}', W.at(x, y, 14), sz * 1.5, sd))
    if want('near'):
        gm = [mat(f'ng{i}', srgb(c), .6) for i, c in enumerate(['#8FAE4F', '#B7C46A', '#6F9444'])]; pr = [tuft_mesh(f'nt{i}', gm, 34, .12, (.30, .62), .012, 60 + i) for i in range(3)]; pl = []
        for cx in (-178, -140, -60, 470, 540, 582):
            for _ in range(9): pl.append((W.G(cx + rnd.gauss(0, 16), rnd.uniform(782, 812)), rnd.uniform(.6, 1.05), (0, 0, rnd.random() * 6.28), rnd.randrange(3)))
        W.put('near', *scatter('neargrass', pr, pl))
    W.casts = {'ground': ['palm', 'shell0', 'shell1', 'crab', 'far']}
    W.render(OUT, ONLY, SPP)
