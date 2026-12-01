"""Python side of the lion sculpt: compiles lion.c when it has changed and wraps its functions."""
import ctypes, os, subprocess, sys, time
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "lion.c")
LIB = os.path.join(HERE, "liblion.so")


def build():
    if not os.path.exists(LIB) or os.path.getmtime(LIB) < os.path.getmtime(SRC):
        t = time.time()
        r = subprocess.run(["gcc", "-O3", "-march=native", "-ffast-math", "-fno-finite-math-only", "-fopenmp", "-shared", "-fPIC", SRC, "-o", LIB, "-lm"],
                           capture_output=True, text=True)
        if r.returncode:
            sys.stderr.write(r.stderr)
            raise SystemExit("compile failed")
        warn = [l for l in r.stderr.splitlines() if "warning" in l and "misleading-indentation" not in l]
        if warn:
            sys.stderr.write("\n".join(warn[:8]) + "\n")
        print("compiled in %.1fs" % (time.time() - t))


FP = ctypes.POINTER(ctypes.c_float)


def load():
    build()
    L = ctypes.CDLL(LIB)
    L.lion_init.restype = None
    L.set_place.argtypes = [ctypes.c_float] * 4
    L.set_par.argtypes = [FP, ctypes.c_int]
    L.set_cup.argtypes = [ctypes.c_float] * 2
    L.set_fur.argtypes = [ctypes.c_int]
    L.get_place.argtypes = [FP]
    L.get_pits.argtypes = [FP]
    L.get_pits.restype = ctypes.c_int
    L.set_segments.argtypes = [FP, ctypes.c_int, ctypes.c_float, ctypes.c_float]
    L.eval_points.argtypes = [FP, ctypes.c_int, ctypes.c_int, FP]
    L.eval_grad.argtypes = [FP, ctypes.c_int, ctypes.c_int, ctypes.c_float, FP]
    L.fill_grid.argtypes = [ctypes.c_float] * 4 + [ctypes.c_int] * 5 + [FP]
    L.fill_grid.restype = ctypes.c_long
    L.render.argtypes = [FP] + [ctypes.c_float] * 4 + [ctypes.c_int] * 3 + [FP, ctypes.c_int, ctypes.c_int, ctypes.POINTER(ctypes.c_ubyte)]
    L.eval_aux.argtypes = [FP, ctypes.c_int, FP]
    L.eval_flow.argtypes = [FP, ctypes.c_int, FP]
    L.ao_bake.argtypes = [FP] + [ctypes.c_float] * 4 + [ctypes.c_int] * 3 + [FP, FP, ctypes.c_int, ctypes.c_int, ctypes.c_float, FP]
    L.visible.argtypes = [FP] + [ctypes.c_float] * 4 + [ctypes.c_int] * 3 + [FP, FP, ctypes.c_int, ctypes.c_int, ctypes.c_int, FP]
    L.lion_init()
    return L


def fp(a):
    return a.ctypes.data_as(FP)


class Lion:
    def __init__(self):
        self.L = load()
        self.seg = None

    def place(self):
        out = np.zeros(16, np.float32)
        self.L.get_place(fp(out))
        return dict(SC=float(out[0]), T0=out[1:4].astype(float), ear=out[4:7].astype(float), ear_r=float(out[7]), cup_s=float(out[8]), cup_y0=float(out[9]), cup_top=float(out[10]))

    def pits(self):
        """The whisker pits of the lion's left side, in bowl units."""
        out = np.zeros((64, 3), np.float32)
        return out[:self.L.get_pits(fp(out))].astype(float)

    def segments(self, seg, margin=0.05, kstrand=0.012):
        """seg: (n, 9) float32 rows of ax ay az ar bx by bz br strand"""
        self.seg = np.ascontiguousarray(seg, np.float32)
        self.L.set_segments(fp(self.seg), len(self.seg), margin, kstrand)

    def eval(self, pts, field=0):
        pts = np.ascontiguousarray(pts, np.float32).reshape(-1, 3)
        out = np.empty(len(pts), np.float32)
        self.L.eval_points(fp(pts), len(pts), field, fp(out))
        return out

    def grad(self, pts, field=0, eps=0.002):
        pts = np.ascontiguousarray(pts, np.float32).reshape(-1, 3)
        out = np.empty((len(pts), 4), np.float32)
        self.L.eval_grad(fp(pts), len(pts), field, eps, fp(out))
        return out[:, 0], out[:, 1:]

    def aux(self, pts):
        pts = np.ascontiguousarray(pts, np.float32).reshape(-1, 3)
        out = np.empty((len(pts), 12), np.float32)
        self.L.eval_aux(fp(pts), len(pts), fp(out))
        return out

    def flow(self, pts):
        pts = np.ascontiguousarray(pts, np.float32).reshape(-1, 3)
        out = np.empty((len(pts), 3), np.float32)
        self.L.eval_flow(fp(pts), len(pts), fp(out))
        return out

    def ao(self, g, lo, h, pts, nrm, nrays=64, maxd=0.6):
        pts = np.ascontiguousarray(pts, np.float32).reshape(-1, 3)
        nrm = np.ascontiguousarray(nrm, np.float32).reshape(-1, 3)
        out = np.empty(len(pts), np.float32)
        nz, ny, nx = g.shape
        self.L.ao_bake(fp(g), lo[0], lo[1], lo[2], h, nx, ny, nz, fp(pts), fp(nrm), len(pts), nrays, maxd, fp(out))
        return out

    def visible(self, g, lo, h, pts, nrm, nrays=64, enough=1):
        pts = np.ascontiguousarray(pts, np.float32).reshape(-1, 3)
        nrm = np.ascontiguousarray(nrm, np.float32).reshape(-1, 3)
        out = np.empty(len(pts), np.float32)
        nz, ny, nx = g.shape
        self.L.visible(fp(g), lo[0], lo[1], lo[2], h, nx, ny, nz, fp(pts), fp(nrm), len(pts), nrays, enough, fp(out))
        return out

    def grid(self, lo, hi, h, field=0, B=8):
        """Samples the field on a box. Returns (array [z, y, x], origin, h)."""
        lo = np.asarray(lo, float)
        n = [int(np.ceil((hi[a] - lo[a]) / h / B)) * B + 1 for a in range(3)]
        out = np.empty((n[2], n[1], n[0]), np.float32)
        t = time.time()
        exact = self.L.fill_grid(lo[0], lo[1], lo[2], h, n[0], n[1], n[2], B, field, fp(out))
        self.last = dict(n=n, exact=exact, secs=time.time() - t)
        return out, lo, h

    def render(self, g, lo, h, cam, W, H):
        cam = np.ascontiguousarray(cam, np.float32)
        rgb = np.empty((H, W, 3), np.uint8)
        nz, ny, nx = g.shape
        self.L.render(fp(g), lo[0], lo[1], lo[2], h, nx, ny, nz, fp(cam), W, H, rgb.ctypes.data_as(ctypes.POINTER(ctypes.c_ubyte)))
        return rgb


def orbit(az, el, dist, target=(0, -0.55, 0)):
    a, e = np.radians(az), np.radians(el)
    t = np.asarray(target, float)
    return np.r_[t + dist * np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)]), t]
