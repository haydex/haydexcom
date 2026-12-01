"""Packs a baked mesh for the viewer: a binary glTF with the head, the eyes and the base as separate parts, compressed with meshopt.

usage: python3 pack.py out/lion_2000000.npz out/haydex-sculpt.glb [vp=16] [vn=10]

Vertex colours carry the baked data:
  COLOR_0  rgb = direction of the hair * how hairy, as 0.5 + 0.5 v      a = ambient occlusion
  COLOR_1  r = tone (black, browns, tawny, cream)                       g, b spare, a = 1
"""
import sys, subprocess, json, struct, os
import numpy as np
from meshlib import write_glb

GLTFPACK = os.environ.get("GLTFPACK", "gltfpack")       # gltfpack 1.3: npm install gltfpack
src, dst = sys.argv[1], sys.argv[2]
args = dict(a.split("=") for a in sys.argv[3:])
d = np.load(src)
P, N, hair, ao, tone = d["P"], d["N"], d["hair"], d["ao"], d["tone"]
c0 = np.concatenate([np.clip(np.round((hair * 0.5 + 0.5) * 255), 0, 255), np.clip(np.round(ao * 255), 0, 255)[:, None]], axis=1).astype(np.uint8)
hb, ab = int(args.get('hairbits', 8)), int(args.get('aobits', 8))
low = args.get('low', '0') == '1'      # keep the values small, so they pack tightly; the shader scales them back
q = lambda a, bits: (np.clip(np.round(a.astype(np.float64) / 255 * (2 ** bits - 1)), 0, 2 ** bits - 1) * (1.0 if low else 255.0 / (2 ** bits - 1))).round().astype(np.uint8)
c0[:, :3] = q(c0[:, :3], hb); c0[:, 3] = q(c0[:, 3], ab)
if args.get('c0') == 'ao': c0[:, :3] = 128
if args.get('c0') == 'hair': c0[:, 3] = 255
c1 = np.zeros((len(P), 4), np.uint8); c1[:, 0] = np.clip(np.round(tone * 255), 0, 255); c1[:, 3] = 255
meshes = []
for name in ("head", "eyes", "base"):
    F = d["F_" + name].astype(np.int64)
    used = np.zeros(len(P), bool); used[F] = True
    remap = np.cumsum(used) - 1
    meshes.append(dict(name=name, P=P[used], N=N[used] if args.get('normals', '1') == '1' else None, C0=c0[used], C1=c1[used] if args.get('tone', '1') == '1' else None, F=remap[F].astype(np.uint32)))
    print(name, int(used.sum()), "vertices", len(F), "triangles")
raw = dst.replace(".glb", "-raw.glb")
write_glb(raw, meshes)
cmd = [GLTFPACK, "-i", raw, "-o", dst, "-cc", "-kn", "-km", "-kv", "-vp", args.get("vp", "16"), "-vn", args.get("vn", "10"), "-vc", args.get("vc", "8")]
r = subprocess.run(cmd, capture_output=True, text=True)
print(r.stdout.strip(), r.stderr.strip())
data = open(dst, "rb").read()
jl = struct.unpack_from("<I", data, 12)[0]
doc = json.loads(data[20:20 + jl])
print("size %.2f MB" % (len(data) / 1e6), "extensions", doc.get("extensionsUsed"))
for m in doc["meshes"]:
    for p in m["primitives"]:
        print(m.get("name"), {k: (doc["accessors"][v]["componentType"], doc["accessors"][v]["type"], doc["accessors"][v].get("normalized", False), doc["accessors"][v]["count"]) for k, v in p["attributes"].items()}, "tris", doc["accessors"][p["indices"]]["count"] // 3)
print("nodes", [(n.get("name"), n.get("translation"), n.get("scale")) for n in doc["nodes"]])
os.remove(raw)
