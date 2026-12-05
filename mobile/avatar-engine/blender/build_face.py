"""
Headless Blender script: turn a Tripo/Mixamo GLB into a TalkingHead-ready avatar.
 - scales to human size (hips ~1.0 m), strips 'mixamorig:' from bone names
 - adds LeftEye/RightEye bones
 - cuts the mouth slit, adds a mouth interior (cavity + teeth)
 - builds ARKit-style + Oculus viseme shape keys procedurally
Usage: blender -b --python build_face.py -- config.json
"""
import bpy, bmesh, sys, json, math, heapq
from mathutils import Vector, Matrix

import os
_cfg_path = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
cfg = json.load(open(_cfg_path))
for _k in ("src", "out"):
    cfg[_k] = os.path.normpath(os.path.join(os.path.dirname(_cfg_path), cfg[_k]))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=cfg["src"], merge_vertices=True)

arm = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
body = next(o for o in bpy.context.scene.objects if o.type == "MESH")
arm.name = "Armature"; arm.data.name = "Armature"
body.name = "AvatarBody"

# ---------------------------------------------------------------- bone names
for b in arm.data.bones:
    b.name = b.name.replace("mixamorig:", "")
for vg in body.vertex_groups:  # (renaming bones renames groups, but be safe)
    vg.name = vg.name.replace("mixamorig:", "")

# ---------------------------------------------------------------- scale
hips_z = (arm.matrix_world @ arm.data.bones["Hips"].head_local).z
S = cfg.get("hips_height", 1.0) / hips_z
print("SCALE", S)
root = arm.parent
bpy.ops.object.select_all(action="DESELECT")
for o in (arm, body):
    o.select_set(True)
bpy.context.view_layer.objects.active = arm
# clear parent of armature (keep transform), then scale and apply
if root:
    mw = arm.matrix_world.copy(); arm.parent = None; arm.matrix_world = mw
body_mw = body.matrix_world.copy(); body.parent = None; body.matrix_world = body_mw
for o in (arm, body):
    o.matrix_world = Matrix.Scale(S, 4) @ o.matrix_world
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
body.parent = arm
body.matrix_parent_inverse = arm.matrix_world.inverted()
if root:
    bpy.data.objects.remove(root)

def L(p):  # landmark from (unscaled) config units -> world
    return Vector(p) * S

mx, mz = cfg["mouth_center"][0] * S, cfg["mouth_center"][1] * S
W = cfg["mouth_halfwidth"] * S
chin_z = cfg["chin_z"] * S
eyes = [dict(cx=e[0] * S, cz=e[1] * S, hw=e[2] * S, hh=e[3] * S) for e in cfg["eyes"]]  # [L(+x), R(-x)] order by x
brow_z = cfg["brow_z"] * S

me = body.data
bm = bmesh.new(); bm.from_mesh(me)
bm.verts.ensure_lookup_table()
mwb = body.matrix_world  # identity-ish now
def wco(v): return mwb @ v.co

# ---------------------------------------------------------------- islands
island = {}
cid = 0
for v in bm.verts:
    if v.index in island: continue
    stack = [v]; island[v.index] = cid
    while stack:
        a = stack.pop()
        for e in a.link_edges:
            o = e.other_vert(a)
            if o.index not in island:
                island[o.index] = cid; stack.append(o)
    cid += 1
sizes = {}
for k, c in island.items(): sizes[c] = sizes.get(c, 0) + 1
# the island containing the vertex closest to the mouth front is the face island
def front_y_near(x, z, r):
    ys = [wco(v).y for v in bm.verts if abs(wco(v).x - x) < r and abs(wco(v).z - z) < r]
    return min(ys)
yfront = front_y_near(mx, mz, W * 0.5)
face_v = min(bm.verts, key=lambda v: (wco(v) - Vector((mx, yfront, mz))).length)
face_island = island[face_v.index]
print("ISLANDS", len(sizes), "face island size", sizes[face_island], "largest", max(sizes.values()))

# ---------------------------------------------------------------- mouth slit (Dijkstra along groove)
tolz = W * 0.35
cand = set()
for v in bm.verts:
    p = wco(v)
    if island[v.index] == face_island and abs(p.x - mx) <= W * 1.08 and abs(p.z - mz) < tolz and p.y < yfront + W * 0.9:
        cand.add(v.index)
# per-x local surface depth so we can prefer the groove (deepest points)
def vpen(v):
    p = wco(v)
    neigh = [wco(o) for e in v.link_edges for o in [e.other_vert(v)]]
    avg_y = sum(n.y for n in neigh) / len(neigh)
    groove = (p.y - avg_y) / (W * 0.05)  # >0 when deeper than neighbours
    return 1.0 + 4.0 * ((p.z - mz) / tolz) ** 2 - 0.6 * max(-1.0, min(1.0, groove))

def nearest(pt):
    return min((bm.verts[i] for i in cand), key=lambda v: (wco(v).xz - pt).length)
from mathutils import Vector as V2
vL = nearest(V2((mx - W, mz))); vR = nearest(V2((mx + W, mz)))
dist = {vL.index: 0.0}; prev = {}; pq = [(0.0, vL.index)]
pen = {i: max(0.2, vpen(bm.verts[i])) for i in cand}
while pq:
    d, i = heapq.heappop(pq)
    if i == vR.index: break
    if d > dist.get(i, 1e9): continue
    v = bm.verts[i]
    for e in v.link_edges:
        o = e.other_vert(v)
        if o.index not in cand: continue
        nd = d + e.calc_length() * (pen[i] + pen[o.index]) * 0.5
        if nd < dist.get(o.index, 1e9):
            dist[o.index] = nd; prev[o.index] = i; heapq.heappush(pq, (nd, o.index))
path = [vR.index]
while path[-1] != vL.index:
    path.append(prev[path[-1]])
path.reverse()
path_pts = [wco(bm.verts[i]).copy() for i in path]
print("SLIT verts", len(path), "z range", min(p.z for p in path_pts) / S, max(p.z for p in path_pts) / S)
pts_sorted = sorted(path_pts, key=lambda p: p.x)
def zline(x):
    if x <= pts_sorted[0].x: return pts_sorted[0].z
    if x >= pts_sorted[-1].x: return pts_sorted[-1].z
    for a, b in zip(pts_sorted, pts_sorted[1:]):
        if a.x <= x <= b.x:
            t = (x - a.x) / max(1e-9, b.x - a.x); return a.z + t * (b.z - a.z)
    return mz
path_edges = []
for a, b in zip(path, path[1:]):
    e = bm.edges.get((bm.verts[a], bm.verts[b]))
    path_edges.append(e)
bmesh.ops.split_edges(bm, edges=path_edges)
bm.verts.ensure_lookup_table(); bm.verts.index_update()
# classify the new slit verts (upper/lower lip side)
lower_line = set()
slit_set = set()
groups = {}
for v in bm.verts:
    p = wco(v)
    for k, q in enumerate(path_pts):
        if (p - q).length < 1e-7:
            slit_set.add(v.index); groups.setdefault(k, []).append(v); break
pts_sorted = sorted(path_pts, key=lambda p: p.x)
endpoint_ids = set(v.index for k, vs in groups.items() if len(vs) < 2 for v in vs)
seed = min((v for v in bm.verts if abs(wco(v).x - mx) < 0.3 * W and wco(v).z < mz - 0.25 * W and wco(v).z > mz - 0.6 * W and wco(v).y < yfront + W),
           key=lambda v: wco(v).y)
seen = {seed.index}; stack = [seed]
while stack:
    a_ = stack.pop()
    for e in a_.link_edges:
        o = e.other_vert(a_)
        if o.index in seen or o.index in endpoint_ids: continue
        q = wco(o)
        if not (pts_sorted[0].x + 1e-6 < q.x < pts_sorted[-1].x - 1e-6) or q.z > mz + 0.5 * W or q.z < mz - 1.5 * W or q.y > yfront + 1.5 * W: continue
        seen.add(o.index); stack.append(o)
for k, vs in groups.items():
    if len(vs) < 2: continue
    low = [v for v in vs if v.index in seen]
    if len(low) == 1: lower_line.add(low[0].index)
    else:
        def avgz(v): return sum((mwb @ f.calc_center_median()).z for f in v.link_faces) / max(1, len(v.link_faces))
        lower_line.add(min(vs, key=avgz).index); print("SLIT fallback at", k, len(low))
lower_region = set(seen)
flood_box = (pts_sorted[0].x, pts_sorted[-1].x)
print("SLIT split verts", len(slit_set), "lower side", len(lower_line), "lower region", len(lower_region))
bm.to_mesh(me); bm.free()
me.update()

# ---------------------------------------------------------------- helpers
def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t)

verts = me.vertices
P = [mwb @ v.co for v in verts]
ISL = None  # island ids changed after split; recompute cheaply via bmesh
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
island = {}
cid = 0
for v in bm.verts:
    if v.index in island: continue
    stack = [v]; island[v.index] = cid
    while stack:
        a = stack.pop()
        for e in a.link_edges:
            o = e.other_vert(a)
            if o.index not in island: island[o.index] = cid; stack.append(o)
    cid += 1
bm.free()
face_island = island[min(range(len(P)), key=lambda i: (P[i] - Vector((mx, yfront, mz))).length)]
on_face = [island[i] == face_island for i in range(len(P))]

pivot = Vector((mx, yfront + cfg.get("jaw_pivot_back", 0.075) * S, mz + 0.012 * S))
head_depth_front = yfront

def is_lower(i):
    if i in lower_line or i in lower_region: return True
    if i in slit_set: return False
    p = P[i]
    if flood_box[0] < p.x < flood_box[1] and mz - 1.5 * W < p.z < mz + 0.5 * W and p.y < yfront + 1.5 * W:
        return False  # inside flood box but not reached -> upper lip side
    return p.z < zline(p.x) - 1e-6

def w_jaw(i):
    if not on_face[i]: return 0.0
    p = P[i]
    if not is_lower(i): return 0.0
    ax = abs(p.x - mx)
    lat = 1.0 - smooth(1.5 * W, 2.7 * W, ax)
    below = zline(p.x) - p.z
    corner = max(0.0, min(1.0, below / (0.55 * W) + max(0.0, 1.0 - (ax / W) ** 2) ** 0.7))
    neck = smooth(chin_z - 0.35 * W * 2.2, chin_z + 0.05 * W, p.z)
    depth = 1.0 - smooth(pivot.y - 0.04 * S, pivot.y, p.y)
    return lat * corner * neck * depth

def lip_region(i, rx=1.35, rz_up=0.75, rz_dn=0.9):
    if not on_face[i]: return 0.0
    p = P[i]
    dz = p.z - zline(p.x)
    rz = rz_up if dz > 0 else rz_dn
    d = math.sqrt(((p.x - mx) / (rx * W)) ** 2 + (dz / (rz * W)) ** 2)
    front = 1.0 - smooth(yfront + 0.35 * W, yfront + 0.9 * W, p.y)
    return (1.0 - smooth(0.45, 1.0, d)) * front

def rot_jaw(p, ang):
    r = Matrix.Rotation(ang, 3, "X")
    return pivot + r @ (p - pivot)

JAW_MAX = math.radians(cfg.get("jaw_deg", 17))

# primitive delta fields over the body mesh -----------------------------------
def prim_jaw(a):
    out = {}
    for i, p in enumerate(P):
        w = w_jaw(i)
        if w > 0: out[i] = (rot_jaw(p, JAW_MAX * a * w) - p)
    return out

def prim_wide(a):  # corners out + slightly back, lips thin
    out = {}
    for i, p in enumerate(P):
        w = lip_region(i, rx=1.6, rz_up=0.8, rz_dn=0.8)
        if w <= 0: continue
        sx = (p.x - mx) / W
        out[i] = Vector((0.28 * W * sx, 0.06 * W * abs(sx), 0.0)) * a * w
    return out

def prim_pucker(a):  # lips gather to centre and push forward
    out = {}
    for i, p in enumerate(P):
        w = lip_region(i, rx=1.45, rz_up=0.8, rz_dn=0.9)
        if w <= 0: continue
        dz = p.z - zline(p.x)
        out[i] = Vector((-(p.x - mx) * 0.38, -0.32 * W, -dz * 0.15)) * a * w
    return out

def prim_upper_lip(a):  # raise upper lip (shows teeth)
    out = {}
    for i, p in enumerate(P):
        if is_lower(i): continue
        w = lip_region(i, rx=1.0, rz_up=0.6, rz_dn=0.1)
        if w <= 0: continue
        out[i] = Vector((0, 0.03 * W, 0.16 * W)) * a * w
    return out

def prim_press(a):  # lips press together & roll in a bit
    out = {}
    for i, p in enumerate(P):
        w = lip_region(i, rx=1.1, rz_up=0.45, rz_dn=0.5)
        if w <= 0: continue
        dz = p.z - zline(p.x)
        out[i] = Vector((0, 0.03 * W, -dz * 0.35)) * a * w
    return out

def prim_lower_tuck(a):  # lower lip up & back under upper teeth (F/V)
    out = {}
    for i, p in enumerate(P):
        if not is_lower(i): continue
        w = lip_region(i, rx=1.0, rz_up=0.1, rz_dn=0.55)
        if w <= 0: continue
        out[i] = Vector((0, 0.22 * W, 0.05 * W)) * a * w
    return out

def prim_smile(a, side):  # side=+1 character's left (+x)
    out = {}
    cx = mx + side * W
    cz = zline(cx)
    R = 1.25 * W
    for i, p in enumerate(P):
        if not on_face[i]: continue
        d = math.sqrt((p.x - cx) ** 2 + ((p.z - cz) * 1.2) ** 2)
        if d > R or p.y > yfront + 1.2 * W: continue
        w = (1.0 - smooth(0.0, R, d))
        out[i] = Vector((side * 0.22 * W, 0.12 * W, 0.30 * W)) * a * w
    return out

def prim_blink(eye):
    out = {}
    cx, cz, hw, hh = eye["cx"], eye["cz"], eye["hw"] * 1.12, eye["hh"]
    for i, p in enumerate(P):
        if not on_face[i]: continue
        ex = (p.x - cx) / hw
        if abs(ex) >= 1.15: continue
        prof = math.sqrt(max(0.0, 1.0 - min(1.0, abs(ex)) ** 2))
        z_up = cz + hh * prof
        z_low = cz - hh * 0.9 * prof
        top = z_up + (brow_z - cz - hh) * 0.35 + 0.4 * hh
        if p.z < z_low or p.z > top: continue
        lat = 1.0 - smooth(1.0, 1.15, abs(ex))
        span = z_up - z_low
        if p.z <= z_up:
            nz = z_low + (p.z - z_low) * 0.03
            out[i] = Vector((0, -0.0015 * S, nz - p.z)) * lat
        else:
            f = 1.0 - smooth(z_up, top, p.z)
            out[i] = Vector((0, -0.0015 * S * f, -span * 0.97 * f)) * lat
    return out

def prim_brow(a, inner_only=False, sides=(1, -1)):
    out = {}
    for e in eyes:
        side = 1 if e["cx"] > mx else -1
        if side not in sides: continue
        for i, p in enumerate(P):
            if not on_face[i]: continue
            dx = (p.x - e["cx"]) / (e["hw"] * 1.8)
            dz = (p.z - brow_z) / (e["hh"] * 2.2)
            d = math.sqrt(dx * dx + dz * dz)
            if d >= 1: continue
            w = 1.0 - smooth(0.3, 1.0, d)
            if inner_only:
                w *= smooth(e["hw"] * 1.2, -e["hw"] * 0.6, (p.x - mx) * side - (e["cx"] - mx) * side + e["hw"] * 0.0)
            prev = out.get(i, Vector())
            out[i] = prev + Vector((0, 0, a * 0.18 * e["hh"] * 2)) * w
    return out

def combine(*fields):
    out = {}
    for f in fields:
        for i, d in f.items():
            out[i] = out.get(i, Vector()) + d
    return out

# ---------------------------------------------------------------- mouth interior
bpy.ops.object.select_all(action="DESELECT")
mat_dark = bpy.data.materials.new("MouthInside"); mat_dark.use_nodes = True
bsdf = mat_dark.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (0.12, 0.025, 0.03, 1); bsdf.inputs["Roughness"].default_value = 0.9
mat_teeth = bpy.data.materials.new("Teeth"); mat_teeth.use_nodes = True
b2 = mat_teeth.node_tree.nodes["Principled BSDF"]
b2.inputs["Base Color"].default_value = (0.92, 0.9, 0.85, 1); b2.inputs["Roughness"].default_value = 0.35

parts = []
def yline(x):
    if x <= pts_sorted[0].x: return pts_sorted[0].y
    if x >= pts_sorted[-1].x: return pts_sorted[-1].y
    for a, b in zip(pts_sorted, pts_sorted[1:]):
        if a.x <= x <= b.x:
            t = (x - a.x) / max(1e-9, b.x - a.x); return a.y + t * (b.y - a.y)
    return yfront
def grid_obj(name, x0, x1, z0, z1, nx, nz, yfun, mat):
    mesh = bpy.data.meshes.new(name); o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    vs = []; fs = []
    for j in range(nz + 1):
        for i in range(nx + 1):
            x = x0 + (x1 - x0) * i / nx; z = z0 + (z1 - z0) * j / nz
            vs.append((x, yfun(x, z), z))
    for j in range(nz):
        for i in range(nx):
            a = j * (nx + 1) + i; fs.append((a, a + 1, a + nx + 2, a + nx + 1))
    mesh.from_pydata(vs, [], fs); mesh.update()
    # flip so normals face -Y (towards viewer)
    for poly in mesh.polygons:
        pass
    mesh.materials.append(mat)
    return o
back = cfg.get("cavity_back", 0.35) * W
cav = grid_obj("cavity", mx - 1.12 * W, mx + 1.12 * W, mz - 0.85 * W, mz + 0.4 * W, 20, 16,
               lambda x, z: yline(max(mx - W, min(mx + W, x))) + back + 0.3 * W * ((x - mx) / W) ** 2 + (0.6 * W * ((mz - z) / W) ** 2 if z < mz else 0.0), mat_dark)
parts.append(cav)
teeth_objs = []
for row, (z0, z1, dy) in enumerate([(mz - 0.13 * W, mz + 0.05 * W, cfg.get("teeth_back", 0.20) * W), (mz - 0.24 * W, mz - 0.08 * W, cfg.get("teeth_back", 0.20) * W + 0.05 * W)]):
    t = grid_obj("teeth%d" % row, mx - 0.6 * W, mx + 0.6 * W, z0, z1, 12, 2,
                 lambda x, z, dy=dy: yline(x) + dy + 0.12 * W * ((x - mx) / (0.6 * W)) ** 2, mat_teeth)
    t["lower"] = bool(row)
    parts.append(t); teeth_objs.append(t)
print("SLIT y", [round((p.y - yfront) / W, 2) for p in pts_sorted])
for o in parts:
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.select_set(False)
# mark lower teeth verts before join
for t in teeth_objs:
    vg = t.vertex_groups.new(name="__lower")
    if t["lower"]:
        vg.add(list(range(len(t.data.vertices))), 1.0, "REPLACE")
cav.vertex_groups.new(name="__lower")
for t in teeth_objs:
    g = t.vertex_groups.new(name="__teeth"); g.add(list(range(len(t.data.vertices))), 1.0, "REPLACE")
cav.vertex_groups.new(name="__teeth")
bpy.ops.object.select_all(action="DESELECT")
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = cav
bpy.ops.object.join()
mouth = cav; mouth.name = "AvatarMouth"
hg = mouth.vertex_groups.new(name="Head")
hg.add(list(range(len(mouth.data.vertices))), 1.0, "REPLACE")
low_g = mouth.vertex_groups["__lower"].index
MP = [mouth.matrix_world @ v.co for v in mouth.data.vertices]
m_lower = []
for v in mouth.data.vertices:
    w = 0.0
    for g in v.groups:
        if g.group == low_g: w = g.weight
    m_lower.append(w)
teeth_g = mouth.vertex_groups["__teeth"].index
m_teeth = [any(g.group == teeth_g and g.weight > 0.5 for g in v.groups) for v in mouth.data.vertices]
mouth.vertex_groups.remove(mouth.vertex_groups["__teeth"])
mouth.vertex_groups.remove(mouth.vertex_groups["__lower"])
mouth.parent = arm
mouth.matrix_parent_inverse = arm.matrix_world.inverted()
mod = mouth.modifiers.new("Armature", "ARMATURE"); mod.object = arm

def mouth_jaw(a):
    out = {}
    for i, p in enumerate(MP):
        w = m_lower[i]
        if w == 0.0 and p.z < mz - 0.05 * W:  # lower half of cavity follows partially
            w = smooth(mz - 0.05 * W, mz - 0.7 * W, p.z) * 0.9
        if w > 0: out[i] = rot_jaw(p, JAW_MAX * a * w) - p
    return out

def mouth_pucker(a):
    out = {}
    for i, p in enumerate(MP):
        if not m_teeth[i]: continue
        out[i] = Vector((-(p.x - mx) * 0.6, 0.06 * W, 0)) * a
    return out

# ---------------------------------------------------------------- shape keys
body.shape_key_add(name="Basis", from_mix=False)
mouth.shape_key_add(name="Basis", from_mix=False)
inv_b = mwb.inverted().to_3x3()
inv_m = mouth.matrix_world.inverted().to_3x3()

def add_key(name, field, mfield=None):
    k = body.shape_key_add(name=name, from_mix=False)
    for i, d in field.items():
        k.data[i].co = verts[i].co + inv_b @ d
    km = mouth.shape_key_add(name=name, from_mix=False)
    if mfield:
        for i, d in mfield.items():
            km.data[i].co = mouth.data.vertices[i].co + inv_m @ d

def viseme(jaw=0.0, wide=0.0, pucker=0.0, upper=0.0, press=0.0, tuck=0.0):
    fs = []
    if jaw: fs.append(prim_jaw(jaw))
    if wide: fs.append(prim_wide(wide))
    if pucker: fs.append(prim_pucker(pucker))
    if upper: fs.append(prim_upper_lip(upper))
    if press: fs.append(prim_press(press))
    if tuck: fs.append(prim_lower_tuck(tuck))
    mf = combine(mouth_jaw(jaw) if jaw else {}, mouth_pucker(pucker) if pucker else {})
    return combine(*fs), mf

VIS = {
    "sil": {}, "PP": dict(press=1.0), "FF": dict(jaw=0.08, tuck=1.0, upper=0.25),
    "TH": dict(jaw=0.22, upper=0.2), "DD": dict(jaw=0.32, wide=0.2, upper=0.2),
    "kk": dict(jaw=0.38, wide=0.15), "CH": dict(jaw=0.22, pucker=0.5, upper=0.3),
    "SS": dict(jaw=0.12, wide=0.5, upper=0.3), "nn": dict(jaw=0.28, wide=0.1),
    "RR": dict(jaw=0.28, pucker=0.45), "aa": dict(jaw=1.0, wide=0.1),
    "E": dict(jaw=0.5, wide=0.55, upper=0.2), "I": dict(jaw=0.32, wide=0.42, upper=0.15),
    "O": dict(jaw=0.65, pucker=0.55), "U": dict(jaw=0.25, pucker=1.0),
}
for n, kw in VIS.items():
    f, mf = viseme(**kw)
    add_key("viseme_" + n, f, mf)

add_key("jawOpen", prim_jaw(1.0), mouth_jaw(1.0))
add_key("mouthOpen", prim_jaw(0.6), mouth_jaw(0.6))
add_key("mouthPucker", prim_pucker(1.0), mouth_pucker(1.0))
f, mf = viseme(jaw=0.3, pucker=0.7); add_key("mouthFunnel", f, mf)
add_key("mouthPressLeft", prim_press(0.6)); add_key("mouthPressRight", prim_press(0.6))
add_key("mouthRollLower", prim_lower_tuck(0.7)); add_key("mouthRollUpper", prim_press(0.6))
add_key("mouthSmileLeft", prim_smile(1.0, +1)); add_key("mouthSmileRight", prim_smile(1.0, -1))
add_key("mouthSmile", combine(prim_smile(0.8, +1), prim_smile(0.8, -1)))
add_key("mouthFrownLeft", prim_smile(-0.5, +1)); add_key("mouthFrownRight", prim_smile(-0.5, -1))
add_key("mouthStretchLeft", prim_wide(0.5)); add_key("mouthStretchRight", prim_wide(0.5))
add_key("mouthUpperUpLeft", prim_upper_lip(0.5)); add_key("mouthUpperUpRight", prim_upper_lip(0.5))
eyeL = max(eyes, key=lambda e: e["cx"]); eyeR = min(eyes, key=lambda e: e["cx"])
add_key("eyeBlinkLeft", prim_blink(eyeL)); add_key("eyeBlinkRight", prim_blink(eyeR))
add_key("eyesClosed", combine(prim_blink(eyeL), prim_blink(eyeR)))
def scaled(field, k): return {i: d * k for i, d in field.items()}
add_key("eyeSquintLeft", scaled(prim_blink(eyeL), 0.3)); add_key("eyeSquintRight", scaled(prim_blink(eyeR), 0.3))
add_key("eyeWideLeft", prim_brow(0.4, sides=(1,))); add_key("eyeWideRight", prim_brow(0.4, sides=(-1,)))
add_key("browInnerUp", prim_brow(1.0))
add_key("browOuterUpLeft", prim_brow(0.8, sides=(1,))); add_key("browOuterUpRight", prim_brow(0.8, sides=(-1,)))
add_key("browDownLeft", prim_brow(-0.7, sides=(1,))); add_key("browDownRight", prim_brow(-0.7, sides=(-1,)))
add_key("cheekSquintLeft", scaled(prim_smile(1.0, +1), 0.3)); add_key("cheekSquintRight", scaled(prim_smile(1.0, -1), 0.3))
add_key("cheekPuff", prim_wide(0.25))

def prim_look(eye, dx, dz):
    out = {}
    cx, cz, hw, hh = eye["cx"], eye["cz"], eye["hw"], eye["hh"]
    for i, p in enumerate(P):
        if not on_face[i]: continue
        ex = (p.x - cx) / hw; ez = (p.z - cz) / hh
        r = math.sqrt(ex * ex + ez * ez)
        if r >= 0.95: continue
        w = 1.0 - smooth(0.35, 0.95, r)
        out[i] = Vector((dx * hw * 0.22, 0, dz * hh * 0.28)) * w
    return out
def prim_shift(dx):
    out = {}
    for i, p in enumerate(P):
        w = lip_region(i, rx=1.5, rz_up=0.8, rz_dn=0.9)
        if w > 0: out[i] = Vector((dx * 0.18 * W, 0, 0)) * w
    return out
for nm, e in (("Left", eyeL), ("Right", eyeR)):
    toward_nose = -1 if e["cx"] > mx else 1
    add_key("eyeLookUp" + nm, prim_look(e, 0, 1)); add_key("eyeLookDown" + nm, prim_look(e, 0, -1))
    add_key("eyeLookIn" + nm, prim_look(e, toward_nose, 0)); add_key("eyeLookOut" + nm, prim_look(e, -toward_nose, 0))
add_key("eyesLookUp", combine(prim_look(eyeL, 0, 1), prim_look(eyeR, 0, 1)))
add_key("eyesLookDown", combine(prim_look(eyeL, 0, -1), prim_look(eyeR, 0, -1)))
add_key("mouthLeft", prim_shift(1)); add_key("mouthRight", prim_shift(-1))
f, mf = viseme(jaw=0.15); add_key("jawForward", {}); add_key("jawLeft", {}); add_key("jawRight", {})
add_key("mouthClose", prim_press(0.5))
add_key("mouthLowerDownLeft", prim_jaw(0.12), mouth_jaw(0.12)); add_key("mouthLowerDownRight", prim_jaw(0.12), mouth_jaw(0.12))
add_key("mouthShrugLower", prim_lower_tuck(0.4)); add_key("mouthShrugUpper", prim_upper_lip(0.3))
add_key("mouthDimpleLeft", scaled(prim_smile(0.4, +1), 0.5)); add_key("mouthDimpleRight", scaled(prim_smile(0.4, -1), 0.5))
add_key("noseSneerLeft", prim_upper_lip(0.2)); add_key("noseSneerRight", prim_upper_lip(0.2))
add_key("tongueOut", {})

# ---------------------------------------------------------------- eye bones
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = arm; arm.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
eb = arm.data.edit_bones
head_b = eb["Head"]
for name, e in (("LeftEye", eyeL), ("RightEye", eyeR)):
    b = eb.new(name)
    yy = front_y_near(e["cx"], e["cz"], e["hw"]) + 0.012 * S if False else yfront + 0.01 * S
    b.head = arm.matrix_world.inverted() @ Vector((e["cx"], yy, e["cz"]))
    b.tail = arm.matrix_world.inverted() @ Vector((e["cx"], yy - 0.02 * S, e["cz"]))
    b.parent = head_b; b.use_deform = False
# ---- Mixamo/RPM bone axes: Y along bone, Z = forward (spine/legs), down (arms), up (feet)
for b in eb: b.use_connect = False
child_of = {"Hips": "Spine", "Spine": "Spine1", "Spine1": "Spine2", "Spine2": "Neck", "Neck": "Head", "Head": "HeadTop_End"}
for sd in ("Left", "Right"):
    child_of.update({sd + "Shoulder": sd + "Arm", sd + "Arm": sd + "ForeArm", sd + "ForeArm": sd + "Hand", sd + "Hand": sd + "HandMiddle1",
                     sd + "UpLeg": sd + "Leg", sd + "Leg": sd + "Foot", sd + "Foot": sd + "ToeBase", sd + "ToeBase": sd + "Toe_End"})
    for f in ("Thumb", "Index", "Middle", "Ring", "Pinky"):
        for k in (1, 2, 3):
            child_of[sd + "Hand" + f + str(k)] = sd + "Hand" + f + str(k + 1)
FWD = Vector((0, -1, 0)); UP = Vector((0, 0, 1)); DOWN = Vector((0, 0, -1))
def hint(name):
    if "Foot" in name or "Toe" in name: return UP
    if "Hand" in name or "Arm" in name or "Shoulder" in name: return DOWN
    return FWD
done = set()
for name, child in child_of.items():
    if name not in eb or child not in eb: continue
    b = eb[name]; d = eb[child].head - b.head
    if d.length < 1e-6: continue
    b.tail = b.head + d.normalized() * max(d.length, 0.01)
    done.add(name)
for b in eb:  # end bones: continue parent direction
    if b.name not in done and b.parent is not None and b.name not in ("LeftEye", "RightEye"):
        d = (b.parent.tail - b.parent.head).normalized()
        b.tail = b.head + d * max(0.01, b.length)
for b in eb:
    if b.name in ("LeftEye", "RightEye"):
        b.tail = b.head + Vector((0, 0, 0.03 * S)); b.align_roll(FWD)  # like Head: Y up, Z forward
    else:
        b.align_roll(hint(b.name))
bpy.ops.object.mode_set(mode="OBJECT")

# ---------------------------------------------------------------- export
for _o in (body, mouth):
    for _kb in _o.data.shape_keys.key_blocks: _kb.value = 0.0
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.export_scene.gltf(filepath=cfg["out"], export_format="GLB", export_morph=True,
    export_morph_normal=False, export_skins=True, export_animations=False, export_yup=True)
# bpy.ops.wm.save_as_mainfile(filepath=cfg["out"].replace(".glb", ".blend"))  # enable to inspect in Blender
print("EXPORTED", cfg["out"])
