"""The lake and mountains around the visitor in the 3D birth sky, modelled and rendered in Blender.

    python render_landscape.py OUT.png [width] [samples]      (Python 3.13 with `pip install bpy`)

A 360-degree strip from the horizon up to 8 degrees. The sky is transparent and the lake is left out: the web page
draws both, so the water can mirror the real sky. The light is even, so the page can tint it for day, dusk or night.
"""
import math
import sys

import bpy
import numpy as np

OUT = sys.argv[1]
WIDTH = int(sys.argv[2]) if len(sys.argv) > 2 else 8192
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 24
TOP_DEG = 8
rng = np.random.default_rng(11)
PERM = rng.permutation(512)
GRAD = rng.normal(size=(512, 2))
GRAD /= np.linalg.norm(GRAD, axis=1, keepdims=True)


def perlin(x, y):
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    xf, yf = x - xi, y - yi
    u, v = xf * xf * xf * (xf * (xf * 6 - 15) + 10), yf * yf * yf * (yf * (yf * 6 - 15) + 10)

    def g(ix, iy, dx, dy):
        h = GRAD[PERM[(PERM[ix % 512] + iy) % 512]]
        return h[..., 0] * dx + h[..., 1] * dy

    a = g(xi, yi, xf, yf) * (1 - u) + g(xi + 1, yi, xf - 1, yf) * u
    b = g(xi, yi + 1, xf, yf - 1) * (1 - u) + g(xi + 1, yi + 1, xf - 1, yf - 1) * u
    return (a * (1 - v) + b * v) * 1.5


def ridged(x, y, octaves=9):
    total, amp, freq, weight = 0, 0.5, 1, 1
    for _ in range(octaves):
        n = (1 - np.abs(perlin(x * freq, y * freq))) ** 2.2 * weight
        total += n * amp
        weight = np.clip(n * 1.6, 0, 1)
        amp *= 0.5
        freq *= 2.03
    return total


def fbm(x, y, octaves=6):
    return sum(perlin(x * 2**i, y * 2**i) * 0.5**i for i in range(octaves))


def height(x, y):
    r = np.hypot(x, y)
    shore = 9 + 4.5 * fbm(x * 0.09 + 3, y * 0.09)
    hills = np.clip((r - shore) / 16, 0, 1) ** 1.3 * (0.9 + 1.1 * fbm(x * 0.13, y * 0.13 + 9))
    far = np.clip((r - 26) / 40, 0, 1) ** 1.2
    # Uneven around the compass, so there are low gaps to look through as well as peaks.
    a = np.arctan2(y, x)
    uneven = 0.62 + 0.30 * np.sin(a * 2 + 0.7) + 0.16 * np.sin(a * 5 + 2.0)
    return hills + far * uneven * 8.6 * ridged(x * 0.024 + 5, y * 0.024 + 1) - 0.25 * (r < shore)


NA, NR = 4096, 420
ang = np.linspace(0, 2 * math.pi, NA, endpoint=False)
rad = 5 * (110 / 5) ** np.linspace(0, 1, NR)
A, R = np.meshgrid(ang, rad)
X, Y = R * np.cos(A), R * np.sin(A)
Z = height(X, Y)
verts = np.stack([X, Y, Z], -1).reshape(-1, 3)
i, j = np.meshgrid(np.arange(NR - 1), np.arange(NA), indexing="ij")
j2 = (j + 1) % NA
quads = np.stack([i * NA + j, i * NA + j2, (i + 1) * NA + j2, (i + 1) * NA + j], -1).reshape(-1, 4)
quads = quads[(verts[quads, 2] > 0).any(1)]

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


def mesh(name, v, f, mat):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(v)); me.vertices.foreach_set("co", v.astype(np.float32).ravel())
    n = f.shape[1]
    me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.astype(np.int32).ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, n, dtype=np.int32))
    me.update(calc_edges=True)
    me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    me.materials.append(mat)
    return o


def lin(h):
    return (*((int(h[k:k + 2], 16) / 255) ** 2.2 for k in (0, 2, 4)), 1)


def ground_material(name, trees=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; N, L = t.nodes, t.links
    bsdf = N["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = 0.95
    geo, cam = N.new("ShaderNodeNewGeometry"), N.new("ShaderNodeCameraData")
    sep = N.new("ShaderNodeSeparateXYZ"); L.new(geo.outputs["Position"], sep.inputs[0])
    if trees:
        bsdf.inputs["Base Color"].default_value = lin("1d2b22")
    else:
        nrm = N.new("ShaderNodeSeparateXYZ"); L.new(geo.outputs["Normal"], nrm.inputs[0])
        noise = N.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 0.9; noise.inputs["Detail"].default_value = 10
        L.new(geo.outputs["Position"], noise.inputs["Vector"])
        h = N.new("ShaderNodeMath"); h.operation = "MULTIPLY_ADD"; h.inputs[1].default_value = 3.0
        L.new(noise.outputs[0], h.inputs[0]); L.new(sep.outputs[2], h.inputs[2])
        mr = N.new("ShaderNodeMapRange"); mr.inputs[2].default_value = 9.0; L.new(h.outputs[0], mr.inputs[0])
        ramp = N.new("ShaderNodeValToRGB"); L.new(mr.outputs[0], ramp.inputs[0])
        e = ramp.color_ramp.elements
        e[0].position, e[0].color = 0.10, lin("26362a")
        e[1].position, e[1].color = 1.0, lin("8f8c8c")
        for p, c in ((0.22, "34422f"), (0.32, "5a5648"), (0.5, "77716a")):
            e.new(p).color = lin(c)
        snow = N.new("ShaderNodeMath"); snow.operation = "MULTIPLY"
        steep = N.new("ShaderNodeMapRange"); steep.inputs[1].default_value = 0.50; steep.inputs[2].default_value = 0.74
        L.new(nrm.outputs[2], steep.inputs[0])
        high = N.new("ShaderNodeMapRange"); high.inputs[1].default_value = 4.4; high.inputs[2].default_value = 6.4
        L.new(h.outputs[0], high.inputs[0])
        L.new(steep.outputs[0], snow.inputs[0]); L.new(high.outputs[0], snow.inputs[1])
        mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"
        L.new(snow.outputs[0], mix.inputs[0]); L.new(ramp.outputs[0], mix.inputs[6]); mix.inputs[7].default_value = lin("f4f7fb")
        L.new(mix.outputs[2], bsdf.inputs["Base Color"])
    # Air between the visitor and the far peaks.
    haze = N.new("ShaderNodeEmission"); haze.inputs[0].default_value = lin("8fa3bd"); haze.inputs[1].default_value = 0.75
    amt = N.new("ShaderNodeMapRange"); amt.inputs[1].default_value = 8; amt.inputs[2].default_value = 105; amt.inputs[4].default_value = 0.66
    L.new(cam.outputs["View Distance"], amt.inputs[0])
    ms = N.new("ShaderNodeMixShader")
    L.new(amt.outputs[0], ms.inputs[0]); L.new(bsdf.outputs[0], ms.inputs[1]); L.new(haze.outputs[0], ms.inputs[2])
    L.new(ms.outputs[0], N["Material Output"].inputs[0])
    return m


mesh("land", verts, quads, ground_material("land"))

# Conifers along the near shore: four stacked cones each, all in one mesh.
n = 26000
ta, tr = rng.uniform(0, 2 * math.pi, n), rng.uniform(6, 34, n)
tx, ty = tr * np.cos(ta), tr * np.sin(ta)
tz = height(tx, ty)
keep = (tz > 0.05) & (tz < 3.2) & (fbm(tx * 0.35, ty * 0.35, 3) > -0.12)
tx, ty, tz = tx[keep], ty[keep], tz[keep]
size = rng.uniform(0.22, 0.52, len(tx))
SIDES = 7
tv, tf = [], []
for k in range(4):
    a = np.linspace(0, 2 * math.pi, SIDES, endpoint=False) + k * 0.4
    w = 0.21 * (1 - k * 0.22)
    ring = np.stack([np.cos(a) * w, np.sin(a) * w, np.full(SIDES, 0.10 + k * 0.21)], 1)
    b = k * (SIDES + 1)
    tv.append(np.vstack([ring, [[0, 0, 0.42 + k * 0.205]]]))
    tf += [[b + s, b + (s + 1) % SIDES, b + SIDES] for s in range(SIDES)]
tv, tf = np.vstack(tv), np.array(tf)
allv = (tv[None] * size[:, None, None] + np.stack([tx, ty, tz - 0.03], 1)[:, None]).reshape(-1, 3)
allf = (tf[None] + (np.arange(len(tx)) * len(tv))[:, None, None]).reshape(-1, 3)
mesh("trees", allv, allf, ground_material("trees", trees=True))

w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.75, 0.86, 1, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.75
sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 2.2; sun.angle = 0.6
so = bpy.data.objects.new("sun", sun); so.rotation_euler = (math.radians(38), 0, math.radians(35)); sc.collection.objects.link(so)

cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, 0, 0.06)
cam.rotation_euler = (math.pi / 2, 0, 0)  # the middle of the strip looks along +Y
c = cam.data
c.type = "PANO"; c.panorama_type = "EQUIRECTANGULAR"; c.clip_end = 500
c.latitude_min, c.latitude_max = 0, math.radians(TOP_DEG)
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False; sc.cycles.max_bounces = 2
sc.render.film_transparent = True
sc.view_settings.view_transform = "Standard"
sc.render.resolution_x, sc.render.resolution_y = WIDTH, round(WIDTH * TOP_DEG / 360)
sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
