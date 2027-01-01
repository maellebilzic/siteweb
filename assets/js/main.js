/* ==========================================================================
   Maëlle Bilzic — portfolio
   Le contenu vient de content/site.json et content/projects.json.
   ========================================================================== */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const root = document.documentElement;
  const body = document.body;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const isNarrow = () => innerWidth <= 760;

  const state = { site: {}, projects: [], photos: [], photo: 0, current: -1, lastFocus: null };

  /* ---------- utilitaires ---------- */
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const media = (p) => {
    if (!p) return "";
    p = String(p).trim();
    if (/^(https?:)?\/\//i.test(p) || p.startsWith("data:")) return p;
    return p.replace(/^\/+/, "");
  };
  const get = (o, path) => path.split(".").reduce((a, k) => (a && a[k] !== undefined ? a[k] : undefined), o);
  const slugify = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const pad = (n) => String(n).padStart(2, "0");
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const frame = () => new Promise(requestAnimationFrame);
  const loadJSON = (url) => fetch(url, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(url); return r.json(); });
  const play = (v) => { if (!v) return; if (!v.getAttribute("src") && v.dataset.src) v.src = v.dataset.src; const p = v.play(); p && p.catch && p.catch(() => {}); };

  /* ---------- texte brouillé (changement d'univers) ---------- */
  const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#+*<>-_";
  function scramble(el, dur = 700) {
    if (!el || el.children.length) return;
    const final = el.dataset.orig ?? el.textContent;
    el.dataset.orig = final;
    if (reduced) { el.textContent = final; return; }
    const t0 = performance.now();
    cancelAnimationFrame(el._raf);
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const shown = Math.floor(p * final.length);
      let out = final.slice(0, shown);
      for (let i = shown; i < final.length; i++) out += final[i] === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      el.textContent = out;
      if (p < 1) el._raf = requestAnimationFrame(step);
      else el.textContent = final;
    };
    el._raf = requestAnimationFrame(step);
  }
  const setText = (el, txt) => { if (!el) return; el.textContent = txt; el.dataset.orig = txt; };

  /* ---------- textes du site ---------- */
  function applySite(site) {
    $$("[data-site]").forEach((el) => {
      const v = get(site, el.dataset.site);
      if (typeof v === "string" && v.trim()) setText(el, v);
    });
    const city = site.city || "Paris";
    $$("[data-site-city]").forEach((el) => setText(el, city.slice(0, 3).toUpperCase()));
    if (site.headline) setText($("#headline"), site.headline);
    if (!fine) { const gi = $('[data-site="galleryIntro"]'); if (gi && /survol/i.test(gi.textContent)) setText(gi, "Touchez un projet pour le regarder"); }
    if (!fine) { const gi = $('[data-site="photosIntro"]'); if (gi && /survol/i.test(gi.textContent)) setText(gi, "Touchez une photo pour l'agrandir"); }
    if (site.seo?.title) document.title = site.seo.title;
    if (site.seo?.description) $('meta[name="description"]')?.setAttribute("content", site.seo.description);

    const callouts = site.callouts || [];
    $$(".callout").forEach((el) => setText(el, (callouts[+el.dataset.callout] || "").replace(" :", "\u00a0:")));
    setText($("#cardRoles"), (site.roles || "").split("·").map((s) => s.trim()).filter(Boolean).join(", "));
    setText($("#cardWhere"), (callouts[3] || `Basée à ${city}`));

    const email = site.contact?.email;
    [$("#footMail"), $("#contactMail")].forEach((a) => { if (email) { a.href = "mailto:" + email; a.textContent = email; } else a.hidden = true; });
    const phone = site.contact?.phone, ph = $("#contactPhone");
    if (phone) { ph.hidden = false; ph.textContent = phone; ph.href = "tel:" + phone.replace(/[^\d+]/g, ""); }
    const socials = (site.socials || []).filter((s) => s && s.label && s.url);
    const html = socials.map((s) => `<li><a class="pill mono" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join("");
    $$(".pills").forEach((ul) => (ul.innerHTML = html));
    $("#year").textContent = new Date().getFullYear();

    const cineV = $("#cineVideo");
    if (site.showreel) cineV.dataset.full = media(site.showreelFull || site.showreel);
    else $("#reelOpen").hidden = true;
  }

  /* ---------- « ce que je fais » : liste modifiable ---------- */
  function buildDomains(services) {
    $("#domains").innerHTML = (services || []).map((cat) => `<li>${esc(cat)}</li>`).join("");
  }

  /* ---------- annotations reliées au showreel ---------- */
  // lignes de rappel : chaque annotation est reliée à un point de l'objet, qui suit sa rotation
  let leaderSet = [];
  function drawLeaders() {
    const svg = $("#leaders");
    if (!svg) return;
    if (isNarrow()) { svg.innerHTML = ""; leaderSet = []; return; }
    let out = "";
    const items = $$("[data-node]").filter((el) => el.offsetParent !== null && !el.classList.contains("is-crowded"));
    items.forEach(() => {
      out += `<path/><rect class="node" width="12" height="12"/><rect class="node-in" width="5" height="5"/>`;
    });
    svg.innerHTML = out;
    const paths = $$("path", svg), nodes = $$(".node", svg), ins = $$(".node-in", svg);
    leaderSet = items.map((el, i) => ({ el, side: el.dataset.node, path: paths[i], node: nodes[i], inn: ins[i], drawn: false }));
    updateLeaders(true);
  }
  // points de départ des traits, en proportion de la photo : cheveux, bout de la chaussure, bras
  const reperes = (r) => Object.fromEntries(Object.entries({ top: [0.51, 0.085], left: [0.07, 0.43], reel: [0.285, 0.225] }).map(([k, [x, y]]) => [k, [r.left + x * r.width, r.top + y * r.height]]));
  function updateLeaders(force) {
    if (!leaderSet.length) return;
    const hero = $(".hero").getBoundingClientRect();
    const r = $("#moi .photo").getBoundingClientRect();
    const A = reperes(r);
    const fallback = {
      top: [r.left + r.width * 0.56, r.top], left: [r.left, r.top + r.height * 0.42],
      bottom: [r.left + r.width * 0.5, r.bottom], right: [r.right, r.top + r.height * 0.5],
    };
    for (const L of leaderSet) {
      const p = (A && A[L.side]) || fallback[L.side];
      const nx = p[0] - hero.left, ny = p[1] - hero.top;
      if (!force && L.lx !== undefined && Math.abs(L.lx - nx) < 0.3 && Math.abs(L.ly - ny) < 0.3) continue;
      L.lx = nx; L.ly = ny;
      const b = L.el.getBoundingClientRect();
      const box = { l: b.left - hero.left, t: b.top - hero.top, r: b.right - hero.left, b: b.bottom - hero.top };
      const uy = box.b + 7;
      const nearLeft = Math.abs(box.l - nx) < Math.abs(box.r - nx);
      const ex = nearLeft ? box.l : box.r;
      const farX = nearLeft ? box.r + 20 : box.l - 20;
      const dir = ex > nx ? 1 : -1;
      const diag = Math.min(Math.abs(uy - ny) * 0.7, Math.abs(ex - nx) * 0.6);
      L.path.setAttribute("d", `M${nx.toFixed(1)} ${ny.toFixed(1)} H${(ex - dir * diag).toFixed(1)} L${ex.toFixed(1)} ${uy.toFixed(1)} H${farX.toFixed(1)}`);
      if (!L.drawn) { L.path.style.setProperty("--len", 4000); L.drawn = true; }
      L.node.setAttribute("x", nx - 6); L.node.setAttribute("y", ny - 6); L.inn.setAttribute("x", nx - 2.5); L.inn.setAttribute("y", ny - 2.5);
    }
  }

  // garde-fou : un panneau secondaire qui chevauche un élément important est masqué
  function guardLayout() {
    $$(".is-crowded").forEach((el) => el.classList.remove("is-crowded"));
    if (isNarrow()) return;
    const vis = (el) => el && el.offsetParent !== null && getComputedStyle(el).display !== "none";
    const box = (el) => el.getBoundingClientRect();
    const hit = (a, b, m = 10) => a.left < b.right + m && a.right > b.left - m && a.top < b.bottom + m && a.bottom > b.top - m;
    const keep = [".top", "#headline", ".domains", ".qui", "#reelOpen"].map((q) => $(q)).filter(vis);
    const optional = $$(".callout:not(#reelOpen)");
    optional.forEach((el) => {
      if (!vis(el)) return;
      const b = box(el);
      const others = keep.filter((k) => k !== el);
      if (others.some((k) => hit(b, box(k))) || b.right > innerWidth - 4 || b.left < 4) { el.classList.add("is-crowded"); return; }
      keep.push(el);
    });
  }

  /* ---------- bande d'index : galerie photo ---------- */
  function buildStrip(photos) {
    const track = $("#strip");
    if (!photos.length) { $(".strip").hidden = true; return; }
    const list = photos.length < 12 ? [...photos, ...photos] : photos;
    track.innerHTML = list.map((ph, k) => {
      const i = k % photos.length;
      return `<button class="slice" type="button" data-index="${i}" aria-label="Voir la photo ${i + 1}${ph.alt ? " : " + esc(ph.alt) : ""}" ${k >= photos.length ? 'tabindex="-1"' : ""}>
        <div class="tint duo"><img src="${esc(media(ph.image))}" alt="" loading="lazy"></div>
      </button>`;
    }).join("");
    $$(".slice", track).forEach((sl) => sl.addEventListener("click", () => openLightbox(+sl.dataset.index)));
  }

  /* ---------- photo en grand ---------- */
  const lb = $("#lightbox"), lbImg = $("#lbImg");
  function showPhoto(i, swap) {
    const n = state.photos.length;
    state.photo = (i + n) % n;
    const ph = state.photos[state.photo];
    const apply = () => { lbImg.src = media(ph.image); lbImg.alt = ph.alt || `Photo ${state.photo + 1}`; $("#lbCount").textContent = `${pad(state.photo + 1)}/${pad(n)}`; };
    if (!swap || reduced) { apply(); return; }
    lbImg.classList.add("is-swap");
    setTimeout(() => { apply(); lbImg.onload = () => lbImg.classList.remove("is-swap"); if (lbImg.complete) lbImg.classList.remove("is-swap"); }, 220);
  }
  async function openLightbox(i) {
    if (!state.photos.length) return;
    showPhoto(i, false);
    await openShell(lb);
    $(".lightbox__x", lb).focus({ preventScroll: true });
  }
  const closeLightbox = () => closeShell(lb);
  $$("[data-lb-close]", lb).forEach((b) => b.addEventListener("click", closeLightbox));
  $("#lbPrev").addEventListener("click", () => showPhoto(state.photo - 1, true));
  $("#lbNext").addEventListener("click", () => showPhoto(state.photo + 1, true));
  let touchX = null;
  lb.addEventListener("touchstart", (e) => (touchX = e.touches[0].clientX), { passive: true });
  lb.addEventListener("touchend", (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX; touchX = null;
    if (Math.abs(dx) > 50) showPhoto(state.photo + (dx < 0 ? 1 : -1), true);
  });

  /* ---------- projets : carrés dispersés ---------- */
  const SLOT_Y = [4, 1, 0, 20, 30, 31, 52, 58, 32, 62];
  const SLOT_END = [34, 54, 79, 16, 46, 71, 31, 57, 89, 82];
  const FORMATS = { paysage: "paysage", "carré": "carre", carre: "carre", portrait: "portrait" };

  function buildField(projects) {
    const field = $("#field");
    const blocks = Math.max(1, Math.ceil(projects.length / 10));
    field.style.setProperty("--blocks", blocks);
    // jusqu'à 6 projets : des rangées pleines (sur 6 colonnes) ; au-delà, les images se dispersent
    const PEU = [[], [6], [3, 3], [2, 2, 2], [3, 3, 3, 3], [3, 3, 2, 2, 2], [2, 2, 2, 2, 2, 2]][projects.length];
    $("#projets").classList.toggle("peu", !!PEU);
    field.innerHTML = projects.map((p, i) => {
      const slot = i % 10, block = Math.floor(i / 10);
      const top = ((SLOT_Y[slot] + block * 100) / blocks).toFixed(2);
      const fmt = FORMATS[(p.format || "").toLowerCase()] || "";
      const info = [p.category, p.year].filter(Boolean).join(", ");
      return `<article class="p-item${p.preview ? " has-preview" : ""}" data-slot="${slot}" data-index="${i}" data-side="${SLOT_END[slot] > 85 ? "l" : "r"}" ${fmt ? `data-format="${fmt}"` : ""} style="top:${top}%${PEU ? `;--part:${PEU[i]}` : ""}">
        <button class="p-item__hit" type="button" aria-label="Ouvrir ${esc(p.title)}${info ? ", " + esc(info) : ""}">
          <div class="p-frame"><div class="tint duo">
            ${p.thumbnail ? `<img src="${esc(media(p.thumbnail))}" alt="" loading="lazy">` : ""}
            ${p.preview ? `<video data-src="${esc(media(p.preview))}" muted loop playsinline preload="none"></video>` : ""}
          </div></div>
          <span class="p-num mono">${pad(i + 1)}.</span>
          <span class="p-cap mono"><span>${esc(p.title)}</span><span class="dim">${esc(info)}</span></span>
        </button>
      </article>`;
    }).join("");

    $("#index").innerHTML = projects.map((p, i) =>
      `<li><button type="button" data-index="${i}">${pad(i + 1)}.${esc(p.title)} - ${esc(p.category || "")}</button></li>`).join("");
    $$("#index button").forEach((b) => b.addEventListener("click", () => openModal(+b.dataset.index)));

    const items = $$(".p-item", field);
    const on = (it) => { it.classList.add("is-on"); play($("video", it)); };
    const off = (it) => { it.classList.remove("is-on"); const v = $("video", it); v && setTimeout(() => v.pause(), 400); };
    items.forEach((it) => {
      const hit = $(".p-item__hit", it);
      if (fine) { it.addEventListener("pointerenter", () => on(it)); it.addEventListener("pointerleave", () => off(it)); }
      hit.addEventListener("focus", () => on(it));
      hit.addEventListener("blur", () => off(it));
      hit.addEventListener("click", () => openModal(+it.dataset.index));
    });
    if (fine) {
      const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
      idle(() => $$("video[data-src]").forEach((v, i) => setTimeout(() => { v.preload = "auto"; v.src = v.dataset.src; }, 300 + i * 120)));
    } else if ("IntersectionObserver" in window) {
      // au toucher : le carré le plus visible lance son extrait
      const ratios = new Map();
      const io = new IntersectionObserver((es) => {
        es.forEach((e) => ratios.set(e.target, e.intersectionRatio));
        let best = null, br = 0.55;
        ratios.forEach((r, el) => { if (r >= br) { best = el; br = r; } });
        items.forEach((it) => (it === best ? !it.classList.contains("is-on") && on(it) : it.classList.contains("is-on") && off(it)));
      }, { threshold: [0, 0.3, 0.55, 0.8, 1] });
      items.forEach((it) => io.observe(it));
    }
  }

  /* ---------- panneau projet ---------- */
  const modal = $("#modal");
  const mMedia = $("#mMedia");

  function parseEmbed(url) {
    if (!url) return null;
    let m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
    if (m) return `https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&rel=0&playsinline=1`;
    m = url.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/([\da-f]+))?/i);
    if (m) {
      const h = m[2] || (url.match(/[?&]h=([\da-f]+)/i) || [])[1];
      return `https://player.vimeo.com/video/${m[1]}?autoplay=1&title=0&byline=0&portrait=0&dnt=1${h ? "&h=" + h : ""}`;
    }
    // vidéos hébergées sur Adobe Portfolio / Behance
    m = url.match(/adobe\.io\/v1\/player\/ccv\/([\w-]+)/);
    if (m) return `https://www-ccv.adobe.io/v1/player/ccv/${m[1]}/embed?bgcolor=%23191919&api_key=BehancePro2View`;
    return null;
  }

  function fillModal(i) {
    const p = state.projects[i];
    const photos = (p.photos || []).filter(Boolean);
    const isPhotos = !p.video && !p.videoUrl && photos.length > 0;
    $("#mNum").textContent = pad(i + 1) + ".";
    setText($("#mTitle"), p.title || "");
    scramble($("#mTitle"), 600);
    $("#mMeta").innerHTML = [
      [p.category, "Cat."],
      [p.year, "An."],
      [isPhotos ? `Série de ${photos.length} photos` : "Film", isPhotos ? "Photo" : "Vidéo"],
    ].filter((r) => r[0]).map(([v, k]) => `<li><span>${esc(v)}</span><span>${esc(k)}</span></li>`).join("");
    $("#mTitle2").textContent = p.title || "";
    $("#mDesc").textContent = p.description || "";
    $("#mFoot").textContent = [p.year, p.category].filter(Boolean).join(" | ");
    mMedia.classList.toggle("is-photos", isPhotos);
    mMedia.innerHTML = "";
    history.replaceState(null, "", "#" + slugify(p.title));
    return { p, photos, isPhotos };
  }

  // l'aperçu Claude interdit les lecteurs d'autres sites : on montre alors l'image et un lien vers le film
  let lecteurBloque = false;
  document.addEventListener("securitypolicyviolation", (e) => {
    if (lecteurBloque || !/frame-src|child-src|default-src/.test(e.effectiveDirective)) return;
    lecteurBloque = true;
    if (state.current >= 0) { const p = state.projects[state.current]; mountMedia({ p, photos: p.photos || [], isPhotos: false }); }
  });
  function mountMedia({ p, photos, isPhotos }) {
    if (isPhotos) {
      mMedia.innerHTML = `<div class="photos" tabindex="0" aria-label="Série photo, faites défiler">${photos.map((s, n) => `<img src="${esc(media(s))}" alt="${esc(p.title)}, photo ${n + 1}">`).join("")}</div>`;
      return;
    }
    const embed = parseEmbed(p.videoUrl);
    if (embed && lecteurBloque) { mMedia.innerHTML = `<a class="m-voir" href="${esc(embed)}" target="_blank" rel="noopener">${p.thumbnail ? `<img src="${esc(media(p.thumbnail))}" alt="">` : ""}<span>Regarder le film</span></a>`; return; }
    if (embed) { mMedia.innerHTML = `<iframe src="${esc(embed)}" title="${esc(p.title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`; return; }
    const src = media(p.video || p.videoUrl || p.preview);
    if (!src) { if (p.thumbnail) mMedia.innerHTML = `<img src="${esc(media(p.thumbnail))}" alt="${esc(p.title)}" style="width:100%;height:100%;object-fit:cover">`; return; }
    const v = document.createElement("video");
    v.src = src; v.controls = true; v.playsInline = true; v.preload = "auto";
    if (p.thumbnail) v.poster = media(p.thumbnail);
    mMedia.appendChild(v);
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
  }

  async function openShell(el) {
    state.lastFocus = document.activeElement;
    el.hidden = false;
    body.classList.add("is-locked");
    await frame(); await frame();
    el.classList.add("is-open");
  }
  async function closeShell(el) {
    if (el.hidden) return;
    el.classList.remove("is-open");
    await wait(reduced ? 0 : 850);
    el.hidden = true;
    if ($$(".modal, .lightbox").every((m) => m.hidden)) body.classList.remove("is-locked");
    state.lastFocus?.focus?.({ preventScroll: true });
  }

  async function openModal(i) {
    if (!state.projects[i]) return;
    state.current = i;
    const ctx = fillModal(i);
    mountMedia(ctx);
    await openShell(modal);
    $(".xbox", modal).focus({ preventScroll: true });
  }
  async function closeModal() {
    const v = $("video", mMedia); v && v.pause();
    await closeShell(modal);
    mMedia.innerHTML = "";
    history.replaceState(null, "", "#projets");
    state.current = -1;
  }
  function stepModal(dir) {
    const n = state.projects.length;
    state.current = (state.current + dir + n) % n;
    mountMedia(fillModal(state.current));
  }
  $$("[data-close]", modal).forEach((b) => b.addEventListener("click", closeModal));
  $("#prevBtn").addEventListener("click", () => stepModal(-1));
  $("#nextBtn").addEventListener("click", () => stepModal(1));

  /* ---------- contact ---------- */
  const contact = $("#contact");
  $$("[data-open-contact]").forEach((b) => b.addEventListener("click", async () => {
    await openShell(contact);
    setTimeout(() => $("#f-name").focus({ preventScroll: true }), reduced ? 0 : 600);
  }));
  $$("[data-close]", contact).forEach((b) => b.addEventListener("click", () => closeShell(contact)));

  const form = $("#contactForm"), status = $("#formStatus");
  const sendBtn = $(".send", form), sendLabel = $(".send__label", form);
  function sendState(cls, label) {
    sendBtn.classList.remove("is-sending", "is-sent", "is-shake");
    void sendBtn.offsetWidth;
    if (cls) sendBtn.classList.add(cls);
    if (label) sendLabel.textContent = label;
    clearTimeout(sendBtn._t);
    if (cls === "is-sent" || cls === "is-shake") sendBtn._t = setTimeout(() => { sendBtn.classList.remove(cls); sendLabel.textContent = "Envoyer"; }, 3200);
  }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    status.className = "form__status";
    const data = Object.fromEntries(new FormData(form));
    let bad = null;
    ["name", "email", "subject", "message"].forEach((k) => {
      const row = form.elements[k].closest(".field-row");
      const wrong = !String(data[k] || "").trim() || (k === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data[k]));
      row.classList.toggle("is-bad", wrong);
      if (wrong && !bad) bad = form.elements[k];
    });
    if (bad) { sendState("is-shake", "Envoyer"); status.textContent = "Remplissez les champs signalés, avec une adresse e-mail valide."; status.classList.add("is-error"); bad.focus(); return; }
    if (data.botcheck) return;
    const c = state.site.contact || {}, key = (c.web3formsKey || "").trim();
    sendBtn.disabled = true;
    sendState("is-sending", "Envoi…");
    const minWait = wait(reduced ? 0 : 750);
    if (!key) {
      // pas encore de clé : la messagerie du visiteur s'ouvre avec le message prérempli
      await minWait;
      sendBtn.disabled = false;
      sendState("is-sent", "Prêt ✓");
      status.textContent = "Votre messagerie s'ouvre avec le message prêt à partir.";
      location.href = `mailto:${c.email || ""}?subject=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(`${data.message}\n\n${data.name}\n${data.email}`)}`;
      return;
    }
    status.textContent = "Envoi en cours…";
    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ access_key: key, subject: `Portfolio : ${data.subject}`, from_name: "Portfolio " + (state.site.name || ""), name: data.name, email: data.email, objet: data.subject, message: data.message }),
      });
      const json = await res.json().catch(() => ({}));
      await minWait;
      if (!res.ok || json.success === false) throw new Error();
      form.reset();
      sendState("is-sent", "Envoyé ✓");
      status.textContent = c.successMessage || "Message envoyé.";
    } catch (err) {
      sendState("is-shake", "Envoyer");
      status.innerHTML = `Le message n'est pas parti. Réessayez, ou écrivez à <a href="mailto:${esc(c.email)}">${esc(c.email)}</a>.`;
      status.classList.add("is-error");
    } finally { sendBtn.disabled = false; }
  });
  form.addEventListener("input", (e) => e.target.closest(".field-row")?.classList.remove("is-bad"));

  /* ---------- panneau « à propos » réductible ---------- */

  /* ---------- clavier ---------- */
  function trap(e, rootEl) {
    const f = $$('a[href], button:not([disabled]), input, textarea, iframe, [tabindex="0"]', rootEl).filter((el) => !el.hidden && el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  document.addEventListener("keydown", (e) => {
    if (!lb.hidden) {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowRight") showPhoto(state.photo + 1, true);
      if (e.key === "ArrowLeft") showPhoto(state.photo - 1, true);
      if (e.key === "Tab") trap(e, lb);
      return;
    }
    if (!cine.hidden) { if (e.key === "Escape") closeCine(); if (e.key === "Tab") trap(e, cine); return; }
    const cOpen = !contact.hidden, mOpen = !modal.hidden;
    if (e.key === "Escape") { if (cOpen) closeShell(contact); else if (mOpen) closeModal(); }
    if (e.key === "Tab") { if (cOpen) trap(e, contact); else if (mOpen) trap(e, modal); }
    if (mOpen && !cOpen && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) {
      if (e.key === "ArrowRight") stepModal(1);
      if (e.key === "ArrowLeft") stepModal(-1);
    }
  });

  /* ---------- heure locale ---------- */
  const clock = $("#clock");
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hour12: true });
  const tick = () => (clock.textContent = fmt.format(new Date()).toUpperCase());
  tick(); setInterval(tick, 15000);

  /* ---------- boucle : carré qui suit la souris, bande, code temporel ---------- */
  const lens = $("#lens"), lensLabel = $("#lensLabel");
  const m = { x: -200, y: -200 }, lp = { x: -200, y: -200 };
  if (fine) {
    body.classList.add("has-lens");
    addEventListener("pointermove", (e) => {
      m.x = e.clientX; m.y = e.clientY; lens.classList.add("is-live");
    }, { passive: true });
    document.addEventListener("pointerleave", () => lens.classList.remove("is-live"));
    document.addEventListener("pointerover", (e) => {
      const card = e.target.closest(".p-item__hit, .slice");
      const link = e.target.closest("a, button");
      const hide = e.target.closest("input, textarea, .m-media, iframe");
      lens.classList.toggle("is-big", !!card);
      lens.classList.toggle("is-small", !card && !!link);
      lens.style.opacity = hide ? 0 : "";
      lensLabel.textContent = card ? "Voir" : "";
    });
  }
  let stageVisible = true;
  new IntersectionObserver((es) => { stageVisible = es[0].isIntersecting; }).observe($("#moi"));
  function loop(now) {
    if (fine) {
      lp.x += (m.x - lp.x) * 0.22; lp.y += (m.y - lp.y) * 0.22;
      lens.style.transform = `translate3d(${lp.x.toFixed(1)}px, ${lp.y.toFixed(1)}px, 0)`;
    }
    if (stageVisible) { bougerPhoto(); updateLeaders(); }
    requestAnimationFrame(loop);
  }


  /* ---------- accueil : showreel en grand, photo qui suit un peu la souris ---------- */
  const cine = $("#cine"), cineVideo = $("#cineVideo");
  // comme au cinéma : la lumière baisse, le film apparaît ; à la fermeture le son et l'image s'éteignent avant le retour de la page
  async function openCine() {
    if (!cineVideo.getAttribute("src")) cineVideo.src = cineVideo.dataset.full;
    clearInterval(fonduSon); cineVideo.volume = 1;
    cineVideo.play().catch(() => {});
    await openShell(cine);
    $(".xbox", cine).focus({ preventScroll: true });
    if (cineVideo.readyState < 2) await Promise.race([new Promise((r) => cineVideo.addEventListener("loadeddata", r, { once: true })), wait(2500)]);
    if (cine.classList.contains("is-open")) cine.classList.add("is-film");
  }
  let fonduSon;
  function closeCine() {
    if (!cine.classList.contains("is-open")) return;
    cine.classList.remove("is-film");
    clearInterval(fonduSon);
    fonduSon = setInterval(() => {
      if (cineVideo.volume > 0.08) cineVideo.volume -= 0.07;
      else { clearInterval(fonduSon); cineVideo.pause(); }
    }, 35);
    closeShell(cine);
  }
  $("#reelOpen").addEventListener("click", openCine);
  $$("[data-cine-close]").forEach((b) => b.addEventListener("click", closeCine));
  const moi = $("#moi .photo"), suivi = { x: 0, y: 0, vx: 0, vy: 0 };
  if (!reduced && matchMedia("(hover: hover) and (min-width: 761px)").matches) addEventListener("pointermove", (e) => { suivi.vx = (0.5 - e.clientX / innerWidth) * 26; suivi.vy = (0.5 - e.clientY / innerHeight) * 14; }, { passive: true });
  function bougerPhoto() {
    suivi.x += (suivi.vx - suivi.x) * 0.06; suivi.y += (suivi.vy - suivi.y) * 0.06;
    const f = moi.parentElement.style; f.setProperty("--mx", suivi.x.toFixed(2) + "px"); f.setProperty("--my", suivi.y.toFixed(2) + "px");
  }

  /* ---------- démarrage ---------- */
  let rz;
  addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { guardLayout(); drawLeaders(); }, 120); });

  async function init() {
    try {
      const [site, projects, photos] = await Promise.all([loadJSON("content/site.json"), loadJSON("content/projects.json"), loadJSON("content/photos.json").catch(() => [])]);
      state.photos = (Array.isArray(photos) ? photos : photos.photos || []).filter((ph) => ph && ph.image);
      state.site = site || {};
      state.projects = (Array.isArray(projects) ? projects : projects.projects || []).filter((p) => p && p.title && !p.hidden);
      applySite(state.site);
      buildDomains(state.site.services);
      buildStrip(state.photos);
      buildField(state.projects);
    } catch (err) {
      console.error(err);
      $("#field").innerHTML = `<p class="mono">Les projets n'ont pas pu être chargés. Rechargez la page.</p>`;
    }
    await Promise.race([document.fonts.ready, wait(1500)]);
    guardLayout(); drawLeaders();
    await frame();
    body.classList.add("is-loaded");
    $$("[data-scr]").forEach((el, i) => setTimeout(() => scramble(el, 800), 300 + i * 40));
    requestAnimationFrame(loop);

    suivreAdresse();
  }

  /* ---------- pages : accueil, galerie photo, projets ---------- */
  const PAGES = { "": "accueil", top: "accueil", accueil: "accueil", galerie: "galerie", projets: "projets" };
  const titreSite = document.title;
  function ouvrirPage(page) {
    if (body.dataset.page === page) return;
    body.dataset.page = page;
    scrollTo(0, 0);
    const h = page === "accueil" ? null : $(`#${page} h2`);
    document.title = h ? `${h.textContent}, ${state.site.name || "Maëlle Bilzic"}` : titreSite;
    if (h) h.focus({ preventScroll: true }); else { guardLayout(); drawLeaders(); }
  }
  // l'adresse suit la page (#galerie, #projets, ou le nom d'un projet) : le bouton retour du navigateur marche
  function suivreAdresse() {
    const a = decodeURIComponent(location.hash.slice(1));
    if (a in PAGES) { ouvrirPage(PAGES[a]); return; }
    const i = state.projects.findIndex((p) => slugify(p.title) === a);
    if (i > -1) { ouvrirPage("projets"); if (modal.hidden) setTimeout(() => openModal(i), 500); }
  }
  document.addEventListener("click", (e) => {
    const lien = e.target.closest('a[href^="#"]');
    const a = lien && lien.getAttribute("href").slice(1);
    if (!lien || !(a in PAGES) || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    try { history.pushState(null, "", "#" + a); } catch (err) { /* aperçu sans historique */ }
    ouvrirPage(PAGES[a]);
  });
  addEventListener("popstate", suivreAdresse);
  init();
})();
