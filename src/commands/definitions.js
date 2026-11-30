import { CATEGORIES, MAX_PRICE, MAX_QUANTITY } from '../config/settings.js';

export const COMMAND_DEFINITIONS = [
  {
    name: 'help',
    description: 'Tampilkan panduan penggunaan MNY Bot',
    type: 1,
  },
  {
    name: 'status',
    description: 'Periksa koneksi Worker dan Google Sheets',
    type: 1,
  },
  {
    name: 'add',
    description: 'Catat transaksi baru ke spreadsheet',
    type: 1,
    options: [
      {
        name: 'item',
        description: 'Nama barang atau transaksi',
        type: 3,
        required: true,
        min_length: 1,
        max_length: 100,
      },
      {
        name: 'price',
        description: 'Harga transaksi (total atau satuan, sesuai semester aktif)',
        type: 4,
        required: true,
        min_value: 1,
        max_value: MAX_PRICE,
      },
      {
        name: 'quantity',
        description: 'Kuantitas',
        type: 10,
        required: true,
        min_value: 0.001,
        max_value: MAX_QUANTITY,
      },
      {
        name: 'category',
        description: 'Kategori (kosongkan agar ditentukan otomatis)',
        type: 3,
        choices: CATEGORIES.map((name) => ({ name, value: name })),
      },
      {
        name: 'unit',
        description: 'Satuan barang (contoh: porsi, botol, liter)',
        type: 3,
        max_length: 20,
      },
      {
        name: 'brand',
        description: 'Merek barang',
        type: 3,
        max_length: 50,
      },
      {
        name: 'vendor',
        description: 'Tempat pembelian',
        type: 3,
        max_length: 50,
      },
    ],
  },
];