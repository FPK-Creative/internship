# PRD — Logbook Magang

**Versi:** 0.1 (Draft)
**Tanggal:** 20 Juli 2026
**Pemilik Produk:** FPK Creative
**Status:** Draft — untuk direview

---

## 1. Ringkasan Produk

Logbook Magang adalah aplikasi web untuk mencatat kegiatan harian, presensi berbasis lokasi (geolocation), dan proses persetujuan (paraf) logbook peserta magang/PKL secara digital — menggantikan buku logbook fisik yang selama ini dipakai siswa SMK/SMK saat praktik kerja lapangan.

Aplikasi melayani dua peran utama:
- **Siswa Magang** — mencatat kegiatan harian dan melakukan presensi masuk/keluar.
- **Pembimbing Lapangan** — meninjau dan menyetujui (paraf) catatan harian peserta magang yang dibimbingnya.

---

## 2. Latar Belakang & Masalah

- Logbook magang secara tradisional masih diisi manual di buku fisik, rawan hilang, sulit direkap, dan sulit dipantau progresnya secara real-time oleh sekolah maupun perusahaan.
- Presensi manual (tanda tangan kertas) tidak bisa memverifikasi apakah peserta benar-benar hadir di lokasi kerja.
- Pembimbing lapangan kesulitan memantau banyak anak magang sekaligus dan sering baru memberi paraf/koreksi jauh setelah kegiatan berlangsung, sehingga catatan kurang akurat.
- Sekolah tetap memerlukan bukti tercatat (jam magang, kehadiran, dan bukti persetujuan pembimbing) untuk keperluan penilaian dan laporan resmi.

---

## 3. Tujuan & Sasaran

| Tujuan | Indikator Keberhasilan |
|---|---|
| Digitalisasi pengisian logbook harian | Seluruh catatan harian tercatat di sistem, tidak ada lagi input di kertas |
| Verifikasi kehadiran berbasis lokasi | ≥95% presensi tercatat dengan data lokasi valid |
| Mempercepat proses review/paraf pembimbing | Rata-rata waktu review catatan < 24 jam |
| Menyediakan rekap otomatis untuk laporan sekolah | Rekap jam & kehadiran bisa diekspor tanpa rekap manual |

---

## 4. Target Pengguna

### 4.1 Persona: Siswa Magang
- Siswa SMK yang sedang menjalani Praktik Kerja Lapangan (PKL) di sebuah perusahaan/instansi.
- Mengakses aplikasi terutama lewat ponsel.
- Perlu antarmuka simpel karena harus diisi tiap hari, sering dalam waktu terbatas.

### 4.2 Persona: Pembimbing Lapangan
- Karyawan perusahaan/instansi yang ditugaskan membimbing satu atau beberapa anak magang.
- Perlu meninjau banyak catatan secara ringkas dan cepat menyetujui/mengembalikan catatan.

### 4.3 (Potensial — di luar cakupan versi awal)
- **Guru pembimbing sekolah** — memantau progres siswa dari sisi sekolah, mengunduh laporan akhir.
- **Admin/HR perusahaan** — mengelola banyak pembimbing dan peserta magang sekaligus.

---

## 5. Ruang Lingkup

### 5.1 Termasuk (In Scope — v1)
- Login berbasis peran (Siswa Magang / Pembimbing Lapangan).
- Pengisian catatan harian (kegiatan, kendala, solusi/pembelajaran, hasil/output, jam mulai–selesai).
- Presensi masuk & keluar dengan verifikasi lokasi (geolocation + radius kantor).
- Ringkasan progres: total hari, total jam terkumpul vs target, riwayat kehadiran.
- Alur persetujuan (approve/tolak) catatan oleh pembimbing.
- Notifikasi status (menunggu paraf, disetujui, perlu revisi) di dalam aplikasi.

### 5.2 Tidak Termasuk (Out of Scope — v1)
- Ekspor laporan ke PDF/Excel (direncanakan v1.1).
- Dashboard sekolah/guru pembimbing.
- Multi-perusahaan/multi-sekolah dalam satu instance (multi-tenant).
- Notifikasi push/WhatsApp/email otomatis.
- Verifikasi anti-spoofing GPS tingkat lanjut (mis. wajib foto selfie saat presensi).
- Aplikasi native iOS/Android (v1 berbasis web responsif).

---

## 6. Kebutuhan Fungsional

### 6.1 Autentikasi & Peran
- FR-1: Pengguna dapat login dan sistem mengarahkan ke tampilan sesuai peran (siswa/pembimbing).
- FR-2: Pengguna dapat logout kapan saja.
- FR-3 *(v1.1)*: Reset kata sandi lewat email.

### 6.2 Catatan Harian (Siswa)
- FR-4: Siswa dapat menambah catatan harian berisi: tanggal, jam mulai, jam selesai, uraian kegiatan, kendala/hambatan (opsional), solusi/pembelajaran (opsional), hasil/output.
- FR-5: Sistem menghitung durasi jam kerja otomatis dari jam mulai–selesai.
- FR-6: Field kegiatan wajib diisi; sistem menampilkan validasi jika kosong.
- FR-7: Siswa dapat melihat detail lengkap tiap catatan yang pernah dibuat, termasuk status persetujuannya.
- FR-8: Siswa dapat melihat progres total (hari ke berapa, total jam terkumpul vs target jam magang).

### 6.3 Presensi & Geolocation
- FR-9: Siswa dapat melakukan presensi "Masuk" dan "Keluar" yang meminta akses lokasi perangkat.
- FR-10: Sistem menghitung jarak antara lokasi siswa dan titik lokasi kantor (radius default 100 meter, dapat dikonfigurasi).
- FR-11: Presensi di dalam radius ditandai valid; presensi di luar radius tetap tercatat namun ditandai "perlu ditinjau".
- FR-12: Jika akses lokasi ditolak/tidak tersedia, sistem menampilkan pesan error yang jelas dan presensi tidak diproses.
- FR-13: Riwayat presensi harian (jam masuk, jam keluar, jarak dari kantor) ditampilkan ke siswa.

### 6.4 Review & Persetujuan (Pembimbing)
- FR-14: Pembimbing dapat melihat daftar seluruh anak magang yang dibimbingnya beserta jumlah catatan yang menunggu persetujuan.
- FR-15: Pembimbing dapat membuka detail tiap catatan siswa dan memilih **Setujui** atau **Tolak/Kembalikan untuk revisi**.
- FR-16: Status persetujuan (disetujui/menunggu/perlu revisi) beserta nama pemberi paraf dan waktunya tercatat dan terlihat oleh siswa.

### 6.5 Notifikasi Dalam Aplikasi
- FR-17: Sistem menampilkan notifikasi ringan (toast) setiap kali aksi berhasil (simpan catatan, presensi, approve/tolak).

---

## 7. Kebutuhan Non-Fungsional

| Kategori | Kebutuhan |
|---|---|
| Kompatibilitas | Berjalan baik di browser mobile (utama) dan desktop |
| Performa | Waktu muat halaman < 2 detik pada koneksi 4G |
| Privasi Data Lokasi | Koordinat presensi hanya diakses saat aksi presensi dilakukan, tidak dilacak berkelanjutan |
| Keandalan | Data presensi & catatan tidak boleh hilang meski koneksi terputus sesaat (retry/queue) |
| Aksesibilitas | Kontras warna dan ukuran tombol layak disentuh (mobile-friendly) |
| Keamanan | Autentikasi wajib untuk seluruh akses data; pembimbing hanya bisa melihat data anak magang yang dibimbingnya |

---

## 8. Alur Pengguna Utama (User Flow)

**Siswa — mengisi catatan harian**
1. Login sebagai Siswa Magang.
2. Buka tab "Catatan Harian" → tekan "+ Tambah".
3. Isi tanggal, jam, dan uraian kegiatan → Simpan.
4. Catatan muncul berstatus "Menunggu paraf".

**Siswa — presensi**
1. Buka tab "Presensi".
2. Tekan "Absen Masuk" → izinkan akses lokasi.
3. Sistem menampilkan status (dalam radius / di luar radius) dan mencatat waktu.
4. Di akhir hari, tekan "Absen Keluar" dengan langkah serupa.

**Pembimbing — meninjau catatan**
1. Login sebagai Pembimbing.
2. Pilih anak magang dari daftar (ditandai badge jika ada catatan baru).
3. Buka detail catatan → tekan "Setujui" atau "Tolak".
4. Status catatan terupdate dan terlihat oleh siswa terkait.

---

## 9. Desain & UX

- Gaya visual: simpel, minim ornamen, satu warna aksen, kartu putih dengan sudut membulat — mengutamakan keterbacaan di layar kecil.
- Referensi mockup interaktif (statis, belum tersambung backend) telah dibuat mencakup: layar login, ringkasan progres, catatan harian, presensi dengan peta, serta tampilan pembimbing untuk approve/tolak.
- Detail komponen visual mengikuti mockup terlampir (`index.html`).

---

## 10. Model Data (Gambaran Awal)

Skema awal yang perlu dirancang lebih rinci saat masuk fase development (rencana menggunakan Drizzle ORM + PostgreSQL):

- **users** — id, nama, email, peran (siswa/pembimbing), sekolah/perusahaan, dsb.
- **internships** — relasi siswa ↔ perusahaan ↔ pembimbing, periode magang, target jam.
- **logbook_entries** — id, user_id, tanggal, jam_mulai, jam_selesai, kegiatan, kendala, solusi, output, status, disetujui_oleh, disetujui_pada.
- **attendance** — id, user_id, tipe (masuk/keluar), waktu, latitude, longitude, jarak_dari_kantor, status_valid.
- **offices** *(opsional)* — titik lokasi kantor & radius yang diizinkan, untuk mendukung lebih dari satu lokasi/kantor.

---

## 11. Metrik Keberhasilan (Success Metrics)

- Tingkat pengisian catatan harian harian aktif ≥ 90% dari hari kerja.
- Tingkat presensi tervalidasi (dalam radius) ≥ 85%.
- Rata-rata waktu tinjau pembimbing < 24 jam sejak catatan dibuat.
- Tidak ada laporan kehilangan data catatan/presensi.

---

## 12. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| GPS bisa dipalsukan (fake GPS) | Presensi tidak akurat | Fase lanjutan: validasi tambahan (foto, deteksi mock location) |
| Akurasi GPS rendah di dalam gedung | Presensi valid ditolak sistem | Radius dibuat cukup longgar (default 100m) + opsi tinjauan manual pembimbing |
| Siswa lupa presensi/isi catatan | Data tidak lengkap | *(v1.1)* pengingat/notifikasi terjadwal |
| Pembimbing menangani banyak anak magang | Review menumpuk | Badge jumlah catatan menunggu, agar mudah diprioritaskan |
| Ketergantungan pada koneksi internet | Data gagal tersimpan | Validasi & mekanisme retry saat submit gagal |

---

## 13. Roadmap Bertahap

- **v1 (MVP)** — Login peran, catatan harian, presensi geolocation, alur approve/tolak, ringkasan progres.
- **v1.1** — Ekspor laporan PDF/Excel, pengingat/notifikasi, reset password.
- **v1.2** — Dashboard guru pembimbing sekolah, rekap multi-siswa.
- **v2** — Multi-tenant (banyak sekolah/perusahaan dalam satu sistem), verifikasi presensi lebih ketat (foto/anti-spoof GPS).

---

## 14. Lampiran

- Mockup UI (HTML interaktif): `index.html` — mencakup layar login, ringkasan, catatan harian, presensi geolocation, dan tampilan pembimbing.
- Dokumen ini adalah draft awal dan perlu direview bersama tim/sekolah/perusahaan mitra sebelum masuk fase development.
