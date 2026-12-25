/* Admin MPK 91 - semua konten website dalam satu halaman. */
const loginPanel = document.querySelector("#login-panel");
const dashboard = document.querySelector("#dashboard");
const loginForm = document.querySelector("#login-form");
const loginMessage = document.querySelector("#login-message");
const logoutButton = document.querySelector("#logout-button");

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
  });
  const text = await response.text();
  let result = {};
  if (text) {
    try { result = JSON.parse(text); } catch {
      throw new Error(`Respons server tidak valid (${response.status}). Buka halaman melalui server Node, bukan Live Server.`);
    }
  }
  if (!response.ok) throw new Error(result.error || `Permintaan gagal (${response.status}).`);
  return result;
}

function escapeHtml(value) {
  const node = document.createElement("div");
  node.textContent = String(value ?? "");
  return node.innerHTML;
}

const uploadInputSelector = 'input[name="image_url"], input[name="cover_url"], input[name="background_url"]';

function setupImageUpload(input) {
  if (input.dataset.uploadBound) return;
  input.dataset.uploadBound = "1";
  const wrapper = document.createElement("div");
  wrapper.className = "upload-field";
  input.parentNode.insertBefore(wrapper, input);
  wrapper.append(input);

  const controls = document.createElement("div");
  controls.className = "upload-controls";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "secondary-button upload-button";
  button.textContent = "Upload gambar";
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/jpeg,image/png,image/webp,image/gif";
  fileInput.hidden = true;
  const status = document.createElement("span");
  status.className = "upload-status";

  button.addEventListener("click", (event) => {
    event.preventDefault();
    fileInput.click();
  });
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    if (!file) return;
    status.textContent = "Mengunggah...";
    button.disabled = true;
    try {
      const response = await fetch("/api/upload", {
        method: "POST", headers: { "Content-Type": file.type }, body: file,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `Upload gagal (${response.status}).`);
      input.value = result.url;
      status.textContent = "Gambar terunggah.";
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
      fileInput.value = "";
    }
  });

  controls.append(button, status);
  wrapper.append(controls, fileInput);
}

function setupAllImageUploads() {
  document.querySelectorAll(uploadInputSelector).forEach(setupImageUpload);
}

new MutationObserver(setupAllImageUploads).observe(document.body, { childList: true, subtree: true });

function setDashboardVisible(visible) {
  loginPanel.hidden = visible;
  dashboard.hidden = !visible;
  logoutButton.hidden = !visible;
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginMessage.textContent = "Memeriksa password...";
  try {
    await api("/api/login", { method: "POST", body: JSON.stringify({ password: document.querySelector("#login-password").value }) });
    loginMessage.textContent = "";
    await initialize();
  } catch (error) { loginMessage.textContent = error.message; }
});

logoutButton.addEventListener("click", async () => {
  await api("/api/logout", { method: "POST" }).catch(() => {});
  setDashboardVisible(false);
  document.querySelector("#login-password").value = "";
});

const tabTitles = {
  home: "Beranda", about: "Tentang & Visi Misi", announcements: "Papan Informasi", albums: "Galeri Kegiatan",
  divisions: "Divisi", aspirations: "Kotak Aspirasi", footer: "Footer",
};
document.querySelectorAll(".admin-tab").forEach((tab) => tab.addEventListener("click", () => {
  document.querySelectorAll(".admin-tab").forEach((item) => item.classList.toggle("is-active", item === tab));
  document.querySelectorAll("[data-panel]").forEach((panel) => { panel.hidden = panel.dataset.panel !== tab.dataset.tab; });
  document.querySelector("#admin-title").textContent = tabTitles[tab.dataset.tab] || "Admin";
}));

let currentSettings = {};

const settingFields = {
  home: [
    ["siteName", "Nama situs"], ["siteSubtitle", "Subjudul situs"], ["heroTitle", "Judul hero"],
    ["heroBody", "Deskripsi hero", "textarea"], ["aspirasiLabel", "Label kotak aspirasi"],
    ["aspirasiPlaceholder", "Placeholder aspirasi"], ["aspirasiStatus", "Teks status aspirasi"],
    ["aspirasiButton", "Teks tombol aspirasi"], ["memberCount", "Jumlah anggota"], ["memberLabel", "Label anggota"],
    ["divisionCount", "Jumlah divisi"], ["divisionLabel", "Label divisi"],
  ],
  about: [["tentangLabel", "Judul bagian tentang"]],
  announcements: [["infoTitle", "Judul Papan Informasi"], ["infoSubtitle", "Subjudul Papan Informasi"]],
  albums: [["galleryTitle", "Judul Galeri"], ["gallerySubtitle", "Deskripsi Galeri", "textarea"], ["galleryHint", "Petunjuk Galeri"]],
  footer: [["footerTagline", "Tagline footer", "textarea"], ["footerCopy", "Teks copyright"], ["socialInstagram", "Link Instagram"], ["socialTiktok", "Link TikTok"]],
};

function renderSettingFields() {
  document.querySelectorAll(".settings-form").forEach((form) => {
    const container = form.querySelector("[data-settings-container]");
    container.innerHTML = settingFields[form.dataset.group].map(([key, label, type]) => {
      const value = escapeHtml(currentSettings[key] ?? "");
      return type === "textarea"
        ? `<label class="span-2">${label}<textarea name="${key}" rows="3">${value}</textarea></label>`
        : `<label>${label}<input name="${key}" value="${value}"></label>`;
    }).join("");
  });
  document.querySelectorAll(".settings-form").forEach((form) => {
    form.onsubmit = async (event) => {
      event.preventDefault();
      const message = form.querySelector(".editor-message");
      const payload = {};
      form.querySelectorAll("[name]").forEach((input) => { payload[input.name] = input.value; });
      try {
        currentSettings = await api("/api/admin/settings", { method: "PUT", body: JSON.stringify(payload) });
        message.textContent = "Tersimpan.";
      } catch (error) { message.textContent = error.message; }
    };
  });
}

async function loadStats() {
  const stats = await api("/api/admin/stats");
  document.querySelector("#stat-announcements").textContent = `${stats.announcements} berita`;
  document.querySelector("#stat-albums").textContent = `${stats.albums} album`;
  document.querySelector("#stat-divisions").textContent = `${stats.divisions} divisi`;
}

const announcementForm = document.querySelector("#announcement-form");
const announcementList = document.querySelector("#announcement-list");
let loadedAnnouncements = [];

function nextAnnouncementPosition() {
  return loadedAnnouncements.length ? Math.max(...loadedAnnouncements.map((item) => Number(item.position) || 0)) + 1 : 0;
}

function openAnnouncement(item = null) {
  announcementForm.hidden = false;
  announcementForm.elements.id.value = item?.id || "";
  announcementForm.elements.category.value = item?.category || "Pengumuman";
  announcementForm.elements.position.value = item?.position ?? nextAnnouncementPosition();
  announcementForm.elements.title.value = item?.title || "";
  announcementForm.elements.excerpt.value = item?.excerpt || "";
  announcementForm.elements.body.value = item?.body || "";
  announcementForm.elements.image_url.value = item?.image_url || "";
  announcementForm.elements.published.checked = item ? Boolean(item.published) : true;
  announcementForm.elements.title.focus();
}

document.querySelector("#new-announcement").addEventListener("click", () => openAnnouncement());

async function loadAnnouncements() {
  const items = await api("/api/admin/announcements");
  loadedAnnouncements = items;
  announcementList.innerHTML = items.length ? "" : '<p class="editor-message">Belum ada berita. Tambahkan berita pertama dari tombol di atas.</p>';
  items.forEach((item) => {
    const row = document.createElement("article");
    row.className = "data-item";
    row.innerHTML = `<img src="${escapeHtml(item.image_url)}" alt="" onerror="this.style.visibility='hidden'">
      <div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.category)} · ${item.published ? "Tampil" : "Draf"}</p></div>
      <div class="item-actions"><button type="button" class="edit">Edit</button><button type="button" class="delete">Hapus</button></div>`;
    row.querySelector(".edit").addEventListener("click", () => openAnnouncement(item));
    row.querySelector(".delete").addEventListener("click", async () => {
      if (!confirm(`Hapus berita "${item.title}"?`)) return;
      await api(`/api/admin/announcements/${item.id}`, { method: "DELETE" });
      await refreshAnnouncements();
    });
    announcementList.append(row);
  });
}

announcementForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = announcementForm.elements.id.value;
  const body = {
    category: announcementForm.elements.category.value, position: Number(announcementForm.elements.position.value || 0),
    title: announcementForm.elements.title.value, excerpt: announcementForm.elements.excerpt.value,
    body: announcementForm.elements.body.value, image_url: announcementForm.elements.image_url.value,
    published: announcementForm.elements.published.checked,
  };
  const message = announcementForm.querySelector(".editor-message");
  try {
    await api(id ? `/api/admin/announcements/${id}` : "/api/admin/announcements", { method: id ? "PUT" : "POST", body: JSON.stringify(body) });
    announcementForm.hidden = true;
    await refreshAnnouncements();
  } catch (error) { message.textContent = error.message; }
});

async function refreshAnnouncements() {
  await Promise.all([loadAnnouncements(), loadStats()]);
}

const albumForm = document.querySelector("#album-form");
const albumList = document.querySelector("#album-list");
const albumPhotos = document.querySelector("#album-photos");

function addPhotoRow(photo = {}) {
  const row = document.createElement("div");
  row.className = "photo-row";
  row.innerHTML = `<input type="text" name="image_url" placeholder="URL atau path foto" value="${escapeHtml(photo.image_url || "")}">
    <input type="text" name="alt" placeholder="Deskripsi foto (alt)" value="${escapeHtml(photo.alt || photo.caption || "")}">
    <button type="button" class="remove-photo" aria-label="Hapus foto">×</button>`;
  row.querySelector(".remove-photo").addEventListener("click", () => row.remove());
  albumPhotos.append(row);
}

function openAlbum(item = null) {
  albumForm.hidden = false;
  albumForm.elements.id.value = item?.id || "";
  albumForm.elements.position.value = item?.position ?? 0;
  albumForm.elements.title.value = item?.title || "";
  albumForm.elements.description.value = item?.description || "";
  albumForm.elements.cover_url.value = item?.cover_url || "";
  albumForm.elements.published.checked = item ? Boolean(item.published) : true;
  albumPhotos.replaceChildren();
  const photos = item?.photos?.length ? item.photos : [{}];
  photos.forEach(addPhotoRow);
  albumForm.elements.title.focus();
}

document.querySelector("#new-album").addEventListener("click", () => openAlbum());
document.querySelector("#add-photo").addEventListener("click", () => addPhotoRow());

async function loadAlbums() {
  const items = await api("/api/admin/albums");
  albumList.innerHTML = items.length ? "" : '<p class="editor-message">Belum ada album. Tambahkan album kegiatan pertama.</p>';
  items.forEach((item) => {
    const row = document.createElement("article");
    row.className = "data-item";
    row.innerHTML = `<img src="${escapeHtml(item.cover_url)}" alt="" onerror="this.style.visibility='hidden'">
      <div><h3>${escapeHtml(item.title)}</h3><p>${item.photos.length} foto · ${item.published ? "Tampil" : "Draf"}</p></div>
      <div class="item-actions"><button type="button" class="edit">Edit</button><button type="button" class="delete">Hapus</button></div>`;
    row.querySelector(".edit").addEventListener("click", () => openAlbum(item));
    row.querySelector(".delete").addEventListener("click", async () => {
      if (!confirm(`Hapus album "${item.title}" beserta seluruh fotonya?`)) return;
      await api(`/api/admin/albums/${item.id}`, { method: "DELETE" });
      await refreshAlbums();
    });
    albumList.append(row);
  });
}

albumForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = albumForm.elements.id.value;
  const photos = [...albumPhotos.querySelectorAll(".photo-row")].map((row, index) => ({
    image_url: row.querySelector('[name="image_url"]').value, alt: row.querySelector('[name="alt"]').value,
    caption: row.querySelector('[name="alt"]').value, position: index,
  }));
  const body = {
    position: Number(albumForm.elements.position.value || 0), title: albumForm.elements.title.value,
    description: albumForm.elements.description.value, cover_url: albumForm.elements.cover_url.value,
    published: albumForm.elements.published.checked, photos,
  };
  const message = albumForm.querySelector(".editor-message");
  try {
    await api(id ? `/api/admin/albums/${id}` : "/api/admin/albums", { method: id ? "PUT" : "POST", body: JSON.stringify(body) });
    albumForm.hidden = true;
    await refreshAlbums();
  } catch (error) { message.textContent = error.message; }
});

async function refreshAlbums() {
  await Promise.all([loadAlbums(), loadStats()]);
}

const contentList = document.querySelector("#content-list");

async function loadContent() {
  const items = await api("/api/admin/content");
  contentList.replaceChildren();
  items.forEach((item) => {
    const form = document.createElement("form");
    form.className = "editor-form";
    form.innerHTML = `<h3>${escapeHtml(item.category)}</h3>
      <div class="form-grid">
        <label class="span-2">Judul<input name="title" value="${escapeHtml(item.title)}" required></label>
        <label class="span-2">Isi<textarea name="body" rows="6">${escapeHtml(item.body)}</textarea></label>
        <label class="span-2">URL atau path gambar<input name="image_url" value="${escapeHtml(item.image_url)}"></label>
      </div>
      <div class="form-actions"><button type="submit" class="primary-button">Simpan ${escapeHtml(item.category)}</button></div>
      <p class="editor-message"></p>`;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const message = form.querySelector(".editor-message");
      try {
        await api(`/api/admin/content/${item.id}`, {
          method: "PUT",
          body: JSON.stringify({ title: form.elements.title.value, body: form.elements.body.value, image_url: form.elements.image_url.value }),
        });
        message.textContent = "Tersimpan.";
      } catch (error) { message.textContent = error.message; }
    });
    contentList.append(form);
  });
}

const divisionForm = document.querySelector("#division-form");
const divisionList = document.querySelector("#division-list");

function openDivision(item = null) {
  divisionForm.hidden = false;
  divisionForm.elements.id.value = item?.id || "";
  divisionForm.elements.title.value = item?.title || "";
  divisionForm.elements.subtitle.value = item?.subtitle || "";
  divisionForm.elements.position.value = item?.position ?? 0;
  divisionForm.elements.image_url.value = item?.image_url || "";
  divisionForm.elements.description.value = item?.description || "";
  divisionForm.elements.background_url.value = item?.background_url || "";
  divisionForm.elements.title.focus();
}

document.querySelector("#new-division").addEventListener("click", () => openDivision());

async function loadDivisions() {
  const items = await api("/api/admin/divisions");
  divisionList.innerHTML = items.length ? "" : '<p class="editor-message">Belum ada divisi. Tambahkan divisi pertama.</p>';
  items.forEach((item) => {
    const row = document.createElement("article");
    row.className = "data-item";
    row.innerHTML = `<img src="${escapeHtml(item.image_url || item.background_url)}" alt="" onerror="this.style.visibility='hidden'">
      <div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.subtitle)} · Urutan ${item.position}</p></div>
      <div class="item-actions"><button type="button" class="edit">Edit</button><button type="button" class="delete">Hapus</button></div>`;
    row.querySelector(".edit").addEventListener("click", () => openDivision(item));
    row.querySelector(".delete").addEventListener("click", async () => {
      if (!confirm(`Hapus divisi "${item.title}"?`)) return;
      await api(`/api/admin/divisions/${item.id}`, { method: "DELETE" });
      await refreshDivisions();
    });
    divisionList.append(row);
  });
}

divisionForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = divisionForm.elements.id.value;
  const body = {
    title: divisionForm.elements.title.value, subtitle: divisionForm.elements.subtitle.value,
    position: Number(divisionForm.elements.position.value || 0), image_url: divisionForm.elements.image_url.value,
    description: divisionForm.elements.description.value, background_url: divisionForm.elements.background_url.value,
  };
  const message = divisionForm.querySelector(".editor-message");
  try {
    await api(id ? `/api/admin/divisions/${id}` : "/api/admin/divisions", { method: id ? "PUT" : "POST", body: JSON.stringify(body) });
    divisionForm.hidden = true;
    await refreshDivisions();
  } catch (error) { message.textContent = error.message; }
});

async function refreshDivisions() {
  await Promise.all([loadDivisions(), loadStats()]);
}

const aspirationList = document.querySelector("#aspiration-list");

async function loadAspirations() {
  const items = await api("/api/admin/aspirations");
  aspirationList.innerHTML = items.length ? "" : '<p class="editor-message">Belum ada aspirasi masuk.</p>';
  items.forEach((item) => {
    const row = document.createElement("article");
    row.className = "data-item data-item--no-image";
    row.innerHTML = `<div><h3>${escapeHtml(item.name || "Anonim")}</h3><p>${escapeHtml(item.message)}</p>
      <p>${escapeHtml(item.created_at)} · ${item.status === "dibaca" ? "Sudah dibaca" : "Baru"}</p></div>
      <div class="item-actions">
        ${item.status === "dibaca" ? "" : '<button type="button" class="mark">Tandai dibaca</button>'}
        <button type="button" class="delete">Hapus</button>
      </div>`;
    row.querySelector(".mark")?.addEventListener("click", async () => {
      await api(`/api/admin/aspirations/${item.id}`, { method: "PATCH", body: JSON.stringify({ status: "dibaca" }) });
      await loadAspirations();
    });
    row.querySelector(".delete").addEventListener("click", async () => {
      if (!confirm("Hapus aspirasi ini?")) return;
      await api(`/api/admin/aspirations/${item.id}`, { method: "DELETE" });
      await loadAspirations();
    });
    aspirationList.append(row);
  });
}

document.querySelectorAll("[data-cancel]").forEach((button) => button.addEventListener("click", () => {
  if (button.dataset.cancel === "announcement") announcementForm.hidden = true;
  if (button.dataset.cancel === "album") albumForm.hidden = true;
  if (button.dataset.cancel === "division") divisionForm.hidden = true;
}));

async function initialize() {
  try {
    const session = await api("/api/session");
    setDashboardVisible(session.authenticated);
    if (!session.authenticated) return;
    currentSettings = await api("/api/admin/settings");
    renderSettingFields();
    setupAllImageUploads();
    await Promise.all([loadStats(), loadAnnouncements(), loadAlbums(), loadContent(), loadDivisions(), loadAspirations()]);
  } catch (error) { setDashboardVisible(false); loginMessage.textContent = error.message; }
}

initialize();
