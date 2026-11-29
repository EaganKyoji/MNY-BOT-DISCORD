import { readFileSync } from 'node:fs';
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { getSemesterConfig } from '../src/config/settings.js';
import { todaySheetSerial } from '../src/utils/date.js';
import {
  getSpreadsheetInfo,
  appendRow,
  readRange,
  clearAppendedRow,
} from '../src/services/googleSheets.js';

const { GOOGLE_SA_FILE, SPREADSHEET_ID } = process.env;

for (const [name, value] of Object.entries({ GOOGLE_SA_FILE, SPREADSHEET_ID })) {
  if (!value || value.startsWith('ISI_')) {
    console.error(`Variabel ${name} belum diisi di file .env`);
    process.exit(1);
  }
}

// Membentuk "env" yang sama bentuknya dengan env Worker, supaya kode service
// yang diuji di sini identik dengan yang berjalan di Cloudflare.
const env = {
  SPREADSHEET_ID,
  GOOGLE_SERVICE_ACCOUNT_JSON: readFileSync(GOOGLE_SA_FILE, 'utf8'),
};

const { sheetName } = getSemesterConfig();

try {
  console.log('1) Memeriksa akses ke spreadsheet...');
  const info = await getSpreadsheetInfo(env);
  console.log(`   OK. Worksheet yang terlihat: ${info.sheetTitles.join(', ')}`);
  if (!info.sheetTitles.includes(sheetName)) {
    console.error(`   GAGAL: worksheet "${sheetName}" tidak ditemukan.`);
    process.exit(1);
  }

  console.log('2) Menambahkan satu baris tes...');
  const testRow = [todaySheetSerial(), 'TES MNY Bot', 'Tes', 'Tes', 100, 1, 'buah', 'Konsumsi'];
  const result = await appendRow(env, sheetName, testRow);
  console.log(`   Google mengonfirmasi penulisan ke: ${result.updatedRange}`);

  console.log('3) Membaca kembali baris tersebut...');
  const [readBack] = await readRange(env, result.updatedRange);
  console.log(`   Isi: ${JSON.stringify(readBack)}`);
  const match = JSON.stringify(readBack) === JSON.stringify(testRow);
  console.log(match ? '   Cocok dengan yang ditulis.' : '   PERINGATAN: isi tidak sama persis.');

  console.log('');
  console.log(`Buka worksheet "${sheetName}" dan lihat baris ${result.updatedRange}.`);
  console.log('Pastikan: tanggal tampil sebagai tanggal, harga berformat Rp, kategori tidak merah.');
  const rl = readline.createInterface({ input: stdin, output: stdout });
  await rl.question('Tekan Enter untuk menghapus isi baris tes tersebut... ');
  rl.close();

  console.log('4) Menghapus isi baris tes (hanya nilai kolom A:H)...');
  await clearAppendedRow(env, result.updatedRange);
  console.log('   Selesai. Baris kembali kosong.');
} catch (err) {
  console.error(`GAGAL [${err.code || 'ERROR'}]: ${err.message}`);
  process.exit(1);
}