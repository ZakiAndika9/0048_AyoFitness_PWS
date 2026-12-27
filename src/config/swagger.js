import {
  schemas, ref, object, array, text, uuid, date, integer, bool, choices,
  effectiveStatus, paymentMethod, transactionStatus
} from './apiSchemas.js';

const paths = {};
const access = {
  public: 'Publik', user: 'Pengguna yang sudah login', admin: 'Admin',
  member: 'Member', paidMember: 'Member dengan periode aktif dan pembayaran terkonfirmasi',
  owner: 'Admin atau pemilik data', scoped: 'Admin melihat semua data. Member hanya melihat data sendiri'
};
const errors = {
  400: 'Input, format atau aturan bisnis tidak valid.',
  401: 'Kredensial atau token tidak ada, tidak valid atau kedaluwarsa.',
  403: 'Peran atau status akun tidak memenuhi syarat akses.',
  404: 'Data tidak ditemukan.',
  409: 'Data duplikat, konflik status, periode bertumpuk atau harga berubah.',
  413: 'Ukuran JSON melebihi batas server.',
  429: 'Terlalu banyak permintaan. Coba lagi nanti.',
  500: 'Kesalahan server atau koneksi database.',
  503: 'Layanan pendukung tidak tersedia.'
};
const json = schema => ({ 'application/json': { schema } });
const pagination = {
  page: { ...integer, minimum: 1, default: 1 },
  limit: { ...integer, minimum: 1, maximum: 100, default: 20 }
};
const search = { q: { ...text, maxLength: 120, description: 'Kata kunci pencarian.' }, ...pagination };
const catalog = { ...search, is_active: bool };
const period = { from: date, to: date };
const transactions = { ...search, ...period, status: transactionStatus, payment_method: paymentMethod, member_id: uuid };
const report = { ...period, metode: choices('semua', 'cash', 'qris') };
const recurringPayment = 'Untuk QRIS, kirim payment_confirmed=true setelah pembayaran diterima.';
const idParam = { name: 'id', in: 'path', required: true, schema: uuid, description: 'UUID data tujuan.' };

function operation(method, path, tag, summary, result, options = {}) {
  const {
    role = 'admin', body, query = {}, status = 200, extraErrors = [], description = '',
    media = 'application/json', paged = false, examples, errorDescriptions = {}
  } = options;
  const parameters = Object.entries(query).map(([name, schema]) => ({ name, in: 'query', schema }));
  if (path.includes('{id}')) parameters.unshift(idParam);
  const data = typeof result === 'string' ? ref(result) : result;
  const payload = paged ? object({ items: array(data), pagination: ref('Pagination') }) : data;
  const responses = {
    [status]: {
      description: status === 201 ? 'Data berhasil dibuat.' : 'Permintaan berhasil.',
      content: json(object({ success: { ...bool, const: true }, message: { ...text, example: 'Berhasil.' }, data: payload }))
    }
  };
  const failures = new Set([500, ...extraErrors]);
  if (parameters.length || body) failures.add(400);
  if (body && media === 'application/json') failures.add(413);
  if (role !== 'public') failures.add(401);
  if (!['public', 'user'].includes(role)) failures.add(403);
  if (path.includes('{id}')) failures.add(404);
  for (const code of failures) {
    responses[code] = { description: errorDescriptions[code] ?? errors[code], content: json(ref('ErrorResponse')) };
  }
  paths[path] ??= {};
  paths[path][method] = {
    operationId: method + path.replace(/[{}]/g, '').replace(/[/-](\w)/g, (_, c) => c.toUpperCase()),
    tags: [tag], summary, description: ['Akses: ' + access[role] + '.', description].filter(Boolean).join('\n\n'),
    security: role === 'public' ? [] : [{ BearerAuth: [] }],
    parameters,
    ...(body ? { requestBody: { required: true, content: {
      [media]: { schema: ref(body), ...(examples ? { examples } : {}) }
    } } } : {}),
    responses
  };
}

operation('get', '/health', 'System', 'Periksa koneksi PostgreSQL melalui Sequelize', 'Health', { role: 'public' });
operation('get', '/chat/access', 'Ayo AI', 'Cek ketersediaan chat untuk akun sendiri', 'ChatAccess', {
  role: 'member', description: 'active memerlukan membership aktif dengan pembayaran terkonfirmasi. Day Pass tidak membuka chat. ai_available menunjukkan kunci Gemini terpasang untuk akun yang berhak, tanpa menguji kuota atau koneksi.'
});
operation('post', '/chat', 'Ayo AI', 'Tanyakan tentang gym atau penggunaan AyoFitness', 'ChatAnswer', {
  role: 'paidMember', body: 'ChatRequest', extraErrors: [429],
  description: 'Hak akses diperiksa setiap pesan. Batas 800 karakter per pertanyaan dan 12 permintaan per menit per akun per proses. Pesan dan hingga tiga pasang pesan sebelumnya dapat dikirim ke Gemini. Pertanyaan masa aktif dijawab secara lokal. Jangan kirim data pribadi.',
  examples: {
    gym: { summary: 'Latihan pemula', value: { message: 'Bagaimana memulai latihan gym untuk pemula?' } },
    membership: { summary: 'Masa aktif milik sendiri', value: { message: 'Kapan membership saya berakhir?' } }
  },
  errorDescriptions: { 403: 'Hanya member dengan membership aktif dan terbayar yang dapat mengirim pesan.' }
});

const auth = (path, summary, body, result, extraErrors = [], status = 200) =>
  operation('post', '/auth/' + path, 'Auth', summary, result, { role: 'public', body, extraErrors, status });
const noData = { type: 'null' };
auth('register', 'Daftar sebagai member', 'RegisterRequest', 'AuthSession', [409], 201);
auth('login', 'Masuk dan dapatkan token', 'LoginRequest', 'AuthSession', [401]);
auth('refresh', 'Rotasi access token dan refresh token', 'RefreshRequest', 'AuthSession', [401]);
auth('logout', 'Cabut refresh token', 'RefreshRequest', noData);
auth('forgot-password', 'Kirim kode reset ke email', 'ForgotPasswordRequest', noData, [404, 429, 503]);
auth('verify-reset-code', 'Periksa kode reset enam digit', 'VerifyCodeRequest', 'Verified', [429, 503]);
auth('reset-password', 'Atur ulang password menggunakan kode', 'ResetPasswordRequest', noData, [429, 503]);
operation('get', '/auth/me', 'Auth', 'Lihat profil sendiri', 'User', { role: 'user', extraErrors: [404] });
operation('put', '/auth/me', 'Auth', 'Ubah nama dan nomor telepon sendiri', 'User', {
  role: 'user', body: 'ProfileUpdateRequest'
});

operation('get', '/members', 'Members', 'Cari member', 'User', {
  paged: true, query: catalog, description: 'Cari berdasarkan nama, email, telepon, kode member atau UUID.'
});
operation('post', '/members', 'Members', 'Buat member dan QR awal', 'User', {
  body: 'MemberCreateRequest', status: 201, extraErrors: [409]
});
operation('get', '/members/{id}', 'Members', 'Detail member dan QR yang masih berlaku', 'MemberDetail', { role: 'owner' });
operation('put', '/members/{id}', 'Members', 'Perbarui member', 'User', {
  role: 'owner', body: 'MemberUpdateRequest', description: 'Hanya admin dapat mengaktifkan atau menonaktifkan akun.'
});
operation('delete', '/members/{id}', 'Members', 'Hapus atau nonaktifkan member', 'Deletion', {
  description: 'Member yang mempunyai riwayat dinonaktifkan. Token QR dan refresh token dicabut.'
});
operation('post', '/members/{id}/qr/regenerate', 'Members', 'Ganti QR dan cabut QR lama', 'QrToken', { status: 201 });
operation('delete', '/members/{id}/qr', 'Members', 'Cabut QR aktif', 'QrRevocation');

for (const [base, tag, model, label] of [
  ['/membership-plans', 'Membership Plans', 'Plan', 'paket membership'],
  ['/categories', 'Categories', 'Category', 'kategori'],
  ['/products', 'Products', 'Product', 'produk']
]) {
  const detail = base + '/{id}';
  const role = model === 'Plan' ? 'user' : 'admin';
  const product = model === 'Product';
  operation('get', base, tag, 'Cari ' + label, model, {
    role, paged: true, query: product ? { ...catalog, category_id: uuid } : catalog,
    description: 'Cari nama atau deskripsi.' + (product ? ' Produk aktif harus memiliki kategori aktif.' : '')
  });
  operation('get', detail, tag, 'Detail ' + label, model, { role });
  operation('post', base, tag, 'Tambah ' + label, model, {
    body: model + 'CreateRequest', status: 201, extraErrors: product ? [404, 409] : [409]
  });
  operation('put', detail, tag, 'Ubah ' + label, model, { body: model + 'UpdateRequest', extraErrors: [409] });
  operation('delete', detail, tag, 'Hapus atau nonaktifkan ' + label, 'Deletion', {
    extraErrors: [409], description: 'Data yang sudah digunakan dinonaktifkan agar riwayat tetap utuh.'
  });
}
operation('post', '/products/{id}/image', 'Products', 'Unggah atau ganti gambar produk', 'Product', {
  media: 'multipart/form-data', body: 'ProductImage', extraErrors: [503],
  description: 'Unggah satu gambar JPEG, PNG atau WebP hingga 2 MB melalui kolom image. Respons image_path berisi URL Supabase Storage atau jalur lokal /uploads/.'
});
operation('delete', '/products/{id}/image', 'Products', 'Hapus gambar produk', 'Product');

operation('get', '/subscriptions', 'Subscriptions', 'Cari periode membership', 'Subscription', {
  query: { ...search, status: effectiveStatus, user_id: uuid, plan_id: uuid }, paged: true,
  description: 'Filter status memakai status efektif pada tanggal hari ini.'
});
operation('get', '/subscriptions/me', 'Subscriptions', 'Riwayat membership dan harga saat aktivasi', array(ref('MemberSubscription')), {
  role: 'user',
  description: 'Gunakan price_snapshot. Jika kosong, gunakan legacy_payment_amount dari pembayaran terkonfirmasi untuk member, paket, dan periode yang sama. Jika keduanya null, harga tidak tercatat. Day Pass tidak membuat periode membership.'
});
operation('post', '/subscriptions', 'Subscriptions', 'Buat membership beserta pembayaran', 'SubscriptionWithPayment', {
  status: 201, body: 'SubscriptionCreateRequest', extraErrors: [404, 409],
  description: 'Jika tanggal mulai tidak diberikan, server memilih hari ini atau sehari setelah periode terakhir. Tanggal akhir dihitung dari durasi paket. ' + recurringPayment
});
operation('get', '/subscriptions/{id}', 'Subscriptions', 'Detail periode membership', 'Subscription', { role: 'owner' });
operation('put', '/subscriptions/{id}', 'Subscriptions', 'Koreksi tanggal atau status membership', 'Subscription', {
  body: 'SubscriptionUpdateRequest', extraErrors: [409], description: 'Tanggal akhir tidak boleh mendahului tanggal mulai.'
});
operation('delete', '/subscriptions/{id}', 'Subscriptions', 'Batalkan membership dan pembayaran terkait', 'SubscriptionCancellation');

const payments = 'Membership Payments';
operation('get', '/membership-payments', payments, 'Cari pembayaran membership', 'PaymentDetail', {
  query: { ...transactions, q: { ...text, maxLength: 100 } }, paged: true
});
operation('post', '/membership-payments', payments, 'Catat pembayaran membership', 'Payment', {
  body: 'PaymentCreateRequest', status: 201, extraErrors: [404, 409],
  description: 'Hanya untuk membership aktif dengan snapshot harga dan tanpa pembayaran sebelumnya. ' + recurringPayment
});
operation('get', '/membership-payments/revenue', payments, 'Ringkasan pendapatan membership', 'Revenue', {
  query: { ...period, payment_method: paymentMethod },
  description: 'Termasuk Day Pass terkonfirmasi. Gunakan payment_method untuk menyaring cash atau qris.'
});
operation('get', '/membership-payments/{id}', payments, 'Detail pembayaran membership', 'PaymentDetail');
operation('delete', '/membership-payments/{id}', payments, 'Batalkan pembayaran membership', 'Payment', {
  body: 'PaymentCancelRequest', extraErrors: [409], description: 'Kirim alasan pada body JSON. Riwayat pembayaran tetap tersimpan.'
});

const sampleMember = '11111111-1111-4111-8111-111111111111';
operation('post', '/day-passes', 'Day Pass', 'Jual Day Pass Rp25.000 untuk hari ini', 'DayPass', {
  body: 'DayPassCreateRequest', status: 201, extraErrors: [404, 409],
  description: 'Gunakan UUID member aktif dari GET /members. Server menetapkan nominal dan tanggal WIB. Setelah pembayaran, gunakan POST /attendance/check-in/manual secara terpisah. Day Pass tidak membuat membership dan tidak mengaktifkan QR atau Ayo AI. ' + recurringPayment,
  examples: {
    cash: { summary: 'Pembayaran tunai', value: { member_id: sampleMember, payment_method: 'cash' } },
    qris: { summary: 'QRIS sudah diterima', value: { member_id: sampleMember, payment_method: 'qris', payment_confirmed: true } }
  },
  errorDescriptions: {
    400: 'Kolom tidak valid atau QRIS belum dikonfirmasi. Jangan kirim tanggal maupun harga.',
    403: 'Pengguna bukan admin atau akun member tidak aktif.',
    404: 'UUID member tidak ditemukan.',
    409: 'Member sudah memiliki membership berbayar aktif atau Day Pass terkonfirmasi hari ini.'
  }
});

operation('get', '/attendance/check-in/members', 'Attendance', 'Cari member untuk check-in manual', 'EligibleMember', {
  query: search, paged: true,
  description: 'Daftar mencakup membership aktif terbayar dan Day Pass terkonfirmasi hari ini. Cari dengan nama, kode, email, telepon atau UUID. Periksa can_check_in karena pemegang Day Pass dapat memiliki membership_status inactive.'
});
for (const [suffix, label, body] of [['', 'QR', 'CheckInRequest'], ['/manual', 'manual', 'ManualCheckInRequest']]) {
  const manual = suffix === '/manual';
  operation('post', '/attendance/check-in' + suffix, 'Attendance', 'Check-in ' + label, 'CheckIn', {
    body, status: 201, extraErrors: [404, 409],
    description: (manual
      ? 'Kirim member_id dari GET /attendance/check-in/members. Berlaku untuk membership aktif terbayar atau Day Pass terkonfirmasi hari ini.'
      : 'Kirim token_value dari kartu digital. Memerlukan membership aktif terbayar dan QR yang masih berlaku. Day Pass hanya mendukung check-in manual.') +
      ' Batas satu check-in per member per hari WIB berlaku untuk kedua metode.',
    errorDescriptions: { 409: 'Member sudah check-in hari ini melalui QR atau secara manual.' }
  });
}
operation('get', '/attendance', 'Attendance', 'Cari riwayat kehadiran', 'Attendance', {
  role: 'scoped', paged: true, query: { ...search, user_id: uuid, date, ...period }
});
operation('get', '/attendance/{id}', 'Attendance', 'Detail kehadiran', 'Attendance', { role: 'owner' });
operation('put', '/attendance/{id}', 'Attendance', 'Koreksi waktu atau status kehadiran', 'Attendance', {
  body: 'AttendanceUpdateRequest', extraErrors: [409], description: 'Tanggal kehadiran mengikuti waktu check-in dalam zona Asia/Jakarta.'
});
operation('delete', '/attendance/{id}', 'Attendance', 'Hapus catatan kehadiran yang salah', 'AttendanceDeletion');

operation('get', '/sales', 'Sales (POS)', 'Cari transaksi kasir', 'Sale', { query: transactions, paged: true });
operation('post', '/sales', 'Sales (POS)', 'Buat transaksi penjualan', 'SaleDetail', {
  body: 'SaleCreateRequest', status: 201, extraErrors: [404, 409],
  description: 'Harga dan subtotal dihitung server. Kosongkan member_id untuk pembeli umum. ' + recurringPayment
});
operation('get', '/sales/{id}', 'Sales (POS)', 'Detail transaksi dan item', 'SaleDetail');
operation('post', '/sales/{id}/cancel', 'Sales (POS)', 'Batalkan transaksi kasir', 'SaleDetail', {
  body: 'SaleCancelRequest', extraErrors: [409]
});

operation('get', '/reports/sales', 'Reports', 'Laporan penjualan per produk dan metode', 'SalesReport', { query: report });
operation('get', '/reports/membership', 'Reports', 'Jumlah member dan riwayat periode', 'MembershipReport', {
  query: period, description: 'Rentang tanggal menyaring riwayat pembuatan membership. Ringkasan status dihitung per member saat ini.'
});
operation('get', '/reports/revenue/sales', 'Reports', 'Pendapatan POS', 'SalesReport', { query: report });
operation('get', '/reports/revenue/membership', 'Reports', 'Pendapatan membership', 'Revenue', {
  query: report, description: 'Termasuk pembayaran membership terkonfirmasi dan day pass terkonfirmasi.'
});
operation('get', '/reports/revenue/combined', 'Reports', 'Pendapatan gabungan, grafik harian dan riwayat', 'CombinedRevenue', {
  query: { ...report, jenis: choices('semua', 'membership', 'pos'), ...pagination },
  description: 'Hanya transaksi terkonfirmasi. Day pass masuk sumber membership dengan deskripsi Day Pass. Pagination berlaku pada history, bukan total atau grafik.'
});

export const swaggerSpec = {
  openapi: '3.1.0',
  info: {
    title: 'AyoFitness REST API', version: '2.0.0',
    description: '1. Jalankan **POST /auth/login** dan salin `data.accessToken`.\n' +
      '2. Klik **Authorize**, tempel token tanpa awalan Bearer, lalu cek peran di **GET /auth/me**.\n' +
      '3. Ganti UUID contoh dengan ID dari hasil GET. Gunakan akun uji untuk operasi yang mengubah data.\n' +
      '4. Perbarui sesi melalui **POST /auth/refresh** dan gunakan pasangan token terbaru.\n\n' +
      'Tanggal menggunakan YYYY-MM-DD dalam zona Asia/Jakarta. Nominal dalam rupiah. [Unduh OpenAPI JSON](/api-docs.json).'
  },
  servers: [{ url: '/', description: 'Server saat ini' }, { url: 'http://localhost:3000', description: 'Development lokal' }],
  tags: ['System', 'Auth', 'Members', 'Membership Plans', 'Subscriptions', 'Membership Payments', 'Day Pass', 'Attendance',
    'Categories', 'Products', 'Sales (POS)', 'Reports', 'Ayo AI'].map(name => ({ name })),
  components: {
    securitySchemes: { BearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas
  },
  paths
};
