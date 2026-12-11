// Manualyst artifact kit: the modules an artifact page shares (lib/artkit.mjs inlines it for <!-- manualyst:kit -->).
// Declarative: data-mk-* attributes become a contents list, tabs, steps, filters, variant and
// motion controls. Inside the app's viewer (a hello answered by an ack) page refs become buttons
// that open the page viewer and data-mk-ask buttons put a question in the box; anywhere else
// (a download, a tab of its own) they stay plain text. API: prompts/artifact-kit.md.
(() => {
  "use strict";
  if (window.MK) return;
  const d = document, root = d.documentElement;
  const MK = (window.MK = { inApp: false, paused: false, variant: "" });
  const $$ = (s, el = d) => [...el.querySelectorAll(s)];
  const safe = (f) => { try { f(); } catch (e) { console.error("kit:", e); } };
  const make = (tag, props = {}, kids = []) => { const e = Object.assign(d.createElement(tag), props); e.append(...kids); return e; };
  const done = new Map();
  const once = (el, k) => { const s = done.get(k) || done.set(k, new WeakSet()).get(k); return s.has(el) ? false : !!s.add(el); };
  const fire = (el, name, detail) => el.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
  const list = (s) => String(s || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  let uid = 0;
  const idOf = (el, p) => el.id || (el.id = `${p}-${++uid}`);

  // ---- the bridge to the app: messages only, never data from it ----
  const post = (m) => { try { if (parent !== window) parent.postMessage({ manualyst: 1, ...m }, "*"); } catch {} };
  MK.openPage = (ref) => { ref = MK.ref(ref); if (MK.inApp && ref) post({ type: "openPage", ref }); return !!ref; };
  MK.ask = (text) => { text = String(text || "").trim().slice(0, 500); if (MK.inApp && text) post({ type: "ask", text }); };
  MK.print = () => safe(() => window.print());
  // One page id as the documents print it ("12", "iv", "A-12", "e880", "pdf-3", "sec-4"), and a
  // range: a dash and another id ("12-14", "pdf-3-pdf-5", "e878-80"). A dash inside an id is not one.
  const T = "(?:pdf-\\d{1,5}|sec-\\d{1,5}|[A-Za-z]{0,4}-?\\d{1,5}[A-Za-z]?|[ivxlcdm]{1,8})";
  const TO = `(?:\\s*[-\u2013]\\s*${T})?`;
  // "p. 12", "pp. 12-14", "PDF p. 3", "section 4", "pdf-3", "Alias:251" as one page ref ("12",
  // "pdf-3", "sec-4", "Alias:251"); a range opens its first page.
  MK.ref = (s, doc) => {
    s = String(s || "").trim();
    let a = "", m = /^([^:]{1,24}):(.+)$/.exec(s);
    if (m) { a = m[1].trim(); s = m[2].trim(); }
    let r = (m = new RegExp(`^(${T})${TO}$`, "i").exec(s)) ? m[1]
      : (m = /^pdf\s+pp?\.\s*(\d{1,5})/i.exec(s)) ? `pdf-${m[1]}`
      : (m = /^sections?\s+(\d{1,5})/i.exec(s)) ? `sec-${m[1]}`
      : (m = new RegExp(`^(?:pp?\\.|pages?)\\s*(${T})`, "i").exec(s)) ? m[1] : "";
    if (!r) return "";
    a = a || String(doc || "").trim();
    return a ? `${a}:${r}` : r;
  };
  // Page refs in plain text, [{at, text, ref}]: group 1 is the first page, the rest an optional range.
  // A recording's segment ("t-1230", at 12:30) is a ref on its own, like a section: only a time's
  // own id (minutes and seconds to 59, no leading zero; lib/segments.mjs), never "t-1275"; and a
  // code such as "T-800" is not one (the flag "i" would take it).
  const REF_TEXT = new RegExp(`\\b((?:PDF\\s+pp?\\.\\s*|sections?\\s+)\\d{1,5}|pp?\\.\\s*${T}|pdf-\\d{1,5}|sec-\\d{1,5}|t-(?:\\d|[1-5]\\d|[1-9][0-5]\\d)[0-5]\\d)${TO}\\b`, "gi");
  MK.refsIn = (t, doc) => [...String(t).matchAll(REF_TEXT)].filter((m) => !/^T-/.test(m[1])).map((m) => ({ at: m.index, text: m[0], ref: MK.ref(m[1], doc) })).filter((x) => x.ref);
  function refButton(el, ref) {
    el.classList.add("mk-ref");
    if (el.tagName !== "BUTTON") { el.setAttribute("role", "button"); el.tabIndex = 0; }
    el.title = "Open this page";
    el.addEventListener("click", (e) => { e.preventDefault(); MK.openPage(ref); });
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); MK.openPage(ref); } });
  }
  function upgradeRefs(scope = d) {
    for (const el of $$("[data-mk-page]", scope)) if (once(el, "Ref")) { const r = MK.ref(el.dataset.mkPage, el.closest("[data-mk-doc]")?.dataset.mkDoc); if (r) refButton(el, r); }
    for (const src of $$(".mk-src", scope)) {
      if (!once(src, "Src")) continue;
      const doc = src.closest("[data-mk-doc]")?.dataset.mkDoc;
      const walk = d.createTreeWalker(src, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walk.nextNode()) if (!walk.currentNode.parentElement.closest(".mk-ref,[data-mk-page],button,a")) nodes.push(walk.currentNode);
      for (const n of nodes) {
        const t = n.nodeValue, parts = [];
        let at = 0;
        for (const x of MK.refsIn(t, doc)) {
          const b = make("button", { type: "button", textContent: x.text });
          refButton(b, x.ref);
          parts.push(t.slice(at, x.at), b);
          at = x.at + x.text.length;
        }
        if (parts.length) { parts.push(t.slice(at)); n.replaceWith(...parts); }
      }
    }
  }
  addEventListener("message", (e) => {
    if (parent === window || e.source !== parent) return;
    const m = e.data;
    if (!m || m.manualyst !== 1) return;
    if (m.type === "ack" && !MK.inApp) { MK.inApp = true; root.classList.add("mk-in-app"); safe(upgradeRefs); fire(d, "mk:app"); }
    else if (m.type === "print") MK.print();
  });

  // ---- modules ----
  function toc(nav) {
    const secs = $$("section[id] h2, [data-mk-section] h2").map((h) => h.closest("section[id], [data-mk-section]")).filter((s, i, a) => a.indexOf(s) === i);
    if (!nav.children.length) {
      nav.setAttribute("aria-label", nav.getAttribute("aria-label") || "Contents");
      nav.append(make("ol", {}, secs.map((s) => make("li", {}, [make("a", { href: "#" + idOf(s, "sec"), textContent: s.querySelector("h2").textContent.trim() })]))));
    }
    const links = $$("a[href^='#']", nav);
    nav.addEventListener("click", (e) => {
      const a = e.target.closest("a[href^='#']"); if (!a) return;
      const t = d.getElementById(decodeURIComponent(a.hash.slice(1))); if (!t) return;
      e.preventDefault(); t.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
    });
    if (!("IntersectionObserver" in window)) return;
    const seen = new Map();
    const io = new IntersectionObserver((es) => {
      for (const x of es) seen.set(x.target, x.isIntersecting);
      const on = secs.find((s) => seen.get(s));
      if (!on) return;
      for (const a of links) { const hit = a.hash === "#" + on.id; a.classList.toggle("on", hit); if (hit) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); }
    }, { rootMargin: "0px 0px -60% 0px" });
    secs.forEach((s) => io.observe(s));
  }
  function tabs(box) {
    const panes = [...box.children].filter((c) => c.hasAttribute("data-mk-tab"));
    if (!panes.length) return;
    const bar = make("div", { className: "mk-tablist", role: "tablist" });
    const btns = panes.map((p, i) => {
      p.setAttribute("role", "tabpanel"); p.dataset.mkLabel = p.dataset.mkTab;
      const b = make("button", { type: "button", role: "tab", id: idOf(p, "tab") + "-t", textContent: p.dataset.mkTab || `Tab ${i + 1}` });
      b.setAttribute("aria-controls", p.id); p.setAttribute("aria-labelledby", b.id);
      b.onclick = () => pick(i, true);
      return b;
    });
    bar.addEventListener("keydown", (e) => {
      const i = btns.indexOf(d.activeElement); if (i < 0) return;
      const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (k) { e.preventDefault(); pick((i + k + btns.length) % btns.length, true); }
    });
    function pick(n, focus) {
      panes.forEach((p, i) => { p.hidden = i !== n; btns[i].setAttribute("aria-selected", String(i === n)); btns[i].tabIndex = i === n ? 0 : -1; });
      if (focus) btns[n].focus();
      fire(box, "mk:tab", { index: n, label: panes[n].dataset.mkTab });
    }
    bar.append(...btns); box.prepend(bar);
    pick(Math.max(0, panes.findIndex((p) => p.hasAttribute("data-mk-selected"))));
  }
  function steps(box) {
    const all = [...box.children].filter((c) => c.hasAttribute("data-mk-step"));
    if (!all.length) return;
    const n = all.length, fill = make("i"), label = make("span", { ariaLive: "polite" });
    const back = make("button", { type: "button", textContent: "Back" }), next = make("button", { type: "button", textContent: "Next" });
    all.forEach((s, i) => (s.dataset.mkLabel = `Step ${i + 1} of ${n}${s.dataset.mkStep ? ": " + s.dataset.mkStep : ""}`));
    box.prepend(make("div", { className: "mk-steps-head" }, [label, make("div", { className: "mk-steps-bar" }, [fill])]));
    box.append(make("div", { className: "mk-steps-nav" }, [back, next]));
    let at = 0;
    const go = (i) => {
      at = Math.max(0, Math.min(n - 1, i));
      all.forEach((s, k) => (s.hidden = k !== at));
      label.textContent = all[at].dataset.mkLabel; fill.style.width = `${((at + 1) / n) * 100}%`;
      back.disabled = at === 0; next.disabled = at === n - 1;
      fire(box, "mk:step", { index: at });
    };
    back.onclick = () => go(at - 1); next.onclick = () => go(at + 1);
    go(0);
  }
  function filter(box) {
    const items = $$("[data-mk-item]", box), input = make("input", { type: "search", className: "mk-filter-input", placeholder: box.dataset.mkFilter || "Filter" });
    input.setAttribute("aria-label", input.placeholder);
    const count = make("p", { className: "mk-filter-count", ariaLive: "polite" });
    const run = () => {
      const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      let shown = 0;
      for (const it of items) { const t = (it.textContent + " " + (it.dataset.mkItem || "")).toLowerCase(); const ok = words.every((w) => t.includes(w)); it.hidden = !ok; shown += ok; }
      count.textContent = words.length ? (shown ? `${shown} of ${items.length}` : "No matches") : "";
    };
    input.addEventListener("input", run);
    box.prepend(input, count);
  }
  function accordion(box) {
    box.addEventListener("toggle", (e) => { if (e.target.open) for (const o of $$(":scope > details", box)) if (o !== e.target) o.open = false; }, true);
  }
  const ctls = [];
  MK.setVariant = (v) => {
    MK.variant = String(v || "");
    const k = MK.variant.toLowerCase();
    root.dataset.mkVariant = MK.variant;
    for (const el of $$("[data-mk-only]")) el.classList.toggle("mk-off", !!k && !list(el.dataset.mkOnly).includes(k));
    for (const b of ctls) b.setAttribute("aria-pressed", String(b.value.toLowerCase() === k));
    fire(d, "mk:variant", { variant: MK.variant });
  };
  function variants(box) {
    const names = String(box.dataset.mkVariants).split(",").map((x) => x.trim()).filter(Boolean);
    box.classList.add("mk-seg"); box.setAttribute("role", "group");
    for (const v of names) { const b = make("button", { type: "button", value: v, textContent: v }); b.onclick = () => MK.setVariant(v); ctls.push(b); box.append(b); }
    if (!MK.variant) MK.setVariant(box.dataset.mkDefault || names[0] || "");
  }
  function legend(box) {
    if (box.children.length) return;
    box.classList.add("mk-legend");
    box.append(make("span", {}, [make("span", { className: "mk-ns", textContent: "not stated" }), " not stated in the documents"]),
      make("span", { className: "mk-ill", textContent: "drawn for illustration: a schematic, not the documents' figure" }));
  }
  // ---- motion: one pause for every animation; prefers-reduced-motion starts paused ----
  const motionBtns = [];
  let held = [];
  const label = () => { for (const b of motionBtns) { b.textContent = MK.paused ? "Play motion" : "Pause motion"; b.setAttribute("aria-pressed", String(MK.paused)); } };
  MK.setPaused = (p) => {
    if (MK.paused === !!p) return label();
    MK.paused = !!p;
    root.classList.toggle("mk-paused", MK.paused);
    // Only what was running is paused, and only that plays again: a finished animation stays finished.
    safe(() => { if (MK.paused) { held = d.getAnimations().filter((a) => a.playState === "running"); held.forEach((a) => a.pause()); } else { held.forEach((a) => a.play()); held = []; } });
    for (const s of $$("svg")) safe(() => (MK.paused ? s.pauseAnimations() : s.unpauseAnimations()));
    label();
    fire(d, "mk:motion", { paused: MK.paused });
  };
  // A requestAnimationFrame loop that stops while paused or hidden: fn(dt seconds, t ms).
  MK.loop = (fn) => {
    let last = 0;
    const tick = (t) => { const dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t; if (!MK.paused && !d.hidden) safe(() => fn(dt, t)); else last = 0; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  };
  function motion(el) {
    const b = el.tagName === "BUTTON" ? el : el.appendChild(make("button", { type: "button" }));
    b.classList.add("mk-motion"); b.onclick = () => MK.setPaused(!MK.paused);
    motionBtns.push(b); label();
  }
  // An "Ask about this" button: its text, or a question about its section, put in the app's box (never sent).
  function askBtn(b) {
    const about = () => b.closest("section, [data-mk-section]")?.querySelector("h2, h3")?.textContent.trim() || d.title;
    b.addEventListener("click", () => MK.ask(b.dataset.mkAsk || `Tell me more about "${about()}".`));
  }
  // ---- print: every module open, then back as it was ----
  let closed = [];
  addEventListener("beforeprint", () => { closed = $$("details:not([open])"); closed.forEach((x) => (x.open = true)); });
  addEventListener("afterprint", () => { closed.forEach((x) => (x.open = false)); closed = []; });

  MK.init = (scope = d) => {
    const each = (s, f, k) => $$(s, scope).forEach((el) => once(el, k) && safe(() => f(el)));
    each("[data-mk-toc]", toc, "Toc"); each("[data-mk-tabs]", tabs, "Tabs"); each("[data-mk-steps]", steps, "Steps");
    each("[data-mk-filter]", filter, "Filt"); each("[data-mk-accordion]", accordion, "Acc"); each("[data-mk-variants]", variants, "Var");
    each("[data-mk-legend]", legend, "Leg"); each("[data-mk-motion]", motion, "Mot"); each("[data-mk-ask]", askBtn, "Ask");
    if (MK.inApp) safe(() => upgradeRefs(scope));
  };
  const start = () => {
    MK.init();
    if (calm()) MK.setPaused(true);
    post({ type: "hello" });
  };
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", start); else start();
})();
