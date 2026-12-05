/* Öğrenci girişi: parola doğrulama + geçiş animasyonu. İstemci tarafı kontrol, gerçek güvenlik değildir. */
(() => {
  const dlg = document.getElementById("ogrenci-girisi");
  if (!dlg || !dlg.showModal) return;

  const HASH = "96a8f450d77df2f545ce45f0b836a3812452ec217e2887ba75858a4cee1543c4";
  const SECRET_SRC = "js/casino.js";

  const form = dlg.querySelector("#login-form");
  const input = dlg.querySelector("#login-pass");
  const msg = dlg.querySelector("#login-msg");
  let busy = false;

  const norm = (s) => s.normalize("NFD").replace(/\u0307/g, "").trim().toLowerCase();
  const sha256 = async (s) => {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  };
  const loadScript = (src) =>
    new Promise((res, rej) => {
      if (window.openCasino) return res();
      const s = document.createElement("script");
      s.src = src;
      s.onload = res;
      s.onerror = rej;
      document.head.append(s);
    });

  function reset() {
    form.reset();
    msg.textContent = "";
    input.removeAttribute("aria-invalid");
  }

  function fail(text) {
    msg.textContent = text;
    input.setAttribute("aria-invalid", "true");
    dlg.classList.remove("is-shake");
    void dlg.offsetWidth;
    dlg.classList.add("is-shake");
    input.select();
    input.focus();
  }

  /* Ekran kararır, ses dalgası glitch olur */
  function glitchIn() {
    const el = document.createElement("div");
    el.className = "glitch";
    el.setAttribute("aria-hidden", "true");
    const cv = document.createElement("canvas");
    el.append(cv);
    document.body.append(el);

    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const W = (cv.width = Math.round(innerWidth * dpr));
    const H = (cv.height = Math.round(innerHeight * dpr));
    const ctx = cv.getContext("2d");
    const css = getComputedStyle(document.documentElement);
    const passes = [
      [css.getPropertyValue("--accent").trim(), -1],
      [css.getPropertyValue("--accent-2").trim(), 1],
    ];
    const D = 1500;

    function draw(t) {
      const cy = H / 2;
      const g = t < 0.25 ? 0 : Math.min(1, (t - 0.25) / 0.5);
      const swell = Math.sin(Math.min(t / 0.5, 1) * Math.PI / 2);
      const amp = H * 0.16 * (t < 0.8 ? 0.3 + 0.7 * swell : 1 - (t - 0.8) / 0.2);

      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineWidth = 2.5 * dpr;
      ctx.lineJoin = "round";
      for (const [col, dir] of passes) {
        ctx.strokeStyle = col;
        ctx.beginPath();
        const off = dir * g * 14 * dpr * (0.4 + Math.random() * 0.6);
        for (let x = 0; x <= W; x += 6 * dpr) {
          const u = x / W;
          const env = Math.pow(Math.sin(Math.PI * u), 1.5);
          const wave = Math.sin(u * 22 + t * 30) * 0.6 + Math.sin(u * 61 - t * 50) * 0.4;
          const y = cy + wave * amp * env + g * (Math.random() - 0.5) * amp * 0.8;
          x === 0 ? ctx.moveTo(x + off, y) : ctx.lineTo(x + off, y);
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";

      const slices = Math.floor(g * 7);
      for (let i = 0; i < slices; i++) {
        const sh = Math.random() * H * 0.12 + 4 * dpr;
        const sy = Math.random() * (H - sh);
        const sx = (Math.random() - 0.5) * W * 0.25 * g;
        ctx.drawImage(cv, 0, sy, W, sh, sx, sy, W, sh);
      }
    }

    const done = new Promise((resolve) => {
      requestAnimationFrame(() => el.classList.add("is-on"));
      const t0 = performance.now();
      (function frame(now) {
        const t = Math.min((now - t0) / D, 1);
        draw(t);
        t < 1 ? requestAnimationFrame(frame) : resolve();
      })(t0);
    });
    return { el, done };
  }

  async function unlock() {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fx = reduce ? null : glitchIn();
    try {
      await Promise.all([loadScript(SECRET_SRC), fx && fx.done]);
      window.openCasino();
    } catch (_) {
      /* yüklenemezse sessizce sayfaya dön */
    }
    if (fx) {
      fx.el.classList.remove("is-on");
      setTimeout(() => fx.el.remove(), 500);
    }
  }

  document.querySelectorAll("[data-login]").forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      dlg.showModal();
      input.focus();
    })
  );
  dlg.addEventListener("click", (e) => e.target === dlg && dlg.close());
  dlg.querySelector("[data-close]").addEventListener("click", () => dlg.close());
  dlg.addEventListener("close", reset);
  dlg.addEventListener("animationend", () => dlg.classList.remove("is-shake"));
  input.addEventListener("input", () => {
    msg.textContent = "";
    input.removeAttribute("aria-invalid");
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!(window.crypto && crypto.subtle)) return fail("Giriş şu an kullanılamıyor.");
    busy = true;
    try {
      const ok = (await sha256(norm(input.value))) === HASH;
      if (!ok) return fail("Parola yanlış.");
      dlg.close();
      await unlock();
    } finally {
      busy = false;
    }
  });
})();
