# The animals of the games: friends to rescue (sitting, round, facing us), the hedgehog that flies through Ninja Chop, the carrot thieves.
#   run.sh games_new.py <out dir> <names or groups: friends, hogs, thieves> [scale 3] [samples 64]
# One unit is about half an animal: x to the right, y away from us, z up, everybody between z -1 and 1. A friend is cut to its edges;
# those that take each other's place (the hogs, the thieves) share one canvas, so that a change of the picture doesn't move them (CANVAS).
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
argv = sys.argv[sys.argv.index('--') + 1:]; OUT, WHAT = argv[0], argv[1] if len(argv) > 1 else 'friends'; SCALE, SAMPLES = float(argv[2]) if len(argv) > 2 else 3.0, int(argv[3]) if len(argv) > 3 else 64
TODO = WHAT; sys.argv = ['x', '--', OUT, 'none', str(SCALE), str(SAMPLES)]   # the picture's side of the work, the light and the shapes are those of games.py and icons.py
src = open(f'{HERE}/games.py').read().split('# ================= pads')[0]; exec(compile(src, 'games', 'exec'))
src = open(f'{HERE}/icons.py').read(); i = src.index('PINK, ROSE'); exec(compile(src[i:src.index('@icon', i)], 'icons', 'exec'))   # the icons' colours and their carrot
for g in ('friends', 'hogs', 'thieves'): GROUPS[g] = []
CANVAS = {'hogs': (2.40, 2.40, 0, .02, 90), 'thieves': (2.94, 2.80, 0, .40, 75)}   # width, height, the middle (x, z) of the picture in units, pixels a unit
SC.view_settings.exposure = .46
FAN = area('face', (-.6, -7, 2.2), (0, 0, 0), 4.0, 150, (1, .96, .92)); aim(FAN, (0, 0, .1)); KEEP.add(FAN)   # their faces are turned to us: a little more light from here
def shot(name):
    g = next(g for g in GROUPS if name in GROUPS[g]); w, h, cx, cz, PXU = CANVAS.get(g, (3.4, 3.4, 0, .1, 75)); look(MADE[name]['el'], w, h, cx, cz)
    SC.render.resolution_x, SC.render.resolution_y = int(round(w * PXU * SS)), int(round(h * PXU * SS)); a = fit(grab(name), int(round(w * PXU)), int(round(h * PXU)))
    c = a[..., :3]; l = (c @ np.array([.213, .715, .072], np.float32))[..., None]; a[..., :3] = np.clip((l + (c - l) * 1.10) * MADE[name].get('gain', 1.04), 0, a[..., 3:])   # a little juicier, as the icons are
    ys, xs = np.where(a[..., 3] > .03); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; print('Time: size', name, x1 - x0, y1 - y0, 'at', x0, y0, 'of', a.shape[1], a.shape[0])
    if min(x0, y0) <= 0 or x1 >= a.shape[1] or y1 >= a.shape[0]: print('Error: cut off', name)
    write(name, a if g in CANVAS else a[y0:y1, x0:x1], 87)

# ---- fur, eyes, mouths ----
def hue(h): return srgb(h) if isinstance(h, str) else h
def coat(o, col, l=3.0, n=3200, kids=46, comb=(0, .12, -.6), ln=None, clump=.10, rough=.015, seed=1, thick=.8, down=False):   # col(co, e): e how far the skin turns away from us; ln(co): the hair's length 0..1
    me = o.data; cs = [col(v.co, 1 - max(0, -v.normal.y)) for v in me.vertices]; a = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    for i, k in enumerate(me.loops): a.data[i].color = (*[max(0, min(1, x)) for x in cs[k.vertex_index]], 1)
    me.color_attributes.active_color = a; me.color_attributes.render_color_index = 0
    if ln: weigh(o, 'len', lambda co, nn: ln(co))
    if down: DOWN(o)
    fur(o, length=l, count=n, kids=kids, comb=comb, clump=clump, rough=rough, len_group='len' if ln else None, seed=seed, thick=thick); return o
def DOWN(o, glow_=.10):   # hair with a plain skin: yellow stays yellow in the shade (the real hair's light turns it green)
    m = bpy.data.materials.new('down'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; t.links.new(a.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .6; b.inputs['Sheen Weight'].default_value = .25
    t.links.new(a.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = glow_; o.data.materials.clear(); o.data.materials.append(skin_mat(o.name)); o.data.materials.append(m)
def body(name, balls, res=.028, it=5): o = blob(name, balls, res); smooth(o, it); return o
def baked(o): bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def el(co, x, z, a, b): return hypot((co.x - x) / a, (co.z - z) / b)
def at(o, x, z, up=0.0):   # the point of a thing that we see at (x, z), and its normal
    h, p, n, _ = o.ray_cast(Vector((x, -6, z)), Vector((0, 1, 0)))
    if not h: return at(o, x * .95, z * .95 + .01, up)
    return p + n * up, n
def frame_(n, face=1.0):   # the axes of something that lies on the skin: right, up, out
    q = (n + Vector((0, -face, 0))).normalized(); r = Vector((0, 0, 1)).cross(q).normalized(); return r, q.cross(r), q
BLACK_ = dict(rough=.22, coat=0, sub=0, emit=None)
def bead(o, x, z, r=.13, look=(0, 0), tall=1.12, glint=1.0):   # a big dark eye with two lights in it
    p, n = at(o, x, z); R_, U_, Q = frame_(n, 1.2); m = M('#170C12', **BLACK_); m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .25
    e = ball('eye', p - Q * r * .18, (r, r * tall, r * .55), m, 40); e.rotation_euler = Q.to_track_quat('Z', 'Y').to_euler(); c = p - Q * r * .18
    for a, b, g in ((-.30, .36, .32), (.34, -.38, .15)): k = ball('hl', c + R_ * a * r + U_ * b * r * tall + Q * r * .55 * (1 - a * a - b * b) ** .5, (r * g, r * g * 1.05, r * .10), glow('#FFFFFF', 1.7 * glint), 16); k.rotation_euler = e.rotation_euler
    return e
def shut_eye(o, x, z, r=.13, up=1, c='#3A2030', w=.028, hang=0):   # up 1: laughing, -1: asleep
    return pipe('shut', [at(o, x + r * t, z + up * r * .75 * (1 - t * t) - up * r * .3 - hang * r * t * (1 if x > 0 else -1), .035)[0] for t in (-1, -.6, -.2, .2, .6, 1)], [w * .6, w, w * 1.15, w * 1.15, w, w * .6], M(c, .4, .2, 0, emit=None), 5)
def white_eye(o, x, z, r=.17, look=(0, 0), pupil=.5, tall=1.1, up=0.0, lid=None, lidc='#2A2536', turn=1.6):   # lid: (how much is shut 0..2, tilt)
    p, n = at(o, x, z); R_, U_, Q = frame_(n, turn); c = p + Q * (up - r * .10); d = r * .50; q = Q.to_track_quat('Z', 'Y').to_euler(); e = ball('ew', c, (r, r * tall, d), M('#FFFFFF', .25, .4, 0, emit=(srgb('#FFFFFF'), .28)), 40); e.rotation_euler = q
    on_ = lambda a, b, k=1.0: c + R_ * a * r + U_ * b * r * tall + Q * d * max(0, 1 - a * a - b * b) ** .5 * k
    a, b = look; k = ball('pu', on_(a, b, .86), (r * pupil, r * pupil * 1.08, d * .30), M('#170C12', **BLACK_), 32); k.rotation_euler = (Vector((0, 0, 0)) + Q + R_ * a * .55 + U_ * b * .5).to_track_quat('Z', 'Y').to_euler()
    h = ball('hl', on_(a - pupil * .3, b + pupil * .36) + Q * d * .22, (r * pupil * .34, r * pupil * .36, d * .10), glow('#FFFFFF', 1.8), 14); h.rotation_euler = q
    if lid:
        cut, tilt = lid; NT, NF = 14, 40; vs = []; T = math.acos(max(-1, min(1, 1 - cut))); t_ = rad(tilt)
        for i in range(NT + 1):
            for j in range(NF): th = T * i / NT; f = 2 * pi * j / NF; X, Y, Z = sin(th) * cos(f), cos(th), sin(th) * sin(f); X, Y = X * cos(t_) - Y * sin(t_), X * sin(t_) + Y * cos(t_); vs.append(c + R_ * X * r * 1.08 + U_ * Y * r * tall * 1.08 + Q * Z * d * 1.16)
        l = mesh('lid', vs, [(i * NF + j, i * NF + (j + 1) % NF, (i + 1) * NF + (j + 1) % NF, (i + 1) * NF + j) for i in range(NT) for j in range(NF)], M(lidc, .85, 0, 0, emit=None)); s = l.modifiers.new('s', 'SOLIDIFY'); s.thickness = .02; s.offset = 1
    return e
def laid(o, outline, m, up, N=8):   # a flat shape laid on the face: (x, upper z, lower z) from left to right
    vs = [at(o, x, a + (b - a) * j / N, up + .012 * sin(pi * j / N))[0] for x, a, b in outline for j in range(N + 1)]; return mesh('laid', vs, [(k, k + 1, k + N + 2, k + N + 1) for i in range(len(outline) - 1) for j in range(N) for k in [i * (N + 1) + j]], m)
def smile(o, z, w=.13, d=.13, x=0, up=.03, teeth=False, c='#7C2436', line='#5A3038'):   # an open, happy mouth
    T = [i / 14 * 2 - 1 for i in range(15)]; top = lambda t: z + .22 * w * t * t; low = lambda t: top(t) - d * max(0, 1 - abs(t) ** 2.6) ** .62; mo = M(c, .5, 0, 0, emit=None)
    laid(o, [(x + t * w, top(t), low(t)) for t in T], mo, up); laid(o, [(x + t * w * .66, min(top(t * .66) - .02, low(0) + d * .42 - .05 * t * t * d), low(t * .66) + .008) for t in T], M('#FF7F95', .35, .4, .1), up + .012)
    if teeth: laid(o, [(x + t * w * .34, top(0) - .002, top(0) - d * .42) for t in (-1, -.5, 0, .5, 1)], M('#FFFFFF', .3, .3, .1), up + .02)
    pipe('rim', [at(o, x + t * w * 1.06, top(t), up + .01)[0] for t in T], [.009 + .008 * (1 - abs(t)) for t in T], M(line, .5, .2, 0, emit=None), 2)
def lips(o, z, w=.10, d=.05, c='#5A3038', up=.03, r=.013):   # two little arcs under the nose
    for s in (-1, 1): pipe('lip', [at(o, 0, z + d * .9, up)[0], at(o, 0, z, up)[0], at(o, s * w * .45, z - d * .55, up)[0], at(o, s * w, z + d * .1, up)[0]], [r, r, r, r * .6], M(c, .5, .2, 0, emit=None), 5)
def whiskers(o, z, x=.16, l=.42, c='#FFFFFF', r=.0065):
    for s in (-1, 1): strands('wh', [[tuple(at(o, s * x, z + k * .045, .02)[0] + Vector((s * l * t, -.10 * t + .06 * t * t, k * .10 * t - .05 * t * t))) for t in (0, .33, .66, 1)] for k in (-1, 0, 1)], r, glow(c, .5), .3)
def ear(name, loc, tilt, lean, L, wide, col, inner, side, hollow=.5, l=2.2, n=900, kids=34, seed=1, dens=1, thick=.05, comb=None):   # a hollow leaf: wide(u) half its width, u from the root to the tip; tilt outwards, lean forward (degrees)
    NU, NV, vs, fs, uv = 22, 12, [], [], []
    for i in range(NU + 1):
        u = i / NU; w = max(.012, wide(u))
        for j in range(NV + 1): v = j / NV * 2 - 1; vs.append((v * w, -hollow * w * v * v, L * u)); uv.append((v, u))
    fs = [(a, a + 1, a + NV + 2, a + NV + 1) for i in range(NU) for j in range(NV) for a in [i * (NV + 1) + j]]; o = mesh(name, vs, fs); g = o.data.attributes.new('uv0', 'FLOAT_VECTOR', 'POINT')
    for i, (v, u) in enumerate(uv): g.data[i].vector = (v, u, 0)
    s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = thick; s.offset = 0; b = o.modifiers.new('s', 'SUBSURF'); b.levels = b.render_levels = 1; apply(o); UV = [tuple(d.vector)[:2] for d in o.data.attributes['uv0'].data]
    front = [v.normal.y < 0 for v in o.data.vertices]; o.rotation_euler = (rad(lean), rad(side * tilt), 0); o.location = loc; baked(o); IN = {}
    for v, (vv, u), f in zip(o.data.vertices, UV, front): IN[v.index] = (sstep(.72, .40, abs(vv)) * sstep(.06, .22, u) * sstep(.97, .82, u) * f, u)
    look_ = {tuple(v.co): IN[v.index] for v in o.data.vertices}
    d = Vector((side * sin(rad(tilt)), 0, cos(rad(tilt))))
    return coat(o, lambda co, e: mix(col(co, e), hue(inner), look_[tuple(co)][0] * .92), l, n, kids, comb or tuple(d * .9), lambda co: 1 - .82 * look_[tuple(co)][0], seed=seed)
def band(o, zf, hf, m, up=.03, N=96, axis=(0, 0), z=None):   # a strip of cloth round a head: zf(angle) its middle, hf(angle) half its width; the angle is 0 in front, 90 on our right
    vs, K = [], 8
    for i in range(N):
        a = 2 * pi * i / N; d = Vector((sin(a), -cos(a), 0))
        for j in range(K + 1):
            zz = zf(a) + hf(a) * (j / K * 2 - 1); c = Vector((axis[0], axis[1], zz)); h, p, n, _ = o.ray_cast(c + d * 4, -d); p = p if h else c + d * .3; vs.append(p + (n if h else d) * up * (1 if 0 < j < K else .55))
    b = mesh('band', vs, [(i * (K + 1) + j, ((i + 1) % N) * (K + 1) + j, ((i + 1) % N) * (K + 1) + j + 1, i * (K + 1) + j + 1) for i in range(N) for j in range(K)], m); s = b.modifiers.new('s', 'SOLIDIFY'); s.thickness = .05; s.offset = 0; s = b.modifiers.new('b', 'SUBSURF'); s.levels = s.render_levels = 1; return b
def ribbon(pts, w, m, n=8, turn=(0, 0, 1), notch=.10):   # the loose end of a knot: along the points, w(t) half its width, with a swallow's tail
    p = [Vector(q) for q in spline(pts, n)]; N = len(p) - 1; K = 4; vs = []
    for i, q in enumerate(p):
        t = i / N; T = (p[min(N, i + 1)] - p[max(0, i - 1)]).normalized(); S = T.cross(Vector((0, -1, 0))).normalized() * w(t)
        for j in range(K + 1): v = j / K * 2 - 1; vs.append(q + S * v + Vector((0, .03 * sin(t * 7) * v, 0)) + (T * notch * (abs(v) - .5) if i == N else Vector()))
    b = mesh('rib', vs, [(i * (K + 1) + j, i * (K + 1) + j + 1, (i + 1) * (K + 1) + j + 1, (i + 1) * (K + 1) + j) for i in range(N) for j in range(K)], m); s = b.modifiers.new('s', 'SOLIDIFY'); s.thickness = .035; s.offset = 0; s = b.modifiers.new('b', 'SUBSURF'); s.levels = s.render_levels = 1; return b

# ================= friends =================
@thing('friends', 8, gain=1.03)
def fr_bunny():   # white, its ears up
    W_, D, P_ = srgb('#FFFEFC'), srgb('#B9AFCB'), srgb('#F7A0AE'); base = lambda co, e: mix(W_, D, sstep(.30, .95, e) * .9)
    h = body('head', [((0, 0, .16), (.60, .52, .47)), ((-.33, -.10, -.02), (.29, .28, .24)), ((.33, -.10, -.02), (.29, .28, .24)), ((0, -.42, -.05), (.20, .16, .13))]); E = ((-.27, .15), (.27, .15))
    coat(h, lambda co, e: mix(base(co, e), P_, .55 * max(sstep(1.1, .3, el(co, s * .44, -.06, .13, .09)) for s in (-1, 1)) * (co.y < 0)), 2.8, 3400, 46, (0, .15, -.4), lambda co: (.35 + .65 * sstep(.8, 1.6, min(el(co, x, z, .15, .16) for x, z in E))) * (.3 + .7 * sstep(.8, 1.7, el(co, 0, -.08, .22, .14))) if co.y < 0 else 1)
    b = body('body', [((0, .06, -.54), (.50, .44, .36)), ((-.32, -.05, -.64), (.26, .33, .25)), ((.32, -.05, -.64), (.26, .33, .25))]); coat(b, base, 3.2, 2600, 46, (0, .05, -.8), seed=5)
    for s in (-1, 1):
        coat(body(f'foot{s}', [((s * .32, -.44, -.81), (.16, .22, .10)), ((s * .32 - .09, -.60, -.805), (.07, .09, .08)), ((s * .32 + .09, -.60, -.805), (.07, .09, .08)), ((s * .32, -.63, -.80), (.07, .09, .085))], .024, 3), base, 1.7, 700, 34, (0, -.5, -.2), seed=8)
        coat(body(f'paw{s}', [((s * .19, -.38, -.42), (.09, .11, .11)), ((s * .12, -.50, -.50), (.095, .10, .085))], .024, 3), base, 1.7, 500, 34, (0, -.2, -.8), seed=9)
        ear(f'ear{s}', (s * .24, .06, .50), 17, 6, .60, lambda u: .085 + .135 * max(0, sin(pi * min(1, .16 + u * .80))) ** .8 * (1 if u < .86 else max(.0, 1 - ((u - .86) / .14) ** 2) ** .5), base, '#F9A8B4', s, seed=11 + s); bead(h, s * .27, .15, .145)
    p, n = at(h, 0, -.02); ball('nose', p + Vector((0, -.03, 0)), (.066, .045, .048), M('#F27C93', .25, .8)); smile(h, -.10, .10, .11, teeth=True)
@thing('friends', 8)
def fr_kitten():   # a grey tabby with white socks
    A, D, S_, W_, P_ = srgb('#9FA9BF'), srgb('#646C86'), srgb('#535A73'), srgb('#FFFDFA'), srgb('#F7A0AE'); E = ((-.27, .10), (.27, .10))
    h = body('head', [((0, 0, .10), (.64, .52, .47)), ((-.36, -.10, -.06), (.28, .27, .23)), ((.36, -.10, -.06), (.28, .27, .23)), ((-.09, -.44, -.10), (.13, .13, .11)), ((.09, -.44, -.10), (.13, .13, .11))])
    def hc(co, e):
        c = mix(A, D, sstep(.45, 1, e) * .7); n = noise.noise(co * 4) * .10
        if co.y < .25:
            for x, w in ((0, .055), (-.17, .045), (.17, .045)): c = mix(c, S_, sstep(1.25, .8, abs(co.x - x * (1 + co.z)) / w + n) * sstep(.30, .38, co.z + abs(x) * .2))
            for z in (.02, -.13): c = mix(c, S_, sstep(1.2, .8, abs(co.z - z + (abs(co.x) - .5) * .25) / .035 + n) * sstep(.46, .54, abs(co.x)))
            c = mix(c, W_, sstep(1.2, .85, el(co, 0, -.14, .25, .17) + n)); c = mix(c, W_, sstep(1.1, .5, el(co, 0, .06, .06, .22))); c = mix(c, P_, .5 * max(sstep(1.1, .3, el(co, s * .42, -.10, .12, .08)) for s in (-1, 1)))
        return c
    coat(h, hc, 2.6, 3600, 46, (0, .15, -.4), lambda co: (.35 + .65 * sstep(.8, 1.6, min(el(co, x, z, .16, .17) for x, z in E))) * (.3 + .7 * sstep(.8, 1.7, el(co, 0, -.12, .24, .16))) if co.y < 0 else 1)
    b = body('body', [((0, .06, -.52), (.52, .46, .38)), ((-.35, -.03, -.64), (.26, .34, .24)), ((.35, -.03, -.64), (.26, .34, .24))]); n_ = lambda co: noise.noise(co * 4) * .12
    coat(b, lambda co, e: mix(mix(mix(A, D, sstep(.45, 1, e) * .7), S_, max(sstep(1.2, .7, abs(co.z - z + .06 * abs(co.x)) / .035 + n_(co)) for z in (-.38, -.54, -.70)) * sstep(.30, .42, abs(co.x))), W_, sstep(1.15, .8, el(co, 0, -.50, .25, .34) + n_(co)) * (co.y < 0)), 3, 2600, 46, (0, .05, -.8), seed=5)
    sock = lambda co, e: mix(W_, srgb('#B7B4CC'), sstep(.5, 1, e) * .6)
    for s in (-1, 1):
        coat(body(f'foot{s}', [((s * .35, -.42, -.81), (.15, .20, .10)), ((s * .35 - .08, -.56, -.80), (.07, .08, .08)), ((s * .35 + .08, -.56, -.80), (.07, .08, .08)), ((s * .35, -.58, -.795), (.07, .08, .085))], .024, 3), sock, 1.6, 700, 34, (0, -.5, -.2), seed=8)
        coat(body(f'paw{s}', [((s * .125, -.40, -.56), (.105, .12, .20)), ((s * .125, -.48, -.79), (.12, .14, .095))], .024, 3), sock, 1.6, 600, 34, (0, -.2, -.8), seed=9)
        ear(f'ear{s}', (s * .37, .04, .37), 21, 4, .46, lambda u: .235 * (1 - u) ** .80 * (1 + .25 * u) + .012, lambda co, e: mix(A, D, .35), '#F9A8B4', s, .45, 1.9, seed=11 + s); bead(h, s * .27, .10, .15)
    coat(body('tail', [(Vector(q), (.105,) * 3) for q in spline([(.35, .25, -.76), (.66, .10, -.74), (.80, -.05, -.52), (.72, -.10, -.26), (.80, -.08, -.10)], 6)], .026, 3), lambda co, e: mix(mix(A, D, sstep(.4, 1, e) * .5), S_, max(sstep(1.2, .7, abs(co.z - z) / .045) for z in (-.02, -.24, -.44, -.62))), 2.6, 900, 40, (.1, 0, .6), seed=14)
    p, n = at(h, 0, -.035); ball('nose', p + Vector((0, -.03, 0)), (.058, .04, .040), M('#F0788F', .25, .8)); lips(h, -.125, .13, .06); smile(h, -.155, .062, .085, up=.034); whiskers(h, -.11, .20, .40)
@thing('friends', 8)
def fr_mouse():   # sandy, with ears like two plates and a long pink tail
    A, D, W_, P_ = srgb('#E3B27C'), srgb('#A8703F'), srgb('#FFF8EC'), srgb('#F59AA6'); base = lambda co, e: mix(A, D, sstep(.45, 1, e) * .75); E = ((-.23, .06), (.23, .06))
    h = body('head', [((0, .02, .06), (.54, .50, .45)), ((-.27, -.12, -.10), (.26, .26, .22)), ((.27, -.12, -.10), (.26, .26, .22)), ((0, -.40, -.09), (.20, .22, .15)), ((0, -.58, -.075), (.12, .12, .10))])
    coat(h, lambda co, e: mix(mix(base(co, e), W_, sstep(1.2, .8, el(co, 0, -.20, .32, .16) + noise.noise(co * 4) * .1) * (co.y < 0)), P_, .55 * max(sstep(1.1, .3, el(co, s * .40, -.10, .13, .09)) for s in (-1, 1)) * (co.y < 0)), 2.4, 3200, 46, (0, .15, -.4), lambda co: (.35 + .65 * sstep(.8, 1.6, min(el(co, x, z, .15, .16) for x, z in E))) * (.3 + .7 * sstep(.8, 1.7, el(co, 0, -.09, .22, .15))) if co.y < 0 else 1)
    b = body('body', [((0, .06, -.54), (.50, .44, .37)), ((-.33, -.04, -.66), (.25, .32, .23)), ((.33, -.04, -.66), (.25, .32, .23))]); coat(b, lambda co, e: mix(base(co, e), W_, sstep(1.15, .8, el(co, 0, -.58, .30, .32) + noise.noise(co * 4) * .1) * (co.y < 0)), 2.6, 2400, 46, (0, .05, -.8), seed=5); pk = M('#F7A7B0', .5, .15, .25)
    for s in (-1, 1):
        body(f'foot{s}', [((s * .33, -.42, -.84), (.13, .20, .075))] + [((s * .33 + k * .075, -.60, -.845), (.045, .085, .045)) for k in (-1, 0, 1)], .02, 2).data.materials.append(pk)
        coat(body(f'arm{s}', [((s * .24, -.36, -.42), (.09, .10, .12)), ((s * .15, -.47, -.48), (.08, .09, .08))], .022, 3), base, 1.6, 400, 30, (0, -.2, -.6), seed=9); body(f'hand{s}', [((s * .085, -.54, -.49), (.070, .06, .065))] + [((s * .05, -.59, -.49 + k * .042), (.045, .030, .026)) for k in (-1, 0, 1)], .016, 2).data.materials.append(pk)
        ear(f'ear{s}', (s * .33, .10, .26), 42, 2, .66, lambda u: .33 * max(0, 1 - (2 * min(1, .12 + u * .88) - 1) ** 2) ** .5, lambda co, e: mix(A, D, .25), '#F9A5B2', s, .35, 1.7, 1000, seed=11 + s); bead(h, s * .23, .07, .135)
    pipe('tail', [(.30, .30, -.80), (.70, .12, -.82), (.90, -.10, -.66), (.80, -.16, -.40), (.92, -.14, -.18)], [.060, .054, .046, .038, .022], pk, 8)
    p, n = at(h, 0, -.035); ball('nose', p + Vector((0, -.03, .01)), (.075, .055, .058), M('#F27C93', .25, .8)); smile(h, -.165, .10, .10, teeth=True, up=.028); whiskers(h, -.10, .15, .44)

def quills(c, r, n, keep, L=.30, w=.045, cs=('#4A2C20', '#8A5A3A', '#C99A66', '#FFF0CF'), lean=(0, .22, .10), sd=3, jit=.14):   # fat soft needles on a ball: dark at the root, a light tip
    k = random.Random(sd); vs, fs, cl = [], [], []; c, r = Vector(c), Vector(r); C = [srgb(q) for q in cs]; K = 8; prof = ((-.12, .8, 0), (.10, 1, 0), (.34, .96, .5), (.58, .80, 1), (.70, .66, 1.6), (.84, .42, 2.8), (.95, .20, 3), (1, .03, 3))
    for i in range(n):
        v = fib(n, i)
        if not keep(v): continue
        d = (v + Vector(lean) + Vector([k.uniform(-jit, jit) for _ in range(3)])).normalized(); b = c + Vector((v.x * r.x, v.y * r.y, v.z * r.z)); l = L * k.uniform(.85, 1.12); u = d.orthogonal().normalized(); q = d.cross(u); m0 = len(vs); sh = k.uniform(-.25, .35)
        for t, f, g in prof:
            for j in range(K): a = 2 * pi * j / K; vs.append(b + d * l * t + (u * cos(a) + q * sin(a)) * w * f); g_ = max(0, min(3, g + (sh if g < 2 else 0))); i0 = min(2, int(g_)); cl.append(mix(C[i0], C[i0 + 1], g_ - i0))
        fs += [(m0 + p * K + j, m0 + p * K + (j + 1) % K, m0 + (p + 1) * K + (j + 1) % K, m0 + (p + 1) * K + j) for p in range(len(prof) - 1) for j in range(K)]
    m = mat('quill', (1, 1, 1), .5, sub=.05, coat=.25); t = m.node_tree; vc = t.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; bs = t.nodes['Principled BSDF']; t.links.new(vc.outputs[0], bs.inputs['Base Color']); t.links.new(vc.outputs[0], bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value = .08
    o = mesh('quills', vs, fs, m); at_ = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, x in enumerate(cl): at_.data[i].color = (*x, 1)
    return o
@thing('friends', 8)
def fr_hedgehog():   # a ball of needles with a cream face, sitting on his seat
    F_, D, P_ = srgb('#FFF1DA'), srgb('#E2B488'), srgb('#FF9A9C'); E = ((-.24, .10), (.24, .10)); ball('core', (0, .16, -.10), (.70, .56, .68), M('#5B3A28', .7, 0, 0))
    h = body('face', [((0, -.16, .06), (.50, .42, .42)), ((-.27, -.24, -.08), (.24, .24, .20)), ((.27, -.24, -.08), (.24, .24, .20)), ((0, -.52, -.06), (.17, .20, .13)), ((0, -.68, -.035), (.095, .10, .08))]); b = body('belly', [((0, -.12, -.56), (.46, .42, .34)), ((0, -.20, -.40), (.36, .32, .26))])
    skin_ = lambda co, e: mix(F_, D, sstep(.45, 1, e) * .75)
    coat(h, lambda co, e: mix(mix(skin_(co, e), D, sstep(.36, .52, co.z + .3 * co.x * co.x) * .55), P_, .6 * max(sstep(1.1, .3, el(co, s * .40, -.08, .13, .09)) for s in (-1, 1)) * (co.y < 0)), 2.2, 3200, 46, (0, .2, -.3), lambda co: (.35 + .65 * sstep(.8, 1.6, min(el(co, x, z, .15, .16) for x, z in E))) * (.3 + .7 * sstep(.8, 1.7, el(co, 0, -.08, .20, .14))) if co.y < 0 else 1, down=True); coat(b, skin_, 2.4, 1800, 46, (0, 0, -.7), seed=5, down=True)
    quills((0, .16, -.08), (.68, .54, .68), 520, lambda v: v.y > -.30 - .25 * (v.z > .55) and not (v.z < -.80 and v.y < .3), .32, .058); quills((0, -.10, .16), (.50, .30, .44), 230, lambda v: v.z > .62 - .3 * abs(v.x) and v.y > -.62, .24, .052, lean=(0, .35, .15), sd=5)
    m = M('#C98F63', .6, .1, .2)
    for s in (-1, 1):
        body(f'foot{s}', [((s * .28, -.46, -.86), (.13, .19, .085))] + [((s * .28 + k * .07, -.63, -.86), (.045, .06, .05)) for k in (-1, 0, 1)], .02, 2).data.materials.append(m); body(f'hand{s}', [((s * .22, -.52, -.42), (.09, .10, .085)), ((s * .13, -.60, -.42), (.07, .06, .065))], .02, 2).data.materials.append(m)
        coat(body(f'ear{s}', [((s * .42, -.24, .40), (.13, .06, .14))], .02, 2), lambda co, e: mix(D, P_, sstep(1.0, .5, el(co, s * .42, .40, .10, .11)) * (co.y < -.26)), 1.4, 400, 30, (0, 0, .4), seed=9); bead(h, s * .24, .10, .135)
    p, n = at(h, 0, -.02); ball('nose', p + Vector((0, -.03, .015)), (.085, .065, .068), M('#2A1A1E', .14, 1, 0, emit=None)); shine(p + Vector((-.03, -.09, .055)), .017); smile(h, -.17, .11, .11)

# ---- chicks: a friend, and seven thieves in masks ----
YEL, YEL2, DEEP_, HOT = srgb('#FFE83A'), srgb('#FFF8CC'), srgb('#FFC624'), srgb('#FF9A4C')
def chick_(short=None):   # an egg of down; short(co): shorter hair where something lies on it
    o = body('chick', [((0, .02, -.30), (.64, .58, .52)), ((0, -.02, .36), (.53, .49, .46)), ((0, .46, -.20), (.22, .24, .20))]); E = ((-.24, .36), (.24, .36))
    ln = lambda co: (.35 + .65 * sstep(.8, 1.7, min(el(co, x, z, .15, .16) for x, z in E + ((0, .22),)))) * (short(co) if short else 1) if co.y < 0 else (short(co) if short else 1)
    coat(o, lambda co, e: mix(mix(mix(YEL, DEEP_, sstep(.5, 1, e) * .75), YEL2, sstep(1.15, .6, el(co, 0, -.36, .44, .42)) * (co.y < 0) * .85), HOT, .50 * max(sstep(1.1, .3, el(co, s * .40, .20, .12, .08)) for s in (-1, 1)) * (co.y < 0)), 3.0, 4200, 46, (0, .12, -.4), ln, clump=.12, rough=.03, seed=4, down=True); return o
def crest(z=.80, y=-.02):   # a tuft of down on the head
    o = body('crest', [((0, y, z - .04), (.10, .08, .06))], .02, 2); return coat(o, lambda co, e: mix(YEL, YEL2, .3), 9.0, 90, 30, (0, -.35, .9), clump=.8, rough=.05, seed=6, thick=1.2, down=True)
def beak(o, z, s=1, open_=0, tilt=0, m='#FF8A22'):   # short and round; open_ in degrees
    p, n = at(o, 0, z); m_ = M(m, .25, .7); up = lathe('bk', [(0, 0), (.15, 0), (.135, .07), (.075, .17), (.02, .225), (0, .23)], m_, 40, 5); up.scale = (1.12 * s, .50 * s, s); put(up, p + Vector((0, .05, .02 * s)), (90 + tilt - open_ * .40, 0, 0)); lo = lathe('bk', [(0, 0), (.125, 0), (.110, .06), (.06, .135), (0, .165)], m_, 40, 5); lo.scale = (1.08 * s, .42 * s, s); put(lo, p + Vector((0, .05, -.035 * s)), (90 + tilt + open_ * .75, 0, 0))
    if open_: q = ball('mo', p + Vector((0, -.015, -.02 * s)), (.118 * s, .06 * s, .075 * s * open_ / 30), M('#8E2436', .5, 0, 0, emit=None), 28); put(ball('to', p + Vector((0, -.055 * s, -.055 * s * open_ / 30)), (.07 * s, .06 * s, .026 * s), M('#FF7F95', .35, .4, .1), 20), p + Vector((0, -.055 * s, -.055 * s * open_ / 30)), (open_ * .5, 0, 0))
def wing(side, pts, r=(.15, .20), l=2.6, thick=.085, fan=.0, sd=8):   # a paddle along the points with three finger feathers
    p = [Vector(q) for q in spline(pts, 5)]; n = len(p) - 1; T = (p[-1] - p[-3]).normalized(); S = T.cross(Vector((0, 1, 0))).normalized(); bs = [(q, (r[0] + (r[1] - r[0]) * i / n * .8,) * 3) for i, q in enumerate(p)]; bs += [(p[-1] + T * (.10 - .05 * abs(k)) + S * k * .11, (.10, .10, .10)) for k in (-1, 0, 1)]
    w = body(f'wing{side}{sd}', [(q, (a[0], thick * 1.25, a[2])) for q, a in bs], .026, 3); return coat(w, lambda co, e: mix(YEL, DEEP_, .20 + sstep(.4, 1, e) * .5), l, 1000, 40, tuple(T * .8), seed=sd, down=True)
def toes(x=.24, z=-.86):
    m = M('#FF8A22', .35, .5)
    for s in (-1, 1): body(f'toe{s}', [((s * x, -.34, z + .01), (.09, .11, .06))] + [((s * x + k * .085, -.50 + abs(k) * .03, z), (.05, .115, .045), (0, 0, rad(k * 22))) for k in (-1, 0, 1)], .018, 2).data.materials.append(m)
@thing('friends', 8)
def fr_chick():
    o = chick_(); crest(); toes(); beak(o, .20, 1, 34)
    for s in (-1, 1): bead(o, s * .24, .36, .135); wing(s, [(s * .54, -.02, -.08), (s * .72, -.08, -.10), (s * .88, -.12, .06)])
@thing('friends', 8)
def fr_duck():   # a little drake: a green head, a white collar, a flat yellow bill
    G, G2, W_, B_, T_ = srgb('#2FA36B'), srgb('#0F6B55'), srgb('#FFFFFF'), srgb('#C7CEDC'), srgb('#A9683F'); E = ((-.25, .38), (.25, .38))
    o = body('duck', [((0, .04, -.36), (.68, .60, .46)), ((0, -.02, .34), (.53, .49, .46)), ((0, .55, -.22), (.24, .30, .20))])
    def col(co, e):
        n = noise.noise(co * 4) * .03; z = co.z + n; c = mix(mix(B_, srgb('#8790A8'), sstep(.5, 1, e) * .8), mix(T_, srgb('#6E3F28'), sstep(.5, 1, e) * .7), sstep(1.06, .92, el(co, 0, -.14, .60, .40) + n * 2) ); c = mix(c, W_, sstep(-.125, -.095, z)); return mix(c, mix(G, G2, sstep(.4, 1, e) * .8), sstep(-.015, .015, z))
    coat(o, col, 2.3, 4600, 44, (0, .12, -.5), lambda co: (.3 + .7 * sstep(.8, 1.7, min(el(co, x, z, .15, .16) for x, z in E + ((0, .18),)))) if co.y < 0 else 1, clump=.08, seed=4)
    for s in (-1, 1): bead(o, s * .25, .38, .135)
    for s in (-1, 1): coat(body(f'w{s}', [((s * .60, .02, -.36), (.12, .34, .27)), ((s * .66, .22, -.30), (.10, .28, .18))], .026, 3), lambda co, e: mix(mix(B_, srgb('#8790A8'), sstep(.4, 1, e) * .7), srgb('#3E7BE0'), sstep(1.1, .9, abs(co.z + .47) / .07)), 2.2, 900, 40, (0, .5, -.4), seed=8 + s)
    m = M('#FFC02A', .25, .7); p, n = at(o, 0, .20); y = p.y; u = body('bill', [((0, y - .02, .215), (.17, .12, .085)), ((0, y - .15, .20), (.18, .14, .048)), ((0, y - .27, .205), (.20, .11, .042))], .018, 3); u.data.materials.append(m); l = body('bill2', [((0, y - .01, .125), (.13, .10, .05)), ((0, y - .10, .070), (.140, .12, .036)), ((0, y - .18, .040), (.145, .08, .034))], .018, 3); l.data.materials.append(m)
    ball('mo', (0, y - .06, .140), (.135, .12, .065), M('#8E2436', .5, 0, 0, emit=None), 24); ball('to', (0, y - .13, .105), (.095, .10, .026), M('#FF7F95', .35, .4, .1), 20)
    for s in (-1, 1): ball('nos', (s * .055, y - .125, .252), (.018, .024, .010), M('#B8741A', .6, 0, 0, emit=None), 12)
    m = M('#FF8A22', .35, .5)
    for s in (-1, 1): body(f'toe{s}', [((s * .26, -.40, -.84), (.10, .13, .055)), ((s * .26, -.52, -.85), (.16, .09, .040))] + [((s * .26 + k * .10, -.58, -.85), (.05, .06, .042)) for k in (-1, 0, 1)], .018, 2).data.materials.append(m)
    pipe('curl', [(0, .72, -.10), (.0, .84, .06), (.05, .78, .16), (.09, .70, .10)], [.07, .06, .045, .02], M('#2A3A48', .6, .1, 0), 6)

# ================= the hedgehog of Ninja Chop: curled up in the air, a saucepan for a helmet =================
def pan(loc, rot, s=1):   # upside down; its handle to the right
    e = M('#3F8BF0', .20, 1, .05); c = M('#FFF4DC', .3, .7); d = M('#2D3152', .4, .5, 0); out = [lathe('pan', [(0, .36), (.43, .355), (.455, .33), (.475, .04), (.50, .0), (.52, .02), (.505, .10), (.495, .36), (.47, .425), (.40, .45), (0, .455)], e, 72, 4), ring('rim', .505, .030, c, (0, 0, .015))]
    out += [ball('sp', (r * cos(a), r * sin(a), z), .024, c, 12) for r, a, z in ((.497, -1.9, .27), (.500, -1.2, .19), (.497, -2.6, .20), (.496, -.75, .30), (.500, -1.55, .11), (.496, -2.25, .345), (.497, -.45, .16))]
    out += [pipe('h', [(.47, 0, .20), (.62, 0, .22), (.90, 0, .27), (1.06, 0, .30)], [.055, .058, .072, .066], d, 6), ball('hc', (.55, 0, .21), (.075, .085, .08), M('#C9D3E4', .2, .5, 0, metal=.6), 20)]; return group(out, loc, rot, s)
def hog(awake):
    F_, D, P_ = srgb('#FFF1DA'), srgb('#E2B488'), srgb('#FF9A9C'); E = ((-.22, -.06), (.22, -.06)); ball('core', (0, .10, 0), (.68, .60, .68), M('#4A2C20', .7, 0, 0))
    h = body('face', [((0, -.26, -.10), (.46, .38, .38)), ((-.25, -.32, -.22), (.22, .22, .18)), ((.25, -.32, -.22), (.22, .22, .18)), ((0, -.60, -.20), (.16, .19, .12)), ((0, -.75, -.17), (.09, .10, .075))]); b = body('belly', [((0, -.16, -.52), (.42, .40, .26))]); sk = lambda co, e: mix(F_, D, sstep(.45, 1, e) * .75)
    coat(h, lambda co, e: mix(mix(sk(co, e), D, sstep(.16, .30, co.z + .3 * co.x * co.x) * .55), P_, .6 * max(sstep(1.1, .3, el(co, s * .37, -.23, .12, .09)) for s in (-1, 1)) * (co.y < 0)), 2.2, 3000, 46, (0, .2, -.3), lambda co: (.35 + .65 * sstep(.8, 1.6, min(el(co, x, z, .15, .16) for x, z in E))) * (.3 + .7 * sstep(.8, 1.7, el(co, 0, -.24, .20, .16))) if co.y < 0 else 1, down=True); coat(b, sk, 2.2, 1500, 46, (0, 0, -.7), seed=5, down=True)
    L = .34 if awake else .29; quills((0, .10, 0), (.67, .58, .67), 560, lambda v: v.y > -.34 and not (v.y < .1 and v.z < -.70), L, .058, lean=(0, .02, .06) if awake else (0, .30, .10)); quills((0, -.10, .06), (.52, .36, .46), 240, lambda v: v.z > .52 - .25 * abs(v.x) and v.y > -.80, L * .85, .052, lean=(0, .10, .2) if awake else (0, .42, .1), sd=5)
    m = M('#C98F63', .6, .1, .2)
    if not awake:
        for s in (-1, 1): body(f'foot{s}', [((s * .20, -.56, -.62), (.12, .11, .13))] + [((s * .20 + k * .065, -.66, -.545), (.042, .05, .055)) for k in (-1, 0, 1)], .02, 2).data.materials.append(m); body(f'hand{s}', [((s * .20, -.66, -.42), (.085, .08, .07)), ((s * .11, -.74, -.40), (.065, .06, .055))], .02, 2).data.materials.append(m); shut_eye(h, s * .23, -.07, .125, -1, w=.030, hang=.28)
    else:
        for s in (-1, 1):
            body(f'foot{s}', [((s * .30, -.52, -.70), (.12, .13, .10)), ((s * .33, -.66, -.76), (.11, .08, .075))] + [((s * .33 + k * .065, -.73, -.77), (.042, .045, .05)) for k in (-1, 0, 1)], .02, 2).data.materials.append(m)
            coat(body(f'arm{s}', [(Vector(q), (.085,) * 3) for q in spline([(s * .42, -.45, -.38), (s * .60, -.62, -.36), (s * .66, -.70, -.14)], 4)], .022, 3), sk, 1.6, 400, 34, (0, 0, .5), seed=9, down=True); body(f'fist{s}', [((s * .66, -.72, -.02), (.115, .10, .105))] + [((s * .66 + k * .058, -.80, .015), (.040, .045, .060)) for k in (-1, 0, 1)], .02, 2).data.materials.append(m)
            white_eye(h, s * .215, -.02, .185, (-s * .10, -.05), .38, 1.15, .02, (.38, s * 20), '#C98F5C'); pipe('br', [(s * .42, -.80, .27), (s * .26, -.86, .235), (s * .07, -.88, .13)], [.028, .044, .034], M('#3A2218', .6, 0, 0, emit=None), 5)
    p, n = at(h, 0, -.15); ball('nose', p + Vector((0, -.03, .015)), (.085, .065, .068), M('#2A1A1E', .14, 1, 0, emit=None)); shine(p + Vector((-.03, -.09, .055)), .017)
    if awake: laid(h, [(t * .16, -.265 + .06 * (1 - t * t), -.265 - .15 * max(0, 1 - abs(t) ** 3) ** .5) for t in [i / 14 * 2 - 1 for i in range(15)]], M('#7C2436', .5, 0, 0, emit=None), .035); laid(h, [(t * .10, -.265 + .05, -.265 + .005) for t in (-1, -.5, 0, .5, 1)], M('#FFFFFF', .3, .3, .1), .055); laid(h, [(t * .10, -.335 - .0 * t, -.40) for t in (-1, -.5, 0, .5, 1)], M('#FF7F95', .35, .4, .1), .05)
    else: lips(h, -.285, .085, .04, r=.014)
@thing('hogs', 8)
def hog_sleep(): hog(False); pan((.03, -.02, .54), (-6, -13, 0), 1.0); group([o for o in bpy.data.objects if o not in KEEP], (0, 0, -.08), (0, 7, 0))
@thing('hogs', 8)
def hog_awake(): hog(True); pan((-.05, -.02, .66), (-8, 17, -8), 1.0); group([o for o in bpy.data.objects if o not in KEEP], (0, 0, -.10), (0, -5, 0))

# ================= the carrot thieves =================
CLOTH = lambda: bump(M('#2B2638', .72, .05, 0, emit=(srgb('#4A4368'), .10)), 60, .15, .01)
def mask(o, zf, hf=lambda a: .165 - .035 * abs(sin(a / 2)), knot=(.50, .16, .40), k=1, ends=True):   # the strip, a knot at the back, two ends flying
    m = CLOTH(); band(o, zf, hf, m, .045); x, y, z = knot; ball('kn', (x, y, z), (.085, .085, .085), m, 20)
    if not ends: return
    ribbon([(x, y, z), (x + .16 * k, y - .02, z + .12), (x + .34 * k, y - .03, z + .06), (x + .52 * k, y - .04, z + .20)], lambda t: .045 + .055 * t, m); ribbon([(x, y, z), (x + .14 * k, y, z - .05), (x + .30 * k, y - .01, z - .16), (x + .46 * k, y - .02, z - .10)], lambda t: .045 + .05 * t, m)
under = lambda zf, h=.15: lambda co: sstep(h * .75, h * 1.15, abs(co.z - zf(math.atan2(co.x, -co.y))))   # no down under the cloth
def thief(look, lid=.55, tilt=16, ends=True):
    zf = lambda a: .37 + .03 * sin(a); o = chick_(under(zf)); mask(o, zf, ends=ends); toes()
    for s in (-1, 1): white_eye(o, s * .225, .365, .165, look, .54, 1.05, .055, (lid, s * tilt), '#1C1826')
    return o
@thing('thieves', 8)
def th_chick():
    o = thief((.36, -.10)); crest(); beak(o, .165, .92, 0, 6)
    for s in (-1, 1): wing(s, [(s * .55, -.04, -.08), (s * .69, -.16, -.24), (s * .62, -.30, -.42)])
@thing('thieves', 8)
def th_carrot():
    o = thief((.0, .34), .42, 12, False); beak(o, .165, .95, 26)
    for s in (-1, 1): wing(s, [(s * .54, .02, -.04), (s * .76, .0, .20), (s * .80, .0, .56), (s * .66, -.02, .84)], (.11, .12), thick=.07)
    group(made(carrot_, grad([(0, '#F88A10'), (.55, '#F07000'), (1, '#E05800')], -1.25, .6)), (-.02, -.14, 1.10), (0, 86, 0), .74)
@thing('thieves', 8)
def th_oops():
    zf = lambda a: .47 + .27 * sin(a); o = chick_(under(zf)); mask(o, zf, knot=(.47, .20, .72)); toes(); beak(o, .165, 1.05, 48); white_eye(o, .23, .37, .19, (0, .02), .36, 1.12, .05)
    for s in (-1, 1): wing(s, [(s * .54, -.02, -.02), (s * .80, -.12, .10), (s * .98, -.16, .42)])
@thing('thieves', 8)
def th_hurt():
    zf = lambda a: .60 + .05 * sin(a); o = chick_(under(zf, .11)); mask(o, zf, lambda a: .105, knot=(.46, .18, .64)); toes(); beak(o, .145, 1.05, 0, 20)
    for s in (-1, 1): white_eye(o, s * .225, .34, .165, (-s * .06, .0), .62, 1.08, .03, (.74, s * 9), '#FFB62A'); wing(s, [(s * .54, -.02, -.10), (s * .80, -.14, -.16), (s * 1.04, -.22, .02)], fan=1)

# ================= the work =================
for n in [q for w in TODO.split(',') for q in GROUPS.get(w, [w])]:
    try: clear(); rnd.seed(n); MADE[n]['f'](); bpy.context.view_layer.update(); shot(n)
    except Exception as e:   # one that fails does not hold up the others
        import traceback; traceback.print_exc(); print('Error', n, e)
