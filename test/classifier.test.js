import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../src/utils/classifier.js';

const auto = (tx) => {
  const r = classify({ brand: '', vendor: '', unit: '', ...tx });
  return r.confident ? r.category : null;
};

test('contoh aturan dari spesifikasi diklasifikasikan otomatis', () => {
  assert.equal(auto({ item: 'Pertamax' }), 'Transportasi');
  assert.equal(auto({ item: 'Bensin', vendor: 'Pertamina', unit: 'liter' }), 'Transportasi');
  assert.equal(auto({ item: 'Parkir' }), 'Transportasi');
  assert.equal(auto({ item: 'Nasi Goreng' }), 'Konsumsi');
  assert.equal(auto({ item: 'Mie Goreng', unit: 'porsi' }), 'Konsumsi');
  assert.equal(auto({ item: 'Kabel LAN' }), 'Keperluan Kuliah');
  assert.equal(auto({ item: 'Biaya transfer' }), 'Biaya Admin');
  assert.equal(auto({ item: 'Paket internet' }), 'Paket Data');
  assert.equal(auto({ item: 'Laundry' }), 'Biaya Hidup');
  assert.equal(auto({ item: 'Donasi' }), 'Sedekah');
  assert.equal(auto({ item: 'Biaya kegiatan' }), 'Organisasi/Proker');
});

test('huruf besar dan simbol tidak memengaruhi hasil', () => {
  assert.equal(auto({ item: '  NASI-GORENG!! ' }), 'Konsumsi');
});

test('air mineral tanpa konteks: ragu-ragu (bisa pribadi atau kegiatan)', () => {
  const r = classify({ item: 'Air mineral', brand: '', vendor: '', unit: 'botol' });
  assert.equal(r.confident, false);
  assert.equal(r.category, null);
});

test('makanan untuk panitia: ragu-ragu antara Konsumsi dan Organisasi', () => {
  const r = classify({ item: 'Nasi kotak panitia', brand: '', vendor: '', unit: '' });
  assert.equal(r.confident, false);
  assert.ok(r.candidates.includes('Konsumsi'));
  assert.ok(r.candidates.includes('Organisasi/Proker'));
});

test('konteks organisasi yang kuat mengalahkan nama barang', () => {
  assert.equal(auto({ item: 'Nasi kotak panitia proker' }), 'Organisasi/Proker');
});

test('item tak dikenal: ragu-ragu tanpa saran', () => {
  const r = classify({ item: 'Xyzzy', brand: '', vendor: '', unit: '' });
  assert.equal(r.confident, false);
  assert.deepEqual(r.candidates, []);
});

test('kata kunci dicocokkan sebagai kata utuh, bukan potongan kata', () => {
  assert.equal(auto({ item: 'Esensial' }), null);
  assert.equal(auto({ item: 'Minuman Es' }), 'Konsumsi');
});