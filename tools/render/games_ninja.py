# Lucky the ninja for Ninja Chop: the runner's Lucky (games_run.py) with a black headband and a little wooden sword.
#   run.sh games_ninja.py <out dir> [frame,frame…|all|atlas] [pixels per picture pixel 2] [samples 64] [fur 0..1]
# The same cell (320×320), scale and line of the feet (292) as img/run/lucky.webp; he looks to the right. atlas: only put the frames together again.
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
argv = sys.argv[sys.argv.index('--') + 1:]; sys.argv = ['x', '--', argv[0], 'lucky'] + argv[1:]
RUN = open(f'{HERE}/games_run.py').read(); exec(compile(RUN.split('# ---- the poses')[0], 'games_run', 'exec')); NAME = 'ninja'

# ---- what he wears and holds. Lengths in the sheet's units; a pose's words: tails (the two ends, offsets from the knot), sword (its paw 0 near / 1 far, its angle, how far it leans to us, its length if not 62), brows, stars ----
CLOTH = stuff('cloth', srgb('#0D0B14'), .7, .05); BLADE = stuff('blade', srgb('#6E3C0A'), .4, .3); EDGE = stuff('edge', srgb('#4A220A'), .5, .1); GRIP = stuff('grip', srgb('#A81C14'), .6, .1); GUARD = stuff('guard', srgb('#2E1608'), .5, .2); GOLDEN = stuff('star', srgb('#C68E00'), .3, .4); BROW = stuff('brow', srgb('#4A2413'), .7)
def smooth_line(pts, n=8):
    p = [Vector(q) for q in pts]; g = lambda i: p[max(0, min(len(p) - 1, i))]; out = []
    for i in range(len(p) - 1):
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for k in range(n): t = k / n; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [p[-1]]
def thick(o, t, sub=1):
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = R(t); s.offset = 0; b = o.modifiers.new('b', 'SUBSURF'); b.levels = b.render_levels = sub; return o
def headband(y=67, h=6.2, slip=0, up=4.6, N=80, K=6):   # round the skull, over the brow and under the ears
    vs = []
    for i in range(N):
        a = 2 * pi * i / N; d = Vector((sin(a), -cos(a), 0))
        for j in range(K + 1):
            z = (202 - y - slip * sin(a) - 2.5 * (1 - cos(a)) / 2 + h * (j / K * 2 - 1)) / SHEET; c = Vector((0, R(4), z)); k, q, n, _ = SKULL.ray_cast(c + d * 4, -d); vs.append((q + n * R(up if 0 < j < K else up * .6)) if k else c + d * R(30))
    return thick(mesh('band', vs, [(i * (K + 1) + j, ((i + 1) % N) * (K + 1) + j, ((i + 1) % N) * (K + 1) + j + 1, i * (K + 1) + j + 1) for i in range(N) for j in range(K)], CLOTH), 2.4)
def ribbon(pts, w0=4, w1=8.6, notch=8):
    p = smooth_line(pts); n = len(p) - 1; K = 4; vs = []
    for i, q in enumerate(p):
        t = i / n; T = (p[min(n, i + 1)] - p[max(0, i - 1)]).normalized(); S = T.cross(Vector((0, -1, 0))).normalized(); w = lerp(w0, w1, t)
        for j in range(K + 1): v = j / K * 2 - 1; vs.append((q + S * w * v + Vector((0, 2.2 * v * sin(t * 6), 0)) + (T * notch * (abs(v) - .5) if i == n else Vector())) / SHEET)
    return thick(mesh('rib', vs, [(i * (K + 1) + j, i * (K + 1) + j + 1, (i + 1) * (K + 1) + j + 1, (i + 1) * (K + 1) + j) for i in range(n) for j in range(K)], CLOTH), 1.8)
def sword(at, ang, lean=0, L=62):   # at: the paw; it points along the angle in our plane (0 forward, 90 up), its tip leaning to us
    a, b = rad(ang), rad(lean); u = Vector((cos(a) * cos(b), -sin(b), sin(a) * cos(b))); s = Vector((-sin(a), 0, cos(a))); q = u.cross(s).normalized(); s = q.cross(u).normalized(); f = lambda x, y, z: (at + u * x + s * y + q * z) / SHEET; out = []
    vs, prof = [], [(12, 1), (30, 1), (L, 1), (L + 7, .92), (L + 12, .66), (L + 14.5, .30)]; n = 12   # a flat blade with a round tip, a little bent
    for x, k in prof:
        for j in range(n): t = 2 * pi * j / n; vs.append(f(x, 6.6 * k * cos(t) + 3.2 * (x / L) ** 2, 3.0 * k * sin(t)))
    out.append(mesh('blade', vs, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(prof) - 1) for j in range(n)] + [tuple(range((len(prof) - 1) * n, len(prof) * n))], BLADE)); m = out[-1].modifiers.new('b', 'SUBSURF'); m.levels = m.render_levels = 2
    out.append(tube('line', [f(x, 3.2 * (x / L) ** 2, -2.9) for x in (16, 26, 36, 46, L - 4)], .8, EDGE)); out.append(tube('grip', [f(x, 0, 0) for x in (-17, -10, 0, 11)], 4.2, GRIP)); out.append(orb('pommel', (4.6, 4.6, 4.6), GUARD, Matrix.Translation(f(-18, 0, 0))))
    m4 = Matrix.Translation(f(12, 0, 0)) @ u.to_track_quat('Z', 'Y').to_matrix().to_4x4(); out.append(orb('guard', (11.5, 11.5, 3.0), GUARD, m4)); return out
def star(at, r, turn=0):
    vs = []; n = 10
    for z in (-1, 1):
        for i in range(n): a = pi * i / 5 + rad(90 + turn); k = r if i % 2 == 0 else r * .52; vs.append((at + Vector((k * cos(a), z * r * .22, k * sin(a)))) / SHEET)
    vs += [(at + Vector((0, z * r * .45, 0))) / SHEET for z in (-1, 1)]; fs = [(i, (i + 1) % n, 2 * n) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n + 1) for i in range(n)] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh('st', vs, fs, GOLDEN); b = o.modifiers.new('b', 'BEVEL'); b.width = R(r * .10); b.segments = 3; return o
def swirl(s):   # a dizzy eye
    c, n = on(100 + s * EYES['x'], EYES['y'], 0); q = (n + Vector((0, -.8, 0))).normalized(); M4 = Matrix.Translation(c - q * R(2)) @ q.to_track_quat('Z', 'Y').to_matrix().to_4x4(); out = [orb('ew', (13, 13.6, 6), TEETH, M4, 48)]
    pts = [M4 @ (Vector((r * cos(a), r * sin(a), 6.2 * max(0, 1 - (r / 13) ** 2) ** .5 + .5)) / SHEET) for t in [i / 60 for i in range(61)] for r, a in [(10.6 * t, s * t * 2.25 * 2 * pi)]]; out.append(tube('sw', pts, 1.25, DARK)); return out
def dress(p, kind, hm=None, T=None):
    if kind == 'head':
        out = [headband(slip=p.get('slip', 0), y=p.get('band', 67))] + ([o for s in (-1, 1) for o in swirl(s)] if p.get('eyes') == 'swirl' else [])
        if p.get('brows', True): out += [tube('br', [on(100 + s * lerp(8, 31, t), lerp(80, 73, t) - 2.2 * sin(pi * t), 3.4)[0] for t in [i / 8 for i in range(9)]], lambda t: 1.3 + 1.7 * sin(pi * min(1, t * .8 + .15)), BROW) for s in (-1, 1)]
        return out
    k = (hm @ (Vector((0, 46, 21)) / SHEET)) * SHEET; out = [orb('knot', (7, 7, 6.4), CLOTH, Matrix.Translation(k / SHEET))] + [ribbon([k] + [k + Vector((x, y, z)) for x, y, z in t]) for t in p['tails']]
    if 'sword' in p:
        far, ang, lean = p['sword'][:3]; fr = p['front2' if far else 'front']; b = rad(fr[2]); W = Vector((fr[0], (14 if far else -14) + (fr[3] if len(fr) > 3 else 0), stand(fr[1], fr[2], 6, 2, 12.6))); W = T @ (W + Vector((cos(b), 0, -sin(b))) * 3); out += sword(W, ang, lean, *p['sword'][3:])
    for x, y, z, r, t in p.get('stars', []): out.append(star(Vector((x, y, z)), r, t))
    return out
DRESS = dress; face0 = face
def face(eyes, *a, **k): return face0(eyes, *a, **k) if eyes != 'swirl' else [o for o in face0('shut', *a, **k) if not o.name.startswith('shut') or bpy.data.objects.remove(o)]

BACK = [[(-22, 6, 12), (-44, 4, 4), (-66, 2, 16)], [(-18, 4, -6), (-38, 2, -20), (-58, 0, -14)]]   # the two ends in the wind
POSES = {
    'stance': dict(turn=22, hip=(-16, 45), chest=(2, 80), head=(10, 124, 2), look=40, hind=(16, 8, 0), hind2=(-26, 8, 0), front=(58, 74, -20, -18), front2=(50, 62, -10, -12), sword=(0, 50, 14), ears=(((36, 8, -14), 10), ((150, 168, 186), 0)), out=(.15, .10), ear_size=(84, 1.0), tailat=24, tail=8, mouth='smile', gaze=(.12, .0), tails=BACK),
    'leap': dict(hip=(-26, 66), chest=(24, 100), arch=-3, head=(40, 143, -14), look=38, hind=(-66, 24, 74), hind2=(-54, 22, 60), front=(10, 78, 30, -30), front2=(76, 108, -30), sword=(0, 158, 14), ears=(((-34, -44, -40), 14), ((-24, -34, -30), 10)), mouth='open', gaze=(.14, .06), tails=[[(-20, 6, 14), (-46, 4, 14), (-70, 2, 28)], [(-16, 4, -2), (-40, 2, -8), (-62, 0, 2)]]),
    'slashR': dict(hip=(-52, 80), chest=(4, 84), arch=-2, head=(20, 124, 0), look=40, hind=(-90, 48, 132), hind2=(-82, 66, 128), front=(52, 82, -4, -20), front2=(44, 66, 30), sword=(0, -2, 6, 52), ears=(((30, 12, -2), 12), ((44, 28, 14), 10)), out=(.2, .1), ear_size=(86, 1.0), mouth='laugh', gaze=(.18, -.02), tail=6, tails=[[(-20, 2, -8), (-44, 0, -14), (-72, -4, -4)], [(-16, 0, -14), (-36, -2, -26), (-60, -6, -24)]]),
    'slashUp': dict(turn=14, hip=(-20, 70), chest=(-4, 108), arch=0, head=(-6, 152, -12), look=44, hind=(-34, 28, 58), hind2=(-10, 40, 30), front=(50, 122, -50, -26), front2=(30, 88, -10), sword=(0, 60, 10), ears=(((-30, -52, -60), 12), ((214, 226, 236), 0)), out=(.2, .1), ear_size=(86, 1.0), mouth='laugh', gaze=(.14, .16), tail=6, tails=[[(-20, 6, -4), (-36, 4, -22), (-52, 2, -28)], [(-12, 4, -14), (-22, 2, -34), (-38, 0, -46)]]),
    'spin': dict(hip=(-18, 92), chest=(12, 104), arch=9, head=(30, 136, 20), look=42, hind=(18, 66, -30), hind2=(28, 74, -40), front=(46, 96, 10, -20), front2=(50, 92, 20), sword=(0, -30, 12), ears=(((24, 50, 76), 10), ((48, 74, 100), 8)), out=(.2, .1), mouth='laugh', eyes='shut', brows=False, tail=4, tails=[[(-18, 4, 16), (-28, 4, 36), (-24, 2, 58)], [(-20, 4, 4), (-38, 2, 16), (-44, 0, 38)]], roll=62, ear_size=(82, 1.0)),
    'land': dict(hip=(-26, 37), chest=(14, 50), arch=4, head=(34, 90, 2), look=42, hind=(-4, 8, 0), hind2=(-44, 8, 0), front=(-4, 60, 60, -26), front2=(58, 12, 20), sword=(0, 152, 12), ears=(((60, 74, 84), 14), ((96, 108, 116), 8)), ear_size=(80, 1.0), mouth='smile', gaze=(.12, .06), tails=[[(-16, 6, 16), (-30, 4, 34), (-46, 2, 42)], [(-20, 4, 4), (-42, 2, 14), (-60, 0, 10)]]),
    'oops': dict(turn=10, hip=(-2, 42), chest=(-8, 74), arch=0, tailat=16, tail=24, head=(-4, 114, -4), look=48, tilt=-12, hind=(50, 22, -64), hind2=(40, 24, -70), front=(30, 100, -60, -34), front2=(34, 52, 30), sword=(1, -14, 24), ears=(((-14, -44, -60), 0), ((206, 220, 232), 0)), out=(.2, .1), ear_size=(78, 1.0), eyes='swirl', brows=False, slip=7, band=64, mouth='oh', tails=[[(-14, 6, -8), (-26, 4, -26), (-28, 2, -46)], [(-8, 4, -14), (-14, 2, -32), (-12, 0, -50)]], stars=[(-46, -30, 172, 11, 8), (-8, -52, 182, 13, -10), (36, -30, 174, 10, 14)]),
    'cheer': dict(turn=70, look=46, hip=(-2, 47), chest=(2, 84), arch=0, tailat=22, tail=14, head=(5, 128, -8), hind=(12, 8, 0), hind2=(12, 8, 0), front=(-2, 104, -60, -58), front2=(43, 121, -80, 40), sword=(0, 122, 14, 54), ears=(((52, 40, 24), 0), ((128, 140, 156), 0)), ear_size=(76, 1.0), out=(.05, .05), eyes='shut', mouth='laugh', brows=False, tails=[[(-20, 6, 2), (-44, 4, -10), (-64, 2, -2)], [(-14, 4, -10), (-34, 2, -26), (-52, 0, -26)]])}
for q in POSES.values():   # a somersault: turned round his own middle
    if 'roll' in q: c = Vector((8, 0, 112)) / SHEET; q['outer'] = Matrix.Translation(Vector((-20, 0, 102)) / SHEET) @ Matrix.Rotation(rad(q['roll']), 4, 'Y') @ Matrix.Translation(-c)
for n in (POSES if WHICH == 'all' else [] if WHICH == 'atlas' else WHICH.split(',')):
    try: frame(n, POSES[n])
    except Exception as e: import traceback; traceback.print_exc(); print('Error', n, e)
exec(compile(RUN[RUN.index('# ---- the atlas'):], 'games_run', 'exec'))
