# Lucky's secret hideout: a burrow under the roots of an old tree. One opaque picture, 800×980 units, that lies behind the
# games of the "Tricky ones" shelf (background: center / cover), so on a phone only x 170…630 is seen, all of it from top to
# bottom.  The things are along the top (y < 200), the sides and the floor (y > 820); the middle is a calm, darker wall.
#   LUCKY_LOCK=/tmp/lucky-render2.lock BLENDER=… ./run.sh worlds/hideout.py <out> day 1.5 160
#   node take.mjs <out> hideout        (the script writes places.json beside hideout.webp)
# Here x and y count from the picture's upper left corner: S(x, y, depth) is a point, on(x, y) the wall seen there.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dojo import *
from mathutils import noise
from mathutils.bvhtree import BVHTree

HZ = 480                                                  # the eye's height in the picture
def fbm(p, n=4): return sum(noise.noise(Vector(p) * 2 ** i) / 2 ** i for i in range(n))

def main():
    OUT, LIGHT, PX, SPP, ONLY = args(); W = World(PX, 'day', horizon=HZ - 200); rnd = random.Random(7); sc = W.sc; ALL = []
    bpy.data.objects.remove(bpy.data.objects['sun']); bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (1.0, .84, .68, 1); bg.inputs[1].default_value = .13
    sc.view_settings.exposure = .55; sc.render.film_transparent = False; sc.render.image_settings.color_mode = 'RGB'; sc.cycles.max_bounces = 8
    S = lambda x, y, d: W.at(x - 200, y - 200, d); F = lambda x, y, up=0.0: W.G(x - 200, y - 200, up); EYE = Vector((0, -W.D, W.H))
    px = lambda p: (400 + p.x * W.k / (p.y + W.D), HZ + (W.H - p.z) * W.k / (p.y + W.D))

    # ---- the earth: a round room, open towards us ----
    def spow(v, e): return math.copysign(abs(v) ** e, v)
    earth = mat('earth', srgb('#86644A'), .95, noise_amt=.42, noise_scale=1.1, color2=srgb('#644733')); t = earth.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Specular IOR Level'].default_value = .15
    n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 5.5; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .62; bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .09; co = t.nodes.new('ShaderNodeTexCoord'); t.links.new(co.outputs['Object'], n.inputs[0]); t.links.new(n.outputs['Fac'], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    NA, NB = 300, 210; vs, fs = [], []; CEN = Vector((0, -3.0, 2.4)); HC, HR = (541, 108), .58       # the hatch: where, how wide
    for j in range(NB + 1):
        be = math.radians(-50 + 139.5 * j / NB); cb, sb = spow(math.cos(be), .8), spow(math.sin(be), .8)
        for i in range(NA + 1):
            al = math.radians(-24 + 228 * i / NA); p = CEN + Vector((4.75 * cb * spow(math.cos(al), .85), 3.3 * cb * spow(math.sin(al), .85), 5.0 * sb))
            o_ = (p - CEN).normalized(); q = px(p); calm = sstep(0, 1, min(abs(q[0] - 400) / 420, 1) + min(abs(q[1] - 480) / 420, 1)) if p.y > -5 else 1
            vs.append(tuple(p + o_ * (.26 * fbm(p * .55 + Vector((3, 1, 7)), 2) * (.55 + .45 * calm) + .085 * fbm(p * 2.1, 4) * (.6 + .4 * calm))))
    for j in range(NB):
        for i in range(NA): q = j * (NA + 1) + i; fs.append((q + 1, q, q + NA + 1, q + NA + 2))
    whole = BVHTree.FromPolygons(vs, fs)
    def on(x, y, off=0.0):                                                                            # the wall's point seen at (x, y), so much in front of it
        d = (S(x, y, 1) - EYE).normalized(); h, nn, *_ = whole.ray_cast(EYE, d)
        if h is None: return S(x, y, 5.5), -d
        if nn.dot(d) > 0: nn = -nn
        return h + nn * off, nn
    hc, hn = on(*HC); T = (Vector((.12, .74, .66))).normalized()                                        # the way out goes up and away
    fs = [f for f in fs if ((c := sum((Vector(vs[k]) for k in f), Vector()) / 4 - hc) - T * c.dot(T)).length > HR * .99 or c.length > 1.6]
    ALL.append(mesh('wall', vs, fs, earth))
    # the floor: trodden earth, a little uneven, higher at the wall
    fv, ff = [], []; NX, NY = 150, 80
    for j in range(NY + 1):
        for i in range(NX + 1): x, y = -5.5 + 11 * i / NX, -4.6 + 5.6 * j / NY; fv.append((x, y, .05 * fbm((x * .9, y * .9, 4), 4) + .22 * sstep(-.75, .5, y + .10 * x * x * .35)))
    for j in range(NY):
        for i in range(NX): q = j * (NX + 1) + i; ff.append((q, q + 1, q + NX + 2, q + NX + 1))
    floorm = earth.copy(); floorm.name = 'floorm'; r_ = next(k for k in floorm.node_tree.nodes if k.type == 'VALTORGB'); r_.color_ramp.elements[0].color = (*srgb('#7A583E'), 1); r_.color_ramp.elements[1].color = (*srgb('#A47C5A'), 1); ALL.append(mesh('floor', fv, ff, floorm))
    ftree = BVHTree.FromPolygons(fv, ff)
    def ground(x, y): p = F(x, y); h = ftree.ray_cast(Vector((p.x, p.y, 3)), Vector((0, 0, -1)))[0]; return h or p

    # crumbs and stones in the wall: many at the edges, few and small in the middle
    cl = []; crumb = mesh('crumb', *(lambda o: ([tuple(v.co * (1 + .28 * noise.noise(v.co * 2.3))) for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons]))(ball('tmp', (0, 0, 0), 1, None, 10)), earth); bpy.data.objects.remove(bpy.data.objects['tmp'])
    stm = [mat(f'st{i}', srgb(c), .85, noise_amt=.25, noise_scale=3) for i, c in enumerate(('#8C7462', '#A08870', '#6F5C52'))]; stones = []
    for i in range(3):
        o = ball(f'stone{i}', (0, 0, 0), 1, stm[i], 24)
        for v in o.data.vertices: v.co = v.co * (1 + .30 * noise.noise(v.co * 1.1 + Vector((i * 7, 0, 0)))); v.co.z *= .7
        stones.append(o)
    mid = lambda x, y: sstep(40, 130, x) * (1 - sstep(670, 760, x)) * sstep(170, 270, y) * (1 - sstep(760, 830, y))
    for _ in range(2600):
        x, y = rnd.uniform(-10, 810), rnd.uniform(-10, 860)
        if rnd.random() < mid(x, y) * .8 or math.hypot(x - HC[0], y - HC[1]) < 88: continue
        s_ = .012 + .034 * rnd.random() ** 3; p, nn = on(x, y, -.35 * s_); cl.append((p, s_, (rnd.random() * 6, rnd.random() * 6, 0), 0))
    RUG = (396, 918); RX, RY = 1.72, .80
    for _ in range(800):
        p = ground(rnd.uniform(0, 800), 826 + 160 * rnd.random()); c = p - ground(*RUG)
        if (c.x / RX) ** 2 + (c.y / RY) ** 2 < 1.05: continue
        cl.append((p, .007 + .020 * rnd.random() ** 3, (rnd.random() * 6, rnd.random() * 6, 0), 0))
    ALL.extend(scatter('crumbs', [crumb], cl)); sp = []
    for _ in range(150):
        x, y = rnd.uniform(-10, 810), rnd.uniform(-10, 850); m_ = mid(x, y)
        if rnd.random() < m_ * .8 or math.hypot(x - HC[0], y - HC[1]) < 100 or (185 < x < 350 and 60 < y < 215): continue
        p, nn = on(x, y, -.03); sp.append((p, rnd.uniform(.05, .17) * (1 - .55 * m_), nn.to_track_quat('Z', 'Y').to_matrix() @ Matrix.Rotation(rnd.random() * 6, 3, 'Z'), rnd.randrange(3)))
    for _ in range(80):   # along the foot of the wall
        x = rnd.uniform(0, 800); p = ground(x, 838 + rnd.uniform(-14, 10) + 30 * abs(x - 400) / 400); sp.append((p, rnd.uniform(.04, .13), (rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), rnd.random() * 6), rnd.randrange(3)))
    ALL.extend(scatter('stones', stones, sp))

    # ---- the roots of the tree ----
    bark = mat('bark', srgb('#A97A50'), .85); t = bark.node_tree; b = t.nodes['Principled BSDF']; vc = t.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; t.links.new(vc.outputs[0], b.inputs['Base Color']); b.inputs['Specular IOR Level'].default_value = .2; w_ = t.nodes.new('ShaderNodeTexNoise'); w_.inputs['Scale'].default_value = 16; w_.inputs['Detail'].default_value = 6; w_.inputs['Distortion'].default_value = 1.2; bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .4; bp.inputs['Distance'].default_value = .03; co = t.nodes.new('ShaderNodeTexCoord'); t.links.new(co.outputs['Object'], w_.inputs[0]); t.links.new(w_.outputs['Fac'], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    def line(pts, n):                                                                                 # a smooth line through the points
        out = []; P_ = [Vector((*p, 0)) if len(p) == 2 else Vector(p) for p in pts]; P_ = [P_[0] * 2 - P_[1]] + P_ + [P_[-1] * 2 - P_[-2]]
        for k in range(1, len(P_) - 2):
            a, b_, c, d = P_[k - 1:k + 3]
            for i in range(n): u = i / n; out.append(.5 * ((2 * b_) + (c - a) * u + (2 * a - 5 * b_ + 4 * c - d) * u * u + (3 * b_ - a - 3 * c + d) * u ** 3))
        return out + [P_[-2]]
    BK = [srgb(c) for c in ('#452C1E', '#7E5A3E', '#A27A54')]
    def barky(name, runs):                                                                            # tubes whose skin runs in grooves along them
        vs, fs, cc = [], [], []; A_ = 30
        for z, (run, rad) in enumerate(runs):
            L_ = line(run, 3); R_ = [rad[min(len(rad) - 1, i // 3)] + (rad[min(len(rad) - 1, i // 3 + 1)] - rad[min(len(rad) - 1, i // 3)]) * (i % 3) / 3 for i in range(len(L_))]; q0 = len(vs); nn = Vector((0, -1, .2)); l = 0.0
            for i, p in enumerate(L_):
                tn = (L_[min(i + 1, len(L_) - 1)] - L_[max(i - 1, 0)]).normalized(); nn = (nn - tn * nn.dot(tn)).normalized(); bn = tn.cross(nn); l += (p - L_[max(i - 1, 0)]).length
                for k in range(A_):
                    a_ = 6.2832 * k / A_ + l * .5; e = nn * math.cos(a_) + bn * math.sin(a_); aa = 6.2832 * k / A_; c1, s1 = math.cos(aa), math.sin(aa); g = noise.noise(Vector((c1 * 2.6, s1 * 2.6, l * .55 + z * 9 + len(name)))) + .55 * noise.noise(Vector((c1 * 6, s1 * 6, l * 1.1 + z * 5))); kn = max(0, noise.noise(Vector((c1 * .9, s1 * .9, l * 2.2 + z * 3))) - .25)
                    vs.append(tuple(p + e * R_[i] * (1 + .20 * g + .35 * kn))); u = min(1, max(0, .5 + .75 * g + .25 * noise.noise(p * 3))); cc.append(mix(BK[0], BK[1], u * 2) if u < .5 else mix(BK[1], BK[2], u * 2 - 1))
            for i in range(len(L_) - 1):
                for k in range(A_): q = q0 + i * A_; fs.append((q + k, q + (k + 1) % A_, q + A_ + (k + 1) % A_, q + A_ + k))
        ALL.append(painted(name, vs, fs, cc, m=bark))
    def root(name, pts, r0, r1, seed, strands=3, lift=.35):                                           # a few strands that wind about each other along the wall
        L_ = line(pts, 9); n_ = len(L_); runs = []; hs = [on(q.x, q.y) for q in L_]
        for s in range(strands):
            run, rad = [], []; ph = s * 6.283 / strands + seed
            for i, (p, nn) in enumerate(hs):
                u = i / (n_ - 1); r = (r0 + (r1 - r0) * u ** .8); tn = (hs[min(i + 1, n_ - 1)][0] - hs[max(i - 1, 0)][0]).normalized(); sd = nn.cross(tn); a_ = ph + i * .20
                w = .62 * r * (1 if strands > 1 else 0); run.append(p + nn * (r * lift + w * .6 * math.sin(a_)) + sd * (w * math.cos(a_)) + Vector((noise.noise(p * 1.7 + Vector((s, seed, 0))),) * 3) * .05); rad.append(r * (.64 if strands > 1 else 1) * (1 + .16 * noise.noise(Vector((i * .5, s * 5, seed)))))
            runs.append((run, rad))
        barky(name, runs); return hs
    root('r1', [(372, -50), (300, 6), (212, 38), (128, 78), (78, 180), (48, 340), (36, 520), (6, 700), (-30, 860)], .33, .17, 1.0)
    root('r2', [(430, -50), (506, -16), (626, -8), (704, 70), (746, 200), (764, 380), (768, 560), (800, 720), (830, 850)], .32, .17, 2.3)
    root('r3', [(250, 14), (170, 20), (90, 20), (20, 60), (-20, 160)], .20, .10, 3.1, 2); root('r4', [(600, 10), (690, 18), (770, 50), (820, 150)], .20, .10, 4.4, 2)
    root('r5', [(330, -20), (352, 34), (338, 86), (350, 140), (340, 196)], .10, .022, 5.2, 1); root('r6', [(446, -20), (456, 30), (450, 84), (458, 140), (450, 180)], .09, .018, 6.2, 1)
    root('r7', [(100, 130), (140, 180), (150, 260), (138, 340), (146, 420)], .10, .018, 7.7, 1); root('r8', [(716, 130), (680, 200), (676, 290), (690, 370), (682, 440)], .10, .018, 8.1, 1)
    root('r9', [(48, 420), (96, 500), (104, 610), (90, 700)], .09, .016, 9.1, 1); root('r10', [(766, 470), (724, 560), (730, 660), (716, 740)], .09, .016, 3.7, 1); root('r11', [(30, 640), (70, 740), (120, 800), (170, 835)], .13, .05, 2.9, 2); root('r12', [(790, 650), (738, 760), (690, 812), (650, 838)], .12, .05, 1.9, 2)
    runs = []                                                                                         # thin ones hang free from the ceiling
    for _ in range(64):
        x = rnd.choice((rnd.uniform(0, 800), rnd.uniform(170, 630))); y = rnd.uniform(-30, 26) + (30 if x < 150 or x > 650 else 0)
        if abs(x - 400) < 44 or abs(x - HC[0]) < 74 or (180 < x < 355 and rnd.random() < .85): continue
        p, nn = on(x, y, .02); l = rnd.uniform(.25, .95) * (1.3 if x < 170 or x > 630 else 1); r = rnd.uniform(.008, .020); a_, sw = rnd.random() * 6, rnd.uniform(.03, .09); q = [p + Vector((math.sin(a_ + k * .9) * sw * k / 3, math.cos(a_ * 2 + k * .8) * sw * k / 3, -l * k / 7)) for k in range(8)]; runs.append((q, [r * (1 - .8 * k / 7) for k in range(8)]))
        if rnd.random() < .7: k = rnd.randrange(2, 5); g = rnd.choice((-1, 1)); runs.append(([q[k], q[k] + Vector((g * .06, 0, -.07)), q[k] + Vector((g * .10, 0, -.2)), q[k] + Vector((g * .09, .02, -.3))], [r * .6, r * .5, r * .35, r * .15]))
    for _ in range(70):   # and hairs on the wall itself, near the edges
        x, y = rnd.uniform(0, 800), rnd.uniform(20, 800)
        if rnd.random() < mid(x, y) * .85 or math.hypot(x - HC[0], y - HC[1]) < 80: continue
        g = rnd.uniform(-22, 22); q = [on(x + g * k / 5 + rnd.uniform(-4, 4), y + k * rnd.uniform(9, 14), .012)[0] for k in range(6)]; runs.append((q, [.013 * (1 - k / 6.5) for k in range(6)]))
    ALL.append(tubes('hairs', runs, mat('hairm', srgb('#C39A6C'), .9, noise_amt=.3, noise_scale=8), 1))

    # ---- the hatch: a round hole in a wooden ring, daylight and grass behind it, a rope ladder ----
    oak = wood('oak', srgb('#B87B48'), srgb('#7E4C2A'), 'X', .6, .05, 1.2); oakz = wood('oakz', srgb('#B87B48'), srgb('#7E4C2A'), 'Z', .6, .05, 1.2); oaky = wood('oaky', srgb('#B87B48'), srgb('#7E4C2A'), 'Y', .6, .05, 1.2); iron = mat('iron', srgb('#4A4548'), .42, metal=.9, noise_amt=.3, noise_scale=8); brass = mat('brass', srgb('#D79C44'), .28, metal=1.0, noise_amt=.25, noise_scale=7, color2=srgb('#9A6428')); hemp = mat('hemp', srgb('#CDA66C'), .9, noise_amt=.35, noise_scale=40)
    FN = (hn * .35 - T * .65).normalized(); Q = FN.to_track_quat('Z', 'Y'); HM = Q.to_matrix(); up2 = HM @ Vector((0, 1, 0)); si2 = HM @ Vector((1, 0, 0)); hf = hc + FN * .17
    tun = lathe('tunnel', [(HR * 1.03, -.26), (HR * 1.0, .2), (HR * .96, .6), (HR * .94, .85)], earth, 64, hc, T.to_track_quat('Z', 'Y').to_euler()); ALL.append(tun)
    sky = bpy.data.materials.new('sky'); sky.use_nodes = True; t = sky.node_tree; t.nodes.clear(); o_, e_, tc, gr = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeValToRGB'); sx = t.nodes.new('ShaderNodeSeparateXYZ'); gr.color_ramp.elements[0].color = (*srgb('#FFF0C0'), 1); gr.color_ramp.elements[1].color = (*srgb('#5FB4EC'), 1); gr.color_ramp.elements[0].position = .30; gr.color_ramp.elements[1].position = .66
    t.links.new(tc.outputs['Generated'], sx.inputs[0]); t.links.new(sx.outputs[1], gr.inputs[0]); t.links.new(gr.outputs[0], e_.inputs[0]); e_.inputs[1].default_value = 2.1; t.links.new(e_.outputs[0], o_.inputs[0]); sk = lathe('skyd', [(0, 1.7), (1.5, 1.7)], sky, 48, hc, T.to_track_quat('Z', 'Y').to_euler()); ALL.append(sk)
    gm = petal_mat('grass', [srgb('#4E8A34'), srgb('#86BE4C'), srgb('#A8D65E')], .5, .10); bl = blade_mesh('blade', gm, .05, 1.0, .35); TM = T.to_track_quat('Z', 'Y').to_matrix(); gp = []
    for _ in range(210): a_ = rnd.random() * 6.283; e = Vector((math.cos(a_), math.sin(a_), 0)); inn = (-e * rnd.uniform(.5, 1.1) + Vector((0, 0, rnd.uniform(-.2, .7)))).normalized(); gp.append((hc + TM @ (e * HR * .95 + Vector((0, 0, .80))), rnd.uniform(.16, .40), (TM @ inn).to_track_quat('Z', 'Y').to_matrix() @ Matrix.Rotation(rnd.random() * 6, 3, 'Z'), 0))
    ALL.extend(scatter('grassy', [bl], gp))
    NS = 14                                                                                           # the ring: wooden blocks with iron nails
    for k in range(NS):
        a0, a1 = 6.283 * k / NS + .012, 6.283 * (k + 1) / NS - .012; pv = []; r0, r1 = HR * .97, HR * 1.27; M_ = 5
        for z in (-.12, .10):
            for m_ in range(M_ + 1): a_ = a0 + (a1 - a0) * m_ / M_; pv += [(math.cos(a_) * r0, math.sin(a_) * r0, z), (math.cos(a_) * r1, math.sin(a_) * r1, z)]
        n0 = (M_ + 1) * 2; f_ = []
        for m_ in range(M_): q = m_ * 2; f_ += [(q, q + 2, q + 3, q + 1), (n0 + q, n0 + q + 1, n0 + q + 3, n0 + q + 2), (q, n0 + q, n0 + q + 2, q + 2), (q + 1, q + 3, n0 + q + 3, n0 + q + 1)]
        f_ += [(0, 1, n0 + 1, n0), (n0 - 2, n0 * 2 - 2, n0 * 2 - 1, n0 - 1)]; o = mesh(f'blk{k}', pv, f_, wood(f'oakr{k}', *(mix(srgb(c), (0, 0, 0), rnd.uniform(0, .16)) for c in ('#A26A3E', '#6E4226')), 'XYZ'[k % 3], .6), False); bv = o.modifiers.new('b', 'BEVEL'); bv.width = .022; bv.segments = 2; bv.limit_method = 'ANGLE'; o.location = hf; o.rotation_euler = Q.to_euler(); ALL.append(o)
        a_ = 6.283 * (k + .5) / NS; ALL.append(ball(f'nl{k}', hf + HM @ Vector((math.cos(a_) * HR * 1.105, math.sin(a_) * HR * 1.105, .105)), .026, iron, 12))
    # the ladder hangs from the lower side of the ring; its end is pulled up a little
    UP = up2 if up2.z > 0 else -up2; lip = hf - UP * HR * 1.27 + FN * .17; W2 = .30; NR = 3; ST = .335; runs = []; rung = []
    sway = lambda k: Vector((.035 * math.sin(k * .8 + .5), .02 * math.cos(k), 0))
    for sg in (-1, 1):
        q = [hf - UP * HR * .80 - FN * .25 + Vector((sg * W2 * .94, 0, 0)), hf - UP * HR * .96 + FN * .06 + Vector((sg * W2 * .96, 0, 0)), hf - UP * HR * 1.10 + FN * .16 + Vector((sg * W2 * .98, 0, 0))] + [lip + Vector((sg * W2 + .012 * math.sin(k * 2 + sg), 0, .02 - k * ST / 2)) + sway(k / 2) for k in range(NR * 2 + 1)]; q.append(q[-1] + Vector((sg * .04, 0, -.16))); runs.append((q, .024))
        for k in range(NR): c = lip + Vector((sg * W2, 0, .02 - (k + .5) * ST)) + sway(k + .5); runs.append(([c + Vector((math.cos(a_) * .040, math.sin(a_) * .040, (a_ / 6.283 - .75) * .05)) for a_ in [i * .8 for i in range(13)]], .015))     # knots
        for j in range(5): runs.append(([q[-1], q[-1] + Vector((rnd.uniform(-.03, .03), rnd.uniform(-.03, .03), -.05)), q[-1] + Vector((rnd.uniform(-.06, .06), rnd.uniform(-.04, .04), -.11))], [.010, .008, .004]))
    ALL.append(tubes('ropes', runs, hemp, 3))
    for k in range(NR): c = lip + Vector((0, 0, .02 - (k + .5) * ST)) + sway(k + .5); ALL.append(cyl(f'rung{k}', c, .038, W2 * 2 + .18, oak, rot=(0, math.radians(90 + rnd.uniform(-3, 3)), 0), seg=16, bevel=.01))

    # ---- the map: drawn by numbers, pinned to the wall ----
    MW, MH = 512, 384; Y, X = np.mgrid[0:MH, 0:MW].astype(np.float32); Yt = MH - Y                      # Yt counts from the top
    ns = np.zeros((MH, MW), np.float32)
    for k in range(9): a_, f_, ph = rnd.random() * 6.283, .006 * 1.55 ** k, rnd.random() * 6.283; ns += np.sin((X * math.cos(a_) + Y * math.sin(a_)) * f_ * 6.283 / 2 + ph + 1.3 * np.sin(X * f_ * 2 + Y * f_ * 3 + ph)) / 1.35 ** k
    ns = ns / 3; im = np.ones((MH, MW, 3), np.float32) * np.array([.84, .66, .40]); im *= (1 + .045 * ns)[..., None]
    lay = lambda m, c: im.__setitem__(slice(None), im * (1 - np.clip(m, 0, 1)[..., None]) + np.array(c, np.float32) * np.clip(m, 0, 1)[..., None]); seg_ = lambda ax, ay, bx, by: np.hypot(X - ax - (bx - ax) * (tt := np.clip(((X - ax) * (bx - ax) + (Yt - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 + 1e-6), 0, 1)), Yt - ay - (by - ay) * tt); soft = lambda d, r: np.clip((r - d) / 1.6 + .5, 0, 1)
    wood_ = 1 - np.hypot((X - 120) / 118, (Yt - 96) / 74) + .16 * ns; lay(np.clip(wood_ * 9, 0, 1) * .85, (.32, .47, .13)); lay(soft(np.abs(wood_) * 90, 2.6) * .8, (.36, .40, .20))                 # a wood
    lake = 1 - np.hypot((X - 392) / 96, (Yt - 292) / 62) + .2 * ns; lay(np.clip(lake * 9, 0, 1) * .85, (.10, .44, .54)); lay(soft(np.abs(lake) * 80, 2.8) * .8, (.20, .38, .44))                       # a pond
    rv = [(392, 250), (350, 196), (376, 150), (330, 90), (346, -5)]
    for (ax, ay), (bx, by) in zip(rv, rv[1:]): lay(soft(seg_(ax, ay, bx, by), 7) * .85, (.10, .44, .54))
    for x, y in ((70, 90), (108, 66), (150, 84), (96, 122), (142, 126), (180, 106)):                      # firs
        for k in range(3): w = (Yt - (y - 22 + k * 11)) * .8; lay(((np.abs(X - x) < w) & (Yt < y - 4 + k * 11) & (w > 0)).astype(np.float32), (.27, .40, .20))
    for x, y in ((236, 318), (262, 300), (290, 322)):
        for sg in (-1, 1): lay(soft(seg_(x, y - 24, x + sg * 24, y + 14), 3.2) * .9, (.45, .30, .18))      # hills
    way = [(52, 336), (112, 290), (92, 226), (160, 190), (232, 214), (262, 150), (322, 128), (404, 126)]; W_ = line(way, 14); dots = []; acc = 0; last = W_[0]
    for q in W_:
        acc += (q - last).length; last = q
        if acc > 22: dots.append(q); acc = 0
    for q in dots: lay(soft(np.hypot(X - q.x, Yt - q.y), 7.6), (.30, .10, .05))
    for sg in (-1, 1): lay(soft(seg_(446 - 30, 96 - 30 * sg, 446 + 30, 96 + 30 * sg), 12.5), (.66, .0, .0))
    edge = np.minimum(np.minimum(X, MW - X), np.minimum(Y, MH - Y)) + 9 * ns; lay(np.clip(1 - edge / 34, 0, 1) * .55, (.52, .32, .15))
    for x in (MW / 3, MW * 2 / 3): lay(np.clip(1 - np.abs(X - x) / 5, 0, 1) * .28, (.45, .30, .16))
    lay(np.clip(1 - np.abs(Yt - MH / 2) / 5, 0, 1) * .28, (.45, .30, .16)); im = np.clip(im, 0, 1) * np.array([.80, .77, .72])
    img = bpy.data.images.new('map', MW, MH); img.pixels = np.dstack([im, np.ones((MH, MW), np.float32)]).ravel().tolist(); img.pack()
    pap = bpy.data.materials.new('paper'); pap.use_nodes = True; t = pap.node_tree; tx = t.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.extension = 'EXTEND'; b = t.nodes['Principled BSDF']; t.links.new(tx.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .9; b.inputs['Specular IOR Level'].default_value = .2
    MC, MS, MA = (266, 138), (142, 106), math.radians(-5); GX, GY = 36, 27; vs2, fs2, uv = [], [], []
    def mp(u, v, off=.05): x, y = (u - .5) * MS[0], (v - .5) * MS[1]; return on(MC[0] + x * math.cos(MA) - y * math.sin(MA), MC[1] + x * math.sin(MA) + y * math.cos(MA), off)
    c0 = [mp(u, v)[0] for u, v in ((0, 0), (1, 0), (0, 1), (1, 1))]; nm = mp(.5, .5)[1]
    for j in range(GY + 1):
        for i in range(GX + 1):
            u, v = i / GX, j / GY; flat = c0[0].lerp(c0[1], u).lerp(c0[2].lerp(c0[3], u), v); ux = (u * 3) % 1; fold = .055 * (1 - abs(ux * 2 - 1)) + .03 * (1 - abs(((v * 2) % 1) * 2 - 1)); curl = .20 * max(0, u + v - 1.55) ** 1.4 + .05 * max(0, .25 - u - (1 - v)) * 2
            rag = .012 * noise.noise(Vector((u * 14, v * 14, 0))); vs2.append(tuple(flat + nm * (.10 + fold + curl) + (c0[1] - c0[0]) * (rag if i in (0, GX) else 0) + (c0[2] - c0[0]) * (rag if j in (0, GY) else 0))); uv.append((u, 1 - v))
    for j in range(GY):
        for i in range(GX): q = j * (GX + 1) + i; fs2.append((q, q + GX + 1, q + GX + 2, q + 1))
    o = mesh('mapm', vs2, fs2, pap); ul = o.data.uv_layers.new(name='uv')
    for lp in o.data.loops: ul.data[lp.index].uv = uv[lp.vertex_index]
    s_ = o.modifiers.new('s', 'SOLIDIFY'); s_.thickness = .012; ALL.append(o)
    red = mat('red', srgb('#D8342E'), .25, coat=1.0); pin_ = lambda p, nn, m, s=1.0: ALL.extend([ball('pin', p + nn * .07 * s, .048 * s, m, 20), cyl('pinb', p + nn * .02 * s, .030 * s, .05 * s, m, rot=nn.to_track_quat('Z', 'Y').to_euler(), seg=16)])
    for (u, v), m in zip(((.04, .06), (.96, .06), (.05, .94)), (red, brass, brass)): i, j = round(u * GX), round(v * GY); pin_(Vector(vs2[j * (GX + 1) + i]), nm, m)

    # ---- the lantern: iron and brass, hung from a root ----
    LC = S(400, 138, 4.35); s = 1.0; at_ = lambda x, z, y=0.0: LC + Vector((x, y, z)); glass = bpy.data.materials.new('glass'); glass.use_nodes = True; t = glass.node_tree; t.nodes.clear(); o_, a1, a2, tr, em, gs = (t.nodes.new('ShaderNode' + k) for k in ('OutputMaterial', 'AddShader', 'MixShader', 'BsdfTransparent', 'Emission', 'BsdfGlossy')); em.inputs[0].default_value = (1.0, .50, .14, 1); em.inputs[1].default_value = .42; gs.inputs['Roughness'].default_value = .06; gs.inputs[0].default_value = (.3, .3, .3, 1); a2.inputs[0].default_value = .16; t.links.new(tr.outputs[0], a2.inputs[1]); t.links.new(gs.outputs[0], a2.inputs[2]); t.links.new(a2.outputs[0], a1.inputs[0]); t.links.new(em.outputs[0], a1.inputs[1]); t.links.new(a1.outputs[0], o_.inputs[0]); fl = mat('flame', (1, .8, .4), .5, emit=((1.0, .70, .28), 7))
    ALL += [lathe('lb', [(0, -.44), (.25, -.44), (.27, -.41), (.27, -.36), (.23, -.33), (.21, -.27), (.15, -.25), (0, -.25)], brass, 48, LC), lathe('lt', [(0, .46), (.045, .45), (.055, .40), (.10, .385), (.105, .34), (.20, .30), (.235, .245), (.235, .215), (.17, .21), (0, .21)], brass, 48, LC)]
    gl = lathe('lg', [(.14, -.25), (.195, -.15), (.215, -.02), (.195, .11), (.14, .215)], glass, 48, LC); gl.visible_shadow = False; ALL.append(gl)
    cage = [([at_(math.cos(a_) * r_2, z, math.sin(a_) * r_2) for r_2, z in ((.24, -.36), (.262, -.18), (.268, -.02), (.255, .14), (.215, .24))], .011) for a_ in [k * 1.5708 + .6 for k in range(4)]] + [([at_(math.cos(k / 24 * 6.2832) * .268, z, math.sin(k / 24 * 6.2832) * .268) for k in range(27)], .011) for z in (-.02,)]; ca = tubes('cage', cage, iron, 2); ca.visible_shadow = False; ALL.append(ca)
    ALL.append(tubes('bail', [([at_(-.25, .20), at_(-.30, .42), at_(-.16, .66), at_(0, .72), at_(.16, .66), at_(.30, .42), at_(.25, .20)], .014), ([at_(0, .70), at_(.045, .76), at_(.03, .84), at_(-.03, .86)], .018)], iron, 3)); ALL.append(tubes('hang', [([at_(0, .72), at_(.01, 1.1), at_(-.01, 1.6)], .022)], hemp, 3))
    f_ = lathe('fl', [(0, -.20), (.045, -.17), (.066, -.11), (.055, -.03), (.022, .06), (0, .115)], fl, 24, LC); f_.visible_shadow = False; ALL.append(f_)
    def point(name, p, e, col, r): l = bpy.data.lights.new(name, 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; o = link(bpy.data.objects.new(name, l)); o.location = p; return o
    def area_(name, p, to, e, col, size): l = bpy.data.lights.new(name, 'AREA'); l.energy = e; l.color = col; l.size = size; o = link(bpy.data.objects.new(name, l)); o.location = p; o.rotation_euler = (Vector(to) - o.location).to_track_quat('-Z', 'Y').to_euler(); return o
    point('lamp', LC + Vector((0, 0, -.04)), 165, (1.0, .73, .46), .12)

    # ---- small flags on a string ----
    flags = ['#D9503F', '#E9B44C', '#2F8C86', '#F1E2C4', '#7A4A86']; fm = [mat(f'fg{i}', srgb(c), .85, noise_amt=.12, noise_scale=30) for i, c in enumerate(flags)]
    def bunting(name, a, b_, d0, d1, sag, n_, first=0, h=25, w=19):
        q = []
        for i in range(41): u = i / 40; q.append(S(a[0] + (b_[0] - a[0]) * u, a[1] + (b_[1] - a[1]) * u + sag * 4 * u * (1 - u), d0 + (d1 - d0) * u))
        ALL.append(tubes(name, [(q, .011)], hemp, 2))
        for k in range(n_):
            u = (k + .5) / n_; i = u * 40; p = q[int(i)].lerp(q[min(40, int(i) + 1)], i % 1); dr = (q[min(40, int(i) + 1)] - q[int(i)]).normalized(); un = (d0 + (d1 - d0) * u) / W.k; tw = rnd.uniform(-.25, .25); dn = (Vector((0, 0, -1)) + Vector((0, tw, 0))).normalized(); e = dr * (w * un / 2)
            o = mesh(f'{name}{k}', [tuple(p - e), tuple(p + e), tuple(p + e * .5 + dn * h * un * .5 + Vector((0, -.02, 0))), tuple(p + dn * h * un), tuple(p - e * .5 + dn * h * un * .5 + Vector((0, -.02, 0)))], [(0, 4, 3, 2, 1)], fm[(k + first) % 5], False); s_ = o.modifiers.new('s', 'SOLIDIFY'); s_.thickness = .012; ALL.append(o)
    bunting('b1', (118, 196), (392, 176), 4.6, 4.5, 14, 12); bunting('b2', (408, 176), (690, 196), 4.5, 4.6, 14, 12, 2)

    # ---- carrots ----
    cm = mat('carrot', srgb('#F07A22'), .5, sub=.15, coat=.25, noise_amt=.22, noise_scale=3, color2=srgb('#DD5F14')); gc = petal_mat('ctop', [srgb('#3F8A34'), srgb('#79B843')], .3, .02); sc_ = random.Random(3)
    def carrot_(i):
        prof = [(0, 0)]; R_ = .105
        for k in range(1, 23): u = k / 23; r = R_ * (1 - u) ** .62 * min(1, (u / .05) ** .5) * (1 + .035 * math.sin(k * 2.1 + i)); prof.append((r, -.66 * u))
        prof.append((0, -.665)); a = lathe(f'ca{i}', prof, cm, 24); sts, lv = [], []
        for v in a.data.vertices: v.co.x += .05 * math.sin(v.co.z * 4 + i) * .7
        for k in range(5):
            a_ = k * 1.26 + i; sp_ = sc_.uniform(.05, .17); q = [Vector((0, 0, -.01)), Vector((math.cos(a_) * sp_ * .3, math.sin(a_) * sp_ * .3, .11)), Vector((math.cos(a_) * sp_, math.sin(a_) * sp_, .20 + sc_.random() * .08)), Vector((math.cos(a_) * sp_ * 1.7, math.sin(a_) * sp_ * 1.7, .27 + sc_.random() * .08))]; sts.append((q, [.016, .012, .008, .004]))
            for j in range(11): u = .35 + .65 * j / 10; p = q[1].lerp(q[3], u); g = j % 2 * 2 - 1; lv.append((p, sc_.uniform(.05, .08), (sc_.uniform(-.7, .9), g * .5, a_ - 1.57 + g * 1.0), 0))
        return [a, tubes(f'cs{i}', sts, gc, 2)], lv
    # one mesh for a whole carrot, so that a copy is one object
    protos = []
    for i in range(3):
        parts, lv = carrot_(i); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); V, Fc, mi = [], [], []
        for k, o in enumerate(parts): me = o.evaluated_get(dg).to_mesh(); q = len(V); V += [tuple(v.co) for v in me.vertices]; Fc += [tuple(q + j for j in p.vertices) for p in me.polygons]; mi += [k] * len(me.polygons)
        for loc, s, r, _ in lv:
            M_ = Euler(r).to_matrix(); q = len(V)
            for w, l in ((0, 0), (-.30, .35), (-.22, .75), (0, 1), (.22, .75), (.30, .35)): V.append(tuple(loc + M_ @ Vector((w * s, l * s, -.2 * l * l * s))))
            Fc.append(tuple(range(q, q + 6))); mi.append(1)
        for o in parts: bpy.data.objects.remove(o)
        o = mesh(f'carrot{i}', V, Fc, cm); o.data.materials.append(gc); o.data.polygons.foreach_set('material_index', mi); protos.append(o)
    CAR = []                                                                                          # (place of its middle, scale, way its tip points, turn)
    def put_carrot(p, tip, s=1.0): tip = Vector(tip).normalized(); CAR.append((Vector(p) - tip * .30 * s, s, (-tip).to_track_quat('Z', 'Y').to_matrix() @ Matrix.Rotation(rnd.random() * 6, 3, 'Z'), rnd.randrange(3)))

    # ---- the "borrowed" ones: a low rack on the right, a heap on top ----
    def rack(x0, x1, yb, h, dep):
        a, b_ = ground(x0, yb), ground(x1, yb); z0 = min(a.z, b_.z) - .02; y = a.y; w = b_.x - a.x; c = (a.x + b_.x) / 2; bs = []
        for z in (.10, h): bs += [((c, y + dep * (k + .5) / 3, z0 + z), (w, dep / 3 - .02, .055)) for k in range(3)]
        ALL.append(boxes('rackb', bs, oak, .012)); ALL.append(boxes('rackp', [((c + sx_ * (w / 2 - .05), y + dy, z0 + h / 2 + .04), (.10, .10, h + .10)) for sx_ in (-1, 1) for dy in (.03, dep - .03)], oakz, .015)); ALL.append(boxes('rackl', [((c, y - .015, z0 + h + .085), (w + .02, .035, .10)), ((c, y - .015, z0 + .185), (w + .02, .035, .09))], oak, .010))
        return c, y, z0, w
    c, y, z0, w = rack(474, 618, 892, .52, .62)
    for k in range(9): put_carrot((c - w / 2 + .16 + (w - .3) * k / 8, y + .24 + rnd.uniform(-.04, .06), z0 + .24 + .03 * (k % 2)), (rnd.uniform(-.25, .25), -1, rnd.uniform(-.05, .1)), .92)
    for lay_, (nn_, z, spn) in enumerate(((7, .65, .52), (6, .80, .40), (4, .94, .25), (2, 1.07, .10))):
        for k in range(nn_): u = (k / max(1, nn_ - 1) - .5) * 2; put_carrot((c + u * spn * w * .82, y + .28 + rnd.uniform(-.10, .10), z0 + z + rnd.uniform(-.02, .03)), (u * .5 + rnd.uniform(-.7, .7) if lay_ < 3 else rnd.choice((-1, 1)), -rnd.uniform(.6, 1.0), rnd.uniform(-.22, .06)), rnd.uniform(.95, 1.08))
    for x, yy, tip in ((462, 902, (-.9, .25, 0)), (640, 936, (-.45, -.8, 0))): p = ground(x, yy); put_carrot(p + Vector((0, 0, .10)), tip, 1.0)

    # ---- shelves on the sides: seen on a tablet ----
    jar = mat('jar', srgb('#BFE0DA'), .08, trans=.0, alpha=.35, coat=1.0); dark = mat('darkm', srgb('#2E2A34'), .45, coat=.3); teal = mat('teal', srgb('#2F7F7E'), .5, coat=.3)
    def shelf(x0, x1, y, d, back):
        a, b_ = S(x0, y, d), S(x1, y, d); c = (a + b_) / 2; w = b_.x - a.x; ALL.append(boxes('shf', [((c.x, c.y + (k - .5) * .26, c.z), (w, .25, .06)) for k in (0, 1)], oak, .012)); ALL.append(tubes('shr', [([Vector((c.x + sg * w * .33, c.y + dy, c.z + dz)) for dy, dz in ((-.20, -.05), (-.05, -.16), (.10, -.30), (.34, -.40))], .035) for sg in (-1, 1)], oaky, 2)); return c.x, c.y, c.z + .03, w
    c, y, z, w = shelf(668, 800, 330, 5.0, .4)
    for k in range(5): put_carrot((c - w * .30 + w * .15 * k, y, z + .10), (rnd.uniform(-.4, .4), -1, 0), .9)
    for k in range(3): put_carrot((c - w * .16 + w * .15 * k, y, z + .27), (rnd.uniform(-.4, .4), -1, 0), .9)
    c, y, z, w = shelf(672, 806, 500, 4.9, .4)
    for k, (h, r) in enumerate(((.42, .13), (.34, .15))):
        q = Vector((c - w * .28 + k * .38, y, z)); ALL += [lathe(f'jr{k}', [(0, .01), (r, .01), (r * 1.03, .05), (r * 1.03, h * .8), (r * .7, h * .92), (r * .7, h)], jar, 32, q), cyl(f'jc{k}', q + Vector((0, 0, h + .02)), r * .78, .07, brass, seg=28), ball(f'ji{k}', q + Vector((0, 0, h * .34)), (r * .92, r * .92, h * .32), mat(f'jm{k}', srgb(('#E9B44C', '#B5422E')[k]), .8, noise_amt=.4, noise_scale=22), 24)]
    q = Vector((c + w * .26, y, z)); ALL += [tubes('scrl', [([q + Vector((dx - .2, dy, .07 + dz)), q + Vector((dx + .25, dy + .05, .07 + dz))], .065) for dx, dy, dz in ((0, 0, 0), (.02, -.13, 0), (0, -.06, .115))], mat('scr', srgb('#E8CD98'), .85), 5)]
    # left: a peg with a dark hat and a coil of rope, a spyglass on a board
    c, y, z, w = shelf(-6, 126, 440, 4.9, .4); q = Vector((c + .02, y - .02, z)); ALL += [lathe('hat', [(.36, .03), (.34, .015), (.22, .03), (.205, .06), (.19, .22), (.15, .275), (.06, .25), (0, .24)], dark, 48, q), lathe('hatb', [(.212, .055), (.216, .06), (.207, .11), (.200, .112)], red, 48, q)]
    q = Vector((c + w * .36, y, z)); put_carrot((c - w * .34, y, z + .10), (.3, -1, 0), .9)
    p, nn = on(74, 575, .42); ALL += [tubes('coil', [([p + Vector((math.cos(a_) * (.26 + .03 * math.sin(a_ * .37)), -.05 - .02 * math.sin(a_ * .7), math.sin(a_) * (.34 + .03 * math.cos(a_ * .31)) - .3)) for a_ in [k * .35 for k in range(108)]], .026)], hemp, 3), cyl('peg', p + Vector((0, -.06, .04)), .035, .34, oaky, rot=(1.45, 0, 0), seg=16)]

    # ---- the floor: a braided rug and cushions ----
    rc = ground(*RUG) + Vector((0, 0, .035)); bands = ['#B8432F', '#B8432F', '#E9D6AE', '#2E7774', '#2E7774', '#E2A63E', '#2E7774', '#E9D6AE', '#B8432F', '#7E2E2A', '#E2A63E', '#7E2E2A', '#B8432F', '#E9D6AE', '#2E7774', '#2E7774']; bc = sorted(set(bands)); st = []; pr = []
    for i, c_ in enumerate(bc): o = ball(f'stitch{i}', (0, 0, 0), 1, mat(f'wool{i}', srgb(c_), .95, noise_amt=.22, noise_scale=1.6), 14); o.data.transform(Matrix.Diagonal((.66, .34, .30, 1))); o.scale = (1, 1, 1); pr.append(o)
    nb = len(bands); sw_ = RY / (nb + .3)
    for k, c_ in enumerate(bands):
        b0 = RY - (k + .5) * sw_; a0 = RX - (k + .5) * sw_; per = 3.1416 * (3 * (a0 + b0) - ((3 * a0 + b0) * (a0 + 3 * b0)) ** .5); n_ = int(per / (sw_ * .92)); th = 0.0
        for i in range(n_):
            sp_ = math.hypot(a0 * math.sin(th), b0 * math.cos(th)); tg = math.atan2(b0 * math.cos(th), -a0 * math.sin(th)); x, yy = a0 * math.cos(th), b0 * math.sin(th); st.append((rc + Vector((x, yy, .012 * noise.noise(Vector((x * 2, yy * 2, 0))))), sw_ * 1.12, (0, 0, tg + (.62 if k % 2 else -.62)), bc.index(c_))); th += per / n_ / max(sp_, .05)
            if th > 6.283: break
    base = ball('rugb', rc + Vector((0, 0, -.02)), (RX - .01, RY - .01, .022), mat('rugu', srgb('#5A2E26'), 1), 64); ALL.append(base); ALL.extend(scatter('rug', pr, st))
    def cushion(name, p, w, h, rot, cols, pipe, button=None, plaid=False):
        N = 44; vs, fs, cc = [], [], []; e_ = lambda u, v: Vector((u * w * (1 - .10 * (1 - abs(v) ** 2) * abs(u) ** 6 * 1.0), v * w * (1 - .10 * (1 - abs(u) ** 2) * abs(v) ** 6), 0))
        for sg in (1, -1):
            for j in range(N + 1):
                for i in range(N + 1):
                    u, v = i / N * 2 - 1, j / N * 2 - 1; t_ = max(0, (1 - abs(u) ** 2.4) * (1 - abs(v) ** 2.4)) ** .55; d = .32 * math.exp(-(u * u + v * v) / .035) if button else 0; wr = .035 * noise.noise(Vector((u * 2.2, v * 2.2, sg * 3 + w))) + .02 * noise.noise(Vector((u * 5, v * 5, w))); q = e_(u, v); q.z = sg * h * (t_ * (1 - d) + wr * t_ * 3); vs.append(tuple(q)); cc.append(cols[int((u + 1) * 3.5) % len(cols)] if not plaid else mix(cols[int((u + 1) * 3.2) % len(cols)], cols[int((v + 1) * 3.2) % len(cols)], .5))
        for g in (0, 1):
            for j in range(N):
                for i in range(N): q = g * (N + 1) ** 2 + j * (N + 1) + i; fs.append((q, q + 1, q + N + 2, q + N + 1) if g == 0 else (q, q + N + 1, q + N + 2, q + 1))
        o = painted(name, vs, fs, cc, .85); b_ = o.data.materials[0].node_tree.nodes['Principled BSDF']; b_.inputs['Sheen Weight'].default_value = .5; b_.inputs['Sheen Roughness'].default_value = .5; o.location = p; o.rotation_euler = rot; ALL.append(o)
        bd = [e_(*q) for q in [(k / 12 * 2 - 1, -1) for k in range(13)] + [(1, k / 12 * 2 - 1) for k in range(1, 13)] + [(1 - k / 12 * 2, 1) for k in range(1, 13)] + [(-1, 1 - k / 12 * 2) for k in range(1, 13)]]; o = tubes(name + 'p', [(bd, .022)], pipe, 3); o.location = p; o.rotation_euler = rot; ALL.append(o)
        if button: o = ball(name + 'b', (0, 0, 0), (.06, .06, .035), button, 20); M_ = Euler(rot).to_matrix(); o.location = Vector(p) + M_ @ Vector((0, 0, h * .74)); o.rotation_euler = rot; ALL.append(o)
    cream = mat('cream', srgb('#EBD9B4'), .85); must = mat('must', srgb('#E0A33A'), .8)
    p = ground(234, 868); cushion('c1', p + Vector((0, .10, .40)), .50, .17, (math.radians(66), math.radians(4), math.radians(14)), [srgb('#2B7774')], must, must)
    p = ground(318, 872); cushion('c2', p + Vector((0, .12, .34)), .42, .15, (math.radians(60), math.radians(-9), math.radians(-12)), [srgb('#A83A2C'), srgb('#A83A2C'), srgb('#E9D2A0')], cream)
    p = ground(206, 922); cushion('c3', p + Vector((0, 0, .16)), .48, .17, (math.radians(4), math.radians(3), math.radians(34)), [srgb('#DB9C34')], mat('plum', srgb('#6B3A5E'), .8), mat('plum2', srgb('#6B3A5E'), .7))
    # a torch left on, and field glasses
    p = ground(452, 948) + Vector((0, 0, .15)); d_ = Vector((-.90, -.02, -.05)).normalized(); QT = d_.to_track_quat('Z', 'Y').to_euler(); K = 1.25; ALL += [lathe('tor', [(0, -.32), (.062, -.32), (.066, -.30), (.066, .10), (.11, .20), (.118, .30), (.105, .305), (.100, .285)], mat('torm', srgb('#33303C'), .35, coat=.5), 32, p, QT, K), lathe('torl', [(.103, .287), (0, .287)], mat('lens', (1, .9, .6), .3, emit=((1.0, .82, .45), 5)), 32, p, QT, K), lathe('tor2', [(.070, -.24), (.074, -.23), (.074, -.17), (.070, -.16)], brass, 32, p, QT, K), lathe('tor3', [(.114, .235), (.125, .24), (.125, .305), (.104, .312)], brass, 32, p, QT, K)]
    l = bpy.data.lights.new('beam', 'SPOT'); l.energy = 26; l.color = (1.0, .84, .52); l.spot_size = math.radians(58); l.spot_blend = .8; l.shadow_soft_size = .08; o = link(bpy.data.objects.new('beam', l)); o.location = p + d_ * .42 + Vector((0, 0, .04)); o.rotation_euler = (d_ + Vector((0, .12, -.10))).to_track_quat('-Z', 'Y').to_euler()
    p = ground(556, 942) + Vector((0, 0, .15)); lensb = mat('lensb', srgb('#3E7FA8'), .05, metal=.6, coat=1.0); gum = mat('gum', srgb('#2F4A3C'), .55, noise_amt=.25, noise_scale=30); E = Euler((math.radians(97), 0, math.radians(20))); M_ = E.to_matrix()
    for sg in (-1, 1):
        q = p + M_ @ Vector((sg * .155, 0, 0)); ALL += [lathe(f'fg{sg}', [(0, -.26), (.075, -.26), (.082, -.22), (.075, -.13), (.095, -.06), (.135, .02), (.135, .24), (.122, .25), (.116, .22)], gum, 36, q, E), lathe(f'fgr{sg}', [(.136, .19), (.142, .195), (.142, .245), (.120, .262), (.114, .23)], brass, 36, q, E), lathe(f'fgl{sg}', [(.118, .222), (.06, .236), (0, .24)], lensb, 36, q, E)]
    ALL += [lathe('fgb', [(0, -.12), (.045, -.12), (.045, .12), (0, .12)], brass, 24, p, E), box('fgc', p + M_ @ Vector((0, 0, -.02)), (.26, .05, .16), gum, E, .015)]
    ALL.extend(scatter('carrots', protos, CAR))

    # ---- light ----
    area_('day', hc + T * 1.5, hc - T * 2, 24, (.74, .88, 1.0), .7)
    area_('soft', (-1.0, -5.6, 5.0), (0, 0, 1.6), 88, (1.0, .80, .62), 4.0); point('low', F(400, 800) + Vector((0, -2.6, 1.7)), 64, (1.0, .78, .56), .6)
    sc.cycles.samples = SPP; os.makedirs(OUT, exist_ok=True); sc.render.filepath = f'{OUT}/raw.png'; bpy.ops.render.render(write_still=True); finish(OUT)

# the last touch: a glow about the lamp and the daylight, the middle a little calmer, one opaque WebP
def finish(OUT, quality=84):
    im = bpy.data.images.load(f'{OUT}/raw.png'); w, h = im.size; a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1, :, :3].copy(); y, x = np.mgrid[0:h, 0:w].astype(np.float32); x, y = x / w * 800, y / h * 980
    def blur(c, r):
        r = max(1, int(r * w / 800))
        for _ in range(3):
            for ax in (0, 1): p = np.pad(c, [(r + 1, r) if k == ax else (0, 0) for k in range(3)], mode='edge'); s = np.cumsum(p, axis=ax); n = c.shape[ax]; c = (np.take(s, np.arange(2 * r + 1, 2 * r + 1 + n), ax) - np.take(s, np.arange(n), ax)) / (2 * r + 1)
        return c
    hot = np.clip(a - .72, 0, 1) ** 1.2; g = blur(hot, 9) * .9 + blur(hot, 30) * 1.2; a = 1 - (1 - a) * (1 - np.clip(g * np.array([1.0, .82, .58]), 0, .8))
    ss = lambda lo, hi, k: (lambda q: q * q * (3 - 2 * q))(np.clip((k - lo) / (hi - lo), 0, 1)); calm = ss(60, 190, x) * (1 - ss(610, 740, x)) * ss(205, 290, y) * (1 - ss(520, 760, y)); a = a * (1 - .20 * calm[..., None])
    v = np.clip((y - 120) / 780, 0, 1); cx, hw_ = 541 - 90 * v, 40 + 120 * v; sh = np.clip(1.25 - np.abs(x - cx) / hw_, 0, 1); sh = sh * sh * (3 - 2 * sh) * np.clip((y - 60) / 90, 0, 1) * (1 - v) ** .8 * .10; a = 1 - (1 - a) * (1 - sh[..., None] * np.array([.80, .95, 1.0]))
    o = bpy.data.images.new('hideout', w, h, alpha=False); o.pixels = np.dstack([np.clip(a, 0, 1), np.ones((h, w), np.float32)])[::-1].ravel().tolist(); o.filepath_raw = f'{OUT}/hideout.webp'; o.file_format = 'WEBP'; o.save(quality=quality)
    m = a[int(h * .24):int(h * .80), int(w * .22):int(w * .78)]; print('Time: the middle is', m.mean((0, 1)).round(3), 'brightest', np.percentile(m.mean(2), 99).round(3), 'KB', os.path.getsize(f'{OUT}/hideout.webp') // 1024); json.dump({'hideout': [w, h]}, open(f'{OUT}/places.json', 'w'))
if __name__ == '__main__': main()
