/*
	HAYDEX 3D portfolio: the words.
	Builds every chapter from app/data.js, so the text has one source and stays real HTML.
	It runs before the 3D stage and does not depend on it: if WebGL never starts, this is still a readable page.
*/
(function () {
	"use strict";
	var D = window.HAYDEX;
	if (!D) return;

	var $ = function (s, r) { return (r || document).querySelector(s); };
	var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
	var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
	/* A page that carries its images inside it (window.HAYDEX_ASSETS) can swap any path for a data URI. */
	var asset = function (p) { return (window.HAYDEX_ASSETS && window.HAYDEX_ASSETS[p]) || p; };
	var now = new Date(), thisYear = now.getFullYear();
	var years = function (a, b) { return a === b ? String(a) : a + " – " + (b == null ? "now" : b); };
	var when = function (e) { return e.when || years(e.start, e.end); };          // an entry may carry its own wording, such as "Aug 2023 – now"
	var pad = function (n) { return (n < 10 ? "0" : "") + n; };

	$$("img[data-asset]").forEach(function (img) { var src = img.getAttribute("src"), to = asset(src); if (to !== src) img.src = to; });

	/* ---------- Start ---------- */
	var P = D.person;
	$("#greeting").textContent = P.greeting;
	var cut = P.title.indexOf(",");
	$("#title").innerHTML = cut > 0 ? esc(P.title.slice(0, cut + 1)) + " <em>" + esc(P.title.slice(cut + 1).trim()) + "</em>" : esc(P.title);
	$("#lede").textContent = P.lede;
	$("#now").textContent = P.now;
	var coord = function (p) { return Math.abs(p.lat).toFixed(2) + "°" + (p.lat >= 0 ? "N" : "S") + " " + Math.abs(p.lon).toFixed(2) + "°" + (p.lon >= 0 ? "E" : "W"); };
	var first = D.places[0], last = D.places[D.places.length - 1];
	if (first && first.lat != null) $("#route").innerHTML = esc(first.label) + " <span>" + coord(first) + "</span> &nbsp;→&nbsp; " + esc(last.label) + " <span>" + coord(last) + "</span>";

	/* ---------- About ---------- */
	$("#story").innerHTML = P.story.map(function (t, i) { return '<p data-rv style="--i:' + (i + 1) + '">' + esc(t) + "</p>"; }).join("");
	var since = P.since || Math.min.apply(null, D.experience.map(function (e) { return e.start; }));
	var papers = D.publications || [];
	var masters = D.journey.filter(function (j) { return /master/i.test(j.role); }).length;
	var countries = {};
	D.places.forEach(function (p) { countries[p.country] = 1; });
	var fact = function (n, label) { return "<div><dt>" + n + "</dt><dd>" + esc(label) + "</dd></div>"; };
	$("#facts").innerHTML =
		fact(thisYear - since, "years building for the web") +
		fact(masters, "Master's degrees") +
		(papers.length ? fact(papers.length, "co-authored papers") : fact(D.projects.length, "projects in this portfolio")) +
		fact(D.places.length, "cities called home");
	var mottoHtml = esc(P.motto).replace(/([+=])/g, "<b>$1</b>");
	$("#motto").innerHTML = mottoHtml;
	$("#motto-foot").textContent = P.motto;
	var count = Object.keys(countries).length, words = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
	var word = function (n) { return words[n] || String(n); };
	$("#journey-title").innerHTML = esc(word(D.places.length)) + " cities, <em>" + esc(word(count).toLowerCase()) + " countries.</em>";

	/* ---------- Experience ---------- */
	$("#experience-cards").innerHTML = D.experience.map(function (e, i) {
		return '<li class="card' + (i === 0 ? " is-active" : "") + '" data-step="' + i + '">' +
			'<p class="card__meta">' + esc(when(e)) + "</p>" +
			"<h3>" + esc(e.role) + "</h3>" +
			'<p class="card__org">' + esc(e.org) + (e.where ? " · " + esc(e.where) : "") + "</p>" +
			"<p>" + esc(e.summary) + "</p>" +
			(e.points && e.points.length ? '<ul class="points">' + e.points.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul>" : "") +
			(e.stack && e.stack.length ? '<ul class="chips" aria-label="Tools used">' + e.stack.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ul>" : "") +
		"</li>";
	}).join("");
	$("#experience-steps").innerHTML = D.experience.map(function (e, i) {
		return '<button type="button" data-go="' + i + '" aria-label="' + esc(e.org + ", " + when(e)) + '">' + pad(i + 1) + "</button>";
	}).join("");

	/* ---------- Work ---------- */
	var byId = {}, catById = {};
	D.projects.forEach(function (p) { byId[p.id] = p; });
	D.categories.forEach(function (c) { catById[c.id] = c; });
	var featured = (D.featured || []).map(function (id) { return byId[id]; }).filter(Boolean);
	var meta = function (p) { return [p.org, p.year].filter(Boolean).join(" · "); };
	$("#work-cards").innerHTML = featured.map(function (p, i) {
		return '<li class="card' + (i === 0 ? " is-active" : "") + '" data-step="' + i + '">' +
			'<p class="card__meta">' + pad(i + 1) + " / " + pad(featured.length) + " · " + esc(catById[p.cat] ? catById[p.cat].label : "") + "</p>" +
			"<h3>" + esc(p.title) + "</h3>" +
			(meta(p) ? '<p class="card__org">' + esc(meta(p)) + "</p>" : "") +
			"<p>" + esc(p.text) + "</p>" +
			(p.link ? '<a class="btn btn--ghost" href="' + esc(p.link) + '" target="_blank" rel="noopener">' + esc(p.linkLabel || "Open") + " ↗</a>" : "") +
		"</li>";
	}).join("");
	$("#work-steps").innerHTML = featured.map(function (p, i) {
		return '<button type="button" data-go="' + i + '" aria-label="' + esc(p.title) + '">' + pad(i + 1) + "</button>";
	}).join("");

	$("#index-groups").innerHTML = D.categories.map(function (c) {
		var list = D.projects.filter(function (p) { return p.cat === c.id; });
		return '<div class="index__group"><h3>' + esc(c.label) + "</h3><p>" + esc(c.blurb) + '</p><ul class="rows">' + list.map(function (p) {
			var title = p.link ? '<a href="' + esc(p.link) + '" target="_blank" rel="noopener">' + esc(p.title) + " ↗</a>" : '<span class="row__title">' + esc(p.title) + "</span>";
			return "<li>" + title + "<small>" + esc(p.year || "") + "</small></li>";
		}).join("") + "</ul></div>";
	}).join("") + (papers.length ? '<div class="index__group index__group--wide"><h3>Publications</h3><p>Papers I co-authored at the COSMOS Research Center.</p><ul class="rows rows--papers">' + papers.map(function (p) {
		var title = p.link ? '<a href="' + esc(p.link) + '" target="_blank" rel="noopener">' + esc(p.title) + " ↗</a>" : '<span class="row__title">' + esc(p.title) + "</span>";
		return "<li>" + title + "<small>" + esc([p.venue + " " + p.year, p.note].filter(Boolean).join(" · ")) + "</small></li>";
	}).join("") + "</ul></div>" : "");

	/* ---------- Toolbox ---------- */
	$("#skills-cards").innerHTML = D.tools.map(function (g, i) {
		return '<li class="card' + (i === 0 ? " is-active" : "") + '" data-step="' + i + '">' +
			'<p class="card__meta">' + pad(i + 1) + " / " + pad(D.tools.length) + "</p>" +
			"<h3>" + esc(g.group) + "</h3>" +
			(g.note ? '<p class="card__note">' + esc(g.note) + "</p>" : "") +
			'<p class="count">' + g.items.length + " stars in this constellation.</p>" +
			'<ul class="toollist">' + g.items.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" +
		"</li>";
	}).join("");
	$("#skills-steps").innerHTML = D.tools.map(function (g, i) {
		return '<button type="button" data-go="' + i + '">' + esc(g.group) + "</button>";
	}).join("");

	/* ---------- Journey ---------- */
	$("#journey-cards").innerHTML = D.places.map(function (pl, i) {
		var stops = D.journey.filter(function (j) { return j.place === pl.id; }).sort(function (a, b) { return a.start - b.start; });
		return '<li class="card' + (i === 0 ? " is-active" : "") + '" data-step="' + i + '">' +
			'<p class="card__meta">Stop ' + (i + 1) + " of " + D.places.length + "</p>" +
			"<h3>" + esc(pl.label) + ", " + esc(pl.country) + "</h3>" +
			(pl.lat != null ? '<p class="coords">' + coord(pl) + "</p>" : "") +
			'<ul class="entries">' + stops.map(function (j) {
				return "<li><time>" + esc(when(j)) + "</time><div><strong>" + esc(j.title) + "</strong><span>" + esc(j.role) + "</span>" + (j.note ? '<span class="entry__note">' + esc(j.note) + "</span>" : "") + "</div></li>";
			}).join("") + "</ul>" +
		"</li>";
	}).join("");
	$("#journey-steps").innerHTML = D.places.map(function (pl, i) {
		return '<button type="button" data-go="' + i + '">' + esc(pl.label) + "</button>";
	}).join("");

	/* ---------- Contact ---------- */
	$("#channels").innerHTML = D.contact.map(function (c) {
		var external = /^https?:/.test(c.href);
		var value = external ? '<a class="v" href="' + esc(c.href) + '" target="_blank" rel="noopener">' + esc(c.value) + " ↗</a>" : '<a class="v" href="' + esc(c.href) + '">' + esc(c.value) + "</a>";
		return '<li><span class="k">' + esc(c.label) + "</span>" + value + (c.copy ? '<button class="copy" type="button" data-copy="' + esc(c.copy) + '">Copy</button>' : "<span></span>") + "</li>";
	}).join("");
	if (P.mars) { $("#mars").href = P.mars; }
	$("#year").textContent = thisYear;

	document.addEventListener("click", function (e) {
		var b = e.target.closest && e.target.closest("[data-copy]");
		if (!b) return;
		var done = function (t) { b.textContent = t; setTimeout(function () { b.textContent = "Copy"; }, 1600); };
		try { navigator.clipboard.writeText(b.getAttribute("data-copy")).then(function () { done("Copied"); }, function () { done("Select it"); }); }
		catch (err) { done("Select it"); }
	});

	/* ---------- Menu and in-page links ---------- */
	var menu = $("#menu"), nav = $("#nav");
	var setMenu = function (open) { nav.classList.toggle("is-open", open); menu.setAttribute("aria-expanded", String(open)); menu.textContent = open ? "Close" : "Menu"; };
	menu.addEventListener("click", function () { setMenu(!nav.classList.contains("is-open")); });
	document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
	var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	document.addEventListener("click", function (e) {
		var a = e.target.closest && e.target.closest('a[href^="#"]');
		if (!a) return;
		var target = document.getElementById(a.getAttribute("href").slice(1));
		if (!target) return;
		e.preventDefault();
		setMenu(false);
		// the 3D stage, when it runs, knows where each chapter really starts
		if (window.HAYDEX_PAGE && window.HAYDEX_PAGE.goTo) window.HAYDEX_PAGE.goTo(target.id);
		else target.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
		if (history.replaceState) { try { history.replaceState(null, "", "#" + target.id); } catch (err) { /* sandboxed */ } }
	});

	/* ---------- Hand over to the 3D stage ---------- */
	var PAGE = window.HAYDEX_PAGE = { asset: asset, featured: featured, thisYear: thisYear, now: thisYear + now.getMonth() / 12, calm: calm, live: false };
	var root = document.documentElement;
	[["experience", D.experience.length], ["work", featured.length], ["skills", D.tools.length], ["journey", D.places.length]].forEach(function (s) {
		document.getElementById(s[0]).style.setProperty("--n", s[1]);
	});
	// Lay the page out for the stage straight away when the browser can run it, so nothing jumps when it starts.
	var canGL = false;
	try { canGL = !!document.createElement("canvas").getContext("webgl2"); } catch (err) { canGL = false; }
	if (canGL) {
		root.classList.add("is-live");
		setTimeout(function () { if (!PAGE.live) root.classList.remove("is-live"); }, 15000);      // the stage never arrived: back to the plain page
	}
	var rv = $$("[data-rv]");
	if ("IntersectionObserver" in window) {
		var io = new IntersectionObserver(function (entries) {
			entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("rv-in"); io.unobserve(en.target); } });
		}, { rootMargin: "0px 0px -8% 0px" });
		rv.forEach(function (el) { io.observe(el); });
	} else rv.forEach(function (el) { el.classList.add("rv-in"); });
})();
