"""Small helpers for the meshes of the lion: reading and writing binary glTF, normals, neighbours."""
import json, struct
import numpy as np

CT = {np.dtype(np.float32): 5126, np.dtype(np.uint32): 5125, np.dtype(np.uint16): 5123, np.dtype(np.uint8): 5121, np.dtype(np.int8): 5120, np.dtype(np.int16): 5122}
TYPES = {1: "SCALAR", 2: "VEC2", 3: "VEC3", 4: "VEC4"}
NCOMP = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
DT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8, 5120: np.int8, 5122: np.int16}


def write_glb(path, meshes):
    """meshes: dicts with name, P (n,3) float32, F (m,3) uint32, and optionally N (n,3) float32, C0 and C1 (n,4) uint8."""
    blob = bytearray()
    views, accs, gm, nodes, mats = [], [], [], [], []

    def add(a, target, normalized=False, minmax=False):
        a = np.ascontiguousarray(a)
        while len(blob) % 4:
            blob.append(0)
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target))
        blob.extend(a.tobytes())
        acc = dict(bufferView=len(views) - 1, componentType=CT[a.dtype], count=int(a.shape[0]) if a.ndim > 1 else int(a.size), type=TYPES[a.shape[1]] if a.ndim > 1 else "SCALAR")
        if normalized:
            acc["normalized"] = True
        if minmax:
            acc["min"] = [float(x) for x in a.min(0)]
            acc["max"] = [float(x) for x in a.max(0)]
        accs.append(acc)
        return len(accs) - 1

    for i, m in enumerate(meshes):
        att = dict(POSITION=add(m["P"].astype(np.float32), 34962, minmax=True))
        if m.get("N") is not None:
            att["NORMAL"] = add(m["N"].astype(np.float32), 34962)
        if m.get("C0") is not None:
            att["COLOR_0"] = add(m["C0"].astype(np.uint8), 34962, normalized=True)
        if m.get("C1") is not None:
            att["COLOR_1"] = add(m["C1"].astype(np.uint8), 34962, normalized=True)
        idx = add(m["F"].astype(np.uint32).reshape(-1), 34963)
        mats.append(dict(name=m["name"], pbrMetallicRoughness=dict(baseColorFactor=[1, 1, 1, 1], metallicFactor=0, roughnessFactor=0.5 + 0.01 * i)))
        gm.append(dict(name=m["name"], primitives=[dict(attributes=att, indices=idx, material=i)]))
        nodes.append(dict(name=m["name"], mesh=i))
    doc = dict(asset=dict(version="2.0", generator="haydex lion"), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=gm,
               materials=mats, accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(blob))])
    js = json.dumps(doc, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    while len(blob) % 4:
        blob.append(0)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(js) + 8 + len(blob)))
        f.write(struct.pack("<I4s", len(js), b"JSON")); f.write(js)
        f.write(struct.pack("<I4s", len(blob), b"BIN\0")); f.write(blob)


def read_glb(path):
    """Returns the JSON and, per mesh primitive, its name, attributes and triangles (plain, uncompressed files only)."""
    data = open(path, "rb").read()
    jl = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:20 + jl])
    bin0 = 20 + jl + 8

    def acc(i):
        a = doc["accessors"][i]
        v = doc["bufferViews"][a["bufferView"]]
        dt = DT[a["componentType"]]; nc = NCOMP[a["type"]]
        off = bin0 + v.get("byteOffset", 0) + a.get("byteOffset", 0)
        stride = v.get("byteStride", 0)
        if stride and stride != np.dtype(dt).itemsize * nc:
            raw = np.frombuffer(data, np.uint8, stride * a["count"], off).reshape(a["count"], stride)
            arr = raw[:, :np.dtype(dt).itemsize * nc].copy().view(dt).reshape(a["count"], nc)
        else:
            arr = np.frombuffer(data, dt, a["count"] * nc, off).reshape(a["count"], nc)
        return arr[:, 0] if nc == 1 else arr

    out = []
    for n in doc.get("nodes", []):
        if "mesh" not in n:
            continue
        m = doc["meshes"][n["mesh"]]
        for p in m["primitives"]:
            out.append(dict(name=n.get("name", m.get("name", "")), node=n, attributes={k: acc(v) for k, v in p["attributes"].items()}, F=acc(p["indices"]).reshape(-1, 3)))
    return doc, out


def unit(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def vertex_normals(P, F):
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]).astype(np.float64)
    N = np.zeros((len(P), 3))
    for c in range(3):
        for a in range(3):
            N[:, a] += np.bincount(F[:, c], weights=fn[:, a], minlength=len(P))
    return unit(N).astype(np.float32)


def neighbours(F, n):
    from scipy.sparse import coo_matrix
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    e = np.concatenate([e, e[:, ::-1]])
    A = coo_matrix((np.ones(len(e), np.float32), (e[:, 0], e[:, 1])), shape=(n, n)).tocsr()
    A.data[:] = 1
    return A


def smooth(val, A, w=0.5, it=1):
    """Averages a per-vertex value with its neighbours, to quieten sampling noise."""
    deg = np.asarray(A.sum(1)).ravel() + 1e-9
    for _ in range(it):
        val = (1 - w) * val + w * (A @ val) / (deg if val.ndim == 1 else deg[:, None])
    return val


def compact(P, F):
    """Drops triangles without area and vertices nothing uses."""
    a = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1)
    F = F[a > 1e-12]
    used = np.zeros(len(P), bool); used[F] = True
    remap = np.cumsum(used) - 1
    return P[used], remap[F], used
