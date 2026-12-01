/*
	HAYDEX 3D portfolio: the director.
	Starts the stage, builds the places, turns the scroll position into a camera path, and keeps
	the HTML chapters, the floating labels and the 3D scene in step with each other.
	If anything here fails, the page drops back to plain readable HTML.
*/
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { V3, clamp, lerp, ease, damp, rad, loadHead, studioEnv, buildSculpture, makeSky, makeStarfield, makeRibbon, BRUSH_TIP } from "./portfolio-stage.js";
import { makeOrbits, makeGallery, makeConstellations, makeGlobe, makeSignal } from "./portfolio-worlds.js";
import { LAND } from "./portfolio-land.js";

const D = window.HAYDEX, PAGE = window.HAYDEX_PAGE;
const root = document.documentElement, canvas = document.getElementById("space");
const FOV = 32;
const HOLD = 0.55;                       // the share of each step the camera rests before it moves on
const HOME = new V3(0, 0, 0), GAL = new V3(44, 5, -36), HUB = new V3(26, 34, -96), EARTH = new V3(-30, 6, -70), AZ_EARTH = 18;
const deg = (r) => r * 180 / Math.PI;
const ramp = (y, a, b) => ease(clamp((y - a) / (b - a)));
const heading = (v) => deg(Math.atan2(v.x, v.z));

start().catch((err) => {
	console.warn("The 3D stage did not start, so the plain page stays.", err);
	root.classList.remove("is-live", "has-gl");
});

async function start() {
	if (!D || !PAGE || !canvas) throw new Error("page data missing");
	const params = new URLSearchParams(location.search), q = params.get("q");
	const finish = params.get("look") || canvas.dataset.look || "lion";         // the finish of the sculpture: "lion" (living) or "porcelain"
	const coarse = matchMedia("(pointer: coarse)").matches, calm = PAGE.calm;
	const lite = q ? q === "low" : coarse || Math.min(screen.width, screen.height) < 700 || (navigator.hardwareConcurrency || 8) < 4;

	/* ---------- Renderer ---------- */
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: lite, alpha: false, stencil: false, powerPreference: "high-performance" });
	let pixelRatio = Math.min(devicePixelRatio || 1, lite ? 1.5 : 2);
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.toneMappingExposure = 1.05;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFSoftShadowMap;
	renderer.shadowMap.autoUpdate = false;          // nothing that casts a shadow ever moves, so they are drawn once

	const scene = new THREE.Scene();
	scene.background = new THREE.Color(0x05060d);
	const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 2400);

	const sky = makeSky(renderer, lite ? 1024 : 2048);
	const stars = makeStarfield(lite ? 2600 : 5200, lite ? 1300 : 2600);
	scene.add(sky, stars.far, stars.dust);

	/* ---------- The places ---------- */
	const sculpture = buildSculpture(await loadHead(lite ? "models/haydex-head-lite.glb" : "models/haydex-head.glb", "model-data"), lite ? 0.6 : 1, studioEnv(lite ? 512 : 1024), finish);
	scene.add(sculpture.group);
	const orbits = makeOrbits(D.experience, PAGE.now);
	scene.add(orbits.group);
	orbits.settle();
	const gallery = makeGallery(PAGE.featured, GAL, { anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), resolve: PAGE.asset });
	scene.add(gallery.group);
	gallery.settle();
	const skills = makeConstellations(D.tools, HUB);
	scene.add(skills.group);
	const globe = makeGlobe(D.places, LAND, EARTH);
	globe.face(rad(AZ_EARTH));
	scene.add(globe.group);
	const signal = makeSignal();
	scene.add(signal.mesh);

	/* ---------- The brush stroke, from the tip of the brush through every place and back into the cup ---------- */
	const stops = [], mark = {};
	const stop = (x, y, z, w, tw, name, lay = 0) => { if (name) mark[name] = stops.length; stops.push({ p: new V3(x, y, z), w, tw, lay }); };
	stop(BRUSH_TIP.x, BRUSH_TIP.y, BRUSH_TIP.z, 0.012, 0.1);
	stop(BRUSH_TIP.x + 0.3, BRUSH_TIP.y + 0.36, BRUSH_TIP.z + 0.05, 0.06, 0.1);
	for (let k = 0; k <= 10; k++) {                  // a loop over the bowl, then down around it, keeping clear of the face
		const a = rad(25 + 42.5 * k), r = 2.3 + 0.105 * k;
		stop(Math.cos(a) * r, 3.0 - 0.49 * k, Math.sin(a) * r, 0.09 + 0.008 * k, 0.11, k === 10 ? "bowl" : "");
	}
	for (let k = 1; k <= 11; k++) {                  // an enso on the floor under the orbits: one and a third turns, opening outward
		const a = rad(450 + 45.4 * k), r = 3.35 + 0.48 * k;
		stop(Math.cos(a) * r, -1.97, Math.sin(a) * r, 0.22 + 0.09 * Math.min(k, 8), 0, k === 11 ? "dial" : "", Math.min(1, k / 2));
	}
	stop(8, -0.4, -14.6, 0.6, 0.02, "", 0.3);
	stop(21.5, 1.4, -22.7, 0.6, 0.025);
	const shelf = gallery.radius + 0.5;
	for (let k = 0; k <= 9; k++) {                   // once around the gallery: a painted ring the frames stand on
		const a = rad(-22 + 40 * k);
		stop(GAL.x + Math.sin(a) * shelf, GAL.y - 1.85, GAL.z + Math.cos(a) * shelf, 0.8, 0, k === 0 ? "galleryIn" : k === 9 ? "galleryOut" : "", 1);
	}
	stop(GAL.x - 3.2, GAL.y - 1.6, GAL.z + 5.2, 0.5, 0.04, "", 0.4);
	stop(GAL.x, GAL.y + 0.6, GAL.z, 0.5, 0.05, "rise");   // then up through the middle of the ring
	stop(GAL.x - 3, GAL.y + 9, GAL.z - 12, 0.7, 0.03);
	stop(GAL.x - 2, GAL.y + 19, GAL.z - 31, 0.8, 0.025);
	skills.sets.forEach((s, i) => {                  // a swoosh under each constellation
		const p = s.centre.clone().addScaledVector(s.dir, 1.6);
		stop(p.x, p.y - 5.5, p.z, 0.55, 0.035, "set" + i);
	});
	stop(-16, 25, -78, 0.75, 0.03);
	stop(-25, 13, -72.5, 0.6, 0.035);
	for (let k = 0; k <= 10; k++) {                  // a tilted ring around the globe, low in front and high behind
		const a = rad(-60 + 39.7 * k), r = 4.5, tilt = rad(-25);
		stop(EARTH.x + Math.cos(a) * r, EARTH.y + Math.sin(a) * Math.sin(tilt) * r, EARTH.z + Math.sin(a) * Math.cos(tilt) * r, 0.16, 0.07, k === 0 ? "globeIn" : k === 10 ? "globeOut" : "");
	}
	stop(-18, 5, -42, 0.7, 0.03);
	stop(-8, 5, -18, 0.6, 0.035);
	stop(-3.2, 4.6, -4, 0.34, 0.06);
	stop(-1.6, 3.5, -1.0, 0.2, 0.09);
	stop(-0.62, 2.4, -0.3, 0.12, 0.1);
	stop(-0.26, 1.4, -0.1, 0.07, 0.1);
	stop(-0.2, 0.74, -0.07, 0.02, 0.1);
	const ribbon = makeRibbon(stops, lite ? 6 : 9);
	scene.add(ribbon.mesh);
	const U = (name) => ribbon.at[mark[name]];

	/* ---------- Post-processing: only where the hardware has room for it ---------- */
	let composer = null, bloom = null;
	if (!lite) {
		composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
		composer.addPass(new RenderPass(scene, camera));
		bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.5, 1.15);       // only what is truly bright glows: wet ink, gold, the stars
		composer.addPass(bloom);
		composer.addPass(new OutputPass());
	}

	/* ---------- Floating labels: real text, placed over the scene every frame ---------- */
	const labels = document.getElementById("labels");
	const tag = (cls, text) => {
		const el = document.createElement("div");
		el.className = "tag " + cls;
		el.appendChild(document.createElement("span")).textContent = text;
		labels.appendChild(el);
		return { el, o: 0, x: NaN, y: NaN };
	};
	const yearTags = orbits.ticks.map((t) => tag("tag--year", t.year));
	const roleTags = D.experience.map((e) => tag("tag--role tag--side", e.short || e.org));
	const skillTags = skills.sets.map((s) => s.stars.map((st) => tag("tag--skill " + (st.above ? "tag--up" : "tag--down"), st.name)));
	const cityTags = D.places.map((p) => tag("tag--city tag--up", p.label));
	let CW = 1, CH = 1, textEdge = 0, sideEdge = 0;  // textEdge: the right side of the text column, where there is one; sideEdge: where the chapter rail begins
	const stackedMQ = matchMedia("(max-aspect-ratio: 1199/1000)");       // the same switch the stylesheet uses: words under the scene instead of beside it
	const edge = { hero: 0, pin: 0, about: 0, contact: 0 };              // where each chapter's words end (for About, where they begin)
	const room = { hero: 0, experience: 0, work: 0, skills: 0, journey: 0, contact: 0 };     // stacked: how far down the screen each chapter's words begin
	let bar = 68;                                                        // where the top bar ends
	const rail = document.querySelector(".rail"), roleOrder = roleTags.map((_, i) => i), taken = [];
	const pv = new V3();
	function place(t, world, opacity, clear) {
		if (opacity > 0.01) {
			pv.copy(world).project(camera);
			if (pv.z > 1 || Math.abs(pv.x) > (t.half ? 1.02 : 1.2) || Math.abs(pv.y) > 1.2) opacity = 0;
			else {
				let x = (pv.x * 0.5 + 0.5) * CW;
				if (t.half) x = Math.min(Math.max(x, t.half + 10), CW - t.half - 10);     // a centred label is kept whole at the screen edge
				x = Math.round(x * 2) / 2;
				const y = Math.round((-pv.y * 0.5 + 0.5) * CH * 2) / 2;
				if (clear && x < textEdge + clear) opacity = 0;         // never write over the chapter's own words
				else if (x !== t.x || y !== t.y) { t.x = x; t.y = y; t.el.style.transform = "translate3d(" + x + "px," + y + "px,0)"; }
			}
		}
		const o = opacity > 0.01 ? Math.round(opacity * 50) / 50 : 0;
		if (o !== t.o) { t.o = o; t.el.style.opacity = o; }
	}
	const light = (t, on) => { if (t.on !== on) { t.on = on; t.el.classList.toggle("is-on", on); } };
	const flip = (t, on) => { if (t.flip !== on) { t.flip = on; t.el.classList.toggle("is-flip", on); } };
	/* The role labels sit beside their planets. The selected role is placed first; the others follow where there is room. */
	function placeRoles(opacity, active) {
		taken.length = 0;
		roleOrder.sort((a, b) => (b === active) - (a === active) || orbits.items[b].k - orbits.items[a].k || a - b);
		for (const i of roleOrder) {
			const t = roleTags[i], it = orbits.items[i];
			let o = (stackedMQ.matches || root.classList.contains("is-snug")) && i !== active ? 0 : opacity * (0.45 + 0.55 * it.k);      // a small scene only has room for the selected role
			if (o > 0.01) {
				pv.copy(it.world).project(camera);
				const x = (pv.x * 0.5 + 0.5) * CW, y = (-pv.y * 0.5 + 0.5) * CH, w = t.w || 120;
				const inward = x + 16 + w > sideEdge;                      // no room on the right: write to the left of the planet
				const x0 = inward ? x - 16 - w : x + 16, x1 = x0 + w, room = t.fits === false ? 20 : 6;
				t.fits = !taken.some((r) => x0 < r[1] + room && x1 > r[0] - room && Math.abs(y - r[2]) < 16 + room);
				if (t.fits) { taken.push([x0, x1, y]); flip(t, inward); } else o = 0;
			}
			place(t, it.world, o, 12);
			light(t, i === active);
		}
	}

	/* ---------- Chapters and steps ---------- */
	const sec = {};
	["top", "about", "experience", "work", "everything", "skills", "journey", "contact"].forEach((id) => { sec[id] = { el: document.getElementById(id), top: 0, len: 1 }; });
	const steppers = {};
	[["experience", D.experience.length], ["work", PAGE.featured.length], ["skills", D.tools.length], ["journey", D.places.length]].forEach(([id, n]) => {
		const el = sec[id].el;
		el.style.setProperty("--n", n);
		steppers[id] = { el, pin: el.querySelector(".pin"), panel: el.querySelector(".panel"), n, cards: [...el.querySelectorAll(".card")], buttons: [...el.querySelectorAll(".steps button")], active: -1, i: 0, e: 0, s: 0, level: 0, open: false };
		steppers[id].buttons.forEach((b, i) => b.addEventListener("click", () => scrollTo({ top: sec[id].top + (i + HOLD * 0.35) / n * sec[id].len, behavior: calm ? "auto" : "smooth" })));
		// a link reached by keyboard inside a hidden card brings its step into view
		steppers[id].cards.forEach((c, i) => c.addEventListener("focusin", () => { if (steppers[id].active !== i) scrollTo({ top: sec[id].top + (i + HOLD * 0.35) / n * sec[id].len }); }));
	});
	function step(id, y) {
		const st = steppers[id], P = clamp((y - sec[id].top) / sec[id].len) * st.n;
		const i = Math.min(st.n - 1, Math.floor(P)), f = P - i;
		st.i = i;
		st.e = i < st.n - 1 ? ease(clamp((f - HOLD) / (1 - HOLD))) : 0;
		st.s = i + st.e;
		const active = st.e > 0.5 ? i + 1 : i;
		if (active !== st.active) {
			st.active = active;
			unfold(st, false);
			st.cards.forEach((c, k) => c.classList.toggle("is-active", k === active));
			st.buttons.forEach((b, k) => b.setAttribute("aria-current", String(k === active)));
		}
		return st;
	}
	/*
		A card may never run off the screen, or crowd its scene out. So each pinned card is trimmed, a level at a time,
		until it fits: under its scene when the page is stacked, inside the window when it sits beside the scene.
		Whatever a trimmed card leaves out is one press away, behind "Read more".
	*/
	const LEVELS = 7;
	function unfold(st, on) {
		if (st.open === on) return;
		st.open = on;
		st.el.classList.toggle("is-open", on);
		for (let k = 1; k <= LEVELS; k++) st.el.classList.toggle("is-trim-" + k, !on && k <= st.level);
		st.more.forEach((b) => { b.textContent = on ? "Show less" : "Read more"; b.setAttribute("aria-expanded", String(on)); });
		if (!on) st.panel.scrollTop = 0;
	}
	Object.values(steppers).forEach((st) => {
		st.more = st.cards.map((card) => {
			const b = document.createElement("button");
			b.type = "button"; b.className = "card__more"; b.textContent = "Read more"; b.setAttribute("aria-expanded", "false");
			b.addEventListener("click", () => unfold(st, !st.open));
			card.insertBefore(b, card.querySelector(".btn"));           // above a card's link, or last
			return b;
		});
	});
	function fit(stacked) {
		const share = 0.27 + 0.07 * clamp((CW - 420) / 340);            // the part of the height a stacked scene keeps for itself
		root.classList.add("is-fitting");                               // every card shows its own height while it is measured
		for (const id in steppers) {
			const st = steppers[id];
			unfold(st, false);
			const cs = getComputedStyle(st.pin), need = stacked ? bar + share * VH : 0;
			let full;
			for (st.level = 0; ; st.level++) {
				for (let k = 1; k <= LEVELS; k++) st.el.classList.toggle("is-trim-" + k, k <= st.level);
				st.cards.forEach((c) => c.classList.remove("has-more"));
				const h = st.cards.map((c) => c.offsetHeight);
				if (!st.level) full = h;
				else st.cards.forEach((c, i) => c.classList.toggle("has-more", full[i] - h[i] > 4));     // only a card that holds more than it shows offers to unfold
				const pin = st.pin.getBoundingClientRect(), panel = st.panel.getBoundingClientRect();
				room[id] = panel.top - pin.top;
				// it fits when the whole card is inside the pinned screen and, stacked, the scene keeps its room above it
				if (st.level === LEVELS || (panel.height <= pin.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) + 0.5 && room[id] >= need)) break;
			}
		}
		root.classList.remove("is-fitting");
	}

	const navLinks = [...document.querySelectorAll(".nav a, .rail a")];
	let chapter = "";
	function setChapter(id) {
		if (id === chapter) return;
		chapter = id;
		const shown = id === "everything" ? "work" : id;
		navLinks.forEach((a) => a.setAttribute("aria-current", String(a.getAttribute("href") === "#" + shown)));
	}
	PAGE.goTo = (id) => { if (sec[id]) scrollTo({ top: sec[id].top + (id === "top" ? 0 : 2), behavior: calm ? "auto" : "smooth" }); };

	/* ---------- The camera path ---------- */
	/*
		A station says where the camera looks (a), from which side (az, el, in degrees), from how far (d),
		and where on screen that point sits (sx, sy, from -1 to 1), so the words always have room.
		Keys pin stations to scroll positions; the camera eases between neighbouring keys.
	*/
	const keys = [];
	let VW = 0, VH = 0;
	function buildKeys() {
		keys.length = 0;
		const aspect = CW / CH, tall = stackedMQ.matches, snug = root.classList.contains("is-snug"), tanH = Math.tan(rad(FOV / 2));
		const fitW = (w, share = 0.84) => (w / share) / (2 * tanH * aspect);        // the distance at which a width fills a share of the screen's width
		const fitH = (h, share) => (h / share) / (2 * tanH);                          // and a height a share of its height
		/*
			Where a place sits on screen, as [distance, shift across, shift down]. The camera never comes closer than `wide`.
			Side by side, the place takes the room between x0 and x1: the view shifts to the middle of that room and the camera
			backs off until a width of w fits.
			Stacked, it takes the room above the words, from under the top bar down to `bottom`: the camera backs off until a
			height of h fits that room and a width of w fits the screen, and `at` says where in the room its middle sits.
		*/
		const beside = (wide, x0, x1, w) => {
			const a = x0 + 24, b = Math.max(a + 160, x1 - 24);
			return [Math.max(wide, w * CH / (2 * tanH * (b - a))), (a + b) / CW - 1, 0];
		};
		const over = (wide, bottom, w, h, share = 0.84, at = 0.5) => {
			const a = bar - 16, b = Math.max(a + 110, bottom - 14);
			return [Math.max(wide, fitW(w, share), fitH(h, (b - a) / CH)), 0, 1 - 2 * (a + at * (b - a)) / CH];
		};
		const st = (a, az, el, [d, sx, sy]) => ({ a, az, el, d, sx, sy });
		const y = (id, p) => sec[id].top + p * sec[id].len;
		const add = (yy, s, u) => keys.push({ y: yy, st: s, u });
		const run = (id, list, us) => list.forEach((s, i) => {                                   // a stepped chapter: rest, then move
			add(y(id, i / list.length), s, us[i]);
			add(y(id, i === list.length - 1 ? 1 : (i + HOLD) / list.length), s, us[i]);
		});

		add(0, st(new V3(0, -0.05, 0), 16, 3, tall ? over(10.9, room.hero, 4.5, 5.6) : beside(10.9, edge.hero, CW, 4.5)), U("bowl"));
		// About scrolls up over the sculpture, which keeps the top half of a stacked screen until then
		add(y("about", 0), st(new V3(0, 0, 0), -46, 8, tall ? [Math.max(8.8, fitW(4.4), fitH(5.9, 0.5)), 0, 0.5] : beside(8.8, 0, edge.about, 3.6)), lerp(U("bowl"), U("dial"), 0.3));
		add(y("about", 1), st(new V3(0, 0.1, 0), -94, 12, tall ? [Math.max(8.0, fitW(4.4), fitH(5.9, 0.5)), 0, 0.5] : beside(8.0, 0, edge.about, 3.3)), lerp(U("bowl"), U("dial"), 0.7));

		// side by side, the dial is wider than its room on purpose: it passes behind the words, and only the selected planet has to stay clear of them
		const dial = tall ? over(24, room.experience, 14.4, 8.4, 1, 0.66) : beside(21.5, edge.pin, CW, 10.7);
		if (!tall) dial[1] = Math.max(0.3, dial[1] - 0.117);
		run("experience", orbits.items.map((it) => st(it.world.clone().multiplyScalar(0.45).setY(0), heading(it.world) + 24, tall ? 30 : 34, dial)), orbits.items.map(() => U("dial")));

		const n = gallery.frames.length;
		run("work", gallery.frames.map((f) => {
			const dir = new V3(Math.sin(f.az), 0, Math.cos(f.az));
			return st(GAL.clone().addScaledVector(dir, gallery.radius + 0.7), deg(f.az) + 14, 3, tall ? over(10.8, room.work, 5.0, 3.5, 0.88) : beside(10.8, edge.pin, CW, 5.0));
		}), gallery.frames.map((_, i) => lerp(U("galleryIn"), U("galleryOut"), (i + 0.6) / n)));
		const lastAz = deg(gallery.frames[n - 1].az);
		const above = [Math.max(31, fitW(24, 1)), 0, 0];     // the whole ring of frames, seen from above
		add(y("everything", 0.1), st(GAL.clone().setY(GAL.y + 1.5), lastAz + 70, 38, above), U("rise"));
		add(y("everything", 1), st(GAL.clone().setY(GAL.y + 1.5), lastAz + 110, 34, above), lerp(U("rise"), U("set0"), 0.35));

		run("skills", skills.sets.map((s) => {
			const back = HUB.clone().sub(s.centre);
			// where the tools are listed in the card instead of beside their stars, the constellation may run past its room
			return st(s.centre, heading(back), deg(Math.asin(back.y / back.length())), tall ? over(36, room.skills, 0, 9.2) : beside(27, edge.pin, CW, snug ? 10.5 : 15.4));
		}), skills.sets.map((_, i) => lerp(U("set" + i), U("set" + Math.min(i + 1, skills.sets.length - 1)), 0.35)));

		const near = D.places.map((p, i) => [i - 1, i + 1].some((j) => D.places[j] && Math.hypot(p.lat - D.places[j].lat, p.lon - D.places[j].lon) < 5));
		const towardCamera = new V3(0, Math.sin(rad(14)), Math.cos(rad(14))).applyAxisAngle(new V3(0, 1, 0), rad(AZ_EARTH));
		// the whole globe for a long flight, a closer look where two stops are neighbours (the close view may run past its room).
		// Stacked, the globe rises from behind the card: its upper part, where the selected city is, fills the room.
		const whole = tall ? over(13.6, room.journey, 6.6, 5.6, 0.9, 0.6) : beside(13.6, edge.pin, CW, 6.8);
		const close = tall ? over(10.9, room.journey, 4.4, 4.2, 0.84, 0.56) : beside(10.9, edge.pin, CW, 4.2);
		if (!tall) close[1] = Math.min(0.62, close[1] + 0.085);
		run("journey", D.places.map((_, i) => st(near[i] ? EARTH.clone().addScaledVector(towardCamera, globe.R * 0.5) : EARTH, AZ_EARTH, 7, near[i] ? close : whole)),
			D.places.map((_, i) => lerp(U("globeIn"), U("globeOut"), i / (D.places.length - 1))));

		add(y("contact", 0), st(new V3(0, 0, 0), 22, 2, tall ? over(10.6, room.contact, 4.5, 5.6) : beside(10.6, edge.contact, CW, 4.5)), 1);
		add(y("contact", 0) + VH, keys[keys.length - 1].st, 1);
		for (let i = 1; i < keys.length; i++) {              // always turn the short way round
			const s = keys[i].st = Object.assign({}, keys[i].st), p = keys[i - 1].st;
			while (s.az - p.az > 180) s.az -= 360;
			while (s.az - p.az < -180) s.az += 360;
		}
	}
	const cur = { a: new V3(), az: 0, el: 0, d: 10, sx: 0, sy: 0, u: 0 };
	function evaluate(y) {
		let i = 0;
		while (i < keys.length - 2 && y >= keys[i + 1].y) i++;
		const k0 = keys[i], k1 = keys[i + 1], e = ease(k1.y > k0.y ? clamp((y - k0.y) / (k1.y - k0.y)) : 1);
		cur.a.lerpVectors(k0.st.a, k1.st.a, e);
		cur.az = lerp(k0.st.az, k1.st.az, e); cur.el = lerp(k0.st.el, k1.st.el, e); cur.d = lerp(k0.st.d, k1.st.d, e);
		cur.sx = lerp(k0.st.sx, k1.st.sx, e); cur.sy = lerp(k0.st.sy, k1.st.sy, e); cur.u = lerp(k0.u, k1.u, e);
	}

	/* ---------- Size ---------- */
	function resize() {                                     // the drawing surface: its size on screen, times the pixel ratio in use
		renderer.setPixelRatio(pixelRatio);
		renderer.setSize(CW, CH, false);
		const bw = renderer.domElement.width, bh = renderer.domElement.height;
		if (composer) { composer.setPixelRatio(pixelRatio); composer.setSize(CW, CH); }
		[stars.far, stars.dust, ...skills.sets.map((s) => s.points)].forEach((m) => { m.material.uniforms.uRes.value.set(bw, bh); m.material.uniforms.uPx.value = pixelRatio * Math.max(1, CH / 1000); });
		globe.viewport(bh, FOV);
	}
	function measure(force) {
		const w = innerWidth, h = innerHeight;
		if (!force && w === VW && coarse && Math.abs(h - VH) < 160) return;      // a phone's URL bar sliding away is not a resize
		VW = w; VH = h;
		root.style.setProperty("--vh", VH + "px");
		CW = canvas.clientWidth || VW; CH = canvas.clientHeight || VH;
		camera.aspect = CW / CH;
		resize();
		// where the words end in each chapter, so the scene can take the room beside them
		const stacked = stackedMQ.matches, range = document.createRange();
		const textRight = (el) => { range.selectNodeContents(el); return range.getBoundingClientRect().right; };
		const box = (sel) => document.querySelector(sel).getBoundingClientRect();
		bar = box(".top").bottom;
		edge.hero = Math.max(0, ...[...sec.top.el.querySelectorAll("h1, .lede, .hero__now, .hero__cta")].map(textRight));
		edge.pin = box("#experience .panel").right;
		edge.about = box("#about .wrap > .panel").left;
		edge.contact = box("#contact .panel").right;
		textEdge = stacked ? 0 : edge.pin;
		root.classList.toggle("is-snug", !stacked && CW - edge.pin < 640);          // little room beside the words: labels move into the cards
		fit(stacked);
		// and, stacked, where the words begin, so the scene can take the room above them
		room.hero = box("#top .hero__copy").top - box("#top").top;
		room.contact = box("#contact .panel").top - box("#contact").top;
		for (const id in sec) { const r = sec[id].el.getBoundingClientRect(); sec[id].top = r.top + scrollY; sec[id].len = Math.max(1, r.height - VH); }
		sideEdge = CW - (rail && getComputedStyle(rail).display !== "none" ? 112 : 10);
		roleTags.forEach((t) => { t.w = t.el.firstChild.offsetWidth || t.w || 120; });
		skillTags.forEach((set) => set.forEach((t) => { t.half = t.el.firstChild.offsetWidth / 2; }));
		buildKeys();
	}

	/* ---------- One frame ---------- */
	let yS = scrollY, time = 0, intro = calm ? 1 : 0, px = 0, py = 0, pxS = 0, pyS = 0, orbitK = 0, signalK = 0, streak = 1, first = true;
	const prevVP = new THREE.Matrix4(), prevCam = new V3(), look = new V3(), camDir = new V3();
	addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; }, { passive: true });

	function tick(dt) {
		time += dt;
		const target = scrollY;
		yS = calm ? target : damp(yS, target, 5.2, dt);
		if (Math.abs(yS - target) < 0.2) yS = target;
		intro = Math.min(1, intro + dt / 2.8);
		const open = 1 - ease(intro);                           // 1 at the first frame, 0 once the opening move is over
		pxS = damp(pxS, px, 3, dt); pyS = damp(pyS, py, 3, dt);

		// where are we?
		let here = "top";
		for (const id in sec) if (yS >= sec[id].top - VH * 0.5) here = id;
		setChapter(here);
		const sx = step("experience", yS), sw = step("work", yS), sk = step("skills", yS), sj = step("journey", yS);

		// camera
		evaluate(yS);
		const drift = calm ? 0 : 1;
		const az = rad(cur.az - 16 * open + (pxS * 3.2 + Math.sin(time * 0.21) * 1.1) * drift), el = rad(cur.el + (-pyS * 2 + Math.sin(time * 0.17 + 1) * 0.5) * drift);
		const d = cur.d * (1 + 0.22 * open);
		camera.position.set(cur.a.x + Math.sin(az) * Math.cos(el) * d, cur.a.y + Math.sin(el) * d, cur.a.z + Math.cos(az) * Math.cos(el) * d);
		camera.lookAt(look.copy(cur.a));
		camera.setViewOffset(CW, CH, -cur.sx * CW / 2, cur.sy * CH / 2, CW, CH);
		camera.updateMatrixWorld();
		camera.getWorldDirection(camDir);

		// what is in reach?
		const dHome = camera.position.distanceTo(HOME), dGal = camera.position.distanceTo(GAL), dHub = camera.position.distanceTo(HUB), dEarth = camera.position.distanceTo(EARTH);
		sculpture.group.visible = dHome < 95;
		const inOrbit = yS > sec.about.top + sec.about.len * 0.55 && yS < sec.experience.top + sec.experience.len + VH * 0.45;
		orbitK = damp(orbitK, inOrbit ? 1 : 0, 2.6, dt);
		orbits.group.visible = orbitK > 0.004;
		if (orbits.group.visible) { orbits.group.scale.setScalar(Math.max(0.001, ease(orbitK))); orbits.update(sx.active, dt); orbits.settle(); }
		const E1 = sec.experience.top + sec.experience.len, V1 = sec.everything.top + sec.everything.len, J1 = sec.journey.top + sec.journey.len;
		const galK = ramp(yS, E1 - VH * 0.15, E1 + VH * 0.5) * (1 - ramp(yS, V1 + VH * 0.3, V1 + VH * 0.85));      // the ring unfolds as the camera sets off for it
		gallery.group.visible = galK > 0.002;
		gallery.group.scale.setScalar(Math.max(0.001, galK));
		if (dGal < 130) gallery.load();
		if (gallery.group.visible) gallery.update(yS < sec.work.top - VH * 0.6 || yS > sec.work.top + sec.work.len + VH * 0.3 ? -9 : sw.s, dt);
		skills.group.visible = dHub < 90;
		if (skills.group.visible) skills.update(yS < sec.skills.top - VH * 0.5 || yS > sec.skills.top + sec.skills.len + VH * 0.5 ? -9 : sk.s, dt);
		const nSets = skills.sets.length;                       // the globe unfolds while the camera turns to the last constellation
		const globeK = ramp(yS, sec.skills.top + sec.skills.len * (nSets - 1.45) / nSets, sec.skills.top + sec.skills.len * (nSets - 0.9) / nSets) * (1 - ramp(yS, J1 + VH * 0.4, J1 + VH * 0.92));
		globe.group.visible = globeK > 0.002 && dEarth < 140;
		if (globe.group.visible) { globe.presence(globeK); globe.update(sj.s, time, dt); }
		signalK = damp(signalK, yS > sec.contact.top - VH * 0.7 ? 1 : 0, 2.2, dt);
		signal.mesh.visible = signalK > 0.01;
		signal.uniforms.uAlpha.value = signalK;
		signal.uniforms.uTime.value = time;

		// labels
		const oOrbit = ease(orbitK) * (here === "experience" ? 1 : 0);
		yearTags.forEach((t, i) => place(t, orbits.ticks[i].world, oOrbit * 0.9, 24));
		placeRoles(oOrbit, sx.active);
		skillTags.forEach((set, i) => { const k = skills.group.visible ? skills.sets[i].k : 0; set.forEach((t, j) => place(t, skills.sets[i].stars[j].pos, k * k)); });
		cityTags.forEach((t, i) => {
			const m = globe.markers[i], facing = globe.group.visible ? clamp((-m.normal.dot(camDir) - 0.05) * 6) : 0;
			place(t, m.world, facing * m.k * (here === "journey" ? 1 : 0));
			light(t, m.k > 0.5);
		});

		// the moving parts of the sky
		sky.position.copy(camera.position);
		const vp = prevVP;                                      // still last frame's matrix here
		[stars.far, stars.dust, ...skills.sets.map((s) => s.points)].forEach((m) => {
			const u = m.material.uniforms;
			u.uTime.value = calm ? 0 : time; u.uCam.value.copy(camera.position); u.uPrevCam.value.copy(first ? camera.position : prevCam);
			if (first) u.uPrevVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); else u.uPrevVP.value.copy(vp);
		});
		stars.far.material.uniforms.uStreak.value = stars.dust.material.uniforms.uStreak.value = calm ? 0 : streak;
		ribbon.uniforms.uHead.value = cur.u * ease(intro);
		ribbon.uniforms.uTime.value = calm ? 0 : time;

		if (composer) composer.render(dt); else renderer.render(scene, camera);
		prevVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
		prevCam.copy(camera.position);
		first = false;
		root.style.setProperty("--p", clamp(target / Math.max(1, document.documentElement.scrollHeight - VH)).toFixed(4));
	}

	/* ---------- Run ---------- */
	root.classList.add("is-live");
	measure(true);
	renderer.shadowMap.needsUpdate = true;
	tick(0);
	root.classList.add("has-gl");
	PAGE.live = true;

	let last = performance.now(), raf = 0, slow = 0, frames = 0, running = true;
	function loop(now) {
		raf = requestAnimationFrame(loop);
		const ms = now - last;
		last = now;
		tick(Math.min(0.05, ms / 1000));
		// if the frame rate stays low, draw fewer pixels before anything else
		if (++frames > 90) {
			slow = ms > 26 ? slow + 1 : Math.max(0, slow - 1);
			if (slow > 45) {
				slow = 0;
				if (pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - 0.25); resize(); }
				else if (bloom && bloom.enabled) bloom.enabled = false;
			}
		}
	}
	raf = requestAnimationFrame(loop);

	let pending = 0;
	const remeasure = (force) => { cancelAnimationFrame(pending); pending = requestAnimationFrame(() => measure(force)); };
	addEventListener("resize", () => remeasure(false));
	addEventListener("orientationchange", () => remeasure(true));
	addEventListener("load", () => remeasure(true));
	if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => remeasure(true));
	canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); cancelAnimationFrame(raf); running = false; });
	canvas.addEventListener("webglcontextrestored", () => { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(loop); } });

	/* A handle for tests and still renders: stop the loop, jump to a scroll position and draw one settled frame. */
	window.__haydex3d = {
		renderer, scene, camera, keys, sec, lite,
		pause() { cancelAnimationFrame(raf); running = false; },
		still(y, t) {
			scrollTo(0, y);
			yS = scrollY; intro = 1; streak = 0; px = py = pxS = pyS = 0;
			if (t != null) time = t;
			for (let i = 0; i < 3; i++) tick(i ? 4 : 0);
			streak = 1;
			return yS;
		}
	};
}
