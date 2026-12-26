# Cake Tower: the layers of the cake from the side (a straight bar cut out of an endless one: the same along its whole length, so the game may
# cut it anywhere), the stand, the cherry and the baker's hook.
#   run.sh games_layers.py <out dir> <names or groups: layers, tower> [scale 2] [samples 64]
# A layer is 400 × 96: its body from row TOP to the bottom of the picture; above TOP the upper side seen a little from above and what lies on it.
# The next layer's bottom goes on this one's row TOP. The pattern repeats every 400 pixels: two pictures side by side make a longer layer.
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); BORROWED = True
exec(compile(open(f'{HERE}/games_props.py').read(), 'props', 'exec'))
HO = holiday(); stuff, enamel, HR = HO['stuff'], HO['enamel'], HO['RND']
EL, TOP = 8, 30; ZT = (96 - TOP) / 100 / cos(rad(EL)); DEEP = 1.0; X_ = 3.2

# ---- light that is the same everywhere along the bar: suns instead of lamps ----
def sun(name, frm, p, col, angle): l = bpy.data.lights.new(name, 'SUN'); l.energy = p; l.color = col; l.angle = rad(angle); o = link(bpy.data.objects.new(name, l)); o.location = frm; aim(o, (0, 0, 0)); KEEP.add(o); o.visible_glossy = angle < 40   # the wide ones would be seen as big round spots
for l_ in ('key', 'fill', 'low', 'rim'): bpy.data.objects[l_].hide_render = True
sun('s-key', (-2.6, -4.6, 5.0), 2.0, (1, .94, .85), 20); sun('s-gloss', (0, -3.4, 5), 1.0, (1, .97, .92), 5); sun('s-fill', (4, -5, 1.2), .55, (.93, .95, 1), 60); sun('s-low', (0, -4, -3), .35, (1, .92, .86), 60); sun('s-rim', (2.5, 5, 4.5), 1.1, (1, .93, .84), 30)

# ---- parts of a layer: x along the bar, y 0 its front, z 0 its bottom ----
def prism(prof, m, name='bar'):   # a profile (y, z), from the back over the front to the back, pulled along x
    n = len(prof); vs = [(x, y, z) for x in (-X_, X_) for y, z in prof]; return mesh(name, vs, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], m)
def bar(z0, z1, m, y=0, r=.02, bulge=0):
    if not z0: z0 = -.06   # down past the edge of the picture
    pr = [(DEEP, z0), (y + r, z0)] + [(y + r - r * sin(a) - bulge * sin(pi * k), z0 + (z1 - z0) * k) for k, a in ((i / 12, min(pi / 2, i / 12 * (z1 - z0) / r, (12 - i) / 12 * (z1 - z0) / r)) for i in range(13))] + [(y + r, z1), (DEEP, z1)]; return prism(pr, m)
def crumb(c, c2=None, holes=.55): return stuff(c, c2, 7, rough=.8, bump=holes, dist=.03, bscale=17, sub=.12, coat=.05, emit=.10, detail=3)
def cream(c, **k): return M(c, .38, .4, .15, **k)
def gloss(c): return M(c, .16, 1, .10)
def dull(m):   # the same without gloss: the upper side is seen so flat that it would only show the sky
    d = m.copy(); b = d.node_tree.nodes['Principled BSDF']; b.inputs['Coat Weight'].default_value = 0; b.inputs['Specular IOR Level'].default_value = 0; b.inputs['Roughness'].default_value = .9; b.inputs['Transmission Weight'].default_value = 0; return d
def row(n, f, off=.5):   # n things at even steps in the picture, and their copies past its ends
    for i in range(-n, 2 * n):
        x = -2 + 4 * (i + off) / n
        if abs(x) < X_ - .2: f(x, i % n)
def glaze(m, n=10, drop=.20, seed=1, t=.045, z=ZT, lip=.06):   # poured over the top, it runs down the front in drops
    k = random.Random(seed); D = [(k.uniform(.35, 1), k.uniform(-.10, .10)) for _ in range(n)]; N = 1280; P = 20; vs, fs = [], []
    for j in range(N + 1):
        x = -X_ + 2 * X_ * j / N; u = ((x + 2) / 4 * n) % n; i = int(u); q = (u % 1 - .5 - D[i][1]) * 2; d = max(0, 1 - abs(q) ** 2.4) ** .7 * D[i][0]; e = z - lip - .045 - drop * d
        pr = [(DEEP, z), (.4, z), (.05, z), (.018, z - .003), (-.012, z - .016), (-.032, z - .036)]
        for i_ in range(1, 12): v = i_ / 11; h = z - .036 + (e + .02 - z + .036) * v; pr.append((-.032 - (t - .032) * sin(pi * min(1, v * 1.4) / 2) - .022 * d * math.exp(-((h - e - .05) / .05) ** 2), h))
        pr += [(-t * .8 - .016 * d, e + .006), (-t * .3, e), (.02, e + .012)]; vs += [(x, *p) for p in pr]
    P = len(pr)
    for j in range(N):
        for i in range(P - 1): fs.append((j * P + i, j * P + i + 1, (j + 1) * P + i + 1, (j + 1) * P + i))
    o = mesh('glaze', vs, fs, m); o.data.materials.append(dull(m))
    for q, f in enumerate(o.data.polygons): f.material_index = int(q % (P - 1) < 2)
    return o
def dollop(x, y, z, s, m): o = lathe('dol', [(0, 0), (.8, 0), (1, .22), (.86, .62), (.45, 1.0), (.12, 1.32), (0, 1.38)], m, 40, 3, lambda a, h: 1 + .12 * cos(6 * a + h * 2.4)); return put(o, (x, y, z), (0, 0, x * 70), s)
def side(pts, h, m, x, z, rot=0, y=0, s=1, c=(0, 0)): return put(puff('sd', pts, h, m, k=2.6, back=.3, c=c, N=90, rings=8), (x, y, z), (0, rot, 0), s)   # a flat thing pressed on the front
def shade_(a):   # the last rows a little darker: the layer stands on the one below
    print('Time: rows covered', [int(i) for i in np.where((a[..., 3] > .97).all(1))[0]][:1], [int(i) for i in np.where((a[..., 3] > .97).all(1))[0]][-1:]); r = np.arange(96); k = 1 - .22 * np.clip((r - 84) / 12, 0, 1) ** 1.5; return np.concatenate([a[..., :3] * k[:, None, None], a[..., 3:]], 2).astype(np.float32)
def layer_(f): return pic('layers', 400, 96, EL, at=(0, .48), then=shade_, name=f.__name__.rstrip('_').replace('_', '-'))(f)

@layer_
def lay_sponge():
    s = crumb('#F5BE62', '#E6A548'); bar(0, .25, s); bar(.25, .37, cream('#FFF6E2'), .0, .05, .03); bar(.225, .275, gloss('#F0486A'), -.005, .02, .012); bar(.37, .62, s); glaze(cream('#FFF4DE'), 10, .15, 3)
    row(8, lambda x, i: (dollop(x, .20, ZT - .01, .130, cream('#FFFAF0')), ball('c', (x, .16, ZT + .165), .055, gloss('#E8283F'), 24)))
@layer_
def lay_choco():
    s = crumb('#8F5836', '#6E3F24'); bar(0, .27, s); bar(.27, .38, cream('#F7DDB2'), 0, .05, .03); bar(.38, .62, s); glaze(gloss('#4A2213'), 9, .24, 5); m = gloss('#6B3A20')
    row(9, lambda x, i: ball('b', (x, .20, ZT + .10), .115, m if i % 2 else cream('#FFF1D8')))
def berry_(x, y, z, s, rot=0): HR.seed(1); return put(HO['group'](HO['made'](HO['berry_'])), (x, y, z), (0, rot, 0), s)
def slice_(x, z, s, rot): # a strawberry cut in two
    p = corners([(-.70, .45, .35), (-.32, .72, .2), (.32, .72, .2), (.70, .45, .35), (.52, -.25, .5), (0, -1.0, .25), (-.52, -.25, .5)], .3); side(p, .10, gloss('#F03350'), x, z, rot, -.05, s); side([(a * .60, b * .60) for a, b in p], .07, M('#FF9BAA', .3, .8), x, z, rot, -.05 - .07 * s, s); side(oval(.13, .30, 24, 0, .05), .05, M('#FFE9E4', .4, .5), x, z, rot, -.05 - .11 * s, s)
@layer_
def lay_straw():
    s = crumb('#FFB0C6', '#F88FAE'); bar(0, .20, s); bar(.20, .42, cream('#FFFAF2'), 0, .06, .02); bar(.42, .62, s); glaze(gloss('#FF5E93'), 10, .15, 7); row(8, lambda x, i: slice_(x, .29, .175, (-14, 10, -4, 16)[i % 4]))
    row(8, lambda x, i: berry_(x, .20, ZT - .01, .158, 0))
@layer_
def lay_mint():
    s = crumb('#9CE8CB', '#79D3B0'); bar(0, .26, s); bar(.26, .37, gloss('#54291A'), 0, .05, .02); bar(.37, .62, s); glaze(cream('#E6FFF5'), 9, .20, 11); k = random.Random(4); c = gloss('#4A2416')
    row(26, lambda x, i: put(ball('ch', (0, 0, 0), (.040, .03, .032), c, 16), (x + (.02, -.02)[i % 2], .0, (.07, .17, .12, .20, .05, .15)[i % 6]), (0, (i * 37) % 180, 0))); row(8, lambda x, i: put(lathe('c', [(0, 0), (.6, 0), (.75, .15), (.5, .55), (.16, .95), (0, 1.05)], c, 32, 4), (x, .20, ZT - .01), s=.21))
def blue_(x, y, z, r, i=0):
    m = M('#4A5CC8', .34, .5); ball('bb', (x, y, z), r, m, 32); q = (x + r * (.25, -.2, .1)[i % 3], y - r * .9, z + r * .35); o = put(ring('cr', r * .30, r * .10, M('#2C347E', .5, .3), (0, 0, 0), (62, 0, 0)), q)
@layer_
def lay_blueberry():
    s = crumb('#A493F0', '#8673D8'); bar(0, .20, s); bar(.20, .42, cream('#F8F3FF'), 0, .06, .01); bar(.42, .62, s); glaze(gloss('#5644C2'), 10, .15, 13); row(13, lambda x, i: blue_(x, .03, .31 + (.012, -.012)[i % 2], .098, i)); row(9, lambda x, i: blue_(x, .20, ZT + .105, .118, i))
@layer_
def lay_honey():   # medovik: thin cakes, cream between, honey running down
    s = crumb('#BE8748', '#A36C33', .8); c = cream('#FFF1D2')
    for i in range(5): z = i * .124; bar(z, z + .085, s, 0, .015); bar(z + .080, z + .130, c, -.004, .022, .012)
    glaze(gloss('#F39200'), 8, .22, 17, .05); m = grad([(0, '#F0A020'), (1, '#FFE27A')], -1, 1, 2, .3, .8)
    def cell(x, i): put(slab('h', corners([(cos(rad(60 * j + 30)), sin(rad(60 * j + 30))) for j in range(6)], .12), .34, m, .08, [oval(.52, .52, 24)]), (x, .20, ZT + .115), (0, 0, 0), .135)
    row(9, cell)

# ---- one for every holiday: what it is told by is on its front, where the next layer doesn't hide it ----
def ghost_(x, i):
    m = M('#FFFDFB', .45, .3, .3, emit=(srgb('#FFF4FF'), .22)); s = .20; p = [(.80 * cos(a), .42 + .80 * sin(a)) for a in [pi * j / 16 for j in range(17)]] + [(-.88, -.55), (-.92, -.86), (-.62, -1.0), (-.38, -.74), (-.12, -1.0), (.12, -1.0), (.38, -.74), (.62, -1.0), (.92, -.86), (.88, -.55)]
    r = (-7, 6, -4, 8, -8)[i % 5]; z = .235 + (.0, .02)[i % 2]; side(corners(p, .12, 4), .30, m, x, z, r, -.0, s, (0, .1)); g = []; ink = M('#33203A', .2, 1, 0)
    for k in (-1, 1): g += [put(ball('e', (0, 0, 0), (.115, .05, .165), ink, 16), (k * .27, -.30, .42)), put(ball('w', (0, 0, 0), (.13, .03, .075), M('#FF9DB8', .5, .1), 12), (k * .52, -.25, .13))]
    g.append(put(ball('m', (0, 0, 0), (.10, .05, .13), ink, 16), (0, -.30, .10))); group(g, (x, 0, z), (0, r, 0), s)
@layer_
def lay_halloween():
    s = crumb('#5E3524', '#432315'); bar(0, .62, s); glaze(gloss('#FF7E12'), 10, .13, 23); row(5, ghost_); row(12, lambda x, i: ball('sp', (x, .20, ZT + .075), .088, gloss(('#8E4FD0', '#7CCB3A', '#FFFDF8')[i % 3])))
@layer_
def lay_christmas():
    s = crumb('#B9703A', '#A35F2E', .4); bar(0, .62, s); w = cream('#FFFFFF', emit=(srgb('#FFFFFF'), .16)); glaze(w, 11, .14, 29); pts = [(x_ / 20, -.012, .075 + .028 * sin(x_ / 20 * pi * 2 * 14 / 4)) for x_ in range(-62, 63)]; pipe('w', pts, .020, w, 2)
    row(10, lambda x, i: ball('d', (x, -.0, .265), (.092, .06, .092), gloss('#E8293B' if i % 2 else '#27A548'), 32)); row(10, lambda x, i: ball('d', (x, .20, ZT + .09), .105, gloss('#27A548' if i % 2 else '#E8293B')), 0.5)
@layer_
def lay_newyear():
    s = M('#22307E', .4, .5, .05); bar(0, .62, s, 0, .02); g = metal('#FFC93C', .2); glaze(g, 9, .16, 31)
    row(6, lambda x, i: side(corners(star_pts(5, 1, .52), .16, 4), .30, g, x, .265 if i % 2 else .235, 12 - 24 * (i % 2), .0, (.17, .12)[i % 2])); row(18, lambda x, i: ball('p', (x, .0, (.08, .40, .16)[i % 3]), .018, M('#FFF6D8', .2, 1), 12), .17) ; row(10, lambda x, i: ball('d', (x, .20, ZT + .085), .098, g if i % 2 else gloss('#4C63D8')))
@layer_
def lay_birthday():
    bar(0, .62, cream('#FFFDF7', emit=(srgb('#FFFFFF'), .14)), 0, .02); cs = ['#FF5C94', '#FFC629', '#35B8F2', '#55C75A', '#9A6CF2', '#FF8A2E']; glaze(gloss('#FF82B4'), 10, .11, 37); k = random.Random(3); done = []
    while len(done) < 46:
        x, z = k.uniform(-1.93, 1.93), k.uniform(.05, .42)
        if all(min(abs(x - a), 4 - abs(x - a)) ** 2 + (z - b) ** 2 > .012 for a, b in done): done.append((x, z))
    for i, (x, z) in enumerate(done):
        for d in (-4, 0, 4):
            if abs(x + d) < X_: ball('c', (x + d, .0, z), (.040, .016, .040), gloss(cs[i % 6]), 16)
    row(12, lambda x, i: ball('d', (x, .20, ZT + .08), .092, gloss(cs[i % 6])))
@layer_
def lay_valentine():
    s = crumb('#C22A3A', '#97182A'); c = cream('#FFF5EA'); bar(0, .17, s); bar(.17, .24, c, 0, .034, .02); bar(.24, .62, s); glaze(c, 10, .13, 41); h = heart_pts(1, 60)
    row(7, lambda x, i: side(h, .34, gloss('#FF7FAE' if i % 2 else '#FFF3F0'), x, .235, (-10, 8)[i % 2], .0, .125, (0, .1))); row(9, lambda x, i: put(puff('h', h, .4, gloss('#F0355E' if i % 2 else '#FF7FAE'), c=(0, .1), N=80, rings=8), (x, .20, ZT + .115), (0, 0, 0), .125))
def clover_(x, z, s, r, m, m2, y=0):
    h = heart_pts(.52, 40)
    for i in range(3): e = group([puff('l', [(q * .98, w + .47) for q, w in h], .16, m, c=(0, .52), k=2.2, N=60, rings=6)], (0, 0, 0), (0, i * 120, 0)); group([e], (x, y, z), (0, r, 0), s)
    group([pipe('st', [(0, .0, 0), (.10, 0, -.55), (.34, 0, -1.0)], [.08, .09, .11], m2, 4)], (x, y, z), (0, r, 0), s)
@layer_
def lay_patrick():
    s = crumb('#C6F09A', '#A9DE78', .4); bar(0, .62, s); glaze(gloss('#2EA652'), 9, .13, 43); g, g2 = M('#1F9440', .3, .7), M('#2FA84E', .4, .4); row(6, lambda x, i: clover_(x, .245, .185, (-14, 10)[i % 2], g, g2)); c = metal('#FFCB3A', .18)
    row(9, lambda x, i: (cyl('c', (x, .20, ZT + .105), .120, .045, c, rot=(rad(78), 0, rad((i * 40) % 50 - 25)), bevel=.012), None))
def eg(x, y, z, s, r, c, c2): o = lathe('e', [(0, -.16), (.05, -.155), (.105, -.09), (.128, -.01), (.112, .08), (.07, .155), (.025, .19), (0, .195)], gloss(c), 40, 5); d = [ball('d', (.122 * cos(a), .122 * sin(a), h), (.020, .020, .024), M(c2, .3, .7), 10) for a, h in ((-1.2, .05), (-1.9, .06), (-1.55, -.02), (-.8, -.03), (-2.4, -.03), (-1.2, -.08), (-1.9, -.085), (-1.55, .12))]; return group([o] + d, (x, y, z), (0, r, 0), s)
EGGS = (('#FF8DB8', '#FFFDF6'), ('#6CC8F6', '#FFFDF6'), ('#FFFDF4', '#FF7FAE'), ('#A98BF2', '#FFF0B0'), ('#7EDB9C', '#FFFDF6'))
@layer_
def lay_easter():
    for i, c in enumerate(('#C9B4FF', '#A6EBC8', '#FFE98C', '#FFB8D2')): bar(i * .155, i * .155 + .155, M(c, .45, .3, .12), 0, .03, .012)
    glaze(cream('#FFFDF8', emit=(srgb('#FFFFFF'), .12)), 10, .10, 47); row(5, lambda x, i: eg(x, -.02, .225, 1.05, (-14, 10, -6, 16, -10)[i], *EGGS[i])); row(10, lambda x, i: eg(x, .20, ZT + .10, .82, (70, -70)[i % 2], *EGGS[(i + 2) % 5]))
@layer_
def lay_songkran():
    bar(0, .30, M('#FFAE1E', .12, 1, .3, emit=(srgb('#FF9A10'), .20)), 0, .03, .01); co = crumb('#FFFEFA', '#F1EDE2', 1.0); bar(.30, .62, co); glaze(gloss('#FFC22E'), 9, .14, 53); k = random.Random(8)
    for i in range(80):
        x, z = k.uniform(-2, 2), k.uniform(.31, .50)
        for d in (-4, 0, 4):
            if abs(x + d) < X_: put(ball('f', (0, 0, 0), (.038, .012, .012), M('#FFFFFF', .6, .1, .2), 8), (x + d, -.005, z), (0, (i * 53) % 180, 0))
    def fl(x, i):
        m = grad([(0, '#FFC21E'), (.36, '#FFE27A'), (.6, '#FFFDF6'), (1, '#FFFFFF')], 0, 1.05, 2, .4, .5); p = corners([(-.05, 0), (-.46, .62, .3), (-.20, 1.05, .25), (.30, .95, .25), (.36, .5, .2), (.05, 0)], .1, 4)
        for j in range(5): group([group([puff('p', p, .10, m, c=(0, .55), N=50, rings=5)], (0, -.02 * j, 0), (0, j * 72, 0))], (x, -.02, .235), (0, (10, -20, 34, -4)[i], 0), .185)
    row(4, fl); row(9, lambda x, i: put(box('m', (0, 0, 0), (.17, .17, .17), gloss('#FFB01A'), bevel=.03), (x, .20, ZT + .08), (0, 0, 20 + i * 25)))
@layer_
def lay_ukraine():
    s = crumb('#FFDC3C', '#F7C41E', .35); bar(0, .62, s); glaze(gloss('#2E7FE6'), 8, .17, 59, lip=.12); w, w2 = M('#C9720A', .4, .5), M('#E8950F', .4, .5)
    def ear(x, i):   # an ear of wheat lying on its side
        g = [pipe('s', [(-.95, 0, -.12), (-.3, 0, 0), (.9, 0, 0)], .035, w, 3)]
        for j in range(5):
            for k in (-1, 1): o = ball('g', (0, 0, 0), (.19, .10, .085), w if k > 0 else w2, 16); g.append(put(o, (-.05 + j * .21, -.05, k * .10), (0, -k * 32, 0)))
        g.append(put(ball('g', (0, 0, 0), (.17, .10, .08), w2, 16), (1.02, -.05, 0))); group(g, (x, -.0, .135), (0, (-8, 6)[i % 2], 0), .27)
    row(6, ear); b = M('#3B6FE8', .4, .4); y = M('#FFD02E', .4, .5)
    def cf(x, i): group([put(puff('p', corners([(-.06, 0), (-.34, .85, .1), (-.12, .74, .05), (0, 1.0, .1), (.12, .74, .05), (.34, .85, .1), (.06, 0)], .06, 3), .08, b if i % 2 else y, N=44, rings=4), (0, 0, 0), (0, j * 45, 0)) for j in range(8)] + [ball('c', (0, -.08, 0), .20, M('#5A2FA8' if i % 2 else '#7A4520', .5, .2), 16)], (x, .20, ZT + .115), (0, 0, 0), .145)
    row(9, cf)

# ================= the stand, the cherry, the hook =================
def trim(name, keep=None):   # cut to its edges; says in which row a height of the thing came to lie (z, y)
    def f(a):
        k = MADE[name]; ys, xs = np.where(a[..., 3] > .02); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        for w, (z, y) in (keep or {}).items(): print('Time: row', name, w, round((k['at'][1] + k['h'] / 200 - z * cos(rad(EL)) - y * sin(rad(EL))) * 100 - y0, 1))
        return a[y0:y1, x0:x1]
    return f
@pic('tower', 480, 260, EL, at=(0, .9), then=trim('tower-plate', {'stand': (1.42, -.5)}))
def tower_plate():   # a layer (1 deep) stands in its middle
    p = grad([(0, '#F07FB0'), (.55, '#FF9CC6'), (1, '#FFC4DD')], 0, 1.45, 2, .14, 1, .12); w = M('#FFFDF8', .14, 1, .1, emit=(srgb('#FFFFFF'), .12)); g = metal('#FFCB45', .16)
    lathe('foot', [(0, 0), (.92, 0), (.96, .05), (.86, .12), (.50, .24), (.27, .44), (.22, .62), (.31, .78), (.25, .88), (.36, 1.02), (.80, 1.18), (0, 1.20)], p, 96, 6); ring('r1', .27, .055, g, (0, 0, .78)); ring('r0', .93, .035, w, (0, 0, .055))
    lathe('plate', [(0, 1.16), (1.2, 1.17), (1.9, 1.22), (2.20, 1.30), (2.28, 1.38), (2.24, 1.43), (2.10, 1.42), (0, 1.42)], w, 180, 4)
    for i in range(44):   # a scalloped lace edge
        a = 2 * pi * (i + .5) / 44; ball('s', (2.20 * cos(a), 2.20 * sin(a), 1.315), (.155, .155, .10), p, 20); ball('d', (2.335 * cos(a), 2.335 * sin(a), 1.32), .035, g, 12)
@pic('tower', 220, 240, EL, at=(0, .9), then=trim('tower-cherry', {'foot': (0, -.62)}))
def tower_cherry():
    c = M('#FFF9EE', .36, .45, .22, emit=(srgb('#FFF6E8'), .06)); P = [(0, 0), (.60, 0), (.74, .10), (.72, .24), (.58, .34), (.56, .40), (.60, .50), (.52, .62), (.40, .68), (.41, .76), (.36, .86), (.22, .94), (0, .96)]
    lathe('swirl', P, c, 160, 6, lambda a, z: 1 + .075 * cos(8 * a + z * 7) * min(1, z / .10 + .2)); sp = spline(P, 8)   # piped with a star nozzle, in three turns
    r = M('#E8203C', .10, 1, .12); lathe('ch', [(0, -.36), (.16, -.34), (.33, -.16), (.36, .06), (.26, .25), (.09, .28), (0, .22)], r, 72, 7).location = (0, -.04, 1.10); pipe('st', [(0, -.04, 1.32), (.04, -.04, 1.52), (.16, -.04, 1.72), (.32, -.04, 1.84)], [.030, .026, .028, .044], M('#6E9A3A', .4, .4), 6)
    put(leaf('l', .24, .46, M('#5DB843', .28, .8), .3, .2, .03), (.10, -.08, 1.62), (10, -72, 0)); shine((-.15, -.33, 1.23), .05)
    for i in range(14): a = -pi * (i + .5) / 14; z = (.14, .52, .20, .80)[i % 4]; R_ = float(np.interp(z, [q[1] for q in sp], [q[0] for q in sp])) + .01; o = cyl('sp', (R_ * cos(a), R_ * sin(a), z), .022, .10, gloss(('#FF6FA8', '#FFC629', '#48C0F4', '#6CCB5A')[i % 4]), seg=10, bevel=.008); o.rotation_euler = (0, 1 + i * 1.7, a)
@pic('tower', 240, 250, EL, at=(0, 1.05), then=trim('tower-hook', {'tips': (0, 0), 'ring': (2.10, 0)}))
def tower_hook():   # a cook's hat with a bow and three golden fingers that hold the layer by its icing; the rope goes to the ring
    w = M('#FFFBF6', .5, .25, .1, emit=(srgb('#FFFFFF'), .03)); g = metal('#FFC83C', .16); pk = M('#FF5C98', .22, .9)
    melt('hat', [ball('h', p, r, None) for p, r in (((0, 0, 1.52), (.42, .34, .30)), ((-.36, -.02, 1.50), (.28, .28, .25)), ((.36, -.02, 1.50), (.28, .28, .25)), ((-.18, -.14, 1.66), (.27, .25, .23)), ((.20, -.14, 1.66), (.27, .25, .23)), ((0, .12, 1.70), (.28, .25, .22)))], w, .025, 5)
    group([bpy.data.objects['hat']], (0, 0, -.30), (0, 0, 0), (1.25, 1.2, 1.2)); lathe('band', [(0, .98), (.46, .98), (.48, 1.0), (.49, 1.36), (.46, 1.42), (0, 1.42)], w, 72, 3); ring('t', .14, .045, g, (0, 0, 2.10), (90, 0, 0)); cyl('n', (0, 0, 1.92), .08, .16, g)
    bow('b', pk, .80, (0, -.52, 1.06)); lathe('cap', [(0, .82), (.36, .83), (.48, .90), (.49, .98), (.44, 1.02), (0, 1.02)], g, 72, 3)
    for x, y in ((-1, 0), (1, 0), (0, -.35)): pipe('f', [(x * .36, 0, .92), (x * .72, 0, .84), (x * .92, 0, .56), (x * .90, 0, .28), (x * .76, 0, .07)] if x else [(0, -.24, .88), (0, -.44, .70), (0, -.50, .46), (0, -.44, .24), (0, -.32, .07)], [.075, .072, .068, .064, .055], g, 6); ball('tip', (x * .76, y if x else -.32, .08), .10, pk, 24)
work()
