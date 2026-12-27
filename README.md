# AyoFitness — Web App & REST API (PWS 2026)

**Your Fitness, Your Hub.**

Aplikasi **AyoFitness** yang sebelumnya berbasis Android Studio (Kotlin/Jetpack Compose) telah diselaraskan menjadi **aplikasi web full-stack** dan **REST API backend** sesuai pedoman **Project Akhir Pengembangan Web Service (2026)**.

Lihat [spesifikasi Web Service](docs/SRS-PWS.md), [aturan check-in manual](docs/MANUAL_CHECKIN_CONTRACT.md), dan [aturan transaksi serta laporan pendapatan](docs/REVENUE_CONTRACT.md).

## Progres mingguan

| Tanggal | Hasil pekerjaan | Verifikasi |
| --- | --- | --- |
| 14 Desember 2026 | Inisialisasi proyek AyoFitness Web: struktur folder, dependensi, konfigurasi Express, Swagger, dan Vercel. | `npm install` dan `npm start`. |
| 20 Desember 2026 | Skema database PostgreSQL, model Sequelize, autentikasi JWT, serta CRUDS member, paket, kategori, dan produk. | `node --test test/*.test.js`. |
| 21 Desember 2026 | Check-in QR & manual, POS kasir, pembayaran membership, dan laporan pendapatan dengan transaksi atomik. | `node --test test/*.test.js`. |
| 27 Desember 2026 | Chatbot Ayo AI berbasis Gemini, integrasi Supabase Storage, validasi input, dokumentasi, dan pemeriksaan deployment. | `npm test` dan `npm run check:gemini`. |

## Ringkasan Keselarasan dengan Ketentuan PPT

| Ketentuan PPT | Implementasi di AyoFitness Web |
| --- | --- |
| Backend: Node.js & Express.js | Express 5 (ES Modules) pada `src/server.js` |
| Database & ORM: PostgreSQL & Sequelize | PostgreSQL/Supabase (`src/db/pool.js`) + **Sequelize ORM** (`src/config/database.js` & `src/models/index.js`) untuk 12 entitas berelasi |
| Autentikasi & Keamanan | Register, Login, **JWT Access Token & Refresh Token**, **bcrypt**, `auth_version` session revocation, middleware `requireAuth`, `requireAdmin`, `selfOrAdmin` |
| Arsitektur Modular | `config/`, `models/`, `controllers/`, `routes/`, `services/`, `middleware/`, `utils/`, `public/` |
| Minimal 4 Entitas Berelasi | **12 entitas saling berelasi** (One-to-Many & Many-to-Many) |
| Minimal 5 Fitur CRUDS | Member, Paket Membership, Data Membership (Subscriptions), Kategori, Produk, + Kehadiran, POS/Penjualan, Pembayaran Membership, Laporan |
| File Upload (Multer) | Upload & hapus gambar produk (`POST/DELETE /products/:id/image`) via **Multer** dan Supabase Storage (JPG/PNG/WEBP, maks. 2 MiB) |
| Swagger / OpenAPI (`/api-docs/`) | OpenAPI 3.1, 64 operasi pada 42 path, autentikasi Bearer, skema request dan response. Spesifikasi JSON tersedia di `/api-docs.json`. |
| Deployment Vercel & Supabase | Siap deploy ke Vercel (`vercel.json`, `api/index.js`) dengan koneksi PostgreSQL SSL ke Supabase |
| Web Frontend | Antarmuka web responsif (Member & Admin) dengan identitas visual AyoFitness (`#FF4B0A`, `#292D38`, Plus Jakarta Sans) di `public/` |

## Struktur Proyek

```text
├── api/
│   └── index.js                # Entry point serverless Vercel
├── database/
│   ├── schema.sql              # Skema lengkap PostgreSQL/Supabase
│   └── migrations/             # Riwayat migration bertahap
├── docs/                       # Spesifikasi dan kontrak API
├── public/                     # Web Application AyoFitness (Member & Admin)
│   ├── index.html
│   ├── styles.css
│   ├── desktop.css
│   ├── chat.css
│   ├── chat.js
│   └── app.js
├── scripts/                    # Pemeriksaan deployment dan reset kata sandi
├── src/
│   ├── config/
│   │   ├── database.js         # Konfigurasi Sequelize ORM
│   │   ├── apiSchemas.js       # Skema input, data respons, dan error
│   │   └── swagger.js          # Operasi OpenAPI 3.1 (/api-docs)
│   ├── controllers/            # Logika handler HTTP
│   ├── db/
│   │   ├── orm.js              # Pagination, filter, update, dan penghapusan melalui Sequelize
│   │   └── pool.js             # Pool koneksi PostgreSQL (pg)
│   ├── middleware/             # Auth JWT, Role, Validation (Zod), Multer, Error Handler
│   ├── models/
│   │   └── index.js            # 12 Model & Relasi Sequelize ORM
│   ├── routes/                 # Definisi endpoint REST API
│   ├── services/               # Logika bisnis & transaksi atomik
│   ├── utils/                  # JWT, password hashing, response helper
│   └── server.js               # Inisialisasi Express + Swagger + Static Web
├── test/                       # Unit & integration test (node --test)
├── seed-admin.js               # Seed akun admin awal dari env
├── vercel.json                 # Konfigurasi rewrite deployment Vercel
└── .env.example                # Template environment variable
```

## Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o{ SUBSCRIPTIONS : "has"
    MEMBERSHIP_PLANS ||--o{ SUBSCRIPTIONS : "used in"
    SUBSCRIPTIONS ||--o{ MEMBERSHIP_PAYMENTS : "paid by"
    USERS ||--o{ ATTENDANCE : "checks in"
    USERS ||--o{ QR_TOKENS : "owns"
    USERS ||--o{ REFRESH_TOKENS : "has"
    USERS ||--o| PASSWORD_RESETS : "requests"
    CATEGORIES ||--o{ PRODUCTS : "contains"
    PRODUCTS ||--o{ SALE_ITEMS : "sold in"
    SALES ||--o{ SALE_ITEMS : "includes"
    USERS ||--o{ SALES : "buys / cashiers"

    USERS {
        uuid id PK
        string full_name
        string email UK
        string phone
        string password_hash
        enum role
        string member_code UK
        boolean is_active
        int auth_version
    }
    MEMBERSHIP_PLANS {
        uuid id PK
        string name UK
        int duration_days
        decimal price
        boolean is_active
    }
    SUBSCRIPTIONS {
        uuid id PK
        uuid user_id FK
        uuid plan_id FK
        date start_date
        date end_date
        enum status
        decimal price_snapshot
    }
    MEMBERSHIP_PAYMENTS {
        uuid id PK
        uuid subscription_id FK
        decimal amount
        enum payment_method
        string transaction_code UK
        enum status
    }
    ATTENDANCE {
        uuid id PK
        uuid user_id FK
        date attendance_date
        timestamptz check_in_at
        string method
        string status
    }
    QR_TOKENS {
        uuid id PK
        string token_value UK
        uuid created_by FK
        boolean is_active
    }
    CATEGORIES {
        uuid id PK
        string name UK
        boolean is_active
    }
    PRODUCTS {
        uuid id PK
        uuid category_id FK
        string name
        decimal price
        string image_path
        boolean is_active
    }
    SALES {
        uuid id PK
        string transaction_code UK
        uuid member_id FK
        uuid cashier_admin_id FK
        decimal total_amount
        enum payment_method
        enum status
    }
    SALE_ITEMS {
        uuid id PK
        uuid sale_id FK
        uuid product_id FK
        int quantity
        decimal unit_price
        decimal subtotal
    }
```

## Use Case Diagram

```mermaid
flowchart LR
    Member((Member))
    Admin((Admin))

    subgraph Auth["Autentikasi"]
        UC1["Register / Login / Logout"]
        UC2["Refresh Token & Reset Password"]
        UC3["Edit Profil Sendiri"]
    end

    subgraph MemberFlow["Fitur Member"]
        UC4["Lihat Kartu Digital & QR Code"]
        UC5["Lihat Status & Riwayat Membership"]
        UC6["Lihat Kalender & Riwayat Kehadiran"]
    end

    subgraph AdminFlow["Fitur Admin"]
        UC7["Kelola Member & QR Token (CRUDS)"]
        UC8["Kelola Paket & Data Membership (CRUDS)"]
        UC9["Check-in QR & Manual"]
        UC10["Kelola Kategori & Produk + Upload Foto (CRUDS)"]
        UC11["POS Kasir & Riwayat / Pembatalan Penjualan"]
        UC12["Laporan Penjualan, Membership & Pendapatan"]
        UC14["Tanya Ayo AI selama membership aktif dan sudah dibayar"]
    end

    Member --> UC1
    Member --> UC2
    Member --> UC3
    Member --> UC4
    Member --> UC5
    Member --> UC6
    Member --> UC14

    Admin --> UC1
    Admin --> UC2
    Admin --> UC3
    Admin --> UC7
    Admin --> UC8
    Admin --> UC9
    Admin --> UC10
    Admin --> UC11
    Admin --> UC12
    Admin --> UC13["Kelola pembayaran membership"]
```

## Fitur Web Application

- **Auth**: Login, Register Member, Forgot/Reset Password (kode 6 digit), auto-refresh JWT token.
- **Member Portal**: Beranda dengan **Kartu Anggota Digital & QR Code**, sisa masa aktif, riwayat membership, kalender & tabel kehadiran bulanan, profil.
- **Admin Portal**: Dashboard KPI & grafik pendapatan, Hub **Kelola** (Member, Paket, Data Membership, Kategori, Produk + **Upload Foto via Multer**, Kehadiran), **Check-in** (QR token & Manual), **POS Kasir & Riwayat Penjualan**, **Laporan** (filter tanggal & grafik gabungan), Profil.
- **Swagger UI** dapat diakses langsung melalui `/api-docs/`.

## Ayo AI untuk member

Ketuk tombol chat **Ayo AI** di pojok kanan bawah halaman member. Di HP, tombol berada di atas bilah navigasi. Tutup dengan tombol × atau tekan Esc untuk kembali ke halaman yang sama. Chat tersedia sejak tanggal mulai sampai akhir tanggal terakhir paket menurut WIB. Pembayaran harus berstatus `confirmed` untuk periode dan akun itu. Pembayaran paket masa depan tidak membuka akses lebih awal. Admin tidak memiliki akses chat.

- `GET /chat/access` memeriksa ketersediaan chat saat widget dibuka dan setiap 30 detik selama widget terbuka. Setelah membayar, member juga bisa menekan **Cek ulang**.
- `POST /chat` memverifikasi ulang membership dari akun pada JWT. Batas per akun adalah 12 permintaan per menit per proses server dan 800 karakter untuk setiap pertanyaan. Pembatas ini tidak dibagi antarinstans Vercel.
- Tanpa kunci API, **Panduan lokal** menggunakan pencocokan TF-IDF terhadap contoh pertanyaan dalam `src/services/chatKnowledge.js`. Coba “Bagaimana cara check-in?” atau “Kapan membership saya berakhir?”. Jawaban lokal terbatas pada topik yang tersedia.
- Untuk mengaktifkan percakapan generatif, isi `GEMINI_API_KEY` di environment **server** lalu mulai ulang server atau deploy ulang. Model bawaan adalah `gemini-3.5-flash-lite`. Sesuaikan `GEMINI_MODEL` jika perlu. Penggunaan API dapat dikenai biaya. Jangan menaruh kunci di folder `public` atau Git.
- Saat kunci tersedia, Ayo AI dapat mengirim pertanyaan dan maksimal tiga pasang pesan sebelumnya ke Google Gemini. Aplikasi tidak melampirkan profil, token, atau data paket. Pertanyaan masa aktif dijawab di server sendiri. Hindari mengetik data pribadi. Jika penyedia gagal, jawaban beralih ke panduan lokal dan sumbernya ditampilkan di chat.
- Jalankan `npm run check:gemini` untuk mengirim satu pertanyaan uji tanpa data member. Perintah ini memakai kuota Gemini.
- Aplikasi menyimpan hingga 40 pasang pesan di memori halaman, tanpa tabel atau migrasi baru. **Chat baru**, muat ulang halaman, atau keluar akun akan menghapus percakapan dari tampilan.

Jalankan `node --test test/chat.test.js` untuk pengujian dengan data tiruan. Untuk verifikasi langsung, coba akun uji sebelum dan setelah konfirmasi pembayaran, lalu batalkan pembayaran uji dan pastikan pesan berikutnya ditolak dengan HTTP 403.

## Cara Menjalankan Lokal

1. Salin `.env.example` menjadi `.env`, lalu isi `DATABASE_URL` (PostgreSQL/Supabase), `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, dan opsi SMTP/admin.
2. Untuk database baru/kosong, jalankan `database/schema.sql` di Supabase SQL Editor atau `psql`:
   ```bash
   psql -U postgres -d AyoFitness -f database/schema.sql
   ```
3. Install dependensi dan jalankan server:
   ```bash
   npm install
   npm start
   ```
4. Buat akun admin awal (opsional):
   ```bash
   node seed-admin.js
   ```
5. Akses aplikasi:
   - Web App: `http://localhost:3000/`
   - Swagger UI: `http://localhost:3000/api-docs`
   - Health Check: `http://localhost:3000/health`

## Akses data melalui Sequelize

Jika muncul `getaddrinfo ENOTFOUND` pada host langsung Supabase dan jaringan hanya mendukung IPv4, buka **Connect → Session pooler** di dashboard proyek. Gunakan URI lengkap yang disediakan untuk `DATABASE_URL`. Pastikan pengguna berbentuk `postgres.<project-ref>`, host sesuai proyek, dan port `5432`. Gunakan kata sandi database yang sudah di-encode untuk URL. Lihat [panduan koneksi Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres).

Setelah menyimpan `.env`, jalankan `npm run check:database` untuk menguji DNS dan koneksi kedua klien tanpa mengubah data. Mulai ulang server agar konfigurasi baru dibaca. Untuk deployment, atur variabel lingkungan di Vercel secara terpisah.

Sequelize dan `pg` menggunakan `DATABASE_URL` yang sama. Buat struktur database baru dengan `database/schema.sql`. Aplikasi tidak memanggil `sequelize.sync()` sehingga constraint, trigger nomor member, dan data lama tetap terjaga.

| Modul | Operasi Sequelize |
| --- | --- |
| Kategori, produk, paket | Create, read, update, delete, pencarian, pagination, dan relasi produk dengan kategori. Saat menghapus, transaksi mengunci baris induk dan memeriksa riwayat pemakaian. |
| Member dan QR | Pembuatan member beserta QR dalam satu transaksi, pencarian dan detail member, regenerasi dan pencabutan QR. |
| Membership | Pencarian, detail, riwayat milik pengguna, status efektif, dan relasi dengan member, paket serta admin. |
| Kehadiran | Pencarian, detail, koreksi waktu dan status, serta penghapusan. |
| POS dan pembayaran membership | Riwayat, pencarian, filter tanggal WIB, detail, dan pembatalan dengan penguncian baris. |
| Health check | `GET /health` memanggil `sequelize.authenticate()`. |

SQL terparameterisasi melalui `pg` tetap menangani transaksi sesi, perubahan status dan penghapusan member, pencatatan check-in, penulisan periode, pencatatan pembayaran membership, pembuatan penjualan, serta agregasi laporan. Setiap transaksi memakai satu koneksi dari awal hingga selesai.

## Mencoba API di Swagger UI

1. Jalankan server dan buka [Swagger UI](http://localhost:3000/api-docs/). Unduh [spesifikasi JSON](http://localhost:3000/api-docs.json) jika diperlukan.
2. Buka `POST /auth/login`, pilih **Try it out**, isi email dan password akun, lalu pilih **Execute**. Registrasi publik membuat akun member.
3. Salin `data.accessToken` saja ke **Authorize**. Swagger UI menambahkan awalan `Bearer`. Gunakan `GET /auth/me` untuk memeriksa identitas dan role.
4. Dengan akun admin, coba `POST /categories` menggunakan nama kategori baru. Salin `data.id`, cari nama melalui `GET /categories?q=...`, lalu gunakan UUID tersebut untuk membaca, mengubah dan menghapus kategori uji melalui `/categories/{id}`.
5. Untuk memperbarui sesi, gunakan `POST /auth/refresh` dengan `refreshToken` terbaru. Ganti token di **Authorize** dengan access token baru. Setelah selesai, kirim refresh token terbaru ke `POST /auth/logout` dan hapus otorisasi dari Swagger UI.

## Pengujian

```bash
npm test
node --test test/orm.test.js test/member-code.test.js test/openapi.test.js
```

Pada lingkungan yang menolak koneksi TCP lokal dengan EACCES, tes HTTP menggunakan aliran data dalam memori melalui parser HTTP Node dan server Express yang sama. Output tes menandai kondisi ini. Gunakan Node.js 22 atau 24 untuk pengujian tersebut.

## Deployment ke Vercel & Supabase

1. Gunakan `database/schema.sql` hanya untuk database baru dan kosong. Untuk database lama, periksa migrasi yang sudah diterapkan sebelum menjalankan migrasi yang masih diperlukan. Perubahan penyimpanan gambar tidak memerlukan perubahan tabel.
2. Siapkan database Supabase dan isi `DATABASE_URL` dengan URL PostgreSQL yang sesuai. Sediakan `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `RESET_CODE_SECRET` yang berbeda, TTL token serta variabel SMTP sesuai `.env.example`. Akun admin awal dibuat melalui `node seed-admin.js` pada lingkungan yang dituju.
3. Buat bucket publik khusus foto produk bernama `product-images` di Supabase Storage. Batasi tipe berkas ke JPEG, PNG, WebP dan ukuran ke 2 MiB. Jangan berikan izin tulis publik. Lihat [panduan bucket Supabase](https://supabase.com/docs/guides/storage/buckets/creating-buckets).
4. Isi `SUPABASE_URL` dengan URL proyek HTTPS dari dashboard Supabase, `SUPABASE_SECRET_KEY` dengan secret key khusus server dan `SUPABASE_STORAGE_BUCKET` dengan nama bucket. Backend juga mendukung `SUPABASE_SERVICE_ROLE_KEY` lama. Jangan menaruh kunci di kode frontend atau Git. [Panduan kunci API](https://supabase.com/docs/guides/api/api-keys).
5. Jalankan `npm run check:deployment` untuk mengecek konfigurasi tanpa mencetak nilainya. Tambahkan `-- --storage` untuk memeriksa akses baca ke bucket tanpa mengunggah data.
6. Impor repositori ke Vercel dengan root direktori proyek ini. Salin variabel runtime di atas ke pengaturan environment Vercel dan gunakan `NODE_ENV=production`. Pastikan file `api/index.js`, `vercel.json` dan dependensi Swagger ikut tersedia.
7. Setelah deploy, jalankan `npm run check:deployment -- https://NAMA-PROYEK.vercel.app` dengan URL publik sebenarnya. Skrip memeriksa kesehatan database, cakupan OpenAPI, berkas Swagger UI dan respons 401 tanpa kredensial. Lanjutkan uji penerimaan pada SRS dengan akun uji.

### Perilaku unggahan

- Di komputer lokal tanpa konfigurasi Storage, gambar disimpan di `uploads/`. Pada Vercel, server menolak unggahan dengan HTTP 503 jika Storage tidak tersedia. File baru tidak disimpan di direktori sementara.
- `POST /products/{id}/image` menerima satu field multipart `image`. Respons `image_path` berisi URL publik Storage atau jalur lokal. Mengganti foto memperbarui referensi database dan mencoba membersihkan file lama setelah commit. Kegagalan pembersihan tercatat di log.
- Foto lokal lama tidak dipindah otomatis. Unggah kembali lewat endpoint gambar setelah bucket aktif. Uji memakai produk sementara sebelum menggunakan data sebenarnya.

### Bukti pengumpulan dan demo

- Format nama repositori GitHub mengikuti `4NIMBelakang_NamaProject_PWS`. Pertahankan riwayat minimal 25 commit bertahap dan catat progres nyata setiap minggu.
- Lampirkan URL GitHub, URL Vercel dan Swagger UI yang sudah diuji, serta tautan Google Docs untuk ERD dan use case. Diagram Mermaid di atas dapat digunakan sebagai sumber.
- Untuk demo, ikuti [uji penerimaan](docs/SRS-PWS.md#uji-penerimaan-sebelum-presentasi).
