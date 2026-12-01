/*
	The HAYDEX lion: a lion's head sculpted as a signed distance field.

	The face is modelled in "face units" (FU): x to the lion's left, y up, z out of the face,
	and 1 FU is half the width of the head at the cheekbones. The finished sculpture lives in
	the bowl's units (the same units as the glass viewer), where it must sit inside the glass
	bowl and under the cup of ink.

	Built as a shared library and driven from Python.
*/
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <stdio.h>
#include <omp.h>

typedef struct { float x, y, z; } v3;
#define INL static inline
INL v3 V(float x, float y, float z) { v3 r = { x, y, z }; return r; }
INL v3 add(v3 a, v3 b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
INL v3 sub(v3 a, v3 b) { return V(a.x - b.x, a.y - b.y, a.z - b.z); }
INL v3 mul(v3 a, float s) { return V(a.x * s, a.y * s, a.z * s); }
INL float dot(v3 a, v3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
INL float len(v3 a) { return sqrtf(dot(a, a)); }
INL v3 nrm(v3 a) { float l = len(a); return l > 1e-12f ? mul(a, 1.0f / l) : V(0, 0, 1); }
INL v3 cross(v3 a, v3 b) { return V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
INL float clampf(float x, float a, float b) { return x < a ? a : (x > b ? b : x); }
INL float mixf(float a, float b, float t) { return a + (b - a) * t; }
INL float sstep(float a, float b, float x) { float t = clampf((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
INL float sq(float x) { return x * x; }
/* smooth union and intersection: k is the width of the blend */
INL float smin(float a, float b, float k) { float h = fmaxf(k - fabsf(a - b), 0.0f) / k; return fminf(a, b) - h * h * k * 0.25f; }
INL float smax(float a, float b, float k) { return -smin(-a, -b, k); }
INL float sph(v3 p, float cx, float cy, float cz, float r) { return len(V(p.x - cx, p.y - cy, p.z - cz)) - r; }
INL float ell(v3 p, float cx, float cy, float cz, float rx, float ry, float rz) {
	float qx = (p.x - cx) / rx, qy = (p.y - cy) / ry, qz = (p.z - cz) / rz;
	float k0 = sqrtf(qx * qx + qy * qy + qz * qz);
	float gx = qx / rx, gy = qy / ry, gz = qz / rz;
	float k1 = sqrtf(gx * gx + gy * gy + gz * gz);
	return k1 > 1e-9f ? k0 * (k0 - 1.0f) / k1 : -fminf(rx, fminf(ry, rz));
}
/* a round stick from a to b whose radius goes from ra to rb */
INL float stick(v3 p, float ax, float ay, float az, float bx, float by, float bz, float ra, float rb) {
	v3 pa = V(p.x - ax, p.y - ay, p.z - az), ba = V(bx - ax, by - ay, bz - az);
	float h = clampf(dot(pa, ba) / dot(ba, ba), 0, 1);
	return len(sub(pa, mul(ba, h))) - mixf(ra, rb, h);
}
/* an ellipsoid in its own frame (three unit axes) */
typedef struct { v3 c, u, v, w; } frame;
INL v3 tolocal(v3 p, const frame *f) { v3 q = sub(p, f->c); return V(dot(q, f->u), dot(q, f->v), dot(q, f->w)); }

/* ---------------------------------------------------------------------------------------- */
/* Placement of the head in the bowl                                                         */
/* ---------------------------------------------------------------------------------------- */
static float SC = 0.80f;                       /* bowl units per face unit */
static v3 T0 = { 0.0f, -0.272f, -0.10f };      /* where the face origin sits in the bowl */
static const float BOWL_CY = -0.25f, BOWL_RIN = 1.69f;
static const float CUP_Z = -0.07f;
static float PAR[64];                          /* tunable numbers, set from Python */
static int FUR = 1;                            /* 0 leaves the fur relief off, for fast looks at the forms */

/* ---------------------------------------------------------------------------------------- */
/* Tables                                                                                     */
/* ---------------------------------------------------------------------------------------- */
static frame EYE, EAR;
static v3 EYE_GAZE;                            /* direction of the iris in the eye's frame */
#define NPIT 22
static v3 PITS[NPIT];
static int inited = 0;
#define EYE_S 1.02f
#define EAR_RX 0.32f
#define EAR_RY 0.34f

static const float PAD_C[3] = { 0.27f, -0.84f, 1.46f }, PAD_R[3] = { 0.30f, 0.24f, 0.30f };

static void init_tables(void) {
	if (inited) return;
	/* eye: looks a little outward, outer corner higher */
	float yaw = 16.0f * (float)M_PI / 180.0f, roll = 15.0f * (float)M_PI / 180.0f;
	v3 ez = V(sinf(yaw), 0, cosf(yaw)), ex0 = V(cosf(yaw), 0, -sinf(yaw));
	v3 ex = nrm(add(mul(ex0, cosf(roll)), V(0, sinf(roll), 0)));
	v3 ey = cross(ez, ex);
	EYE.c = V(0.47f, 0.08f, 0.53f); EYE.u = ex; EYE.v = ey; EYE.w = ez;
	v3 g = nrm(V(-0.10f, -0.02f, 1.0f));       /* the gaze, turned slightly in so both eyes meet the viewer */
	EYE_GAZE = V(dot(g, ex), dot(g, ey), dot(g, ez));
	/* ear: a shallow cup that faces forward and out, leaning away from the head */
	v3 n = nrm(V(0.50f, 0.10f, 0.86f)), up = V(0.42f, 0.90f, -0.10f);
	up = nrm(sub(up, mul(n, dot(up, n))));
	EAR.c = V(0.94f, 0.50f, -0.36f); EAR.u = cross(up, n); EAR.v = up; EAR.w = n;
	/* whisker pits: four rows on the pad of the upper lip */
	int k = 0;
	const float rows[4] = { 22, 5, -12, -29 };
	const int cols[4] = { 5, 6, 6, 5 };
	for (int r = 0; r < 4; r++) for (int c = 0; c < cols[r]; c++) {
		float th = (10.0f + 13.0f * c + (r & 1 ? 6.0f : 0.0f)) * (float)M_PI / 180.0f, ph = (rows[r] - 0.8f * c) * (float)M_PI / 180.0f;
		v3 dir = V(sinf(th) * cosf(ph), sinf(ph), cosf(th) * cosf(ph));
		PITS[k++] = V(PAD_C[0] + PAD_R[0] * dir.x, PAD_C[1] + PAD_R[1] * dir.y, PAD_C[2] + PAD_R[2] * dir.z);
	}
	inited = 1;
}

/* ---------------------------------------------------------------------------------------- */
/* Fur: tufts laid like shingles along the direction the hair grows                           */
/* ---------------------------------------------------------------------------------------- */
INL float hash2(int x, int y) {
	unsigned h = (unsigned)x * 374761393u + (unsigned)y * 668265263u;
	h = (h ^ (h >> 13)) * 1274126177u;
	return (float)((h ^ (h >> 16)) & 0xffffff) / 16777216.0f;
}
/* u runs along the hair and v across it, both in units of one tuft; the pattern repeats across every `period` tufts */
static float tufts(float u, float v, int period) {
	float h = 0;
	for (int layer = 0; layer < 3; layer++) {
		float vv = v + layer * 0.37f;
		int iv = (int)floorf(vv);
		float fv = vv - iv;
		int cell = ((iv % period) + period) % period;
		float r1 = hash2(cell, 17 + layer * 40), r2 = hash2(cell, 91 + layer * 40);
		float uu = u * (0.6f + 0.8f * r2) + r1 * 9.0f + layer * 0.31f;
		int iu = (int)floorf(uu);
		float fu = uu - iu;
		float r3 = hash2(cell * 131 + iu, 5 + layer * 40), r4 = hash2(cell * 57 + iu, 23 + layer * 40);
		float along = fu < 0.72f ? powf(fu / 0.72f, 0.9f) : 0.5f + 0.5f * cosf(3.14159265f * (fu - 0.72f) / 0.28f);   /* swells to its tip, then tucks under the next tuft */
		float w = 0.5f * (0.30f + 0.70f * powf(sinf(3.14159265f * fminf(1.0f, fu * 1.12f)), 0.6f));               /* a leaf shape: narrow at the root and at the tip */
		float across = clampf(1.0f - sq((fv - 0.5f - 0.12f * (r4 - 0.5f)) / w), 0, 1);
		float t = along * sqrtf(across) * (0.5f + 0.5f * r3);
		if (t > h) h = t;
	}
	return h;
}
/* The hair of the face grows away from the nose. This gives, for a point, how far along that growth it is (u),
   the angle around the nose (phi) and the distance from the line through the nose (rho). */
static const v3 FLOW_C = { 0, -0.35f, 0.35f }, FLOW_A = { 0, -0.2119f, 0.9773f }, FLOW_E2 = { 0, 0.9773f, 0.2119f };
INL void flow_coords(v3 p, float *u, float *phi, float *rho) {
	v3 v = sub(p, FLOW_C);
	float r = len(v) + 1e-9f;
	float th = acosf(clampf(dot(v, FLOW_A) / r, -1, 1));
	*phi = atan2f(dot(v, FLOW_E2), v.x);
	*rho = r * sinf(th);
	*u = r * th;
}
/* fur relief 0..1 with tufts about w0 wide and l0 long */
static float fur(v3 p, float w0, float l0) {
	float u, phi, rho;
	flow_coords(p, &u, &phi, &rho);
	float K = 6.2831853f * rho / w0;
	if (K < 6.0f) K = 6.0f;
	float lf = log2f(K / 6.0f);
	int i = (int)floorf(lf);
	float t = sstep(0.5f, 1.0f, lf - i);
	int K0 = 6 << i;
	float pv = (phi + 3.14159265f) / 6.2831853f;
	float h0 = tufts(u / l0, pv * K0, K0);
	if (t <= 0.0f) return h0;
	return mixf(h0, tufts(u / l0, pv * K0 * 2, K0 * 2), t);
}

/* ---------------------------------------------------------------------------------------- */
/* The face (FU)                                                                              */
/* ---------------------------------------------------------------------------------------- */
/* a half-space: negative below the plane where dot(p, n) = c */
INL float pl(v3 p, float nx, float ny, float nz, float c) { return p.x * nx + p.y * ny + p.z * nz - c; }

/* the eyeball with its carved iris and pupil, in the eye's own frame */
INL float eyeball_q(v3 q) {
	float d = len(q) - 0.150f;
	if (d > 0.08f) return d;
	v3 g = EYE_GAZE;
	float dish = len(sub(q, mul(g, 0.598f))) - 0.502f;          /* the iris: a shallow dish */
	d = smax(d, -dish, 0.006f);
	float pupil = len(sub(q, mul(g, 0.106f))) - 0.031f;         /* the pupil: a round pit, small as in daylight */
	d = smax(d, -pupil, 0.008f);
	return d;
}
static float eyeball_fu(v3 p) {
	v3 m = V(fabsf(p.x), p.y, p.z);
	return eyeball_q(mul(tolocal(m, &EYE), 1.0f / EYE_S)) * EYE_S;
}
/* The edges of the lids, in the eye's frame: each is negative on the open side. A lion's eye is rounder than a person's,
   with the lower lid the fuller curve. Returns the height used for both, with the inner corner dipping toward the nose. */
INL float lid_arcs(v3 q, float *up, float *lo) {
	float qy = q.y + 2.2f * sq(fmaxf(0.0f, -q.x - 0.05f));
	*up = hypotf(q.x - 0.005f, qy + 0.1492f) - 0.2012f;
	*lo = hypotf(q.x, qy - 0.1000f) - 0.1680f;
	return qy;
}
/* the leather of the nose */
INL float nosepad_fu(v3 p) {
	float tap = mixf(1.0f, 0.40f, sstep(-0.66f, -0.90f, p.y));                           /* narrows to a point below */
	v3 pn = V(p.x / tap, p.y, p.z);
	return ell(pn, 0, -0.69f, 1.60f, 0.33f, 0.165f, 0.175f) * tap;
}

/* The face. *hair gets how furry the surface is here, from 0 (leather, eyes, lips) to 1. */
static float face_fu(v3 p, float *hair) {
	v3 m = V(fabsf(p.x), p.y, p.z);
	float d, furry = 1.0f;

	/* --- skull --- */
	d = ell(p, 0, 0.00f, -0.30f, 0.86f, 0.62f, 0.86f);                                   /* cranium */
	d = smin(d, ell(p, 0, 0.18f, 0.22f, 0.72f, 0.42f, 0.52f), 0.20f);                    /* forehead */
	d = smin(d, ell(m, 0.60f, -0.20f, 0.24f, 0.34f, 0.28f, 0.50f), 0.25f);               /* cheek, under the eye */
	d = smin(d, ell(m, 0.44f, -0.36f, 0.66f, 0.30f, 0.30f, 0.42f), 0.25f);               /* the plane between eye and lip */
	d = smin(d, ell(m, 0.64f, -0.64f, 0.06f, 0.28f, 0.42f, 0.46f), 0.25f);               /* jaw muscle */

	/* --- upper muzzle: a deep wedge with a broad top --- */
	v3 mr = V(sqrtf(p.x * p.x + 0.012f), p.y, p.z);                                      /* a soft mirror: the bridge is gently rounded, not creased */
	float mz = pl(mr, 0.2079f, 0.7610f, 0.6143f, 0.6129f + 0.2079f * 0.1095f);           /* the line of the nose, from brow to nostrils */
	mz = smax(mz, pl(m, 0.9874f, 0.158f, 0, 0.3713f), 0.16f);                            /* flanks, wider toward the lips */
	mz = smax(mz, pl(p, 0, -0.26f, 0.966f, 1.837f), 0.22f);                              /* front */
	mz = smax(mz, pl(p, 0, -1, 0, 1.01f), 0.12f);                                        /* the edge of the upper lip */
	mz = smax(mz, pl(p, 0, 0, -1, -0.35f), 0.15f);
	d = smin(d, mz, 0.20f);
	float pads = ell(m, PAD_C[0], PAD_C[1], PAD_C[2], PAD_R[0], PAD_R[1], PAD_R[2]);
	d = smin(d, pads, 0.10f);                                                            /* pads of the upper lip */
	float roll = stick(m, 0.20f, -0.975f, 1.50f, 0.50f, -0.955f, 0.98f, 0.115f, 0.10f);   /* the rolled edge of the upper lip, back to the corner of the mouth */
	roll = smin(roll, stick(m, 0.50f, -0.955f, 0.98f, 0.61f, -0.90f, 0.60f, 0.10f, 0.07f), 0.05f);
	d = smin(d, roll, 0.09f);

	/* --- lower jaw: a narrower wedge under the lips --- */
	float jaw = pl(p, 0, 1, 0, -0.99f);
	jaw = smax(jaw, pl(p, 0, -0.9747f, -0.2238f, 1.0235f), 0.25f);                       /* underside, rising toward the throat */
	jaw = smax(jaw, pl(m, 0.936f, 0, 0.351f, 0.80f), 0.22f);                             /* flanks, widening toward the back */
	jaw = smax(jaw, pl(p, 0, -0.34f, 0.94f, 1.884f), 0.16f);                             /* front of the chin */
	jaw = smax(jaw, pl(p, 0, 0, -1, 0.30f), 0.10f);
	jaw = smin(jaw, ell(p, 0, -1.21f, 1.36f, 0.28f, 0.17f, 0.20f), 0.14f);               /* chin */
	float lip = stick(m, 0.0f, -1.045f, 1.56f, 0.36f, -1.06f, 1.22f, 0.05f, 0.045f);     /* lower lip */
	jaw = smin(jaw, lip, 0.05f);
	d = smin(d, jaw, mixf(0.03f, 0.30f, sstep(1.05f, 0.72f, p.z)));                      /* a tight blend leaves the line of the mouth, as far back as its corner */
	furry *= sstep(0.0f, 0.05f, lip);

	/* --- brow and eye sockets --- */
	d = smin(d, ell(m, 0.40f, 0.28f, 0.62f, 0.28f, 0.14f, 0.20f), 0.14f);                /* brow */
	d = smin(d, sph(m, 0.21f, 0.23f, 0.80f, 0.085f), 0.10f);                             /* the knot of the brow over the nose */
	d = smax(d, -ell(m, EYE.c.x, 0.085f, 0.76f, 0.21f, 0.135f, 0.16f), 0.07f);           /* socket */
	d = smax(d, -stick(p, 0, 0.30f, 0.84f, 0, 0.62f, 0.52f, 0.02f, 0.03f), 0.12f);       /* furrow up the forehead */

	/* --- eyes --- */
	v3 q = mul(tolocal(m, &EYE), 1.0f / EYE_S);
	float lq = len(q);
	if (lq < 0.45f) {
		float up, lo, qy = lid_arcs(q, &up, &lo);
		float cut = fmaxf(fmaxf(up, lo), -q.z);                                          /* the opening between the lids */
		float lid = fmaxf(lq - 0.172f, -cut) * EYE_S;
		d = smin(d, lid, 0.04f);
		float rim = hypotf(fmaxf(up, lo), lq - 0.170f) - 0.011f;                         /* the rolled edge of the lids */
		if (q.z > 0) d = smin(d, rim * EYE_S, 0.012f);
		float fold = fmaxf(fabsf(up - 0.040f) - 0.004f, fabsf(lq - 0.188f) - 0.022f);    /* the crease above the upper lid, kept well shallower than the lid is thick */
		if (q.z > 0 && qy > -0.02f) d = smax(d, -fold * EYE_S, 0.02f);
		d = fminf(d, eyeball_q(q) * EYE_S);
		d = smax(d, -stick(m, EYE.c.x - 0.150f, 0.035f, 0.705f, EYE.c.x - 0.19f, -0.22f, 0.94f, 0.018f, 0.005f), 0.03f);   /* tear line down the side of the nose */
		furry *= sstep(0.185f, 0.27f, lq);
	}

	/* --- nose --- */
	if (p.z > 1.2f && p.y > -1.3f) {
		float pad = nosepad_fu(p);
		d = smin(d, pad, 0.03f);
		d = smin(d, sph(m, 0.235f, -0.625f, 1.62f, 0.07f), 0.05f);                       /* wings of the nostrils */
		float nos = stick(m, 0.075f, -0.795f, 1.745f, 0.185f, -0.745f, 1.69f, 0.036f, 0.030f);            /* nostrils: a comma, open below and curling up and out */
		nos = smin(nos, stick(m, 0.185f, -0.745f, 1.69f, 0.275f, -0.675f, 1.585f, 0.030f, 0.016f), 0.02f);
		d = smax(d, -nos, 0.022f);
		d = smax(d, -stick(p, 0, -0.63f, 1.78f, 0, -0.82f, 1.75f, 0.010f, 0.015f), 0.02f);            /* groove down the pad */
		d = smax(d, -stick(p, 0, -0.83f, 1.76f, 0, -0.95f, 1.675f, 0.018f, 0.015f), 0.03f);           /* cleft of the lip, as far as the line of the mouth */
		furry *= sstep(-0.005f, 0.035f, pad);
		/* whisker pits */
		if (sq((m.x - PAD_C[0]) / (PAD_R[0] + 0.06f)) + sq((m.y - PAD_C[1]) / (PAD_R[1] + 0.06f)) + sq((m.z - PAD_C[2]) / (PAD_R[2] + 0.06f)) < 1.0f) {
			float pit = 1e9f;
			for (int i = 0; i < NPIT; i++) pit = fminf(pit, len(sub(m, PITS[i])) - 0.013f);
			d = smax(d, -pit, 0.012f);
		}
	}
	furry *= mixf(0.45f, 1.0f, sstep(0.0f, 0.12f, pads));                                /* very short hair on the pads of the lip */
	furry *= mixf(0.6f, 1.0f, sstep(0.25f, 0.45f, m.x + fmaxf(0.0f, 0.3f - p.z)));       /* and along the bridge of the nose */

	/* --- ears --- */
	v3 e = tolocal(m, &EAR);
	if (len(e) < 0.8f) {
		float ear = ell(e, 0, 0, 0, EAR_RX, EAR_RY, 0.14f);
		float bowl = ell(e, 0.0f, 0.02f, 0.10f, 0.22f, 0.24f, 0.10f);
		ear = smax(ear, -bowl, 0.05f);
		ear = smin(ear, stick(e, -0.16f, -0.22f, 0.05f, -0.07f, 0.06f, 0.115f, 0.05f, 0.012f), 0.03f);   /* tufts of hair inside the ear */
		ear = smin(ear, stick(e, -0.06f, -0.26f, 0.05f, 0.01f, 0.02f, 0.11f, 0.05f, 0.012f), 0.03f);
		ear = smin(ear, stick(e, 0.05f, -0.26f, 0.05f, 0.08f, -0.04f, 0.10f, 0.045f, 0.012f), 0.03f);
		d = smin(d, ear, 0.07f);
		furry *= mixf(0.35f, 1.0f, sstep(-0.02f, 0.06f, bowl));
	}

	/* --- fur --- */
	if (hair) *hair = furry;
	if (FUR && fabsf(d) < 0.09f && furry > 0.01f) {
		float h = fur(p, 0.05f, 0.34f);
		d -= 0.015f * furry * (h - 0.3f);
	}
	return d;
}

/* the body of the mane, under the locks (FU) */
static float underbody_fu(v3 p) {
	v3 m = V(fabsf(p.x), p.y, p.z);
	float d = ell(p, 0, -0.15f, -0.68f, 1.40f, 1.24f, 0.92f);                            /* the ruff behind the face */
	d = smin(d, ell(p, 0, 0.50f, 0.06f, 0.46f, 0.22f, 0.34f), 0.25f);                    /* the crest, coming down onto the forehead */
	d = smin(d, ell(m, 0.78f, -0.62f, -0.05f, 0.52f, 0.62f, 0.50f), 0.30f);              /* along the jaw */
	d = smin(d, ell(p, 0, -1.15f, -0.22f, 1.05f, 0.72f, 0.85f), 0.30f);                  /* neck and chest */
	d = smin(d, ell(p, 0, -1.42f, 0.62f, 0.50f, 0.40f, 0.50f), 0.30f);                   /* beard */
	d = smin(d, ell(m, 0.80f, -0.95f, 0.25f, 0.30f, 0.40f, 0.45f), 0.20f);               /* the ruff of the cheek, which hides the corner of the jaw */
	if (FUR && fabsf(d) < 0.12f) d -= 0.035f * (fur(p, 0.10f, 0.45f) - 0.4f);             /* so that any gap between the locks still reads as hair */
	return d;
}

/* ---------------------------------------------------------------------------------------- */
/* The cup (bowl units): its outside, as a solid of revolution, for the seat in the head      */
/* ---------------------------------------------------------------------------------------- */
#define SPX 0.0021442495126705653f
#define NCUP 16
static float CUPP[NCUP][2];
static int ncup = 0;
static float CUP_S = 0.66f, CUP_Y0 = 0.07f, CUP_TOP = 0.0f;   /* the cup is the logo's cup, scaled about its foot and set down into the head */
static void init_cup(void) {
	const float outer[12][2] = { {0,1004},{100,1001},{200,988},{282,962},{338,925},{375,870},{394,800},{398,730},{404,696},{434,670},{462,642},{471,608} };
	ncup = 0;
	for (int i = 0; i < 12; i++) { CUPP[ncup][0] = outer[i][0] * SPX * CUP_S; CUPP[ncup][1] = CUP_Y0 + CUP_S * (-(outer[i][1] - 1026.0f) * SPX - 0.047f); ncup++; }
	CUP_TOP = CUP_Y0 + CUP_S * (-(568 - 1026.0f) * SPX - 0.047f);
	CUPP[ncup][0] = 471 * SPX * CUP_S; CUPP[ncup][1] = 2.2f; ncup++;
	CUPP[ncup][0] = 0; CUPP[ncup][1] = 2.2f; ncup++;
}
void set_cup(float s, float y0) { CUP_S = s; CUP_Y0 = y0; init_cup(); }
/* signed distance to a closed polygon in 2D */
static float sdpoly(float px, float py, float (*v)[2], int n) {
	float d = sq(px - v[0][0]) + sq(py - v[0][1]);
	float s = 1.0f;
	for (int i = 0, j = n - 1; i < n; j = i, i++) {
		float ex = v[j][0] - v[i][0], ey = v[j][1] - v[i][1];
		float wx = px - v[i][0], wy = py - v[i][1];
		float t = clampf((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
		float bx = wx - ex * t, by = wy - ey * t;
		d = fminf(d, bx * bx + by * by);
		int c1 = py >= v[i][1], c2 = py < v[j][1], c3 = ex * wy > ey * wx;
		if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
	}
	return s * sqrtf(d);
}
static float cup_solid(v3 P) {
	float r = hypotf(P.x, P.z - CUP_Z);
	return sdpoly(r, P.y, CUPP, ncup);
}

/* ---------------------------------------------------------------------------------------- */
/* The mane: strands of hair, each a chain of sticks (bowl units)                             */
/* ---------------------------------------------------------------------------------------- */
typedef struct { float ax, ay, az, ar, bx, by, bz, br; int strand; } seg;
static seg *SEG = NULL;
static int NSEG = 0;
static int *CELL_START = NULL, *CELL_ITEMS = NULL;
static const float GX0 = -1.85f, GY0 = -2.05f, GZ0 = -1.85f, GCELL = 0.05f;
#define GNX 74
#define GNY 60
#define GNZ 74
static float MARGIN = 0.05f;
static float KSTRAND = 0.012f;

void set_segments(const float *data, int n, float margin, float kstrand) {
	free(SEG); free(CELL_START); free(CELL_ITEMS);
	SEG = NULL; CELL_START = NULL; CELL_ITEMS = NULL; NSEG = n; MARGIN = margin; KSTRAND = kstrand;
	if (n <= 0) { NSEG = 0; return; }
	SEG = malloc(sizeof(seg) * n);
	for (int i = 0; i < n; i++) {
		const float *s = data + i * 9;
		SEG[i].ax = s[0]; SEG[i].ay = s[1]; SEG[i].az = s[2]; SEG[i].ar = s[3];
		SEG[i].bx = s[4]; SEG[i].by = s[5]; SEG[i].bz = s[6]; SEG[i].br = s[7]; SEG[i].strand = (int)s[8];
	}
	int ncell = GNX * GNY * GNZ;
	int *count = calloc(ncell + 1, sizeof(int));
	for (int pass = 0; pass < 2; pass++) {
		for (int i = 0; i < n; i++) {
			seg *s = &SEG[i];
			float r = fmaxf(s->ar, s->br) + MARGIN;
			int x0 = (int)floorf((fminf(s->ax, s->bx) - r - GX0) / GCELL), x1 = (int)floorf((fmaxf(s->ax, s->bx) + r - GX0) / GCELL);
			int y0 = (int)floorf((fminf(s->ay, s->by) - r - GY0) / GCELL), y1 = (int)floorf((fmaxf(s->ay, s->by) + r - GY0) / GCELL);
			int z0 = (int)floorf((fminf(s->az, s->bz) - r - GZ0) / GCELL), z1 = (int)floorf((fmaxf(s->az, s->bz) + r - GZ0) / GCELL);
			if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (z0 < 0) z0 = 0;
			if (x1 >= GNX) x1 = GNX - 1; if (y1 >= GNY) y1 = GNY - 1; if (z1 >= GNZ) z1 = GNZ - 1;
			for (int z = z0; z <= z1; z++) for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
				/* skip cells the stick cannot reach */
				float cx = GX0 + (x + 0.5f) * GCELL, cy = GY0 + (y + 0.5f) * GCELL, cz = GZ0 + (z + 0.5f) * GCELL;
				float dd = stick(V(cx, cy, cz), s->ax, s->ay, s->az, s->bx, s->by, s->bz, s->ar, s->br);
				if (dd > MARGIN + GCELL * 0.8661f) continue;
				int c = (z * GNY + y) * GNX + x;
				if (pass == 0) count[c + 1]++;
				else CELL_ITEMS[CELL_START[c] + count[c]++] = i;
			}
		}
		if (pass == 0) {
			CELL_START = malloc(sizeof(int) * (ncell + 1));
			CELL_START[0] = 0;
			for (int c = 0; c < ncell; c++) CELL_START[c + 1] = CELL_START[c] + count[c + 1];
			CELL_ITEMS = malloc(sizeof(int) * (CELL_START[ncell] > 0 ? CELL_START[ncell] : 1));
			memset(count, 0, sizeof(int) * (ncell + 1));
		}
	}
	free(count);
}

/* distance to the strands near P; *near gets the index of the closest stick (or -1) */
static float locks_bu(v3 P, int *near) {
	if (near) *near = -1;
	if (!NSEG) return 1e9f;
	int x = (int)floorf((P.x - GX0) / GCELL), y = (int)floorf((P.y - GY0) / GCELL), z = (int)floorf((P.z - GZ0) / GCELL);
	if (x < 0 || y < 0 || z < 0 || x >= GNX || y >= GNY || z >= GNZ) return MARGIN;
	int c = (z * GNY + y) * GNX + x, i0 = CELL_START[c], i1 = CELL_START[c + 1];
	if (i0 == i1) return MARGIN;
	float acc = 1e9f, cur = 1e9f, best = 1e9f;
	int strand = -1;
	for (int i = i0; i < i1; i++) {
		const seg *s = &SEG[CELL_ITEMS[i]];
		if (s->strand != strand) { if (strand >= 0) acc = acc > 1e8f ? cur : smin(acc, cur, KSTRAND); cur = 1e9f; strand = s->strand; }
		float dd = stick(P, s->ax, s->ay, s->az, s->bx, s->by, s->bz, s->ar, s->br);
		if (dd < cur) cur = dd;
		if (dd < best) { best = dd; if (near) *near = CELL_ITEMS[i]; }
	}
	acc = acc > 1e8f ? cur : smin(acc, cur, KSTRAND);
	return fminf(acc, MARGIN);
}

/* ---------------------------------------------------------------------------------------- */
/* The whole sculpture (bowl units)                                                           */
/* ---------------------------------------------------------------------------------------- */
/*
	field: 0 everything   1 face only   2 mane body only   3 face + mane body
	       4 the eyeballs 5 the cup     6 face + mane body + plinth (what the locks lie on)
*/
static float plinth_bu(v3 P) {
	float r = hypotf(P.x, P.z);
	float d = fmaxf(len(V(P.x, P.y - BOWL_CY, P.z)) - (BOWL_RIN - 0.004f), P.y + 1.70f);
	d = smax(d, r - 0.80f, 0.04f);
	float bead = hypotf(r - 0.775f, P.y + 1.715f) - 0.035f;                              /* a turned bead around the top edge */
	return smin(d, bead, 0.02f);
}

float sdf_bu(v3 P, int field) {
	v3 p = mul(sub(P, T0), 1.0f / SC);
	if (field == 1) return face_fu(p, NULL) * SC;
	if (field == 2) return underbody_fu(p) * SC;
	if (field == 4) return eyeball_fu(p) * SC;
	if (field == 5) return cup_solid(P);
	float f = face_fu(p, NULL) * SC, u = underbody_fu(p) * SC;
	float d = smin(f, u, 0.07f);
	if (field == 3) return d;
	if (field == 6) return smin(d, plinth_bu(P), 0.03f);
	if (NSEG) d = smin(d, locks_bu(P, NULL), 0.008f);
	d = smin(d, plinth_bu(P), 0.03f);
	d = fmaxf(d, len(V(P.x, P.y - BOWL_CY, P.z)) - (BOWL_RIN - 0.012f));                 /* stay inside the glass */
	d = fmaxf(d, -(cup_solid(P) - 0.003f));                                              /* the seat for the cup */
	return d;
}

void lion_init(void) { init_tables(); if (!ncup) init_cup(); }
void set_place(float sc, float tx, float ty, float tz) { SC = sc; T0 = V(tx, ty, tz); }
void set_fur(int on) { FUR = on; }
/* out: scale, origin (3), ear centre in the bowl (3), ear radius, cup scale, cup foot height, cup top height */
/* the whisker pits of the lion's left side, in bowl units: NPIT rows of x y z */
int get_pits(float *out) {
	lion_init();
	for (int i = 0; i < NPIT; i++) { out[i * 3] = T0.x + SC * PITS[i].x; out[i * 3 + 1] = T0.y + SC * PITS[i].y; out[i * 3 + 2] = T0.z + SC * PITS[i].z; }
	return NPIT;
}
void get_place(float *out) {
	lion_init();
	out[0] = SC; out[1] = T0.x; out[2] = T0.y; out[3] = T0.z;
	out[4] = T0.x + SC * EAR.c.x; out[5] = T0.y + SC * EAR.c.y; out[6] = T0.z + SC * EAR.c.z; out[7] = SC * EAR_RY;
	out[8] = CUP_S; out[9] = CUP_Y0; out[10] = CUP_TOP;
}
void set_par(const float *p, int n) { for (int i = 0; i < n && i < 64; i++) PAR[i] = p[i]; }

void eval_points(const float *pts, int n, int field, float *out) {
	lion_init();
	#pragma omp parallel for schedule(dynamic, 4096)
	for (int i = 0; i < n; i++) out[i] = sdf_bu(V(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]), field);
}
/* distance and gradient, by central differences */
void eval_grad(const float *pts, int n, int field, float eps, float *out) {
	lion_init();
	#pragma omp parallel for schedule(dynamic, 2048)
	for (int i = 0; i < n; i++) {
		v3 P = V(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);
		out[i * 4] = sdf_bu(P, field);
		out[i * 4 + 1] = (sdf_bu(V(P.x + eps, P.y, P.z), field) - sdf_bu(V(P.x - eps, P.y, P.z), field)) / (2 * eps);
		out[i * 4 + 2] = (sdf_bu(V(P.x, P.y + eps, P.z), field) - sdf_bu(V(P.x, P.y - eps, P.z), field)) / (2 * eps);
		out[i * 4 + 3] = (sdf_bu(V(P.x, P.y, P.z + eps), field) - sdf_bu(V(P.x, P.y, P.z - eps), field)) / (2 * eps);
	}
}

/* ---------------------------------------------------------------------------------------- */
/* Sampling onto a grid: exact near the surface, interpolated far from it                     */
/* ---------------------------------------------------------------------------------------- */
/* nx-1, ny-1 and nz-1 must be multiples of B. out is indexed [(z*ny + y)*nx + x]. Returns the number of exact samples. */
long fill_grid(float x0, float y0, float z0, float h, int nx, int ny, int nz, int B, int field, float *out) {
	lion_init();
	int cx = (nx - 1) / B + 1, cy = (ny - 1) / B + 1, cz = (nz - 1) / B + 1;
	float *co = malloc(sizeof(float) * (size_t)cx * cy * cz);
	#pragma omp parallel for collapse(2) schedule(dynamic, 8)
	for (int k = 0; k < cz; k++) for (int j = 0; j < cy; j++) for (int i = 0; i < cx; i++)
		co[((size_t)k * cy + j) * cx + i] = sdf_bu(V(x0 + i * B * h, y0 + j * B * h, z0 + k * B * h), field);
	float thr = 0.5f * B * h * 1.7321f * 1.7f + 0.012f;
	long exact = 0;
	#pragma omp parallel for collapse(2) schedule(dynamic, 4) reduction(+:exact)
	for (int k = 0; k < cz - 1; k++) for (int j = 0; j < cy - 1; j++) for (int i = 0; i < cx - 1; i++) {
		float c[8]; int neg = 0; float mn = 1e9f;
		for (int a = 0; a < 8; a++) {
			c[a] = co[((size_t)(k + (a >> 2)) * cy + (j + ((a >> 1) & 1))) * cx + (i + (a & 1))];
			if (c[a] < 0) neg++;
			if (fabsf(c[a]) < mn) mn = fabsf(c[a]);
		}
		int far = (neg == 0 || neg == 8) && mn > thr;
		int ex = (i == cx - 2) ? B + 1 : B, ey = (j == cy - 2) ? B + 1 : B, ez = (k == cz - 2) ? B + 1 : B;
		for (int w = 0; w < ez; w++) for (int v = 0; v < ey; v++) for (int u = 0; u < ex; u++) {
			size_t o = ((size_t)(k * B + w) * ny + (j * B + v)) * nx + (i * B + u);
			if (far) {
				float fu = (float)u / B, fv = (float)v / B, fw = (float)w / B;
				float a0 = mixf(mixf(c[0], c[1], fu), mixf(c[2], c[3], fu), fv), a1 = mixf(mixf(c[4], c[5], fu), mixf(c[6], c[7], fu), fv);
				out[o] = mixf(a0, a1, fw);
			} else {
				out[o] = sdf_bu(V(x0 + (i * B + u) * h, y0 + (j * B + v) * h, z0 + (k * B + w) * h), field);
			}
		}
		if (!far) exact += (long)ex * ey * ez;
	}
	free(co);
	return exact;
}

/* ---------------------------------------------------------------------------------------- */
/* A preview renderer that marches through a sampled grid                                     */
/* ---------------------------------------------------------------------------------------- */
typedef struct { const float *g; float x0, y0, z0, h; int nx, ny, nz; } grid;
INL float gsample(const grid *G, v3 p) {
	float fx = (p.x - G->x0) / G->h, fy = (p.y - G->y0) / G->h, fz = (p.z - G->z0) / G->h;
	float ox = 0, oy = 0, oz = 0;
	if (fx < 0) { ox = -fx; fx = 0; } else if (fx > G->nx - 1.001f) { ox = fx - (G->nx - 1.001f); fx = G->nx - 1.001f; }
	if (fy < 0) { oy = -fy; fy = 0; } else if (fy > G->ny - 1.001f) { oy = fy - (G->ny - 1.001f); fy = G->ny - 1.001f; }
	if (fz < 0) { oz = -fz; fz = 0; } else if (fz > G->nz - 1.001f) { oz = fz - (G->nz - 1.001f); fz = G->nz - 1.001f; }
	int ix = (int)fx, iy = (int)fy, iz = (int)fz;
	float tx = fx - ix, ty = fy - iy, tz = fz - iz;
	const float *g = G->g + ((size_t)iz * G->ny + iy) * G->nx + ix;
	size_t sy = G->nx, sz = (size_t)G->nx * G->ny;
	float a = mixf(mixf(g[0], g[1], tx), mixf(g[sy], g[sy + 1], tx), ty);
	float b = mixf(mixf(g[sz], g[sz + 1], tx), mixf(g[sz + sy], g[sz + sy + 1], tx), ty);
	float d = mixf(a, b, tz);
	float out = sqrtf(ox * ox + oy * oy + oz * oz) * G->h;
	return out > 0 ? fmaxf(d, 0.0f) + out : d;
}
static int SHOW_CUP = 1;
INL float scene(const grid *G, v3 p, int *id) {
	float d = gsample(G, p);
	if (id) *id = 0;
	if (SHOW_CUP) {
		float r = hypotf(p.x, p.z - CUP_Z);
		if (p.y > -0.3f && p.y < CUP_TOP + 0.2f && r < 1.2f) {
			float c = fmaxf(cup_solid(p), p.y - CUP_TOP);                                /* the cup as a solid, enough to judge the composition */
			if (c < d) { d = c; if (id) *id = 1; }
		} else if (p.y > -0.3f) d = fminf(d, fmaxf(0.05f, fminf(r - 1.15f, p.y - CUP_TOP - 0.15f)));
	}
	return d;
}
INL v3 gnormal(const grid *G, v3 p, float e) {
	return nrm(V(scene(G, V(p.x + e, p.y, p.z), 0) - scene(G, V(p.x - e, p.y, p.z), 0),
		scene(G, V(p.x, p.y + e, p.z), 0) - scene(G, V(p.x, p.y - e, p.z), 0),
		scene(G, V(p.x, p.y, p.z + e), 0) - scene(G, V(p.x, p.y, p.z - e), 0)));
}
static float shadow(const grid *G, v3 p, v3 l, float k) {
	float res = 1.0f, t = 0.012f;
	for (int i = 0; i < 90 && t < 4.0f; i++) {
		float d = scene(G, add(p, mul(l, t)), 0);
		if (d < 0.0008f) return 0.0f;
		res = fminf(res, k * d / t);
		t += clampf(d, 0.004f, 0.08f);
	}
	return clampf(res, 0, 1);
}
/*
	cam: position (3), target (3), vertical field of view in degrees (1), supersampling (1), cup on/off (1), light azimuth offset in degrees (1)
	rgb: W*H*3 bytes
*/
void render(const float *g, float x0, float y0, float z0, float h, int nx, int ny, int nz, const float *cam, int W, int H, unsigned char *rgb) {
	lion_init();
	grid G = { g, x0, y0, z0, h, nx, ny, nz };
	v3 ro = V(cam[0], cam[1], cam[2]), ta = V(cam[3], cam[4], cam[5]);
	float fov = cam[6]; int ss = (int)cam[7]; SHOW_CUP = cam[8] > 0.5f;
	v3 fw = nrm(sub(ta, ro)), rt = nrm(cross(fw, V(0, 1, 0))), up = cross(rt, fw);
	float fl = 1.0f / tanf(fov * (float)M_PI / 360.0f);
	/* lights follow the camera a little, so every view is readable */
	v3 key = nrm(add(add(mul(rt, -0.62f), mul(up, 0.62f)), mul(fw, -0.60f)));
	v3 fill = nrm(add(add(mul(rt, 0.85f), mul(up, 0.10f)), mul(fw, -0.45f)));
	v3 rim = nrm(add(add(mul(rt, 0.55f), mul(up, 0.50f)), mul(fw, 0.75f)));
	float bmin[3] = { x0, y0, z0 }, bmax[3] = { x0 + (nx - 1) * h, y0 + (ny - 1) * h, z0 + (nz - 1) * h };
	if (SHOW_CUP) { bmax[1] = fmaxf(bmax[1], 1.0f); bmin[0] = fminf(bmin[0], -1.1f); bmax[0] = fmaxf(bmax[0], 1.1f); bmin[2] = fminf(bmin[2], -1.2f); bmax[2] = fmaxf(bmax[2], 1.1f); }
	#pragma omp parallel for schedule(dynamic, 4)
	for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
		float acc[3] = { 0, 0, 0 };
		for (int sy = 0; sy < ss; sy++) for (int sx = 0; sx < ss; sx++) {
			float u = ((x + (sx + 0.5f) / ss) / W * 2 - 1) * W / H, v = 1 - (y + (sy + 0.5f) / ss) / H * 2;
			v3 rd = nrm(add(add(mul(rt, u), mul(up, v)), mul(fw, fl)));
			/* ray against the box */
			float t0 = 0, t1 = 1e9f; int miss = 0;
			float o[3] = { ro.x, ro.y, ro.z }, dd[3] = { rd.x, rd.y, rd.z };
			for (int a = 0; a < 3; a++) {
				if (fabsf(dd[a]) < 1e-9f) { if (o[a] < bmin[a] || o[a] > bmax[a]) miss = 1; continue; }
				float ta0 = (bmin[a] - o[a]) / dd[a], ta1 = (bmax[a] - o[a]) / dd[a];
				if (ta0 > ta1) { float s = ta0; ta0 = ta1; ta1 = s; }
				if (ta0 > t0) t0 = ta0; if (ta1 < t1) t1 = ta1;
			}
			float col[3]; float gv = 0.045f + 0.05f * (1 - fabsf(v));
			col[0] = gv * 0.85f; col[1] = gv * 0.9f; col[2] = gv * 1.25f;
			if (!miss && t0 < t1) {
				float t = t0 + 0.001f; int hit = 0, id = 0;
				for (int i = 0; i < 400 && t < t1; i++) {
					float d = scene(&G, add(ro, mul(rd, t)), &id);
					if (d < 0.0006f) { hit = 1; break; }
					t += fmaxf(d * 0.85f, 0.0012f);
				}
				if (hit) {
					v3 p = add(ro, mul(rd, t));
					v3 n = gnormal(&G, p, h * 0.75f);
					float ao = 0, w = 1.0f, tot = 0;
					for (int i = 1; i <= 6; i++) { float hh = 0.012f * i * i; float d = scene(&G, add(p, mul(n, hh)), 0); ao += w * clampf(d / hh, 0, 1); tot += w; w *= 0.8f; }
					ao /= tot; ao = ao * ao * (3 - 2 * ao) * 0.9f + 0.1f;
					float kd = fmaxf(dot(n, key), 0.0f), sh = kd > 0 ? shadow(&G, add(p, mul(n, 0.004f)), key, 14.0f) : 0;
					float fd = fmaxf(dot(n, fill), 0.0f), rm = fmaxf(dot(n, rim), 0.0f);
					v3 hv = nrm(sub(key, rd));
					float sp = powf(fmaxf(dot(n, hv), 0.0f), 40.0f) * sh;
					float sky = 0.5f + 0.5f * n.y;
					float base[3] = { 0.86f, 0.84f, 0.80f };
					if (id == 1) { base[0] = 0.93f; base[1] = 0.74f; base[2] = 0.36f; }
					float li[3] = {
						1.25f * kd * sh * 1.00f + 0.22f * fd * 1.0f + 0.30f * rm * 0.75f + ao * (0.16f + 0.14f * sky),
						1.25f * kd * sh * 0.96f + 0.22f * fd * 0.9f + 0.30f * rm * 0.85f + ao * (0.17f + 0.15f * sky),
						1.25f * kd * sh * 0.88f + 0.22f * fd * 0.8f + 0.30f * rm * 1.10f + ao * (0.20f + 0.18f * sky) };
					for (int c = 0; c < 3; c++) col[c] = base[c] * li[c] + 0.22f * sp;
				}
			}
			for (int c = 0; c < 3; c++) acc[c] += col[c];
		}
		for (int c = 0; c < 3; c++) {
			float vv = acc[c] / (ss * ss);
			vv = vv / (1.0f + 0.25f * vv);                                               /* soft shoulder */
			vv = powf(clampf(vv, 0, 1), 1.0f / 2.2f);
			rgb[(y * W + x) * 3 + c] = (unsigned char)(vv * 255.0f + 0.5f);
		}
	}
}

/* ---------------------------------------------------------------------------------------- */
/* What a point of the finished surface belongs to, for colouring and shading                */
/* ---------------------------------------------------------------------------------------- */
/*
	out, 12 numbers per point:
	0 face   1 how furry (0..1)   2 leather of the nose (FU)   3 outside the opening of the lids (eye units)   4 mane body   5 locks   6 nearest stick   7 plinth
	8 eyeball   9 cosine of the angle from the gaze, seen from the eye's centre   10 distance from the eye's centre (eye units)   11 hollow of the ear (FU)
*/
void eval_aux(const float *pts, int n, float *out) {
	lion_init();
	#pragma omp parallel for schedule(dynamic, 2048)
	for (int i = 0; i < n; i++) {
		v3 P = V(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);
		v3 p = mul(sub(P, T0), 1.0f / SC), m = V(fabsf(p.x), p.y, p.z);
		float *o = out + (size_t)i * 12, furry = 1; int near = -1;
		o[0] = face_fu(p, &furry) * SC; o[1] = furry;
		o[2] = nosepad_fu(p);
		o[4] = underbody_fu(p) * SC;
		o[5] = locks_bu(P, &near); o[6] = (float)near;
		o[7] = plinth_bu(P);
		v3 q = mul(tolocal(m, &EYE), 1.0f / EYE_S);
		float lq = len(q);
		o[8] = eyeball_q(q) * EYE_S * SC;
		o[9] = lq > 1e-6f ? dot(q, EYE_GAZE) / lq : 1.0f;
		o[10] = lq;
		{ float up, lo; lid_arcs(q, &up, &lo); o[3] = q.z > 0 ? fmaxf(up, lo) : 9.0f; }   /* how far outside the opening of the lids, in eye units */
		v3 e = tolocal(m, &EAR);
		o[11] = ell(e, 0.0f, 0.02f, 0.10f, 0.22f, 0.24f, 0.10f);
	}
}

/* the direction the short hair grows at each point (unit length, not yet laid onto the surface) */
void eval_flow(const float *pts, int n, float *out) {
	lion_init();
	#pragma omp parallel for schedule(static)
	for (int i = 0; i < n; i++) {
		v3 P = V(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);
		v3 v = sub(mul(sub(P, T0), 1.0f / SC), FLOW_C);
		float r = len(v) + 1e-9f, a = dot(v, FLOW_A);
		v3 perp = sub(v, mul(FLOW_A, a));
		float rho = len(perp);
		v3 R = rho > 1e-6f ? mul(perp, 1.0f / rho) : V(0, 1, 0);
		v3 e = add(mul(FLOW_A, -rho / r), mul(R, a / r));
		out[i * 3] = e.x; out[i * 3 + 1] = e.y; out[i * 3 + 2] = e.z;
	}
}

/*
	Ambient occlusion at points of the surface: rays through the sampled grid, with the cup in place.
	pts and nr hold n points and their normals. out gets, per point, 1 where the sky is open and 0 where it is closed.
*/
void ao_bake(const float *g, float x0, float y0, float z0, float h, int nx, int ny, int nz,
             const float *pts, const float *nr, int n, int nrays, float maxd, float *out) {
	lion_init();
	grid G = { g, x0, y0, z0, h, nx, ny, nz };
	SHOW_CUP = 1;
	#pragma omp parallel for schedule(dynamic, 1024)
	for (int i = 0; i < n; i++) {
		v3 P = V(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]), N = nrm(V(nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]));
		v3 t = nrm(cross(N, fabsf(N.y) < 0.9f ? V(0, 1, 0) : V(1, 0, 0))), b = cross(N, t);
		float rot = 6.2831853f * hash2(i, 7);
		v3 P0 = add(P, mul(N, 1.2f * h));
		float sum = 0;
		for (int k = 0; k < nrays; k++) {
			float u = (k + 0.5f) / nrays, r = sqrtf(u), ph = k * 2.39996323f + rot;
			v3 d = add(add(mul(t, r * cosf(ph)), mul(b, r * sinf(ph))), mul(N, sqrtf(1.0f - u)));
			float tt = 0.5f * h, vis = 1.0f;
			for (int s = 0; s < 96 && tt < maxd; s++) {
				float dd = scene(&G, add(P0, mul(d, tt)), 0);
				if (dd < 0.0004f) { float f = tt / maxd; vis = f * f; break; }
				tt += fmaxf(dd, 0.6f * h);
			}
			sum += vis;
		}
		out[i] = sum / nrays;
	}
}

/*
	Which points of the surface can be seen from outside at all: out[i] is the number of rays, of nrays, that get clear.
	Stops at `enough` clear rays. The cup is left out, so its seat counts as seen.
*/
void visible(const float *g, float x0, float y0, float z0, float h, int nx, int ny, int nz,
             const float *pts, const float *nr, int n, int nrays, int enough, float *out) {
	lion_init();
	grid G = { g, x0, y0, z0, h, nx, ny, nz };
	#pragma omp parallel for schedule(dynamic, 1024)
	for (int i = 0; i < n; i++) {
		v3 P = V(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]), N = nrm(V(nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]));
		v3 t = nrm(cross(N, fabsf(N.y) < 0.9f ? V(0, 1, 0) : V(1, 0, 0))), b = cross(N, t);
		float rot = 6.2831853f * hash2(i, 3);
		v3 P0 = add(P, mul(N, 1.2f * h));
		int clear = 0;
		for (int k = 0; k < nrays && clear < enough; k++) {
			/* spread evenly over the hemisphere, the ones nearest the normal first */
			float cz = 1.0f - (k + 0.5f) / nrays * 0.97f, sz = sqrtf(1.0f - cz * cz), ph = k * 2.39996323f + rot;
			v3 d = add(add(mul(t, sz * cosf(ph)), mul(b, sz * sinf(ph))), mul(N, cz));
			float tt = 0.5f * h; int hit = 0;
			for (int s = 0; s < 400; s++) {
				v3 p = add(P0, mul(d, tt));
				if (len(V(p.x, p.y - BOWL_CY, p.z)) > BOWL_RIN + 0.02f) break;
				float dd = gsample(&G, p);
				if (dd < 0.0004f) { hit = 1; break; }
				tt += fmaxf(dd, 0.6f * h);
			}
			if (!hit) clear++;
		}
		out[i] = (float)clear;
	}
}
