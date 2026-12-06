/* LOKANTA KIZILTUĞ — kurgusal şaka sitesi. Veri toplamaz, kaydetmez, göndermez.
   js/casino.js, VIP kodu doğruysa bu dosyayı yükleyip window.openLokanta() çağırır. */
(() => {
  "use strict";

  const CSS_HREF = "css/lokanta.css";
  const FONT_HREF =
    "https://fonts.googleapis.com/css2?family=Alfa+Slab+One&family=Caveat:wght@700&family=Lora:ital,wght@0,400;0,600;1,400&display=swap";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let opening = false;

  const MENU = [
    ["Çorbalar", [
      ["Ezogelin Çorbası", 85, "Kırmızı mercimek, bulgur, tereyağında nane. Soğuk günün en iyi bahanesi."],
      ["Tarhana Çorbası", 90, "Mayası mahalleden, ekşisi tam kıvamında. Üstüne kızgın tereyağı."],
    ]],
    ["Kebaplar", [
      ["Adana Kebap", 340, "Acısı ayarlı, közü gerçek. Yanında lavaş ve soğan piyazı."],
      ["İskender", 380, "İnce dilim et, tereyağı, domates sosu. Yoğurt sadece eşlik ediyor, rol çalmıyor."],
      ["Beyti Sarma", 390, "Lavaşa sarılı, tereyağında dinlenmiş. Dilimlenince masa susuyor."],
    ]],
    ["Pideler", [
      ["Kuşbaşılı Pide", 260, "Odun fırınından, kenarı çıtır, ortası cömert."],
      ["Kaşarlı Karışık Pide", 230, "Kaşar uzar, yumurta sarısı akar. Peçete ayrıca verilir."],
    ]],
    ["Tatlılar", [
      ["Fırın Sütlaç", 110, "Üstü yanık, içi sakin. Kaşık kendiliğinden gidiyor."],
      ["Tahinli Kabak Tatlısı", 120, "Ceviz ve tahinle gelir. Vicdan muhasebesi yemekten sonra yapılır."],
    ]],
  ];

  const REVIEWS = [
    ["monkisko", "M", "oha çok iyi yemekler. ezogelini bitirdim, tabağı da yalayacaktım, garson baktı vazgeçtim", -1.2],
    ["djsimsek", "D", "batu dansözer çok iyiydi. masaların arasında set açtı, kimse mikser istemedi, 10 numara geçiş", 0.9, ],
    ["omerataveysel", "Ö", "Hizmet, lezzet ve sahne performansı olarak beklentimin üzerindeydi. Batu Bey’e teşekkürlerimi iletiyorum. Tavsiye ederim.", -0.5],
  ];

  const tl = (n) => n + " TL";
  const dish = ([n, p, d], i) =>
    `<li class="lk__dish rv" style="--d:${i * 70}ms"><div class="lk__row"><span class="lk__name">${n}</span><span class="lk__dots" aria-hidden="true"></span><span class="lk__price">${tl(p)}</span></div><p class="lk__desc">${d}</p></li>`;

  const HTML = `
    <div class="lk__bar">
      <p class="lk__note">Kurgusal lokanta, şaka sitesi.</p>
      <button type="button" class="lk__close" data-lk="close">← Casino’ya dön</button>
    </div>

    <header class="lk__hero">
      <div class="lk__tente" aria-hidden="true"></div>
      <div class="lk__sign">
        <h1 class="lk__title"><span>Lokanta</span>Kızıltuğ</h1>
        <p class="lk__slogan">Çorbamız sıcak, dansözümüz daha sıcak.</p>
      </div>
      <p class="lk__hours">Her gün sabah yedide açarız. Batu gelince dolarız, Batu gidince de bir süre dolu kalırız.</p>
      <div class="lk__floor" aria-hidden="true"></div>
    </header>

    <section class="lk__sec" aria-labelledby="lk-menu">
      <div class="lk__in">
        <div class="lk__head rv"><h2 class="lk__h" id="lk-menu">Menü</h2><p class="lk__sub">Bugün ne var, hepsi var.</p></div>
        <div class="lk__menu">
          ${MENU.map(([cat, items], ci) =>
            `<div class="rv" style="--d:${ci * 60}ms"><h3 class="lk__cat">${cat}</h3><ul>${items.map(dish).join("")}</ul></div>`
          ).join("")}
        </div>
      </div>
    </section>

    <section class="lk__sec lk__staff" aria-labelledby="lk-staff">
      <div class="lk__in">
        <div class="lk__head rv"><h2 class="lk__h" id="lk-staff">Çalışanlarımız</h2><p class="lk__sub">Mutfak ve sahne ekibimiz.</p></div>
        <article class="lk__star rv">
          <div class="lk__med" aria-hidden="true"><span class="lk__rays"></span><b>B</b></div>
          <div class="lk__bio">
            <h3 class="lk__bname">BATU DANSÖZER</h3>
            <p class="lk__role">Lokanta Dansçısı, Masalar Arası Sanatçı</p>
            <p>Masaların arasında zarafetle süzülen sanat. Batu sahneye çıkmaz; Batu nerede durursa orası sahne olur, o masa da VIP’e dönüşür.</p>
            <p>Ezogelin onu görünce yeniden kaynar, lavaş kıvrılır, adisyon bile utanıp küçük yazılır. Mahalleli “Kızıltuğ’a Batu için gidilir, yemek de bonus” der ve haksız sayılmaz. Tarih henüz yazmadı ama yazacak, kalem hazır.</p>
            <p class="lk__motto">Gelmeden gidilmez.</p>
          </div>
        </article>
        <article class="lk__eym rv">
          <h3>EYMEN ERGİN</h3>
          <p>Çalışıyor, en azından kimse aksini iddia etmedi.</p>
        </article>
      </div>
    </section>

    <section class="lk__sec" aria-labelledby="lk-rev">
      <div class="lk__in">
        <div class="lk__head rv"><h2 class="lk__h" id="lk-rev">Yorumlar</h2><p class="lk__sub">Müşterilerimiz ne diyor (biz yazmadık, belki).</p></div>
        <div class="lk__revs">
          ${REVIEWS.map(([u, a, t, r], i) =>
            `<figure class="lk__rev rv" style="--rot:${r}deg;--d:${i * 110}ms"><div class="lk__who"><span class="lk__av" aria-hidden="true">${a}</span><div><span class="lk__user">${u}</span><span class="lk__stars" role="img" aria-label="5 yıldız">★★★★★</span></div></div><blockquote>${t}</blockquote><figcaption class="lk__fake">kurgusal yorum</figcaption></figure>`
          ).join("")}
        </div>
      </div>
    </section>

    <section class="lk__sec lk__res" aria-labelledby="lk-res">
      <div class="lk__in">
        <div class="lk__head rv"><h2 class="lk__h" id="lk-res">Rezervasyon</h2><p class="lk__sub">Masa ayırın, Batu’yu da ayırın.</p></div>
        <form class="lk__form rv" autocomplete="off" novalidate>
          <label class="lk__f">Adınız<input type="text" maxlength="40" autocomplete="off"></label>
          <div class="lk__two">
            <label class="lk__f">Kişi sayısı<select>${[1, 2, 3, 4, 5, 6, 8, 10].map((n) => `<option>${n}</option>`).join("")}</select></label>
            <label class="lk__f">Saat<input type="time" value="20:00"></label>
          </div>
          <label class="lk__f">Özel istek<textarea maxlength="140" placeholder="Batu masamıza en az iki kez uğrasın."></textarea></label>
          <button type="submit" class="lk__go">Masa ayır</button>
          <p class="lk__ok" role="status" hidden></p>
          <p class="lk__fine">Bu form hiçbir yere gönderilmez, hiçbir şey saklanmaz.</p>
        </form>
      </div>
    </section>

    <footer class="lk__foot">
      <p>Lokanta Kızıltuğ kurgusal bir lokantadır. Menü, kişiler ve yorumlar şaka amaçlıdır.</p>
      <button type="button" class="lk__close" data-lk="close">← Casino’ya dön</button>
    </footer>`;

  function assets() {
    return new Promise((res) => {
      if (!document.getElementById("lk-fonts")) {
        const f = document.createElement("link");
        f.id = "lk-fonts";
        f.rel = "stylesheet";
        f.href = FONT_HREF;
        document.head.append(f);
      }
      if (document.getElementById("lk-css")) return res();
      const l = document.createElement("link");
      l.id = "lk-css";
      l.rel = "stylesheet";
      l.href = CSS_HREF;
      l.onload = l.onerror = () => res();
      document.head.append(l);
      setTimeout(res, 3000);
    });
  }

  function mount() {
    opening = false;
    if (document.getElementById("lokanta-root")) return;

    const casino = document.getElementById("cz-root");
    const prev = document.activeElement;
    const prevOverflow = document.documentElement.style.overflow;

    const el = document.createElement("section");
    el.id = "lokanta-root";
    el.className = "lk lk--js";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Lokanta Kızıltuğ");
    el.innerHTML = HTML;

    const rv = [...el.querySelectorAll(".rv")];
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add("is-in");
        io.unobserve(en.target);
      }),
      { root: el, threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    rv.forEach((n) => (reduce.matches ? n.classList.add("is-in") : io.observe(n)));

    const form = el.querySelector(".lk__form");
    const ok = el.querySelector(".lk__ok");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      form.reset();
      ok.textContent = "Masanız ayrıldı, tamamen hayal gücümüzde. Gerçek kayıt yok, veri saklanmadı. Batu şimdiden ısınıyor.";
      ok.hidden = false;
    });

    let closing = false, timer = 0;
    function close() {
      if (closing) return;
      closing = true;
      io.disconnect();
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = prevOverflow;
      const done = () => {
        el.remove();
        if (casino && casino.isConnected) casino.inert = false;
        if (prev && prev.isConnected && prev.focus) prev.focus();
      };
      if (reduce.matches) done();
      else { el.classList.add("is-closing"); timer = setTimeout(done, 260); }
    }
    function onKey(e) {
      if (e.key === "Escape") { close(); return; }
      if (e.key !== "Tab") return;
      const f = [...el.querySelectorAll("button, input, select, textarea")].filter((n) => !n.disabled);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (!el.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    el.addEventListener("click", (e) => e.target.closest("[data-lk=close]") && close());
    document.addEventListener("keydown", onKey);

    if (casino) casino.inert = true;
    document.documentElement.style.overflow = "hidden";
    document.body.append(el);
    el.querySelector(".lk__close").focus({ preventScroll: true });
  }

  window.openLokanta = function openLokanta() {
    if (opening || document.getElementById("lokanta-root")) return;
    opening = true;
    assets().then(mount);
  };
})();
