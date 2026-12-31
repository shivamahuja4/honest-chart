"""Planet surfaces and the Milky Way for the 3D birth sky, painted procedurally in Blender.

    python render_planets.py OUT_DIR [name ...]      (Python 3.13 with `pip install bpy`)

Each map is the inside of a glowing sphere photographed by a 360-degree camera at its centre, so it comes out as an
equirectangular texture with no seam. These are artist's impressions, not measured maps.
"""
import sys

import bpy

OUT = sys.argv[1]
ONLY = sys.argv[2:]


class Mat:
    """A tiny node-building helper: every method returns an output socket."""

    def __init__(self):
        self.m = bpy.data.materials.new("m")
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        geo = self.t.nodes.new("ShaderNodeNewGeometry")
        self.p = geo.outputs["Position"]

    def new(self, kind, inputs=None, **props):
        n = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in (inputs or {}).items():
            self.set(n.inputs[k], v)
        return n

    def set(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, sock)
        else:
            sock.default_value = v

    def math(self, op, a, b=0.0, c=0.0):
        n = self.t.nodes.new("ShaderNodeMath")
        n.operation = op
        for s, v in zip(n.inputs, (a, b, c)):
            self.set(s, v)
        return n.outputs[0]

    def scale(self, v, xyz):
        n = self.t.nodes.new("ShaderNodeVectorMath")
        n.operation = "MULTIPLY"
        self.set(n.inputs[0], v)
        n.inputs[1].default_value = xyz
        return n.outputs[0]

    def warp(self, v, amount, scale, detail=4):
        noise = self.new("ShaderNodeTexNoise", {"Vector": v, "Scale": scale, "Detail": detail}).outputs["Color"]
        c = self.t.nodes.new("ShaderNodeVectorMath"); c.operation = "SUBTRACT"
        self.set(c.inputs[0], noise); c.inputs[1].default_value = (0.5, 0.5, 0.5)
        s = self.t.nodes.new("ShaderNodeVectorMath"); s.operation = "SCALE"
        self.set(s.inputs[0], c.outputs[0]); s.inputs["Scale"].default_value = amount
        a = self.t.nodes.new("ShaderNodeVectorMath"); a.operation = "ADD"
        self.set(a.inputs[0], v); self.set(a.inputs[1], s.outputs[0])
        return a.outputs[0]

    def noise(self, v, scale, detail=8, rough=0.55, dist=0.0):
        return self.new("ShaderNodeTexNoise", {"Vector": v, "Scale": scale, "Detail": detail, "Roughness": rough,
                                               "Distortion": dist}).outputs[0]

    def z(self, v):
        return self.new("ShaderNodeSeparateXYZ", {0: v}).outputs[2]

    def ramp(self, fac, stops):
        n = self.new("ShaderNodeValToRGB", {0: fac})
        e = n.color_ramp.elements
        while len(e) > 1:
            e.remove(e[-1])
        for i, (pos, hexc) in enumerate(stops):
            el = e[0] if i == 0 else e.new(pos)
            el.position = pos
            el.color = rgb(hexc)
        return n.outputs[0]

    def mix(self, fac, a, b, mode="MIX"):
        n = self.t.nodes.new("ShaderNodeMix")
        n.data_type = "RGBA"; n.blend_type = mode
        self.set(n.inputs[0], fac); self.set(n.inputs[6], a); self.set(n.inputs[7], b)
        return n.outputs[2]

    def emit(self, color):
        e = self.new("ShaderNodeEmission", {"Color": color})
        out = self.t.nodes.new("ShaderNodeOutputMaterial")
        self.t.links.new(e.outputs[0], out.inputs[0])
        return self.m


def rgb(h):
    def lin(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (*(lin(int(h[i:i + 2], 16)) for i in (0, 2, 4)), 1)


def grey(v):
    return (v, v, v, 1)


def craters(m, scale, depth=0.5):
    d = m.new("ShaderNodeTexVoronoi", {"Vector": m.warp(m.p, 0.05, 6), "Scale": scale}).outputs["Distance"]
    return m.ramp(d, [(0.0, "707070"), (0.22, "7a7a7a"), (0.3, "d8d8d8"), (0.4, "a8a8a8"), (1.0, "a0a0a0")])


def rocky(stops, crater=0.5, scale=2.2, dist=0.4):
    m = Mat()
    base = m.ramp(m.noise(m.p, scale, 14, 0.62, dist), stops)
    for s, f in ((4, crater), (11, crater), (26, crater * 0.7)):
        base = m.mix(f, base, craters(m, s), "OVERLAY")
    return m.emit(base)


def banded(stops, wobble=0.10, squash=0.25, fine=0.35, warp_scale=2.5, spot=None):
    """Gas giant: colour depends on height, pushed around by noise that is stretched along the bands."""
    m = Mat()
    flat = m.scale(m.p, (squash, squash, 1.0))
    swirl = m.warp(m.scale(m.p, (1, 1, 2.6)), wobble * 2.2, warp_scale * 1.6, 8)
    z = m.math("ADD", m.z(m.p), m.math("MULTIPLY", m.math("SUBTRACT", m.noise(swirl, warp_scale * 2, 10, 0.6, 1.2), 0.5), wobble))
    streak = m.math("MULTIPLY", m.math("SUBTRACT", m.noise(m.warp(flat, 0.03, 9), 14, 8, 0.6), 0.5), 0.09)
    base = m.ramp(m.math("MULTIPLY_ADD", m.math("ADD", z, streak), 0.5, 0.5), stops)
    curl = m.noise(m.warp(m.scale(m.p, (1, 1, 3.2)), 0.35, 5, 8), 9, 10, 0.65, 1.5)
    base = m.mix(fine, base, m.ramp(curl, [(0.3, "5a5a5a"), (0.5, "808080"), (0.7, "b8b8b8")]), "OVERLAY")
    if spot:
        (x, y, zz), size, col = spot
        d = m.new("ShaderNodeVectorMath", {0: m.scale(m.warp(m.p, 0.05, 8), (1, 1, 1.9)), 1: (x, y, zz * 1.9)}, operation="DISTANCE").outputs["Value"]
        base = m.mix(m.ramp(d, [(size * 1.05, "c0c0c0"), (size * 1.45, "000000")]), base, rgb("f1e2cb"))
        base = m.mix(m.ramp(d, [(0, "ffffff"), (size * 0.8, "e0e0e0"), (size, "000000")]), base, rgb(col))
    return m.emit(base)


def sun():
    m = Mat()
    cells = m.new("ShaderNodeTexVoronoi", {"Vector": m.warp(m.p, 0.12, 12), "Scale": 46}).outputs["Distance"]
    big = m.noise(m.p, 3, 12, 0.65, 1.0)
    f = m.math("ADD", m.math("MULTIPLY", big, 0.75), m.math("MULTIPLY", cells, 0.35))
    return m.emit(m.ramp(f, [(0.24, "a83200"), (0.38, "f07008"), (0.52, "ffa726"), (0.66, "ffd670"), (0.85, "fff6d8")]))


def mars():
    m = Mat()
    n = m.noise(m.p, 1.7, 14, 0.6, 0.6)
    base = m.ramp(n, [(0.3, "4a2417"), (0.44, "8a4526"), (0.54, "bd6a3c"), (0.68, "dc9a68")])
    base = m.mix(0.12, base, craters(m, 17), "OVERLAY")
    base = m.mix(0.35, base, m.ramp(m.noise(m.p, 12, 10, 0.7), [(0.3, "505050"), (0.7, "b0b0b0")]), "OVERLAY")
    edge = m.math("ADD", m.math("ABSOLUTE", m.z(m.p)), m.math("MULTIPLY", m.math("SUBTRACT", m.noise(m.p, 7, 8), 0.5), 0.10))
    south = m.ramp(edge, [(0.972, "000000"), (0.985, "ffffff")])
    return m.emit(m.mix(south, base, rgb("f4efe9")))


def venus():
    m = Mat()
    v = m.warp(m.scale(m.p, (0.7, 0.7, 2.0)), 0.55, 1.6, 6)
    n = m.noise(v, 2.4, 10, 0.55, 1.4)
    return m.emit(m.ramp(n, [(0.28, "b98a4a"), (0.42, "d9b36f"), (0.54, "edd39b"), (0.7, "faf0d2")]))


def pluto():
    m = Mat()
    base = m.ramp(m.noise(m.p, 1.8, 14, 0.62, 0.5), [(0.3, "4a2c1f"), (0.45, "9a7556"), (0.58, "cdb08f"), (0.75, "e8d8c0")])
    base = m.mix(0.4, base, craters(m, 13), "OVERLAY")
    for c in ((-0.93, 0.2, 0.18), (-0.93, -0.2, 0.18), (-0.98, 0.0, -0.1)):  # the pale heart, facing the viewer
        d = m.new("ShaderNodeVectorMath", {0: m.warp(m.p, 0.09, 7), 1: c}, operation="DISTANCE").outputs["Value"]
        base = m.mix(m.ramp(d, [(0.26, "ffffff"), (0.31, "000000")]), base, rgb("f3e8d6"))
    return m.emit(base)


def milkyway():
    """Galactic coordinates: +X is the centre of the galaxy, +Z its north pole."""
    m = Mat()
    p = m.warp(m.p, 0.10, 3, 8)
    x, _, z = m.new("ShaderNodeSeparateXYZ", {0: p}).outputs
    core = m.math("MULTIPLY_ADD", m.math("ADD", x, 1.0), 0.5, 0.0)  # 1 towards the centre, 0 away from it
    width = m.math("MULTIPLY_ADD", m.math("POWER", core, 6.0), 0.13, 0.11)
    q = m.math("DIVIDE", z, width)
    glow = m.math("EXPONENT", m.math("MULTIPLY", m.math("MULTIPLY", q, q), -1.0))
    glow = m.math("MULTIPLY", glow, m.math("MULTIPLY_ADD", m.math("POWER", core, 2.0), 0.75, 0.25))
    clouds = m.ramp(m.noise(p, 7, 14, 0.66, 0.6), [(0.34, "101010"), (0.52, "6a6a6a"), (0.70, "ffffff")])
    clouds = m.mix(1.0, clouds, m.ramp(m.noise(m.p, 2.6, 6, 0.6, 0.8), [(0.32, "404040"), (0.62, "ffffff")]), "MULTIPLY")
    q2 = m.math("DIVIDE", m.math("ADD", z, m.math("MULTIPLY", m.math("SUBTRACT", m.noise(m.p, 4, 8), 0.5), 0.12)), 0.045)
    rift = m.math("EXPONENT", m.math("MULTIPLY", m.math("MULTIPLY", q2, q2), -1.0))
    rift = m.math("MULTIPLY", rift, m.ramp(m.noise(p, 5, 12, 0.7), [(0.40, "000000"), (0.58, "ffffff")]))
    lum = m.math("MULTIPLY", glow, m.math("SUBTRACT", 1.0, m.math("MULTIPLY", rift, 0.88)))
    tint = m.mix(m.math("POWER", core, 2.0), rgb("8fa6dc"), rgb("ffdcb4"))
    col = m.mix(1.0, tint, clouds, "MULTIPLY")
    e = m.new("ShaderNodeEmission", {"Color": col, "Strength": lum})
    out = m.t.nodes.new("ShaderNodeOutputMaterial")
    m.t.links.new(e.outputs[0], out.inputs[0])
    return m.m


MAPS = {
    "sun": (1024, sun),
    "mercury": (1024, lambda: rocky([(0.3, "4c4540"), (0.5, "8d827a"), (0.7, "c4b8ac")], 0.6)),
    "venus": (1024, venus),
    "mars": (1024, mars),
    "jupiter": (1024, lambda: banded([(0.0, "7d6a5c"), (0.13, "a88f78"), (0.22, "d9c4a5"), (0.30, "b98a66"), (0.36, "e9dac0"),
                                      (0.40, "a2603c"), (0.455, "8f4f31"), (0.48, "f1e6d2"), (0.545, "f4ead8"), (0.565, "9c5836"),
                                      (0.62, "b3714a"), (0.65, "ead9bd"), (0.74, "c9a581"), (0.80, "dcc8ab"), (0.9, "94806f"), (1.0, "6f6055")],
                                     spot=((-0.85, -0.35, -0.38), 0.17, "b5502f"))),
    "saturn": (1024, lambda: banded([(0.0, "9a8256"), (0.15, "c4a873"), (0.28, "e2cb98"), (0.36, "cfb27c"), (0.45, "f0dfb4"), (0.52, "f5e8c4"),
                                     (0.60, "dbc08a"), (0.70, "e6d2a0"), (0.82, "bfa470"), (0.94, "93855f"), (1.0, "7e7b66")], wobble=0.03, fine=0.10)),
    "uranus": (512, lambda: banded([(0.0, "86c3cc"), (0.4, "a5dbe0"), (0.7, "b9e6e8"), (1.0, "d8f2f0")], wobble=0.02, fine=0.04)),
    "neptune": (1024, lambda: banded([(0.0, "24449b"), (0.25, "3563c4"), (0.45, "4d80dc"), (0.6, "3a68cb"), (0.8, "5a8fe6"), (1.0, "2b4da6")],
                                     wobble=0.10, fine=0.22, spot=((-0.9, 0.3, -0.3), 0.13, "1d3682"))),
    "pluto": (1024, pluto),
    "chiron": (512, lambda: rocky([(0.3, "332f33"), (0.5, "6a625f"), (0.7, "a1968c")], 0.8, 3.0)),
    "milkyway": (4096, milkyway),
}


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = 6
    s.cycles.use_denoising = False
    s.view_settings.view_transform = "Standard"
    s.render.image_settings.file_format = "PNG"
    bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128, radius=1)
    ball = bpy.context.object
    bpy.ops.object.shade_smooth()
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    s.collection.objects.link(cam)
    s.camera = cam
    cam.data.type = "PANO"
    cam.data.panorama_type = "EQUIRECTANGULAR"
    cam.rotation_euler = (1.5707963, 0, -1.5707963)  # the middle of the map looks along +X
    return s, ball


for name, (width, build) in MAPS.items():
    if ONLY and name not in ONLY:
        continue
    s, ball = setup()
    ball.data.materials.append(build())
    s.render.resolution_x, s.render.resolution_y = width, width // 2
    s.render.filepath = f"{OUT}/{name}.png"
    bpy.ops.render.render(write_still=True)
    print("done", name, flush=True)
