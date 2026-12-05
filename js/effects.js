/* Hero spektrum animasyonu + scroll ile belirme */
(() => {
  const canvas = document.querySelector(".hero__canvas");
  if (canvas) initSpectrum(canvas);
  initReveal();

  function initSpectrum(canvas) {
    const hero = canvas.closest(".hero");
    const ctx = canvas.getContext("2d");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const css = getComputedStyle(document.documentElement);
    const c1 = css.getPropertyValue("--accent").trim();
    const c2 = css.getPropertyValue("--accent-2").trim();
    const m = { x: 0.5, tx: 0.5, a: 0, ta: 0 };
    let w = 0, h = 0, n = 0, grad, raf = 0, running = false, inView = true;

    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      n = Math.max(24, Math.min(110, Math.floor(w / 14)));
      const span = h * 0.34;
      grad = ctx.createLinearGradient(0, h / 2 - span, 0, h / 2 + span);
      grad.addColorStop(0, c2);
      grad.addColorStop(0.35, c1);
      grad.addColorStop(0.65, c1);
      grad.addColorStop(1, c2);
      draw(2);
    }

    function draw(t) {
      m.x += (m.tx - m.x) * 0.12;
      m.a += (m.ta - m.a) * 0.06;
      ctx.clearRect(0, 0, w, h);
      const step = w / n, maxH = h * 0.34, cy = h / 2;
      ctx.lineWidth = Math.max(2, step * 0.5);
      ctx.lineCap = "round";
      ctx.strokeStyle = grad;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = i / (n - 1);
        const v = 0.5 + 0.5 * (0.55 * Math.sin(x * 9 + t * 1.3) + 0.3 * Math.sin(x * 23 - t * 2.1) + 0.15 * Math.sin(x * 47 + t * 3.4));
        const d = x - m.x;
        const g = m.a * Math.exp(-(d * d) / 0.012);
        const hh = Math.min(1, 0.1 + 0.9 * v * (1 - 0.5 * x) + 0.6 * g) * maxH;
        const px = step * (i + 0.5);
        ctx.moveTo(px, cy - hh);
        ctx.lineTo(px, cy + hh);
      }
      ctx.stroke();
    }

    function frame(now) {
      draw(now / 1000);
      raf = requestAnimationFrame(frame);
    }
    function start() {
      if (running || reduce.matches || document.hidden || !inView) return;
      running = true;
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      inView ? start() : stop();
    }).observe(hero);
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
    reduce.addEventListener("change", () => {
      if (reduce.matches) {
        stop();
        draw(2);
      } else start();
    });
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      m.tx = (e.clientX - r.left) / r.width;
      m.ta = 1;
    });
    hero.addEventListener("pointerleave", () => (m.ta = 0));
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
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
    );
    els.forEach((el) => io.observe(el));
  }
})();
