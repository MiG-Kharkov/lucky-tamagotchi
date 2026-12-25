# The dojo inside: a high hall of warm wood, morning sun through the paper windows, a round window with Mount Fuji, a
# paper door, a scroll in its alcove, a big drum, a bonsai, a wooden training partner.  One look: day.
# The things keep the old drawing's places (js/zones/loc-dojoHall.js moves their parts).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from castle import *

def main():
    OUT, LIGHT, PX, SPP, ONLY = args(); W = World(PX, 'day'); want = lambda *n: not ONLY or any(k in ONLY for k in n); rnd = random.Random(31); G = W.G
    sky_light(W, (1.0, .90, .80), (.80, .86, 1.0), .42); W.sc.view_settings.exposure = .58
    B = 18.0; yB = B - W.D; u = B / W.k; P = lambda x, y, dy=0.0: W.at(x, y, B + dy)      # a point of the back wall
    sun_from(W, -84, 27, 9.0, (1.0, .80, .54), 1.2)
    cedar = wood('cedar', srgb('#B0744A'), srgb('#7E4E30'), 'Z', .5, .15); cedx = wood('cedx', srgb('#B0744A'), srgb('#7E4E30'), 'X', .5, .15); dark = wood('darkx', srgb('#6E4A3A'), srgb('#4C3228'), 'X', .45, .2); darkz = wood('darkz', srgb('#6E4430'), srgb('#4A2C20'), 'Z', .45, .2); lightw = wood('lightx', srgb('#E0B07C'), srgb('#C48E58'), 'X', .5, .1)
    plaster = mat('plaster', srgb('#F6E4D2'), .95, noise_amt=.07, noise_scale=1.2); gold = mat('gold', srgb('#E9B04A'), .3, metal=1.0); black = mat('black', srgb('#2B2226'), .4, coat=.3)
    paper = mat('paper', srgb('#FFF6E4'), .9, emit=((1.0, .88, .70), 1.15)); paper2 = mat('paper2', srgb('#FFF6E4'), .9, emit=((1.0, .84, .62), 1.7))
    CEIL = 9.2
    def lattice(name, group, x0, y0, x1, y1, cols, rows, dy, m, pm, th=.05, back=True):   # paper behind thin bars, by the drawing's corners
        a, b = P(x0, y1, dy), P(x1, y0, dy); c = (a + b) / 2; w, h = b.x - a.x, b.z - a.z
        if back: W.put(group, box(name + 'p', c + Vector((0, .03, 0)), (w, .02, h), pm, bevel=0))
        W.put(group, boxes(name, [((a.x + w * i / cols, c.y, c.z), (th, .05, h)) for i in range(cols + 1)] + [((c.x, c.y, a.z + h * j / rows), (w, .05, th)) for j in range(rows + 1)], m, .008))
    if want('ground'):
        bs, cl = [], []; w = .5
        for i in range(-34, 35):
            y = -3.7 - rnd.random() * 3
            while y < yB: l = rnd.uniform(3.4, 6); y1 = min(y + l, yB + .1); v = rnd.uniform(.8, 1.08); bs.append(((i * w, (y + y1) / 2, -.05), (w - .012, y1 - y - .01, .1))); cl.append((v, v * rnd.uniform(.95, 1.0), v * rnd.uniform(.9, .98))); y = y1
        W.put('ground', boxes('floor', bs, wood('boards', srgb('#D9A067'), srgb('#AE7244'), 'Y', .26, .35, by_board=True, bump=.08), .010, cl), box('under', (0, 4, -.2), (40, 40, .1), black, bevel=0))
        # the back wall, with a round hole and the door's opening
        th = .3; wall = box('wall', (0, yB + th / 2, CEIL / 2), (40, th, CEIL), plaster, bevel=0); rc = P(200, 322); RR = 58 * u
        h1 = cyl('h1', (rc.x, yB + .15, rc.z), RR, 2, None, rot=(1.5708, 0, 0), seg=96, bevel=0); a, b = P(14, 497), P(102, 371); h2 = box('h2', ((a.x + b.x) / 2, yB, (a.z + b.z) / 2), (b.x - a.x, 2, b.z - a.z), None, bevel=0)
        for q, h in (('b1', h1), ('b2', h2)): m = wall.modifiers.new(q, 'BOOLEAN'); m.object = h; m.operation = 'DIFFERENCE'; h.hide_render = True
        W.put('ground', wall); ring = [([rc + Vector((math.cos(i / 64 * 6.2832) * RR, -.06, math.sin(i / 64 * 6.2832) * RR)) for i in range(67)], .13)]; W.put('ground', tubes('ring', ring, mat('ringm', srgb('#7A4A30'), .4, coat=.4), 5))
        W.put('ground', boxes('ringb', [((rc.x, yB + .02, rc.z), (RR * 2, .05, .035)), ((rc.x - RR * .42, yB + .02, rc.z), (.035, .05, RR * 1.8)), ((rc.x + RR * .42, yB + .02, rc.z), (.035, .05, RR * 1.8))], darkz, .006))
        # posts and beams
        for x in (-152, -8, 118, 282, 410, 552): p = P(x, 500); W.put('ground', box(f'post{x}', (p.x, yB - .12, CEIL / 2), (.36, .36, CEIL), cedar, bevel=.03), box(f'sock{x}', (p.x, yB - .12, .12), (.5, .5, .24), mat('sock', srgb('#8E867F'), .9), bevel=.03))
        for z, t in ((P(0, 256).z, .26), (P(0, 200).z, .22), (.16, .3)): W.put('ground', box(f'beam{z:.1f}', (0, yB - .16, z), (40, .3, t), cedx, bevel=.03))
        W.put('ground', box('wains', (0, yB - .05, .62), (40, .1, .9), lightw, bevel=.01)); wain = W.groups['ground'][-1]; m = wain.modifiers.new('d', 'BOOLEAN'); m.object = h2; m.operation = 'DIFFERENCE'
        # paper over the beam, all along the hall
        for a_, b_ in ((-146, -14), (-2, 112), (124, 276), (288, 404), (416, 546)): lattice(f'tr{a_}', 'ground', a_, 206, b_, 250, 9 if b_ - a_ > 120 else 8, 2, -.06, cedar, paper, .045)
        # great paper windows in the left bay, bamboo leaves behind them throw their shade
        lattice('wl', 'ground', -142, 292, -18, 486, 5, 6, -.08, cedar, paper2, .055)
        sh = []; lf = leaf_mesh('shl', mat('shade', srgb('#D9B98A'), 1, emit=((.80, .62, .38), .9)), .18, 1, 0)
        for _ in range(130): x, y = rnd.choice([rnd.gauss(-104, 14), rnd.gauss(-50, 16)]), rnd.uniform(296, 470); sh.append((P(max(-138, min(-22, x)), y, -.055), rnd.uniform(.35, .75), Matrix.Rotation(1.5708, 3, 'X') @ Matrix.Rotation(rnd.gauss(2.6, .5) * rnd.choice((1, -1)), 3, 'Z'), 0))
        W.put('ground', *scatter('shades', [lf], sh))
        # the ceiling: boards, cross beams, two long ones
        W.put('ground', box('ceil', (0, 3, CEIL + .1), (40, 32, .1), wood('cb', srgb('#A68E74'), srgb('#7E6852'), 'X', .6), bevel=0), *[box(f'cr{y}', (0, y, CEIL - .16), (40, .34, .42), dark, bevel=.04) for y in (-5, -1.6, 1.8, 5.2, 8.6, 11.6)], *[box(f'cl{x}', (x, 3, CEIL - .42), (.42, 32, .36), darkz if False else wood(f'cly{x}', srgb('#6E4430'), srgb('#4A2C20'), 'Y', .45, .2), bevel=.04) for x in (-7.4, 7.4)])
        # the wall to the left with its high lattice: the sun comes in here
        xl = -11.4; op = box('op', (xl, 3.2, 3.5), (2, 9.4, 4.6), None, bevel=0); op.hide_render = True; lw = box('lwall', (xl, 2, CEIL / 2), (.3, 34, CEIL), plaster, bevel=0); m = lw.modifiers.new('b', 'BOOLEAN'); m.object = op; m.operation = 'DIFFERENCE'; W.put('ground', lw)
        W.put('ground', boxes('lbars', [((xl, y, 3.5), (.12, .13, 4.6)) for y in np.linspace(-1.5, 7.9, 9)] + [((xl, 3.2, z), (.12, 9.4, .12)) for z in np.linspace(1.2, 5.8, 5)], cedar, .01)); W.put('ground', box('rwall', (11.9, 2, CEIL / 2), (.3, 34, CEIL), plaster, bevel=0), box('fwall', (0, -16, CEIL / 2), (40, .3, CEIL), plaster, bevel=0))
        # mats of rush where one trains, edged with rose silk
        tm = wood('tatami', srgb('#C9C98A'), srgb('#AFB070'), 'X', .85, 0, 2.2, bump=.12); ed = mat('silk', srgb('#C4788F'), .6, noise_amt=.2, noise_scale=30)
        for ix in (-1, 0, 1):
            for iy in range(3): c = Vector((ix * 1.36, -1.25 + iy * 2.5, .045)); W.put('ground', box(f't{ix}{iy}', c, (1.33, 2.46, .09), tm, bevel=.02), *[box(f'e{ix}{iy}{sg}', c + Vector((sg * .60, 0, .003)), (.13, 2.46, .094), ed, bevel=.02) for sg in (-1, 1)])
        # the alcove: a step of dark polished wood under the scroll; its low table with ink, a cushion before it
        a, b = P(290, 500), P(402, 500); W.put('ground', box('step', ((a.x + b.x) / 2, yB - .55, .16), (b.x - a.x, 1.0, .32), dark, bevel=.04))
        # a name board over the door with Lucky's crest, belts on their rod, wooden swords
        c = P(58, 322, -.12); W.put('ground', box('board', c, (2.5, .12, .95), darkz, bevel=.04), box('boardi', c + Vector((0, -.05, 0)), (2.25, .06, .72), lightw, bevel=.02))
        for dx, dz, rx, rz in ((0, -.10, .20, .17), (-.11, .17, .062, .18), (.11, .17, .062, .18)): o = ball('crest', c + Vector((dx, -.09, dz)), .1, gold, 20); o.scale = (rx, .04, rz); W.put('ground', o)
        for sg in (-1, 1): W.put('ground', *scatter(f'crb{sg}', [daisy_mesh(f'crf{sg}', '#E46F9C', '#FFD66B', 5, .62)], [(c + Vector((sg * .75, -.10, 0)), .22, (1.5708, 0, 0), 0)]))
        a, b = P(424, 318, -.18), P(540, 318, -.18); W.put('ground', cyl('rod', (a + b) / 2, .055, b.x - a.x, dark, rot=(0, 1.5708, 0), seg=20))
        for i, c_ in enumerate(['#F7F2EA', '#F6C93E', '#F08A3C', '#4FA05A', '#3F7FD0', '#2E2A33']):
            q = a + (b - a) * (.10 + i * .16); vs, fs = [], []; N = 14
            for j in range(N + 1): t = j / N; zz = -t * (1.7 + .15 * (i % 3)); yy = -.07 - .03 * math.sin(t * 5 + i); vs += [(q.x - .12, yy + q.y, q.z + .05 + zz), (q.x + .12, yy + q.y - .02 * math.sin(t * 7), q.z + .05 + zz)]
            fs = [(j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2) for j in range(N)]; o = mesh(f'belt{i}', vs, fs, mat(f'bm{i}', srgb(c_), .75)); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .03; W.put('ground', o)
        for i, y in enumerate((402, 420, 438)): a, b = P(428, y, -.25), P(538, y - 3, -.25); W.put('ground', tubes(f'sw{i}', [([a, (a + b) / 2 + Vector((0, 0, .06)), b], [.05, .055, .035])], cedx, 4), lathe(f'gd{i}', [(0, .02), (.11, .02), (.11, -.02), (0, -.02)], black, 20, a + (b - a) * .27, (0, 1.5708, 0)))
        W.put('ground', boxes('rack', [(tuple(P(x, 420, -.16)), (.12, .22, 2.1)) for x in (446, 520)], darkz, .02))
    if want('view'):   # what is outside: a bright garden with Fuji
        sky_ = bpy.data.materials.new('vsky'); sky_.use_nodes = True; t = sky_.node_tree; t.nodes.clear(); o_, e_, co, sp, rp = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeSeparateXYZ'), t.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = .46; rp.color_ramp.elements[0].color = (*srgb('#FFDCE4'), 1); rp.color_ramp.elements[1].position = .60; rp.color_ramp.elements[1].color = (*srgb('#8CC8F2'), 1)
        t.links.new(co.outputs['Generated'], sp.inputs[0]); t.links.new(sp.outputs[2], rp.inputs[0]); t.links.new(rp.outputs[0], e_.inputs[0]); e_.inputs[1].default_value = 1.35; t.links.new(e_.outputs[0], o_.inputs[0]); W.put('view', mesh('sky', [(-80, 90, -40), (80, 90, -40), (80, 90, 60), (-80, 90, 60)], [(0, 1, 2, 3)], sky_, False))
        W.put('view', fuji('vf', W, (188, 294), 330, 80, '#4F6AC2', '#6F8AD6', '#FFFFFF', '#C3CCF0', .34, .72)); lawn = mat('lawn', srgb('#8FC060'), .9, emit=(srgb('#8FC060'), .35)); W.put('view', mesh('lawn', [(-40, yB + .5, -.4), (40, yB + .5, -.4), (70, 88, -.4), (-70, 88, -.4)], [(0, 1, 2, 3)], lawn, False))
        pm = petal_mat('vp', PINKS, .4, .5); pl = []
        for x, d, r in ((150, 60, 3.0), (172, 64, 2.4), (228, 60, 2.8), (250, 58, 3.2), (206, 66, 2.0), (30, 40, 3.0), (92, 42, 3.4)):
            c = Vector(((x - 200) * d / W.k, d - W.D, r * .7 - .4))
            for _ in range(130): v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized() * rnd.random() ** .3; pl.append((c + Vector((v.x * r * 1.1, v.y * r, v.z * r * .8)), rnd.uniform(.5, .8), (rnd.random() * 6, rnd.random() * 6, 0), rnd.randrange(3)))
        W.put('view', *scatter('orch', [blossoms(f'vb{k}', pm, 10, .6, 21 + k) for k in range(3)], pl)); A = lambda x, y, dd=0: W.at(x, y, 23 + dd)
        W.put('view', *sakura('br', [([A(290, 268), A(258, 284), A(226, 290), A(200, 284)], .16, .03, 9, .2), ([A(262, 284), A(244, 306), A(236, 330)], .08, .02, 6, .3)], mat('vbark', srgb('#5E4238'), .9), pm, 5, bunch=.26, twig=(.4, 1.0), per=8, spread=.16), *sakura('br2', [([A(104, 520), A(96, 450), A(84, 410), A(70, 384)], .34, .08, 12, .4)], bpy.data.materials['vbark'], pm, 6, bunch=.3, twig=(.6, 1.4), per=12, spread=.24))
    # the paper door: two leaves, one slides
    def leaf_(group, x, dy):
        a, b = P(x, 494, dy), P(x + 46, 368, dy); c = (a + b) / 2; w_, h = b.x - a.x, b.z - a.z; W.put(group, box('fr', c + Vector((0, .03, 0)), (w_, .02, h), paper, bevel=0), boxes('frm', [((a.x + .06, c.y, c.z), (.13, .09, h)), ((b.x - .06, c.y, c.z), (.13, .09, h)), ((c.x, c.y, b.z - .06), (w_, .09, .13)), ((c.x, c.y, a.z + .06), (w_, .09, .13)), ((c.x, c.y, a.z + h * .21), (w_, .08, .10))], darkz, .012), box('kick', (c.x, c.y + .0, a.z + h * .11), (w_ - .2, .04, h * .18), lightw, bevel=.01),
              boxes('gr', [((a.x + w_ * i / 3, c.y, a.z + h * .60), (.035, .04, h * .76)) for i in (1, 2)] + [((c.x, c.y, a.z + h * (.21 + .79 * j / 5)), (w_ - .2, .04, .035)) for j in range(1, 5)], cedar, .004), ball('pull', (a.x + (w_ - .06 if x < 40 else .06) + (.0), c.y - .05, a.z + h * .45), (.045, .02, .10), gold, 16))
    if want('leaf0'): leaf_('leaf0', 12, -.02)
    if want('leaf1'): leaf_('leaf1', 57, -.14)
    # two paper lanterns from the beam
    lp = petal_mat('lpaper', [srgb('#F0567E'), srgb('#F7779A')], .35, .35)
    for k, x in enumerate((100, 300)):
        if want(f'lan{k}'): W.put(f'lan{k}', *chochin(f'lan{k}', P(x, 256, -1.6), 1.25, lp, black, gold))
        l = bpy.data.lights.new('ll', 'POINT'); l.energy = 34; l.color = (1, .60, .42); l.shadow_soft_size = .3; link(bpy.data.objects.new('ll', l)).location = P(x, 300, -2.4)
    # the scroll: its rod stays, the paper rolls up
    if want('rod'): W.put('rod', cyl('sr', P(337, 374, -.2), .075, 54 * u, dark, rot=(0, 1.5708, 0), seg=20), *[ball(f'sk{s}', P(337 + s * 28, 374, -.2), .10, gold, 16) for s in (-1, 1)], tubes('cord', [([P(319, 372, -.2), P(337, 357, -.16), P(355, 372, -.2)], .018)], mat('cord', srgb('#B0305E'), .7), 2), cyl('nail', P(337, 357, -.12), .05, .2, gold, rot=(1.5708, 0, 0), seg=14))
    if want('paperr'):
        a, b = P(314, 462, -.17), P(360, 376, -.17); c = (a + b) / 2; w_, h = b.x - a.x, b.z - a.z; W.put('paperr', box('sb', c, (w_, .03, h), mat('brocade', srgb('#D8668E'), .7, noise_amt=.35, noise_scale=14, color2=srgb('#B8436E')), bevel=.005), box('sp', c + Vector((0, -.02, -.02)), (w_ * .74, .02, h * .80), mat('rice', srgb('#FFF8E8'), .9, emit=((1, .95, .85), .12)), bevel=0), cyl('sr2', P(337, 462, -.2), .10, 54 * u, dark, rot=(0, 1.5708, 0), seg=20), *[ball(f'sk{s}', P(337 + s * 28, 462, -.2), .12, gold, 16) for s in (-1, 1)])
    if want('table'):
        c = P(337, 482, -.75); z0 = .34; W.put('table', box('tt', (c.x, c.y, z0 + .46), (1.9, .62, .08), dark, bevel=.03), *[box(f'tl{s}', (c.x + s * .78, c.y, z0 + .22), (.1, .5, .44), dark, bevel=.02) for s in (-1, 1)], box('ink', (c.x - .45, c.y - .08, z0 + .55), (.42, .30, .1), black, bevel=.03), tubes('brush', [([(c.x + .05, c.y - .1, z0 + .55), (c.x + .75, c.y - .05, z0 + .62)], [.03, .022])], cedx, 3), lathe('vase', [(0, 0), (.12, 0), (.19, .14), (.15, .30), (.06, .40), (.08, .46), (.05, .46)], mat('cel', srgb('#7FB8A8'), .2, coat=.8), 32, (c.x + .62, c.y + .08, z0 + .5)))
    # the big drum on its stand
    DB = G(56, 583) + Vector((0, 0, .095)); s_ = W.unit(583)
    if want('dstand'):
        W.put('dstand', *[tubes(f'dx{y}', [([DB + Vector((-.52, y, .04)), DB + Vector((.42, y, .72))], .062), ([DB + Vector((.52, y, .04)), DB + Vector((-.42, y, .72))], .062)], darkz, 4) for y in (-.32, .32)], *[tubes(f'dy{x}', [([DB + Vector((x, -.42, .06)), DB + Vector((x, .42, .06))], .05)], darkz, 4) for x in (-.5, .5)])
    if want('drum'):
        turn = Matrix.Rotation(math.radians(24), 3, 'Z') @ Matrix.Rotation(math.radians(90), 3, 'X'); c = DB + Vector((0, 0, .92)); R = .56; lac = wood('lac', srgb('#C2402A'), srgb('#8E2A1E'), 'Z', .3, .6, bump=.05); skin = mat('skin', srgb('#F7E8CF'), .7, noise_amt=.06, noise_scale=3)
        T3 = lambda v: c + turn @ Vector(v); W.put('drum', lathe('body', [(R * .93, -.55), (R * 1.08, -.30), (R * 1.13, 0), (R * 1.08, .30), (R * .93, .55)], lac, 64, c, turn.to_euler()))
        for sg in (-1, 1): W.put('drum', lathe(f'sk{sg}', [(0, sg * .565), (R * .90, sg * .565), (R * .965, sg * .555), (R * .985, sg * .52), (R * 1.0, sg * .46)], skin, 64, c, turn.to_euler()), *[ball('nail', T3((math.cos(i / 26 * 6.2832) * R * 1.005, math.sin(i / 26 * 6.2832) * R * 1.005, sg * .49)), .022, black, 8) for i in range(26)])
        W.put('drum', lathe('band', [(R * 1.075, -.34), (R * 1.10, -.33), (R * 1.115, -.27), (R * 1.09, -.26)], gold, 64, c, turn.to_euler()), lathe('band2', [(R * 1.075, .34), (R * 1.10, .33), (R * 1.115, .27), (R * 1.09, .26)], gold, 64, c, turn.to_euler()))
        crest = daisy_mesh('mon', '#E8608E', '#FFD66B', 5, .44); W.put('drum', *scatter('monp', [crest], [(T3((0, 0, .572)), .27, turn, 0)]))   # a cherry blossom on the skin
        ringm = lathe('rg', [(.07, .012), (.085, 0), (.07, -.012)], gold, 24, T3((-R * 1.13, 0, 0)), (0, 0, 0)); W.put('drum', ringm)
    if want('sticks'): W.put('sticks', *[tubes(f'st{i}', [([G(100 + i * 9, 588 + i * 3) + Vector((0, 0, .12)), G(94 + i * 8, 588 + i * 3) + Vector((-.06, .12, .74))], [.032, .024])], lightw, 4) for i in range(2)])
    # the bonsai: an old little pine on a stand
    BB = G(47, 676) + Vector((0, 0, .095))
    if want('pot'):
        W.put('pot', box('st', BB + Vector((0, 0, .10)), (.72, .44, .045), dark, bevel=.012), *[box(f'sl{x}{y}', BB + Vector((x * .30, y * .16, .045)), (.05, .05, .09), dark, bevel=.008) for x in (-1, 1) for y in (-1, 1)]); po = lathe('pt', [(0, 0), (.20, 0), (.24, .03), (.275, .12), (.29, .125), (.29, .15), (.26, .15), (.25, .12), (0, .12)], mat('potm', srgb('#3F70B4'), .22, coat=.9, noise_amt=.12, noise_scale=5), 48, BB + Vector((0, 0, .125))); po.scale = (1.05, .72, 1); W.put('pot', po)
        q = lambda x, z, y=0: BB + Vector((x, y, z)); W.put('pot', tubes('btr', [([q(.02, .24), q(-.08, .34), q(.04, .44, -.02), q(-.02, .56)], [.062, .05, .038, .02]), ([q(-.04, .36), q(-.16, .42, -.03), q(-.22, .45, -.03)], [.03, .02, .01]), ([q(.03, .43), q(.15, .49, -.02), q(.22, .50, -.02)], [.03, .018, .01])], mat('bbk', srgb('#7A5238'), .9, noise_amt=.45, noise_scale=30), 4))
        mo = petal_mat('bmo', [srgb('#5E943A'), srgb('#8AB84E')], .1, .02); W.put('pot', ball('bms', BB + Vector((0, 0, .245)), (.26, .17, .035), mat('bm0', srgb('#4E7E2E'), 1), 24), *scatter('bm', [leaf_mesh('bml', mo, .6, 1, .3)], [(BB + Vector((math.cos(a) * r * .26, math.sin(a) * r * .17, .245 + .035 * (1 - r * r) ** .5)), rnd.uniform(.014, .026), (rnd.uniform(0, 1.2), rnd.uniform(-.5, .5), rnd.random() * 6), 0) for a, r in [(rnd.random() * 6.28, rnd.random() ** .5) for _ in range(900)]]))
    PADS = [(-.22, .46, .150), (.22, .52, .155), (-.03, .60, .165), (.10, .40, .09)]
    if want('foliage'):
        nd = petal_mat('needle', [srgb(c) for c in ('#2E6A38', '#468A42', '#74AE54')], .15, .03); nb = blossoms('nbl', nd, 16, .40, 8); pl = []
        for x, z, r in PADS:
            for _ in range(380): v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized() * rnd.random() ** .33; pl.append((BB + Vector((x + v.x * r, v.y * r * .72, z + abs(v.z) * r * .42)), rnd.uniform(.018, .034), (rnd.random() * 6, rnd.random() * 6, 0), 0))
        W.put('foliage', *scatter('needles', [nb], pl))
    if want('blooms'):
        pm = petal_mat('bbl', PINKS, .3, .15); W.put('blooms', *scatter('bb', [daisy_mesh('bbf', '#FF9CC4', '#FFE27A', 5, .62)], [(BB + Vector((x + math.cos(a) * r * .85, -r * .55 - .02, z + .05 + math.sin(a) * r * .3)), .030, (1.2, 0, a), 0) for x, z, r in PADS for a in [rnd.random() * 6.28 for _ in range(6)]]))
    # the training partner: a log with arms, a face and a headband
    TB = G(351, 672) + Vector((0, 0, .095)); t = lambda x, z, y=0.0: TB + Vector((x, y, z)); logm = wood('logm', srgb('#D9A468'), srgb('#B07A44'), 'Z', .4, .3); endm = mat('endm', srgb('#EBC48C'), .7, noise_amt=.25, noise_scale=30)
    if want('dfoot'): W.put('dfoot', lathe('df', [(0, .07), (.30, .07), (.34, .05), (.35, 0), (0, 0)], dark, 48, TB))
    if want('dummy'):
        W.put('dummy', lathe('log', [(0, 1.40), (.07, 1.395), (.125, 1.365), (.158, 1.31), (.168, 1.24), (.168, .10), (.15, .04), (0, .04)], logm, 48, TB))
        for z in (.40, .66): W.put('dummy', lathe(f'gr{z}', [(.169, z + .012), (.174, z), (.169, z - .012)], dark, 48, TB))
        for (x0, z0), (x1, z1), y in (((-.10, .90), (-.40, 1.0), -.08), ((-.10, .82), (-.38, .74), -.10), ((-.10, .56), (-.44, .56), -.10)):
            a, b = t(x0, z0, y), t(x1, z1, y - .10); W.put('dummy', tubes(f'arm{z0}', [([a, (a + b) / 2, b], [.042, .036, .030])], logm, 5), ball(f'an{z0}', b, .032, endm, 14))
        W.put('dummy', tubes('leg', [([t(-.05, .34, -.08), t(-.22, .28, -.12), t(-.28, .12, -.12)], [.042, .038, .034])], logm, 5), tubes('band', [([t(math.cos(i / 40 * 6.2832) * .176, 1.225, math.sin(i / 40 * 6.2832) * .176) for i in range(43)], .030)], mat('bnd', srgb('#E8447A'), .7), 3))
        bm_ = bpy.data.materials['bnd']
        for k, (dx, dz) in enumerate(((.24, .10), (.20, -.10))): vs = [tuple(t(.16, 1.225 + .03, .02)), tuple(t(.16, 1.225 - .03, .02)), tuple(t(.16 + dx * .6, 1.225 + dz * .4 - .03, .0)), tuple(t(.16 + dx * .6, 1.225 + dz * .8 + .04, .0)), tuple(t(.16 + dx, 1.225 + dz - .05, .02)), tuple(t(.16 + dx, 1.225 + dz + .05, .02))]; o = mesh(f'tail{k}', vs, [(0, 1, 2, 3), (3, 2, 4, 5)], bm_); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; W.put('dummy', o)
        eye = mat('eye', srgb('#3A2216'), .15, coat=1.0); f = lambda x, z, d=.0: t(x, z, -(.168 ** 2 - x * x) ** .5 - d)
        for sg in (-1, 1): W.put('dummy', ball('ey', f(sg * .062, 1.085), (.024, .014, .030), eye, 16), ball('gl', f(sg * .062 - .008, 1.097, .013), .007, mat('w', (1, 1, 1), .3, emit=((1, 1, 1), .8)), 8), ball('chk', f(sg * .105, 1.03, -.004), (.026, .010, .016), mat('blush', srgb('#F08A8E'), .9), 14))
        W.put('dummy', tubes('smile', [([f(x, 1.035 - .022 * (1 - (x / .04) ** 2), .003) for x in (-.04, -.02, 0, .02, .04)], .0065)], eye, 2))
    # a soft sky-lit wash from where we stand
    l = bpy.data.lights.new('front', 'AREA'); l.energy = 640; l.color = (1, .92, .84); l.size = 9; o = link(bpy.data.objects.new('front', l)); o.location = (-3, -9, 6.5); o.rotation_euler = (Vector((0, 6, 1.5)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    l = bpy.data.lights.new('winl', 'AREA'); l.energy = 420; l.color = (1, .86, .66); l.shape = 'RECTANGLE'; l.size = 4; l.size_y = 5; o = link(bpy.data.objects.new('winl', l)); o.location = (-10.6, 5, 3.4); o.rotation_euler = (Vector((1, 3, .6)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    room = ['ground']; things = ['drum', 'dstand', 'pot', 'foliage', 'dummy', 'dfoot', 'table', 'lan0', 'lan1', 'sticks', 'leaf0', 'leaf1', 'paperr', 'rod']; W.casts = {'ground': things}; W.casts.update({k: [q for q in room] for k in things + ['blooms', 'view'] if k != 'view'})
    render(W, OUT, ONLY, SPP)
if __name__ == '__main__': main()
