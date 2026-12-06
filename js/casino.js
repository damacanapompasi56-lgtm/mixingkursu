/* ALİKEMAL CASINO — şaka amaçlı SANAL BAKİYE oyunu. Gerçek para, ödeme, kart, kayıt, dış bağlantı yok.
   Yalnızca parola doğrulandıktan sonra js/login.js tarafından dinamik yüklenir. */
(() => {
  "use strict";

  const NOTE = "Sanal bakiye, gerçek para yok. Sadece şaka.";
  const CSS_HREF = "css/casino.css";
  const FONT_HREF = "https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;700;800&family=Lilita+One&display=swap";
  const BETS = [100, 200, 500, 1000, 2000, 5000, 10000]; // kuruş
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Rastgelelik: crypto.getRandomValues ---------- */
  const pool = new Uint32Array(256);
  let pi = 256;
  function rand() {
    if (pi >= 256) { crypto.getRandomValues(pool); pi = 0; }
    return pool[pi++] / 4294967296;
  }
  const randInt = (n) => Math.floor(rand() * n);

  /* ---------- Şeker Patlaması motoru (RTP ≈ %95, 8M dönüş simülasyonu) ---------- */
  function createEngine(rand, cfg) {
    const COLS = 6, ROWS = 5, NS = 9, SCAT = 9, BOMB0 = 100, CAP = 5000;
    const W = cfg.W;
    const W_SCAT = cfg.wScat;
    const W_BOMB = cfg.wBomb;
    const BOMB_VALS = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 50, 100];
    const BOMB_W = [34, 22, 14, 10, 6, 5, 3.5, 2.2, 1.4, 0.9, 0.5, 0.15, 0.05];
    const PAY = cfg.PAY;
    const SCAT_PAY = { 4: 3, 5: 5, 6: 100 };
    const sumW = W.reduce((a, b) => a + b, 0);
    const sumB = BOMB_W.reduce((a, b) => a + b, 0);

    function bombVal() {
      let r = rand() * sumB;
      for (let i = 0; i < BOMB_VALS.length; i++) if ((r -= BOMB_W[i]) < 0) return BOMB_VALS[i];
      return BOMB_VALS[0];
    }
    function cell(free) {
      let r = rand() * (sumW + W_SCAT + W_BOMB[free ? 1 : 0]);
      for (let i = 0; i < NS; i++) if ((r -= W[i]) < 0) return i;
      if ((r -= W_SCAT) < 0) return SCAT;
      return BOMB0 + bombVal();
    }
    function spin(free) {
      const grid = Array.from({ length: COLS }, () => Array.from({ length: ROWS }, () => cell(free)));
      const initial = grid.map((c) => c.slice());
      const steps = [];
      let base = 0;
      for (let guard = 0; guard < 40; guard++) {
        const cnt = new Array(NS).fill(0);
        for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (grid[c][r] < NS) cnt[grid[c][r]]++;
        const wins = [];
        const gone = grid.map(() => new Array(ROWS).fill(false));
        for (let s = 0; s < NS; s++) {
          if (cnt[s] < 8) continue;
          const tier = cnt[s] >= 12 ? 2 : cnt[s] >= 10 ? 1 : 0;
          const cells = [];
          for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (grid[c][r] === s) { cells.push([c, r]); gone[c][r] = true; }
          wins.push({ sym: s, count: cnt[s], pay: PAY[s][tier], cells });
        }
        if (!wins.length) break;
        const pay = wins.reduce((a, w) => a + w.pay, 0);
        base += pay;
        const removed = [], fill = [];
        for (let c = 0; c < COLS; c++) {
          const keep = [];
          for (let r = 0; r < ROWS; r++) { if (gone[c][r]) removed.push([c, r]); else keep.push(grid[c][r]); }
          const add = Array.from({ length: ROWS - keep.length }, () => cell(free));
          grid[c] = add.concat(keep);
          fill.push(add);
        }
        steps.push({ wins, pay, removed, fill });
      }
      let scat = 0, mult = 0, bombs = 0;
      for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
        const g = grid[c][r];
        if (g === SCAT) scat++;
        else if (g >= BOMB0) { mult += g - BOMB0; bombs++; }
      }
      const m = base > 0 && bombs ? mult : 1;
      const scatPay = SCAT_PAY[Math.min(scat, 6)] || 0;
      let total = base * m + scatPay;
      if (total > CAP) total = CAP;
      const fs = free ? (scat >= 3 ? 5 : 0) : (scat >= 4 ? 10 : 0);
      return { initial, steps, base, mult: m, scat, scatPay, total, fs };
    }
    return { spin, PAY, SCAT_PAY, CAP };
  }

  const engine = createEngine(rand, {
    W: [16, 15, 14, 13, 12, 10, 9, 8, 7],
    wScat: 2.7,
    wBomb: [0.55, 6],
    PAY: [[0.59, 1.77, 4.72], [0.94, 2.12, 5.66], [1.18, 2.36, 9.44], [1.89, 2.83, 11.8], [2.36, 3.54, 18.88], [3.54, 4.72, 28.32], [4.72, 11.8, 35.4], [11.8, 23.6, 59], [23.6, 59, 118]],
  });

  /* ---------- Durum ve yardımcılar ---------- */
  const S = {};
  const ACT = {};
  let root = null, layer = null;

  /* Kapanışta temizlenecek zamanlayıcılar ve gözlemciler */
  const timers = new Set();
  const cleanups = [];
  const later = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  };

  class Abort extends Error {}

  function freshState() {
    Object.keys(S).forEach((k) => delete S[k]);
    Object.assign(S, { bal: 0, bet: 2, turbo: false, auto: 0, busy: false, free: 0, freeTotal: 0, sound: false, dead: false, view: "lobby", modals: 0, modal: null });
  }

  const h = (html) => {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };
  const $ = (sel, r) => (r || root).querySelector(sel);

  const nf = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = (k) => nf.format(k / 100) + " TL";

  /* Görünür süre sayan bekleme: sekme gizliyken ilerlemez */
  function sleep(ms) {
    return new Promise((res, rej) => {
      let acc = 0, last = performance.now();
      (function f(now) {
        if (S.dead) return rej(new Abort());
        acc += Math.min(now - last, 100);
        last = now;
        acc >= ms ? res() : requestAnimationFrame(f);
      })(last);
    });
  }

  function countTo(el, from, to, ms) {
    if (reduce.matches || ms <= 0) { el.textContent = money(to); return Promise.resolve(); }
    return new Promise((res) => {
      const t0 = performance.now();
      (function f(now) {
        if (S.dead) return res();
        const p = Math.min(1, (now - t0) / ms);
        el.textContent = money(Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))));
        p < 1 ? requestAnimationFrame(f) : res();
      })(t0);
    });
  }

  /* ---------- Ses (varsayılan kapalı) ---------- */
  const AU = { ctx: null };
  function tone(f, d = 0.12, type = "sine", v = 0.06, to = 0, at = 0) {
    if (!S.sound || !AU.ctx) return;
    const t = AU.ctx.currentTime + at;
    const o = AU.ctx.createOscillator(), g = AU.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(AU.ctx.destination);
    o.start(t);
    o.stop(t + d + 0.02);
  }
  const sfx = {
    click: () => tone(520, 0.06, "square", 0.03),
    drop: () => tone(180, 0.1, "sine", 0.08, 90),
    pop: () => tone(600, 0.12, "triangle", 0.06, 1100),
    bomb: () => tone(300, 0.2, "sawtooth", 0.04, 900),
    win: () => [523, 659, 784].forEach((f, i) => tone(f, 0.18, "triangle", 0.06, 0, i * 0.08)),
    big: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, "triangle", 0.07, 0, i * 0.09)),
    lose: () => tone(220, 0.25, "sine", 0.05, 110),
  };

  /* ---------- Konfeti ---------- */
  const CF = { cv: null, ctx: null, ps: [], raf: 0 };
  const CF_COLORS = ["#ff3fa4", "#ffd043", "#16e0cf", "#ffffff", "#b06bff"];
  function confetti(x, y, n = 90) {
    if (reduce.matches || S.dead || !CF.cv) return;
    for (let i = 0; i < n; i++) {
      CF.ps.push({
        x, y, vx: (rand() - 0.5) * 15, vy: -rand() * 15 - 3, s: 5 + rand() * 6,
        c: CF_COLORS[randInt(CF_COLORS.length)], r: rand() * 6.28, vr: (rand() - 0.5) * 0.4, life: 0, max: 80 + rand() * 70,
      });
    }
    if (!CF.raf) {
      CF.cv.width = innerWidth;
      CF.cv.height = innerHeight;
      CF.raf = requestAnimationFrame(cfLoop);
    }
  }
  function cfLoop() {
    const { ctx, cv } = CF;
    ctx.clearRect(0, 0, cv.width, cv.height);
    CF.ps = CF.ps.filter((p) => p.life < p.max && p.y < cv.height + 20);
    for (const p of CF.ps) {
      p.life++;
      p.vy += 0.38;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.globalAlpha = Math.min(1, (p.max - p.life) / 25);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.6);
      ctx.restore();
    }
    if (CF.ps.length && !S.dead) CF.raf = requestAnimationFrame(cfLoop);
    else { CF.raf = 0; ctx.clearRect(0, 0, cv.width, cv.height); }
  }
  const burst = (n = 110) => { confetti(innerWidth * 0.25, innerHeight * 0.4, n); confetti(innerWidth * 0.75, innerHeight * 0.4, n); };

  /* ---------- Elle çizilmiş semboller (SVG) ---------- */
  function spriteSVG() {
    const g = (id, a, b, c) => `<radialGradient id="cz-${id}" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
    const pt = (cx, cy, r, a) => [cx + r * Math.sin((a * Math.PI) / 180), cy - r * Math.cos((a * Math.PI) / 180)];
    const wedge = (cx, cy, r, a0, a1) => {
      const [x0, y0] = pt(cx, cy, r, a0), [x1, y1] = pt(cx, cy, r, a1);
      return `M${cx} ${cy}L${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}Z`;
    };
    const hl = (x, y, rx, ry, rot = -35, o = 0.55) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity="${o}" transform="rotate(${rot} ${x} ${y})"/>`;
    const star = (x, y, s = 1) => `<path d="M${x} ${y - 5 * s}l${1.4 * s} ${3.6 * s} ${3.6 * s} ${1.4 * s} -${3.6 * s} ${1.4 * s} -${1.4 * s} ${3.6 * s} -${1.4 * s} -${3.6 * s} -${3.6 * s} -${1.4 * s} ${3.6 * s} -${1.4 * s}z" fill="#fff6a8"/>`;

    let lemon = "", mint = "", fan = "", seeds = "", sprinkles = "";
    for (let i = 0; i < 8; i++) lemon += `<path d="${wedge(32, 32, 19, i * 45 + 3, i * 45 + 42)}" fill="#ffe66b" stroke="#f1c21b" stroke-width="1.2" stroke-linejoin="round"/>`;
    for (let i = 0; i < 6; i += 2) mint += `<path d="${wedge(32, 32, 22, i * 60, i * 60 + 60)}" fill="#33cf88"/>`;
    [-72, -36, 0, 36, 72].forEach((a) => { const [x, y] = pt(32, 40, 19, a); fan += `<path d="M32 40L${x.toFixed(1)} ${y.toFixed(1)}" stroke="#ff9d2e" stroke-width="2"/>`; });
    [[22, 31], [32, 27], [42, 31], [27, 39], [37, 39], [32, 47], [20, 40], [44, 40]].forEach(([x, y]) => (seeds += `<ellipse cx="${x}" cy="${y}" rx="1.7" ry="2.5" fill="#ffe27a" stroke="#a8750a" stroke-width=".6"/>`));
    [[24, 33, 20, "#ffd043"], [34, 30, -30, "#16e0cf"], [42, 35, 60, "#fff"], [29, 24, 10, "#ffd043"], [36, 19, -40, "#16e0cf"], [30, 17, 30, "#fff"]].forEach(([x, y, r, c]) => (sprinkles += `<rect x="${x}" y="${y}" width="4.5" height="1.8" rx=".9" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`));

    const sy = [
      /* 0 mavi jelibon */
      `<g transform="rotate(-28 32 32)"><rect x="8" y="19" width="48" height="27" rx="13.5" fill="url(#cz-blue)" stroke="#1a2f86" stroke-width="2.5"/>${hl(24, 26.5, 11, 3.6, 0, 0.6)}<circle cx="44" cy="38" r="2" fill="#fff" opacity=".35"/></g>`,
      /* 1 limon dilimi */
      `<circle cx="32" cy="32" r="27" fill="url(#cz-yellow)" stroke="#b27800" stroke-width="2.5"/><circle cx="32" cy="32" r="21" fill="#fffbd6" stroke="#f1c21b" stroke-width="1.5"/>${lemon}${hl(22, 16, 9, 4)}`,
      /* 2 nane şekeri */
      `<circle cx="32" cy="32" r="27" fill="url(#cz-mint)" stroke="#1f8f63" stroke-width="2.5"/>${mint}<circle cx="32" cy="32" r="22" fill="none" stroke="#1f8f63" stroke-width="1.5"/><circle cx="32" cy="32" r="5" fill="#fff" stroke="#1f8f63" stroke-width="1.5"/>${hl(21, 16, 8, 3.5)}`,
      /* 3 portakal dilimi */
      `<g transform="rotate(-10 32 36)"><path d="M5 42A27 27 0 0 1 59 42Z" fill="url(#cz-orange)" stroke="#a63d05" stroke-width="2.5" stroke-linejoin="round"/><path d="M11 41A21 21 0 0 1 53 41Z" fill="#ffd28a"/>${fan.replace(/40/g, "41")}<path d="M5 42H59" stroke="#a63d05" stroke-width="3" stroke-linecap="round"/>${hl(20, 24, 8, 3.2)}</g>`,
      /* 4 üzüm */
      `<path d="M35 14Q35 8 38 4" fill="none" stroke="#6b4a1a" stroke-width="3" stroke-linecap="round"/><path d="M36 9Q47 1 54 8Q45 14 36 9Z" fill="url(#cz-leaf)" stroke="#1a6a2a" stroke-width="1.8"/>${[[19, 24], [33, 21], [47, 25], [26, 35], [40, 36], [33, 49]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9.5" fill="url(#cz-purple)" stroke="#3f1380" stroke-width="2"/>${hl(x - 3, y - 4, 3.6, 2, -35, 0.65)}`).join("")}`,
      /* 5 çilek */
      `<path d="M32 59C14 47 7 31 9 23C11 16 20 14 32 18C44 14 53 16 55 23C57 31 50 47 32 59Z" fill="url(#cz-red)" stroke="#7a0f20" stroke-width="2.5" stroke-linejoin="round"/>${seeds}<path d="M18 17L25 21L32 11L39 21L46 17L41 26H23Z" fill="url(#cz-leaf)" stroke="#1a6a2a" stroke-width="2" stroke-linejoin="round"/>${hl(19, 28, 6, 3, -50, 0.5)}`,
      /* 6 kiraz */
      `<path d="M21 36Q25 15 38 8M45 32Q45 16 38 8" fill="none" stroke="#4d7a1a" stroke-width="3" stroke-linecap="round"/><path d="M38 8Q50 1 57 11Q46 16 38 8Z" fill="url(#cz-leaf)" stroke="#1a6a2a" stroke-width="1.8"/><circle cx="21" cy="46" r="13" fill="url(#cz-red)" stroke="#7a0f20" stroke-width="2.4"/><circle cx="45" cy="42" r="13" fill="url(#cz-red)" stroke="#7a0f20" stroke-width="2.4"/>${hl(16, 41, 4.5, 2.4, -45, 0.65)}${hl(40, 37, 4.5, 2.4, -45, 0.65)}`,
      /* 7 kalp şeker */
      `<path d="M32 58C10 42 5 28 13 20C20 13 29 16 32 23C35 16 44 13 51 20C59 28 54 42 32 58Z" fill="url(#cz-pink)" stroke="#8f0e52" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 49C19 39 15 31 19 26" fill="none" stroke="#fff" stroke-width="2" opacity=".35" stroke-linecap="round"/>${hl(21, 25, 7, 3.6, -40, 0.7)}${star(46, 28, 0.8)}`,
      /* 8 dev ambalajlı şeker */
      `<path d="M2 22L17 31V33L2 42Q7 32 2 22Z" fill="url(#cz-gold)" stroke="#8a5600" stroke-width="2" stroke-linejoin="round"/><path d="M62 22L47 31V33L62 42Q57 32 62 22Z" fill="url(#cz-gold)" stroke="#8a5600" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="32" r="19" fill="url(#cz-teal)" stroke="#06605a" stroke-width="2.5"/><path d="M18 39Q32 23 46 27M20 45Q34 31 47 34" fill="none" stroke="#fff" stroke-width="3" opacity=".7" stroke-linecap="round"/><rect x="13" y="26" width="5.5" height="12" rx="2" fill="url(#cz-gold)" stroke="#8a5600" stroke-width="1.6"/><rect x="45.5" y="26" width="5.5" height="12" rx="2" fill="url(#cz-gold)" stroke="#8a5600" stroke-width="1.6"/>${hl(25, 22, 8, 3.4)}${star(50, 14, 1)}`,
      /* 9 kek (scatter) */
      `<path d="M15 36H49L44 59Q32 62 20 59Z" fill="url(#cz-teal)" stroke="#06605a" stroke-width="2.4" stroke-linejoin="round"/><path d="M23 38L25 58M32 38V60M41 38L39 58" stroke="#06605a" stroke-width="1.6" opacity=".5"/><ellipse cx="32" cy="35" rx="19" ry="8" fill="url(#cz-pink)" stroke="#8f0e52" stroke-width="2.2"/><ellipse cx="32" cy="26" rx="14" ry="7" fill="url(#cz-pink)" stroke="#8f0e52" stroke-width="2.2"/><ellipse cx="32" cy="18" rx="9" ry="5.5" fill="url(#cz-pink)" stroke="#8f0e52" stroke-width="2.2"/>${sprinkles}<path d="M32 7Q35 1 40 3" fill="none" stroke="#4d7a1a" stroke-width="2"/><circle cx="32" cy="10" r="5" fill="url(#cz-red)" stroke="#7a0f20" stroke-width="1.8"/>${hl(22, 31, 6, 2.2, -10, 0.5)}`,
    ];
    const bomb = `<path d="M37 14Q46 5 54 10" fill="none" stroke="#b97a00" stroke-width="3.5" stroke-linecap="round"/><circle cx="32" cy="38" r="23" fill="url(#cz-bomb)" stroke="#0b0219" stroke-width="2.5"/><rect x="26" y="11" width="12" height="9" rx="2.5" fill="#7b5a22" stroke="#0b0219" stroke-width="2"/><circle cx="32" cy="38" r="15.5" fill="url(#cz-gold)" stroke="#8a5600" stroke-width="2"/>${hl(19, 26, 7, 3.4, -35, 0.35)}${star(54, 8, 1.1)}`;

    const defs = g("blue", "#a6e8ff", "#3d8bff", "#1b3fa8") + g("yellow", "#fff7a8", "#ffd92e", "#d99a00") + g("mint", "#ffffff", "#e2fff2", "#8ee6bc") +
      g("orange", "#ffd08a", "#ff8a1f", "#d1500a") + g("purple", "#e6b8ff", "#9b4dff", "#5a1fb0") + g("red", "#ff9aa2", "#ff3b4f", "#b0102a") +
      g("pink", "#ffc2e1", "#ff4fa3", "#c0176f") + g("gold", "#fff3b0", "#ffc83a", "#c98a00") + g("teal", "#b9fff6", "#19d6c4", "#0a8f88") +
      g("leaf", "#c2ff94", "#3cc84a", "#1a7a2a") + g("bomb", "#9a6fd0", "#3a1664", "#14052b");
    return `<svg class="cz-sprite" width="0" height="0" aria-hidden="true" focusable="false"><defs>${defs}</defs>${sy.map((s, i) => `<symbol id="cz-s${i}" viewBox="0 0 64 64">${s}</symbol>`).join("")}<symbol id="cz-sb" viewBox="0 0 64 64">${bomb}</symbol></svg>`;
  }

  const ART_GIFT = `<svg viewBox="0 0 120 112" aria-hidden="true"><rect x="14" y="50" width="92" height="56" rx="6" fill="#ff3fa4" stroke="#8f0e52" stroke-width="4"/><rect x="8" y="36" width="104" height="22" rx="6" fill="#ff7cc3" stroke="#8f0e52" stroke-width="4"/><rect x="52" y="36" width="16" height="70" fill="#ffd043" stroke="#8a5600" stroke-width="3"/><path d="M60 36C42 4 14 14 28 32C36 40 52 38 60 36Z" fill="#ffd043" stroke="#8a5600" stroke-width="3"/><path d="M60 36C78 4 106 14 92 32C84 40 68 38 60 36Z" fill="#ffd043" stroke="#8a5600" stroke-width="3"/><circle cx="60" cy="34" r="6" fill="#ffe58a" stroke="#8a5600" stroke-width="3"/></svg>`;
  const SPIN_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>`;
  const use = (id) => `<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#cz-${id}"/></svg>`;

  const ART_SAFE = `<svg viewBox="0 0 120 124" aria-hidden="true"><rect x="22" y="108" width="16" height="12" rx="3" fill="#14052b"/><rect x="82" y="108" width="16" height="12" rx="3" fill="#14052b"/><rect x="10" y="10" width="100" height="100" rx="12" fill="#5a2a99" stroke="#14052b" stroke-width="4"/><rect x="19" y="19" width="82" height="82" rx="7" fill="#7a43c4" stroke="#14052b" stroke-width="3"/><circle cx="60" cy="60" r="27" fill="#ffd043" stroke="#8a5600" stroke-width="4"/><circle cx="60" cy="60" r="17" fill="#ffe58a" stroke="#8a5600" stroke-width="3"/><path d="M60 46V60L69 67M60 30V36M60 84V90M30 60H36M84 60H90" stroke="#8a5600" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="60" cy="60" r="3" fill="#8a5600"/></svg>`;

  /* ---------- Modal, bildirim, bakiye ---------- */
  function setInert(on) {
    [".cz-top", ".cz-main", ".cz-note"].forEach((s) => { const e = $(s); if (e) e.inert = on; });
  }

  function modal({ title = "", html = "", buttons = [], cls = "", dismiss, onOpen }) {
    return new Promise((resolve) => {
      const prev = document.activeElement;
      const el = h(`<div class="cz-modal ${cls}"><div class="cz-modal__box" role="alertdialog" aria-modal="true"${title ? ' aria-labelledby="czm-t"' : ""} tabindex="-1">${title ? `<h2 class="cz-modal__t" id="czm-t">${title}</h2>` : ""}<div class="cz-modal__b">${html}</div><div class="cz-modal__f"></div></div></div>`);
      const foot = $(".cz-modal__f", el);
      const api = {
        dismiss,
        close(v) {
          if (S.modal !== api) return;
          S.modal = null;
          el.classList.add("is-out");
          later(() => el.remove(), 200);
          if (--S.modals === 0) setInert(false);
          if (prev && prev.isConnected && prev.focus) prev.focus();
          resolve(v);
        },
      };
      buttons.forEach((b) => {
        const btn = h(`<button type="button" class="cz-btn ${b.cls || ""}">${b.label}</button>`);
        btn.addEventListener("click", () => { sfx.click(); api.close(b.value); });
        foot.append(btn);
      });
      S.modal = api;
      S.modals++;
      layer.append(el);
      setInert(true);
      (foot.querySelector(".cz-btn--gold") || foot.querySelector(".cz-btn") || $(".cz-modal__box", el)).focus();
      if (onOpen) onOpen(el);
    });
  }

  function toast(t) {
    const e = h(`<div class="cz-toast" role="status">${t}</div>`);
    layer.append(e);
    later(() => e.remove(), 2600);
  }

  function setBal(v, anim) {
    const el = $("[data-bal]"), from = S.bal;
    S.bal = v;
    if (anim) {
      el.classList.add("is-bump");
      later(() => el.classList.remove("is-bump"), 600);
      countTo(el, from, v, 700);
    } else el.textContent = money(v);
  }

  async function broke() {
    if (S.bal >= BETS[0] || S.free > 0) return;
    S.auto = 0;
    await modal({
      title: "KASA SENİ AFFETTİ",
      cls: "cz-modal--soft",
      html: `<div class="cz-art cz-art--gift">${ART_GIFT}</div><p>Bakiyen bitti. Kasa acıdı ve <b>100,00 TL</b> sanal yenileme gönderdi. Gerçek değil tabii; zaten hiçbiri gerçek değildi.</p>`,
      buttons: [{ label: "Teşekkürler kasa", cls: "cz-btn--gold cz-btn--lg", value: 1 }],
    });
    sfx.win();
    setBal(S.bal + 10000, true);
  }

  function go(name) {
    if (S.busy && name !== S.view) { toast("Önce mevcut tur bitsin."); return; }
    S.view = name;
    root.querySelectorAll(".cz-view").forEach((v) => (v.hidden = v.dataset.view !== name));
    $(".cz-main").scrollTop = 0;
    if (ACT.vaultShow && name === "vault") ACT.vaultShow();
  }

  async function intro() {
    await modal({
      title: "HOŞ GELDİN BONUSU",
      cls: "cz-modal--bonus",
      html: `<div class="cz-art cz-art--gift">${ART_GIFT}</div><div class="cz-bonus" data-bonus>0,00 TL</div><p>Hesabına hemen yattı. Sanal tabii. Çok sanal.</p>`,
      buttons: [{ label: "Hadi oyna!", cls: "cz-btn--gold cz-btn--lg", value: 1 }],
      onOpen(el) {
        burst(80);
        sfx.win();
        countTo($("[data-bonus]", el), 0, 100000, 1800).then(() => { if (!S.dead) { burst(60); sfx.big(); } });
      },
    });
    setBal(100000, true);
  }

  /* ---------- Lobi ---------- */
  function buildLobby() {
    const v = h(`<section class="cz-view cz-lobby" data-view="lobby">
      <div class="cz-lobby__head"><h1>Lobi</h1><p>Burada kazandığın her şey sahte. Keyif gerçek.</p></div>
      <div class="cz-cards">
        <button type="button" class="cz-card cz-card--candy" data-go="candy">
          <span class="cz-tag">SICAK</span>
          <span class="cz-card__art" aria-hidden="true"><i>${use("s7")}</i><i>${use("s9")}</i><i>${use("s8")}</i><i>${use("s5")}</i><i>${use("s6")}</i></span>
          <span class="cz-card__t">ŞEKER PATLAMASI</span>
          <span class="cz-card__d">6×5 ızgara · tumble · çarpan bombaları · bedava dönüş</span>
        </button>
        <button type="button" class="cz-card cz-card--roul" data-go="roulette">
          <span class="cz-tag cz-tag--teal">KLASİK</span>
          <span class="cz-card__wheel" aria-hidden="true"></span>
          <span class="cz-card__t">RULET</span>
          <span class="cz-card__d">Avrupa usulü, tek sıfır</span>
        </button>
        <button type="button" class="cz-card cz-card--vault" data-go="vault">
          <span class="cz-tag cz-tag--gold">GİZEMLİ</span>
          <span class="cz-card__safe" aria-hidden="true">${ART_SAFE}</span>
          <span class="cz-card__t">ÇEKİM</span>
          <span class="cz-card__d">Paranı çek. Tek bir soru var.</span>
        </button>
      </div>
      <form class="cz-vip" autocomplete="off" novalidate>
        <label class="cz-vip__l" for="cz-vip">VIP kodu</label>
        <input id="cz-vip" class="cz-vip__i" type="password" autocomplete="off" spellcheck="false" maxlength="40">
        <button type="submit" class="cz-vip__go" aria-label="VIP kodunu gönder">›</button>
      </form>
    </section>`);

    const form = $(".cz-vip", v), input = $(".cz-vip__i", v);
    let vipBusy = false;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (vipBusy || S.dead) return;
      vipBusy = true;
      try {
        const ok = crypto.subtle && (await sha256(normCode(input.value))) === VIP_HASH;
        if (S.dead) return;
        if (!ok) {
          input.classList.remove("is-shake");
          void input.offsetWidth;
          input.classList.add("is-shake");
          sfx.lose();
          return;
        }
        input.value = "";
        await loadLokanta();
        if (!S.dead) window.openLokanta();
      } catch (_) {
        toast("Yüklenemedi.");
      } finally {
        vipBusy = false;
      }
    });
    input.addEventListener("animationend", () => input.classList.remove("is-shake"));
    return v;
  }

  /* VIP kodu: düz yazı yok, yalnızca SHA-256; harf boyutu, Türkçe işaret ve boşluk fark etmez */
  const VIP_HASH = "7fe1b88fa2b7952b17478c06bf1f170639267a0c5e96de7ed1e1da7419c283fa";
  const normCode = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ı/g, "i").replace(/\s+/g, "");
  async function sha256(s) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  function loadLokanta() {
    return new Promise((res, rej) => {
      if (window.openLokanta) return res();
      const s = document.createElement("script");
      s.src = "js/lokanta.js";
      s.onload = res;
      s.onerror = rej;
      document.head.append(s);
    });
  }

  /* ---------- Açılış / kapanış ---------- */
  let inerted = [], prevFocus = null, prevOverflow = "", opening = false;

  function onKey(e) {
    if (e.key === "Escape" && S.modal && S.modal.dismiss !== undefined) { S.modal.close(S.modal.dismiss); return; }
    if (e.key === " " && S.view === "candy" && !S.modals && !S.busy && !/^(BUTTON|INPUT|SELECT|TEXTAREA|A)$/.test(document.activeElement.tagName)) {
      e.preventDefault();
      ACT.spin && ACT.spin();
    }
  }
  const onVis = () => root && root.classList.toggle("is-hidden", document.hidden);

  function closeCasino() {
    if (S.dead) return;
    S.dead = true;
    S.auto = 0;
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("visibilitychange", onVis);
    cancelAnimationFrame(CF.raf);
    CF.ps = [];
    timers.forEach(clearTimeout);
    timers.clear();
    cleanups.splice(0).forEach((f) => f());
    if (AU.ctx && AU.ctx.close) AU.ctx.close();
    AU.ctx = null;
    inerted.forEach((el) => (el.inert = false));
    document.documentElement.style.overflow = prevOverflow;
    const done = () => {
      root.remove();
      if (prevFocus && prevFocus.isConnected && prevFocus.focus) prevFocus.focus();
    };
    if (reduce.matches) done();
    else { root.classList.add("is-closing"); setTimeout(done, 320); }
  }

  ACT.exit = closeCasino;
  ACT.snd = (btn) => {
    S.sound = !S.sound;
    if (S.sound) {
      AU.ctx = AU.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (AU.ctx.resume) AU.ctx.resume();
      sfx.click();
    }
    btn.setAttribute("aria-pressed", String(S.sound));
    btn.textContent = S.sound ? "Ses: açık" : "Ses: kapalı";
  };

  function mount() {
    freshState();
    root = h(`<section id="cz-root" class="cz" role="dialog" aria-modal="true" aria-label="ALİKEMAL CASINO">
      ${spriteSVG()}
      <div class="cz-bg" aria-hidden="true"></div>
      <header class="cz-top">
        <button type="button" class="cz-logo" data-go="lobby" aria-label="ALİKEMAL CASINO, lobiye dön"><span class="cz-logo__a">ALİKEMAL</span><span class="cz-logo__b">CASINO</span></button>
        <div class="cz-bal"><span class="cz-bal__l">BAKİYE</span><span class="cz-bal__v" data-bal>0,00 TL</span></div>
        <div class="cz-top__r">
          <button type="button" class="cz-btn cz-btn--mini cz-btn--dark" data-act="snd" aria-pressed="false">Ses: kapalı</button>
          <button type="button" class="cz-btn cz-btn--mini" data-act="exit">Çıkış</button>
        </div>
      </header>
      <main class="cz-main"></main>
      <p class="cz-note">${NOTE}</p>
      <div class="cz-layer"><canvas class="cz-confetti" aria-hidden="true"></canvas></div>
    </section>`);
    layer = $(".cz-layer");
    CF.cv = $(".cz-confetti");
    CF.ctx = CF.cv.getContext("2d");
    CF.ps = [];
    CF.raf = 0;
    $(".cz-main").append(buildLobby(), buildCandy(), buildRoulette(), buildVault());
    root.querySelectorAll(".cz-view").forEach((v) => (v.hidden = v.dataset.view !== "lobby"));

    prevFocus = document.activeElement;
    prevOverflow = document.documentElement.style.overflow;
    inerted = [...document.body.children].filter((el) => !el.inert && !["SCRIPT", "STYLE", "LINK"].includes(el.tagName) && !el.classList.contains("glitch"));
    inerted.forEach((el) => (el.inert = true));
    document.documentElement.style.overflow = "hidden";

    root.addEventListener("click", (e) => {
      const t = e.target.closest("[data-go],[data-act]");
      if (!t || t.disabled) return;
      if (t.dataset.go) { sfx.click(); go(t.dataset.go); }
      else if (ACT[t.dataset.act]) ACT[t.dataset.act](t);
    });
    document.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVis);
    document.body.append(root);
    setBal(0);
    intro();
  }

  function assets() {
    return new Promise((res) => {
      if (!document.getElementById("cz-fonts")) {
        const f = document.createElement("link");
        f.id = "cz-fonts";
        f.rel = "stylesheet";
        f.href = FONT_HREF;
        document.head.append(f);
      }
      if (document.getElementById("cz-css")) return res();
      const l = document.createElement("link");
      l.id = "cz-css";
      l.rel = "stylesheet";
      l.href = CSS_HREF;
      l.onload = l.onerror = () => res();
      document.head.append(l);
      setTimeout(res, 3000);
    });
  }

  window.openCasino = function openCasino() {
    if (opening || document.getElementById("cz-root")) return;
    opening = true;
    assets().then(() => { opening = false; mount(); });
  };

  /* ---------- ŞEKER PATLAMASI ---------- */
  function buildCandy() {
    const COLS = 6, ROWS = 5;
    const v = h(`<section class="cz-view cz-candy" data-view="candy" hidden>
      <div class="cz-gh">
        <button type="button" class="cz-btn cz-btn--mini cz-btn--dark" data-go="lobby">← Lobi</button>
        <h2 class="cz-gt">ŞEKER <span>PATLAMASI</span></h2>
        <button type="button" class="cz-btn cz-btn--mini cz-btn--dark" data-act="info">Bilgi</button>
      </div>
      <div class="cz-stage">
        <div class="cz-fs" hidden><span>BEDAVA DÖNÜŞ</span><b data-fsleft>0</b><span>TOPLAM</span><b data-fstotal>0,00 TL</b></div>
        <div class="cz-frame">
          <div class="cz-board" data-board></div>
          <div class="cz-fx" data-fx></div>
          <div class="cz-mhud" data-mhud hidden><span>ÇARPAN</span><b>0</b><i>x</i></div>
        </div>
        <p class="cz-msg" data-msg role="status">Bahsini seç ve çevir.</p>
      </div>
      <div class="cz-ctrl">
        <div class="cz-box cz-bet">
          <span class="cz-lbl">BAHİS</span>
          <div class="cz-bet__row"><button type="button" class="cz-step" data-act="bet-" aria-label="Bahsi azalt">−</button><output data-bet>5,00 TL</output><button type="button" class="cz-step" data-act="bet+" aria-label="Bahsi artır">+</button></div>
        </div>
        <button type="button" class="cz-spin" data-act="spin" aria-label="Çevir">${SPIN_ICON}</button>
        <div class="cz-box cz-win"><span class="cz-lbl">SON KAZANÇ</span><output data-win>0,00 TL</output></div>
        <div class="cz-tgl">
          <button type="button" class="cz-btn cz-btn--mini cz-btn--dark" data-act="turbo" aria-pressed="false">Hızlı</button>
          <button type="button" class="cz-btn cz-btn--mini cz-btn--dark" data-act="auto" aria-pressed="false">Oto</button>
        </div>
      </div>
    </section>`);
    const board = $("[data-board]", v), fx = $("[data-fx]", v);
    const winEl = $("[data-win]", v), betEl = $("[data-bet]", v), msgEl = $("[data-msg]", v);
    const fsBar = $(".cz-fs", v), hud = $("[data-mhud]", v);
    const spinBtn = $("[data-act=spin]", v), autoBtn = $("[data-act=auto]", v);

    const ro = new ResizeObserver(() => {
      const px = board.clientWidth / COLS + "px";
      board.style.fontSize = px;
      fx.style.fontSize = px;
    });
    ro.observe(board);
    cleanups.push(() => ro.disconnect());

    let G = Array.from({ length: COLS }, () => Array(ROWS).fill(null));
    const T = () => (S.turbo ? 0.4 : 1);
    const ms = (n) => Math.round(n * T());
    const say = (t) => { msgEl.textContent = t; };

    function place(code, c, r, from = r) {
      const el = document.createElement("div");
      el.className = "sym" + (code >= 100 ? " sym--bomb" : code === 9 ? " sym--scat" : "");
      el.style.setProperty("--c", c);
      el.style.setProperty("--r", from);
      el.innerHTML = `<div class="sym__in">${code >= 100 ? use("sb") + `<span class="mult">${code - 100}x</span>` : use("s" + code)}</div>`;
      return { el, code, c, r };
    }

    engine.spin(false).initial.forEach((col, c) => col.forEach((code, r) => {
      const o = place(code, c, r);
      G[c][r] = o;
      board.append(o.el);
    }));

    async function dropOut() {
      const all = G.flat().filter(Boolean);
      if (!all.length) return;
      board.style.setProperty("--fall", ms(380) + "ms");
      all.forEach((o) => {
        o.el.style.transitionDelay = o.c * 30 * T() + "ms";
        o.el.style.setProperty("--r", o.r + 7);
      });
      sfx.drop();
      await sleep(ms(380) + 5 * 30 * T() + 60);
      all.forEach((o) => o.el.remove());
      G = Array.from({ length: COLS }, () => Array(ROWS).fill(null));
    }

    async function dropIn(init) {
      board.style.setProperty("--fall", ms(520) + "ms");
      const all = [];
      init.forEach((col, c) => col.forEach((code, r) => {
        const o = place(code, c, r, r - 7);
        G[c][r] = o;
        board.append(o.el);
        all.push(o);
      }));
      void board.offsetWidth;
      all.forEach((o) => {
        o.el.style.transitionDelay = (o.c * 50 + (ROWS - 1 - o.r) * 35) * T() + "ms";
        o.el.style.setProperty("--r", o.r);
      });
      await sleep(ms(520) + (5 * 50 + 4 * 35) * T() + 60);
      all.forEach((o) => (o.el.style.transitionDelay = ""));
      sfx.drop();
    }

    function spark(c, r) {
      for (let i = 0; i < 5; i++) {
        const a = rand() * 6.28, d = 0.5 + rand() * 0.7;
        const s = h(`<i class="cz-spark cz-spark--${randInt(3)}" style="left:${((c + 0.5) / COLS) * 100}%;top:${((r + 0.5) / ROWS) * 100}%;--dx:${(Math.cos(a) * d).toFixed(2)}em;--dy:${(Math.sin(a) * d).toFixed(2)}em"></i>`);
        fx.append(s);
        later(() => s.remove(), 650);
      }
    }
    function floatText(cells, text) {
      const cx = cells.reduce((a, p) => a + p[0], 0) / cells.length;
      const cy = cells.reduce((a, p) => a + p[1], 0) / cells.length;
      const f = h(`<span class="cz-float" style="left:${((cx + 0.5) / COLS) * 100}%;top:${((cy + 0.5) / ROWS) * 100}%">+${text}</span>`);
      fx.append(f);
      later(() => f.remove(), 1500);
    }

    async function playStep(st, bet) {
      await sleep(ms(150));
      sfx.win();
      st.wins.forEach((w) => {
        w.cells.forEach(([c, r]) => G[c][r].el.classList.add("is-win"));
        floatText(w.cells, money(Math.round(w.pay * bet)));
      });
      await sleep(ms(700));
      sfx.pop();
      const gone = [];
      st.removed.forEach(([c, r]) => {
        const o = G[c][r];
        o.el.classList.remove("is-win");
        o.el.classList.add("is-pop");
        spark(c, r);
        gone.push(o.el);
        G[c][r] = null;
      });
      await sleep(ms(280));
      gone.forEach((e) => e.remove());

      board.style.setProperty("--fall", ms(460) + "ms");
      for (let c = 0; c < COLS; c++) {
        const surv = G[c].filter(Boolean);
        const k = ROWS - surv.length;
        const col = Array(ROWS).fill(null);
        surv.forEach((o, i) => { col[k + i] = o; o.r = k + i; });
        st.fill[c].forEach((code, i) => {
          const o = place(code, c, i, i - k);
          col[i] = o;
          board.append(o.el);
        });
        G[c] = col;
      }
      void board.offsetWidth;
      G.forEach((col, c) => col.forEach((o, r) => {
        o.el.style.transitionDelay = c * 25 * T() + "ms";
        o.el.style.setProperty("--r", r);
      }));
      await sleep(ms(460) + 5 * 25 * T() + 40);
      G.forEach((col) => col.forEach((o) => (o.el.style.transitionDelay = "")));
      sfx.drop();
    }

    async function bigWin(label, amt) {
      const el = h(`<div class="cz-big"><div class="cz-big__t">${label}</div><div class="cz-big__v" data-v>0,00 TL</div><div class="cz-big__h">dokun, geç</div></div>`);
      layer.append(el);
      burst(140);
      sfx.big();
      const skip = new Promise((r) => el.addEventListener("click", r, { once: true }));
      await Promise.race([countTo($("[data-v]", el), 0, amt, ms(1700)).then(() => sleep(ms(1000))), skip]);
      el.classList.add("is-out");
      await sleep(220);
      el.remove();
    }

    async function showSpin(res, bet, free) {
      hud.hidden = true;
      winEl.textContent = money(0);
      await dropOut();
      await dropIn(res.initial);
      let run = 0;
      for (const st of res.steps) {
        const prev = run;
        run += Math.round(st.pay * bet);
        countTo(winEl, prev, run, ms(350));
        await playStep(st, bet);
      }
      const bombs = G.flat().filter((o) => o && o.code >= 100);
      if (res.base > 0 && bombs.length) {
        hud.hidden = false;
        let sum = 0;
        for (const b of bombs) {
          b.el.classList.add("is-fire");
          sum += b.code - 100;
          $("b", hud).textContent = sum;
          hud.classList.remove("is-bump");
          void hud.offsetWidth;
          hud.classList.add("is-bump");
          sfx.bomb();
          await sleep(ms(330));
        }
        await sleep(ms(200));
      }
      const final = Math.round(res.total * bet);
      if (res.fs || res.scatPay) {
        G.flat().forEach((o) => o && o.code === 9 && o.el.classList.add("is-win"));
        sfx.win();
        await sleep(ms(700));
      }
      if (final !== run) await countTo(winEl, run, final, ms(600));
      if (final > 0) say("Kazandın: " + money(final));
      else say(free ? "Bu dönüşte şeker yok." : "Bu sefer şeker yok.");
      const x = res.total;
      if (x >= 15) await bigWin(x >= 100 ? "MEGA KAZANÇ" : x >= 40 ? "SÜPER KAZANÇ" : "BÜYÜK KAZANÇ", final);
    }

    async function playOne(free, bet) {
      const res = engine.spin(free);
      await showSpin(res, bet, free);
      const win = Math.round(res.total * bet);
      if (win > 0) setBal(S.bal + win, true);
      return { res, win };
    }

    const updBet = () => { betEl.textContent = money(BETS[S.bet]); };
    const updFs = () => {
      $("[data-fsleft]", v).textContent = S.free;
      $("[data-fstotal]", v).textContent = money(S.freeTotal);
    };
    const updAuto = () => {
      autoBtn.textContent = S.auto > 0 ? "Dur (" + S.auto + ")" : "Oto";
      autoBtn.setAttribute("aria-pressed", String(S.auto > 0));
    };
    function lock(on) {
      v.classList.toggle("is-busy", on);
      v.querySelectorAll("[data-act='bet-'],[data-act='bet+'],[data-act='spin']").forEach((b) => (b.disabled = on));
    }

    async function freeSpins(n, bet) {
      S.free = n;
      S.freeTotal = 0;
      sfx.big();
      burst(90);
      await modal({
        title: "BEDAVA DÖNÜŞ!",
        cls: "cz-modal--bonus",
        html: `<div class="cz-art cz-art--cake">${use("s9")}${use("s9")}${use("s9")}</div><p class="cz-modal__big">${n} bedava dönüş</p><p>Bomba çarpanları bu turda daha sık geliyor. Bahsin düşmez.</p>`,
        buttons: [{ label: "Başla", cls: "cz-btn--gold cz-btn--lg", value: 1 }],
      });
      root.classList.add("is-free");
      fsBar.hidden = false;
      updFs();
      while (S.free > 0) {
        S.free--;
        updFs();
        say("Bedava dönüş!");
        const r = await playOne(true, bet);
        S.freeTotal += r.win;
        if (r.res.fs) {
          S.free = Math.min(100, S.free + r.res.fs);
          toast("+" + r.res.fs + " bedava dönüş!");
        }
        updFs();
        await sleep(ms(400));
      }
      root.classList.remove("is-free");
      await modal({
        title: "BEDAVA DÖNÜŞLER BİTTİ",
        html: `<div class="cz-bonus">${money(S.freeTotal)}</div><p>${S.freeTotal ? "Şekerler cebinde (sanal cebinde)." : "Bu turda şeker çıkmadı. Olur."}</p>`,
        buttons: [{ label: "Devam", cls: "cz-btn--gold cz-btn--lg", value: 1 }],
      });
      fsBar.hidden = true;
      S.free = 0;
    }

    async function onSpin() {
      if (S.busy || S.dead) return false;
      S.busy = true;
      lock(true);
      spinBtn.classList.add("is-spin");
      try {
        if (S.bal < BETS[0]) { await broke(); if (S.bal < BETS[0]) return false; }
        while (S.bet > 0 && BETS[S.bet] > S.bal) { S.bet--; toast("Bahis bakiyene göre düşürüldü."); }
        updBet();
        const bet = BETS[S.bet];
        setBal(S.bal - bet);
        say("Şekerler dönüyor…");
        const r = await playOne(false, bet);
        if (r.res.fs) await freeSpins(r.res.fs, bet);
        await broke();
        return true;
      } catch (e) {
        if (!(e instanceof Abort)) console.error(e);
        return false;
      } finally {
        S.busy = false;
        if (!S.dead) { lock(false); spinBtn.classList.remove("is-spin"); }
      }
    }

    function info() {
      const rows = engine.PAY.map((p, i) => `<li><span class="cz-pay__s">${use("s" + i)}</span><em>8-9</em><b>${nf.format(p[0])}x</b><em>10-11</em><b>${nf.format(p[1])}x</b><em>12+</em><b>${nf.format(p[2])}x</b></li>`).reverse().join("");
      modal({
        title: "ŞEKER PATLAMASI",
        cls: "cz-modal--info",
        dismiss: 1,
        html: `<ul class="cz-pay">${rows}</ul>
          <p>Aynı sembolden 8 ve üzeri, ızgarada nerede olursa olsun kazandırır. Kazanan semboller patlar, yenileri düşer; yeni kazanç kalmayana dek sürer.</p>
          <p>Bomba çarpanları (2x–100x) tur sonunda toplanır ve yalnızca kazanç varsa toplam kazancı çarpar.</p>
          <p>4 kek: 10 bedava dönüş. Bedava dönüşte 3 kek: +5 dönüş. Kek ödemesi: 4 kek 3x, 5 kek 5x, 6 kek 100x bahis.</p>
          <p>Teorik geri dönüş yaklaşık %95. Her şey sanal; gerçek para yok.</p>`,
        buttons: [{ label: "Tamam", cls: "cz-btn--gold", value: 1 }],
      });
    }

    ACT.spin = onSpin;
    ACT.info = info;
    ACT["bet-"] = () => { if (S.busy) return; S.bet = Math.max(0, S.bet - 1); updBet(); sfx.click(); };
    ACT["bet+"] = () => { if (S.busy) return; S.bet = Math.min(BETS.length - 1, S.bet + 1); updBet(); sfx.click(); };
    ACT.turbo = (btn) => { S.turbo = !S.turbo; btn.setAttribute("aria-pressed", String(S.turbo)); sfx.click(); };
    ACT.auto = async () => {
      if (S.auto > 0) { S.auto = 0; updAuto(); return; }
      if (S.busy) return;
      const n = await modal({
        title: "OTOMATİK DÖNÜŞ",
        html: "<p>Kaç dönüş olsun?</p>",
        dismiss: 0,
        buttons: [10, 25, 50, 100].map((x) => ({ label: String(x), value: x, cls: "cz-btn--teal" })).concat([{ label: "Vazgeç", value: 0, cls: "cz-btn--dark" }]),
      });
      if (!n) return;
      S.auto = n;
      updAuto();
      while (S.auto > 0 && !S.dead) {
        const ok = await onSpin();
        if (!ok) { S.auto = 0; break; }
        if (S.auto > 0) S.auto--;
        updAuto();
        await sleep(ms(350)).catch(() => {});
      }
      S.auto = 0;
      if (!S.dead) updAuto();
    };

    updBet();
    return v;
  }

  /* ---------- RULET ---------- */
  function buildRoulette() {
    const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
    const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
    const kind = (n) => (n === 0 ? "green" : RED.has(n) ? "red" : "black");
    const KIND_TR = { green: "yeşil", red: "kırmızı", black: "siyah" };
    const CHIPS = [100, 500, 1000, 5000];
    const step = 360 / 37;
    const FILL = { green: "#0f9d5c", red: "#d3213f", black: "#1c0b30" };

    let nums = `<button type="button" class="rn rn--green rn--zero" data-bk="n0" aria-label="0 numarasına bahis">0<i></i></button>`;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 12; col++) {
        const n = col * 3 + 3 - row;
        nums += `<button type="button" class="rn rn--${kind(n)}" data-bk="n${n}" aria-label="${n} numarasına bahis">${n}<i></i></button>`;
      }
      nums += `<button type="button" class="ro ro--col" data-bk="c${(3 - row) % 3}" aria-label="${row + 1}. sıra, 2'ye 1">2:1<i></i></button>`;
    }
    const dz = [["d1", "1. DÜZİNE"], ["d2", "2. DÜZİNE"], ["d3", "3. DÜZİNE"]].map(([k, t]) => `<button type="button" class="ro" data-bk="${k}">${t}<i></i></button>`).join("");
    const ev = [["low", "1-18", ""], ["even", "ÇİFT", ""], ["red", "KIRMIZI", "ro--red"], ["black", "SİYAH", "ro--black"], ["odd", "TEK", ""], ["high", "19-36", ""]].map(([k, t, c]) => `<button type="button" class="ro ${c}" data-bk="${k}">${t}<i></i></button>`).join("");
    const chipBtns = CHIPS.map((c) => `<button type="button" class="cz-chip" data-chip="${c}" aria-pressed="${c === 500}">${c / 100} TL</button>`).join("");

    const v = h(`<section class="cz-view cz-roul" data-view="roulette" hidden>
      <div class="cz-gh">
        <button type="button" class="cz-btn cz-btn--mini cz-btn--dark" data-go="lobby">← Lobi</button>
        <h2 class="cz-gt">RU<span>LET</span></h2>
        <span class="cz-gh__sp"></span>
      </div>
      <div class="cz-roul__grid">
        <div class="cz-wheelbox">
          <div class="cz-wheel"><canvas class="rw-canvas" role="img" aria-label="Rulet çarkı"></canvas></div>
          <p class="cz-roul__res" data-res role="status">Bahislerini koy.</p>
          <ol class="cz-hist" data-hist aria-label="Son sayılar"></ol>
        </div>
        <div class="cz-table">
          <div class="cz-chips" role="group" aria-label="Fiş değeri">${chipBtns}</div>
          <div class="cz-nums">${nums}</div>
          <div class="cz-dz">${dz}</div>
          <div class="cz-ev">${ev}</div>
          <div class="cz-roul__bar">
            <p class="cz-roul__tot">Toplam bahis <b data-tot>0,00 TL</b></p>
            <button type="button" class="cz-btn cz-btn--dark" data-act="rclear">Temizle</button>
            <button type="button" class="cz-btn cz-btn--gold cz-btn--lg" data-act="rspin">Çevir</button>
          </div>
        </div>
      </div>
    </section>`);

    const resEl = $("[data-res]", v), histEl = $("[data-hist]", v), totEl = $("[data-tot]", v);
    let bets = {}, chip = 500;
    const hist = [];

    /* Canvas çark: açı 0 = yukarı, saat yönü pozitif */
    const cv = $(".rw-canvas", v), c2 = cv.getContext("2d");
    let size = 0, wA = 0, bA = 0, bR = 0.9, pick = -1;
    const rad = (a) => ((a - 90) * Math.PI) / 180;
    const norm180 = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
    const bounce = (p) => { const n = 7.5625, d = 2.75; return p < 1 / d ? n * p * p : p < 2 / d ? n * (p -= 1.5 / d) * p + 0.75 : p < 2.5 / d ? n * (p -= 2.25 / d) * p + 0.9375 : n * (p -= 2.625 / d) * p + 0.984375; };

    function draw() {
      if (!size) return;
      const m = size / 2, R = m * 0.97, c = c2;
      c.clearRect(0, 0, size, size);
      let g = c.createRadialGradient(m * 0.7, m * 0.6, R * 0.2, m, m, R);
      g.addColorStop(0, "#fff1a8"); g.addColorStop(0.5, "#ffd043"); g.addColorStop(1, "#b97a00");
      c.beginPath(); c.arc(m, m, R, 0, 6.2832); c.fillStyle = g; c.fill();
      g = c.createRadialGradient(m, m, R * 0.6, m, m, R * 0.95);
      g.addColorStop(0, "#1a0834"); g.addColorStop(1, "#43197a");
      c.beginPath(); c.arc(m, m, R * 0.94, 0, 6.2832); c.fillStyle = g; c.fill();
      c.lineWidth = R * 0.012; c.strokeStyle = "rgba(255,208,67,.55)";
      c.beginPath(); c.arc(m, m, R * 0.84, 0, 6.2832); c.stroke();
      const r0 = R * 0.5, r1 = R * 0.82;
      for (let i = 0; i < 37; i++) {
        const a0 = rad(wA + i * step - step / 2), a1 = rad(wA + i * step + step / 2);
        c.beginPath(); c.arc(m, m, r1, a0, a1); c.arc(m, m, r0, a1, a0, true); c.closePath();
        c.fillStyle = FILL[kind(ORDER[i])]; c.fill();
        c.lineWidth = R * (i === pick ? 0.02 : 0.006); c.strokeStyle = i === pick ? "#fff" : "#ffd043"; c.stroke();
      }
      c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `700 ${Math.round(R * 0.075)}px "Baloo 2", sans-serif`;
      for (let i = 0; i < 37; i++) {
        c.save(); c.translate(m, m); c.rotate(rad(wA + i * step) + Math.PI / 2); c.translate(0, -R * 0.715);
        c.fillText(String(ORDER[i]), 0, 0); c.restore();
      }
      g = c.createRadialGradient(m * 0.85, m * 0.8, R * 0.05, m, m, R * 0.5);
      g.addColorStop(0, "#7a43c4"); g.addColorStop(1, "#2a0f45");
      c.beginPath(); c.arc(m, m, R * 0.49, 0, 6.2832); c.fillStyle = g; c.fill();
      c.lineWidth = R * 0.02; c.strokeStyle = "#ffd043"; c.stroke();
      c.lineCap = "round"; c.lineWidth = R * 0.035; c.strokeStyle = "#ffd043";
      for (let k = 0; k < 4; k++) {
        const a = rad(wA + k * 90);
        c.beginPath(); c.moveTo(m + Math.cos(a) * R * 0.1, m + Math.sin(a) * R * 0.1); c.lineTo(m + Math.cos(a) * R * 0.4, m + Math.sin(a) * R * 0.4); c.stroke();
        c.beginPath(); c.arc(m + Math.cos(a) * R * 0.4, m + Math.sin(a) * R * 0.4, R * 0.03, 0, 6.2832); c.fillStyle = "#ffe58a"; c.fill();
      }
      g = c.createRadialGradient(m - R * 0.02, m - R * 0.02, 0, m, m, R * 0.11);
      g.addColorStop(0, "#fff1a8"); g.addColorStop(1, "#b97a00");
      c.beginPath(); c.arc(m, m, R * 0.1, 0, 6.2832); c.fillStyle = g; c.fill();
      const ba = rad(bA), bx = m + Math.cos(ba) * R * bR, by = m + Math.sin(ba) * R * bR, br = R * 0.032;
      c.beginPath(); c.arc(bx + br * 0.4, by + br * 0.6, br, 0, 6.2832); c.fillStyle = "rgba(0,0,0,.4)"; c.fill();
      g = c.createRadialGradient(bx - br * 0.3, by - br * 0.3, br * 0.1, bx, by, br);
      g.addColorStop(0, "#fff"); g.addColorStop(1, "#8a8aa6");
      c.beginPath(); c.arc(bx, by, br, 0, 6.2832); c.fillStyle = g; c.fill();
    }

    const cvRo = new ResizeObserver(() => {
      const s = Math.round(cv.clientWidth * Math.min(devicePixelRatio || 1, 2));
      if (!s || s === size) return;
      size = cv.width = cv.height = s;
      draw();
    });
    cvRo.observe(cv);
    cleanups.push(() => cvRo.disconnect());

    /* Çark ve top animasyonu; sekme gizliyken ilerlemez, kapanışta durur */
    function spinTo(idx) {
      return new Promise((res, rej) => {
        pick = -1;
        const T = reduce.matches ? 300 : 5600;
        const w0 = wA, wTot = 1080 + rand() * 90, wEnd = w0 + wTot;
        const target = wEnd + idx * step, b0 = bA;
        const bTot = 2520 + ((((b0 - target) % 360) + 360) % 360);
        let acc = 0, last = performance.now();
        (function f(now) {
          if (S.dead) return rej(new Abort());
          acc += Math.min(now - last, 100);
          last = now;
          const t = Math.min(1, acc / T);
          wA = w0 + wTot * (1 - Math.pow(1 - t, 3));
          const free = b0 - bTot * (1 - Math.pow(1 - t, 2.6));
          const locked = wA + idx * step;
          if (t < 0.8) bA = free;
          else { const k = Math.pow((t - 0.8) / 0.2, 2); bA = locked + norm180(free - locked) * (1 - k); }
          bR = t < 0.6 ? 0.9 : 0.9 - 0.21 * bounce(Math.min(1, (t - 0.6) / 0.4));
          if (t >= 1) { bA = locked; pick = idx; draw(); return res(); }
          draw();
          requestAnimationFrame(f);
        })(last);
      });
    }

    const total = () => Object.values(bets).reduce((a, b) => a + b, 0);
    function paint() {
      v.querySelectorAll("[data-bk]").forEach((b) => {
        const a = bets[b.dataset.bk] || 0;
        $("i", b).textContent = a ? String(a / 100).replace(".", ",") : "";
        b.classList.toggle("has-chip", a > 0);
      });
      totEl.textContent = money(total());
    }
    const hit = (k, n) => {
      if (k[0] === "n") return +k.slice(1) === n;
      switch (k) {
        case "red": return RED.has(n);
        case "black": return n > 0 && !RED.has(n);
        case "odd": return n > 0 && n % 2 === 1;
        case "even": return n > 0 && n % 2 === 0;
        case "low": return n >= 1 && n <= 18;
        case "high": return n >= 19;
        case "d1": return n >= 1 && n <= 12;
        case "d2": return n >= 13 && n <= 24;
        case "d3": return n >= 25;
        default: return k[0] === "c" && n > 0 && n % 3 === +k[1];
      }
    };
    const mul = (k) => (k[0] === "n" ? 36 : k[0] === "d" || k[0] === "c" ? 3 : 2);

    v.addEventListener("click", (e) => {
      const c = e.target.closest("[data-chip]");
      if (c) {
        chip = +c.dataset.chip;
        v.querySelectorAll("[data-chip]").forEach((b) => b.setAttribute("aria-pressed", String(b === c)));
        sfx.click();
        return;
      }
      const b = e.target.closest("[data-bk]");
      if (!b || S.busy) return;
      if (total() + chip > S.bal) { toast("Bakiye yetmiyor."); return; }
      bets[b.dataset.bk] = (bets[b.dataset.bk] || 0) + chip;
      sfx.click();
      paint();
    });

    function lock(on) {
      v.classList.toggle("is-busy", on);
      v.querySelectorAll("[data-act='rspin'],[data-act='rclear'],[data-bk],[data-chip]").forEach((b) => (b.disabled = on));
    }

    ACT.rclear = () => { if (S.busy) return; bets = {}; paint(); };
    ACT.rspin = async () => {
      if (S.busy) return;
      const tot = total();
      if (!tot) { toast("Önce bir yere bahis koy."); return; }
      if (tot > S.bal) { toast("Bakiye yetmiyor."); return; }
      S.busy = true;
      lock(true);
      try {
        setBal(S.bal - tot);
        const idx = randInt(37), num = ORDER[idx];
        resEl.textContent = "Top dönüyor…";
        sfx.drop();
        await spinTo(idx);
        let back = 0;
        Object.entries(bets).forEach(([k, a]) => { if (hit(k, num)) back += a * mul(k); });
        hist.unshift(num);
        hist.length = Math.min(hist.length, 10);
        histEl.innerHTML = hist.map((n) => `<li class="rn-h rn--${kind(n)}">${n}</li>`).join("");
        const label = `Çıkan: ${num} (${KIND_TR[kind(num)]})`;
        if (back > 0) {
          resEl.textContent = `${label}. Kazandın: ${money(back)}`;
          setBal(S.bal + back, true);
          if (back > tot) { sfx.big(); burst(70); } else sfx.win();
        } else {
          resEl.textContent = `${label}. Kasa bu sefer güldü.`;
          sfx.lose();
        }
        await broke();
      } catch (e) {
        if (!(e instanceof Abort)) console.error(e);
      } finally {
        S.busy = false;
        if (!S.dead) lock(false);
      }
    };

    paint();
    return v;
  }

  /* ---------- ÇEKİM (şaka) ---------- */
  function buildVault() {
    const v = h(`<section class="cz-view cz-vault" data-view="vault" hidden>
      <div class="cz-gh">
        <button type="button" class="cz-btn cz-btn--mini cz-btn--dark" data-go="lobby">← Lobi</button>
        <h2 class="cz-gt">ÇE<span>KİM</span></h2>
        <span class="cz-gh__sp"></span>
      </div>
      <div class="cz-pick">
        <div class="cz-safe" data-safe aria-hidden="true">${ART_SAFE}</div>
        <h3 class="cz-pick__q">150.000 TL mi, yoksa 1000 adet mixing mastering kursu mu?</h3>
        <div class="cz-pick__btns">
          <button type="button" class="cz-pbtn cz-pbtn--gold" data-act="pickTL"><b>150.000 TL</b><span>nakit, hemen</span></button>
          <button type="button" class="cz-pbtn cz-pbtn--teal" data-act="pickKurs"><b>1000 kurs</b><span>mixing + mastering</span></button>
        </div>
      </div>
    </section>`);
    const safe = $("[data-safe]", v);

    ACT.pickTL = async () => {
      safe.classList.remove("is-shake");
      void safe.offsetWidth;
      safe.classList.add("is-shake");
      sfx.lose();
      await modal({
        title: "İŞLEM ONAYLANDI",
        html: `<p class="cz-modal__big">150.000 TL</p><p>Ödeme yapılmadı çünkü sanal bakiye :)</p>`,
        buttons: [{ label: "Anladım", cls: "cz-btn--gold", value: 1 }],
      });
    };
    ACT.pickKurs = async () => {
      sfx.big();
      burst(150);
      later(() => burst(90), 700);
      later(() => burst(90), 1400);
      await modal({
        title: "TEBRİKLER!",
        cls: "cz-modal--bonus",
        html: `<div class="cz-bonus">1000 KURS</div><p>1000 kurs hesabına tanımlandı (LUFS −14'e normalize edildi)</p><div class="cz-lufs" aria-hidden="true"><i></i><span>−14 LUFS</span></div>`,
        buttons: [{ label: "Harika", cls: "cz-btn--gold cz-btn--lg", value: 1 }],
      });
    };
    return v;
  }

})();
