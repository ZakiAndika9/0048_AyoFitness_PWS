import 'dotenv/config';
import { aiAvailable, generateGemini } from '../src/services/chatService.js';

if (!aiAvailable()) {
  console.error('GEMINI_API_KEY belum diisi. Ayo AI menggunakan panduan lokal.');
  process.exitCode = 1;
} else {
  try {
    const answer = await generateGemini('Apa fungsi menu Kehadiran di AyoFitness? Jawab satu kalimat.');
    if (!answer) throw new Error();
    console.log('Gemini berhasil menjawab pertanyaan uji Ayo AI.');
  } catch (error) {
    const status = error.status || error.cause?.code || error.name;
    console.error('Gemini belum dapat menjawab (' + status + '). Periksa koneksi, model, kunci API, dan kuota.');
    process.exitCode = 1;
  }
}
