import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import worker from '../src/index.js';
import { runSafely } from '../src/utils/background.js';

// ---- Lingkungan tiruan: kunci Discord, service account Google, KV, dan jaringan ----
const discordKeys = generateKeyPairSync('ed25519');
const spki = discordKeys.publicKey.export({ type: 'spki', format: 'der' });
const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
const serviceAccount = {
  client_email: 'bot@proyek.iam.gserviceaccount.com',
  private_key: rsa.privateKey.export({ type: 'pkcs8', format: 'pem' }),
};

let kvData;
let env;
let calls;
let googleStatus;
let logs;

const originalFetch = globalThis.fetch;
const originalConsoleError = console.error;

beforeEach(() => {
  kvData = new Map();
  googleStatus = 200;
  calls = [];
  logs = [];
  console.error = (...args) => logs.push(args.join(' '));
  env = {
    DISCORD_PUBLIC_KEY: spki.subarray(spki.length - 32).toString('hex'),
    SPREADSHEET_ID: 'SHEET',
    GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify(serviceAccount),
    ALLOWED_USER_ID: '1111',
    ALLOWED_GUILD_ID: '2222',
    PENDING: {
      async put(key, value) { kvData.set(key, value); },
      async get(key) { const v = kvData.get(key); return v ? JSON.parse(v) : null; },
      async delete(key) { kvData.delete(key); },
    },
  };
  globalThis.fetch = async (url, init = {}) => {
    url = String(url);
    calls.push({ url, init });
    if (url.includes('oauth2')) return new Response(JSON.stringify({ access_token: 't', expires_in: 3600 }));
    if (url.includes(':append')) {
      if (googleStatus !== 200) return new Response(JSON.stringify({ error: { message: 'ditolak' } }), { status: googleStatus });
      return new Response(JSON.stringify({ updates: { updatedRange: "'Semester 5'!A171:H171", updatedRows: 1, updatedCells: 8 } }));
    }
    if (url.includes('fields=properties.title')) {
      return new Response(JSON.stringify({ properties: { title: 'X' }, sheets: [{ properties: { title: 'Semester 5' } }] }));
    }
    return new Response('{}');
  };
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  console.error = originalConsoleError;
});

// ---- Pembantu ----
async function send(payload, { timestamp, tamper = false } = {}) {
  const body = JSON.stringify(payload);
  const ts = timestamp ?? String(Math.floor(Date.now() / 1000));
  let signature = sign(null, Buffer.from(ts + body), discordKeys.privateKey).toString('hex');
  if (tamper) signature = (signature[0] === 'a' ? 'b' : 'a') + signature.slice(1);
  const pending = [];
  const ctx = { waitUntil: (p) => pending.push(p) };
  const request = new Request('https://bot.example/', {
    method: 'POST',
    headers: { 'X-Signature-Ed25519': signature, 'X-Signature-Timestamp': ts },
    body,
  });
  const response = await worker.fetch(request, env, ctx);
  await Promise.all(pending);
  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* bukan JSON */ }
  return { status: response.status, json };
}

const base = { application_id: 'APP', token: 'TOK', guild_id: '2222', member: { user: { id: '1111' } } };
const slash = (name, options = {}) => ({
  ...base,
  type: 2,
  data: { name, options: Object.entries(options).map(([n, value]) => ({ name: n, value })) },
});
const click = (customId, overrides = {}) => ({ ...base, ...overrides, type: 3, data: { custom_id: customId } });
const appended = () => calls.filter((c) => c.url.includes(':append')).map((c) => JSON.parse(c.init.body).values[0]);
const lastEdit = () => JSON.parse(calls.filter((c) => c.url.includes('discord.com/api')).at(-1).init.body);

// ---- Keamanan ----
test('signature salah, hilang, atau kedaluwarsa ditolak', async () => {
  assert.equal((await send({ type: 1 }, { tamper: true })).status, 401);
  assert.equal((await send({ type: 1 }, { timestamp: '1700000000' })).status, 401);

  const noHeaders = await worker.fetch(new Request('https://bot.example/', { method: 'POST', body: '{}' }), env, { waitUntil() {} });
  assert.equal(noHeaders.status, 401);
});

test('PING dibalas PONG', async () => {
  assert.deepEqual((await send({ type: 1 })).json, { type: 1 });
});

test('user atau server lain ditolak tanpa menyentuh Google', async () => {
  for (const who of [
    { member: { user: { id: '9999' } } },
    { guild_id: '8888' },
    { guild_id: undefined, member: undefined, user: { id: '1111' } },
  ]) {
    calls = [];
    const r = await send({ ...slash('add', { item: 'Bensin', price: 1000, quantity: 1 }), ...who });
    assert.ok(r.json.data.content.includes('Kamu gaada izin buat pakai bot ini.'));
    assert.equal(calls.length, 0);
  }
});

test('konfigurasi izin hilang: semua command ditolak (gagal tertutup)', async () => {
  delete env.ALLOWED_GUILD_ID;
  const r = await send(slash('help'));
  assert.ok(r.json.data.content.includes('Konfigurasi izin'));
});

test('klik tombol oleh orang lain ditolak', async () => {
  const r = await send(click('cat:abc:1', { member: { user: { id: '9' } } }));
  assert.ok(r.json.data.content.includes('Kamu gaada izin buat pakai bot ini.'));
  assert.equal(calls.length, 0);
});

// ---- /add: jalur normal ----
test('/add otomatis: baris benar, tanggal terisi, hanya kolom A:H', async () => {
  const r = await send(slash('add', { item: 'Pertamax', price: 25000, quantity: 1, unit: 'liter' }));
  assert.deepEqual(r.json, { type: 5, data: { flags: 64 } });

  const [row] = appended();
  assert.equal(row.length, 8);
  assert.ok(Number.isInteger(row[0]) && row[0] > 46000, `tanggal harus nomor seri, dapat: ${row[0]}`);
  assert.deepEqual(row.slice(1), ['Pertamax', '', '', 25000, 1, 'liter', 'Transportasi']);

  const appendUrl = calls.find((c) => c.url.includes(':append')).url;
  assert.ok(appendUrl.includes('valueInputOption=RAW'));
  assert.ok(lastEdit().content.includes('BERHASIL') && lastEdit().content.includes('(otomatis)'));
});

test('/add manual menimpa klasifikasi otomatis', async () => {
  await send(slash('add', { item: 'Nasi Goreng', price: 15000, quantity: 1, category: 'Biaya Hidup' }));
  assert.equal(appended()[0][7], 'Biaya Hidup');
  assert.ok(lastEdit().content.includes('(manual)'));
});

// ---- /add: kategori ragu-ragu dan tombol ----
test('ragu-ragu: tombol tampil, klik menulis sekali, klik ulang tidak menulis ganda', async () => {
  await send(slash('add', { item: 'Air mineral', price: 5000, quantity: 1, unit: 'botol' }));
  assert.equal(appended().length, 0);
  const buttons = lastEdit().components.flatMap((row) => row.components);
  assert.equal(buttons.length, 9);

  calls = [];
  const konsumsi = buttons.find((b) => b.label === 'Konsumsi');
  const first = await send(click(konsumsi.custom_id));
  assert.equal(first.json.type, 7);
  assert.equal(appended().length, 1);
  assert.equal(appended()[0][7], 'Konsumsi');
  assert.ok(lastEdit().content.includes('(dipilih)'));

  calls = [];
  await send(click(konsumsi.custom_id));
  assert.equal(appended().length, 0);
  assert.ok(lastEdit().content.includes('kedaluwarsa'));
});

test('tombol Batal tidak menulis apa pun', async () => {
  await send(slash('add', { item: 'Air mineral', price: 5000, quantity: 1 }));
  const batal = lastEdit().components.flatMap((r) => r.components).find((b) => b.label === 'Batal');
  calls = [];
  await send(click(batal.custom_id));
  assert.equal(appended().length, 0);
  assert.ok(lastEdit().content.includes('dibatalkan'));
});

test('Discord menolak tombol: pesan cadangan teks tetap terkirim', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('discord.com/api') && JSON.parse(init.body).components?.length) {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify({ message: 'Invalid Form Body' }), { status: 400 });
    }
    return realFetch(url, init);
  };
  await send(slash('add', { item: 'Air mineral', price: 5000, quantity: 1 }));
  assert.ok(lastEdit().content.includes('Tombol tidak dapat ditampilkan'));
  assert.ok(logs.some((l) => l.includes('HTTP 400')));
});

// ---- /add: input tidak valid dan kegagalan ----
test('input tidak valid tidak menyentuh Google', async () => {
  const r = await send(slash('add', { item: 'x', price: 0, quantity: 1 }));
  assert.equal(r.json.type, 4);
  assert.ok(r.json.data.content.includes('INPUT TIDAK VALID'));
  assert.equal(calls.length, 0);
});

test('Google menolak: pesan gagal, bukan sukses, dan log tanpa detail transaksi', async () => {
  googleStatus = 403;
  await send(slash('add', { item: 'BarangRahasia123', price: 77777, quantity: 1, category: 'Konsumsi' }));
  const content = lastEdit().content;
  assert.ok(content.includes('GAGAL') && !content.includes('BERHASIL'));
  assert.ok(content.includes('belum dikonfirmasi'));
  assert.ok(!logs.join('\n').includes('BarangRahasia123'));
  assert.ok(!logs.join('\n').includes('77777'));
});

test('KV belum terpasang: pesan gagal yang jelas', async () => {
  delete env.PENDING;
  await send(slash('add', { item: 'Air mineral', price: 5000, quantity: 1 }));
  assert.ok(lastEdit().content.includes('Konfigurasi bot belum lengkap'));
});

// ---- Jaring pengaman latar belakang ----
test('error tak terduga di latar belakang: pesan tidak menggantung', async () => {
  await runSafely(base, async () => { throw new Error('boom'); });
  assert.ok(lastEdit().content.includes('GAGAL'));
  assert.ok(logs.some((l) => l.includes('boom')));
});

test('pekerjaan terlalu lama: pesan batas waktu muncul', async () => {
  await runSafely(base, () => new Promise(() => {}), { timeoutMs: 30 });
  assert.ok(lastEdit().content.includes('TERLALU LAMA'));
});

// ---- /status dan /help ----
test('/status melaporkan semua komponen', async () => {
  await send(slash('status'));
  const content = lastEdit().content;
  assert.equal((content.match(/\u2705/g) || []).length, 6);
  assert.ok(!content.includes('\u274C'));
});

test('/status melaporkan Google tidak bisa diakses', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) =>
    String(url).includes('fields=properties.title')
      ? new Response(JSON.stringify({ error: { message: 'x' } }), { status: 403 })
      : realFetch(url, init);
  await send(slash('status'));
  assert.ok(lastEdit().content.includes('belum punya akses'));
});

test('/help muat dalam batas 2000 karakter dan command tak dikenal ditolak', async () => {
  const help = await send(slash('help'));
  assert.ok(help.json.data.content.length < 2000);
  const unknown = await send(slash('zzz'));
  assert.ok(unknown.json.data.content.includes('tidak dikenali'));
});