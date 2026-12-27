// OpenAPI 3.1. Keep database-only fields out of public DTOs.
export const ref = name => ({ $ref: '#/components/schemas/' + name });
export const text = { type: 'string' };
export const uuid = { ...text, format: 'uuid' };
export const date = { ...text, format: 'date' };
export const integer = { type: 'integer' };
export const bool = { type: 'boolean' };
export const choices = (...values) => ({ ...text, enum: values });
export const array = items => ({ type: 'array', items });
export const object = (properties, required = Object.keys(properties)) => ({
  type: 'object', properties, ...(required.length ? { required } : {})
});
const nullable = schema => ({ anyOf: [schema, { type: 'null' }] });
const input = (fields, required) => ({ ...object(fields, required), additionalProperties: false });
const update = fields => ({ ...input(fields, []), minProperties: 1 });
const string = (minLength, maxLength) => ({ ...text, minLength, maxLength });
const instant = { ...text, format: 'date-time' };
const timestamps = { created_at: instant, updated_at: instant };
const positive = { type: 'integer', minimum: 1 };
const price = { type: 'number', minimum: 0 };
const catalogPrice = {
  oneOf: [
    { ...price, maximum: 9999999999.99, multipleOf: 0.01 },
    { ...text, pattern: '^[0-9]{1,10}([.][0-9]{1,2})?$' }
  ]
};
const money = {
  oneOf: [{ type: 'number' }, { ...text, pattern: '^-?[0-9]+([.][0-9]+)?$' }],
  description: 'Rupiah. Nilai NUMERIC PostgreSQL dapat dikirim sebagai string desimal.', example: '150000.00'
};
const email = { ...text, format: 'email', maxLength: 255, example: 'member@example.com' };
const name = { ...string(2, 120), example: 'Zaki Andika' };
const phone = { ...string(8, 30), example: '081234567890' };
const password = { ...string(8, 72), format: 'password', writeOnly: true };
const code = { ...text, pattern: '^[0-9]{6}$', example: '123456' };
const refreshToken = { ...text, minLength: 1, description: 'Gunakan refreshToken terbaru dari respons autentikasi.' };
const user = {
  id: uuid, name, member_code: nullable(text), email, phone: nullable(text),
  role: choices('admin', 'member'), is_active: bool, ...timestamps
};
const token = { token_value: string(32, 32), is_active: bool, expires_at: nullable(instant) };
const category = { name: string(1, 100), description: nullable(string(0, 1000)), is_active: bool };
const plan = { ...category, duration_days: { ...positive, maximum: 2147483647 }, price: nullable(catalogPrice) };
const product = { ...category, name: string(1, 150), category_id: uuid, price: catalogPrice, description: nullable(string(0, 2000)) };
export const paymentMethod = choices('cash', 'qris');
export const transactionStatus = choices('confirmed', 'cancelled');
export const effectiveStatus = choices('active', 'expired', 'cancelled', 'inactive');
const subscriptionStatus = choices('active', 'expired', 'cancelled');
const paymentFields = {
  payment_method: paymentMethod,
  payment_confirmed: { ...bool, description: 'Wajib true jika metode pembayaran qris.' }
};
const checkout = {
  ...paymentFields,
  idempotency_key: { ...uuid, description: 'Gunakan UUID yang sama hanya saat mengulang permintaan identik.' },
  expected_amount: { ...price, description: 'Total yang telah disetujui. Perubahan harga menghasilkan 409.' }
};
function paymentInput(fields, required) {
  return {
    ...input(fields, required),
    if: object({ payment_method: { const: 'qris' } }),
    then: object({ payment_confirmed: { const: true } })
  };
}
const subscription = {
  id: uuid, member_name: text, plan_name: text, start_date: date, end_date: date,
  status: subscriptionStatus, effective_status: effectiveStatus
};
const transaction = {
  id: uuid, transaction_code: text, status: transactionStatus, payment_method: paymentMethod,
  cancelled_at: nullable(instant), cancellation_reason: nullable(text), ...timestamps
};
const payment = {
  ...transaction, subscription_id: uuid, plan_id: uuid, member_id: uuid, amount: money, recorded_by: uuid
};
const attendance = {
  id: uuid, user_id: uuid, check_in_at: instant, attendance_date: date,
  method: nullable(choices('QR', 'MANUAL')), status: choices('present', 'corrected'), recorded_by: uuid, ...timestamps
};
const sale = {
  ...transaction, transaction_at: instant, member_id: nullable(uuid), member_name: nullable(text),
  member_email: nullable(email), cashier_admin_id: uuid, cashier_name: text,
  payment_method: nullable(paymentMethod), total_amount: money
};
const totals = { total_transaksi: integer, total_pendapatan: money };
const revenue = { ...totals, by_metode: array(object({ payment_method: nullable(paymentMethod), ...totals })) };
const source = choices('pos', 'membership');

export const schemas = {
  ErrorResponse: object({
    success: { type: 'boolean', const: false }, message: text,
    errors: array(object({ field: text, message: text }))
  }),
  Pagination: object({ page: positive, limit: { ...positive, maximum: 100 }, total: { ...integer, minimum: 0 } }),
  Health: object({ status: choices('ok'), orm: choices('sequelize'), docs: { ...text, example: '/api-docs' } }),
  ChatAccess: object({
    active: { ...bool, description: 'Akun memiliki membership aktif yang telah dibayar.' },
    ai_available: { ...bool, description: 'Akses chat aktif dan kunci Gemini tersedia di server.' }
  }),
  ChatRequest: input({
    message: { ...string(1, 800), example: 'Bagaimana cara check-in dengan QR?' },
    history: { ...array(input({ question: string(1, 800), answer: string(1, 2000) })), maxItems: 3, default: [] }
  }, ['message']),
  ChatAnswer: object({
    answer: string(1, 2000),
    mode: { ...choices('local', 'gemini'), description: 'Sumber jawaban aktual. Panduan lokal juga dipakai jika Gemini tidak merespons.' }
  }),
  RegisterRequest: input({
    name: { ...name, maxLength: 50, description: 'Nama tanpa angka.' },
    email: { ...email, maxLength: 254 },
    password: { ...password, maxLength: 64, description: 'Harus mengandung huruf dan angka.', example: 'DemoGym2026' },
    phone: nullable({ ...text, description: 'Nomor HP Indonesia dengan awalan 08, 628 atau +628.', example: '081234567890' })
  }, ['name', 'email', 'password']),
  LoginRequest: input({ email, password: { ...password, minLength: 1 } }),
  RefreshRequest: input({ refreshToken }),
  ForgotPasswordRequest: input({ email }),
  VerifyCodeRequest: input({ email, code }),
  ResetPasswordRequest: input({ email, code, password }),
  Verified: object({ verified: { ...bool, const: true } }),
  ProfileUpdateRequest: input({ name, phone: { anyOf: [phone, { const: '' }], description: 'Kirim string kosong untuk menghapus nomor.' } }),
  User: object(user),
  AuthSession: object({ user: ref('User'), accessToken: text, refreshToken }),
  MemberCreateRequest: input({ name, email, password, phone, is_active: bool }, ['name', 'email', 'password']),
  MemberUpdateRequest: update({ name, phone, is_active: { ...bool, description: 'Hanya admin dapat mengubah status akun.' } }),
  MemberDetail: object({ ...user, qr_token: object(token) }, Object.keys(user)),
  QrToken: object({ id: uuid, ...token, created_at: instant }),
  QrRevocation: object({ member_id: uuid, revoked_count: integer }),
  Deletion: object({ id: uuid, deletion: choices('soft', 'hard') }),
  CategoryCreateRequest: input(category, ['name']),
  CategoryUpdateRequest: update(category),
  Category: object({ id: uuid, ...category, description: nullable(text), ...timestamps }),
  PlanCreateRequest: input(plan, ['name', 'duration_days']),
  PlanUpdateRequest: update(plan),
  Plan: object({ id: uuid, ...plan, price: nullable(money), ...timestamps }),
  ProductCreateRequest: input(product, ['name', 'category_id', 'price']),
  ProductUpdateRequest: update(product),
  Product: object({ id: uuid, ...product, category_name: text, price: money, image_path: nullable(text), ...timestamps }),
  ProductImage: input({ image: { ...text, format: 'binary', description: 'JPEG, PNG atau WebP, maksimal 2 MB.' } }),
  SubscriptionCreateRequest: paymentInput({
    user_id: uuid, plan_id: uuid, start_date: date, status: choices('active'), ...checkout,
    expected_amount: { type: 'number', exclusiveMinimum: 0 }
  }, ['user_id', 'plan_id', 'payment_method']),
  SubscriptionUpdateRequest: update({ start_date: date, end_date: date, status: subscriptionStatus }),
  Subscription: object({
    ...subscription, user_id: uuid, plan_id: uuid, created_by: uuid, ...timestamps,
    price_snapshot: { ...nullable(money), description: 'Harga saat aktivasi dalam rupiah. Dapat kosong pada periode lama.', example: '150000.00' },
    member_code: nullable(text), member_email: email, plan_duration_days: positive, created_by_name: text
  }),
  MemberSubscription: { allOf: [ref('Subscription'), object({
    legacy_payment_amount: { ...nullable(money), description: 'Nominal pembayaran terkonfirmasi jika harga saat aktivasi tidak tercatat.' }
  })] },
  SubscriptionWithPayment: { allOf: [ref('Subscription'), object({ payment: ref('Payment') })] },
  SubscriptionCancellation: object({ id: uuid, deletion: choices('soft') }),
  PaymentCreateRequest: paymentInput({ subscription_id: uuid, ...paymentFields }, ['subscription_id', 'payment_method']),
  PaymentCancelRequest: input({ reason: { ...text, minLength: 1, example: 'Pencatatan ganda' } }),
  DayPassCreateRequest: paymentInput({
    member_id: { ...uuid, description: 'UUID akun member aktif dari GET /members.' }, ...paymentFields
  }, ['member_id', 'payment_method']),
  DayPass: object({
    id: uuid, member_id: uuid,
    day: { ...instant, description: 'Hari akses ditentukan menurut WIB. Driver PostgreSQL mengirim tanggal sebagai timestamp ISO.', example: '2026-12-27T17:00:00.000Z' },
    amount: { ...money, description: 'Tarif tetap yang ditentukan server dalam rupiah.', example: '25000.00' },
    payment_method: paymentMethod,
    transaction_code: { ...text, example: 'DPY/20261228/123456' },
    status: choices('confirmed'), recorded_by: uuid, ...timestamps
  }),
  Payment: object(payment),
  PaymentDetail: object({
    ...payment, member_name: text, member_email: email, plan_name: text, plan_duration_days: positive, recorded_by_name: text
  }),
  CheckInRequest: input({ token_value: { ...string(32, 32), description: 'Nilai QR member, berbeda dari JWT login.' } }),
  ManualCheckInRequest: input({ member_id: { ...uuid, description: 'Gunakan id dari daftar calon check-in manual.' } }),
  AttendanceUpdateRequest: update({ check_in_at: { ...instant, description: 'Waktu UTC berakhiran Z.' }, status: attendance.status }),
  EligibleMember: object({
    id: uuid, member_code: nullable(text), name: text, is_active: bool, membership_status: effectiveStatus,
    plan_name: { ...text, description: 'Nama paket atau Day Pass.' }, end_date: date, checked_in_today: bool,
    can_check_in: { ...bool, description: 'Izin check-in manual saat daftar dimuat. Server memeriksa kembali saat check-in.' }
  }),
  CheckIn: object({
    ...attendance, member: object({ id: uuid, name: text, member_code: nullable(text), email }),
    membership: object({
      plan: text, end_date: date,
      effective_status: { ...effectiveStatus, description: 'Untuk Day Pass, status membership tetap inactive meski check-in manual berhasil.' }
    })
  }),
  Attendance: object({
    ...attendance, updated_by: nullable(uuid), member_name: text, member_email: email,
    member_code: nullable(text), recorded_by_name: text, updated_by_name: nullable(text)
  }),
  AttendanceDeletion: object({ id: uuid, confirmation: text }),
  SaleCreateRequest: paymentInput({
    member_id: nullable(uuid),
    items: { ...array(input({ product_id: uuid, quantity: { ...positive, maximum: 2147483647 } })), minItems: 1 },
    ...checkout, payment_method: { ...paymentMethod, default: 'cash' }
  }, ['items']),
  SaleCancelRequest: input({ reason: string(1, 500) }),
  Sale: object(sale),
  SaleDetail: object({
    ...sale, items: array(object({
      id: uuid, product_id: uuid, product_name_snapshot: text, unit_price: money,
      quantity: positive, subtotal: money, created_at: instant
    }))
  }),
  Revenue: object(revenue),
  SalesReport: object(salesProperties()),
  MembershipReport: object({
    jumlah_member: integer, subscriptions: object({ active: integer, expired: integer, inactive: integer }),
    daftar: array(object(subscription)), catatan: text
  }),
  RevenueEntry: object({
    id: uuid, jenis: source, transaction_code: text, transaction_at: instant, amount: money,
    payment_method: nullable(paymentMethod), member_name: nullable(text), description: text, status: transactionStatus
  }),
  CombinedRevenue: object({
    ...totals, by_sumber: array(object({ sumber: source, ...revenue })),
    pos: object(salesProperties(), Object.keys(revenue)), membership: ref('Revenue'),
    daily: array(object({ date, ...totals, pos: money, membership: money })),
    history: object({ items: array(ref('RevenueEntry')), pagination: ref('Pagination') })
  })
};

function salesProperties() {
  return { ...revenue, jumlah_item_terjual: integer, per_produk: array(object({
    product_name_snapshot: text, quantity_sold: integer, revenue: money
  })) };
}
