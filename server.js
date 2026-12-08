// 1. Membaca pengaturan dari file .env
require("dotenv").config();

// 2. Memanggil paket yang sudah di-install
const express = require("express");
const mysql = require("mysql2/promise");

// 3. Membuat aplikasi web
const VERSI = "2.0"; // VERSI 2: tambah fitur cari berdasarkan NIM
const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.urlencoded({ extended: true }));

// 4. Menyambungkan ke database MySQL
const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "db_mahasiswa",
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY === "true",
});

// 5. Membuat tabel mahasiswa jika belum ada
async function siapkanTabel() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS mahasiswa (
      nim   VARCHAR(20)  PRIMARY KEY,
      nama  VARCHAR(100) NOT NULL,
      jk    ENUM('Laki-laki','Perempuan') NOT NULL,
      prodi VARCHAR(100) NOT NULL,
      email VARCHAR(100) NOT NULL
    )
  `);
}

// 6. Mengamankan teks agar tidak merusak tampilan HTML
function esc(teks) {
  return String(teks ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// 7. Gaya tampilan (CSS) - tampilan baru
const CSS = `
  body { font-family: 'Segoe UI', Arial, sans-serif; max-width: 1000px; margin: 0 auto; padding: 24px 16px; color: #1f2937; background: #eef2f7; }
  h1 { margin: 0; padding: 20px 24px 4px; background: linear-gradient(90deg, #0f766e, #14b8a6); color: #fff; border-radius: 12px 12px 0 0; font-size: 26px; }
  .sub { margin: 0 0 24px; padding: 0 24px 18px; background: linear-gradient(90deg, #0f766e, #14b8a6); color: #ccfbf1; border-radius: 0 0 12px 12px; }
  h2 { color: #0f766e; font-size: 18px; border-left: 4px solid #14b8a6; padding-left: 10px; }
  form.isi { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #fff; padding: 20px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
  input, select { padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 14px; }
  input:focus, select:focus { outline: none; border-color: #14b8a6; box-shadow: 0 0 0 3px rgba(20,184,166,0.2); }
  button, .tombol { padding: 9px 16px; background: #0f766e; color: #fff; border: 0; border-radius: 8px; cursor: pointer; font-size: 14px; text-decoration: none; display: inline-block; }
  button:hover, .tombol:hover { opacity: 0.85; }
  .ubah { background: #f59e0b; } .hapus { background: #ef4444; } .batal { background: #64748b; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
  th, td { padding: 12px; text-align: left; font-size: 14px; border-bottom: 1px solid #e2e8f0; }
  th { background: #0f766e; color: #fff; }
  tr:nth-child(even) td { background: #f8fafc; }
  tr:hover td { background: #f0fdfa; }
  td.aksi { white-space: nowrap; } td.aksi form { display: inline; }
  .kosong { text-align: center; color: #94a3b8; }
  .pesan { background: #dcfce7; color: #166534; padding: 12px; border-radius: 8px; border-left: 4px solid #22c55e; }
  .error { background: #fee2e2; color: #991b1b; padding: 12px; border-radius: 8px; border-left: 4px solid #ef4444; }
  form.cari { display: flex; gap: 8px; margin-bottom: 8px; } form.cari input { flex: 1; }
  a.reset { align-self: center; font-size: 14px; color: #0f766e; }
  footer { margin-top: 24px; color: #64748b; font-size: 12px; text-align: center; }
`;

// 8. Kerangka halaman (judul, CSS, dan nomor versi di bawah)
function layout(isi) {
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Data Mahasiswa</title>
<style>${CSS}</style>
</head>
<body>
  <h1>Aplikasi Data Mahasiswa Berbasis Cloud</h1>
  <p class="sub">Pengelolaan data mahasiswa menggunakan PaaS</p>
  ${isi}
  <footer>Versi aplikasi: ${VERSI}</footer>
</body>
</html>`;
}

// 9. Form mahasiswa: dipakai untuk TAMBAH (m kosong) dan UBAH (m berisi data)
function formMahasiswa(m = {}) {
  const ubah = Boolean(m.nim);
  const pilih = (v) => (m.jk === v ? "selected" : "");
  return `
  <form class="isi" method="POST" action="${ubah ? `/mahasiswa/${encodeURIComponent(m.nim)}/ubah` : "/mahasiswa"}">
    <input name="nim" placeholder="NIM" value="${esc(m.nim)}" required maxlength="20">
    <input name="nama" placeholder="Nama lengkap" value="${esc(m.nama)}" required maxlength="100">
    <select name="jk" required>
      <option value="">-- Jenis kelamin --</option>
      <option ${pilih("Laki-laki")}>Laki-laki</option>
      <option ${pilih("Perempuan")}>Perempuan</option>
    </select>
    <input name="prodi" placeholder="Program studi" value="${esc(m.prodi)}" required maxlength="100">
    <input name="email" type="email" placeholder="Email" value="${esc(m.email)}" required maxlength="100">
    <div>
      <button type="submit">${ubah ? "Simpan Perubahan" : "Simpan"}</button>
      ${ubah ? `<a class="tombol batal" href="/">Batal</a>` : ""}
    </div>
  </form>`;
}

// 10. Halaman utama: pesan, form tambah, dan tabel daftar mahasiswa
function halamanUtama({ daftar, pesan, error, cari = "" }) {
  const baris = daftar.length
    ? daftar.map((m, i) => `
      <tr>
        <td>${i + 1}</td><td>${esc(m.nim)}</td><td>${esc(m.nama)}</td><td>${esc(m.jk)}</td>
        <td>${esc(m.prodi)}</td><td>${esc(m.email)}</td>
        <td class="aksi">
          <a class="tombol ubah" href="/mahasiswa/${encodeURIComponent(m.nim)}/ubah">Ubah</a>
          <form method="POST" action="/mahasiswa/${encodeURIComponent(m.nim)}/hapus"
                onsubmit="return confirm('Yakin ingin menghapus data ini?')">
            <button class="hapus" type="submit">Hapus</button>
          </form>
        </td>
      </tr>`).join("")
    : `<tr><td colspan="7" class="kosong">${cari ? `Mahasiswa dengan NIM "${esc(cari)}" tidak ditemukan.` : "Belum ada data mahasiswa."}</td></tr>`;

  return layout(`
    ${pesan ? `<p class="pesan">${esc(pesan)}</p>` : ""}
    ${error ? `<p class="error">${esc(error)}</p>` : ""}
    <h2>Tambah Mahasiswa</h2>
    ${formMahasiswa()}
    <h2>Daftar Mahasiswa</h2>
    <!-- VERSI 2: form pencarian berdasarkan NIM -->
    <form class="cari" method="GET" action="/">
      <input name="cari" placeholder="Cari berdasarkan NIM..." value="${esc(cari)}" maxlength="20">
      <button type="submit">Cari</button>
      ${cari ? `<a class="reset" href="/">Tampilkan semua</a>` : ""}
    </form>
    <table>
      <tr><th>No</th><th>NIM</th><th>Nama</th><th>Jenis Kelamin</th><th>Program Studi</th><th>Email</th><th>Aksi</th></tr>
      ${baris}
    </table>`);
}

// 11. TAMPILKAN + CARI (versi 2): jika ada ?cari=..., tampilkan hanya NIM yang cocok
app.get("/", async (req, res) => {
  const cari = (req.query.cari || "").trim();
  try {
    let daftar;
    if (cari) {
      [daftar] = await db.query("SELECT * FROM mahasiswa WHERE nim LIKE ? ORDER BY nim", [`%${cari}%`]);
      console.log(`Cari NIM "${cari}": ${daftar.length} hasil`);
    } else {
      [daftar] = await db.query("SELECT * FROM mahasiswa ORDER BY nim");
    }
    res.send(halamanUtama({ daftar, pesan: req.query.pesan, error: req.query.error, cari }));
  } catch (err) {
    console.error("Gagal mengambil data:", err.message);
    res.status(500).send(halamanUtama({ daftar: [], error: "Gagal terhubung ke database. Periksa log aplikasi." }));
  }
});

// Fungsi bantu: kembali ke halaman utama sambil membawa pesan
const kembali = (res, jenis, teks) => res.redirect(`/?${jenis}=` + encodeURIComponent(teks));

// Fungsi bantu: membaca dan merapikan isi form
function bacaForm(body) {
  const data = {
    nama: (body.nama || "").trim(),
    jk: body.jk,
    prodi: (body.prodi || "").trim(),
    email: (body.email || "").trim(),
  };
  const lengkap = data.nama && data.prodi && data.email && ["Laki-laki", "Perempuan"].includes(data.jk);
  return { data, lengkap };
}

// TAMBAH data mahasiswa
app.post("/mahasiswa", async (req, res) => {
  const nim = (req.body.nim || "").trim();
  const { data, lengkap } = bacaForm(req.body);
  if (!nim || !lengkap) return kembali(res, "error", "Semua kolom wajib diisi.");

  try {
    await db.query(
      "INSERT INTO mahasiswa (nim, nama, jk, prodi, email) VALUES (?, ?, ?, ?, ?)",
      [nim, data.nama, data.jk, data.prodi, data.email]
    );
    console.log(`Tambah data: ${nim}`);
    kembali(res, "pesan", `Mahasiswa ${data.nama} berhasil ditambahkan.`);
  } catch (err) {
    console.error("Gagal menambah data:", err.message);
    kembali(res, "error", err.code === "ER_DUP_ENTRY" ? `NIM ${nim} sudah terdaftar.` : "Gagal menyimpan data.");
  }
});

// UBAH (1): tampilkan form berisi data lama
app.get("/mahasiswa/:nim/ubah", async (req, res) => {
  try {
    const [hasil] = await db.query("SELECT * FROM mahasiswa WHERE nim = ?", [req.params.nim]);
    if (!hasil.length) return kembali(res, "error", "Data mahasiswa tidak ditemukan.");
    res.send(layout(`<h2>Ubah Data Mahasiswa</h2>${formMahasiswa(hasil[0])}`));
  } catch (err) {
    console.error("Gagal membuka data:", err.message);
    kembali(res, "error", "Gagal membuka data.");
  }
});

// UBAH (2): simpan perubahan (NIM juga boleh diubah)
app.post("/mahasiswa/:nim/ubah", async (req, res) => {
  const nimBaru = (req.body.nim || "").trim();
  const { data, lengkap } = bacaForm(req.body);
  if (!nimBaru || !lengkap) return kembali(res, "error", "Semua kolom wajib diisi.");

  try {
    await db.query(
      "UPDATE mahasiswa SET nim = ?, nama = ?, jk = ?, prodi = ?, email = ? WHERE nim = ?",
      [nimBaru, data.nama, data.jk, data.prodi, data.email, req.params.nim]
    );
    console.log(`Ubah data: ${req.params.nim} -> ${nimBaru}`);
    kembali(res, "pesan", `Data ${data.nama} berhasil diubah.`);
  } catch (err) {
    console.error("Gagal mengubah data:", err.message);
    kembali(res, "error", err.code === "ER_DUP_ENTRY" ? `NIM ${nimBaru} sudah dipakai mahasiswa lain.` : "Gagal mengubah data.");
  }
});

// HAPUS data mahasiswa
app.post("/mahasiswa/:nim/hapus", async (req, res) => {
  try {
    await db.query("DELETE FROM mahasiswa WHERE nim = ?", [req.params.nim]);
    console.log(`Hapus data: ${req.params.nim}`);
    kembali(res, "pesan", `Data NIM ${req.params.nim} berhasil dihapus.`);
  } catch (err) {
    console.error("Gagal menghapus data:", err.message);
    kembali(res, "error", "Gagal menghapus data.");
  }
});

// Cek kondisi aplikasi dan database (untuk monitoring)
app.get("/health", async (req, res) => {
  try {
    await db.query("SELECT 1");
    res.json({ status: "ok", database: "terhubung", versi: VERSI });
  } catch (err) {
    console.error("Health check gagal:", err.message);
    res.status(500).json({ status: "error", database: "tidak terhubung", versi: VERSI });
  }
});

// 12. Menjalankan server
app.listen(PORT, async (err) => {
  if (err) {
    console.error("Server gagal berjalan:", err.message);
    process.exit(1);
  }
  console.log(`Server berjalan pada port ${PORT} (versi ${VERSI})`);
  try {
    await siapkanTabel();
    console.log("Database siap, tabel mahasiswa tersedia.");
  } catch (e) {
    console.error("Gagal menyiapkan database:", e.message);
  }
});