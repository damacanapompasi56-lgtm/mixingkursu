/* Akordeon (müfredat, SSS) + öğrenci girişi modalı */
(() => {
  document.querySelectorAll("[data-acc]").forEach((acc) => {
    const triggers = [...acc.querySelectorAll(".acc__trigger")];

    acc.addEventListener("click", (e) => {
      const t = e.target.closest(".acc__trigger");
      if (!t) return;
      const open = t.getAttribute("aria-expanded") !== "true";
      t.setAttribute("aria-expanded", String(open));
      t.closest(".acc__item").classList.toggle("is-open", open);
    });

    acc.addEventListener("keydown", (e) => {
      const i = triggers.indexOf(document.activeElement);
      if (i < 0) return;
      const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: triggers.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      triggers[(next + triggers.length) % triggers.length].focus();
    });
  });
})();
