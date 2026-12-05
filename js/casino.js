/* Gizli bölüm (Parça 5'te doldurulacak). Yalnızca parola doğrulandıktan sonra dinamik yüklenir. */
(() => {
  const CSS = `
.secret{position:fixed;inset:0;z-index:800;display:grid;place-items:center;text-align:center;color:var(--text);background:radial-gradient(60rem 40rem at 50% 40%,#0f1a2e,#05070c 70%);animation:secret-in .5s ease both}
.secret.is-closing{opacity:0;transition:opacity .28s ease}
.secret__eyebrow{margin:0 0 .5rem;color:var(--accent);font-family:var(--font-mono);font-size:var(--fs-xs);letter-spacing:.14em;text-transform:uppercase}
.secret h2{margin:0;font-size:var(--fs-2xl)}
.secret__close{position:absolute;top:max(1rem,env(safe-area-inset-top));right:max(1rem,env(safe-area-inset-right));display:grid;place-items:center;width:2.75rem;height:2.75rem;padding:0;color:var(--text);background:transparent;border:1px solid var(--line-strong);border-radius:50%;cursor:pointer;transition:border-color .15s ease,background-color .15s ease}
.secret__close:hover{border-color:var(--accent);background:rgba(25,230,201,.08)}
.secret__close svg{width:1.1rem;height:1.1rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
@keyframes secret-in{from{opacity:0}}
@media (prefers-reduced-motion:reduce){.secret{animation:none}.secret.is-closing{transition:none}}
`;

  window.openCasino = function openCasino() {
    if (document.getElementById("gizli-bolum")) return;

    if (!document.getElementById("gizli-bolum-css")) {
      const style = document.createElement("style");
      style.id = "gizli-bolum-css";
      style.textContent = CSS;
      document.head.append(style);
    }

    const root = document.createElement("section");
    root.id = "gizli-bolum";
    root.className = "secret";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Gizli bölüm");
    root.innerHTML =
      '<button class="secret__close" type="button" aria-label="Kapat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<div><p class="secret__eyebrow">Gizli bölüm</p><h2 class="text-gradient">Yakında</h2></div>';

    const prevFocus = document.activeElement;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    const inerted = [...document.body.children].filter(
      (el) => !el.inert && !["SCRIPT", "STYLE"].includes(el.tagName) && !el.classList.contains("glitch")
    );

    document.body.append(root);
    inerted.forEach((el) => (el.inert = true));
    html.style.overflow = "hidden";

    const closeBtn = root.querySelector(".secret__close");
    closeBtn.focus();

    function onKey(e) {
      if (e.key === "Escape") close();
      else if (e.key === "Tab") {
        e.preventDefault();
        closeBtn.focus();
      }
    }

    function close() {
      document.removeEventListener("keydown", onKey);
      inerted.forEach((el) => (el.inert = false));
      html.style.overflow = prevOverflow;
      const done = () => {
        root.remove();
        prevFocus && prevFocus.focus && prevFocus.focus();
      };
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
      root.classList.add("is-closing");
      setTimeout(done, 300);
    }

    closeBtn.addEventListener("click", close);
    document.addEventListener("keydown", onKey);
  };
})();
