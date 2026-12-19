(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";

  // Tabs: arrow keys move between them, Home and End jump.
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const select = (tab, focus) => {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute("aria-controls"));
      panel.hidden = !on;
      if (on && !reduce) { panel.classList.remove("in"); void panel.offsetWidth; panel.classList.add("in"); }
    });
    if (focus) tab.focus();
  };
  const hash = (location.hash.match(/^#preview-(\w+)$/) || [])[1];
  const fromHash = hash && tabs.find(t => t.id === "tab-" + hash);
  if (fromHash) select(fromHash);
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => { select(t); history.replaceState(null, "", "#preview-" + t.id.slice(4)); });
    t.addEventListener("keydown", e => {
      const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (k === undefined) return;
      e.preventDefault(); select(tabs[(k + tabs.length) % tabs.length], true);
    });
  });

  // Demo echo test: made-up numbers, animated meters.
  const run = document.getElementById("try-run");
  if (run) run.addEventListener("click", () => {
    const w = db => Math.max(2, Math.min(100, (db + 95) / 75 * 100)) + "%";
    run.disabled = true; run.textContent = "Testing… stay quiet";
    ["m-raw", "m-ec"].forEach(id => document.getElementById(id).style.width = "0");
    document.getElementById("try-out").textContent = "Playing test sound…";
    setTimeout(() => {
      document.getElementById("m-raw").style.width = w(-31.2); document.getElementById("v-raw").textContent = "-31.2 dB";
      document.getElementById("m-ec").style.width = w(-58.4); document.getElementById("v-ec").textContent = "-58.4 dB";
      document.getElementById("try-out").textContent = "Good: the canceller removes 27.2 dB of speaker sound. Demo numbers, not a measurement of your machine.";
      run.disabled = false; run.textContent = "Run it again";
    }, reduce ? 0 : 1100);
  });

  // Copy buttons.
  const status = Object.assign(document.createElement("p"), { className: "sr-only" }); status.setAttribute("role", "status"); document.body.append(status);
  const live = m => { status.textContent = ""; setTimeout(() => status.textContent = m, 30); };
  document.querySelectorAll(".copy").forEach(b => b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied"; live("Copied to clipboard"); }
    catch (e) { const r = document.createRange(); r.selectNodeContents(b.parentElement.querySelector("code")); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = "Selected"; live("Command selected, press Control C to copy"); }
    setTimeout(() => b.textContent = "Copy", 1600);
  }));

  // Reveal on scroll.
  const items = document.querySelectorAll(".reveal");
  if (reduce || !("IntersectionObserver" in window)) items.forEach(i => i.classList.add("seen"));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("seen"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    items.forEach((el, i) => { el.style.transitionDelay = Math.min(i % 4, 3) * 60 + "ms"; io.observe(el); });
  }
})();
