# CatatanMatkul — Website Berbagi Catatan Mata Kuliah

CatatanMatkul adalah aplikasi web tempat mahasiswa mengunggah, mencari, mempratinjau, dan mengunduh catatan kuliah yang dikelompokkan per mata kuliah dan semester. Masalah yang diselesaikan: catatan tersebar di grup chat, drive pribadi, dan galeri HP sehingga sulit dicari, mudah hilang, dan lambat dibagikan.

Proyek mata kuliah Manajemen Proyek Perangkat Lunak, Teknik Informatika FKI, Universitas Muhammadiyah Surakarta, 2025/2026.

> **Dokumen acuan:** [`docs/SKPL.md`](docs/SKPL.md) (SKPL-CM-01 v1.0). Semua fitur, aturan, dan kriteria penerimaan mengikuti dokumen itu. Kalau README ini dan SKPL berbeda, SKPL yang berlaku.

## Sasaran v1.0

- Waktu menemukan catatan turun dari ±10 menit menjadi **≤ 2 menit**.
- Kontributor cukup satu kali unggah dalam **≤ 2 menit**.
- Rilis dalam **12 minggu**, paling lambat 3 bulan + 1 minggu.
- **≥ 100 catatan dari ≥ 5 mata kuliah** dalam 30 hari setelah peluncuran.

## Lingkup

**Termasuk:** registrasi dan login, unggah catatan PDF/gambar, kategori mata kuliah dan semester, pencarian dan filter, pratinjau dan unduh, moderasi admin dan tombol lapor, rating "bermanfaat", badge kontributor dan leaderboard sederhana.

**Di luar lingkup:** aplikasi mobile native, forum diskusi, jual beli catatan, integrasi dengan sistem akademik atau bank soal, OCR tulisan tangan, edit kolaboratif real-time. Memasukkan salah satunya butuh persetujuan sponsor.

## Peran Pengguna

| Peran | Hak akses |
| --- | --- |
| Tamu | Menjelajah, mencari, melihat daftar catatan |
| Mahasiswa pencari | Hak tamu + pratinjau, unduh, rating, lapor |
| Mahasiswa kontributor | Hak pencari + unggah, edit, hapus catatan sendiri (email harus terverifikasi) |
| Admin / moderator | Moderasi unggahan dan laporan, kelola pengguna, mata kuliah, dan semester |

## Kebutuhan Fungsional dan Prioritas

24 kebutuhan dalam 6 modul, prioritas MoSCoW. Rincian dan kriteria tiap kode ada di [SKPL bagian 3](docs/SKPL.md#3-kebutuhan-fungsional).

| Modul | Kebutuhan |
| --- | --- |
| Akun | F-01 Registrasi (M) · F-02 Verifikasi email (S) · F-03 Login/logout (M) · F-04 Reset kata sandi (S) · F-05 Kelola profil (S) |
| Catatan | F-06 Unggah (M) · F-07 Edit/hapus milik sendiri (M) · F-08 Kompresi gambar (S) |
| Pencarian dan akses | F-09 Jelajah per matkul/semester (M) · F-10 Pencarian kata kunci (M) · F-11 Filter dan urutan (M) · F-12 Pratinjau (M) · F-13 Unduh (M) |
| Interaksi | F-14 Rating "bermanfaat" (M) · F-15 Lapor catatan (M) |
| Moderasi dan admin | F-16 Antrean moderasi (M) · F-17 Penanganan laporan (M) · F-18 Kelola pengguna (S) · F-19 Kelola matkul/semester (M) |
| Pendukung | F-20 Notifikasi status (S) · F-21 Persetujuan S&K (M) · F-22 Badge (C) · F-23 Leaderboard (C) · F-24 Dasbor statistik admin (C) |

Urutan pengerjaan: semua **M** dulu sampai stabil, lalu **S**, lalu **C**. Kalau jadwal molor, C ditunda lebih dulu, kemudian S. F-24 tetap diusahakan karena dipakai untuk memantau target konten.

## Status Pengerjaan

Dicek ke kode di `main` pada 29 Desember 2026, setelah PR #10 dan #11 digabung. Patokannya "Definisi selesai" di [`AGENTS.md`](AGENTS.md): **selesai** hanya kalau semua kriteria SKPL untuk kode itu terpenuhi. Perbarui tabel ini setiap kali ada PR yang di-merge.

| Prioritas | ✅ Selesai | 🟡 Sebagian | ❌ Belum | Jumlah |
| --- | --- | --- | --- | --- |
| M (wajib) | 15 | 0 | 0 | 15 |
| S (sebaiknya) | 6 | 0 | 0 | 6 |
| C (bila sempat) | 3 | 0 | 0 | 3 |
| **Total** | **24** | **0** | **0** | **24** |

> **Yang tersisa:** uji penerimaan (UAT), persetujuan tim atas isi halaman `/syarat`, keterbatasan di bawah, dan [pertanyaan terbuka](#pertanyaan-terbuka).

### Wajib (M)

| Kode | Kebutuhan | Status | Sudah ada | Masih kurang |
| --- | --- | --- | --- | --- |
| F-01 | Registrasi | ✅ | Prodi, angkatan, email unik, sandi minimal 8 karakter berisi huruf dan angka, centang S&K | - |
| F-03 | Login/logout | ✅ | Kunci 15 menit setelah 5 kali gagal, sesi habis setelah 7 hari tidak aktif, logout per perangkat | - |
| F-06 | Unggah catatan | ✅ | Form unggah di `/kirim`: area seret-lepas, berkas PDF/JPG/PNG ≤ 10 MB dicek magic bytes-nya di klien dan server, metadata, pernyataan karya sendiri, progres unggah, dan bisa diulang tanpa isi ulang kalau koneksi putus | - |
| F-07 | Edit/hapus milik sendiri | ✅ | Halaman `/catatan-saya` (saring status, alasan penolakan, hapus dengan konfirmasi) dan `/catatan/[id]/ubah` (metadata langsung berlaku; ganti berkas kembali ke antrean moderasi). Berkas catatan yang dihapus dibersihkan setelah 30 hari | - |
| F-09 | Jelajah per matkul/semester | ✅ | Daftar 200 matkul, saring per semester, jumlah catatan disetujui dihitung dari DB di halaman publik, API `/api/matkul`, dan `/api/semester`. Beranda menautkan tiap semester ke `/matkul?semester=<n>`. | - |
| F-10 | Pencarian kata kunci | ✅ | Kotak cari di header semua halaman dan halaman hasil `/cari`, lintas judul, deskripsi, tag, dan matkul, dengan saran mata kuliah saat kosong | - |
| F-11 | Filter dan urutan | ✅ | Di `/cari`: saring matkul, semester, tahun ajaran, dan tipe berkas; urut terbaru/rating/unduhan; 20 per halaman. Semua pilihan ada di alamatnya, jadi hasilnya bisa dibagikan. Rak `/matkul/[slug]` dan daftar catatan di profil juga 20 per halaman. | - |
| F-12 | Pratinjau | ✅ | Semua halaman PDF atau gambar tampil di halaman detail tanpa mengunduh, bisa diperbesar, beserta metadata, kontributor, jumlah suka, dan jumlah unduhan. Tamu mendapat ajakan masuk (mengikuti `IZINKAN_PRATINJAU_TAMU`). API `GET /api/catatan/[id]/berkas` | - |
| F-13 | Unduh | ✅ | Tombol unduh dengan jenis dan ukuran berkas, jumlah unduhan di halaman langsung bertambah, API `GET /api/catatan/[id]/unduh`, penghitung `jumlahUnduhan`, dan tabel `riwayat_unduhan` | - |
| F-14 | Rating "bermanfaat" | ✅ | Tombol beri/batal di halaman detail, satu per pengguna per catatan, tidak tersedia untuk catatan sendiri | - |
| F-15 | Lapor catatan | ✅ | Kategori SKPL, satu laporan per pengguna per catatan, tidak untuk catatan sendiri, keterangan wajib untuk "lainnya" | - |
| F-16 | Antrean moderasi | ✅ | Pratinjau berkas, metadata, dan riwayat keputusan satu layar dengan tombol Setujui dan Tolak (`/admin/catatan/[id]`), alasan penolakan wajib, log keputusan, urut dari yang terlama | - |
| F-17 | Penanganan laporan | ✅ | Kelompok per catatan, sembunyi otomatis saat ≥ 3 laporan, alasan wajib, notifikasi ke pelapor dan kontributor | - |
| F-19 | Kelola matkul/semester | ✅ | Tambah, ubah, nonaktifkan; matkul yang punya catatan tidak bisa dihapus | - |
| F-21 | Persetujuan S&K | ✅ | Centang wajib saat daftar dengan tautan ke `/syarat`, versi yang disetujui dicatat. Isi halamannya masih perlu disetujui tim | - |

### Sebaiknya (S)

| Kode | Kebutuhan | Status | Keterangan |
| --- | --- | --- | --- |
| F-02 | Verifikasi email | ✅ | Halaman `/verifikasi` (cek email, hasil tautan, kirim ulang) dan pengingat di header selama belum terverifikasi |
| F-04 | Reset kata sandi | ✅ | Halaman `/lupa-sandi` dan `/reset-sandi`, tautan sekali pakai yang berlaku 1 jam |
| F-05 | Kelola profil | ✅ | Halaman `/akun`: nama, prodi, angkatan, foto, dan sandi. Foto tampil di semua tempat nama kontributor muncul |
| F-08 | Kompresi gambar | ✅ | Selesai di server (`sharp`: kompresi JPG/PNG otomatis, PDF disimpan apa adanya) |
| F-18 | Kelola pengguna | ✅ | `/admin/pengguna`: cari, aktif/nonaktifkan, dan atur peran admin |
| F-20 | Notifikasi status | ✅ | Halaman `/notifikasi`, jumlah belum dibaca di navbar, dan email |

### Bila sempat (C)

| Kode | Kebutuhan | Status | Sudah ada | Masih kurang |
| --- | --- | --- | --- | --- |
| F-22 | Badge | ✅ | Badge di profil dengan kemajuan untuk pemiliknya, evaluasi otomatis (hanya catatan disetujui), API `/api/badge` & `/api/pengguna/[username]/badge` | - |
| F-23 | Leaderboard | ✅ | Halaman `/leaderboard` 10 besar per bulan, 5 besar bulan ini di beranda, API `GET /api/leaderboard` (hanya catatan disetujui) | - |
| F-24 | Dasbor statistik admin | ✅ | Statistik 30 hari terakhir dan target v1.0 di `/admin`, API `GET /api/admin/statistik` | - |

### Keterbatasan yang diketahui

- Belum ada API yang menambah kolom `dibaca`, jadi catatan baru selalu tampil "0 dibaca".
- Berkas disimpan di disk server (`STORAGE_DIR`), jadi hosting tanpa disk tetap butuh penyimpanan objek. Vercel Functions juga hanya menerima 4,5 MB per permintaan, di bawah batas berkas 10 MB. Pertimbangkan keduanya saat memilih hosting.
- Skor leaderboard (F-23) ikut menghitung unduhan, sedangkan SKPL hanya menyebut jumlah catatan disetujui dan rating.
- Angka suka di data contoh hanya karangan, dan kembali ke jumlah sebenarnya saat catatannya pertama kali dinilai.
- Hash sandi memakai scrypt, sedangkan SKPL NF-10 menyebut bcrypt atau Argon2.

### Perbaikan teknis

- [x] Database, migrasi, dan data awal otomatis
- [x] Akses admin dicek di server untuk semua API admin
- [x] Data 200 mata kuliah FKI UMS dan skrip impornya
- [x] `npm run lint` dan `npm run build` lolos
- [x] Query database untuk halaman publik (`lib/kueri.ts`)
- [x] Pakai query itu di halaman publik
- [x] Perbarui daftar matkul di database lama lewat `sinkronkanMatkul` otomatis saat DB dibuka
- [x] Perbaiki `npm test` agar lolos di Node 22, termasuk tes aturan dengan database sementara
- [x] Naikkan Next.js ke `16.5.3` (0 kerentanan produksi di `npm audit --omit=dev`)

## Pembagian Tugas

| Anggota | Bagian | Cakupan | Kebutuhan |
| --- | --- | --- | --- |
| Joan | Backend | Sambungan database, akun, laporan, moderasi, dan admin | Dasar, F-01 – F-05, F-15 – F-21 |
| Sultan | Backend | Berkas catatan, pencarian, rating, statistik, dan perbaikan teknis | F-06 – F-14, F-22 – F-24, Teknis |
| Rifki | Frontend | Semua halaman (`app/(situs)/`, `app/admin/`) dan komponen (`components/`) | Sisi tampilan semua kebutuhan, kecuali F-08 |

Centang `[x]` berarti sudah ada di `main`. Ganti `[ ]` jadi `[x]` di PR yang menyelesaikannya, lalu perbarui angka di tabel ini. Urutannya sesuai prioritas: M (wajib), S (sebaiknya), C (bila sempat).

| Anggota | Selesai | Belum | Jumlah |
| --- | --- | --- | --- |
| Joan | 13 | 0 | 13 |
| Sultan | 15 | 0 | 15 |
| Rifki | 28 | 0 | 28 |

### Joan (backend)

- [x] **Dasar:** query database pengganti fungsi baca di `lib/data.ts`
- [x] **F-01 (M):** simpan prodi dan angkatan, sandi wajib huruf dan angka
- [x] **F-03 (M):** kunci 15 menit setelah 5 kali gagal, sesi habis setelah 7 hari tidak aktif
- [x] **F-15 (M):** satu laporan per pengguna, kategori sesuai SKPL
- [x] **F-16 (M):** alasan wajib, log moderasi, urut dari yang terlama
- [x] **F-17 (M):** sembunyi otomatis saat ≥ 3 laporan, alasan wajib
- [x] **F-19 (M):** status aktif/nonaktif mata kuliah
- [x] **F-21 (M):** catat persetujuan S&K dan versinya
- [x] **F-02 (S):** kirim dan cek tautan verifikasi 24 jam
- [x] **F-04 (S):** kirim tautan reset sekali pakai 1 jam
- [x] **F-05 (S):** API ubah profil, foto, dan sandi
- [x] **F-18 (S):** API cari, nonaktifkan, dan atur peran pengguna
- [x] **F-20 (S):** tabel dan API notifikasi

### Sultan (backend)

- [x] **F-06 (M):** terima dan simpan berkas, cek ukuran dan tipe dari isinya, kolom metadata baru
- [x] **F-07 (M):** API edit metadata dan ganti berkas
- [x] **F-09 (M):** hitung catatan yang disetujui per matkul
- [x] **F-10 (M):** pencarian di database
- [x] **F-11 (M):** filter, urutan, dan paginasi 20 per halaman
- [x] **F-12 (M):** akses berkas untuk pratinjau
- [x] **F-13 (M):** API unduh dan penghitung unduhan
- [x] **F-14 (M):** tabel dan API rating, satu per pengguna, tolak catatan sendiri
- [x] **F-08 (S):** kompresi JPG/PNG saat unggah
- [x] **F-22 (C):** aturan pemberian badge otomatis
- [x] **F-23 (C):** peringkat 10 besar per bulan
- [x] **F-24 (C):** statistik 30 hari terakhir
- [x] **Teknis:** perbarui matkul di database lama
- [x] **Teknis:** perbaiki `npm test`
- [x] **Teknis:** naikkan Next.js

### Rifki (frontend)

- [x] **Dasar (kerjakan pertama):** pakai query `lib/kueri.ts` di semua halaman publik
- [x] **F-01 (M):** isian prodi dan angkatan di form daftar
- [x] **F-03 (M):** pesan akun terkunci
- [x] **F-06 (M):** area seret-lepas, isian metadata, pernyataan karya sendiri, progres unggah
- [x] **F-07 (M):** halaman Catatan Saya, form edit, tombol hapus
- [x] **F-09 (M):** tampilkan jumlah catatan dari database
- [x] **F-10 (M):** kotak pencarian di header, halaman hasil
- [x] **F-11 (M):** panel filter, pilihan urutan, navigasi halaman
- [x] **F-12 (M):** penampil PDF/gambar di halaman detail
- [x] **F-13 (M):** tombol unduh dan jumlah unduhan
- [x] **F-14 (M):** tombol "Bermanfaat" beri/batal
- [x] **F-15 (M):** pilihan alasan baru, keterangan wajib untuk "lainnya"
- [x] **F-16 (M):** isian alasan saat menolak
- [x] **F-16 (M):** pratinjau berkas dan metadata satu layar di panel admin
- [x] **F-16 (M):** riwayat keputusan di panel admin
- [x] **F-17 (M):** laporan dikelompokkan per catatan, isian alasan
- [x] **F-19 (M):** tombol nonaktifkan di panel admin
- [x] **F-21 (M):** centang persetujuan S&K saat daftar
- [x] **F-21 (M):** halaman S&K dan tautannya di form daftar
- [x] **F-02 (S):** halaman hasil verifikasi, pengingat verifikasi
- [x] **F-04 (S):** halaman lupa sandi dan sandi baru
- [x] **F-05 (S):** form edit profil dan tampilan foto
- [x] **F-18 (S):** halaman kelola pengguna di panel admin
- [x] **F-20 (S):** halaman notifikasi
- [x] **F-22 (C):** badge di profil
- [x] **F-23 (C):** tampilan leaderboard
- [x] **F-24 (C):** kartu statistik di dasbor admin
- [x] **Teknis:** cek ulang tampilan setelah Next.js naik

## Aturan Utama

- Berkas maksimal **10 MB**, format **PDF, JPG, JPEG, PNG**; tipe diperiksa dari isi berkas, bukan hanya ekstensi.
- Hanya catatan buatan sendiri; konten buatan chatbot AI dan materi berhak cipta pihak lain dilarang.
- Catatan baru dan catatan yang berkasnya diganti wajib lewat moderasi sebelum tampil publik. Kalau penulis mengubah catatan saat admin meninjau, keputusan admin ditolak (409) sampai versi terbarunya dilihat.
- Satu rating dan satu laporan per pengguna per catatan; kontributor tidak bisa menilai atau melaporkan catatannya sendiri.
- Catatan dengan **≥ 3 laporan terbuka** otomatis disembunyikan sampai ditinjau admin.
- Penolakan, penyembunyian, dan penghapusan oleh admin wajib disertai alasan.
- Mata kuliah yang masih punya catatan hanya bisa dinonaktifkan, tidak dihapus.

Daftar lengkap AB-01 sampai AB-13 ada di [SKPL bagian 8](docs/SKPL.md#8-aturan-bisnis).

### Siklus Status Catatan

```mermaid
stateDiagram-v2
    [*] --> Menunggu: kontributor mengunggah
    Menunggu --> Disetujui: admin menyetujui
    Menunggu --> Ditolak: admin menolak (alasan wajib)
    Ditolak --> Menunggu: kontributor mengganti berkas
    Disetujui --> Menunggu: kontributor mengganti berkas
    Disetujui --> Disembunyikan: ≥ 3 laporan terbuka / admin
    Disembunyikan --> Disetujui: admin memulihkan
    Menunggu --> Dihapus: hapus
    Ditolak --> Dihapus: hapus
    Disetujui --> Dihapus: hapus
    Disembunyikan --> Dihapus: hapus
    Dihapus --> [*]: berkas dibersihkan setelah 30 hari
```

## Menjalankan Secara Lokal

```bash
npm install
cp .env.example .env.local   # semua boleh kosong saat pengembangan, penjelasannya ada di berkas itu
npm run dev                  # http://localhost:3000
```

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi (wajib lolos sebelum PR) |
| `npm run lint` | ESLint |
| `npm test` | Tes validasi, berkas, dan aturan bisnis (`lib/**/*.test.mjs`) |
| `npm run db:generate` | Buat migrasi setelah mengubah `lib/db/schema.ts` |

## Alur Kerja Tim

1. **Ambil tugas dari SKPL.** Setiap pekerjaan merujuk ke kode kebutuhan (mis. `SKPL-F-06`) atau aturan (mis. `AB-03`).
2. **Kerjakan di branch sendiri:** `dev-sultan`, `dev-joan`, `dev-rifki`. Jangan push langsung ke `main`.
3. **Commit kecil dengan format Conventional Commits** dan sebut kode SKPL-nya:
   ```
   feat(catatan): unggah berkas PDF/gambar maks. 10 MB (SKPL-F-06, AB-03)
   fix(laporan): sembunyikan catatan saat 3 laporan terbuka (AB-09)
   docs: perbarui alur moderasi
   ```
   Tipe yang dipakai: `feat`, `fix`, `docs`, `build`, `refactor`, `test`, `chore`.
4. **Sebelum PR:** `npm run lint`, `npm test`, dan `npm run build` harus lolos.
5. **Buka Pull Request ke `main`.** Di deskripsi PR tulis kode SKPL yang dikerjakan dan cara mengujinya. Minimal satu anggota lain me-review sebelum merge (SKPL-NF-18).
6. **Setelah merge,** perbarui branch masing-masing dari `main` sebelum lanjut kerja, lalu jalankan `npm install` karena dependensinya bisa bertambah.

**Perubahan kebutuhan** diajukan ke Project Manager dan dicatat di riwayat revisi SKPL, beserta dampaknya ke jadwal 12 minggu, beban tim, dan kuota hosting.

## Kriteria Rilis v1.0

UAT lolos **≥ 90%** kasus uji tanpa bug kritis, halaman terbuka **≤ 3 detik** (Lighthouse), pencarian **≤ 2 detik** untuk 5.000 catatan, registrasi **≤ 3 menit**, kepuasan pengguna **≥ 4/5**. Indikator lengkap ada di [SKPL bagian 9](docs/SKPL.md#9-kriteria-penerimaan-dan-keterlacakan).

Bug kritis: fungsi berprioritas M tidak bisa dipakai, data pribadi bocor, atau non-admin mendapat akses admin.

## Pertanyaan Terbuka

Belum diputuskan; jangan diasumsikan di kode sebelum ada keputusan PM:

- Pendaftaran dibatasi email kampus UMS atau terbuka untuk semua email?
- Siapa admin/moderator awal: tim pengembang, UKM, atau perwakilan angkatan?
- Tamu boleh melihat pratinjau penuh atau hanya halaman pertama?
- Layanan hosting, basis data, dan penyimpanan mana yang dipakai sesuai kuota gratis?
- Bagaimana jika dosen keberatan catatan mata kuliahnya dibagikan?

## 🛠️ Tech Stack

### Environment & Framework
![Node.js](https://img.shields.io/badge/Node.js-6DA55F?style=for-the-badge&logo=node.js&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)

### Frontend & Styling
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Phosphor Icons](https://img.shields.io/badge/Phosphor_Icons-000000?style=for-the-badge&logo=react&logoColor=61DAFB)

### Database & ORM
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-C5F74F?style=for-the-badge&logo=drizzle&logoColor=black)

Login memakai auth buatan sendiri (scrypt dan tabel `sesi`), dan pencarian memakai query PostgreSQL (`lib/pencarian.ts`). Layanan hosting belum diputuskan (lihat Pertanyaan Terbuka).

## Database, Auth & Admin

- **Database**: Drizzle ORM + PostgreSQL. Isi `DATABASE_URL` (mis. Supabase) di `.env.local`; kalau kosong, otomatis pakai PGlite lokal di `.data/pglite`. Migrasi (`drizzle/`) dijalankan, data contoh di-seed otomatis, serta 200 matkul FKI UMS dan definisi badge disinkronkan saat DB dibuka.
- **Penyimpanan berkas**: Berkas catatan PDF/JPG/PNG disimpan di folder `STORAGE_DIR` (bawaan `.data/berkas`). Gambar JPG/PNG otomatis dikompresi dengan `sharp` saat unggah/ganti berkas. Batas ukuran dan cek magic bytes ada di `lib/cek-berkas.ts`, dipakai form dan server sekaligus.
- **Pratinjau berkas**: `components/penampil-berkas.tsx`, dipakai halaman detail dan panel admin. PDF digambar oleh PDF.js (`pdfjs-dist`), karena penampil PDF bawaan di dalam `<iframe>` iPhone hanya menampilkan halaman pertama. Pustakanya dimuat lewat `lib/pdf.ts` hanya saat catatannya PDF; font, peta karakter, dan dekoder pendukungnya diatur di `next.config.ts`.
- **Ubah skema**: edit `lib/db/schema.ts` lalu `npm run db:generate`. Kamus data acuan ada di [SKPL bagian 7](docs/SKPL.md#7-kebutuhan-data).
- **Admin**: daftarkan email yang tercantum di `ADMIN_EMAILS` (lihat `.env.example`) lewat `/daftar`, lalu buka tautan verifikasinya; setelah itu akunnya berperan admin. Panel di `/admin`.
- **Admin contoh**: `npm run dev` dengan database lokal (tanpa `DATABASE_URL`) otomatis membuat akun `camat@example.com` dengan sandi `123` (`lib/admin-contoh.ts`), juga di database yang sudah terisi. Akun ini tidak dibuat oleh `npm start`, di Vercel, atau di database `DATABASE_URL`.
- **Email**: isi `SMTP_URL`, `EMAIL_DARI`, dan `SITUS_URL`. Tanpa `SMTP_URL`, tautan verifikasi dan reset dicetak di terminal `npm run dev`; di server produksi verifikasi email tidak diwajibkan (akun baru langsung aktif) dan reset sandi lewat email tidak berfungsi.
- **Halaman publik**: pakai fungsi di `lib/kueri.ts`; `lib/data.ts` hanya berisi tipe dan data awal untuk seed. Panggil setelah `await connection()`, di komponen yang dibungkus `<Suspense>` atau halaman yang punya `loading.tsx`, supaya database tidak dibaca saat build. Hanya catatan Disetujui yang keluar, dan email tidak pernah ikut.
- **Aturan bisnis** ada di `lib/` (`akun`, `sesi`, `verifikasi`, `catatan`, `profil`, `pengguna`, `moderasi`, `laporan`, `rating`, `notifikasi`); route di `app/api/` hanya mengecek login dan input.
- **Tes**: `npm test`. Tes aturan memakai PGlite di memori lewat `lib/uji/db.mjs`.

Semua metode tulis (POST, PUT, PATCH, DELETE) menolak permintaan dari situs lain dengan 403 (NF-13, `tolakLintasSitus` di `lib/api.ts`); panggil di baris pertama handler baru yang tidak memakai `bacaBody`/`bacaBodyParsial`.

| Endpoint | Metode | Akses |
| --- | --- | --- |
| `/api/auth/daftar`, `/api/auth/masuk`, `/api/auth/keluar` | POST | publik |
| `/api/auth/saya` | GET | publik (null jika belum masuk) |
| `/api/auth/verifikasi` | GET (`?token=`, lanjut ke `/verifikasi?hasil=`) / POST kirim ulang | publik / login |
| `/api/auth/lupa-sandi` (`{ email }`) | POST | publik |
| `/api/auth/reset-sandi` (`{ token, password }`) | POST | publik |
| `/api/profil` | GET / PATCH (`nama`, `prodi`, `angkatan`) | login |
| `/api/profil/sandi` (`{ sandiLama, password }`) | POST | login |
| `/api/profil/foto` (body = berkas JPG/PNG ≤ 2 MB) | PUT / DELETE | login |
| `/api/pengguna` (`?cari=&halaman=`) | GET | admin |
| `/api/pengguna/[username]` (`{ aktif, peran }`) | PATCH | admin |
| `/api/pengguna/[username]/foto` | GET | publik |
| `/api/notifikasi` | GET / PATCH tandai semua dibaca | login |
| `/api/notifikasi/[id]` | PATCH tandai dibaca | login |
| `/api/semester` | GET / POST | publik / admin |
| `/api/semester/[nomor]` | PATCH / DELETE | admin |
| `/api/matkul` (`?semester=&prodi=&q=`) | GET / POST | publik (dengan `jumlahCatatan`; admin juga melihat yang nonaktif) / admin |
| `/api/matkul/[slug]` | GET / PATCH (termasuk `aktif`) / DELETE | publik (dengan `jumlahCatatan`) / admin / admin |
| `/api/catatan` (`?status=&q=&matkul=&semester=&tahunAjaran=&tipeBerkas=&urut=&halaman=&batas=`) | GET / POST | publik (hanya Disetujui; `status` lain dari non-admin dijawab 403; admin lihat semua) / login dan email terverifikasi (hanya `multipart/form-data` berisi berkas) |
| `/api/catatan/cari` | GET | publik (paginasi 20/halaman + saran saat kosong) |
| `/api/catatan/saya` (`?status=&halaman=&batas=`) | GET | login (semua catatan milik sendiri, beserta alasan penolakan) |
| `/api/catatan/[id]` | GET / PATCH / DELETE | publik* / penulis atau admin (edit & ganti berkas; berkas pengganti wajib disertai `pernyataanKaryaSendiri`; catatan Dihapus tidak bisa diubah) / penulis |
| `/api/catatan/[id]/moderasi` (`{ aksi, alasan, versi }`; `versi` = `diperbarui` catatan yang dilihat, wajib untuk `setujui` dan `tolak`) | GET riwayat / POST `setujui`, `tolak`, `sembunyikan`, `hapus`, `pulihkan` | admin |
| `/api/catatan/[id]/laporan` (`{ aksi, alasan }`) | POST `tolak`, `sembunyikan`, `hapus` | admin |
| `/api/catatan/[id]/berkas` | GET | login* (pratinjau inline; tamu mengikuti `IZINKAN_PRATINJAU_TAMU`) |
| `/api/catatan/[id]/unduh` | GET | login* (unduh berkas + catat penghitung & riwayat unduhan) |
| `/api/catatan/[id]/rating` | GET / POST / DELETE | publik* / login (1 per pengguna, tolak milik sendiri) / login |
| `/api/badge` | GET | publik |
| `/api/pengguna/[username]/badge` | GET | publik (badge & progres, tanpa email) |
| `/api/leaderboard` (`?bulan=YYYY-MM&periode=semua&batas=10`) | GET | publik (10 besar bulanan, hanya catatan disetujui) |
| `/api/admin/statistik` (`?hari=30`) | GET | admin |
| `/api/laporan` (`?status=`) | GET per catatan / POST | admin / login (bukan untuk catatan sendiri) |

\* catatan yang belum disetujui hanya bisa dibaca admin dan penulisnya; yang dihapus hanya admin.
