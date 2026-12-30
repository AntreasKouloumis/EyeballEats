# Draws the EyeballEats icon: blender -b --factory-startup -P EyeballEats.py -- out.png 1024 128 C
import bpy, sys
from math import sin, cos, pi, sqrt, radians, exp
from mathutils import Vector
out, size, samples = sys.argv[sys.argv.index('--') + 1:][:3]
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
sc = bpy.context.scene

def lin(h):
    return [((c / 12.92) if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i+2], 16) / 255 for i in (0, 2, 4))] + [1]
def mat(name, col, rough=.45, coat=0, sss=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col); b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = .5 if coat else .28; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .12
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.3, .15, .05)
    return m
def mesh(name, v, f, m, solid=0, sub=2, offset=0, bevel=0):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o); me.materials.append(m)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(); bpy.ops.object.mode_set(mode='OBJECT')
    o.select_set(False)
    if solid: s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = solid; s.offset = offset
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4; b.limit_method = 'ANGLE'; b.angle_limit = radians(50)
    if sub: s = o.modifiers.new('u', 'SUBSURF'); s.levels = s.render_levels = sub
    for p in me.polygons: p.use_smooth = True
    return o
def rings(name, rs, m, wrap=True, cap0=False, cap1=False, **k):
    n = len(rs[0]); v = [p for r in rs for p in r]; f = []
    for i in range(len(rs) - 1):
        for j in range(n if wrap else n - 1):
            a, b = i*n + j, i*n + (j+1) % n; f.append((a, b, b+n, a+n))
    if cap0: v.append(sum((Vector(p) for p in rs[0]), Vector()) / n); f += [(len(v)-1, (j+1) % n, j) for j in range(n)]
    if cap1: v.append(sum((Vector(p) for p in rs[-1]), Vector()) / n); q = (len(rs)-1)*n; f += [(len(v)-1, q+j, q+(j+1) % n) for j in range(n)]
    return mesh(name, v, f, m, **k)
def tube(name, pts, r, m, radii=None):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; c.use_fill_caps = True; c.resolution_u = 16
    s = c.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u = True; s.order_u = 4
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = radii[i] if radii else 1
    o = bpy.data.objects.new(name, c); sc.collection.objects.link(o); c.materials.append(m); return o
def ball(name, loc, scale, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, location=loc); o = bpy.context.object; o.name = name; o.scale = scale
    o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o

N = 128
def lathe(name, prof, m, axis='z', warp=None, **k):
    R = []
    for r, h in prof:
        row = []
        for j in range(N):
            t = 2*pi*j/N; p = (r*cos(t), r*sin(t), h) if axis == 'z' else (r*cos(t), h, r*sin(t))
            row.append(warp(*p) if warp else p)
        R.append(row)
    return rings(name, R, m, sub=2, **k)
def group(name, objs, loc, rot, scale=1):
    e = bpy.data.objects.new(name, None); sc.collection.objects.link(e); e.location = loc; e.rotation_euler = [radians(a) for a in rot]; e.scale = (scale,)*3
    for o in objs: o.parent = e
    return e
# Colours per version: egg white, yolk, iris ring, pupil, rim of the egg white
V = {'A': ('f8ecd4', 'ffae0a', 'ee6a04', '070c1e', 'f8ecd4'), 'B': ('f8ecd4', 'ffae0a', '0a9484', '070c1e', 'f8ecd4'), 'C': ('f8ecd4', 'ffae0a', 'e25504', '070c1e', 'c9782a')}[sys.argv[-1]]
WHITE = mat('white', V[0], .45, sss=0); YOLK = mat('yolk', V[1], .36); IRIS = mat('iris', V[2], .4); PUPIL = mat('pupil', V[3], .4); SHINE = mat('shine', 'fffaf0', .4)
# Egg white: thick wavy pillow facing the camera (-y)
def edge(t): return 1 + .05*cos(2*t - .25) + .035*sin(3*t + 2.4) + .05*sin(5*t + .6)
R = []
for r, y in [(.3, .30), (1.3, .30), (1.85, .27), (2.06, .16), (2.14, 0), (2.10, -.17), (1.96, -.31), (1.74, -.38), (1.45, -.40), (1.1, -.42), (.6, -.44), (.25, -.44)]:
    k = min(1, r / 1.9)**2
    R.append([(r*(1 + (edge(t) - 1)*k)*cos(t), y, r*(1 + (edge(t) - 1)*k)*sin(t)) for t in (2*pi*j/N for j in range(N))])
white = rings('white', R, WHITE, cap0=True, cap1=True, sub=2)
ca = white.data.color_attributes.new('rim', 'FLOAT_COLOR', 'POINT')       # 1 on the outer edge, 0 inside
for i, k in enumerate([1, 1, 1, 1, 1, .95, .5, .1, 0, 0, 0, 0]):
    for j in range(N): ca.data[i*N + j].color = (k, k, k, 1)
nt = WHITE.node_tree; at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'rim'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
mx.inputs[6].default_value = lin(V[0]); mx.inputs[7].default_value = lin(V[4]); nt.links.new(at.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[2], nt.nodes['Principled BSDF'].inputs['Base Color'])
# Yolk dome with iris and pupil as raised caps on the same ellipsoid
A, B, Y0 = 1.22, .92, -.36
def cap(name, a, lift, m):
    p = [(0.02, 1)] ; prof = []
    for i in range(14):
        q = radians(a) * i / 13; prof.append(((A + lift)*sin(q) + .001, Y0 - (B + lift)*cos(q)))
    q = radians(a + 2.2); prof.append(((A + lift*.55)*sin(q), Y0 - (B + lift*.55)*cos(q)))
    q = radians(a + 2.6); prof.append(((A - .06)*sin(q), Y0 - (B - .06)*cos(q)))
    return lathe(name, prof, m, axis='y')
yolk = ball('yolk', (0, Y0, 0), (A, B, A), YOLK)
iris = cap('iris', 43, .035, IRIS); pupil = cap('pupil', 24, .075, PUPIL)
d = Vector((-.42, -1, .46)).normalized(); s = 1 / sqrt((d.x/A)**2 + (d.y/B)**2 + (d.z/A)**2)
shine = ball('shine', Vector((0, Y0, 0)) + d*s*1.045, (.21, .10, .21), SHINE); shine.rotation_euler = d.to_track_quat('-Y', 'Z').to_euler()
group('egg', [white, yolk, iris, pupil, shine], (0, 0, 0), (-16, -7, 14), 1.03)

# Camera and light
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
tgt = Vector((0, 0, -.02)); cam.location = tgt + Vector((0, -20, 2.5)); cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.sensor_width = 36; cam.data.lens = 36 * 20.1 / 4.87; cam.data.shift_y = .0115
def light(loc, e, s, col=(1, 1, 1)):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = s; l.color = col; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector((0, 0, -.2)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
light((-5, -6, 8), 760, 4, (1, .97, .92)); light((5, -5, .5), 210, 6); light((3, 5, 5), 300, 3); light((-5, 3, 1), 120, 3)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .5
sc.render.engine = 'CYCLES'; sc.cycles.samples = int(samples); sc.cycles.use_denoising = True
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'
except Exception as e: print('CPU render:', e)
sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
sc.render.resolution_x = sc.render.resolution_y = int(size); sc.render.image_settings.color_mode = 'RGBA'
PUPIL.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .15
sc.render.filepath = out; bpy.ops.render.render(write_still=True)
