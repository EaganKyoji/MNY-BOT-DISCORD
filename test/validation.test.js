import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateTransaction, normalizeText } from '../src/utils/validation.js';

const valid = {
  item: 'Mie_Goreng',
  price: 7500,
  quantity: 1,
  category: 'Konsumsi',
  unit: 'porsi',
  brand: 'Sedaap',
  vendor: 'Warung Depan UPN',
};

test('input valid diterima dan dirapikan', () => {
  const result = validateTransaction(valid);
  assert.equal(result.ok, true);
  assert.equal(result.value.item, 'Mie Goreng');
  assert.equal(result.value.price, 7500);
});

test('field opsional boleh kosong', () => {
  const result = validateTransaction({ item: 'Bensin', price: 25000, quantity: 1, category: 'Transportasi' });
  assert.equal(result.ok, true);
  assert.equal(result.value.brand, '');
  assert.equal(result.value.vendor, '');
  assert.equal(result.value.unit, '');
});

test('normalizeText: underscore, spasi ganda, spasi tepi', () => {
  assert.equal(normalizeText('  Mie___Goreng   Pedas '), 'Mie Goreng Pedas');
  assert.equal(normalizeText(undefined), '');
});

test('harga nol, negatif, atau desimal ditolak', () => {
  for (const price of [0, -5, 1500.5, NaN, undefined, '7500']) {
    assert.equal(validateTransaction({ ...valid, price }).ok, false, `price=${price}`);
  }
});

test('harga di atas batas wajar ditolak', () => {
  assert.equal(validateTransaction({ ...valid, price: 100000001 }).ok, false);
  assert.equal(validateTransaction({ ...valid, price: 100000000 }).ok, true);
});

test('kuantitas nol, negatif, atau bukan angka ditolak; desimal diterima', () => {
  for (const quantity of [0, -1, NaN, Infinity, undefined, '2']) {
    assert.equal(validateTransaction({ ...valid, quantity }).ok, false, `quantity=${quantity}`);
  }
  assert.equal(validateTransaction({ ...valid, quantity: 1.5 }).ok, true);
});

test('kategori di luar daftar ditolak', () => {
  assert.equal(validateTransaction({ ...valid, category: 'Hiburan' }).ok, false);
  assert.equal(validateTransaction({ ...valid, category: undefined }).ok, false);
});

test('item kosong atau terlalu panjang ditolak', () => {
  assert.equal(validateTransaction({ ...valid, item: '   ' }).ok, false);
  assert.equal(validateTransaction({ ...valid, item: 'a'.repeat(101) }).ok, false);
});

test('semua kesalahan dilaporkan sekaligus', () => {
  const result = validateTransaction({ item: '', price: 0, quantity: 0, category: 'X' });
  assert.equal(result.ok, false);
  assert.equal(result.errors.length, 4);
});