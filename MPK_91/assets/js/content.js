/* Render seluruh konten dinamis MPK 91 dari /api/site. */

function escapeHtml(value) {
  const node = document.createElement("div");
  node.textContent = String(value ?? "");
  return node.innerHTML;
}

function setText(selector, value) {
  if (value === undefined || value === null) return;
  const el = document.querySelector(selector);
  if (el) el.textContent = value;
}

function applySettings(s) {
  setText(".navbar-judul > p:first-child", s.siteName);
  setText(".navbar-judul .subjudul", s.siteSubtitle);
  setText(".site-footer__name", s.siteName);
  setText(".site-footer__subtitle", s.siteSubtitle);
  setText("#hero-title", s.heroTitle);
  setText(".hero-copy p", s.heroBody);
  setText('label[for="aspirasi-field"]', s.aspirasiLabel);
  setText("#aspirasi-status", s.aspirasiStatus);
  const aspirasiField = document.querySelector("#aspirasi-field");
  if (aspirasiField) aspirasiField.placeholder = s.aspirasiPlaceholder ?? "";
  const aspirasiButton = document.querySelector(".aspirasi-form button[type='submit']");
  if (aspirasiButton) aspirasiButton.textContent = s.aspirasiButton ?? "Kirim aspirasi";
  setText(".j-anggota h1", s.memberCount);
  setText(".j-anggota p", s.memberLabel);
  setText(".j-divisi h1", s.divisionCount);
  setText(".j-divisi p", s.divisionLabel);
  setText(".tentang .t-judul h1", s.tentangLabel);
  setText("#info-board-title", s.infoTitle);
  setText(".info-board__header > p", s.infoSubtitle);
  setText("#gallery-title", s.galleryTitle);
  setText("#gallery-note", s.gallerySubtitle);
  setText(".activity-gallery__hint", s.galleryHint);
  setText(".site-footer__tagline", s.footerTagline);
  setText(".site-footer__copy", s.footerCopy);
  const instagram = document.querySelector('.site-footer__social a[aria-label^="Instagram"]');
  if (instagram && s.socialInstagram) instagram.href = s.socialInstagram;
  const tiktok = document.querySelector('.site-footer__social a[aria-label^="TikTok"]');
  if (tiktok && s.socialTiktok) tiktok.href = s.socialTiktok;
}

function renderContent(items) {
  const byCategory = Object.fromEntries(items.map((item) => [item.category, item]));
  const tentang = byCategory.Tentang;
  if (tentang) {
    setText(".tentang-head h1", tentang.title);
    setText(".tentang .t-utama p", tentang.body);
    const photo = document.querySelector(".tentang-foto img");
    if (photo && tentang.image_url) photo.src = tentang.image_url;
  }
  const visi = byCategory.Visi;
  if (visi) {
    setText(".vm-content .visi h1", visi.title);
    setText(".vm-content .visi p", visi.body);
  }
  const misi = byCategory.Misi;
  if (misi) {
    setText(".vm-content .misi h1", misi.title);
    const target = document.querySelector(".vm-content .misi p");
    if (target) {
      target.innerHTML = String(misi.body || "").split(/\r?\n/).map((line) => escapeHtml(line)).join("<br>");
    }
  }
}

let activeNewsTrigger = null;

function renderAnnouncements(items) {
  const layout = document.querySelector(".info-board__layout");
  if (!layout || !items.length) return;
  const lead = items[0];
  const side = items.slice(1, 3);
  const more = items.slice(3);
  const card = (item, variant) => `
    <article class="news-card news-card--${variant}">
      <figure class="news-card__media"><img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" loading="lazy" decoding="async"></figure>
      <div class="news-card__body">
        <p class="news-card__category">${escapeHtml(item.category)}</p>
        <h3 class="news-card__title">${escapeHtml(item.title)}</h3>
        ${item.excerpt ? `<p class="news-card__excerpt">${escapeHtml(item.excerpt)}</p>` : ""}
        ${item.body ? `<button type="button" class="news-card__open" data-announcement-id="${item.id}" aria-haspopup="dialog" aria-controls="news-dialog" aria-label="Baca berita ${escapeHtml(item.title)}">Baca berita</button>` : ""}
      </div>
    </article>`;
  layout.innerHTML = `${card(lead, "lead")}<div class="info-board__side">${side.map((item) => card(item, "compact")).join("")}</div><div class="info-board__more" role="region" aria-label="Berita lainnya">${more.map((item) => card(item, "wide")).join("")}</div>`;
  layout.querySelectorAll("[data-announcement-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const item = items.find((entry) => entry.id === Number(button.dataset.announcementId));
      if (!item) return;
      openNewsDialog(item, button);
    });
  });
}

function openNewsDialog(item, trigger) {
  const dialog = document.querySelector("#news-dialog");
  const scroll = document.querySelector("#news-dialog-scroll");
  if (!dialog || !scroll) return;
  activeNewsTrigger = trigger || null;
  scroll.innerHTML = `<article class="news-article"><p class="news-article__category">${escapeHtml(item.category)}</p><h2 id="news-dialog-title">${escapeHtml(item.title)}</h2>
    ${item.image_url ? `<figure class="news-article__figure"><img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}"></figure>` : ""}
    ${item.excerpt ? `<p>${escapeHtml(item.excerpt)}</p>` : ""}
    ${item.body ? item.body.split(/\n{2,}/).map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("") : ""}</article>`;
  const figure = scroll.querySelector(".news-article__figure");
  const image = figure?.querySelector("img");
  if (image) {
    const markPortrait = () => {
      if (image.naturalWidth && image.naturalHeight > image.naturalWidth) figure.classList.add("is-portrait");
    };
    if (image.complete && image.naturalWidth) markPortrait();
    else image.addEventListener("load", markPortrait, { once: true });
  }
  if (!dialog.open) dialog.showModal();
  document.documentElement.classList.add("news-dialog-open");
  scroll.scrollTop = 0;
  scroll.focus({ preventScroll: true });
}

const newsDialogElement = document.querySelector("#news-dialog");
if (newsDialogElement) {
  newsDialogElement.addEventListener("close", () => {
    document.documentElement.classList.remove("news-dialog-open");
    const trigger = activeNewsTrigger;
    activeNewsTrigger = null;
    if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
  });
}

function renderAlbums(items) {
  const track = document.querySelector(".activity-gallery__track");
  if (!track || !items.length) return;
  track.innerHTML = items.map((album) => {
    const photos = album.photos || [];
    const cover = album.cover_url || photos[0]?.image_url || "";
    const photoCount = photos.length + (cover ? 1 : 0);
    return `<li class="activity-gallery__item"><figure class="activity-gallery__card" data-title="${escapeHtml(album.title)}">
      <button type="button" class="activity-gallery__trigger" aria-haspopup="dialog" aria-controls="gallery-lightbox" aria-label="Buka album ${escapeHtml(album.title)}, ${photoCount} foto">
        ${cover ? `<img class="activity-gallery__cover" src="${escapeHtml(cover)}" alt="${escapeHtml(album.description || album.title)}" width="2048" height="942" loading="lazy" decoding="async">` : ""}
        <span class="activity-gallery__count">${photoCount} foto</span><span class="activity-gallery__title">${escapeHtml(album.title)}</span>
      </button>
      <div class="activity-gallery__photos" hidden>${photos.map((photo) => `<img src="${escapeHtml(photo.image_url)}" alt="${escapeHtml(photo.alt || album.title)}" data-caption="${escapeHtml(photo.caption || album.title)}" data-position="center" width="2048" height="942">`).join("")}</div>
    </figure></li>`;
  }).join("");
}

function renderDivisions(items) {
  const target = document.querySelector("#divisions-list");
  if (!target) return;
  target.innerHTML = items.length ? items.map((item) => `
    <article class="division-card">
      ${item.image_url ? `<img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" loading="lazy">` : ""}
      <div class="division-card__body">
        ${item.subtitle ? `<p class="division-card__subtitle">${escapeHtml(item.subtitle)}</p>` : ""}
        <h2>${escapeHtml(item.title)}</h2>
        ${item.description ? `<p>${escapeHtml(item.description)}</p>` : ""}
      </div>
    </article>`).join("") : '<p class="divisions-empty">Belum ada divisi.</p>';
}

function initAspirationForm() {
  const form = document.querySelector("#aspirasition");
  if (!form) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const field = form.querySelector("#aspirasi-field");
    const status = form.querySelector("#aspirasi-status");
    const button = form.querySelector("button[type='submit']");
    const message = field.value.trim();
    if (!message) {
      status.textContent = "Tulis aspirasimu terlebih dahulu.";
      return;
    }
    button.disabled = true;
    try {
      const response = await fetch("/api/aspirations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || "Gagal mengirim aspirasi.");
      }
      field.value = "";
      status.textContent = "Aspirasi berhasil dikirim. Terima kasih!";
    } catch (error) {
      status.textContent = error.message || "Gagal mengirim aspirasi.";
    } finally {
      button.disabled = false;
    }
  });
}

async function initializeContent() {
  initAspirationForm();
  try {
    const response = await fetch("/api/site", { headers: { Accept: "application/json" } });
    if (!response.ok) return;
    const data = await response.json();
    applySettings(data.settings || {});
    renderContent(data.content || []);
    renderAnnouncements(data.announcements || []);
    renderAlbums(data.albums || []);
    renderDivisions(data.divisions || []);
    window.dispatchEvent(new Event("content:ready"));
  } catch (error) {
    console.warn("Konten dinamis tidak dapat dimuat; markup statis tetap ditampilkan.", error);
  }
}

initializeContent();
