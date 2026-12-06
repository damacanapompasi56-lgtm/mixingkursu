/* LUFS metre (hero) + scroll ile belirme */
(() => {
  const meter = document.querySelector("[data-meter]");
  if (meter) initMeter(meter);
  initReveal();

  function initMeter(root) {
    const N = 40, MIN = -40;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const rows = {};

    ["m", "s", "i"].forEach((k) => {
      const bar = root.querySelector(`[data-bar="${k}"]`);
      for (let i = 0; i < N; i++) {
        const s = document.createElement("span");
        s.className = "seg " + (i < 26 ? "seg--a" : i < 31 ? "seg--o" : "seg--r");
        bar.append(s);
      }
      rows[k] = { segs: bar.children, n: 0, val: root.querySelector(`[data-val="${k}"]`) };
    });

    const fmt = (v) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(1).replace(".", ",");

    function set(k, v) {
      const r = rows[k];
      const n = Math.max(0, Math.min(N, Math.round(v - MIN)));
      for (let i = Math.min(n, r.n); i < Math.max(n, r.n); i++) r.segs[i].classList.toggle("is-on", i < n);
      r.n = n;
    }
    function show(m, s, i) {
      rows.m.val.textContent = fmt(m);
      rows.s.val.textContent = fmt(s);
      rows.i.val.textContent = fmt(i);
    }
    function still() {
      set("m", -14); set("s", -14); set("i", -14);
      show(-14, -14, -14);
    }

    let t = 0, last = 0, acc = 0, raf = 0, running = false, inView = true;
    let s = -18, integ = -24, m = -14;

    function tick(now) {
      raf = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      t += dt;
      const base = -14 + 3.2 * Math.sin(t * 1.3) + 2 * Math.sin(t * 3.1 + 1.2) + 1.1 * Math.sin(t * 7.7);
      const kick = Math.pow(Math.max(0, Math.sin(t * 5.2)), 8) * 2;
      m = base + kick + (Math.random() - 0.5) * 0.8;
      s += (m - s) * Math.min(1, dt / 2.2);
      integ += (-14 - 0.05 * Math.sin(t * 0.4) - integ) * Math.min(1, dt / 5);
      set("m", m); set("s", s); set("i", integ);
      acc += dt;
      if (acc > 0.12) { acc = 0; show(m, s, integ); }
    }
    function start() {
      if (running || reduce.matches || document.hidden || !inView) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
    function stop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    if (reduce.matches) still(); else { set("m", m); set("s", s); set("i", integ); }
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; inView ? start() : stop(); }).observe(root);
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
    reduce.addEventListener("change", () => (reduce.matches ? (stop(), still()) : start()));
  }

  function initReveal() {
    const els = document.querySelectorAll("[data-reveal]");
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          en.target.classList.add("is-visible");
          io.unobserve(en.target);
        }),
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    els.forEach((el) => io.observe(el));
  }
})();
