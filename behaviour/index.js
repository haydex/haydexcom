/*
	HAYDEX 2026
	Navigation, image viewer, copy buttons and small touches. No dependencies.
*/
(function () {
	"use strict";

	var $ = function (sel, root) { return (root || document).querySelector(sel); };
	var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

	/* Current year in the footer */
	$$("[data-year]").forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

	/* Masthead border once the page scrolls */
	var masthead = $(".masthead");
	var onScroll = function () {
		if (masthead) masthead.classList.toggle("is-scrolled", window.scrollY > 8);
	};
	window.addEventListener("scroll", onScroll, { passive: true });
	onScroll();

	/* Mobile menu */
	var toggle = $(".nav-toggle");
	var nav = $("#site-nav");
	if (toggle && nav) {
		var setOpen = function (open) {
			toggle.setAttribute("aria-expanded", open ? "true" : "false");
			nav.classList.toggle("is-open", open);
		};
		toggle.addEventListener("click", function () {
			setOpen(toggle.getAttribute("aria-expanded") !== "true");
		});
		$$("a", nav).forEach(function (a) { a.addEventListener("click", function () { setOpen(false); }); });
		document.addEventListener("keydown", function (e) { if (e.key === "Escape") setOpen(false); });
	}

	/* Highlight the section in view */
	if ("IntersectionObserver" in window && nav) {
		var links = {};
		$$("a[href^='#']", nav).forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
		var spy = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) {
				if (!entry.isIntersecting) return;
				Object.keys(links).forEach(function (id) { links[id].classList.remove("is-active"); });
				var link = links[entry.target.id];
				if (link) link.classList.add("is-active");
			});
		}, { rootMargin: "-45% 0px -50% 0px" });
		Object.keys(links).forEach(function (id) {
			var section = document.getElementById(id);
			if (section) spy.observe(section);
		});
	}

	/* Screenshots that fail to load fall back to a drawn placeholder */
	$$(".shot img").forEach(function (img) {
		var fail = function () { img.parentNode.classList.add("is-missing"); };
		if (img.complete && img.naturalWidth === 0) fail();
		img.addEventListener("error", fail);
	});

	/* Copy buttons */
	$$("[data-copy]").forEach(function (btn) {
		btn.addEventListener("click", function () {
			var text = btn.getAttribute("data-copy");
			var done = function () {
				var label = btn.textContent;
				btn.textContent = "Copied";
				btn.classList.add("is-done");
				setTimeout(function () { btn.textContent = label; btn.classList.remove("is-done"); }, 1600);
			};
			var fallback = function () {
				var value = btn.parentNode.querySelector(".channel__value");
				if (!value) return;
				var range = document.createRange();
				range.selectNodeContents(value);
				var sel = window.getSelection();
				sel.removeAllRanges();
				sel.addRange(range);
			};
			try {
				navigator.clipboard.writeText(text).then(done, fallback);
			} catch (err) {
				fallback();
			}
		});
	});

	/* Image viewer */
	var box = $(".lightbox");
	if (box && typeof box.showModal === "function") {
		var img = $(".lightbox__img", box);
		var caption = $(".lightbox__caption", box);
		var stage = $(".lightbox__stage", box);
		var set = [];
		var index = 0;

		var show = function (i) {
			index = (i + set.length) % set.length;
			var tile = set[index];
			img.src = tile.getAttribute("data-full");
			img.alt = tile.getAttribute("data-caption") || "";
			caption.textContent = tile.getAttribute("data-caption") || "";
			stage.scrollTop = 0;
		};

		$$(".tile[data-full]").forEach(function (tile) {
			tile.addEventListener("click", function () {
				var gallery = tile.closest("[data-gallery]");
				set = gallery ? $$(".tile[data-full]", gallery) : [tile];
				show(set.indexOf(tile));
				box.showModal();
			});
		});

		box.addEventListener("click", function (e) {
			var action = e.target.getAttribute && e.target.getAttribute("data-lb");
			if (action === "close") box.close();
			else if (action === "prev") show(index - 1);
			else if (action === "next") show(index + 1);
			else if (e.target === box || e.target === stage) box.close();
		});
		box.addEventListener("keydown", function (e) {
			if (e.key === "ArrowLeft") show(index - 1);
			if (e.key === "ArrowRight") show(index + 1);
		});
		box.addEventListener("close", function () { img.removeAttribute("src"); });
	}
})();
