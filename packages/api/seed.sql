INSERT INTO offices (nama, alamat, latitude, longitude, radius_meter)
VALUES ('Kantor FPK Creative', 'Jl. Magelang km 7, Yogyakarta', -7.7550, 110.3830, 100);

INSERT INTO users (nama, email, password_hash, peran, sekolah, perusahaan, created_at)
VALUES
  ('Anisa Putri Wardani', 'anisa@email.com', '$2a$10$4Y67gUvDvkcziOxnAEQcke5YJCpRpPcVp0CZ/hhhxBQbAOgccd.tG', 'siswa', 'SMK Negeri 1 Temanggung', NULL, 1752878400000),
  ('Budi Santoso', 'budi@email.com', '$2a$10$4Y67gUvDvkcziOxnAEQcke5YJCpRpPcVp0CZ/hhhxBQbAOgccd.tG', 'siswa', 'SMK Negeri 2 Yogyakarta', NULL, 1752878400000),
  ('Fajar Ramadhan', 'fajar@fpkcreative.com', '$2a$10$4Y67gUvDvkcziOxnAEQcke5YJCpRpPcVp0CZ/hhhxBQbAOgccd.tG', 'pembimbing', NULL, 'FPK Creative', 1752878400000);

INSERT INTO internships (siswa_id, pembimbing_id, office_id, perusahaan, posisi, tanggal_mulai, tanggal_selesai, target_jam, created_at)
VALUES
  (1, 3, 1, 'FPK Creative', 'Web Developer Intern', '2026-07-01', '2026-09-30', 520, 1752878400000),
  (2, 3, 1, 'FPK Creative', 'Mobile Developer Intern', '2026-07-01', '2026-09-30', 520, 1752878400000);

INSERT INTO logbook_entries (siswa_id, tanggal, jam_mulai, jam_selesai, kegiatan, kendala, solusi, output, status, created_at, updated_at)
VALUES
  (1, '2026-07-01', '08:00', '16:00', 'Onboarding magang, pengenalan tim, setup environment development (VS Code, Git, Node.js), dan briefing project Logbook Magang.', 'Belum familiar dengan stack Cloudflare Workers', 'Minta bantuan pembimbing untuk setup awal', 'Environment siap, mulai coding esok hari', 'approved', 1752878400000, 1752878400000),
  (1, '2026-07-02', '08:00', '16:00', 'Membuat struktur monorepo, setup shared package dengan Drizzle schema, dan konfigurasi wrangler.toml untuk D1.', 'Belum pernah pakai Drizzle ORM', 'Baca dokumentasi Drizzle + lihat contoh Kodilearn', 'Schema 6 tabel selesai', 'approved', 1752878400000, 1752878400000),
  (1, '2026-07-03', '08:00', '15:30', 'Implementasi Hono API: auth routes (login/logout/me), session management dengan D1, dan middleware requireAuth.', 'Session cookie tidak terkirim di cross-origin', 'Set sameSite=Lax untuk dev, None untuk prod', 'Auth berfungsi', 'pending', 1752878400000, 1752878400000),
  (1, '2026-07-04', '08:00', '16:00', 'Convert mockup HTML ke React components: Login page, Dashboard dengan progress ring, Logbook dengan form tambah catatan.', 'CSS mockup perlu adjust untuk React', 'Port CSS manual', '3 halaman utama selesai', 'pending', 1752878400000, 1752878400000),
  (1, '2026-07-07', '08:00', '16:00', 'Implementasi fitur presensi dengan geolocation API. Hitung jarak user ke kantor pakai Haversine formula.', 'GPS tidak akurat di dalam gedung', 'Set radius 100m + opsi review manual', 'Presensi masuk/keluar berfungsi', 'pending', 1752878400000, 1752878400000);
