# What flies about in the games (Ninja Chop, Bubble Rescue): seasonal things as icons, 176 × 176, each filling its square, no shadow.
#   run.sh games_items.py <out dir> <names or: items> [scale 2] [samples 64]
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); BORROWED = True
exec(compile(open(f'{HERE}/games_props.py').read(), 'props', 'exec'))
HO = holiday(); stuff, enamel = HO['stuff'], HO['enamel']
bpy.context.scene.collection.objects.unlink(FLOOR)
def points():   # as in icons.py, but without the originals of scattered things (they are not in the picture)
    out = []
    for i in bpy.context.evaluated_depsgraph_get().object_instances:
        o = i.object
        if o.type not in ('MESH', 'CURVE') or not i.show_self or (not i.is_instance and o.parent and o.parent.instance_type == 'FACES'): continue
        me = o.to_mesh(); n = len(me.vertices)
        if n: a = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', a); a = a.reshape(-1, 3); m = np.array(i.matrix_world); out.append(a @ m[:3, :3].T + m[:3, 3])
        o.to_mesh_clear()
    return np.concatenate(out)
def eye():   # the icons' own camera: near, a little from above
    CAM.data.type = 'PERSP'; el, d = rad(17), 9.0; CAM.location = (0, -d * cos(el), d * sin(el)); aim(CAM, (0, 0, 0)); bpy.context.view_layer.update()
def item(f):
    n = f.__name__.rstrip('_').replace('_', '-')
    def full(): globals()['MARGIN'] = .025; f(); eye(); frame(); SC.render.resolution_x = SC.render.resolution_y = int(176 * SS); a = fit(grab(n), 176, 176); CAM.data.type = 'ORTHO'; return juice(a)
    pic('items', 176, 176, name=n)(full); return f
gl = lambda c, r=.16, **k: M(c, r, 1, .12, **k)

@item
def it_pumpkin(): HO['pumpkin'](); pose(2, 0, 8)
@item
def it_candy(): HO['sweet']('#FF4F93', '#FFE3EE'); pose(-6, -30, 8)
@item
def it_cupcake(): HO['cupcake']('#F98DB6', '#8CCFF2'); pose(4, 6, 0)
@item
def it_sunflower(): HO['sunhead'](); pose(-10, 0, 0)
@item
def it_egg(): borrow('egg'); egg(); pose(0, 18, 0)
@item
def it_cane():
    HO['wrapped']('cane', [(0, 0, -.05), (0, 0, .2), (0, 0, .45), (0, 0, .62), (.045, 0, .76), (.17, 0, .83), (.30, 0, .76), (.345, 0, .64), (.345, 0, .54)], .088, ('#FFFAF4', '#E8283C'), .5, 5.2, rough=.14, coat=1); bow('b', gl('#2FA552', .22), .19, (0, -.10, .26)); pose(0, 24, 0)
@item
def it_bauble():
    r = gl('#F0263F', .08); ball('b', (0, 0, 0), 1, r, 96); g = metal('#FFCB45', .14); w = gl('#FFFDF6', .25)
    for z, s in ((.34, .035), (-.34, .035)): ring('r', (1 - z * z) ** .5 + .005, s, g, (0, 0, z))
    for i in range(9): a = 2 * pi * i / 9 + .17; group([puff('s', corners(star_pts(5, .20, .10), .025, 4), .07, w, N=60, rings=6)], (sin(a) * 1.0, -cos(a) * 1.0, 0), (0, 0, math.degrees(a)))
    cyl('c', (0, 0, 1.06), .24, .20, g, bevel=.03); ring('h', .13, .035, g, (0, 0, 1.28), (90, 0, 20)); pose(6, 16, 0)
@item
def it_ginger():   # a gingerbread bunny
    d = bump(facing([(0, '#D08A48'), (.5, '#BE7434'), (1, '#8A4A1C')], .6, .15), 9, .35, .03); B = lambda x, z, a, b, t=0: put(ball('p', (0, 0, 0), (a, .20, b), None), (x, 0, z), (0, t, 0))
    melt('g', [B(0, .42, .50, .44), B(-.24, 1.10, .17, .50, -10), B(.24, 1.10, .17, .50, 10), B(0, -.42, .48, .56), B(-.52, -.18, .20, .36, 52), B(.52, -.18, .20, .36, -52), B(-.30, -.98, .26, .30, 14), B(.30, -.98, .26, .30, -14)], d, .03, 7)
    w = M('#FFFDF8', .35, .6, .1, emit=(srgb('#FFFFFF'), .12)); pk = gl('#FF6FA5', .2); y = -.215; L = lambda p, r=.028: pipe('l', [(x, y + dy, z) for x, z, dy in p], r, w, 6)
    for k in (-1, 1):
        ball('e', (k * .17, -.205, .50), (.062, .04, .075), gl('#3A2018', .1), 20); ball('c', (k * .31, -.185, .36), (.075, .03, .055), pk, 16); L([(k * .20, .78, .03), (k * .30, 1.12, .015), (k * .31, 1.40, .05)], .036); L([(k * .60, -.10, .06), (k * .68, -.20, .06), (k * .74, -.32, .09)]); L([(k * .14, -1.08, .06), (k * .30, -1.02, .03), (k * .46, -1.06, .07)])
        L([(0, .33, 0), (k * .06, .27, 0), (k * .13, .31, 0)], .022)
    ball('n', (0, -.215, .38), (.05, .04, .038), pk, 16); [ball('bt', (0, -.21, z), (.068, .05, .068), gl(c, .15), 20) for z, c in ((-.30, '#E8283C'), (-.56, '#2FA552'))]; bow('bw', gl('#E8283C', .25), .24, (0, -.24, -.02), tails=False); pose(0, 8, 0)
def leaves_(at, n=2, s=1, c=('#4FA83A', '#6CC64C')):
    for i in range(n): put(leaf('l', .46, .95, M(c[i % 2], .28, .8), .3, .22, .04), at, (18, (58, -40, 10)[i], 0), s)
@item
def it_tangerine():
    o = lathe('t', [(0, -.80), (.20, -.83), (.62, -.70), (.93, -.28), (.98, .10), (.80, .52), (.42, .74), (.14, .74), (0, .69)], bump(gl('#FF8A12', .26), 26, .28, .03), 128, 8, lambda a, z: 1 + .012 * cos(8 * a)); pipe('s', [(0, 0, .68), (.0, 0, .86)], [.075, .06], M('#5E8A34', .6, .1)); leaves_((0, -.02, .80), 2, .92); pose(8, 6, 0)
@item
def it_mango():
    m = grad([(0, '#FF5A36'), (.35, '#FF9A22'), (.7, '#FFC92E'), (1, '#CFE04A')], -1.0, 1.0, 2, .24, 1, .15, .5); o = lathe('m', [(0, -1.02), (.30, -.96), (.62, -.66), (.76, -.18), (.70, .34), (.46, .76), (.18, .92), (0, .93)], m, 96, 8); o.scale = (1, .82, 1)
    for v in o.data.vertices: v.co.x += .16 * v.co.z ** 2 - .05
    pipe('s', [(.10, 0, .90), (.12, 0, 1.06)], [.06, .05], M('#7A5A2E', .6, .1)); put(leaf('l', .40, .95, M('#4FA83A', .28, .8), .3, .2, .04), (.12, -.02, 1.0), (14, -62, 0)); pose(0, 38, 0)
@item
def it_coconut():   # one half, its white inside towards us
    sh = bump(grad([(0, '#5E3A20'), (1, '#8A5A34')], -1, 1, 2, .8, .05, .05, .5), 16, .8, .06); w = grad([(0, '#AEBBD2'), (.55, '#D8E0EC'), (.85, '#F7F6F2'), (1, '#FFFEFA')], -.68, .08, 2, .3, .7, .1); g = []
    o = hollow('s', [(0, -.98), (.40, -.92), (.78, -.62), (.97, -.18), (1.0, .02), (.96, .06), (.92, .02)], sh, 96, 6); g.append(o); g.append(hollow('w', [(.965, .0), (.95, .075), (.86, .10), (.74, .05), (.68, -.10), (.55, -.42), (.30, -.62), (0, -.68)], w, 96, 7)); r = random.Random(3)
    g.append(strands('h', [[(1.0 * cos(a) * c, 1.0 * sin(a) * c, z), (1.03 * cos(a + .06) * c, 1.03 * sin(a + .06) * c, z - .10), (1.02 * cos(a + .10) * c, 1.02 * sin(a + .10) * c, z - .20)] for a, z, c in ((r.uniform(0, 6.28), zz, max(.2, 1 - zz * zz) ** .5) for zz in [r.uniform(-.62, .02) for _ in range(420)])], .010, M('#B07C48', .7, .1), .3)); group(g, (0, 0, 0), (34, 0, 0)); pose(0, 14, 0)
@item
def it_varenyk():   # a dumpling with a pleated edge, a cherry at its side
    d = stuff('#FFF8E8', '#FFEBCB', 3, rough=.22, coat=.9, bump=.05, sub=.3, emit=.08); p = [(1.12 * cos(pi * i / 40), .02 + 1.02 * sin(pi * i / 40)) for i in range(41)] + [(-1.0 + 2.0 * i / 12, -.10 - .12 * sin(pi * i / 12)) for i in range(1, 12)]; puff('d', corners(p, .06, 3), .62, d, k=2.0, back=.5, c=(0, .25), N=200, rings=18)
    for i in range(15): t = pi * (.03 + .94 * i / 14); put(ball('pl', (0, 0, 0), (.175, .13, .085), d, 20), (1.10 * cos(t), -.05 - .07 * (i % 2), .03 + 1.0 * sin(t)), (0, 90 - math.degrees(t) + 28, 0))
    r = gl('#C2163A', .06); ball('ch', (.50, -.62, -.24), .27, r, 40); ball('c2', (.06, -.66, -.38), .24, r, 40); pipe('st', [(.50, -.62, .0), (.58, -.62, .24), (.76, -.60, .42)], [.022, .02, .03], M('#6E9A3A', .4, .4)); pose(-8, -20, 0)
@item
def it_leaf():   # a maple leaf in autumn
    h = [(0, 1.10), (.13, .84), (.30, .92), (.26, .48), (.36, .40), (.50, .62), (.60, .52), (.92, .58), (.80, .34), (.90, .24), (.48, -.12), (.56, -.30), (.10, -.24)]; p = [(x, z) for x, z in h] + [(-x, z) for x, z in h[:0:-1]]; m = grad([(0, '#FFB624'), (.4, '#FF7A1E'), (1, '#E8302A')], -.4, 1.1, 2, .3, .8, .15, .35); puff('l', corners(p, .045, 4), .10, m, k=2.2, back=.6, N=420, rings=12, c=(0, .15), it=1); v = M('#FFD98A', .4, .4)
    for q in (((0, -.24), (0, .3), (0, .92)), ((0, -.16), (.34, .14), (.74, .44)), ((0, -.16), (-.34, .14), (-.74, .44)), ((0, .22), (.12, .42), (.22, .72)), ((0, .22), (-.12, .42), (-.22, .72)), ((.24, .06), (.40, .02), (.62, .12)), ((-.24, .06), (-.40, .02), (-.62, .12))): pipe('v', [(q[0][0], -.10, q[0][1]), (q[1][0], -.095, q[1][1]), (q[2][0], -.03, q[2][1])], [.030, .022, .008], v, 6)
    pipe('s', [(0, 0, -.22), (.03, 0, -.52), (.14, 0, -.86)], [.045, .04, .055], M('#D9562A', .4, .5)); pose(-6, 18, 0)
@item
def it_acorn():
    lathe('n', [(0, -1.02), (.06, -.98), (.14, -.90), (.42, -.70), (.62, -.30), (.64, .10), (.58, .30), (0, .34)], grad([(0, '#8A4A18'), (.12, '#D98A38'), (.7, '#C8772C'), (1, '#A85E20')], -1, .3, 2, .18, 1, .1), 96, 8); c = bump(M('#8A5A30', .6, .2), 9, .3, .03); ball('c', (0, 0, .30), (.74, .74, .42), c, 64)
    for k in range(6):
        z = .06 + k * .115; R_ = .74 * max(0, 1 - ((z - .30) / .42) ** 2) ** .5; n = max(5, int(R_ * 26))
        for i in range(n): a = 2 * pi * (i + .5 * (k % 2)) / n; o = ball('s', (R_ * cos(a), R_ * sin(a), z), (.095, .05, .080), M(('#9A6838', '#B07C48')[(i + k) % 2], .5, .3), 12); o.rotation_euler.z = a + pi / 2
    pipe('s', [(0, 0, .68), (.02, 0, .86), (.12, 0, 1.02)], [.07, .06, .08], M('#7A4E28', .6, .1)); pose(6, 26, 0)
@item
def it_mushroom():
    cr = M('#FFF3DC', .45, .3, .2); lathe('s', [(0, -.98), (.34, -.98), (.50, -.80), (.48, -.50), (.34, -.14), (.30, .16), (0, .2)], cr, 64, 7); lathe('g', [(0, .0), (.72, .02), (.90, .06), (.60, .16), (0, .2)], M('#F0D29A', .6, .1), 96, 5); lathe('c', [(.86, .02), (.98, .04), (1.03, .14), (.95, .42), (.66, .74), (.30, .90), (0, .94)], grad([(0, '#B8602A'), (.5, '#CB6E2E'), (1, '#E89048')], 0, .95, 2, .16, 1, .12), 96, 7); shine((-.42, -.68, .60), .05); pose(8, 14, 0)
@item
def it_snowball():
    o = ball('b', (0, 0, 0), 1, None, 96); apply(o); lumps(o, .45, .16, 2); o.data.materials.append(bump(facing([(0, '#F9FCFF'), (.45, '#E3EEFB'), (.8, '#B5D0F0'), (1, '#7FA9DC')], .6, .15, .25), 10, .45, .04)); r = random.Random(5)
    for i in range(26): v = Vector((r.uniform(-1, 1), -r.uniform(.3, 1), r.uniform(-1, 1))).normalized(); s = r.uniform(.03, .075); ball('c', v * 1.01, s, M('#FFFFFF', .5, .2, .3, emit=(srgb('#FFFFFF'), .15)), 12)
@item
def it_cherry():
    r = gl('#E3152F', .07); P = [(0, -.52), (.24, -.50), (.50, -.24), (.54, .06), (.40, .36), (.15, .42), (0, .32)]; lathe('a', P, r, 72, 7).location = (-.46, 0, -.44); lathe('b', P, r, 72, 7).location = (.52, -.10, -.56); g = M('#6E9A3A', .4, .4)
    pipe('s', [(-.46, 0, -.08), (-.36, 0, .40), (.10, 0, .98)], [.035, .032, .05], g); pipe('t', [(.52, -.10, -.20), (.44, -.05, .40), (.10, 0, .98)], [.035, .032, .05], g); put(leaf('l', .52, 1.0, M('#4FA83A', .28, .8), .3, .2, .04), (.10, -.02, .96), (16, 68, 0)); shine((-.66, -.46, -.30), .06); shine((.32, -.56, -.42), .06)
@item
def it_icecream():
    w = bump(M('#E8A24E', .5, .3), 20, .15, .02); lathe('c', [(0, -1.55), (.06, -1.52), (.46, -.42), (.50, -.30), (.46, -.26), (0, -.28)], w, 96, 3); d = M('#C47A30', .5, .3)
    for k in range(-6, 7):
        for s in (-1, 1): pipe('w', [(R_ * cos(a), R_ * sin(a), z) for R_, a, z in ((.055 + .415 * t, -pi / 2 + k * .36 + s * (t - .5) * 1.5, -1.52 + 1.12 * t) for t in [i / 8 for i in range(9)])], .014, d, 2)
    def scoop(z, r, c, sd): o = melt('s', [ball('s', (0, 0, z), r, None)] + [ball('f', (r * .86 * cos(a), r * .86 * sin(a), z - r * .55), (r * .27, r * .27, r * .22), None) for a in [2 * pi * i / 11 + sd for i in range(11)]], None, .028, 5); lumps(o, .22, .05, 2); o.data.materials.append(M(c, .45, .3, .2))
    scoop(-.02, .60, '#FF8FBB', 0); scoop(.62, .50, '#8FE6C8', .3); ch = gl('#5A2A18', .1); melt('ch', [ball('t', (0, 0, .92), (.40, .40, .24), None)] + [ball('d', (.40 * cos(a), .40 * sin(a), .78 - l), (.09, .09, .13 + l * .6), None) for a, l in ((-2.6, .06), (-2.0, .16), (-1.4, .05), (-.8, .18), (-.2, .07), (.6, .1), (1.6, .1), (2.6, .1))], ch, .022, 5)
    for i in range(12): a = -pi * (i + .5) / 12; z = 1.0 + .07 * (i % 3); R_ = .34 - .06 * (i % 3); o = cyl('sp', (R_ * cos(a), R_ * sin(a), z), .020, .10, gl(('#FFC629', '#FF6FA8', '#48C0F4', '#FFFDF6')[i % 4]), seg=8, bevel=.006); o.rotation_euler = (0, 1 + i, a)
    ball('cy', (.06, -.02, 1.26), .17, gl('#E3152F', .08), 32); pose(4, 22, 0)
@item
def it_melon():   # a thick slice: red, pale, green
    p = lambda r: corners([(r * cos(a), r * sin(a)) for a in [pi + pi * i / 48 for i in range(49)]], .04, 2); sl = lambda r, d, m, y=0: put(slab('s', p(r), d, m, .05), (0, y, 0)); sl(1.06, .56, bump(grad([(0, '#1F7A34'), (1, '#3FA84A')], -1, 0, 2, .3, .8), 8, .1)); sl(.97, .60, M('#E6F6B8', .4, .5)); sl(.88, .64, grad([(0, '#FF6A70'), (.3, '#F93A4C'), (1, '#F42C42')], -.9, 0, 2, .25, .8, .15))
    s = gl('#2B1A18', .1)
    for x, z, t in ((-.52, -.20, 30), (-.18, -.26, 10), (.18, -.26, -10), (.52, -.20, -30), (-.34, -.52, 24), (0, -.58, 0), (.34, -.52, -24)): put(ball('sd', (0, 0, 0), (.045, .03, .080), s, 16), (x, -.325, z), (0, t, 0))
    pose(-14, -24, 14)
@item
def it_lemon():
    o = lathe('l', [(0, -1.12), (.10, -1.10), (.19, -1.0), (.36, -.86), (.66, -.50), (.76, 0), (.66, .50), (.36, .84), (.17, .94), (0, .96)], bump(gl('#FFDC22', .24), 24, .30, .03), 128, 8); pipe('s', [(0, 0, .94), (.0, 0, 1.08)], [.07, .055], M('#6E9A3A', .6, .1)); put(leaf('l', .46, .92, M('#4FA83A', .28, .8), .3, .22, .04), (0, -.02, 1.0), (16, -66, 0)); pose(0, 50, 0)
work()
