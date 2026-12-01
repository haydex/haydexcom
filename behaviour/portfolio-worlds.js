/*
	HAYDEX 3D portfolio: the places the camera visits.
	Orbits for the experience, a ring of frames for the work, constellations for the skills,
	a dotted globe for the journey and a signal pad for the contact chapter.
*/
import * as THREE from "three";
import { V3, clamp, lerp, damp, rad, prng, OUT, makeStars, glowTexture } from "./portfolio-stage.js";

const INK = 0x5266e6, INK_SOFT = 0x8ea2ff, GOLD = 0xf0c36a;

/* ---------- Experience: a dial of orbits around the sculpture ---------- */
/*
	The angle around the dial is time, from the first year to today. Each role has its own ring,
	the oldest on the inside, and its years are drawn as a bright arc that ends in a planet.
*/
export function makeOrbits(experience, now) {
	const group = new THREE.Group();
	group.rotation.set(rad(-8), 0, rad(6));
	const first = Math.min(...experience.map((e) => e.start)), span = Math.floor(now) + 1 - first;
	const gap = Math.min(0.74, 3.7 / Math.max(1, experience.length - 1));        // the dial keeps its size however many roles there are
	const A0 = rad(40), SWEEP = Math.PI * 2 * 0.92;
	const angle = (year) => A0 + (year - first) / span * SWEEP;
	const at = (r, a) => new V3(Math.sin(a) * r, 0, Math.cos(a) * r);
	const order = experience.map((_, i) => i).sort((a, b) => experience[a].start - experience[b].start || (experience[a].end ?? 9999) - (experience[b].end ?? 9999));
	const glow = glowTexture(), ball = new THREE.SphereGeometry(0.13, 24, 16);
	const items = [];
	let outer = 0;
	order.forEach((ei, ring) => {
		const e = experience[ei], r = 3.3 + ring * gap;
		outer = Math.max(outer, r);
		// from and to, where a role has them, are years with a fraction; plain years run to the end of the last one
		const a0 = angle(e.from ?? e.start), a1 = angle(e.to ?? (e.end == null ? now : e.end + 1));
		const loop = [];
		for (let i = 0; i < 256; i++) loop.push(at(r, i / 256 * Math.PI * 2));
		const ringLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(loop), new THREE.LineBasicMaterial({ color: INK_SOFT, transparent: true, opacity: 0.14, depthWrite: false }));
		const n = Math.max(6, Math.ceil((a1 - a0) / rad(2))), arcPts = [];
		for (let i = 0; i <= n; i++) arcPts.push(at(r, lerp(a0, a1, i / n)));
		const arc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), n * 2, 0.026, 6, false), new THREE.MeshBasicMaterial({ color: INK }));
		const planet = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: INK_SOFT }));
		planet.position.copy(at(r, a1));
		const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: INK_SOFT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
		halo.scale.setScalar(1.5);
		planet.add(halo);
		group.add(ringLine, arc, planet);
		items[ei] = { ringLine, arc, planet, halo, k: 0, world: new V3() };
	});
	// a tick every five years on the outside of the dial
	const ticks = [], tickPts = [];
	for (let y = Math.ceil(first / 5) * 5; y <= now; y += 5) {
		const a = angle(y);
		tickPts.push(at(outer + 0.22, a), at(outer + 0.48, a));
		ticks.push({ year: y, local: at(outer + 0.95, a), world: new V3() });
	}
	group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(tickPts), new THREE.LineBasicMaterial({ color: INK_SOFT, transparent: true, opacity: 0.5, depthWrite: false })));
	const cOn = new THREE.Color(GOLD), cOff = new THREE.Color(INK);
	return {
		group, items, ticks, outer,
		settle() {                                   // call once the group sits in the scene
			group.updateMatrixWorld(true);
			items.forEach((it) => it.planet.getWorldPosition(it.world));
			ticks.forEach((t) => t.world.copy(t.local).applyMatrix4(group.matrixWorld));
		},
		update(active, dt) {
			items.forEach((it, i) => {
				it.k = damp(it.k, i === active ? 1 : 0, 6, dt);
				it.arc.material.color.copy(cOff).lerp(cOn, it.k).multiplyScalar(0.9 + it.k * 1.3);
				it.planet.material.color.copy(cOff).lerp(cOn, it.k).multiplyScalar(1.3 + it.k * 1.2);
				it.planet.scale.setScalar(1 + it.k * 0.8);
				it.halo.material.color.copy(cOff).lerp(cOn, it.k);
				it.halo.material.opacity = 0.3 + 0.7 * it.k;
				it.ringLine.material.opacity = 0.1 + 0.22 * it.k;
			});
		}
	};
}

/* ---------- Work: a ring of frames ---------- */
function poster(item) {
	// a typographic stand-in for a project whose screenshot is missing
	const c = document.createElement("canvas");
	c.width = 1024; c.height = 640;
	const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 1024, 640);
	g.addColorStop(0, "#111a5c"); g.addColorStop(1, "#05060d");
	x.fillStyle = g; x.fillRect(0, 0, 1024, 640);
	x.fillStyle = "#f1ede4";
	x.font = "700 84px 'Bricolage Grotesque', 'Avenir Next', 'Segoe UI', sans-serif";
	const words = item.title.split(" "), lines = [];
	let line = "";
	words.forEach((w) => { const t = line ? line + " " + w : w; if (x.measureText(t).width > 880 && line) { lines.push(line); line = w; } else line = t; });
	lines.push(line);
	lines.forEach((l, i) => x.fillText(l, 72, 300 + i * 92 - (lines.length - 1) * 46));
	x.fillStyle = "#8ea2ff";
	x.font = "500 30px 'JetBrains Mono', ui-monospace, Menlo, monospace";
	x.fillText([item.org, item.year].filter(Boolean).join("  ·  ").toUpperCase(), 74, 560);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}

export function makeGallery(items, centre, { radius = 9.5, w = 4.6, h = 2.9, anisotropy = 8, resolve = (p) => p } = {}) {
	const group = new THREE.Group();
	group.position.copy(centre);
	const geo = new THREE.PlaneGeometry(w, h);
	const loader = new THREE.TextureLoader();
	const frames = items.map((item, k) => {
		const az = k / items.length * Math.PI * 2;
		const uniforms = {
			map: { value: null }, uFocus: { value: 0 }, uImg: { value: w / h }, uSize: { value: new THREE.Vector2(w, h) }, uReady: { value: 0 },
			uEdge: { value: new THREE.Color(INK_SOFT) }, uBack: { value: new THREE.Color(0x070a1a) }
		};
		const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
			uniforms, transparent: true, side: THREE.DoubleSide,
			vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
			fragmentShader: /* glsl */`
				uniform sampler2D map; uniform float uFocus, uImg, uReady; uniform vec2 uSize; uniform vec3 uEdge, uBack;
				varying vec2 vUv;
				float rbox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
				void main() {
					vec2 p = (vUv - .5) * uSize;
					float d = rbox(p, uSize * .5, .1), aa = fwidth(d);
					float inside = 1. - smoothstep(-aa, aa, d);
					if (inside < .01) discard;
					float fa = uSize.x / uSize.y;
					vec2 uv = vUv;
					if (uImg > fa) uv.x = (uv.x - .5) * fa / uImg + .5;            // a wider image is cropped at the sides
					else uv.y = 1. - (1. - uv.y) * uImg / fa;                      // a taller one keeps its top
					vec3 img = texture2D(map, uv).rgb;
					float l = dot(img, vec3(.2126, .7152, .0722));
					vec3 rest = mix(vec3(l) * vec3(.75, .85, 1.25), img, .25) * .22;   // at rest: dark, tinted with ink
					vec3 col = mix(uBack, mix(rest, img * .92, uFocus), uReady);
					float line = 1. - smoothstep(0., aa * 1.5 + .012, abs(d + .035));
					col += uEdge * line * (.10 + .9 * uFocus);
					if (!gl_FrontFacing) col = uBack + uEdge * line * .12;
					gl_FragColor = vec4(col, inside);
					${OUT}
				}`
		}));
		mesh.position.set(Math.sin(az) * radius, 0, Math.cos(az) * radius);
		mesh.rotation.y = az;
		group.add(mesh);
		return { item, az, mesh, uniforms, k: 0, loaded: false, world: new V3() };
	});
	const use = (f, tex) => {
		tex.anisotropy = anisotropy;
		f.uniforms.map.value = tex;
		f.uniforms.uImg.value = tex.image.width / tex.image.height;
		f.uniforms.uReady.value = 1;
	};
	return {
		group, frames, radius,
		settle() { group.updateMatrixWorld(true); frames.forEach((f) => f.mesh.getWorldPosition(f.world)); },
		load() {
			frames.forEach((f) => {
				if (f.loaded) return;
				f.loaded = true;
				loader.load(resolve(f.item.img), (tex) => { tex.colorSpace = THREE.SRGBColorSpace; use(f, tex); }, undefined, () => use(f, poster(f.item)));
			});
		},
		update(focus, dt) {
			frames.forEach((f, i) => {
				f.k = damp(f.k, clamp(1 - Math.abs(focus - i)), 7, dt);
				f.uniforms.uFocus.value = f.k;
				const r = radius + 0.7 * f.k;
				f.mesh.position.set(Math.sin(f.az) * r, 0, Math.cos(f.az) * r);
				f.mesh.scale.setScalar(1 + 0.08 * f.k);
			});
		}
	};
}

/* ---------- Skills: one constellation per group of tools ---------- */
export function makeConstellations(tools, hub, { dist = 30, W = 15, H = 8.2 } = {}) {
	const group = new THREE.Group();
	const r = prng(77), tiers = [0.36, -0.13, 0.13, -0.36];
	const sets = tools.map((g, gi) => {
		// a fan of constellations around the hub, which the camera sweeps from right to left
		const fan = Math.min(43, 180 / Math.max(1, tools.length - 1));
		const az = rad(((tools.length - 1) / 2 - gi) * fan + 0.5), el = rad([9, -5, 11, -3][gi % 4]);
		const dir = new V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
		const centre = hub.clone().addScaledVector(dir, dist);
		const right = new V3(-dir.z, 0, dir.x).normalize(), up = new V3().crossVectors(right, dir).normalize();
		const m = g.items.length, pos = [], sizes = [], tints = [], linePts = [];
		const stars = g.items.map((name, j) => {
			const x = (-0.5 + (j + 0.5) / m) * W + (r() - 0.5) * W / m * 0.5;
			const y = tiers[j % 4] * H + (r() - 0.5) * H * 0.1;
			const p = centre.clone().addScaledVector(right, x).addScaledVector(up, y).addScaledVector(dir, (r() - 0.5) * 3);
			pos.push(p.x, p.y, p.z);
			sizes.push(9 - 3.5 * j / m);
			tints.push(j % 5 === 0 ? 0.95 : 0.2 + 0.4 * r());
			return { name, pos: p, above: tiers[j % 4] > 0 };
		});
		for (let j = 0; j < m - 1; j++) linePts.push(stars[j].pos, stars[j + 1].pos);
		const points = makeStars({ positions: pos, sizes, tints, mode: 0, ref: dist, bright: 1.5 });
		points.material.uniforms.uStreak.value = 0;
		points.renderOrder = 1;
		const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(linePts), new THREE.LineBasicMaterial({ color: INK_SOFT, transparent: true, opacity: 0.1, depthWrite: false }));
		group.add(points, lines);
		return { title: g.group, centre, dir, stars, points, lines, k: 0 };
	});
	return {
		group, sets, hub,
		update(active, dt) {
			sets.forEach((s, i) => {
				s.k = damp(s.k, clamp(1 - Math.abs(active - i)), 5, dt);
				s.points.material.uniforms.uAlpha.value = 0.3 + 0.7 * s.k;
				s.lines.material.opacity = 0.06 + 0.4 * s.k;
			});
		}
	};
}

/* ---------- Journey: a dotted globe ---------- */
export function makeGlobe(places, landB64, centre, { R = 3, step = 1.25 } = {}) {
	const group = new THREE.Group();
	group.position.copy(centre);
	const spin = new THREE.Group();
	group.add(spin);

	// the land mask: run lengths of sea and land over a 720 x 360 grid, as LEB128 varints
	const W = 720, H = 360, mask = new Uint8Array(W * H);
	{
		const bin = atob(landB64);
		let i = 0, o = 0, land = 0;
		while (i < bin.length) {
			let v = 0, s = 0, x;
			do { x = bin.charCodeAt(i++); v |= (x & 127) << s; s += 7; } while (x > 127);
			if (land) mask.fill(1, o, o + v);
			o += v; land ^= 1;
		}
	}
	const isLand = (lat, lon) => mask[Math.min(H - 1, Math.floor((90 - lat) / 180 * H)) * W + Math.min(W - 1, Math.floor((lon + 180) / 360 * W))] === 1;
	const ll = (lat, lon, r = R) => { const a = rad(lat), b = rad(lon); return new V3(Math.cos(a) * Math.sin(b) * r, Math.sin(a) * r, Math.cos(a) * Math.cos(b) * r); };

	const unit = places.map((p) => ll(p.lat, p.lon, 1));
	const pts = [], hot = [];
	let row = 0;
	for (let lat = -88; lat <= 88; lat += step, row++) {
		const n = Math.max(1, Math.round(360 * Math.cos(rad(lat)) / step));
		for (let i = 0; i < n; i++) {
			const lon = -180 + (i + (row % 2 ? 0.5 : 0)) / n * 360;
			if (lon >= 180 || !isLand(lat, lon)) continue;
			const v = ll(lat, lon);
			pts.push(v.x, v.y, v.z);
			let h = 0;
			unit.forEach((u) => { h = Math.max(h, THREE.MathUtils.smoothstep(u.dot(v) / R, Math.cos(rad(5)), Math.cos(rad(1.2)))); });
			hot.push(h);
		}
	}
	const dotGeo = new THREE.BufferGeometry();
	dotGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
	dotGeo.setAttribute("aHot", new THREE.Float32BufferAttribute(hot, 1));
	const dots = new THREE.Points(dotGeo, new THREE.ShaderMaterial({
		transparent: true, depthWrite: false,
		uniforms: { uScale: { value: 1000 }, uK: { value: 1 }, uSize: { value: R * rad(step) * 0.62 }, uLand: { value: new THREE.Color(0xb9c4f2) }, uGold: { value: new THREE.Color(GOLD) } },
		vertexShader: /* glsl */`
			attribute float aHot; uniform float uScale, uSize, uK;
			varying float vFace, vHot;
			void main() {
				vec4 mv = modelViewMatrix * vec4(position, 1.);
				vFace = dot(normalize(normalMatrix * normalize(position)), normalize(-mv.xyz));
				vHot = aHot;
				gl_Position = projectionMatrix * mv;
				gl_PointSize = max(1.5, uSize * (1. + .5 * aHot) * uScale / -mv.z) * uK;
			}`,
		fragmentShader: /* glsl */`
			uniform vec3 uLand, uGold; varying float vFace, vHot;
			void main() {
				float a = smoothstep(.5, .34, length(gl_PointCoord - .5)) * smoothstep(-.02, .2, vFace);
				if (a < .01) discard;
				gl_FragColor = vec4(mix(uLand * (.34 + .5 * vFace), uGold * 1.25, vHot), a);
				${OUT}
			}`
	}));
	const shellVert = "varying vec3 vN, vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }";
	const ocean = new THREE.Mesh(new THREE.SphereGeometry(R * 0.992, 96, 48), new THREE.ShaderMaterial({
		uniforms: { uDeep: { value: new THREE.Color(0x04060f) }, uRim: { value: new THREE.Color(0x1c2fa8) } },
		vertexShader: shellVert,
		fragmentShader: `uniform vec3 uDeep, uRim; varying vec3 vN, vV; void main() { float f = pow(1. - max(dot(normalize(vN), normalize(vV)), 0.), 2.4); gl_FragColor = vec4(uDeep + uRim * f, 1.); ${OUT} }`
	}));
	const air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.18, 64, 32), new THREE.ShaderMaterial({
		transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
		uniforms: { uRim: { value: new THREE.Color(0x2b3fd6) } },
		vertexShader: shellVert,
		fragmentShader: `uniform vec3 uRim; varying vec3 vN, vV; void main() { float d = clamp(dot(-normalize(vN), normalize(vV)) / .53, 0., 1.); gl_FragColor = vec4(uRim * pow(d, 2.4) * .9, 1.); ${OUT} }`
	}));
	spin.add(ocean, dots);
	group.add(air);

	// the cities, and the flights between them
	const glow = glowTexture();
	const markers = places.map((p, i) => {
		const m = new THREE.Mesh(new THREE.SphereGeometry(R * 0.012, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(GOLD).multiplyScalar(1.6) }));
		m.position.copy(unit[i]).multiplyScalar(R * 1.006);
		const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: GOLD, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
		m.add(halo);
		spin.add(m);
		return { mesh: m, halo, k: 0, world: new V3(), normal: new V3(), place: p };
	});
	const arcs = [];
	for (let i = 0; i < places.length - 1; i++) {
		const a = unit[i], b = unit[i + 1], ang = a.angleTo(b), lift = clamp(ang * 0.42, 0.004, 0.5), pp = [];
		for (let k = 0; k <= 48; k++) {
			const t = k / 48, s = Math.sin(ang) || 1;
			const v = a.clone().multiplyScalar(Math.sin((1 - t) * ang) / s).addScaledVector(b, Math.sin(t * ang) / s).normalize();
			pp.push(v.multiplyScalar(R * (1.006 + lift * Math.sin(Math.PI * t))));
		}
		const uniforms = { uProg: { value: 0 }, uGold: { value: new THREE.Color(GOLD) } };
		const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pp), 96, Math.min(R * 0.006, ang * R * 0.2), 6, false), new THREE.ShaderMaterial({
			uniforms,
			vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
			fragmentShader: `uniform float uProg; uniform vec3 uGold; varying vec2 vUv; void main() { if (vUv.x > uProg) discard; float head = smoothstep(uProg - .14, uProg, vUv.x) * step(uProg, .995); gl_FragColor = vec4(uGold * (.8 + 2.4 * head), 1.); ${OUT} }`
		}));
		spin.add(mesh);
		arcs.push(uniforms);
	}
	const qs = places.map((p) => new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(p.lat - 14), rad(-p.lon), 0, "XYZ")));
	const q = new THREE.Quaternion();
	return {
		group, spin, markers, R,
		face(az) { group.rotation.y = az; },
		presence(k) { group.scale.setScalar(Math.max(k, 1e-4)); dots.material.uniforms.uK.value = k; },   // 0 folds the globe away, 1 is full size
		viewport(heightPx, fovDeg) { dots.material.uniforms.uScale.value = heightPx / (2 * Math.tan(rad(fovDeg) / 2)); },
		/* s runs from 0 at the first city to places.length - 1 at the last, fractions are the flight between two cities */
		update(s, time, dt) {
			const i = Math.min(places.length - 1, Math.floor(s)), f = s - i;
			q.copy(qs[i]);
			if (i < places.length - 1) q.slerp(qs[i + 1], f);
			spin.quaternion.copy(q);
			arcs.forEach((u, j) => { u.uProg.value = clamp(s - j); });
			const active = Math.round(s);
			group.updateMatrixWorld(true);
			markers.forEach((m, j) => {
				m.k = damp(m.k, j === active ? 1 : 0, 6, dt);
				const reached = clamp((s - j + 0.05) * 20);
				m.mesh.visible = reached > 0;
				m.halo.scale.setScalar(R * (0.07 + 0.16 * m.k * (1 + 0.25 * Math.sin(time * 3.2))));
				m.halo.material.opacity = (0.35 + 0.65 * m.k) * reached;
				m.mesh.getWorldPosition(m.world);
				m.normal.copy(m.world).sub(group.position).normalize();
			});
		}
	};
}

/* ---------- Contact: rings of signal spreading from the foot of the bowl ---------- */
export function makeSignal() {
	const uniforms = { uTime: { value: 0 }, uAlpha: { value: 0 }, uColor: { value: new THREE.Color(INK_SOFT) } };
	const mesh = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShaderMaterial({
		uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
		vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
		fragmentShader: /* glsl */`
			uniform float uTime, uAlpha; uniform vec3 uColor; varying vec2 vUv;
			void main() {
				float r = length(vUv - .5) * 2.;
				float rings = pow(.5 + .5 * sin(r * 44. - uTime * 1.6), 18.);
				float fade = smoothstep(1., .1, r) * smoothstep(.045, .09, r);
				gl_FragColor = vec4(uColor * rings * fade * uAlpha * .8, 1.);
				${OUT}
			}`
	}));
	mesh.rotation.x = -Math.PI / 2;
	mesh.position.y = -2.04;
	mesh.renderOrder = 1;
	return { mesh, uniforms };
}
