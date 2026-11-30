import { ephemeralMessage } from '../utils/response.js';
import { getSemesterConfig } from '../config/settings.js';

export function handleHelp(interaction, env, ctx) {
  const { semester, priceMode } = getSemesterConfig();

  const priceRule =
    priceMode === 'total'
      ? 'Harga yang kamu isi adalah TOTAL transaksi dan tidak dikali kuantitas.'
      : 'Harga yang kamu isi adalah harga SATUAN. Total = harga x kuantitas.';

  const text = [
    '**MNY Bot - Panduan**',
    '',
    '**Command**',
    '`/add` : mencatat transaksi ke spreadsheet.',
    '`/status` : memeriksa koneksi Worker dan Google Sheets.',
    '`/help` : menampilkan panduan ini.',
    '',
    '**Parameter /add**',
    '`item` (wajib) : nama barang atau transaksi.',
    '`price` (wajib) : harga, bilangan bulat.',
    '`quantity` (wajib) : kuantitas, boleh desimal.',
    '`category` (opsional) : Kosongkan nanti bot yang tentukan: kalau ragu bot akan bertanya.',
    '`unit`, `brand`, `vendor` (opsional) : satuan, merek, tempat beli.',
    '',
    `**Aturan harga (Semester ${semester})**`,
    priceRule,
    '',
    '**Contoh**',
    '`/add item:Mie Goreng price:7500 quantity:1 category:Konsumsi unit:porsi brand:Sedaap vendor:Warung Depan UPN`',
    '',
    '**Kategori**',
    'Transportasi : bensin, parkir, ongkos.',
    'Konsumsi : makanan dan minuman.',
    'Keperluan Kuliah : buku, alat tulis, print.',
    'Organisasi/Proker : biaya kegiatan dan proker.',
    'Biaya Admin : biaya transfer, biaya administrasi.',
    'Paket Data : paket internet, kuota.',
    'Biaya Hidup : laundry, kebutuhan pribadi.',
    'Sedekah : donasi, sedekah.',
  ].join('\n');

  return ephemeralMessage(text);
}