// clips.ts: one controller for every looping clip on a page (PhoneClip, TermClip): plays the version
// for the current theme only while it is in view, never on its own with reduced motion, pauses when the
// tab is hidden, and its button pauses or plays it.
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clips = [...document.querySelectorAll<HTMLElement>("[data-clip]")];
  type S = { inView: boolean; userPaused: boolean; userStarted: boolean };
  const state = new WeakMap<HTMLElement, S>();
  const visibleVideo = (c: HTMLElement) =>
    [...c.querySelectorAll<HTMLVideoElement>("video")].find((v) => getComputedStyle(v).display !== "none") ?? null;

  // Clips wait for the page to finish loading (fonts, the hero image) and an idle moment, so a video never
  // competes with what the visitor sees first.
  let ready = false;
  // Posters too: they get their src only after load, so they never compete with the text and fonts that
  // make up the first paint (they stay loading="lazy", so far ones still wait for the scroll).
  const posters = () => document.querySelectorAll<HTMLImageElement>("img.poster[data-src]").forEach((i) => { i.src = i.dataset.src!; i.removeAttribute("data-src"); });
  const start = () => { ready = true; clips.forEach(update); };
  if (document.readyState === "complete") posters(); else window.addEventListener("load", posters, { once: true });
  const whenIdle = () => ("requestIdleCallback" in window ? (window as any).requestIdleCallback(start, { timeout: 1500 }) : setTimeout(start, 300));
  if (document.readyState === "complete") whenIdle(); else window.addEventListener("load", whenIdle, { once: true });

  function update(c: HTMLElement) {
    const s = state.get(c)!;
    const btn = c.querySelector<HTMLButtonElement>("[data-clip-btn]")!;
    const shown = visibleVideo(c);
    for (const v of c.querySelectorAll<HTMLVideoElement>("video")) if (v !== shown && !v.paused) v.pause();
    const play = ready && !!shown && s.inView && !s.userPaused && !(reduce.matches && !s.userStarted);
    if (shown && play) shown.play().then(() => { c.dataset.started = "1"; }).catch(() => {});
    else if (shown && !shown.paused) shown.pause();
    btn.dataset.state = play ? "playing" : "paused";
    btn.setAttribute("aria-label", play ? "Pause video" : "Play video");
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const c = e.target as HTMLElement;
        state.get(c)!.inView = e.isIntersecting;
        update(c);
      }
    },
    { threshold: 0.35 },
  );

  for (const c of clips) {
    state.set(c, { inView: false, userPaused: false, userStarted: false });
    io.observe(c);
    c.querySelector("[data-clip-btn]")!.addEventListener("click", () => {
      const s = state.get(c)!;
      const playing = c.querySelector<HTMLElement>("[data-clip-btn]")!.dataset.state === "playing";
      s.userPaused = playing;
      s.userStarted = !playing;
      ready = true;
      update(c);
    });
  }
  const all = () => clips.forEach(update);
  document.addEventListener("manualyst:theme", all);
  reduce.addEventListener("change", all);
  document.addEventListener("visibilitychange", () => { if (document.hidden) clips.forEach((c) => visibleVideo(c)?.pause()); else all(); });
