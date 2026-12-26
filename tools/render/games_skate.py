# Lucky on the ice for Ice Slide: the runner's Lucky (games_run.py) seen from above.
#   run.sh games_skate.py <out dir> [frame,frame…|all|atlas] [pixels per picture pixel 3] [samples 64] [fur 0..1]
# Cells of 200×200, three in a row; the camera looks 48 degrees down. He is made as the runner is, to the right, and then turned
# whole ('face': 0 to the right, -90 towards us, 90 away). The point of the ice he is on (x 0, z 0) is at (100, SPOT) in every cell.
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
argv = sys.argv[sys.argv.index('--') + 1:]; argv += ['all', '3', '64'][len(argv) - 1:]; sys.argv = ['x', '--', argv[0], 'lucky'] + argv[1:]
RUN = open(f'{HERE}/games_run.py').read(); exec(compile(RUN.split('# ---- the poses')[0], 'games_run', 'exec')); NAME = 'skate'
CELL, COLS, FOOT, KK, EL, SPOT = 200, 3, 200, .85, 48, 136   # KK: pixels a unit
a = rad(EL); cam.rotation_euler = (pi / 2 - a, 0, 0); cam.data.ortho_scale = CELL / KK / SHEET; cam.location = Vector((0, -cos(a), sin(a))) * 18 + Vector((0, sin(a), cos(a))) * ((SPOT - CELL / 2) / KK / SHEET)
sc.render.resolution_x = sc.render.resolution_y = int(CELL * SS); TO_US = [Vector((0, -cos(a), sin(a))), Vector((1, 0, 0)), Vector((0, sin(a), cos(a)))]
WATER = stuff('drop', srgb('#0A5FD0'), .06, 1, .25); WET = stuff('shine', (1, 1, 1), .4, 0, 1.4)
def drop(at, r, d):   # a drop of water that flies along d
    d = d.normalized(); o = blob('drop', [((at + d * r * t) / SHEET, (R(r * k),) * 3) for t, k in ((0, 1), (-.7, .74), (-1.3, .46), (-1.9, .22))], res=.02); o.data.materials.append(WATER); return o
def squeezed():   # eyes shut tight, > <
    return [tube('sq', [on(100 + s * x, y, 3.2)[0] for x, y in ((31, 80), (24, 85), (12, 90.5), (24, 96), (31, 101))], 2.0, DARK) for s in (-1, 1)] + [tube('wavy', [on(100 + x, 114 + 1.9 * sin(x * .62), 2.2)[0] for x in range(-10, 11)], 1.3, DARK)]
def dress(p, kind, hm=None, T=None):
    if kind == 'head': return squeezed() if p.get('eyes') == 'tight' else []
    if 'drops' not in p: return []
    back = p['outer'].to_3x3().inverted(); c = back @ Vector((0, 0, 0)) + Vector((p['head'][0], 0, p['head'][1])); rt, up, to = (back @ TO_US[i] for i in (1, 2, 0)); out = []
    for ang, far, r in p['drops']: d = rt * cos(rad(ang)) + up * sin(rad(ang)); q = c + d * far + to * 20; out += [drop(q, r, d), orb('hl', (r * .26, r * .26, r * .26), WET, Matrix.Translation((q + to * r * .8 + up * r * .35 - rt * r * .3) / SHEET), 16)]
    return out
DRESS = dress; face0 = face
def face(eyes, *a, **k): return face0(eyes, *a, **k) if eyes != 'tight' else [o for o in face0('shut', 'none', *a[1:], **k) if not o.name.startswith('shut') or bpy.data.objects.remove(o)]
SIT = dict(turn=0, hip=(-8, 40), chest=(2, 76), arch=0, tailat=26, tail=2, hind=(22, 8, 0), hind2=(22, 8, 0))
POSES = {
    'slide-side': dict(face=-8, hip=(-40, 31), chest=(12, 28), arch=-1, squash=.78, knee=-1, head=(38, 58, -16), look=52, hind=(-78, 14, 176), hind2=(-70, 20, 168), front=(82, 12, 0, -10), front2=(76, 24, -10, 12), ears=(((30, 6, 14), 10), ((40, 20, 30), 10)), out=(.5, .5), ear_size=(84, 1.0), mouth='laugh', tail=6),
    'slide-down': dict(face=-90, hip=(-52, 31), chest=(0, 28), arch=-1, squash=.78, knee=-1, head=(26, 58, -26), look=0, hind=(-92, 16, 176), hind2=(-86, 24, 168), front=(66, 12, 0, -26), front2=(62, 14, 0, 26), ears=(((50, 34, 24), -80), ((50, 34, 24), -80)), out=(1.5, 1.5), ear_size=(82, 1.0), mouth='laugh', tail=6),
    'slide-up': dict(face=90, hip=(-30, 31), chest=(22, 28), arch=-1, squash=.78, knee=-1, head=(48, 60, -10), look=-24, hind=(-68, 14, 176, 0), hind2=(-64, 22, 168), front=(88, 12, 0, -24), front2=(86, 16, 0, 26), ears=(((44, 20, 10), -80), ((44, 20, 10), -80)), out=(1.4, 1.4), ear_size=(84, 1.05), mouth='laugh', tail=10),
    'sit': dict(SIT, face=-78, head=(6, 118, -24), look=4, front=(30, 40, 30, 4), front2=(30, 40, 30, -4), ears=(((150, 230, 262), 80), ((150, 230, 262), 80)), out=(1.5, 1.5), ear_size=(80, 1.0), mouth='smile'),
    'oops': dict(SIT, face=-80, head=(6, 114, -18), look=4, tilt=12, front=(30, 44, 30, 2), front2=(30, 44, 30, -2), ears=(((70, 40, 10), -80), ((60, 60, 50), -80)), out=(2.6, 2.6), ear_size=(80, 1.0), eyes='tight', drops=[(178, 90, 8), (128, 84, 8), (104, 66, 6), (78, 72, 8), (56, 90, 6), (2, 86, 8), (-14, 74, 7), (196, 74, 6), (-38, 82, 5), (216, 84, 5)]),
    'cheer': dict(SIT, face=-80, head=(6, 122, -26), look=4, front=(24, 104, -60, -60), front2=(24, 104, -60, 60), ears=(((76, 62, 46), -80), ((76, 62, 46), -80)), out=(2.3, 2.3), ear_size=(66, 1.0), eyes='shut', mouth='laugh')}
face1 = face
for n in (POSES if WHICH == 'all' else [] if WHICH == 'atlas' else WHICH.split(',')):
    q = POSES[n]; M_ = Matrix.Rotation(rad(q['face']), 4, 'Z'); q['outer'] = M_; VIEW = [M_.to_3x3().inverted() @ v for v in TO_US]
    face = (lambda *a, **k: [o for o in face1(*a, **k) if not o.name.startswith('wh') or bpy.data.objects.remove(o)]) if n == 'slide-up' else face1   # from behind only stray whiskers would be seen
    try: frame(n, q)
    except Exception as e: import traceback; traceback.print_exc(); print('Error', n, e)
exec(compile(RUN[RUN.index('# ---- the atlas'):], 'games_run', 'exec'))
