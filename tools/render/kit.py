# What every render shares: a clean scene, the camera that matches the game's drawings, light, fur, soft shapes.
# The characters are drawn on a 200×210 sheet; here 1 unit = 50 of the sheet's, x to the right, z up, the camera looks
# along +y without perspective, so a part rendered here falls exactly where the drawing had it.
import bpy, math, os, sys, random
from mathutils import Vector, noise

SHEET = 50.0
PAD = 20                       # the picture is 240×250: the sheet with 20 around it (fur and shadows go past its edge)
def P(x, y, d=0.0): return Vector(((x - 100) / SHEET, d / SHEET, (202 - y) / SHEET))
def R(r): return r / SHEET

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices: d.use = True
    sc.cycles.device = 'GPU'
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = 0.45
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    return sc

def sheet_camera(sc, px=4.0):
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    w, h = 200 + 2 * PAD, 210 + 2 * PAD
    cam.data.ortho_scale = max(w, h) / SHEET
    cam.location = P(100, 105, -900)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = int(w * px), int(h * px)
    return cam

def area(name, loc, rot, size, power, color=(1, 1, 1)):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.color = color; l.size = size
    o = bpy.data.objects.new(name, l); o.location = loc; o.rotation_euler = rot
    bpy.context.scene.collection.objects.link(o)
    return o
def aim(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()

# a warm key from the upper left, a cool fill, a rim from behind: the same for every character, so they share a world
def studio(sc, key=430, fill=240, rim=560, sky=0.75, bounce=210):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.97, 0.96, 0.98, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = sky
    aim(area('key', (-4.2, -6.5, 7.0), (0, 0, 0), 3.2, key, (1.0, 0.93, 0.82)), (0, 0, 2))
    aim(area('fill', (5.0, -6.0, 3.0), (0, 0, 0), 5.0, fill, (1.0, 0.97, 0.93)), (0, 0, 1.8))
    aim(area('ground', (0, -3.5, -2.2), (0, 0, 0), 6.0, bounce, (1.0, 0.95, 0.86)), (0, 0, 1.0))   # light thrown back by the ground
    aim(area('rim', (2.6, 6.0, 6.2), (0, 0, 0), 2.6, rim, (1.0, 0.9, 0.78)), (0, 0, 2.2))

# ---- soft shapes: balls melted into one skin ----
def blob(name, balls, res=0.045, thr=0.6):
    mb = bpy.data.metaballs.new(name); mb.resolution = res; mb.render_resolution = res; mb.threshold = thr
    o = bpy.data.objects.new(name + '_mb', mb); bpy.context.scene.collection.objects.link(o)
    for b in balls:
        loc, rad = b[0], b[1]
        e = mb.elements.new(type='ELLIPSOID')
        k = 1.0 / 0.575  # a lone ball of this threshold comes out with the radius asked for
        m = max(rad); e.co = loc; e.radius = m * k
        e.size_x, e.size_y, e.size_z = rad[0] / m, rad[1] / m, rad[2] / m
        if len(b) > 2 and b[2]:
            from mathutils import Euler
            e.rotation = Euler(b[2]).to_quaternion()
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = True
    return ob

def smooth(ob, it=8, f=0.5):
    m = ob.modifiers.new('s', 'SMOOTH'); m.iterations = it; m.factor = f
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.modifier_apply(modifier='s'); ob.select_set(False)

# colours painted on the skin: fn(co) -> rgb (linear); the hairs take the colour of where they grow
def paint(ob, fn, name='Col'):
    me = ob.data
    cols = [fn(ob.matrix_world @ v.co) for v in me.vertices]
    a = me.color_attributes.new(name, 'BYTE_COLOR', 'CORNER')  # the kind hairs can read at their roots
    for i, l in enumerate(me.loops): a.data[i].color = (*[max(0, min(1, x)) for x in cols[l.vertex_index]], 1)
    me.color_attributes.active_color = a
    me.color_attributes.render_color_index = 0
def weigh(ob, name, fn):
    g = ob.vertex_groups.new(name=name)
    for v in ob.data.vertices: g.add([v.index], max(0.0, min(1.0, fn(ob.matrix_world @ v.co, v.normal))), 'REPLACE')
    return name

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
def mix(a, b, t):
    t = max(0.0, min(1.0, t)); return tuple(x + (y - x) * t for x, y in zip(a, b))
def sstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def skin_mat(name='skin'):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes; b = n['Principled BSDF']
    at = n.new('ShaderNodeVertexColor'); at.layer_name = 'Col'
    m.node_tree.links.new(at.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.85
    return m
def fur_mat(name='fur', rough=0.42, radial=0.65, rand=0.25):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; t.nodes.clear()
    out = t.nodes.new('ShaderNodeOutputMaterial'); h = t.nodes.new('ShaderNodeBsdfHairPrincipled')
    h.parametrization = 'COLOR'
    at = t.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'
    t.links.new(at.outputs[0], h.inputs['Color'])
    h.inputs['Roughness'].default_value = rough; h.inputs['Radial Roughness'].default_value = radial
    h.inputs['Random Roughness'].default_value = 0.3
    if 'Random Color' in h.inputs: h.inputs['Random Color'].default_value = rand
    t.links.new(h.outputs[0], out.inputs[0])
    return m

# fur: `length` in the sheet's units; comb: a pull along the world's axes; clump and frizz as real rabbit fur has
def fur(ob, length=7, count=2600, kids=70, comb=(0, -0.35, -0.75), clump=0.35, rough=0.05, seed=1, len_group=None, dens_group=None, thick=0.55, normal=1.0, brown=0.0):
    if len(ob.data.materials) < 2:
        ob.data.materials.clear(); ob.data.materials.append(skin_mat(ob.name + '_skin')); ob.data.materials.append(fur_mat(ob.name + '_fur'))
    mod = ob.modifiers.new('fur', 'PARTICLE_SYSTEM'); ps = ob.particle_systems[-1]; s = ps.settings
    ps.seed = seed
    s.type = 'HAIR'; s.count = count; s.hair_step = 6; s.render_step = 5; s.display_step = 3
    s.hair_length = R(length) ; s.use_advanced_hair = True
    s.emit_from = 'FACE'; s.use_emit_random = True; s.use_even_distribution = True
    n = R(length) * 0.25
    s.normal_factor = n * normal
    s.object_align_factor = tuple(c * n for c in comb)
    s.factor_random = n * 0.18; s.brownian_factor = brown
    s.child_type = 'INTERPOLATED'; s.rendered_child_count = kids; s.child_percent = 2
    s.child_length = 1.0; s.child_length_threshold = 0.1
    s.clump_factor = clump; s.clump_shape = -0.2
    s.roughness_1 = rough * 0.4; s.roughness_1_size = 0.6; s.roughness_2 = rough; s.roughness_2_size = 0.5; s.roughness_endpoint = rough * 0.8
    s.root_radius = thick * 0.012; s.tip_radius = thick * 0.0015; s.radius_scale = 1.0; s.shape = 0.2
    s.material = 2; s.use_hair_bspline = True
    if len_group: ps.vertex_group_length = len_group
    if dens_group: ps.vertex_group_density = dens_group
    return ps

# one layer: only these are there (the soft shadows between the layers are the drawing's, js/chars.js)
def layer(sc, path, show, everyone, samples=96):
    for o in everyone:
        o.hide_render = o not in show   # alone: parts grow into each other, and a hair rooted inside another is black
        for m in o.modifiers:
            if m.type == 'PARTICLE_SYSTEM': m.show_render = m.show_viewport = o in show
    sc.cycles.samples = samples
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)

def cut(png, name, out, places, px, quality=88, pad=PAD, fade_top=0):
    import numpy as np
    im = bpy.data.images.load(png); w, h = im.size
    a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    ys, xs = np.where(a[..., 3] > 0.004)
    x0, x1, y0, y1 = max(0, xs.min() - 2), min(w, xs.max() + 3), max(0, ys.min() - 2), min(h, ys.max() + 3)
    c = a[y0:y1, x0:x1].copy()
    if fade_top:   # a soft upper edge: the ear grows out of the head's fur
        t = np.clip((np.arange(c.shape[0])[::-1]) / (fade_top * px), 0, 1); c[..., 3] *= (t * t * (3 - 2 * t))[:, None]
    o = bpy.data.images.new(name, x1 - x0, y1 - y0, alpha=True)
    o.pixels = c.ravel().tolist(); o.filepath_raw = f'{out}/{name}.webp'; o.file_format = 'WEBP'
    o.save(quality=quality)
    places[name] = [round(x0 / px - pad, 2), round((h - y1) / px - pad, 2), round((x1 - x0) / px, 2), round((y1 - y0) / px, 2)]
