// Each topic has example questions and a reviewed answer. Build the small TF-IDF
// index once per process so support questions also work without an external service.
const topics = [
  ['check in qr|checkin|checkin manual|berapa kali checkin per hari|scan barcode kartu digital|qr gagal dipindai|masuk gym|kode qr',
    'Buka Beranda, lalu ketuk QR pada kartu digital untuk memperbesarnya. Tunjukkan ke petugas untuk dipindai. Kalau QR tidak terbaca, minta petugas melakukan check-in manual. Check-in hanya sekali per hari menurut waktu WIB.'],
  ['kehadiran|absensi|kalender presensi|riwayat kunjungan|riwayat checkin|berapa kali datang',
    'Buka Kehadiran untuk melihat kalender dan daftar check-in. Untuk langsung ke daftar, pilih Profil → Riwayat kehadiran. Jika ada catatan yang keliru, beri tahu petugas tanggal dan jam kedatanganmu.'],
  ['membership|masa aktif|masa berlaku|paket saya|kapan habis|berakhir|kedaluwarsa|expired|status langganan|sisa membership',
    'Buka Membership untuk melihat nama paket, tanggal mulai, tanggal berakhir, harga, dan status tiap periode.', 'plan'],
  ['perpanjang|perpanjangan membership|aktivasi|bayar|bayar membership|pembayaran qris|beli paket|renew|harga paket|harga membership|biaya daftar',
    'Hubungi admin gym untuk memilih paket dan membayar tunai atau melalui QRIS. Setelah pembayaran dikonfirmasi, cek tanggal mulai dan status di Membership. Ayo AI tersedia selama periode aktif yang sudah dibayar.'],
  ['ubah profil|ganti nama|edit nomor telepon|salin id member|kode member',
    'Masuk ke Profil → Ubah profil untuk memperbarui nama atau nomor telepon, lalu pilih Simpan Perubahan. Ketuk ID Member di Profil jika ingin menyalin kodenya.'],
  ['lupa password|reset kata sandi|ganti password|login gagal|kode otp',
    'Di halaman masuk, pilih Lupa kata sandi, masukkan email terdaftar, lalu gunakan kode dari email untuk membuat kata sandi baru. Jangan bagikan kode atau kata sandi di chat.'],
  ['keluar akun|logout|log out', 'Buka Profil → Keluar dari akun, lalu konfirmasi dengan tombol Keluar.'],
  ['jam buka|jam tutup|alamat gym|lokasi|jadwal kelas|personal trainer|kontak resepsionis|fasilitas gym',
    'Aku belum punya informasi resmi tentang jam operasional, fasilitas, atau jadwal kelas. Tanyakan langsung ke resepsionis gym agar informasinya tepat.'],
  ['gym|apa itu gym', 'Gym adalah tempat untuk berlatih kekuatan, daya tahan, dan kebugaran. Di AyoFitness, kamu bisa menyiapkan kartu QR sebelum datang. Mau contoh latihan pemula atau cara check-in?'],
  ['pemula|mulai gym|latihan pertama|baru ngegym|full body|program latihan|workout pemula',
    'Untuk sesi pertama, coba latihan seluruh tubuh.\n\n1. Jalan santai untuk pemanasan.\n2. Coba squat ke bangku, push-up di dinding, lalu seated row dengan beban ringan.\n3. Mulai dengan satu set tiap gerakan dan istirahat sesuai kebutuhan.\n\nMinta pelatih mengecek gerakan dan setelan alat. Mau contoh jadwal mingguan atau penjelasan set dan repetisi?'],
  ['2 hari|jadwal latihan 2 hari|dua kali seminggu',
    'Contoh dua sesi seluruh tubuh dalam seminggu\n\nSenin — squat ke bangku, wall push-up, dan seated row.\nKamis — squat ke bangku, wall push-up, dan lat pulldown ringan.\n\nMulai dengan pemanasan dan minta pelatih memeriksa teknikmu.'],
  ['jadwal latihan|jadwal mingguan|berapa kali seminggu|3 hari|jadwal gym',
    'Contoh jadwal pemula untuk tiga hari berbeda\n\nSenin — squat ke bangku, wall push-up, seated row.\nRabu — jalan santai atau sepeda statis.\nJumat — ulangi latihan Senin dengan fokus pada teknik.\n\nJika hanya punya dua hari, pilih dua sesi seluruh tubuh dengan hari jeda di antaranya.'],
  ['pemanasan|warming up|warm up|stretching|sebelum olahraga',
    'Mulai dengan jalan santai atau kayuhan ringan. Lalu coba gerakan yang akan dilatih tanpa beban atau dengan beban ringan. Misalnya, sebelum latihan kaki lakukan beberapa squat ke bangku dengan perlahan.'],
  ['set|repetisi|reps|berapa set|berapa kali pengulangan|beban progresif|progressive overload',
    'Repetisi berarti satu kali gerakan. Satu set adalah rangkaian repetisi sebelum beristirahat. Misalnya, 2 × 8 berarti lakukan 8 kali, istirahat, lalu ulangi 8 kali. Pilih beban yang bisa kamu kendalikan dan utamakan teknik.'],
  ['kardio|cardio|treadmill|sepeda statis|lari|daya tahan',
    'Untuk mencoba kardio, pilih jalan di treadmill atau sepeda statis. Mulai pelan dengan tempo yang nyaman untuk mengobrol. Turunkan tempo menjelang akhir. Minta petugas menunjukkan kontrol berhenti sebelum memakai alat baru.'],
  ['otot kaki|leg day|squat|glutes|paha',
    'Coba squat ke bangku. Berdiri di depan bangku yang stabil, dorong pinggul ke belakang, lalu tekuk lutut perlahan hingga menyentuh bangku. Berdiri kembali dengan terkendali. Pelajari gerakan tanpa beban dulu.'],
  ['latihan dada|push up|pushup|bahu|tricep|push day',
    'Coba wall push-up. Letakkan telapak tangan di dinding setinggi dada. Jaga tubuh lurus, tekuk siku perlahan untuk mendekat ke dinding, lalu dorong kembali. Sesuaikan jarak kaki agar gerakan tetap terkendali.'],
  ['latihan punggung|pull day|seated row|bicep|lat pulldown',
    'Untuk latihan tarik, coba seated row dengan beban ringan. Duduk tegak, tarik pegangan ke arah badan tanpa mengayun, lalu kembalikan perlahan. Minta pelatih memeriksa posisi duduk dan jangkauan gerak.'],
  ['otot perut|core|plank|abs',
    'Coba plank berdiri dengan tangan bertumpu pada dinding. Mundurkan kaki sedikit, jaga bahu hingga pinggul tetap sejajar, dan bernapas normal. Berhenti sebelum posisi tubuh mulai berubah.'],
  ['tanpa alat|di rumah|bodyweight',
    'Untuk latihan tanpa alat gym, coba jalan di tempat, squat ke kursi stabil, dan push-up di dinding. Lakukan satu putaran ringan, lalu evaluasi apakah teknikmu masih nyaman sebelum mengulang.'],
  ['massa otot|bulking|membentuk otot|menambah otot|hipertrofi',
    'Mulai dari latihan dorong, tarik, dan kaki yang bisa dilakukan konsisten. Catat beban, set, serta repetisi. Setelah teknik stabil, tambah satu repetisi atau sedikit beban secara bertahap. Sisihkan waktu untuk pemulihan.'],
  ['istirahat|recovery|rest day|pendinginan',
    'Saat jeda antarset, tunggu sampai kamu siap mengulang gerakan dengan teknik yang baik. Pada hari tanpa latihan beban, pilih istirahat atau aktivitas ringan seperti berjalan santai.'],
  ['etika gym|perlengkapan|bawa apa|menggunakan alat',
    'Bawa handuk, air minum, dan sepatu olahraga. Tanyakan cara mengatur alat kepada pelatih, bersihkan alat setelah dipakai, dan kembalikan beban ke tempatnya.'],
  ['aplikasi|website|fitur web|bantuan|ayofitness|ayo ai|siapa kamu',
    'Di Beranda kamu bisa membuka kartu QR. Membership berisi status paket, Kehadiran menampilkan kalender check-in, dan Profil berisi pengaturan akun. Aku juga bisa membantu menyusun contoh latihan pemula.']
];

const filler = new Set('aku saya kamu apa apakah cara bagaimana gimana mau tolong dong bisa untuk di ke dan itu ya yang tentang buat buatkan jelaskan lihat cek nya hari ini kalau'.split(' '));
function terms(text) {
  return [...new Set(text.toLowerCase().replace(/check[\s-]+in/g, 'checkin').replace(/\bdua\b/g, '2').replace(/\btiga\b/g, '3')
    .replace(/\b(\d+) hari\b/g, '$1hari')
    .split(/[^a-z0-9]+/).filter(word => word && !filler.has(word)))];
}
const examples = topics.flatMap(([questions, reply, type]) =>
  questions.split('|').map(q => ({ words: terms(q), reply, type })));
const frequency = new Map();
for (const { words } of examples) {
  for (const word of words) frequency.set(word, (frequency.get(word) || 0) + 1);
}
function vector(words) {
  const weights = words.map(word => Math.log((examples.length + 1) / (1 + (frequency.get(word) || 0))) + 1);
  const norm = Math.hypot(...weights);
  return new Map(words.map((word, i) => [word, weights[i] / norm]));
}
for (const item of examples) item.vector = vector(item.words);

export const appGuide = topics.slice(0, 8).map(([, answer]) => answer).join('\n');

export function localAnswer(message, membership) {
  if (/^(hai|hi|halo|hallo|pagi|siang|malam|hello)[!. ]*$/i.test(message)) {
    return 'Halo! Aku Ayo AI. Mau mulai dari latihan pemula, cek masa aktif paket, atau cara check-in?';
  }
  if (/^(makasih|terima kasih|thanks)[!. ]*$/i.test(message)) return 'Sama-sama! Selamat berlatih.';
  const input = vector(terms(message));
  let best;
  let score = 0.32;
  for (const item of examples) {
    let similarity = 0;
    for (const [word, weight] of item.vector) similarity += weight * (input.get(word) || 0);
    if (similarity > score) {
      best = item;
      score = similarity;
    }
  }
  if (best?.type === 'plan') {
    const end = new Date(membership.end_date + 'T00:00:00Z').toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' });
    return 'Membership kamu (' + membership.plan_name + ') aktif hingga ' + end + ' (WIB). ' + best.reply;
  }
  return best?.reply || 'Aku bisa membantu seputar gym dan AyoFitness. Coba tanyakan “Bagaimana latihan untuk pemula?”, “Bagaimana cara check-in?” atau “Kapan membership saya berakhir?”';
}
