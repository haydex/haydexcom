"""Grows the mane: locks of hair that flow over the head, each a bundle of strands on a rounded body.

usage: python3 mane.py out.npy [seed=7] [scale=1]
Writes rows of: ax ay az ar bx by bz br strand   (bowl units)
"""
import sys, time
import numpy as np
from scipy.interpolate import CubicSpline
from lionlib import Lion

args = dict(a.split("=") for a in sys.argv[2:])
out = sys.argv[1]
seed = int(args.get("seed", 7))
rng = np.random.default_rng(seed)
lion = Lion()
lion.L.set_fur(0)                        # the locks follow the smooth forms, not the fur relief

pl = lion.place()
SC, T0 = pl["SC"], pl["T0"]
fu = lambda x, y, z: T0 + SC * np.array([x, y, z])
EARS = np.array([pl["ear"], pl["ear"] * [-1, 1, 1]])
EAR_R = pl["ear_r"]
AXIS = fu(0, -0.25, 0.3)                 # the locks flow away from this point of the face
FLOOR = -1.63                            # top of the plinth

BASE = 6
K = 14                                   # steps when a lock is grown
M = 56                                   # points along a finished strand
BOWL_C = np.array([0.0, -0.25, 0.0])
GLASS = 1.652                            # nothing reaches past this radius, so the glass never cuts a lock


def unit(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def project(P, level, iters=5):
    """Moves points onto the surface where the base field equals level. Returns the points and the normals."""
    P = P.copy()
    for _ in range(iters):
        d, g = lion.grad(P, BASE, 0.004)
        P -= g * ((d - level) / ((g * g).sum(1) + 1e-9))[:, None]
    d, g = lion.grad(P, BASE, 0.004)
    return P, unit(g)


# ---------- where the mane grows ----------
def candidates(n):
    """Points on the head where hair can root, found by shooting rays in from all around."""
    c = np.array([0.0, -0.65, -0.25])
    d = unit(rng.normal(size=(n, 3)))
    P = c + d * 2.3
    alive = np.ones(n, bool)
    for _ in range(90):
        dist = lion.eval(P, BASE)
        alive &= dist >= 0.002
        P -= d * np.where(alive, np.maximum(dist * 0.9, 0.002), 0.0)[:, None]
        if not alive.any():
            break
    P = P[~alive]
    P, N = project(P, 0.0, 3)
    f, u, cup = lion.eval(P, 1), lion.eval(P, 2), lion.eval(P, 5)
    ear = np.min(np.linalg.norm(P[:, None, :] - EARS[None], axis=2), axis=1)
    ok = (u - f < 0.03) & (P[:, 1] > FLOOR + 0.06) & (cup > 0.02) & (ear > EAR_R * 0.92)
    return P[ok], (f - u)[ok]


def thin(P, r, order=None):
    """Keeps points that are at least r apart (dart throwing over a hash grid). r may be per point."""
    r = np.broadcast_to(np.asarray(r, float), (len(P),))
    cell = float(r.max())
    key = np.floor(P / cell).astype(int)
    keep, cells = [], {}
    for i in (rng.permutation(len(P)) if order is None else order):
        k = tuple(key[i])
        ok = True
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for j in cells.get((k[0] + dx, k[1] + dy, k[2] + dz), ()):
                        if np.sum((P[i] - P[j]) ** 2) < min(r[i], r[j]) ** 2:
                            ok = False
                            break
                    if not ok:
                        break
                if not ok:
                    break
            if not ok:
                break
        if ok:
            keep.append(i)
            cells.setdefault(k, []).append(i)
    return np.array(keep)


def grow(P, length, thick, layer, flick, wave_a, wave_f, wave_p, curl):
    """Follows the flow of the hair from each root. Returns centre lines, normals and directions, each (M, n, 3)."""
    n = len(P)
    C = np.zeros((K + 1, n, 3)); NN = np.zeros((K + 1, n, 3)); TT = np.zeros((K + 1, n, 3))
    cur = P.copy()
    low = np.clip((-0.55 - P[:, 1]) / 0.7, 0, 1)
    for k in range(K + 1):
        t = k / K
        level = (-0.22 + 0.5 * layer) * thick + (0.80 * thick + flick) * t ** 1.3
        cur, nrm = project(cur, level, 4 if k else 6)
        r = cur - AXIS
        r[:, 2] = 0
        r = unit(r)
        front = np.clip((cur[:, 2] + 0.55) / 0.75, 0, 1)                  # 1 beside the face, 0 behind the head
        wb = 0.9 - 0.55 * np.clip((cur[:, 2] - 0.1) / 0.5, 0, 1) * low    # the beard hangs, it does not sweep back
        F = front[:, None] * r + wb[:, None] * [0, 0, -1.0] + (0.45 + 0.9 * t + 0.5 * low + 1.1 * (1 - front))[:, None] * [0, -1.0, 0]
        for e in EARS:                                                    # part around the ears
            v = cur - e
            dist = np.linalg.norm(v, axis=1)
            F += unit(v) * (3.0 * np.clip(1 - dist / (EAR_R * 1.5), 0, 1))[:, None]
        F[:, 1] *= np.clip((cur[:, 1] - FLOOR) / 0.12, 0.0, 1)[:, None][:, 0] ** 0 * 1.0   # (kept for clarity: the plinth is handled by the length)
        F = unit(F - nrm * (F * nrm).sum(1)[:, None])
        side = np.cross(nrm, F)
        ang = wave_a * np.sin(2 * np.pi * wave_f * t + wave_p) + curl * t ** 3
        F = unit(np.cos(ang)[:, None] * F + np.sin(ang)[:, None] * side)
        C[k], NN[k], TT[k] = cur, nrm, F
        if k < K:
            cur = cur + F * (length / K)[:, None]
    tk, tm = np.linspace(0, 1, K + 1), np.linspace(0, 1, M)
    C = CubicSpline(tk, C, axis=0)(tm)
    NN = unit(CubicSpline(tk, NN, axis=0)(tm))
    for i in range(n):                                                    # a lock that reaches the plinth ends there
        under = np.flatnonzero(C[:, i, 1] < FLOOR)
        if len(under) and under[0] < M - 1:
            idx = np.linspace(0, max(under[0], 6), M)
            for a in range(3):
                C[:, i, a] = np.interp(idx, np.arange(M), C[:, i, a])
                NN[:, i, a] = np.interp(idx, np.arange(M), NN[:, i, a])
    NN = unit(NN)
    TT = np.gradient(C, axis=0)
    TT = unit(TT)
    NN = unit(NN - TT * (NN * TT).sum(-1, keepdims=True))
    return C, NN, TT


rows = []
sid = 0
ts = np.linspace(0, 1, M)


def profile(t, peak=0.28, root=0.0):
    """Width of a lock along its length: swells from the root (which starts `root` wide), then a long taper to a point."""
    return np.where(t < peak, root + (1 - root) * (np.maximum(t, 0) / peak) ** 0.55, np.maximum(0.0, 1 - (np.maximum(t - peak, 0) / (1 - peak)) ** 1.6))


def build(C, NN, TT, width, nstr, twist, dome=0.40, root=0.3):
    """Turns each centre line into a rounded body with strands riding on it."""
    global sid
    n = C.shape[1]
    for i in range(n):
        side = np.cross(NN[:, i], TT[:, i])
        W = width[i]
        prof = profile(ts, rng.uniform(0.22, 0.34), root)
        w = W * prof
        ns = nstr[i]
        # the body: two soft cores side by side, under the strands
        if ns >= 4:
            for s in (-1, 1):
                rad = np.maximum(0.004, 0.25 * w)
                pts = C[:, i] + side * (s * 0.17 * w)[:, None] + NN[:, i] * (0.07 * w)[:, None]
                rows.extend((*pts[k], rad[k], *pts[k + 1], rad[k + 1], sid) for k in range(M - 1))
                sid += 1
        else:
            rad = np.maximum(0.004, 0.27 * w)
            pts = C[:, i] + NN[:, i] * (0.06 * w)[:, None]
            rows.extend((*pts[k], rad[k], *pts[k + 1], rad[k + 1], sid) for k in range(M - 1))
            sid += 1
        # the strands
        sp = 0.90 / ns
        for j in range(ns):
            u = (j + 0.5) / ns - 0.5
            end = 1.0 - 0.30 * abs(2 * u) ** 1.3 * rng.uniform(0.6, 1.2) - rng.uniform(0, 0.05)   # outer strands end sooner, so the lock comes to a point
            te = np.minimum(ts / end, 1.0)
            fade = np.clip((1 - te) / 0.18, 0, 1) ** 0.7
            rs = 0.57 * sp * w * (0.55 + 0.45 * fade) * rng.uniform(0.88, 1.12)
            a = twist[i] * ts + rng.normal(0, 0.10)
            off = u * 0.90 * w
            lift = (dome * w - rs) * np.sqrt(np.maximum(0.0, 1 - (2 * u * 0.94) ** 2)) + 0.02 * w
            pts = C[:, i] + side * (off * np.cos(a))[:, None] + NN[:, i] * (lift + off * np.sin(a))[:, None]
            wob = 0.16 * sp * w * np.sin(2 * np.pi * (rng.uniform(1.2, 2.6) * ts + rng.uniform()))       # each strand wanders a little on its own
            pts = pts + side * wob[:, None]
            last = int(np.searchsorted(ts, end))
            last = max(4, min(M - 1, last))
            rs = np.maximum(rs, 0.0055)
            rows.extend((*pts[k], rs[k], *pts[k + 1], rs[k + 1], sid) for k in range(last))
            sid += 1


t0 = time.time()
P, depth = candidates(300000)
print("candidates", len(P), "%.1fs" % (time.time() - t0))
lowP = np.clip((-0.55 - P[:, 1]) / 0.7, 0, 1)
topP = np.clip((P[:, 1] + 0.05) / 0.35, 0, 1)
room = np.clip((P[:, 1] - FLOOR) * 1.25 + 0.10, 0.12, 9)        # locks near the plinth are short, so none spill over it


def make(kind, idx):
    n = len(idx)
    p, dp, lo, tp, rm = P[idx], depth[idx], lowP[idx], topP[idx], room[idx]
    fr = np.clip(1 - dp / 0.16, 0, 1)
    if kind == "big":
        width = rng.uniform(0.20, 0.29, n) * (1 + 0.15 * lo) * (1 - 0.25 * tp)
        length = rng.uniform(0.70, 1.05, n) * (1 + 0.2 * lo) * (1 - 0.3 * tp)
        nstr = np.clip(np.round(width / 0.045), 5, 7).astype(int)
        layer = rng.choice([0.3, 0.7, 1.0], n, p=[0.4, 0.4, 0.2])
        wave_a = rng.uniform(0.10, 0.28, n)
        flick = rng.uniform(0.02, 0.08, n)
    elif kind == "fringe":
        width = rng.uniform(0.085, 0.125, n) * (1 - 0.2 * fr)
        length = rng.uniform(0.40, 0.62, n) * (1 - 0.25 * fr)
        nstr = np.full(n, 3)
        layer = rng.choice([0.2, 0.6], n)
        wave_a = rng.uniform(0.08, 0.22, n)
        flick = rng.uniform(0.0, 0.03, n)
    else:
        width = rng.uniform(0.09, 0.14, n)
        length = rng.uniform(0.38, 0.62, n)
        nstr = np.full(n, 3)
        layer = rng.choice([0.0, 0.3], n)
        wave_a = rng.uniform(0.10, 0.30, n)
        flick = rng.uniform(0.0, 0.03, n)
    width = np.minimum(width, 0.40 * length)
    thick = 0.40 * width
    wave_f = rng.uniform(0.6, 1.2, n)
    wave_p = rng.uniform(0, 2 * np.pi, n)
    curl = rng.normal(0, 0.55, n)
    twist = rng.normal(0, 0.35, n)
    C, NN, TT = grow(p, length, thick, layer, flick, wave_a, wave_f, wave_p, curl)
    build(C, NN, TT, width, nstr, twist, root=0.6 if kind == "fringe" else 0.3)     # the locks along the hairline start wide, so no bare scalp shows
    return n


body = depth > 0.09
high = P[:, 1] > FLOOR + 0.30                                   # the lowest hair is covered by the locks that hang from above
i_big = np.flatnonzero(body & high)[thin(P[body & high], 0.21)]
i_fr = np.flatnonzero(~body & high)[thin(P[~body & high], 0.070)]
i_fill = thin(P, 0.13)
i_fill = i_fill[(depth[i_fill] > 0.05) & (P[i_fill, 1] > FLOOR + 0.16)]
print("big", make("big", i_big), "fringe", make("fringe", i_fr), "filler", make("fill", i_fill))
seg = np.array(rows, np.float32)
for c in (0, 4):                                                # press anything that would touch the glass back inside
    v = seg[:, c:c + 3] - BOWL_C
    r = np.linalg.norm(v, axis=1)
    lim = GLASS - seg[:, c + 3]
    s = np.minimum(1.0, lim / r)
    seg[:, c:c + 3] = BOWL_C + v * s[:, None]
    print('pressed back', int((s < 1).sum()))
np.save(out, seg)
print("strands", sid, "sticks", len(seg), "%.1fs" % (time.time() - t0))
