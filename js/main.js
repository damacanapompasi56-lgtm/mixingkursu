/* NOT: Öğrenci girişi parolası istemci tarafında kontrol edilir (js/login.js, SHA-256); gerçek güvenlik değildir. */
/* Tek yerden marka adı: yalnızca BRAND değerini değiştirin. */
const BRAND = "SESİN USTASI";

document.querySelectorAll("[data-brand]").forEach((el) => (el.textContent = BRAND));
document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
document.title = `${BRAND} — Mixing & Mastering Kursu`;

/* Mobil menü */
const toggle = document.querySelector(".nav-toggle");
const nav = document.getElementById("site-nav");

function setMenu(open) {
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Menüyü kapat" : "Menüyü aç");
  nav.classList.toggle("is-open", open);
}

toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
nav.addEventListener("click", (e) => e.target.closest("a") && setMenu(false));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav.classList.contains("is-open")) {
    setMenu(false);
    toggle.focus();
  }
});
matchMedia("(min-width: 52.01rem)").addEventListener("change", (e) => e.matches && setMenu(false));

/* Aktif bölüm vurgusu */
const links = [...document.querySelectorAll(".nav__link")];
const io = new IntersectionObserver(
  (entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      links.forEach((a) =>
        a.toggleAttribute("aria-current", a.getAttribute("href") === `#${en.target.id}`)
      );
    });
  },
  { rootMargin: "-40% 0px -55% 0px" }
);
links.forEach((a) => {
  const s = document.querySelector(a.getAttribute("href"));
  if (s) io.observe(s);
});
