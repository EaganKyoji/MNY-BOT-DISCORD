import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeTotal, buildTransactionRow } from '../src/utils/mapping.js';
import { formatRupiah, formatNumber } from '../src/utils/format.js';
import { formatSerialDate } from '../src/utils/date.js';

const tx = {
  item: 'Mie Goreng',
  brand: 'Sedaap',
  vendor: 'Warung Depan UPN',
  price: 15000,
  quantity: 3,
  unit: 'porsi',
  category: 'Konsumsi',
};

test('mode total: harga tidak dikali kuantitas (aturan Semester 5)', () => {
  assert.equal(computeTotal('total', 15000, 3), 15000);
});

test('mode unit: total = harga x kuantitas (aturan Semester 6+)', () => {
  assert.equal(computeTotal('unit', 5000, 3), 15000);
  assert.equal(computeTotal('unit', 3000, 0.333), 999);
});

test('mode tidak dikenal menghasilkan error', () => {
  assert.throws(() => computeTotal('lainnya', 1, 1));
});

test('urutan kolom A sampai H benar (Semester 5)', () => {
  const { total, row } = buildTransactionRow(tx, { priceMode: 'total' }, 46364);
  assert.equal(total, 15000);
  assert.deepEqual(row, [46364, 'Mie Goreng', 'Sedaap', 'Warung Depan UPN', 15000, 3, 'porsi', 'Konsumsi']);
  assert.equal(row.length, 8);
});

test('mode unit menyimpan Harga = total dan Kuantitas apa adanya', () => {
  const { row } = buildTransactionRow({ ...tx, price: 5000 }, { priceMode: 'unit' }, 46364);
  assert.equal(row[4], 15000);
  assert.equal(row[5], 3);
});

test('formatRupiah dan formatNumber', () => {
  assert.equal(formatRupiah(7500), 'Rp7.500');
  assert.equal(formatRupiah(1234567), 'Rp1.234.567');
  assert.equal(formatRupiah(200), 'Rp200');
  assert.equal(formatNumber(1.5), '1,5');
  assert.equal(formatNumber(3), '3');
});

test('formatSerialDate: nomor seri 46235 = 1 Agustus 2026', () => {
  assert.equal(formatSerialDate(46235), '1 Agustus 2026');
});