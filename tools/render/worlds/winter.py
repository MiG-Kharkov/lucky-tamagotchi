# Winter wonderland: snowy firs, a frozen pond, a snowman with a lantern, a log cabin under the mountains.  day | dusk | night
#   Blender -b -P worlds/winter.py -- <out> <light> [px] [spp] [layers,…]
# The snow things at the top (snow, firs, haze, lights) are used by winterRink.py too.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from world import *

# ---- the air: what is far takes the colour of the air ----
HAZE = {'day': ('#BBD9F2', .95, 150), 'dusk': ('#D79BB4', .62, 130), 'night': ('#31457F', .34, 130)}
def hazy(m, light, near=14.0, k=1.0):
    c, s, dist = HAZE[light]; t = m.node_tree; out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); src = out.inputs[0].links[0].from_socket
    cd = t.nodes.new('ShaderNodeCameraData'); a = t.nodes.new('ShaderNodeMath'); a.operation = 'SUBTRACT'; a.inputs[1].default_value = near
    b = t.nodes.new('ShaderNodeMath'); b.operation = 'DIVIDE'; b.inputs[1].default_value = -dist / k; e = t.nodes.new('ShaderNodeMath'); e.operation = 'EXPONENT'
    f = t.nodes.new('ShaderNodeMath'); f.operation = 'SUBTRACT'; f.inputs[0].default_value = 1.0; f.use_clamp = True
    mx = t.nodes.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; mx.inputs[1].default_value = 0
    em = t.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (*srgb(c), 1); em.inputs[1].default_value = s; ms = t.nodes.new('ShaderNodeMixShader')
    L = t.links.new; L(cd.outputs['View Distance'], a.inputs[0]); L(a.outputs[0], mx.inputs[0]); L(mx.outputs[0], b.inputs[0]); L(b.outputs[0], e.inputs[0]); L(e.outputs[0], f.inputs[1])
    L(f.outputs[0], ms.inputs[0]); L(src, ms.inputs[1]); L(em.outputs[0], ms.inputs[2]); L(ms.outputs[0], out.inputs[0]); return m

# ---- snow: soft, a little blue inside, with sparks close by ----
def snow_mat(name='snow', color=(.86, .90, .96), sparks=0.0, bump=.25):
    m = mat(name, color, .55, sub=.35); t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Subsurface Radius'].default_value = (.05, .08, .14); b.inputs['Subsurface Scale'].default_value = .6
    co = t.nodes.new('ShaderNodeTexCoord'); n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 9; n.inputs['Detail'].default_value = 8; n.inputs['Roughness'].default_value = .72
    bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .05
    t.links.new(co.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs['Fac'], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    if sparks:
        v = t.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 17; t.links.new(co.outputs['Object'], v.inputs['Vector'])
        s = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(v.outputs['Color'], s.inputs[0])
        g = t.nodes.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .955; t.links.new(s.outputs[0], g.inputs[0])
        d = t.nodes.new('ShaderNodeMath'); d.operation = 'LESS_THAN'; d.inputs[1].default_value = .13; t.links.new(v.outputs['Distance'], d.inputs[0])
        mu = t.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; t.links.new(g.outputs[0], mu.inputs[0]); t.links.new(d.outputs[0], mu.inputs[1])
        q = t.nodes.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = sparks; t.links.new(mu.outputs[0], q.inputs[0])
        b.inputs['Emission Color'].default_value = (.95, .98, 1, 1); t.links.new(q.outputs[0], b.inputs['Emission Strength'])
    return m

# ---- a fir: whorls of drooping boughs, a pillow of snow on each, needles hanging from under it; one mesh ----
def fir_mesh(name, mats, H=6.0, R=1.75, whorls=15, seed=1, needles=90, snowy=1.0, first=.07):
    # mats: trunk, snow, needles…
    rnd = random.Random(seed); vs, fs, mi = [], [], []; NM = len(mats) - 2
    def grid(rows, k):   # rows of points → faces
        q = len(vs); w = len(rows[0]); [vs.extend(r) for r in rows]
        for i in range(len(rows) - 1):
            for j in range(w - 1): a = q + i * w + j; fs.append((a, a + 1, a + w + 1, a + w)); mi.append(k)
    N = 10
    grid([[(math.cos(j / N * 6.2832) * r, math.sin(j / N * 6.2832) * r, z) for j in range(N + 1)] for z, r in ((-.1, H * .024), (H * .1, H * .019), (H * .5, H * .012), (H * .97, H * .003))], 0)
    for i in range(whorls):
        t = i / (whorls - 1); z0 = H * (first + (.95 - first) * t ** .93); Lm = R * (1 - t) ** .82 + .1 * H / 6; n = int(6.5 + 7 * (1 - t)); off = rnd.random() * 6.28
        for b in range(n):
            a = off + (b + rnd.uniform(-.25, .25)) / n * 6.2832; L = Lm * rnd.uniform(.78, 1.1); z = z0 + rnd.uniform(-.03, .03) * H * .5; dr = rnd.uniform(.38, .58)
            r_, t_ = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0)); up = Vector((0, 0, 1)); base = Vector((0, 0, z))
            P = lambda u: base + r_ * (L * u) + up * (L * (.10 * u - dr * u * u))
            wid = lambda u: L * .37 * math.sin(math.pi * min(.97, .10 + u * .87)) ** .75
            th = min(.2, .13 * L + .035) * snowy * rnd.uniform(.8, 1.2)
            if snowy:
                U, V = 7, 7; ph = rnd.random() * 9; rows = []
                for p in range(U + 1):
                    u = .03 + p / U * .95; c = P(u); w = wid(u) * .86 * (1 + .22 * math.sin(p * 2.3 + ph)); row = []
                    for q in range(V + 1):
                        an = math.pi * q / V; e = math.sin(math.pi * min(1, .06 + u)) ** .5 if u < .5 else max(.05, 1 - ((u - .5) / .5) ** 3); lump = 1 + .3 * noise.noise(Vector((p * .8 + ph * 7, q * .7, b)))
                        x = math.cos(an); row.append(tuple(c + t_ * (w * x) + up * (th * math.sin(an) * e * lump - .16 * w * x * x)))
                    rows.append(row)
                rows.append([tuple(P(1.0) + up * .0)] * (V + 1)); grid(rows, 1)
            for _ in range(int(needles * (.35 + .65 * L / (R + .1)))):
                u = rnd.random() ** .7; v = rnd.uniform(-1, 1); c = P(u) + t_ * (wid(u) * v * .95) - up * (.16 * wid(u) * v * v)
                d = (r_ * (.35 + u) + t_ * (v * 1.1 + rnd.uniform(-.35, .35)) + up * rnd.uniform(-1.0, .05)).normalized(); l = rnd.uniform(.11, .26) * (H / 6) * (.75 + .5 * u); w = l * .075
                sd = d.cross(up).normalized() * w; q = len(vs); vs.extend((tuple(c - sd), tuple(c + sd), tuple(c + d * l * .6 + sd * .8 - up * l * .05), tuple(c + d * l - up * l * .14), tuple(c + d * l * .6 - sd * .8 - up * l * .05)))
                fs.append((q, q + 1, q + 2, q + 3, q + 4)); mi.append(2 + rnd.randrange(NM))
    # the top: a small cap of snow
    if snowy:
        z = H * .955; grid([[(math.cos(j / 8 * 6.2832) * r, math.sin(j / 8 * 6.2832) * r, z + h) for j in range(9)] for h, r in ((-.02 * H, .001), (-.005 * H, H * .014), (.02 * H, H * .011), (.05 * H, .001))], 1)
    o = mesh(name, vs, fs, None)
    for m in mats: o.data.materials.append(m)
    o.data.polygons.foreach_set('material_index', mi); o.data.update(); return o
GREENS = ['#1E4B3B', '#2C6249', '#3C7A57', '#183C33']

# ---- lights ----
def balls(name, items, m, S=7, T=10):   # many balls as one mesh: (centre, radius or radii)
    vs, fs = [], []
    for c, r in items:
        rx, ry, rz = r if isinstance(r, (tuple, list)) else (r, r, r); q = len(vs)
        for a in range(S + 1):
            sa, ca = math.sin(math.pi * a / S), math.cos(math.pi * a / S)
            for b in range(T): vs.append((c[0] + rx * sa * math.cos(6.2832 * b / T), c[1] + ry * sa * math.sin(6.2832 * b / T), c[2] + rz * ca))
        for a in range(S):
            for b in range(T): fs.append((q + a * T + b, q + (a + 1) * T + b, q + (a + 1) * T + (b + 1) % T, q + a * T + (b + 1) % T))
    return mesh(name, vs, fs, m)
def halo(name, pts, r, color, a=.5):   # soft round glows (the picture has no lens)
    pts = pts if isinstance(pts, list) else [pts]
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); out = t.nodes.new('ShaderNodeOutputMaterial'); mx = t.nodes.new('ShaderNodeMixShader'); tr = t.nodes.new('ShaderNodeBsdfTransparent'); em = t.nodes.new('ShaderNodeEmission')
    em.inputs[0].default_value = (*color, 1); em.inputs[1].default_value = 1.6; lw = t.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5
    s = t.nodes.new('ShaderNodeMath'); s.operation = 'SUBTRACT'; s.inputs[0].default_value = 1; p = t.nodes.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = 3.2; k = t.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = a
    L = t.links.new; L(lw.outputs['Facing'], s.inputs[1]); L(s.outputs[0], p.inputs[0]); L(p.outputs[0], k.inputs[0])
    g = t.nodes.new('ShaderNodeNewGeometry'); bf = t.nodes.new('ShaderNodeMath'); bf.operation = 'SUBTRACT'; bf.inputs[0].default_value = 1; L(g.outputs['Backfacing'], bf.inputs[1]); k2 = t.nodes.new('ShaderNodeMath'); k2.operation = 'MULTIPLY'; L(k.outputs[0], k2.inputs[0]); L(bf.outputs[0], k2.inputs[1])
    L(k2.outputs[0], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(em.outputs[0], mx.inputs[2]); L(mx.outputs[0], out.inputs[0])
    o = balls(name, [(q, r) for q in pts], m, 14, 24); o.visible_shadow = False; o.visible_diffuse = False; o.visible_glossy = False; return o
def lamp(loc, power, color=(1, .62, .28), r=.12):   # belongs to no layer: it lights them all
    l = bpy.data.lights.new('lamp', 'POINT'); l.energy = power; l.color = color; l.shadow_soft_size = r; o = link(bpy.data.objects.new('lamp', l)); o.location = loc; o.visible_glossy = False; return o
def bulbs(name, pts, r, cols, power, glow_r=0, glow_a=.35):   # fairy lights: a few colours, one mesh each
    out = []
    for i, c in enumerate(cols):
        own = pts[i::len(cols)]; out.append(balls(f'{name}{i}', [(p, (r, r, r * 1.2)) for p in own], mat(f'{name}{i}', c, .3, emit=(c, power)), 6, 8))
        if glow_r: out.append(halo(f'{name}h{i}', own, glow_r, c, glow_a))
    return out
WARM = [(1, .72, .32), (1, .80, .50), (1, .52, .30), (1, .66, .40)]

def light_up(W, light, sun=None):
    # the sun low from the back left: long blue shadows, light on every edge
    s = bpy.data.objects['sun']; d = s.data; bg = W.sc.world.node_tree.nodes['Background']; t = W.sc.world.node_tree
    L = {'day': ((63, 0, -108), (1.0, .84, .62), 9.5, 2.0, (.34, .58, 1.0), (.72, .84, 1.0), .52, .55), 'dusk': ((75, 0, -106), (1.0, .44, .20), 13.0, 2.5, (.30, .32, .86), (.95, .50, .66), .44, .30), 'night': ((48, 0, 128), (.52, .66, 1.0), 1.15, 3.0, (.07, .12, .36), (.16, .22, .50), .8, .38)}[light]
    s.rotation_euler = tuple(math.radians(a) for a in (sun or L[0])); d.color = L[1]; d.energy = L[2]; d.angle = math.radians(L[3]); bg.inputs[1].default_value = L[6]; W.sc.view_settings.exposure = L[7]
    f = bpy.data.lights.new('fill', 'SUN'); f.energy = {'day': 1.5, 'dusk': .75, 'night': .28}[light]; f.color = {'day': (1, .95, .88), 'dusk': (1, .72, .66), 'night': (.62, .74, 1)}[light]; f.angle = math.radians(60); f.use_shadow = False; o = link(bpy.data.objects.new('fill', f)); o.rotation_euler = (math.radians(66), 0, math.radians(-30)); o.visible_glossy = False   # light thrown back from the front
    co = t.nodes.new('ShaderNodeTexCoord'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .0; r.color_ramp.elements[1].position = .55
    r.color_ramp.elements[0].color = (*L[5], 1); r.color_ramp.elements[1].color = (*L[4], 1); t.links.new(co.outputs['Generated'], sp.inputs[0]); t.links.new(sp.outputs[2], r.inputs[0]); t.links.new(r.outputs[0], bg.inputs[0])

# the ground as the picture sees it: even steps on the screen, so it is fine near and far
def screen_ground(W, name, z, m, y0=431.2, y1=812, nx=420, ny=330, x0=-215, x1=615, p=1.35):
    vs, fs = [], []
    for j in range(ny + 1):
        y = y0 + (y1 - y0) * (j / ny) ** p
        for i in range(nx + 1):
            x = x0 + (x1 - x0) * i / nx; g = W.G(x, y); vs.append((g.x, g.y, z(x, y, g.x, g.y)))
    for j in range(ny):
        for i in range(nx): q = j * (nx + 1) + i; fs.append((q, q + nx + 1, q + nx + 2, q + 1))
    return mesh(name, vs, fs, m)

def mountains(W, light, group='far', peaks=None, y=(95, 215), seed=0, snowline=.52):
    peaks = peaks or [(-165, 56, 60), (-92, 47, 46), (-34, 33, 40), (36, 62, 54), (96, 45, 44), (160, 58, 58)]
    X0_, X1_ = -230, 230; NX, NY = 460, 110; vs, fs = [], []
    for j in range(NY + 1):
        t = j / NY; yy = y[0] + (y[1] - y[0]) * t
        for i in range(NX + 1):
            x = X0_ + (X1_ - X0_) * i / NX; e = 0
            for (px, ph, pw) in peaks: e = max(e, ph * max(0, 1 - abs(x - px) / pw - abs(t - .62) * .9))
            rg = noise.ridged_multi_fractal(Vector((x * .028, yy * .03, 4.2 + seed)), 1.0, 2.1, 6, 1.0, 2.0)
            h = e * (.62 + .24 * rg) + 5 * noise.noise(Vector((x * .03, yy * .03, 1))) * sstep(0, 12, e); vs.append((x, yy, h - 1.5))
    for j in range(NY):
        for i in range(NX): q = j * (NX + 1) + i; fs.append((q, q + 1, q + NX + 2, q + NX + 1))
    m = mat('mount', (.82, .87, .95), .8); t = m.node_tree; b = t.nodes['Principled BSDF']
    g = t.nodes.new('ShaderNodeNewGeometry'); s = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'], s.inputs[0]); n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .16; n.inputs['Detail'].default_value = 8; t.links.new(g.outputs['Position'], n.inputs['Vector'])
    a = t.nodes.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = .55; t.links.new(n.outputs['Fac'], a.inputs[0]); t.links.new(s.outputs[2], a.inputs[2])
    r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = snowline + .30; r.color_ramp.elements[1].position = snowline + .40; r.color_ramp.elements[0].color = (*srgb('#6E7E98'), 1); r.color_ramp.elements[1].color = (.84, .89, .97, 1)
    t.links.new(a.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
    return W.put(group, mesh('mountains', vs, fs, hazy(m, light, 40, .62)))

def smoke(name, loc, size, seed=3):
    return cloud(name, loc, size, seed, flat=.5, density=4.5)

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; OUT, LIGHT = a[0], a[1]; PX = float(a[2]) if len(a) > 2 else 1.0; SPP = int(a[3]) if len(a) > 3 else 32; ONLY = a[4].split(',') if len(a) > 4 else None
    W = World(PX, 'snow'); light_up(W, LIGHT); rnd = random.Random(7); want = lambda n: not ONLY or n in ONLY; lit = LIGHT != 'day'
    SNOW = hazy(snow_mat('snow', sparks={'day': 5, 'dusk': 2.2, 'night': 1.4}[LIGHT]), LIGHT, 20, .55); PUFF = hazy(snow_mat('puff', (.88, .92, .97), bump=.12), LIGHT, 20, .8)
    BARK = hazy(mat('bark', srgb('#5B4334'), .95, noise_amt=.4, noise_scale=9), LIGHT, 20); NEED = [hazy(mat(f'need{i}', srgb(c), .6), LIGHT, 20, .9) for i, c in enumerate(GREENS)]; FIR = [BARK, PUFF, *NEED]

    # the pond in the drawing's units: 0 in the middle, 1 at its edge
    PX0, PY0, PRX, PRY = 432, 592, 160, 38
    def pond(x, y): an = math.atan2((y - PY0) / PRY, (x - PX0) / PRX); return math.hypot((x - PX0) / PRX, (y - PY0) / PRY) / (1 + .09 * math.sin(an * 3 + 1.2) + .05 * math.sin(an * 5 + .4))
    # a rabbit's trail over the snow, to the pond and round it
    prints = []
    for k in range(17):
        t = k / 16; x, y = 262 - 46 * math.sin(t * 3.1) * (1 - t) - 190 * t ** 1.5, 566 - 82 * t; c = W.G(x, y); n = W.G(262 - 46 * math.sin((t + .02) * 3.1) * (1 - t - .02) - 190 * (t + .02) ** 1.5, 566 - 82 * (t + .02)); d = (n - c).normalized(); s = Vector((-d.y, d.x, 0))
        prints += [(c + d * .16 + s * .11, .085, d), (c + d * .16 - s * .11, .085, d), (c - d * .08 + s * .03, .05, d), (c - d * .24 - s * .02, .05, d)]
    def swell(x, y):
        f = sstep(1.5, 12, y); return noise.noise(Vector((x * .13, y * .10, 5))) * .95 * f + noise.noise(Vector((x * .42, y * .30, 2))) * (.10 + .14 * f) + noise.noise(Vector((x * 1.1 + y * .5, y * 2.6, 8))) * .05 + noise.noise(Vector((x * 2.4 + y, y * 6.0, 4))) * .014
    def z(x, y, gx, gy):
        h = swell(gx, gy); p = pond(x, y)
        if p < 1.5: h = h * sstep(.95, 1.5, p) + .055 * math.exp(-((p - 1.12) / .10) ** 2) - .16 * (1 - sstep(.88, 1.04, p))
        q = ((gx + 1.98) / .75) ** 2 + ((gy - 1.68) / .8) ** 2
        if q < 6: h += .10 * math.exp(-q)   # the snow rises to the snowman
        if 480 < y < 575:
            for c, r, d in prints:
                q = (gx - c.x) ** 2 + (gy - c.y) ** 2
                if q < .06: h -= .11 * math.exp(-q / (r * r))
        return h
    zat = lambda x, y: (lambda g: Vector((g.x, g.y, z(x, y, g.x, g.y))))(W.G(x, y))

    if want('ground'):
        W.put('ground', screen_ground(W, 'ground', z, SNOW))
        # the ice: dark and clear in the middle, white with frost at the edge, scratched by skates
        im = mat('ice', srgb('#8FC3E2'), .09, coat=.6); t = im.node_tree; b = t.nodes['Principled BSDF']; b.inputs['IOR'].default_value = 1.6; b.inputs['Specular IOR Level'].default_value = .9
        co = t.nodes.new('ShaderNodeTexCoord'); n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .8; n.inputs['Detail'].default_value = 7; n.inputs['Distortion'].default_value = .6; t.links.new(co.outputs['Object'], n.inputs['Vector'])
        r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .38; r.color_ramp.elements[1].position = .72; r.color_ramp.elements[0].color = (*srgb('#4FA0CC'), 1); r.color_ramp.elements[1].color = (*srgb('#C9EAF6'), 1); t.links.new(n.outputs['Fac'], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
        rr = t.nodes.new('ShaderNodeMapRange'); rr.inputs[1].default_value = .4; rr.inputs[2].default_value = .7; rr.inputs[3].default_value = .05; rr.inputs[4].default_value = .38; t.links.new(n.outputs['Fac'], rr.inputs[0]); t.links.new(rr.outputs[0], b.inputs['Roughness'])
        cs = [W.G(PX0 + math.cos(q / 72 * 6.2832) * PRX * 1.16, PY0 + math.sin(q / 72 * 6.2832) * PRY * 1.16) for q in range(72)]; W.put('ground', mesh('ice', [(c.x, c.y, -.055) for c in cs], [tuple(reversed(range(72)))], im, False))
        sc = mat('scratch', (.95, .98, 1), .7)
        for q in range(13):
            x, y = PX0 + rnd.uniform(-105, 95), PY0 + rnd.uniform(-22, 23); w = rnd.uniform(20, 52); f = rnd.choice((-1, 1)) * rnd.uniform(2, 7)
            pts = [W.G(x + w * (u - .5) * 2, y + f * math.sin(u * 3.0) + rnd.uniform(-1, 1) * .3) for u in (0, .2, .4, .6, .8, 1)]; W.put('ground', tube(f'scr{q}', [(p.x, p.y, -.053) for p in pts], [.003, .012, .016, .016, .012, .003], sc))
        # rushes at the edge, dry and capped with snow
        st = mat('rush', srgb('#A98A55'), .9); cat = mat('cat', srgb('#6A4427'), .9)
        for q in range(26):
            an = rnd.choice([rnd.uniform(3.5, 4.3), rnd.uniform(5.3, 6.1), rnd.uniform(5.4, 6.0)]); x, y = PX0 + math.cos(an) * PRX * 1.05 + rnd.uniform(-9, 9), PY0 + math.sin(an) * PRY * 1.08 + rnd.uniform(-2, 2); p = zat(x, y); l = rnd.uniform(.35, .8); dx = rnd.uniform(-.16, .16)
            W.put('ground', tube(f'r{q}', [p - Vector((0, 0, .05)), p + Vector((dx * .4, 0, l * .6)), p + Vector((dx, 0, l))], [.009, .008, .005], st))
            if q % 2: W.put('ground', cyl(f'cat{q}', p + Vector((dx, 0, l + .02)), .022, .15, cat, seg=12, bevel=.008), ball(f'cc{q}', p + Vector((dx, 0, l + .10)), (.028, .028, .022), PUFF, 10))
        # the wood beyond: firs of three sorts, thinner towards the open middle
        protos = [fir_mesh(f'wood{i}', FIR, 6.0, [1.55, 1.8, 1.35][i], 11, 20 + i, 26) for i in range(3)]; pl = []
        for _ in range(420):
            y = 434.5 + 32 * rnd.random() ** 1.7; x = rnd.uniform(-215, 615); d = abs(x - 175) / 200
            if rnd.random() > .12 + .95 * sstep(.25, 1.0, d) - .5 * sstep(450, 470, y) or 96 < x < 200 and y > 438: continue
            p = zat(x, y); p.z -= .15; pl.append((p, rnd.uniform(.7, 1.35), (rnd.uniform(-.03, .03), rnd.uniform(-.03, .03), rnd.random() * 6.28), rnd.randrange(3)))
        W.put('ground', *scatter('wood', protos, pl))
        # single firs in the middle distance, out at the sides
        mid = [fir_mesh(f'mid{i}', FIR, 6.0, [1.7, 1.5][i], 14, 30 + i, 60) for i in range(2)]; pl = []
        for k, (x, y, s) in enumerate([(-22, 486, .95), (-72, 500, 1.15), (-128, 484, 1.3), (-176, 512, 1.1), (92, 470, .8), (404, 472, .8), (520, 492, 1.15), (566, 508, 1.0), (606, 486, 1.4), (482, 478, .95)]):
            p = zat(x, y); p.z -= .1; pl.append((p, s, (0, 0, k * 1.3), k % 2))
        W.put('ground', *scatter('mids', mid, pl))
        # the cabin in its clearing
        cb = zat(150, 460); C = lambda x, y, zz: cb + Vector((x, y, zz)) * 1.12; log = hazy(mat('log', srgb('#8A5836'), .85, noise_amt=.45, noise_scale=5), LIGHT, 20); logd = hazy(mat('logd', srgb('#5F3A24'), .85), LIGHT, 20)
        win = mat('win', (1, .78, .42), .4, emit=((1, .60, .22), {'day': 1.1, 'dusk': 7, 'night': 7}[LIGHT])); S = 1.12
        for q in range(7):
            W.put('ground', cyl(f'lg{q}', C(0, 0, .16 + q * .29), .165 * S, 5.0 * S, log, rot=(0, math.pi / 2, 0), seg=14), cyl(f'lg_l{q}', C(-2.25, 1.6, .30 + q * .29), .165 * S, 3.6 * S, log, rot=(math.pi / 2, 0, 0), seg=14), cyl(f'lg_r{q}', C(2.25, 1.6, .30 + q * .29), .165 * S, 3.6 * S, log, rot=(math.pi / 2, 0, 0), seg=14))
        W.put('ground', box('cabin', C(0, 1.7, 1.0), (4.5 * S, 3.2 * S, 2.1 * S), logd, bevel=0))
        for sgn, dy in ((-1, -.05), (1, 3.4)):   # the roof, a thick quilt of snow
            r = box(f'roof{sgn}', C(0, 1.67 + sgn * 1.12, 2.82), (5.7 * S, 2.95 * S, .16), logd, rot=(-sgn * .66, 0, 0), bevel=.02); sn = box(f'rsn{sgn}', C(0, 1.67 + sgn * 1.08, 3.03), (5.75 * S, 2.95 * S, .42), PUFF, rot=(-sgn * .66, 0, 0), bevel=.17); W.put('ground', r, sn)
        W.put('ground', box('chim', C(1.35, 2.0, 3.6), (.62 * S, .62 * S, 1.5 * S), hazy(mat('chim', srgb('#8C8791'), .95, noise_amt=.4, noise_scale=4), LIGHT, 20), bevel=.05), ball('chims', C(1.35, 2.0, 4.42), (.42, .42, .16), PUFF, 16))
        W.put('ground', box('door', C(.05, -.2, .86), (.86 * S, .12, 1.62 * S), hazy(mat('door', srgb('#A5342E'), .6), LIGHT, 20)), ball('doorsnow', C(0, -.75, .02), (2.9, .7, .16), PUFF, 20))
        for q, xx in enumerate((-1.45, 1.5)):
            W.put('ground', box(f'fr{q}', C(xx, -.2, 1.25), (.98 * S, .1, .92 * S), hazy(mat('frame', srgb('#F3E9DC'), .7), LIGHT, 20)), box(f'wn{q}', C(xx, -.25, 1.25), (.76 * S, .06, .70 * S), win), box(f'mv{q}', C(xx, -.3, 1.25), (.07, .05, .72 * S), logd), box(f'mh{q}', C(xx, -.3, 1.25), (.78 * S, .05, .07), logd), ball(f'ws{q}', C(xx, -.32, .80), (.56, .16, .09), PUFF, 14))
            if lit: W.put('ground', halo(f'wh{q}', C(xx, -.9, 1.25), 1.75, (1, .62, .25), .42)); lamp(C(xx, -1.6, 1.0), 130 if LIGHT == 'night' else 70, (1, .55, .22), .3)
        wr = mat('wreath', srgb('#2F6B45'), .8)
        for q in range(12): an = q / 12 * 6.2832; W.put('ground', ball(f'wr{q}', C(.05 + math.cos(an) * .26, -.3, 1.22 + math.sin(an) * .26), .085, wr, 8))
        W.put('ground', ball('bow', C(.05, -.36, .96), (.12, .05, .09), mat('bow', srgb('#E2313B'), .6), 10))
        if want('puff'): W.put('puff', smoke('puff', C(1.35, 2.0, 5.3), .85, 4))   # rises from the chimney in the game
        # an old fence that leads the eye from the cabin to the pond
        post = hazy(mat('post', srgb('#7B5C44'), .95, noise_amt=.4, noise_scale=6), LIGHT, 20); path = [(232, 470), (262, 477), (296, 486), (333, 497), (374, 509), (420, 519), (472, 527), (530, 533), (596, 537)]; tops = []
        for q, (x, y) in enumerate(path):
            p = zat(x, y); hh = .95 + rnd.uniform(-.06, .06); W.put('ground', cyl(f'post{q}', p + Vector((0, 0, hh / 2 - .1)), .085, hh + .2, post, rot=(rnd.uniform(-.05, .05), rnd.uniform(-.07, .07), 0), seg=12), ball(f'pc{q}', p + Vector((0, 0, hh + .04)), (.135, .135, .10), PUFF, 14)); tops.append(p + Vector((0, 0, hh)))
        for q in range(len(tops) - 1):
            for h in (.18, .52):
                a0, b0 = tops[q] - Vector((0, 0, h)), tops[q + 1] - Vector((0, 0, h + rnd.uniform(-.05, .05))); W.put('ground', tube(f'rail{q}{h}', [a0, (a0 + b0) / 2 - Vector((0, 0, .02)), b0], [.05, .045, .05], post), tube(f'rs{q}{h}', [a0 + Vector((0, 0, .055)), (a0 + b0) / 2 + Vector((0, 0, .06)), b0 + Vector((0, 0, .055))], [.035, .06, .035], PUFF))

    if want('far'):
        mountains(W, LIGHT)

    # ---- three firs that answer ----
    for k, (x, y, H, R, whl, sd) in enumerate([(38, 520, 6.4, 1.95, 17, 5), (357, 508, 5.9, 1.75, 16, 9), (300, 489, 4.3, 1.4, 13, 14)]):
        if not (want(f'pine{k}') or want('ground')): continue
        p = zat(x, y); f = fir_mesh(f'pine{k}', FIR, H, R, whl, sd, 150); f.location = p - Vector((0, 0, .1)); f.rotation_euler = (0, 0, sd); W.put(f'pine{k}', f)
        md = blob(f'mound{k}', [((0, 0, -.12), (.95, .8, .34)), ((.5, -.2, -.14), (.6, .5, .26)), ((-.6, -.1, -.15), (.6, .5, .26))], .1); md.location = p; md.data.materials.append(PUFF); W.put(f'pine{k}', md)
        if k == 0:   # fairy lights wound round the big one
            pts = []
            for q in range(74): t = (q + .5) / 74; an = t * 6.2832 * 6.3 + .4; rr = (R * (1 - t) ** .85 + .06) * .93; pts.append((p.x + math.cos(an) * rr, p.y + math.sin(an) * rr, p.z + H * (.13 + .80 * t) - .30 * rr))
            from bpy_extras.object_utils import world_to_camera_view as see; bpy.context.view_layer.update(); print('Time: lights', [(round(X0 + v.x * WW), round(Y0 + (1 - v.y) * HH)) for v in (see(W.sc, W.cam, Vector(g)) for g in pts[::3]) if v.z < (p.y + W.D)])
            W.put('pine0', *bulbs('fairy', pts, .036, [(1, .66, .26), (1, .36, .30), (1, .74, .40), (.45, .72, 1)], 6 if lit else 3, .17 if lit else 0, .55))
            if lit:
                for q in (.2, .5, .8): lamp(p + Vector((.2, -R * (1 - q) - .5, H * q)), 26 * (1.2 - q), (1, .62, .32), .4)

    if want('snowman') or want('ground'):
        p = zat(42, 594); sm = snow_mat('sman', (.90, .93, .97), bump=.35); coal = mat('coal', (.02, .02, .025), .6); J = lambda x, y, zz: p + Vector((x, y, zz)) * 1.12; K = 1.12
        tx = bpy.data.textures.new('sm', 'CLOUDS'); tx.noise_scale = .25; tx.noise_depth = 3
        for q, (zz, r) in enumerate(((.40, .475), (1.02, .345), (1.50, .262))):
            b = ball(f'sball{q}', J(0, 0, zz), (r * K, r * K * .97, r * K * .93), sm, 64); bpy.context.view_layer.objects.active = b; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); d = b.modifiers.new('d', 'DISPLACE'); d.texture = tx; d.strength = .06; d.texture_coords = 'LOCAL'; W.put('snowman', b)
        md = blob('sbase', [((-.22, -.12, -.03), (.36, .36, .15)), ((.26, -.10, -.04), (.34, .36, .15)), ((.02, -.24, -.05), (.4, .34, .14))], .05); md.location = p; md.data.materials.append(PUFF); W.put('snowman', md)
        for sx in (-1, 1): W.put('snowman', ball(f'eye{sx}', J(sx * .092, -.238, 1.56), (.031, .022, .035), coal, 14))
        W.put('snowman', cyl('nose', J(.03, -.40, 1.495), .045, .34, mat('carrot', srgb('#FF7A1F'), .55, noise_amt=.2, noise_scale=30), r2=.006, rot=(math.radians(84), 0, math.radians(14)), seg=16))
        for q in range(6): an = math.radians(212 + q * 23); W.put('snowman', ball(f'sm{q}', J(math.cos(an) * .125, -.232 + .02 * abs(q - 2.5), 1.50 + math.sin(an) * .115), .0165, coal, 10))
        for q, (zz, yy) in enumerate(((1.13, -.345), (.96, -.355), (.66, -.43))): W.put('snowman', ball(f'btn{q}', J(0, yy, zz), (.032, .02, .032), coal, 12))
        felt = mat('felt', srgb('#2C2B3A'), .8); band = mat('band', srgb('#D9304A'), .7)
        hat = [cyl('brim', J(0, 0, 1.715), .30 * K, .035, felt, seg=40, bevel=.014), cyl('crown', J(0, 0, 1.89), .195 * K, .36 * K, felt, r2=.215 * K, seg=40, bevel=.03), cyl('band', J(0, 0, 1.77), .205 * K, .075, band, seg=40, bevel=.006), ball('hatsnow', J(0, 0, 2.075), (.21, .21, .05), PUFF, 20), ball('brims', J(-.2, -.08, 1.745), (.1, .1, .03), PUFF, 14)]
        for h in hat:   # tipped over one ear
            h.location = J(0, 0, 1.66) + Euler((.10, -.16, 0)).to_matrix() @ (h.location - J(0, 0, 1.66)); h.rotation_euler = (.10, -.16, 0)
        W.put('snowman', *hat)
        # a knitted scarf, thick, with two ends in the wind
        wool = mat('wool', srgb('#F0508F'), .95); w2 = mat('wool2', srgb('#FFD9E8'), .95); pts = [J(math.cos(q / 14 * 6.2832) * .27, math.sin(q / 14 * 6.2832) * .26, 1.29 + .02 * math.sin(q * 1.3)) for q in range(15)]
        W.put('snowman', tube('scarf', pts, [.085] * 15, wool), tube('end1', [J(.13, -.26, 1.28), J(.18, -.385, 1.08), J(.19, -.40, .84), J(.22, -.44, .64)], [.06, .07, .075, .07], wool), tube('end2', [J(.15, -.26, 1.28), J(.28, -.34, 1.15), J(.33, -.37, .98)], [.06, .065, .065], wool))
        for q, (c, e) in enumerate(((J(.205, -.415, .76), .083), (J(.19, -.398, .90), .081), (J(.31, -.355, 1.06), .074))): W.put('snowman', cyl(f'str{q}', c, e, .05, w2, seg=20, bevel=.012, rot=(0, .15, 0)))
        for q in range(7): W.put('snowman', tube(f'fr{q}', [J(.17 + q * .017, -.44, .625), J(.17 + q * .02, -.45, .54)], [.012, .007], w2))
        tw = mat('twig', srgb('#5A3F2C'), .95)
        W.put('snowman', tube('arm1', [J(-.26, 0, 1.0), J(-.5, -.06, 1.16), J(-.70, -.1, 1.42)], [.032, .026, .016], tw), tube('f1', [J(-.60, -.08, 1.28), J(-.76, -.1, 1.32)], [.016, .008], tw), tube('f2', [J(-.64, -.09, 1.34), J(-.60, -.1, 1.50)], [.015, .007], tw), tube('arm2', [J(.28, 0, 1.05), J(.44, -.12, 1.24), J(.62, -.2, 1.47)], [.032, .026, .015], tw), tube('f3', [J(.53, -.16, 1.35), J(.66, -.2, 1.38)], [.014, .007], tw))
        # the lantern on his arm
        iron = mat('iron', srgb('#3A3540'), .45, metal=.8); q0 = J(.57, -.20, 1.08); W.put('snowman', tube('hook', [J(.57, -.20, 1.40), J(.57, -.20, 1.20)], .008, iron), cyl('ltop', q0 + Vector((0, 0, .135)), .105, .07, iron, r2=.03, seg=6, bevel=.004), cyl('lbot', q0 - Vector((0, 0, .11)), .095, .035, iron, seg=6, bevel=.004))
        for q in range(6): an = q / 6 * 6.2832; W.put('snowman', cyl(f'lb{q}', q0 + Vector((math.cos(an) * .082, math.sin(an) * .082, 0)), .0075, .21, iron, seg=6, bevel=0))
        W.put('snowman', cyl('candle', q0 - Vector((0, 0, .05)), .03, .09, mat('wax', (.95, .9, .8), .5), seg=14), ball('flame', q0 + Vector((0, 0, .035)), (.024, .024, .045), mat('flame', (1, .7, .3), .5, emit=((1, .55, .16), 30 if lit else 9)), 14))
        if lit: W.put('snowman', halo('lh', q0 + Vector((0, -.12, 0)), .55, (1, .60, .24), .5)); lamp(q0 + Vector((.05, -.16, .0)), 22 if LIGHT == 'night' else 13, (1, .56, .22), .06)

    for k, (x, y, sz, sd) in enumerate([(250, 108, .92, 3), (98, 232, .62, 8), (-110, 60, .95, 5), (498, 150, 1.0, 11)]):
        if want(f'cloud{k}'): W.put(f'cloud{k}', cloud(f'cloud{k}', W.at(x, y, 14), sz * 1.5, sd))

    # ---- at the glass: a drift, and twigs with red berries at the sides ----
    if want('near'):
        dr = []
        for j in range(9):
            for i in range(121): x = -215 + 830 * i / 120; up = 13 * (abs(x - 200) / 400) ** 1.5 + 3 * noise.noise(Vector((x * .02, 1, 1))); p = W.G(x, 768 - up + j * 5); dr.append((p.x, p.y, .10 * math.sin(min(1, j / 4) * 1.57)))
        W.put('near', mesh('drift', dr, [(j * 121 + i, (j + 1) * 121 + i, (j + 1) * 121 + i + 1, j * 121 + i + 1) for j in range(8) for i in range(120)], SNOW))
        ber = mat('berry', srgb('#C4101E'), .3, coat=.4); twig = mat('twig2', srgb('#5A3F2C'), .95)
        for sd, (bx, by, f) in enumerate([(-172, 792, 1), (-60, 800, .8), (560, 794, -1), (470, 802, -.8)]):
            bb, bs = [], []
            for q in range(9):
                b0 = W.G(bx + rnd.uniform(-14, 14), by); l = rnd.uniform(.35, .72); dx = f * rnd.uniform(-.15, .42); e = b0 + Vector((dx, 0, l)); mid_ = b0 + Vector((dx * .3, 0, l * .6)); W.put('near', tube(f'tw{sd}{q}', [b0, mid_, e], [.012, .009, .004], twig))
                for r_ in range(13): t = rnd.uniform(.3, 1); c = mid_.lerp(e, t) + Vector((rnd.uniform(-.06, .06), rnd.uniform(-.04, .02), rnd.uniform(-.03, .06))); bb.append((c, rnd.uniform(.017, .025))); bs.append((c + Vector((0, .004, .014)), (.017, .017, .009)))
            W.put('near', balls(f'be{sd}', bb, ber), balls(f'bs{sd}', bs[::2], PUFF))
    # a fir outside the picture: only its shadow lies on the snow in front
    for q, (x, y, h) in enumerate([(-452, 706, 6.6), (-420, 520, 6.4)]): o = fir_mesh(f'off{q}', FIR, h, 1.7, 13, 60 + q, 30); o.location = W.G(x, y); o.visible_camera = False
    W.casts = {'ground': ['pine0', 'pine1', 'pine2', 'snowman']}
    W.render(OUT, ONLY, SPP)
