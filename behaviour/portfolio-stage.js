/*
	HAYDEX 3D portfolio: the stage.
	Helpers, the head model decoder, the studio light, the sculpture, the sky, the stars
	and the brush stroke that runs through every chapter. No page logic lives here.
*/
import * as THREE from "three";

export const V3 = THREE.Vector3;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export const damp = (cur, target, rate, dt) => target + (cur - target) * Math.exp(-rate * dt);
export const rad = THREE.MathUtils.degToRad;

/* A small seeded random generator, so every visitor sees the same sky. */
export function prng(seed) {
	let s = seed | 0;
	return () => {
		s = (s + 0x6D2B79F5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/* Appended to every custom fragment shader, so it reads the same with and without post-processing. */
export const OUT = "\n\t#include <tonemapping_fragment>\n\t#include <colorspace_fragment>\n";

const NOISE2 = /* glsl */`
	float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
	float n2(vec2 p) {
		vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
		return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y);
	}`;

/* ---------- Head model: the HXM1 container ---------- */
/*
	The head is stored as a gzip file of strip-ordered triangles. Indices count back from a running
	high-water mark and positions are 16-bit residuals from a parallelogram prediction, so the browser
	can unpack it with DecompressionStream and a few plain loops. tools/pack_head.py writes the format.
*/
function decodeHXM(b) {
	if (b[0] !== 72 || b[1] !== 88 || b[2] !== 77 || b[3] !== 49) throw new Error("Not a HXM1 model");
	const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
	const nv = dv.getUint32(4, true), nt = dv.getUint32(8, true);
	const lx = dv.getFloat32(12, true), ly = dv.getFloat32(16, true), lz = dv.getFloat32(20, true), q = dv.getFloat32(24, true);
	let ip = 36, pp = 36 + dv.getUint32(28, true);
	const P = new Int32Array(nv * 3), I = new Uint32Array(nt * 3);
	const varint = (at) => { let v = 0, s = 0, x; do { x = b[at++]; v |= (x & 127) << s; s += 7; } while (x > 127); return [v >>> 0, at]; };
	let hw = 0, p0 = -1, p1 = -1, p2 = -1;
	const tri = [0, 0, 0];
	for (let t = 0; t < nt; t++) {
		for (let k = 0; k < 3; k++) {
			let code; [code, ip] = varint(ip);
			if (code !== 0) { tri[k] = hw - code; continue; }
			let ax = 0, ay = 0, az = 0;
			const a = tri[0], c = tri[1];
			const inPrev = (v) => v === p0 || v === p1 || v === p2;
			if (k === 2 && p0 >= 0 && a !== c && inPrev(a) && inPrev(c)) {
				// the new corner completes a parallelogram with the triangle before it
				let o = -1, n = 0;
				if (p0 !== a && p0 !== c) { o = p0; n++; }
				if (p1 !== a && p1 !== c) { o = p1; n++; }
				if (p2 !== a && p2 !== c) { o = p2; n++; }
				if (n === 1) { ax = P[a * 3] + P[c * 3] - P[o * 3]; ay = P[a * 3 + 1] + P[c * 3 + 1] - P[o * 3 + 1]; az = P[a * 3 + 2] + P[c * 3 + 2] - P[o * 3 + 2]; }
				else { ax = P[c * 3]; ay = P[c * 3 + 1]; az = P[c * 3 + 2]; }
			} else if (k > 0) {
				const j = tri[k - 1]; ax = P[j * 3]; ay = P[j * 3 + 1]; az = P[j * 3 + 2];
			} else if (hw > 0) {
				const j = hw - 1; ax = P[j * 3]; ay = P[j * 3 + 1]; az = P[j * 3 + 2];
			}
			let z;
			[z, pp] = varint(pp); P[hw * 3] = ax + ((z >>> 1) ^ -(z & 1));
			[z, pp] = varint(pp); P[hw * 3 + 1] = ay + ((z >>> 1) ^ -(z & 1));
			[z, pp] = varint(pp); P[hw * 3 + 2] = az + ((z >>> 1) ^ -(z & 1));
			tri[k] = hw++;
		}
		I[t * 3] = tri[0]; I[t * 3 + 1] = tri[1]; I[t * 3 + 2] = tri[2];
		p0 = tri[0]; p1 = tri[1]; p2 = tri[2];
	}
	const pos = new Float32Array(nv * 3);
	for (let i = 0; i < nv; i++) { pos[i * 3] = lx + P[i * 3] * q; pos[i * 3 + 1] = ly + P[i * 3 + 1] * q; pos[i * 3 + 2] = lz + P[i * 3 + 2] * q; }
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
	g.setIndex(new THREE.BufferAttribute(I, 1));
	g.computeVertexNormals();
	return g;
}

/* Loads the head from an embedded base64 block when the page carries one, otherwise from a URL. */
export async function loadHead(url, embeddedId) {
	let bytes;
	const emb = embeddedId && document.getElementById(embeddedId);
	if (emb) {
		const bin = atob(emb.textContent.replace(/\s+/g, ""));
		bytes = new Uint8Array(bin.length);
		for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
	} else {
		const res = await fetch(url);
		if (!res.ok) throw new Error("Head model: HTTP " + res.status);
		bytes = new Uint8Array(await res.arrayBuffer());
	}
	if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
		const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
		bytes = new Uint8Array(await new Response(stream).arrayBuffer());
	}
	return decodeHXM(bytes);
}

/* ---------- Studio light for reflections: a float equirectangular map of soft boxes ---------- */
export function studioEnv(W = 1024) {
	const H = W / 2, data = new Float32Array(W * H * 4);
	const boxes = [
		// centre longitude, centre latitude, width, height (degrees), r, g, b
		[0, 64, 64, 18, 5.2, 5.0, 4.7],
		[-95, 8, 10, 52, 2.8, 3.2, 4.2],
		[95, 5, 10, 52, 4.2, 3.5, 2.8],
		[180, 0, 80, 4, 1.0, 1.2, 2.4],
		[35, 18, 20, 20, 1.3, 1.3, 1.3]
	];
	for (let j = 0; j < H; j++) {
		const lat = 90 - (j + 0.5) / H * 180;
		for (let i = 0; i < W; i++) {
			const lon = (i + 0.5) / W * 360 - 180, k = (j * W + i) * 4;
			const g = 0.012 + 0.03 * Math.max(0, lat / 90);
			let r = g * 0.9, gg = g * 0.95, b = g * 1.3;
			for (const [cl, ca, w, h, br, bg, bb] of boxes) {
				const dl = Math.abs(((lon - cl + 540) % 360) - 180), da = Math.abs(lat - ca);
				const ex = Math.max(0, dl - w / 2), ey = Math.max(0, da - h / 2);
				const f = Math.exp(-(ex * ex + ey * ey) / 34);                // soft edges: the boxes read as glows in the glass, not as windows
				r += br * f; gg += bg * f; b += bb * f;
			}
			data[k] = r; data[k + 1] = gg; data[k + 2] = b; data[k + 3] = 1;
		}
	}
	const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
	t.mapping = THREE.EquirectangularReflectionMapping;
	t.magFilter = t.minFilter = THREE.LinearFilter;
	t.needsUpdate = true;
	return t;
}

/* ---------- The sculpture: a glass bowl, the head, the cup of ink and the brush ---------- */
const S = 0.0021442495126705653, CX = 888, CY = 1026;          // logo pixels to scene units
const P2 = (x, y) => new THREE.Vector2((x - CX) * S, -(y - CY) * S);
const V2 = (x, y) => new THREE.Vector2(x, y);
const BOWL_Y = -0.25, BOWL_R = 1.74, BOWL_T = 0.05, OPEN = rad(43), FLOOR_Y = -2.02;
const CUP_Z = -0.07, SHIFT_X = -(930 - CX) * S;
/* Where the hair of the brush ends. The ink stroke starts here. */
export const BRUSH_TIP = new V3((1456 - CX) * S + SHIFT_X, -(84 - CY) * S, 0.16 + CUP_Z);

function bowlGeometry(seg) {
	const pts = [], foot = 0.6, Rin = BOWL_R - BOWL_T, N = Math.round(seg * 0.45);
	pts.push(V2(0, FLOOR_Y), V2(foot - 0.04, FLOOR_Y), V2(foot, FLOOR_Y + 0.02), V2(foot + 0.01, FLOOR_Y + 0.09));
	const a0 = Math.asin((foot + 0.03) / BOWL_R), a1 = Math.PI - OPEN;
	for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N; pts.push(V2(Math.sin(a) * BOWL_R, BOWL_Y - Math.cos(a) * BOWL_R)); }
	const u = V2(Math.sin(OPEN), Math.cos(OPEN)), t = V2(-Math.cos(OPEN), Math.sin(OPEN)), Rm = BOWL_R - BOWL_T / 2, lip = 0.06;
	const c = V2(u.x * Rm + t.x * 0.03, BOWL_Y + u.y * Rm + t.y * 0.03);
	for (let k = 0; k <= 16; k++) { const f = rad(-55 + 290 * k / 16); pts.push(V2(c.x + lip * (Math.cos(f) * u.x + Math.sin(f) * t.x), c.y + lip * (Math.cos(f) * u.y + Math.sin(f) * t.y))); }
	for (let i = N; i >= 0; i--) { const a = a1 * i / N; pts.push(V2(Math.sin(a) * Rin, BOWL_Y - Math.cos(a) * Rin)); }
	pts[pts.length - 1].x = 0;
	const g = new THREE.LatheGeometry(pts, seg);
	g.computeVertexNormals();
	return g;
}

function cupGeometry(seg) {
	const outer = [[0, 1004], [100, 1001], [200, 988], [282, 962], [338, 925], [375, 870], [394, 800], [398, 730], [404, 696], [434, 670], [462, 642], [471, 608], [462, 580], [440, 568]];
	const inner = [[418, 574], [404, 598], [390, 650], [376, 730], [366, 800], [346, 862], [300, 912], [220, 942], [110, 955], [0, 958]];
	const raw = outer.concat(inner).map(([r, y]) => V2(r * S, -(y - CY) * S));
	const pts = new THREE.SplineCurve(raw).getSpacedPoints(Math.round(seg * 0.8));
	pts[0].x = 0; pts[pts.length - 1].x = 0;
	const g = new THREE.LatheGeometry(pts, seg);
	g.computeVertexNormals();
	return g;
}

function brushParts(detail) {
	const grp = new THREE.Group();
	const top = P2(1137, 452), bottom = P2(1040, 938);
	const dir = new V3(top.x - bottom.x, top.y - bottom.y, 0).normalize();
	const len = top.distanceTo(bottom);
	const profile = [V2(0, 0)];
	for (let i = 0; i <= 32; i++) { const t = i / 32; profile.push(V2((24 + 9 * Math.sin(Math.PI * Math.min(1, t * 1.15)) - 2 * t) * S, t * len)); }
	const handle = new THREE.Mesh(new THREE.LatheGeometry(profile, 48));
	const fl = 120 * S;
	const ferrule = new THREE.Mesh(new THREE.LatheGeometry([
		V2(20 * S, -4 * S), V2(27 * S, 0), V2(28 * S, fl * 0.10), V2(26 * S, fl * 0.13), V2(26 * S, fl * 0.27), V2(28 * S, fl * 0.30),
		V2(28 * S, fl * 0.36), V2(26.5 * S, fl * 0.39), V2(30 * S, fl * 0.8), V2(36 * S, fl), V2(33 * S, fl + 4 * S), V2(28 * S, fl + 2 * S)
	], 64));
	ferrule.position.y = len - fl * 0.5;
	const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir);
	[handle, ferrule].forEach((m) => { m.quaternion.copy(q); m.position.applyQuaternion(q); m.position.add(new V3(bottom.x, bottom.y, 0)); grp.add(m); });

	// the tuft: rings of hair swept along the curve of the logo's brush tip, with real grooves between the hairs
	const spinePx = [[1137, 452], [1149, 392], [1166, 345], [1200, 290], [1262, 232], [1345, 178], [1418, 128], [1456, 84]];
	const spine = new THREE.CatmullRomCurve3(spinePx.map(([x, y], i) => { const p = P2(x, y), t = i / (spinePx.length - 1); return new V3(p.x, p.y, 0.16 * t * t); }), false, "centripetal");
	const L = 88, Rn = 160, LOBES = 32;              // finer hairs than this only sparkle at the size the brush is seen here
	const fr = spine.computeFrenetFrames(L, false);
	const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
	const pos = new Float32Array((L + 1) * Rn * 3), idx = [];
	for (let i = 0; i <= L; i++) {
		const t = i / L, c = spine.getPointAt(t);
		const body = 34 * Math.pow(1 - t, 1.6) + 62 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 1.1) * (1 - 0.25 * t);
		for (let j = 0; j < Rn; j++) {
			const a = j / Rn * Math.PI * 2, lobe = a * LOBES / (Math.PI * 2) + 1.2 * t;
			const k = Math.floor(lobe), f = lobe - k;
			const hair = Math.abs(Math.sin(Math.PI * f)) * (0.5 + 0.5 * hash(k)) + 0.25 * Math.abs(Math.sin(Math.PI * 3 * f)) * hash(k + 31);
			const r = body * S * (1 + 0.06 * Math.min(1, t * 10) * (hair - 0.5)) * (1 + 0.03 * Math.sin(a * 3 + t * 5));
			const n = fr.normals[i], b = fr.binormals[i], o = (i * Rn + j) * 3;
			pos[o] = c.x + r * (Math.cos(a) * n.x + Math.sin(a) * b.x);
			pos[o + 1] = c.y + r * (Math.cos(a) * n.y + Math.sin(a) * b.y);
			pos[o + 2] = c.z + r * (Math.cos(a) * n.z + Math.sin(a) * b.z);
		}
	}
	for (let i = 0; i < L; i++) for (let j = 0; j < Rn; j++) {
		const a = i * Rn + j, b = i * Rn + (j + 1) % Rn, c2 = a + Rn, d = b + Rn;
		idx.push(a, b, c2, b, d, c2);
	}
	const tg = new THREE.BufferGeometry();
	tg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
	tg.setIndex(idx);
	tg.computeVertexNormals();
	const tuft = new THREE.Mesh(tg);
	grp.add(tuft);
	grp.position.set(SHIFT_X, 0, CUP_Z);
	return { grp, handle, ferrule, tuft };
}

export function buildSculpture(headGeometry, detail = 1, env = null) {
	const group = new THREE.Group();
	// Every material takes the studio map itself, so each can reflect it at its own strength.
	const PM = (o, reflect = 1) => new THREE.MeshPhysicalMaterial(Object.assign({ envMap: env, envMapIntensity: reflect }, o));
	const gold = () => PM({ color: 0xf0c36a, metalness: 1, roughness: 0.16 }, 1.05);
	const seg = detail > 0.8 ? 128 : 88;

	const head = new THREE.Mesh(headGeometry, PM({ color: 0xe9e4da, roughness: 0.46, clearcoat: 0.3, clearcoatRoughness: 0.32, sheen: 0.2, sheenColor: new THREE.Color(0xffffff) }, 0.42));
	const cup = new THREE.Mesh(cupGeometry(seg), gold());
	cup.position.z = CUP_Z;
	const ink = new THREE.Mesh(new THREE.CircleGeometry(382 * S, 96), PM({ color: 0x0b1560, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 }));
	ink.rotation.x = -Math.PI / 2;
	ink.position.set(0, -(712 - CY) * S, CUP_Z);
	const br = brushParts(detail);
	br.handle.material = PM({ color: 0x0f1020, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03 }, 0.8);
	br.ferrule.material = gold();
	br.tuft.material = PM({ color: 0x2a1d14, roughness: 0.45, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xb08a62) }, 0.7);
	[head, cup, ink, br.handle, br.ferrule, br.tuft].forEach((m) => { m.castShadow = true; m.receiveShadow = true; });

	/*
		The bowl is a clear shell: it adds its reflections on top of what is inside and darkens nothing.
		The reflections are held back where the glass faces the camera and left at full strength toward
		the rim, so the face stays readable and the bowl still has an edge.
	*/
	const shell = PM({ color: 0x000000, metalness: 0, roughness: 0.03, ior: 1.5, transparent: true, opacity: 0.05, premultipliedAlpha: true, side: THREE.FrontSide, depthWrite: false }, 0.85);
	shell.onBeforeCompile = (sh) => {
		sh.fragmentShader = sh.fragmentShader
			.replace("#include <premultiplied_alpha_fragment>", "")
			.replace("#include <opaque_fragment>", "float rimK = 1. - abs(dot(normalize(normal), normalize(vViewPosition)));\n\toutgoingLight = min(outgoingLight * mix(.16, 1., smoothstep(.3, .85, rimK)), vec3(3.));\n\t#include <opaque_fragment>");
	};
	shell.customProgramCacheKey = () => "bowl-shell-2";
	const bowl = new THREE.Mesh(bowlGeometry(seg), shell);
	bowl.renderOrder = 10;

	group.add(head, cup, ink, br.grp, bowl);

	const target = new V3(0, -0.1, 0);
	const lights = [
		{ color: 0xfff1dc, intensity: 290, pos: [-6.4, 4.4, 6.4], angle: 0.42 },     // key: warm, front left
		{ color: 0x9fb4ff, intensity: 360, pos: [6.5, 4.5, -5.5], angle: 0.5 },      // rim: cool, behind right
		{ color: 0xffd3b5, intensity: 34, pos: [6.5, 0.6, 6], angle: 0.6 }           // fill
	].map((L) => {
		const s = new THREE.SpotLight(L.color, L.intensity, 0, L.angle, 0.65, 2);
		s.position.fromArray(L.pos);
		s.target.position.copy(target);
		s.castShadow = true;
		s.shadow.mapSize.set(detail > 0.8 ? 2048 : 1024, detail > 0.8 ? 2048 : 1024);
		s.shadow.camera.near = 2; s.shadow.camera.far = 30;
		s.shadow.bias = -0.0002; s.shadow.normalBias = 0.03;
		group.add(s, s.target);
		return s;
	});
	return { group, head, bowl, lights };
}

/* ---------- The sky: an ink wash baked once into a texture ---------- */
export function makeSky(renderer, width = 2048) {
	const rt = new THREE.WebGLRenderTarget(width, width / 2, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
	const bake = new THREE.ShaderMaterial({
		depthTest: false, depthWrite: false,
		vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
		fragmentShader: /* glsl */`
			precision highp float;
			varying vec2 vUv;
			float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
			float noise(vec3 x) {
				vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
				return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
					mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
			}
			float fbm(vec3 p) { float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * noise(p); p = p * 2.03 + vec3(11.3, 7.7, 3.1); a *= .5; } return s; }
			void main() {
				float phi = vUv.x * 6.28318530718, theta = (1. - vUv.y) * 3.14159265359;
				vec3 d = vec3(-cos(phi) * sin(theta), cos(theta), sin(phi) * sin(theta));
				vec3 p = d * 1.55 + vec3(3.1, 1.7, 9.2);
				vec3 w = vec3(fbm(p + 1.7), fbm(p + vec3(5.2, 1.3, 8.4)), fbm(p + vec3(2.8, 9.1, 4.4)));
				float n = fbm(p + 2.4 * w);                                   // ink dropped in water: a warped cloud
				float fil = 1. - abs(2. * fbm(p * 2.1 + 3.2 * w) - 1.);       // thin filaments
				float cloud = smoothstep(.40, .80, n);
				float band = exp(-pow(dot(d, normalize(vec3(.22, .92, .32))) * 2.0, 2.));   // a broad tilted river of it
				vec3 col = vec3(.0030, .0042, .0105);
				col += vec3(.010, .022, .150) * cloud * (.18 + .82 * band);
				col += vec3(.060, .110, .520) * cloud * pow(fil, 4.) * (.10 + .55 * band);
				col += vec3(.020, .010, .050) * smoothstep(.45, .9, fbm(p * .8 + 20.)) * .5;
				float g = smoothstep(.58, .92, fbm(p * 1.25 + vec3(40., 3., 11.))) * band;
				col += vec3(.42, .26, .07) * g * .045;                         // a little gold dust
				gl_FragColor = vec4(col, 1.);
			}`
	});
	const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bake);
	quad.frustumCulled = false;
	const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
	const prev = renderer.getRenderTarget();
	renderer.setRenderTarget(rt);
	renderer.render(quad, cam);
	renderer.setRenderTarget(prev);
	bake.dispose(); quad.geometry.dispose();
	const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.MeshBasicMaterial({ map: rt.texture, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false }));
	sky.renderOrder = -100;
	sky.frustumCulled = false;
	return sky;
}

/* ---------- Stars and dust: instanced quads that stretch into streaks when the camera moves ---------- */
/*
	mode 0: fixed in the world (constellations)
	mode 1: fixed to the sky, so they only turn with the camera
	mode 2: dust that wraps around the camera in a box, so it never runs out on a long flight
*/
export function makeStars({ positions, sizes, tints, mode = 1, box = 0, ref = 0, bright = 1 }) {
	const n = positions.length / 3;
	const g = new THREE.InstancedBufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
	g.setIndex([0, 1, 2, 0, 2, 3]);
	const data = new Float32Array(n * 4), r = prng(n * 7 + mode);
	for (let i = 0; i < n; i++) { data[i * 4] = sizes[i]; data[i * 4 + 1] = tints ? tints[i] : r(); data[i * 4 + 2] = r(); data[i * 4 + 3] = 0.55 + 0.45 * r(); }
	g.setAttribute("iPos", new THREE.InstancedBufferAttribute(new Float32Array(positions), 3));
	g.setAttribute("iData", new THREE.InstancedBufferAttribute(data, 4));
	g.instanceCount = n;
	const m = new THREE.ShaderMaterial({
		transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
		uniforms: {
			uPrevVP: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uPx: { value: 1 },
			uCam: { value: new V3() }, uPrevCam: { value: new V3() }, uBox: { value: box }, uMode: { value: mode }, uRef: { value: ref },
			uStreak: { value: 1 }, uAlpha: { value: 1 }, uBright: { value: bright }
		},
		vertexShader: /* glsl */`
			uniform mat4 uPrevVP; uniform vec2 uRes; uniform float uTime, uPx, uBox, uMode, uRef, uStreak;
			uniform vec3 uCam, uPrevCam;
			attribute vec3 iPos; attribute vec4 iData;
			varying vec2 vUv; varying float vLen, vA, vTint;
			void main() {
				vec3 wp = iPos, wq = iPos;
				if (uMode > 1.5) { wp = uCam + mod(iPos - uCam + .5 * uBox, uBox) - .5 * uBox; wq = wp; }
				else if (uMode > .5) { wp = uCam + iPos; wq = uPrevCam + iPos; }
				else { wp = (modelMatrix * vec4(iPos, 1.)).xyz; wq = wp; }
				vec4 c = projectionMatrix * viewMatrix * vec4(wp, 1.);
				vec4 p = uPrevVP * vec4(wq, 1.);
				float dist = distance(wp, uCam);
				float size = iData.x * uPx * (uRef > 0. ? clamp(uRef / dist, .15, 4.) : 1.);
				vec2 cn = c.xy / max(c.w, 1e-4), pn = p.w > 1e-3 ? p.xy / p.w : cn;
				vec2 mv = (cn - pn) * .5 * uRes * uStreak;                      // travel since the last frame, in pixels
				float len = min(length(mv), 260. * uPx);
				vec2 dir = len > .75 ? normalize(mv) : vec2(1., 0.);
				len = len > .75 ? len : 0.;
				float along = size + len * .5;
				vec2 px = cn * .5 * uRes - dir * len * .5 + dir * position.x * along + vec2(-dir.y, dir.x) * position.y * size;
				gl_Position = vec4(px / (.5 * uRes) * c.w, c.z, c.w);
				vUv = vec2(position.x * along / size, position.y);
				vLen = len * .5 / size;
				float fade = 1.;
				if (uMode > 1.5) fade = (1. - smoothstep(.32 * uBox, .5 * uBox, dist)) * smoothstep(.6, 3., dist);
				float tw = .78 + .22 * sin(uTime * (.6 + 2.2 * iData.z) + iData.z * 50.);
				vA = iData.w * tw * fade / (1. + vLen * .55);
				vTint = iData.y;
			}`,
		fragmentShader: /* glsl */`
			uniform float uAlpha, uBright;
			varying vec2 vUv; varying float vLen, vA, vTint;
			void main() {
				float dx = max(abs(vUv.x) - vLen, 0.);
				float d = length(vec2(dx, vUv.y));
				float a = smoothstep(1., 0., d);
				a = a * a * (.35 + .65 * a);                                   // a soft halo with a bright core
				vec3 cool = vec3(.62, .72, 1.), warm = vec3(1., .86, .66), white = vec3(1.);
				vec3 col = vTint < .62 ? mix(cool, white, vTint / .62) : mix(white, warm, (vTint - .62) / .38);
				gl_FragColor = vec4(col * a * vA * uAlpha * uBright, 1.);
				${OUT}
			}`
	});
	const mesh = new THREE.Mesh(g, m);
	mesh.frustumCulled = false;
	mesh.renderOrder = -50;
	return mesh;
}

/* The far stars and the near dust. */
export function makeStarfield(count, dustCount) {
	const r = prng(2026);
	const far = new Float32Array(count * 3), fs = new Float32Array(count);
	for (let i = 0; i < count; i++) {
		const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), R = 600;
		far[i * 3] = Math.cos(a) * s * R; far[i * 3 + 1] = u * R; far[i * 3 + 2] = Math.sin(a) * s * R;
		const m = r();
		fs[i] = 0.8 + 2.6 * m * m * m + (r() > 0.985 ? 2.2 : 0);            // mostly faint, a few bright ones
	}
	const box = 90, dust = new Float32Array(dustCount * 3), ds = new Float32Array(dustCount);
	for (let i = 0; i < dustCount; i++) {
		dust[i * 3] = (r() - 0.5) * box; dust[i * 3 + 1] = (r() - 0.5) * box; dust[i * 3 + 2] = (r() - 0.5) * box;
		ds[i] = 1.1 + 1.6 * r();
	}
	return {
		far: makeStars({ positions: far, sizes: fs, mode: 1 }),
		dust: makeStars({ positions: dust, sizes: ds, mode: 2, box, ref: 14, bright: 0.55 })
	};
}

/* ---------- The brush stroke: one ribbon of ink through every chapter ---------- */
/*
	stops: [{ p: Vector3, w: width, tw: twist in turns per unit length }]. Returns the mesh, the arc-length
	fraction of every stop (so the page can say "painted as far as stop 12") and a point sampler.
*/
export function makeRibbon(stops, segPerUnit = 9) {
	const curve = new THREE.CatmullRomCurve3(stops.map((s) => s.p), false, "centripetal");
	const nSeg = stops.length - 1, FINE = nSeg * 40;
	const tmp = new V3(), last = new V3();
	const cum = new Float32Array(FINE + 1);
	curve.getPoint(0, last);
	for (let i = 1; i <= FINE; i++) { curve.getPoint(i / FINE, tmp); cum[i] = cum[i - 1] + tmp.distanceTo(last); last.copy(tmp); }
	const total = cum[FINE];
	const N = Math.min(9000, Math.round(total * segPerUnit));
	const tAt = (s) => {                                           // arc length to curve parameter
		let lo = 0, hi = FINE;
		while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] < s) lo = mid; else hi = mid; }
		const f = (s - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]);
		return (lo + f) / FINE;
	};
	const pos = new Float32Array((N + 1) * 6), nor = new Float32Array((N + 1) * 6), aU = new Float32Array((N + 1) * 2), aV = new Float32Array((N + 1) * 2);
	const centres = new Float32Array((N + 1) * 3);
	const T = new V3(), T0 = new V3(), Nn = new V3(), B = new V3(), q = new THREE.Quaternion(), c = new V3(), flat = new V3();
	let twist = 0;
	for (let i = 0; i <= N; i++) {
		const s = total * i / N, t = tAt(s);
		curve.getPoint(t, c); curve.getTangent(t, T).normalize();
		if (i === 0) { Nn.set(0, 0, 1).cross(T); if (Nn.lengthSq() < 1e-4) Nn.set(1, 0, 0); Nn.normalize(); }
		else { q.setFromUnitVectors(T0, T); Nn.applyQuaternion(q); Nn.addScaledVector(T, -Nn.dot(T)).normalize(); }   // parallel transport
		T0.copy(T);
		const k = Math.min(nSeg - 1e-6, t * nSeg), a = Math.floor(k), f = k - a;
		const w = lerp(stops[a].w, stops[a + 1].w, f), tw = lerp(stops[a].tw, stops[a + 1].tw, f), lay = lerp(stops[a].lay || 0, stops[a + 1].lay || 0, f);
		twist += tw * (total / N) * Math.PI * 2;
		const nn = Nn.clone().applyAxisAngle(T, twist);
		if (lay > 0) {                                                 // lie flat, like paint on a floor
			flat.set(T.z, 0, -T.x);
			if (flat.lengthSq() > 1e-6) {
				flat.normalize();
				let ang = Math.atan2(tmp.crossVectors(nn, flat).dot(T), nn.dot(flat));
				if (ang > Math.PI / 2) ang -= Math.PI; else if (ang < -Math.PI / 2) ang += Math.PI;
				nn.applyAxisAngle(T, ang * ease(lay));
			}
		}
		B.crossVectors(T, nn).normalize();
		for (let e = 0; e < 2; e++) {
			const sgn = e ? 1 : -1, o = (i * 2 + e) * 3;
			pos[o] = c.x + nn.x * w * 0.5 * sgn; pos[o + 1] = c.y + nn.y * w * 0.5 * sgn; pos[o + 2] = c.z + nn.z * w * 0.5 * sgn;
			nor[o] = B.x; nor[o + 1] = B.y; nor[o + 2] = B.z;
			aU[i * 2 + e] = i / N; aV[i * 2 + e] = sgn;
		}
		centres[i * 3] = c.x; centres[i * 3 + 1] = c.y; centres[i * 3 + 2] = c.z;
	}
	const idx = new Uint32Array(N * 6);
	for (let i = 0; i < N; i++) { const a = i * 2; idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6); }
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
	g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
	g.setAttribute("aU", new THREE.BufferAttribute(aU, 1));
	g.setAttribute("aV", new THREE.BufferAttribute(aV, 1));
	g.setIndex(new THREE.BufferAttribute(idx, 1));
	const m = new THREE.ShaderMaterial({
		transparent: true, depthWrite: false, side: THREE.DoubleSide,
		uniforms: {
			uHead: { value: 0 }, uLen: { value: total }, uTime: { value: 0 }, uAlpha: { value: 1 },
			uDeep: { value: new THREE.Color(0x0e1a8a) }, uInk: { value: new THREE.Color(0x2b3fd6) }, uHi: { value: new THREE.Color(0x8ea2ff) }
		},
		vertexShader: /* glsl */`
			attribute float aU, aV;
			varying float vU, vV; varying vec3 vN, vW;
			void main() {
				vU = aU; vV = aV;
				vec4 w = modelMatrix * vec4(position, 1.);
				vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
				gl_Position = projectionMatrix * viewMatrix * w;
			}`,
		fragmentShader: /* glsl */`
			uniform float uHead, uLen, uTime, uAlpha; uniform vec3 uDeep, uInk, uHi;
			varying float vU, vV; varying vec3 vN, vW;
			${NOISE2}
			void main() {
				float back = (uHead - vU) * uLen;                              // how far behind the wet tip, in scene units
				if (back < 0.) discard;
				float s = vU * uLen, edge = 1. - abs(vV);
				float load = .5 + .5 * n2(vec2(s * .085, 3.7));                // how much ink the brush carries here
				float hairs = n2(vec2(s * .3, vV * 8. + 2.)) * .5 + n2(vec2(s * 1.1, vV * 23.)) * .3 + n2(vec2(s * .06, vV * 3. + 9.)) * .2;   // bristle streaks along the stroke
				float body = smoothstep(.02, .4, edge * (.6 + .8 * load) + (hairs - .5) * (.95 - .5 * load));   // the edges fray where the brush runs dry
				float gaps = smoothstep(.27, .5, hairs + load * .32 + edge * .2);                              // dry-brush gaps
				float tip = smoothstep(0., 1.1, back + edge * .7);             // a rounded leading edge
				float a = body * mix(.1, .96, gaps) * tip;
				vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.);
				vec3 v = normalize(cameraPosition - vW);
				float facing = abs(dot(n, v));
				float spec = pow(max(dot(n, normalize(v + normalize(vec3(-.45, .75, .5)))), 0.), 28.);
				float wet = exp(-back * .3);                                   // fresh ink still shines
				vec3 col = mix(uDeep, uInk, smoothstep(.22, .8, hairs)) * (.66 + .5 * (1. - facing));
				col += uHi * (spec * .32 + wet * (.75 + .5 * hairs) + .05 * sin(s * 1.7 - uTime * 1.4) * hairs);
				gl_FragColor = vec4(col, a * uAlpha);
				${OUT}
			}`
	});
	const mesh = new THREE.Mesh(g, m);
	mesh.frustumCulled = false;
	mesh.renderOrder = 2;
	// arc-length fraction at every stop
	const at = stops.map((_, i) => cum[Math.round(i / nSeg * FINE)] / total);
	const pointAt = (u, out) => {
		const x = clamp(u) * N, i = Math.min(N - 1, Math.floor(x)), f = x - i;
		return out.set(lerp(centres[i * 3], centres[i * 3 + 3], f), lerp(centres[i * 3 + 1], centres[i * 3 + 4], f), lerp(centres[i * 3 + 2], centres[i * 3 + 5], f));
	};
	return { mesh, at, total, pointAt, uniforms: m.uniforms };
}

/* A soft round glow, for planets and markers. */
export function glowTexture(size = 128) {
	const c = document.createElement("canvas");
	c.width = c.height = size;
	const x = c.getContext("2d"), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
	g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.18, "rgba(255,255,255,.55)"); g.addColorStop(0.45, "rgba(255,255,255,.14)"); g.addColorStop(1, "rgba(255,255,255,0)");
	x.fillStyle = g; x.fillRect(0, 0, size, size);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}
