"""Turns the sculpted field into triangles, in stages that each save their result under out/.

  python3 mesh.py sample [h=0.004] [mane=mane.npy]      the field on a grid, marching cubes, the one connected surface
  python3 mesh.py cull [rays=64] [rings=3]              drops what can never be seen (the hollows under the locks)
  python3 mesh.py simplify targets=2000000,400000        fewer triangles, spent where the detail is
  python3 mesh.py bake targets=2000000,400000 [rays=64]  normals, ambient occlusion, hair direction, tone, parts

bake writes out/lion_<target>.npz, holding
  P (n,3) positions   N (n,3) normals   hair (n,3) direction of the hair times how hairy   ao (n)   tone (n)
  F_head, F_eyes, F_base   triangles, as indices into P
"""
import sys, time, os, subprocess
import numpy as np
from lionlib import Lion
from meshlib import write_glb, read_glb, unit, vertex_normals, neighbours, smooth, compact

stage = sys.argv[1]
args = dict(a.split("=") for a in sys.argv[2:])
OUT = "out/"
GLTFPACK = os.environ.get("GLTFPACK", "gltfpack")       # gltfpack 1.3: npm install gltfpack
T = time.time()


def log(*a):
    print("[%6.1fs]" % (time.time() - T), *a, flush=True)


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


lion = Lion()
mane_file = args.get("mane", "mane.npy")
seg = np.load(mane_file)
lion.segments(seg, kstrand=0.006)
pl = lion.place()
SC, T0 = pl["SC"], pl["T0"]
PITS = lion.pits().astype(np.float32)


def load_grid():
    meta = np.load(OUT + "grid_meta.npy")
    return np.load(OUT + "grid.npy", mmap_mode="r"), meta[:3].astype(np.float64), float(meta[3])


# ------------------------------------------------------------------------------------------
if stage == "sample":
    from skimage.measure import marching_cubes
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    h = float(args.get("h", 0.004))
    gc, lo_c, hc = lion.grid((-1.76, -2.0, -1.76), (1.76, 0.80, 1.76), 0.016, 0)
    ii = np.argwhere(gc < 0.02)
    lo = lo_c + (ii.min(0)[::-1] - 2) * hc
    hi = lo_c + (ii.max(0)[::-1] + 2) * hc
    del gc
    g, lo, h = lion.grid(lo, hi, h, 0, B=8)
    log("grid", g.shape, "exact %.0fM of %.0fM" % (lion.last["exact"] / 1e6, g.size / 1e6))
    g[g == 0] = 1e-7                                    # a sample exactly on the surface pinches the mesh
    np.save(OUT + "grid.npy", g)
    np.save(OUT + "grid_meta.npy", np.r_[lo, h])
    V, F, _, _ = marching_cubes(g, 0.0, spacing=(h, h, h), allow_degenerate=False)
    P = (lo + V[:, ::-1]).astype(np.float32)             # the grid is [z, y, x]
    F = F.astype(np.int64)
    del V
    vol = np.einsum("ij,ij->i", P[F[:, 0]], np.cross(P[F[:, 1]], P[F[:, 2]])).sum() / 6
    if vol < 0:
        F = F[:, [0, 2, 1]]
    log("marching cubes: %d vertices, %d triangles, volume %.3f" % (len(P), len(F), abs(vol)))
    n = len(P)
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]]])
    nc, lab = connected_components(coo_matrix((np.ones(len(e), np.int8), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)
    cnt = np.bincount(lab)
    main = cnt.argmax()
    log("pieces", nc, "largest", cnt[main], "the rest", int(n - cnt[main]))
    keep = lab == main
    remap = np.cumsum(keep) - 1
    F = remap[F[keep[F[:, 0]]]]
    P = P[keep]
    area = 0.5 * np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1).sum()
    log("kept %d vertices, %d triangles, area %.2f" % (len(P), len(F), area))
    np.savez(OUT + "full.npz", P=P, F=F.astype(np.uint32))

# ------------------------------------------------------------------------------------------
elif stage == "cull":
    g, lo, h = load_grid()
    g = np.ascontiguousarray(g)
    d = np.load(OUT + "full.npz")
    P, F = d["P"], d["F"].astype(np.int64)
    N = vertex_normals(P, F)
    log("normals")
    clear = lion.visible(g, lo, h, P, N, int(args.get("rays", 64)), 1)
    vis = clear > 0
    log("seen from outside: %.1f%% of the vertices" % (100 * vis.mean()))
    for _ in range(int(args.get("rings", 3))):          # keep a margin around everything that is seen
        fv = vis[F].any(1)
        vis[F[fv]] = True
    keep = vis[F].all(1)
    P2, F2, _ = compact(P, F[keep])
    area = 0.5 * np.linalg.norm(np.cross(P2[F2[:, 1]] - P2[F2[:, 0]], P2[F2[:, 2]] - P2[F2[:, 0]]), axis=1).sum()
    log("kept %d of %d triangles, area %.2f" % (len(F2), len(F), area))
    np.savez(OUT + "vis.npz", P=P2, F=F2.astype(np.uint32))

# ------------------------------------------------------------------------------------------
elif stage == "simplify":
    d = np.load(OUT + "vis.npz")
    P, F = d["P"], d["F"]
    write_glb(OUT + "vis.glb", [dict(name="lion", P=P, F=F)])
    log("wrote", len(F), "triangles")
    for t in [int(x) for x in args["targets"].split(",")]:
        ratio = t / len(F)
        cmd = [GLTFPACK, "-i", OUT + "vis.glb", "-o", OUT + "simp_%d.glb" % t, "-si", "%.5f" % ratio, "-se", args.get("se", "1"), "-vpf", "-kn", "-km"] + (["-sv"] if "sv" in args else [])
        r = subprocess.run(cmd, capture_output=True, text=True)
        log(" ".join(cmd[5:]), r.stdout.strip()[-300:], r.stderr.strip()[-300:])
        doc, prims = read_glb(OUT + "simp_%d.glb" % t)
        assert len(prims) == 1, len(prims)
        node = prims[0]["node"]
        assert not any(k in node for k in ("translation", "scale", "rotation", "matrix")), node
        Ps = prims[0]["attributes"]["POSITION"].astype(np.float32)
        Fs = prims[0]["F"].astype(np.int64)
        Ps, Fs, _ = compact(Ps, Fs)
        log("target %d: %d vertices, %d triangles, bounds %s %s" % (t, len(Ps), len(Fs), np.round(Ps.min(0), 3), np.round(Ps.max(0), 3)))
        np.savez(OUT + "simp_%d.npz" % t, P=Ps, F=Fs.astype(np.uint32))

# ------------------------------------------------------------------------------------------
elif stage == "bake":
    g, lo, h = load_grid()
    g = np.ascontiguousarray(g)
    rays = int(args.get("rays", 64))
    ids, first, count = np.unique(seg[:, 8].astype(np.int64), return_index=True, return_counts=True)
    strand_first = np.zeros(int(ids.max()) + 1, np.int64); strand_count = np.ones_like(strand_first)
    strand_first[ids] = first; strand_count[ids] = count
    seg_dir = unit(seg[:, 4:7] - seg[:, 0:3])
    for t in [int(x) for x in args["targets"].split(",")]:
        tag = str(t)
        d = np.load(OUT + "simp_%d.npz" % t)
        P, F = d["P"].astype(np.float32), d["F"].astype(np.int64)
        n = len(P)
        edge = np.linalg.norm(P[F[:, 1]] - P[F[:, 0]], axis=1).mean()
        log(tag, "%d vertices, %d triangles, mean edge %.4f" % (n, len(F), edge))
        # settle the vertices onto the true surface
        for _ in range(2):
            dd, gr = lion.grad(P, 0, 0.0015)
            step = -gr * (dd / ((gr * gr).sum(1) + 1e-9))[:, None]
            ln = np.linalg.norm(step, axis=1)
            step *= np.minimum(1.0, 0.003 / (ln + 1e-12))[:, None]
            P = (P + step).astype(np.float32)
        # normals: from the field where it agrees with the triangles, from the triangles elsewhere
        Nm = vertex_normals(P, F)
        dd, gr = lion.grad(P, 0, max(0.0015, 0.30 * edge))
        Ns = unit(gr).astype(np.float32)
        agree = (Nm * Ns).sum(1)
        wn = sstep(0.80, 0.97, agree)[:, None]                          # where the two differ widely (a crease, a thread of hair thinner than a triangle) the triangles are the safer guide
        N = unit(wn * Ns + (1 - wn) * Nm).astype(np.float32)
        log(tag, "normals from the field on %.1f%%" % (100 * (agree > 0.97).mean()), "mixed on %.1f%%" % (100 * ((agree > 0.80) & (agree <= 0.97)).mean()), "off the surface by %.2g" % float(np.abs(dd).mean()))
        # ambient occlusion
        A = neighbours(F, n)
        ao = smooth(lion.ao(g, lo, h, P, N, rays, 0.6), A, 0.5, 1)
        log(tag, "occlusion: mean %.3f, quartiles %s" % (ao.mean(), np.round(np.quantile(ao, [0.05, 0.25, 0.5, 0.75, 0.95]), 3)))
        # what each vertex belongs to
        X = lion.aux(P)
        face, furry, pad, lid, body, locks, near, plinth, eyeb, gaze, lq, earh = X.T
        near = near.astype(np.int64)
        pf = (P - T0) / SC                                             # face units
        mx, py, pz = np.abs(pf[:, 0]), pf[:, 1], pf[:, 2]
        v_eye = (np.abs(eyeb) < 0.0022) & (lid < 0.012)                 # the eyeball, where it shows between the lids
        v_base = (plinth < 0.004) & (plinth <= np.minimum(np.minimum(face, body), locks) + 0.002)
        w_mane = sstep(-0.05, 0.05, face - np.minimum(body, locks))      # 0 on the face, 1 on the mane
        on_lock = (locks < body) & (locks < 0.012) & (near >= 0)
        # the direction of the hair, laid onto the surface
        hd = np.where(on_lock[:, None], seg_dir[np.maximum(near, 0)], lion.flow(P))
        hd = unit(hd - N * (hd * N).sum(1)[:, None])
        strength = np.where(on_lock, 1.0, 0.85) * w_mane + (1 - w_mane) * 0.7 * furry
        strength = np.where(v_base | v_eye, 0.0, strength)
        hair = (hd * strength[:, None]).astype(np.float32)
        # tone: a place on the ramp from black, through browns and tawny, to cream
        ellipse = lambda cx, cy, cz, rx, ry, rz: np.sqrt(((mx - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 + ((pz - cz) / rz) ** 2)
        tf = np.full(n, 0.66)
        tf += 0.10 * sstep(1.25, 0.55, ellipse(0.27, -0.86, 1.42, 0.36, 0.30, 0.40))                               # pads of the upper lip
        tf += 0.08 * sstep(1.2, 0.4, ellipse(0.44, -0.14, 0.72, 0.26, 0.20, 0.30))                                 # under the eyes
        chin = sstep(-0.95, -1.16, py) * sstep(0.70, 1.05, pz)
        tf = tf * (1 - chin) + 0.82 * chin
        tf -= 0.09 * sstep(0.34, 0.08, mx) * sstep(-0.60, 0.0, py) * sstep(0.2, 0.6, pz)                          # the top of the nose and the forehead, a shade deeper
        tf -= 0.24 * (1 - sstep(0.12, 0.60, ao)) * (1 - chin * 0.6)                                               # skin shows darker wherever the fur is closed in: the mouth, the whisker pits, the corners of the eyes
        by_pad = np.flatnonzero(ellipse(0.27, -0.84, 1.46, 0.36, 0.30, 0.36) < 1.4)
        pitd = np.full(n, 9.0)
        pitd[by_pad] = np.linalg.norm(np.stack([np.abs(P[by_pad, 0]), P[by_pad, 1], P[by_pad, 2]], 1)[:, None, :].astype(np.float32) - PITS[None], axis=2).min(1)
        tf = np.where(pitd < 0.035, tf * (1 - 0.62 * sstep(0.024, 0.012, pitd)), tf)                               # a dark spot at the root of every whisker
        tf = np.where(pad < 0.006, 0.07, tf)                                                                       # leather of the nose
        liner = sstep(0.034, 0.012, lid) * sstep(0.215, 0.195, lq)                                                 # the dark rims of the lids, as if lined
        tf = tf * (1 - liner) + 0.09 * liner
        tf = np.where((lq < 0.21) & (eyeb < 0.016) & ~v_eye & ((lid < 0.02) | (np.abs(eyeb) < 0.004)), 0.08, tf)   # and their inner edges
        tf = np.where(earh < 0.0, 0.42, tf)                                                                        # inside the ears
        sid = seg[np.maximum(near, 0), 8].astype(np.int64)
        along = (np.maximum(near, 0) - strand_first[sid]) / np.maximum(1, strand_count[sid])
        jit = ((sid * 2654435761) % 1000) / 1000.0
        tm = 0.58 - 0.30 * sstep(0.02, 0.42, face) - 0.08 * sstep(-0.70, -1.60, py)                                # tawny where the mane meets the face, deepening to dark brown behind and below
        tm = tm + np.where(on_lock, 0.12 * (jit - 0.5) + 0.10 * (along - 0.45), -0.06)
        tm -= 0.10 * (1 - sstep(0.05, 0.45, ao))
        tone = (1 - w_mane) * tf + w_mane * tm
        iris = 0.78 - 0.36 * sstep(0.80, 0.715, gaze) - 0.22 * sstep(0.925, 0.957, gaze)
        tone = np.where(v_eye, np.where(gaze > 0.957, 0.0, np.where(gaze > 0.712, iris, 0.10)), tone)             # the eyes: pupil, iris, and the dark around it
        tone = np.where(v_base, 0.5, tone)
        tone = np.clip(tone, 0, 1).astype(np.float32)
        fe = v_eye[F].sum(1) >= 2
        fb = (v_base[F].sum(1) >= 2) & ~fe
        out = dict(P=P, N=N, hair=hair, ao=ao.astype(np.float32), tone=tone,
                   F_head=F[~fe & ~fb].astype(np.uint32), F_eyes=F[fe].astype(np.uint32), F_base=F[fb].astype(np.uint32))
        log(tag, "head %d, eyes %d, base %d triangles" % (len(out["F_head"]), len(out["F_eyes"]), len(out["F_base"])))
        np.savez(OUT + "lion_" + tag + ".npz", **out)
log("done")
