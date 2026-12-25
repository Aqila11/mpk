/* MPK 91 - server Node + SQLite untuk halaman publik, admin, upload, Papan Informasi, dan Galeri. */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const root = __dirname;
const dataDir = path.join(root, "data");
const uploadDir = path.join(root, "uploads");
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadDir, { recursive: true });

const envPath = path.join(root, ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/i);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
    }
  }
}

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "127.0.0.1";
const adminPassword = process.env.ADMIN_PASSWORD || "";
if (adminPassword.length < 12) {
  console.error("Set ADMIN_PASSWORD in MPK_91/.env to at least 12 characters.");
  process.exit(1);
}

const db = new DatabaseSync(path.join(dataDir, "content.db"));
db.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL DEFAULT 'Pengumuman',
    title TEXT NOT NULL,
    excerpt TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0,
    published INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0,1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS activity_albums (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    cover_url TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0,
    published INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0,1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS activity_photos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    album_id INTEGER NOT NULL,
    image_url TEXT NOT NULL,
    alt TEXT NOT NULL DEFAULT '',
    caption TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (album_id) REFERENCES activity_albums(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
  );
`);

const defaultSettings = {
  siteName: "MPK 91",
  siteSubtitle: "Majelis Permusyawaratan Kelas",
  heroTitle: "Suarakan Aspirasimu",
  heroBody: "Sampaikan ide atau masukanmu kepada MPK 91 melalui ruang aspirasi ini.",
  aspirasiLabel: "Tulis aspirasimu",
  aspirasiPlaceholder: "Ceritakan hal yang ingin kamu sampaikan...",
  aspirasiStatus: "Aspirasimu akan kami tindak lanjuti",
  aspirasiButton: "Kirim aspirasi",
  memberCount: "32",
  memberLabel: "Anggota",
  divisionCount: "4",
  divisionLabel: "Divisi",
  tentangLabel: "Tentang",
  infoTitle: "Papan Informasi",
  infoSubtitle: "Informasi terbaru",
  galleryTitle: "Galeri Kegiatan",
  gallerySubtitle: "Waktu berjalan, tapi setiap momennya tetap tinggal di sini.",
  galleryHint: "Klik foto untuk membuka album, atau geser ke samping",
  footerTagline: "Sampaikan ide atau masukanmu kepada MPK 91.",
  footerCopy: "\u00a9 2026 MPK 91 \u00b7 Majelis Permusyawaratan Kelas",
  socialInstagram: "#",
  socialTiktok: "#",
};
const defaultSetting = db.prepare("INSERT OR IGNORE INTO settings(key, value) VALUES(?, ?)");
for (const [key, value] of Object.entries(defaultSettings)) defaultSetting.run(key, value);

// Pindahkan Papan Informasi dan Galeri Kegiatan lama ke database satu kali, tanpa menghapus data yang sudah ada.
if (!db.prepare("SELECT 1 FROM settings WHERE key='seedOriginalContent'").get()) {
  const insertAnnouncement = db.prepare("INSERT INTO announcements(category,title,excerpt,body,image_url,position,published) VALUES(?,?,?,?,?,?,1)");
  const insertAlbum = db.prepare("INSERT INTO activity_albums(title,description,cover_url,position,published) VALUES(?,?,?,?,1)");
  const insertPhoto = db.prepare("INSERT INTO activity_photos(album_id,image_url,alt,caption,position) VALUES(?,?,?,?,?)");
  const originalAnnouncements = [
    ["Pengumuman", "PORAK 2026 segera hadir", "Poster PORAK 2026 menampilkan dua siswa dengan ilustrasi olahraga dan musik.",
      "Poster PORAK 2026 menampilkan dua siswa dengan ilustrasi bola, raket, dan alat musik. Di bagian atas poster terdapat logo sekolah dan MPK 91.\n\nTulisan \"COMING SOON\" di tengah poster menandai bahwa informasi lengkap kegiatan ini belum diumumkan melalui poster.",
      "./assets/images/contents/porak.jpeg", 0],
    ["Dokumentasi", "Kebersamaan siswa di halaman sekolah", "Siswa berfoto bersama di bawah pepohonan halaman sekolah.",
      "Sejumlah siswa berfoto bersama di halaman sekolah. Mereka berpose menghadap kamera dengan latar pepohonan dan atap gedung sekolah.\n\nFoto kedua memperlihatkan suasana yang sama dari sudut lain. Sebagian siswa memberi gestur tangan ke arah kamera.",
      "./assets/images/contents/berita/dokumentasi-luar-1.jpg", 1],
    ["Dokumentasi", "Sorak siswa di dalam aula", "Siswa bersorak dan mengangkat tangan sambil memegang megafon di dalam aula.",
      "Di dalam aula, sejumlah siswa bersorak sambil mengangkat tangan. Salah satu siswa memegang megafon di tengah kerumunan.\n\nBarisan siswa lain terlihat duduk di tribun dan mengikuti suasana dari kejauhan.",
      "./assets/images/contents/berita/dokumentasi-aula.jpg", 2],
  ];
  const originalAlbums = [
    { title: "Porak", cover_url: "./assets/images/contents/porak1 (2).JPG", photos: [
      ["./assets/images/contents/porak1 (1).JPG", "Bagian kiri foto kelompok MPK 91 di aula sekolah, digunakan sementara untuk pratinjau galeri."],
      ["./assets/images/contents/porak1 (3).JPG", "Bagian kanan foto kelompok MPK 91 di aula sekolah, digunakan sementara untuk pratinjau galeri."],
    ] },
    { title: "Dokumentasi MPK 91", cover_url: "./assets/images/background/main1.jpg", photos: [
      ["./assets/images/background/main1.jpg", "Foto kelompok MPK 91 di aula sekolah, digunakan sementara untuk pratinjau galeri."],
      ["./assets/images/background/main1.jpg", "Bagian kanan foto kelompok MPK 91 di aula sekolah, digunakan sementara untuk pratinjau galeri."],
    ] },
    { title: "Dokumentasi MPK 91", cover_url: "./assets/images/background/main1.jpg", photos: [
      ["./assets/images/background/main1.jpg", "Foto kelompok MPK 91 di aula sekolah, digunakan sementara untuk pratinjau galeri."],
      ["./assets/images/background/main1.jpg", "Bagian kiri foto kelompok MPK 91 di aula sekolah, digunakan sementara untuk pratinjau galeri."],
    ] },
    { title: "Dokumentasi MPK 91", cover_url: "./assets/images/background/main1.jpg", photos: [
      ["./assets/images/contents/Screenshot 2026-06-21 120342.png", "Bagian kanan foto kelompok MPK 91 di aula sekolah, digunakan sementara untuk pratinjau galeri."],
      ["./assets/images/background/main1.jpg", "Bagian kiri foto kelompok MPK 91 di aula sekolah, digunakan sementara untuk pratinjau galeri."],
    ] },
  ];
  db.exec("BEGIN");
  try {
    originalAnnouncements.forEach((item) => insertAnnouncement.run(...item));
    originalAlbums.forEach((album, albumIndex) => {
      const albumId = Number(insertAlbum.run(album.title, "", album.cover_url, albumIndex).lastInsertRowid);
      album.photos.forEach(([imageUrl, alt], photoIndex) => insertPhoto.run(albumId, imageUrl, alt, alt, photoIndex));
    });
    db.prepare("INSERT INTO settings(key, value) VALUES('seedOriginalContent', '1')").run();
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

// Samakan data konten lama dengan teks yang tampil di halaman sebelum dibuat dinamis.
db.exec(`
  UPDATE content SET title='Suarakan Aspirasimu', body='Sampaikan ide atau masukanmu kepada MPK 91 melalui ruang aspirasi ini.'
    WHERE category='Beranda' AND title='Ada aspirasi untuk MPK 91?';
  UPDATE content SET body='Terwujudnya Majelis Perwakilan Kelas sebagai lembaga representatif yang berintegritas, kolaboratif, inovatif, dan adaptif dalam mewujudkan tata kelola organisasi yang aspiratif, berkualitas, dan berdaya saing.'
    WHERE category='Visi' AND body LIKE 'Lorem ipsum%';
  UPDATE content SET body='1. Menampung, mengolah dan menyampaikan aspirasi siswa kepada sekolah secara transparan serta menjembatani komunikasi yang harmonis antara siswa dengan pihak sekolah.
2. Memperkuat sinergi antara MPK sebagai pengawas, OSIS sebagai pelaksana, dan siswa sebagai pemilik suara. Agar setiap kegiatan sekolah edukatif, terarah, dan akuntabel.
3. Mengoptimalkan fungsi pengawasan MPK terhadap kinerja dan program kerja OSIS/MPK melalui solusi dan inovasi guna mencapai evaluasi yang efektif sehingga terciptanya ekosistem kerja yang produktif.'
    WHERE category='Misi' AND body LIKE 'Lorem ipsum%';
`);

function readSettings() {
  return Object.fromEntries(db.prepare("SELECT key, value FROM settings").all().map((row) => [row.key, row.value]));
}

const sessions = new Map();
const sessionLifetime = 8 * 60 * 60 * 1000;

function sendJson(response, status, value, extraHeaders = {}) {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body),
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  response.end(body);
}

function jsonBody(request) {
  return new Promise((resolve, reject) => {
    let raw = "";
    request.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 10 * 1024 * 1024) {
        reject(Object.assign(new Error("Ukuran data terlalu besar."), { status: 413 }));
        request.destroy();
      }
    });
    request.on("end", () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { reject(Object.assign(new Error("Format JSON tidak valid."), { status: 400 })); }
    });
  });
}

function sessionFor(request) {
  const match = (request.headers.cookie || "").match(/(?:^|;\s*)mpk_session=([a-f0-9]{64})(?:;|$)/);
  if (!match) return null;
  const expiry = sessions.get(match[1]);
  if (!expiry || expiry < Date.now()) { sessions.delete(match[1]); return null; }
  sessions.set(match[1], Date.now() + sessionLifetime);
  return match[1];
}

function sessionCookie(sessionId, maxAge) {
  return `mpk_session=${sessionId}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}

function requireSession(request, response) {
  if (!sessionFor(request)) {
    sendJson(response, 401, { error: "Silakan masuk terlebih dahulu." });
    return false;
  }
  return true;
}

async function handleApi(request, response, url) {
  if (url.pathname === "/api/session" && request.method === "GET") {
    return sendJson(response, 200, { authenticated: Boolean(sessionFor(request)) });
  }
  if (url.pathname === "/api/login" && request.method === "POST") {
    const body = await jsonBody(request);
    if (body.password !== adminPassword) return sendJson(response, 401, { error: "Password tidak sesuai." });
    const id = crypto.randomBytes(32).toString("hex");
    sessions.set(id, Date.now() + sessionLifetime);
    return sendJson(response, 200, { authenticated: true }, { "Set-Cookie": sessionCookie(id, sessionLifetime / 1000) });
  }
  if (url.pathname === "/api/logout" && request.method === "POST") {
    const id = sessionFor(request);
    if (id) sessions.delete(id);
    return sendJson(response, 200, { authenticated: false }, { "Set-Cookie": sessionCookie("", 0) });
  }

  if (url.pathname === "/api/site" && request.method === "GET") {
    const announcements = db.prepare("SELECT * FROM announcements WHERE published=1 ORDER BY position ASC, id DESC").all();
    const albums = db.prepare("SELECT * FROM activity_albums WHERE published=1 ORDER BY position ASC, id DESC").all().map((album) => ({
      ...album,
      photos: db.prepare("SELECT * FROM activity_photos WHERE album_id=? ORDER BY position ASC, id ASC").all(album.id),
    }));
    return sendJson(response, 200, {
      settings: readSettings(),
      announcements,
      albums,
      gallery: db.prepare("SELECT * FROM gallery ORDER BY position ASC, id ASC").all(),
      divisions: db.prepare("SELECT * FROM divisions ORDER BY position ASC, id ASC").all(),
      content: db.prepare("SELECT * FROM content ORDER BY position ASC, id ASC").all(),
    });
  }

  if (url.pathname === "/api/aspirations" && request.method === "POST") {
    const body = await jsonBody(request);
    const message = String(body.message || "").trim();
    if (!message) return sendJson(response, 400, { error: "Aspirasi tidak boleh kosong." });
    const result = db.prepare("INSERT INTO aspirations (name, message) VALUES (?, ?)").run(String(body.name || "").trim().slice(0, 80), message.slice(0, 2000));
    return sendJson(response, 201, { id: Number(result.lastInsertRowid) });
  }

  if (!requireSession(request, response)) return;

  if (url.pathname === "/api/admin/stats" && request.method === "GET") {
    const count = (table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
    return sendJson(response, 200, {
      announcements: count("announcements"), albums: count("activity_albums"), photos: count("activity_photos"),
      aspirations: count("aspirations"), divisions: count("divisions"), gallery: count("gallery"), content: count("content"),
    });
  }

  if (url.pathname === "/api/admin/announcements" && request.method === "GET") {
    return sendJson(response, 200, db.prepare("SELECT * FROM announcements ORDER BY position ASC, id DESC").all());
  }
  if (url.pathname === "/api/admin/announcements" && request.method === "POST") {
    const b = await jsonBody(request);
    if (!String(b.title || "").trim()) return sendJson(response, 400, { error: "Judul wajib diisi." });
    const r = db.prepare("INSERT INTO announcements(category,title,excerpt,body,image_url,position,published) VALUES(?,?,?,?,?,?,?)").run(
      String(b.category || "Pengumuman"), String(b.title).trim(), String(b.excerpt || ""), String(b.body || ""),
      String(b.image_url || ""), Number(b.position || 0), b.published === false ? 0 : 1,
    );
    return sendJson(response, 201, { id: Number(r.lastInsertRowid) });
  }

  const announcementMatch = url.pathname.match(/^\/api\/admin\/announcements\/(\d+)$/);
  if (announcementMatch) {
    const id = Number(announcementMatch[1]);
    if (request.method === "PUT") {
      const b = await jsonBody(request);
      if (!String(b.title || "").trim()) return sendJson(response, 400, { error: "Judul wajib diisi." });
      db.prepare("UPDATE announcements SET category=?,title=?,excerpt=?,body=?,image_url=?,position=?,published=? WHERE id=?").run(
        String(b.category || "Pengumuman"), String(b.title).trim(), String(b.excerpt || ""), String(b.body || ""),
        String(b.image_url || ""), Number(b.position || 0), b.published === false ? 0 : 1, id,
      );
      return sendJson(response, 200, { updated: true });
    }
    if (request.method === "DELETE") { db.prepare("DELETE FROM announcements WHERE id=?").run(id); return sendJson(response, 200, { deleted: true }); }
  }

  if (url.pathname === "/api/admin/albums" && request.method === "GET") {
    const albums = db.prepare("SELECT * FROM activity_albums ORDER BY position ASC, id DESC").all().map((album) => ({
      ...album,
      photos: db.prepare("SELECT * FROM activity_photos WHERE album_id=? ORDER BY position ASC, id ASC").all(album.id),
    }));
    return sendJson(response, 200, albums);
  }
  if (url.pathname === "/api/admin/albums" && request.method === "POST") {
    const b = await jsonBody(request);
    if (!String(b.title || "").trim()) return sendJson(response, 400, { error: "Judul album wajib diisi." });
    const r = db.prepare("INSERT INTO activity_albums(title,description,cover_url,position,published) VALUES(?,?,?,?,?)").run(
      String(b.title).trim(), String(b.description || ""), String(b.cover_url || ""), Number(b.position || 0), b.published === false ? 0 : 1,
    );
    const albumId = Number(r.lastInsertRowid);
    const insertPhoto = db.prepare("INSERT INTO activity_photos(album_id,image_url,alt,caption,position) VALUES(?,?,?,?,?)");
    (Array.isArray(b.photos) ? b.photos : []).forEach((photo, index) => {
      if (!String(photo.image_url || "").trim()) return;
      insertPhoto.run(albumId, String(photo.image_url).trim(), String(photo.alt || ""), String(photo.caption || ""), Number(photo.position ?? index));
    });
    return sendJson(response, 201, { id: albumId });
  }

  const albumMatch = url.pathname.match(/^\/api\/admin\/albums\/(\d+)$/);
  if (albumMatch) {
    const id = Number(albumMatch[1]);
    if (request.method === "PUT") {
      const b = await jsonBody(request);
      if (!String(b.title || "").trim()) return sendJson(response, 400, { error: "Judul album wajib diisi." });
      db.prepare("UPDATE activity_albums SET title=?,description=?,cover_url=?,position=?,published=? WHERE id=?").run(
        String(b.title).trim(), String(b.description || ""), String(b.cover_url || ""), Number(b.position || 0), b.published === false ? 0 : 1, id,
      );
      db.prepare("DELETE FROM activity_photos WHERE album_id=?").run(id);
      const insertPhoto = db.prepare("INSERT INTO activity_photos(album_id,image_url,alt,caption,position) VALUES(?,?,?,?,?)");
      (Array.isArray(b.photos) ? b.photos : []).forEach((photo, index) => {
        if (!String(photo.image_url || "").trim()) return;
        insertPhoto.run(id, String(photo.image_url).trim(), String(photo.alt || ""), String(photo.caption || ""), Number(photo.position ?? index));
      });
      return sendJson(response, 200, { updated: true });
    }
    if (request.method === "DELETE") { db.prepare("DELETE FROM activity_albums WHERE id=?").run(id); return sendJson(response, 200, { deleted: true }); }
  }

  if (url.pathname === "/api/admin/settings" && request.method === "GET") {
    return sendJson(response, 200, readSettings());
  }
  if (url.pathname === "/api/admin/settings" && request.method === "PUT") {
    const b = await jsonBody(request);
    const upsert = db.prepare("INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
    for (const key of Object.keys(defaultSettings)) {
      if (b[key] !== undefined) upsert.run(key, String(b[key]));
    }
    return sendJson(response, 200, readSettings());
  }

  if (url.pathname === "/api/admin/content" && request.method === "GET") {
    return sendJson(response, 200, db.prepare("SELECT * FROM content WHERE category IN ('Tentang','Visi','Misi') ORDER BY position ASC, id ASC").all());
  }
  const contentMatch = url.pathname.match(/^\/api\/admin\/content\/(\d+)$/);
  if (contentMatch && request.method === "PUT") {
    const b = await jsonBody(request);
    if (!String(b.title || "").trim()) return sendJson(response, 400, { error: "Judul wajib diisi." });
    db.prepare("UPDATE content SET title=?, body=?, image_url=? WHERE id=?").run(
      String(b.title).trim(), String(b.body || ""), String(b.image_url || ""), Number(contentMatch[1]),
    );
    return sendJson(response, 200, { updated: true });
  }

  if (url.pathname === "/api/admin/divisions" && request.method === "GET") {
    return sendJson(response, 200, db.prepare("SELECT * FROM divisions ORDER BY position ASC, id ASC").all());
  }
  if (url.pathname === "/api/admin/divisions" && request.method === "POST") {
    const b = await jsonBody(request);
    if (!String(b.title || "").trim()) return sendJson(response, 400, { error: "Nama divisi wajib diisi." });
    const r = db.prepare("INSERT INTO divisions(title,subtitle,description,image_url,background_url,position) VALUES(?,?,?,?,?,?)").run(
      String(b.title).trim(), String(b.subtitle || ""), String(b.description || ""), String(b.image_url || ""), String(b.background_url || ""), Number(b.position || 0),
    );
    return sendJson(response, 201, { id: Number(r.lastInsertRowid) });
  }
  const divisionMatch = url.pathname.match(/^\/api\/admin\/divisions\/(\d+)$/);
  if (divisionMatch) {
    const id = Number(divisionMatch[1]);
    if (request.method === "PUT") {
      const b = await jsonBody(request);
      if (!String(b.title || "").trim()) return sendJson(response, 400, { error: "Nama divisi wajib diisi." });
      db.prepare("UPDATE divisions SET title=?,subtitle=?,description=?,image_url=?,background_url=?,position=? WHERE id=?").run(
        String(b.title).trim(), String(b.subtitle || ""), String(b.description || ""), String(b.image_url || ""), String(b.background_url || ""), Number(b.position || 0), id,
      );
      return sendJson(response, 200, { updated: true });
    }
    if (request.method === "DELETE") { db.prepare("DELETE FROM divisions WHERE id=?").run(id); return sendJson(response, 200, { deleted: true }); }
  }

  if (url.pathname === "/api/admin/aspirations" && request.method === "GET") {
    return sendJson(response, 200, db.prepare("SELECT * FROM aspirations ORDER BY id DESC").all());
  }
  const aspirationMatch = url.pathname.match(/^\/api\/admin\/aspirations\/(\d+)$/);
  if (aspirationMatch) {
    const id = Number(aspirationMatch[1]);
    if (request.method === "PATCH") {
      const b = await jsonBody(request);
      db.prepare("UPDATE aspirations SET status=? WHERE id=?").run(b.status === "dibaca" ? "dibaca" : "baru", id);
      return sendJson(response, 200, { updated: true });
    }
    if (request.method === "DELETE") { db.prepare("DELETE FROM aspirations WHERE id=?").run(id); return sendJson(response, 200, { deleted: true }); }
  }

  return sendJson(response, 404, { error: "Endpoint tidak ditemukan." });
}

const mimeTypes = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml",
};

function serveFile(response, filePath) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return false;
  response.writeHead(200, {
    "Content-Type": mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream",
    "Cache-Control": [".html", ".js", ".css"].includes(path.extname(filePath).toLowerCase()) ? "no-store" : "public, max-age=86400",
    "X-Content-Type-Options": "nosniff",
  });
  fs.createReadStream(filePath).pipe(response);
  return true;
}

function serveStatic(request, response, url) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/index.html";
  if (["/admin", "/admin/", "/dashboard", "/dashboard/"].includes(pathname)) {
    response.writeHead(302, { Location: "/admin.html", "Cache-Control": "no-store" });
    return response.end();
  }
  const filePath = path.resolve(root, "." + pathname);
  if (!filePath.startsWith(root + path.sep)) return sendJson(response, 403, { error: "Akses ditolak." });
  if (!serveFile(response, filePath)) sendJson(response, 404, { error: "Halaman tidak ditemukan." });
}

const allowedUploadTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
    if (url.pathname === "/api/upload" && request.method === "POST") {
      if (!requireSession(request, response)) return;
      const contentType = (request.headers["content-type"] || "").split(";")[0];
      if (!allowedUploadTypes.has(contentType)) return sendJson(response, 415, { error: "Pilih file JPG, PNG, WEBP, atau GIF." });
      const chunks = []; let size = 0;
      for await (const chunk of request) {
        size += chunk.length;
        if (size > 5 * 1024 * 1024) return sendJson(response, 413, { error: "Ukuran gambar maksimal 5 MB." });
        chunks.push(chunk);
      }
      const ext = contentType === "image/png" ? ".png" : contentType === "image/webp" ? ".webp" : contentType === "image/gif" ? ".gif" : ".jpg";
      const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
      fs.writeFileSync(path.join(uploadDir, name), Buffer.concat(chunks));
      return sendJson(response, 201, { url: `/uploads/${name}` });
    }
    if (url.pathname.startsWith("/uploads/") && (request.method === "GET" || request.method === "HEAD")) {
      const filePath = path.resolve(uploadDir, "." + url.pathname.slice("/uploads".length));
      if (!filePath.startsWith(uploadDir + path.sep)) return sendJson(response, 403, { error: "Akses ditolak." });
      if (!serveFile(response, filePath)) sendJson(response, 404, { error: "File tidak ditemukan." });
      return;
    }
    if (url.pathname.startsWith("/api/")) return await handleApi(request, response, url);
    return serveStatic(request, response, url);
  } catch (error) {
    const status = Number(error.status) || 500;
    if (status === 500) console.error(error);
    sendJson(response, status, { error: status === 500 ? "Terjadi kesalahan pada server." : error.message });
  }
});

server.listen(port, host, () => {
  console.log(`MPK 91 berjalan di http://${host}:${port}`);
  console.log(`Admin: http://${host}:${port}/admin.html`);
});
