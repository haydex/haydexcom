/*
	HAYDEX portfolio app.
	Hash routes: #home, #projects, #projects-<category>, #project-<id>, #journey, #toolbox, #contact.
	No dependencies; content comes from data.js.
*/
(function () {
	"use strict";

	var D = window.HAYDEX;
	var ASSETS = document.documentElement.getAttribute("data-assets") || "";
	var $ = function (s, r) { return (r || document).querySelector(s); };
	var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
	var esc = function (s) {
		return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
			return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
		});
	};
	var asset = function (p) { return ASSETS + p; };
	var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

	var store = {
		get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
		set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
	};

	var catById = {};
	D.categories.forEach(function (c) { catById[c.id] = c; });
	var projById = {};
	D.projects.forEach(function (p) { projById[p.id] = p; });
	var countIn = function (cat) { return D.projects.filter(function (p) { return p.cat === cat; }).length; };
	var thisYear = new Date().getFullYear();

	/* ---------- State ---------- */
	var state = {
		filter: "all",
		query: "",
		layout: store.get("haydex-layout") || "grid",
		kind: "all",
		place: null,
		toolQuery: "",
		draft: { name: "", message: "" },
		sheetList: [],
		sheetIndex: 0
	};

	/* ---------- Icons ---------- */
	var ICON = {
		home: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><ellipse cx="12" cy="12" rx="9.5" ry="4.2" transform="rotate(-24 12 12)"/></svg>',
		projects: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="9" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="5" rx="1.5"/><rect x="13.5" y="11.5" width="7" height="9" rx="1.5"/><rect x="3.5" y="15.5" width="7" height="5" rx="1.5"/></svg>',
		journey: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="17.5" r="2"/><circle cx="18.5" cy="6.5" r="2"/><path d="M7.5 17.5h6a3 3 0 0 0 0-6h-3a3 3 0 0 1 0-6h6"/></svg>',
		toolbox: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="8" width="17" height="11.5" rx="2"/><path d="M9 8V5.5h6V8M3.5 13h17"/></svg>',
		contact: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16v11H4z"/><path d="M4.5 7l7.5 6 7.5-6"/></svg>'
	};
	var TABS = [
		{ id: "home", label: "Home" },
		{ id: "projects", label: "Projects" },
		{ id: "journey", label: "Journey" },
		{ id: "toolbox", label: "Toolbox" },
		{ id: "contact", label: "Contact" }
	];

	/* ---------- Shell ---------- */
	var view = $("#view");
	$("#tabs").innerHTML = TABS.map(function (t) {
		return '<a class="tab" href="#' + t.id + '" data-tab="' + t.id + '">' + ICON[t.id] + '<span>' + t.label + "</span></a>";
	}).join("");
	$$("[data-kbd]").forEach(function (k) { k.textContent = isMac ? "⌘K" : "Ctrl K"; });

	/* Logo mark is a white PNG used as a mask so it can take any ink color */
	$$(".brand__mark").forEach(function (m) {
		var url = "url(" + asset("images/haydexlogo.png") + ")";
		m.style.webkitMaskImage = url;
		m.style.maskImage = url;
	});

	/* ---------- Theme ---------- */
	var applyTheme = function (mode) {
		if (mode === "light" || mode === "dark") document.documentElement.setAttribute("data-theme", mode);
		else document.documentElement.removeAttribute("data-theme");
		$$("[data-theme-set]").forEach(function (b) {
			b.setAttribute("aria-checked", b.getAttribute("data-theme-set") === (mode || "system") ? "true" : "false");
		});
	};
	applyTheme(store.get("haydex-theme") || "system");
	$$("[data-theme-set]").forEach(function (b) {
		b.addEventListener("click", function () {
			var m = b.getAttribute("data-theme-set");
			store.set("haydex-theme", m);
			applyTheme(m);
		});
	});

	/* ---------- Toast ---------- */
	var toastTimer;
	var toast = function (msg) {
		var t = $("#toast");
		t.textContent = msg;
		t.hidden = false;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(function () { t.hidden = true; }, 1800);
	};

	var copyText = function (text, label) {
		var ok = function () { toast(label + " copied"); };
		try {
			navigator.clipboard.writeText(text).then(ok, function () { toast("Select the text to copy it"); });
		} catch (e) {
			toast("Select the text to copy it");
		}
	};

	/* ---------- Shared bits ---------- */
	var media = function (p, cls) {
		var c = "media " + (cls || "") + (p.logo ? " media--logo" : "") + (p.shot ? " media--shot" : "");
		return '<span class="' + c + '" data-label="' + esc(p.title) + '"><img src="' + esc(asset(p.img)) + '" alt="" loading="lazy" decoding="async"></span>';
	};
	var metaLine = function (p) {
		var bits = [];
		if (p.org) bits.push(p.org);
		if (p.year) bits.push(p.year);
		return bits.join(" · ");
	};
	var wireMissing = function (root) {
		$$(".media--shot img", root).forEach(function (img) {
			var fail = function () { img.parentNode.classList.add("is-missing"); };
			if (img.complete && img.naturalWidth === 0) fail();
			img.addEventListener("error", fail);
		});
	};

	/* ---------- Home ---------- */
	var orbitRAF = null;
	var renderHome = function () {
		var firstYear = 2003;
		var countries = {};
		D.places.forEach(function (pl) { countries[pl.country] = true; });
		var featured = ["mirabelle", "vtracker", "sharqiya-front", "computer-science"].map(function (id) { return projById[id]; }).filter(Boolean);

		view.innerHTML =
			'<section class="home-hero">' +
				'<div class="home-hero__copy">' +
					'<p class="eyebrow"><span class="pulse" aria-hidden="true"></span> Transmission from orbit</p>' +
					'<h1 class="display">' + esc(D.person.greeting) + ' <span class="display__accent">' + esc(D.person.title) + "</span></h1>" +
					'<p class="lede">' + esc(D.person.lede) + "</p>" +
					'<div class="actions"><a class="btn btn--solid" href="#projects">Explore projects</a><a class="btn btn--ghost" href="#journey">Follow the journey</a></div>' +
				"</div>" +
				'<div class="orbit" id="orbit">' +
					'<p class="orbit__hint note">tap a planet</p>' +
					'<a class="orbit__glass" href="' + esc(ASSETS) + 'glass/">See my logo sculpted in 3D →</a>' +
				"</div>" +
			"</section>" +
			'<section class="stats" aria-label="At a glance">' +
				stat(D.projects.length, "projects in the hangar") +
				stat(thisYear - firstYear, "years making things") +
				stat(Object.keys(countries).length, "countries called home") +
				stat(D.tools.reduce(function (n, g) { return n + g.items.length; }, 0), "tools in the toolbox") +
			"</section>" +
			'<section class="panel now">' +
				'<p class="eyebrow">Now</p>' +
				'<p class="now__text">' + esc(D.person.now) + "</p>" +
				'<a class="link" href="#journey">See the full journey →</a>' +
			"</section>" +
			'<section class="block">' +
				'<div class="block__head"><h2 class="h2">Featured</h2><a class="link" href="#projects">All projects →</a></div>' +
				'<div class="grid grid--4">' + featured.map(card).join("") + "</div>" +
			"</section>" +
			'<section class="block story">' +
				'<div class="block__head"><h2 class="h2">My story</h2></div>' +
				'<div class="story__body" id="story">' +
					D.person.story.map(function (p, i) { return '<p' + (i > 0 ? ' class="story__more"' : "") + ">" + esc(p) + "</p>"; }).join("") +
				"</div>" +
				'<button class="btn btn--ghost btn--sm" type="button" id="story-toggle" aria-expanded="false" aria-controls="story">Read the whole story</button>' +
			"</section>";

		var toggle = $("#story-toggle");
		toggle.addEventListener("click", function () {
			var open = toggle.getAttribute("aria-expanded") !== "true";
			toggle.setAttribute("aria-expanded", open ? "true" : "false");
			$("#story").classList.toggle("is-open", open);
			toggle.textContent = open ? "Show less" : "Read the whole story";
		});

		buildOrbit($("#orbit"));
		wireMissing(view);
	};

	var stat = function (n, label) {
		return '<div class="stat"><span class="stat__n" data-count="' + n + '">' + n + '</span><span class="stat__l">' + esc(label) + "</span></div>";
	};

	var buildOrbit = function (host) {
		var size = 520, c = size / 2;
		var rings = [112, 166, 218];
		var planets = D.categories.map(function (cat, i) {
			var n = countIn(cat.id);
			return {
				cat: cat,
				n: n,
				ring: rings[i % rings.length],
				angle: (i / D.categories.length) * Math.PI * 2 + 0.4,
				speed: (0.00012 + (2 - (i % 3)) * 0.00005) * (i % 2 ? -1 : 1),
				r: 13 + Math.sqrt(n) * 4.2
			};
		});

		var svg = '<svg class="orbit__svg" viewBox="-24 -24 ' + (size + 48) + " " + (size + 48) + '" role="group" aria-label="Project categories in orbit">';
		rings.forEach(function (r) { svg += '<circle class="orbit__ring" cx="' + c + '" cy="' + c + '" r="' + r + '"/>'; });
		for (var s = 0; s < 46; s++) {
			var a = s * 2.399, rr = 40 + ((s * 97) % 220);
			svg += '<circle class="orbit__star" cx="' + (c + Math.cos(a) * rr).toFixed(1) + '" cy="' + (c + Math.sin(a) * rr).toFixed(1) + '" r="' + (s % 5 === 0 ? 1.6 : 0.9) + '"/>';
		}
		planets.forEach(function (p, i) {
			svg += '<a class="planet" href="#projects-' + p.cat.id + '" data-i="' + i + '" aria-label="' + esc(p.cat.label) + ", " + p.n + ' projects">' +
				'<circle class="planet__halo" r="' + (p.r + 7) + '"/>' +
				'<circle class="planet__body" r="' + p.r + '"/>' +
				'<text class="planet__n" text-anchor="middle" dy="0.35em">' + p.n + "</text>" +
				'<text class="planet__label" text-anchor="middle" dy="' + (p.r + 20) + '">' + esc(p.cat.label) + "</text>" +
				"</a>";
		});
		svg += "</svg>";
		host.insertAdjacentHTML("afterbegin", svg + '<span class="orbit__core" aria-hidden="true"></span>');
		var core = $(".orbit__core", host);
		var url = "url(" + asset("images/haydexlogo.png") + ")";
		core.style.webkitMaskImage = url;
		core.style.maskImage = url;

		var nodes = $$(".planet", host);
		var paused = false;
		nodes.forEach(function (n) {
			n.addEventListener("mouseenter", function () { paused = true; });
			n.addEventListener("mouseleave", function () { paused = false; });
			n.addEventListener("focus", function () { paused = true; });
			n.addEventListener("blur", function () { paused = false; });
		});
		var place = function () {
			planets.forEach(function (p, i) {
				var x = c + Math.cos(p.angle) * p.ring;
				var y = c + Math.sin(p.angle) * p.ring;
				nodes[i].setAttribute("transform", "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ")");
			});
		};
		place();
		if (reduceMotion) return;
		var last = performance.now();
		var tick = function (t) {
			var dt = Math.min(64, t - last);
			last = t;
			if (!paused) planets.forEach(function (p) { p.angle += p.speed * dt; });
			place();
			orbitRAF = requestAnimationFrame(tick);
		};
		orbitRAF = requestAnimationFrame(tick);
	};

	/* ---------- Projects ---------- */
	var card = function (p) {
		return '<a class="card" href="#project-' + p.id + '" data-id="' + p.id + '">' +
			media(p, p.tall ? "media--top" : "") +
			'<span class="card__body">' +
				'<span class="card__title">' + esc(p.title) + "</span>" +
				'<span class="card__meta">' + esc(metaLine(p) || catById[p.cat].label) + "</span>" +
			"</span>" +
			(p.video ? '<span class="badge">Video</span>' : "") +
			"</a>";
	};

	var filtered = function () {
		var q = state.query.trim().toLowerCase();
		return D.projects.filter(function (p) {
			if (state.filter !== "all" && p.cat !== state.filter) return false;
			if (!q) return true;
			return (p.title + " " + (p.org || "") + " " + (p.year || "") + " " + p.text + " " + catById[p.cat].label).toLowerCase().indexOf(q) !== -1;
		});
	};

	var renderProjects = function () {
		var chips = [{ id: "all", label: "All", n: D.projects.length }].concat(D.categories.map(function (c) {
			return { id: c.id, label: c.label, n: countIn(c.id) };
		}));
		view.innerHTML =
			'<header class="page-head">' +
				'<p class="eyebrow">Hangar</p>' +
				'<h1 class="h1">Projects</h1>' +
			"</header>" +
			'<div class="toolbar">' +
				'<div class="chips" role="group" aria-label="Filter by category">' +
					chips.map(function (c) {
						return '<button type="button" class="chip" data-filter="' + c.id + '" aria-pressed="' + (state.filter === c.id) + '">' + esc(c.label) + ' <span class="chip__n">' + c.n + "</span></button>";
					}).join("") +
				"</div>" +
				'<div class="toolbar__right">' +
					'<label class="search"><span class="sr">Search projects</span>' +
						'<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
						'<input id="project-search" type="search" placeholder="Search" value="' + esc(state.query) + '">' +
					"</label>" +
					'<div class="seg" role="group" aria-label="Layout">' +
						'<button type="button" data-layout="grid" aria-pressed="' + (state.layout === "grid") + '" aria-label="Grid view"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/></svg></button>' +
						'<button type="button" data-layout="list" aria-pressed="' + (state.layout === "list") + '" aria-label="List view"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="4" y="5" width="16" height="3" rx="1"/><rect x="4" y="10.5" width="16" height="3" rx="1"/><rect x="4" y="16" width="16" height="3" rx="1"/></svg></button>' +
					"</div>" +
				"</div>" +
			"</div>" +
			'<p class="blurb" id="blurb"></p>' +
			'<div id="results"></div>';

		var drawResults = function () {
			var list = filtered();
			state.sheetList = list.map(function (p) { return p.id; });
			$("#blurb").textContent = state.filter === "all"
				? list.length + " projects from 2003 to today."
				: catById[state.filter].blurb;
			var res = $("#results");
			if (!list.length) {
				res.innerHTML = '<div class="empty"><p class="note">nothing out here</p><p>No projects match “' + esc(state.query) + '”. Try a shorter search or another category.</p><button class="btn btn--ghost btn--sm" type="button" id="clear-search">Clear search</button></div>';
				$("#clear-search").addEventListener("click", function () {
					state.query = "";
					$("#project-search").value = "";
					drawResults();
				});
				return;
			}
			if (state.layout === "list") {
				res.innerHTML = '<ul class="rows">' + list.map(function (p) {
					return '<li><a class="row" href="#project-' + p.id + '">' + media(p, "media--thumb" + (p.tall ? " media--top" : "")) +
						'<span class="row__title">' + esc(p.title) + "</span>" +
						'<span class="row__cat">' + esc(catById[p.cat].label) + "</span>" +
						'<span class="row__meta">' + esc(metaLine(p)) + "</span>" +
						'<span class="row__go" aria-hidden="true">→</span></a></li>';
				}).join("") + "</ul>";
			} else {
				res.innerHTML = '<div class="grid grid--auto">' + list.map(card).join("") + "</div>";
			}
			wireMissing(res);
		};
		drawResults();

		$$("[data-filter]").forEach(function (b) {
			b.addEventListener("click", function () {
				state.filter = b.getAttribute("data-filter");
				var target = state.filter === "all" ? "#projects" : "#projects-" + state.filter;
				if (location.hash !== target) history.replaceState(null, "", target);
				$$("[data-filter]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
				drawResults();
			});
		});
		$("#project-search").addEventListener("input", function (e) {
			state.query = e.target.value;
			drawResults();
		});
		$$("[data-layout]").forEach(function (b) {
			b.addEventListener("click", function () {
				state.layout = b.getAttribute("data-layout");
				store.set("haydex-layout", state.layout);
				$$("[data-layout]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
				drawResults();
			});
		});
	};

	/* ---------- Project sheet ---------- */
	var sheet = $("#sheet");
	var openSheet = function (id) {
		var p = projById[id];
		if (!p) return;
		if (state.sheetList.indexOf(id) === -1) state.sheetList = D.projects.map(function (x) { return x.id; });
		state.sheetIndex = state.sheetList.indexOf(id);
		var hero = p.video
			? '<div class="sheet__media sheet__media--video"><video controls playsinline preload="metadata" poster="' + esc(asset(p.img)) + '"><source src="' + esc(asset(p.video)) + '" type="video/mp4"></video></div>'
			: '<div class="sheet__media' + (p.logo ? " sheet__media--logo" : "") + (p.shot ? " media--shot" : "") + '" data-label="' + esc(p.title) + '"><img src="' + esc(asset(p.img)) + '" alt="' + esc(p.title) + '"></div>';
		$("#sheet-crumb").textContent = catById[p.cat].label + "  ·  " + (state.sheetIndex + 1) + " of " + state.sheetList.length;
		$("#sheet-body").innerHTML =
			'<div class="sheet__info">' +
				'<h2 class="h2" id="sheet-title">' + esc(p.title) + "</h2>" +
				(metaLine(p) ? '<p class="sheet__meta">' + esc(metaLine(p)) + "</p>" : "") +
				'<p class="sheet__text">' + esc(p.text) + "</p>" +
				(p.link ? '<a class="btn btn--solid btn--sm" href="' + esc(p.link) + '" target="_blank" rel="noopener">' + esc(p.linkLabel || "Open") + " ↗</a>" : "") +
			"</div>" + hero;
		var img = $(".media--shot img", sheet);
		if (img) {
			var fail = function () { img.parentNode.classList.add("is-missing"); };
			img.addEventListener("error", fail);
		}
		$(".sheet__panel", sheet).scrollTop = 0;
		if (!sheet.open) sheet.showModal();
	};
	var closeSheet = function () {
		if (sheet.open) sheet.close();
	};
	sheet.addEventListener("close", function () {
		var v = $("video", sheet);
		if (v) v.pause();
		if (/^#project-/.test(location.hash)) {
			history.replaceState(null, "", state.filter === "all" ? "#projects" : "#projects-" + state.filter);
			if (!view.querySelector("#results")) route();
		}
	});
	var stepSheet = function (d) {
		var n = state.sheetList.length;
		var id = state.sheetList[(state.sheetIndex + d + n) % n];
		history.replaceState(null, "", "#project-" + id);
		openSheet(id);
	};
	sheet.addEventListener("click", function (e) {
		var a = e.target.closest ? e.target.closest("[data-sheet]") : null;
		var act = a && a.getAttribute("data-sheet");
		if (act === "close") closeSheet();
		else if (act === "prev") stepSheet(-1);
		else if (act === "next") stepSheet(1);
		else if (e.target === sheet) closeSheet();
	});
	sheet.addEventListener("keydown", function (e) {
		if (e.target.tagName === "VIDEO") return;
		if (e.key === "ArrowLeft") stepSheet(-1);
		if (e.key === "ArrowRight") stepSheet(1);
	});

	/* ---------- Journey ---------- */
	var renderJourney = function () {
		var span = function (place) {
			var js = D.journey.filter(function (j) { return j.place === place; });
			var a = Math.min.apply(null, js.map(function (j) { return j.start; }));
			var open = js.some(function (j) { return !j.end; });
			var b = Math.max.apply(null, js.map(function (j) { return j.end || 0; }));
			return a + (open ? " – now" : (b > a ? " – " + b : ""));
		};
		view.innerHTML =
			'<header class="page-head">' +
				'<p class="eyebrow">Flight path</p>' +
				'<h1 class="h1">Journey</h1>' +
			"</header>" +
			'<section class="panel route-panel" aria-label="Places I have lived and worked">' +
				'<div class="route-scroll"><ol class="route">' +
					D.places.map(function (p, i) {
						return '<li><button type="button" class="stop" data-place="' + esc(p.id) + '" aria-pressed="false">' +
							'<span class="stop__n">' + String(i + 1).padStart(2, "0") + "</span>" +
							'<span class="stop__dot" aria-hidden="true"></span>' +
							'<span class="stop__city">' + esc(p.label) + "</span>" +
							'<span class="stop__meta">' + esc(p.country) + " · " + span(p.id) + "</span>" +
							"</button></li>";
					}).join("") +
				"</ol></div>" +
				'<p class="route__hint">Stops in the order I arrived. Tap a city to see what happened there.</p>' +
			"</section>" +
			'<div class="toolbar">' +
				'<div class="seg seg--text" role="group" aria-label="Show">' +
					["all", "work", "education"].map(function (k) {
						return '<button type="button" data-kind="' + k + '" aria-pressed="' + (state.kind === k) + '">' + { all: "Everything", work: "Work", education: "Education" }[k] + "</button>";
					}).join("") +
				"</div>" +
				'<p class="toolbar__note" id="journey-count"></p>' +
			"</div>" +
			'<ol class="tl" id="timeline"></ol>';

		var draw = function () {
			var items = D.journey.filter(function (j) {
				return (state.kind === "all" || j.kind === state.kind) && (!state.place || j.place === state.place);
			}).sort(function (a, b) { return (b.end || 9999) - (a.end || 9999) || b.start - a.start; });
			$("#journey-count").innerHTML = items.length + (items.length === 1 ? " entry" : " entries") +
				(state.place ? ' in <strong>' + esc(state.place) + '</strong> <button type="button" class="linkbtn" id="clear-place">Show all places</button>' : "");
			$("#timeline").innerHTML = items.map(function (j) {
				var when = esc(j.when || (j.start === j.end ? String(j.start) : j.start + " – " + (j.end || "now")));
				return '<li class="tl__item tl__item--' + j.kind + (j.end ? "" : " is-now") + '">' +
					'<span class="tl__when">' + when + "</span>" +
					'<span class="tl__dot" aria-hidden="true"></span>' +
					'<div class="tl__card">' +
						'<p class="tl__kind">' + (j.kind === "work" ? "Work" : "Education") + "</p>" +
						"<h3>" + esc(j.title) + "</h3>" +
						'<p class="tl__role">' + esc(j.role) + "</p>" +
						(j.note ? '<p class="tl__note">' + esc(j.note) + "</p>" : "") +
						'<p class="tl__where">' + esc(j.where) + (j.link ? ' · <a href="' + esc(j.link) + '" target="_blank" rel="noopener">' + esc(j.linkLabel) + " ↗</a>" : "") + "</p>" +
					"</div></li>";
			}).join("") || '<li class="empty"><p>Nothing here for that filter.</p></li>';
			$$(".stop").forEach(function (s) {
				var on = s.getAttribute("data-place") === state.place;
				s.classList.toggle("is-on", on);
				s.setAttribute("aria-pressed", on ? "true" : "false");
			});
			var clear = $("#clear-place");
			if (clear) clear.addEventListener("click", function () { state.place = null; draw(); });
		};
		draw();

		$$("[data-kind]").forEach(function (b) {
			b.addEventListener("click", function () {
				state.kind = b.getAttribute("data-kind");
				$$("[data-kind]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
				draw();
			});
		});
		$$(".stop").forEach(function (s) {
			var go = function () {
				var p = s.getAttribute("data-place");
				state.place = state.place === p ? null : p;
				draw();
			};
			s.addEventListener("click", go);
		});
	};

	/* ---------- Toolbox ---------- */
	var renderToolbox = function () {
		var total = D.tools.reduce(function (n, g) { return n + g.items.length; }, 0);
		view.innerHTML =
			'<header class="page-head">' +
				'<p class="eyebrow">Equipment</p>' +
				'<h1 class="h1">Toolbox</h1>' +
			"</header>" +
			'<div class="toolbar">' +
				'<label class="search search--wide"><span class="sr">Search tools</span>' +
					'<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
					'<input id="tool-search" type="search" placeholder="Search ' + total + ' tools" value="' + esc(state.toolQuery) + '">' +
				"</label>" +
				'<p class="toolbar__note" id="tool-count"></p>' +
			"</div>" +
			'<div class="tool-groups" id="tool-groups"></div>';

		var draw = function () {
			var q = state.toolQuery.trim().toLowerCase();
			var shown = 0;
			$("#tool-groups").innerHTML = D.tools.map(function (g) {
				var items = g.items.filter(function (t) { return !q || t.toLowerCase().indexOf(q) !== -1 || g.group.toLowerCase().indexOf(q) !== -1; });
				shown += items.length;
				if (!items.length) return "";
				return '<section class="panel tool-group"><div class="tool-group__head"><h2 class="h3">' + esc(g.group) + '</h2><span class="chip__n">' + items.length + "</span></div>" +
					'<ul class="tags">' + items.map(function (t) {
						var i = q ? t.toLowerCase().indexOf(q) : -1;
						var label = i === -1 ? esc(t) : esc(t.slice(0, i)) + "<mark>" + esc(t.slice(i, i + q.length)) + "</mark>" + esc(t.slice(i + q.length));
						return "<li>" + label + "</li>";
					}).join("") + "</ul></section>";
			}).join("") || '<div class="empty"><p class="note">not in the toolbox yet</p><p>No tools match “' + esc(state.toolQuery) + '”.</p></div>';
			$("#tool-count").textContent = q ? shown + " of " + total + " tools" : total + " tools in " + D.tools.length + " groups";
		};
		draw();
		$("#tool-search").addEventListener("input", function (e) { state.toolQuery = e.target.value; draw(); });
	};

	/* ---------- Contact ---------- */
	var renderContact = function () {
		view.innerHTML =
			'<header class="page-head">' +
				'<p class="eyebrow">Ground control</p>' +
				'<h1 class="h1">Contact</h1>' +
			"</header>" +
			'<div class="contact">' +
				'<section class="panel">' +
					'<h2 class="h3">Frequencies</h2>' +
					'<ul class="channels">' + D.contact.map(function (c) {
						return '<li class="channel"><span class="channel__label">' + esc(c.label) + '</span>' +
							'<a class="channel__value" href="' + esc(c.href) + '"' + (/^https?:/.test(c.href) ? ' target="_blank" rel="noopener"' : "") + ">" + esc(c.value) + "</a>" +
							(c.copy ? '<button type="button" class="copy" data-copy="' + esc(c.copy) + '" data-copy-label="' + esc(c.label) + '">Copy</button>' : "<span></span>") +
							"</li>";
					}).join("") + "</ul>" +
				"</section>" +
				'<section class="panel composer">' +
					'<h2 class="h3">Send a signal</h2>' +
					'<p class="muted">Write your message here and it opens in your email app, addressed to me.</p>' +
					'<form id="signal" novalidate>' +
						'<label class="field"><span>Your name</span><input id="signal-name" type="text" autocomplete="name" value="' + esc(state.draft.name) + '"></label>' +
						'<label class="field"><span>Message</span><textarea id="signal-message" rows="5" placeholder="Hi Hayder, …">' + esc(state.draft.message) + "</textarea></label>" +
						'<p class="field-error" id="signal-error" hidden>Write a message first.</p>' +
						'<button class="btn btn--solid" type="submit">Open in email</button>' +
					"</form>" +
				"</section>" +
				'<figure class="contact__art sketch"><img src="' + esc(asset("images/contact.jpg")) + '" alt="Pen sketch of Hayder floating in a spacesuit, talking on a phone"><figcaption class="note">always picks up, even in orbit</figcaption></figure>' +
			"</div>" +
			'<footer class="sign-off">' +
				'<p class="motto">' + esc(D.person.motto) + "</p>" +
				'<a class="mars" href="' + esc(D.person.mars) + '" target="_blank" rel="noopener"><span class="mars__dot" aria-hidden="true"></span>My name flew to Mars on NASA\'s Mars 2020 mission. <strong>See the boarding pass ↗</strong></a>' +
				'<p class="fine">© ' + thisYear + " Hayder · HAYDEX · <a href=\"" + esc(ASSETS || "./") + "\">Classic site</a></p>" +
			"</footer>";

		$$("[data-copy]", view).forEach(function (b) {
			b.addEventListener("click", function () { copyText(b.getAttribute("data-copy"), b.getAttribute("data-copy-label")); });
		});
		var name = $("#signal-name"), msg = $("#signal-message");
		name.addEventListener("input", function () { state.draft.name = name.value; });
		msg.addEventListener("input", function () { state.draft.message = msg.value; $("#signal-error").hidden = true; });
		$("#signal").addEventListener("submit", function (e) {
			e.preventDefault();
			if (!msg.value.trim()) { $("#signal-error").hidden = false; msg.focus(); return; }
			var subject = "Hello from " + (name.value.trim() || "an earthling");
			var href = "mailto:" + D.contact[0].copy + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(msg.value);
			window.location.href = href;
			toast("Opening your email app…");
		});
	};

	/* ---------- Command palette ---------- */
	var palette = $("#palette"), pInput = $("#palette-input"), pList = $("#palette-list");
	var pItems = [], pActive = 0;
	var allEntries = function () {
		var out = [];
		TABS.forEach(function (t) { out.push({ kind: "Section", label: t.label, go: "#" + t.id }); });
		D.categories.forEach(function (c) { out.push({ kind: "Category", label: c.label, sub: countIn(c.id) + " projects", go: "#projects-" + c.id }); });
		D.projects.forEach(function (p) { out.push({ kind: "Project", label: p.title, sub: metaLine(p), go: "#project-" + p.id }); });
		D.places.forEach(function (pl) { out.push({ kind: "Place", label: pl.label, sub: pl.country, place: pl.id, go: "#journey" }); });
		D.tools.forEach(function (g) { g.items.forEach(function (t) { out.push({ kind: "Tool", label: t, sub: g.group, tool: t, go: "#toolbox" }); }); });
		return out;
	};
	var ENTRIES = allEntries();
	var drawPalette = function () {
		var q = pInput.value.trim().toLowerCase();
		pItems = ENTRIES.filter(function (e) {
			if (!q) return e.kind === "Section" || e.kind === "Category";
			return (e.label + " " + (e.sub || "") + " " + e.kind).toLowerCase().indexOf(q) !== -1;
		}).slice(0, 12);
		pActive = 0;
		pList.innerHTML = pItems.map(function (e, i) {
			return '<li role="option" id="pi-' + i + '" data-i="' + i + '" aria-selected="' + (i === 0) + '"><span class="pk">' + e.kind + '</span><span class="pl">' + esc(e.label) + '</span><span class="ps">' + esc(e.sub || "") + "</span></li>";
		}).join("") || '<li class="palette__empty">No matches. Try a project, a city or a tool.</li>';
		pInput.setAttribute("aria-activedescendant", pItems.length ? "pi-0" : "");
	};
	var setActive = function (i) {
		if (!pItems.length) return;
		pActive = (i + pItems.length) % pItems.length;
		$$("li[role=option]", pList).forEach(function (li, j) { li.setAttribute("aria-selected", j === pActive ? "true" : "false"); });
		var el = $("#pi-" + pActive);
		if (el) el.scrollIntoView({ block: "nearest" });
		pInput.setAttribute("aria-activedescendant", "pi-" + pActive);
	};
	var choose = function (i) {
		var e = pItems[i];
		if (!e) return;
		palette.close();
		if (e.place) { state.place = e.place; state.kind = "all"; }
		if (e.tool) state.toolQuery = e.tool;
		if (location.hash === e.go) route(); else location.hash = e.go;
	};
	var openPalette = function () {
		if (sheet.open) sheet.close();
		pInput.value = "";
		drawPalette();
		palette.showModal();
		pInput.focus();
	};
	pInput.addEventListener("input", drawPalette);
	pInput.addEventListener("keydown", function (e) {
		if (e.key === "ArrowDown") { e.preventDefault(); setActive(pActive + 1); }
		else if (e.key === "ArrowUp") { e.preventDefault(); setActive(pActive - 1); }
		else if (e.key === "Enter") { e.preventDefault(); choose(pActive); }
	});
	pList.addEventListener("click", function (e) {
		var li = e.target.closest("li[data-i]");
		if (li) choose(+li.getAttribute("data-i"));
	});
	palette.addEventListener("click", function (e) { if (e.target === palette) palette.close(); });
	$$("[data-action=palette]").forEach(function (b) { b.addEventListener("click", openPalette); });
	document.addEventListener("keydown", function (e) {
		var typing = /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || "");
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); palette.open ? palette.close() : openPalette(); }
		else if (e.key === "/" && !typing && !palette.open) { e.preventDefault(); openPalette(); }
	});

	/* ---------- Router ---------- */
	var current = null;
	var route = function () {
		var h = (location.hash || "#home").slice(1);
		var page = h, projectId = null;
		if (/^projects-/.test(h)) { state.filter = h.slice(9); if (!catById[state.filter]) state.filter = "all"; page = "projects"; }
		else if (h === "projects") { state.filter = "all"; }
		else if (/^project-/.test(h)) { projectId = h.slice(8); page = "projects"; }
		if (!{ home: 1, projects: 1, journey: 1, toolbox: 1, contact: 1 }[page]) page = "home";

		if (orbitRAF) { cancelAnimationFrame(orbitRAF); orbitRAF = null; }
		var changed = page !== current || !projectId;
		if (changed) {
			({ home: renderHome, projects: renderProjects, journey: renderJourney, toolbox: renderToolbox, contact: renderContact })[page]();
			if (page !== current) {
				window.scrollTo(0, 0);
				view.focus({ preventScroll: true });
			}
			current = page;
			$$(".tab").forEach(function (t) {
				var on = t.getAttribute("data-tab") === page;
				t.classList.toggle("is-active", on);
				if (on) t.setAttribute("aria-current", "page"); else t.removeAttribute("aria-current");
			});
			document.title = (page === "home" ? "HAYDEX" : TABS.filter(function (t) { return t.id === page; })[0].label + " · HAYDEX");
		}
		if (projectId) openSheet(projectId); else closeSheet();
	};
	window.addEventListener("hashchange", route);
	route();
})();
