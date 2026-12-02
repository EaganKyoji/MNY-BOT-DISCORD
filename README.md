# MNY Bot

Bot Discord untuk mencatat transaksi keuangan pribadi ke Google Sheets lewat slash command.
Berjalan di Cloudflare Workers, tanpa server yang perlu dinyalakan.

## Alur

Discord -> Cloudflare Worker (validasi signature, izin, input, klasifikasi, pemetaan kolom) -> Google Sheets API.

## Command

- `/add` : catat transaksi (`item`, `price`, `quantity` wajib; `category`, `unit`, `brand`, `vendor` opsional).
  Jika `category` kosong, bot menentukannya otomatis; jika ragu, bot menampilkan tombol pilihan.
- `/status` : periksa Worker, konfigurasi, KV, dan akses Google Sheets.
- `/help` : panduan penggunaan.

## Aturan penting

- Semester 5: `price` adalah TOTAL transaksi (tidak dikali kuantitas). Aturan per semester ada di `src/config/settings.js`.
- Bot hanya menulis kolom A:H. Kolom Outlier dan rumus statistik tidak disentuh.
- Pesan "berhasil" hanya muncul setelah Google Sheets mengonfirmasi penulisan.

## Struktur

- `src/index.js` : pintu masuk, validasi signature, router, pemeriksaan akses.
- `src/commands/` : `add`, `status`, `help`, dan definisi command.
- `src/services/` : Google Sheets, Discord, penyimpanan sementara (KV).
- `src/utils/` : validasi, klasifikasi, pemetaan, tanggal, format, jaring pengaman.
- `test/` : tes unit dan tes integrasi (`npm test`, tanpa internet).

## Rahasia (Cloudflare Secrets)

`DISCORD_PUBLIC_KEY`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `ALLOWED_USER_ID`, `ALLOWED_GUILD_ID`.
Diatur dengan `npx wrangler secret put NAMA`. `SPREADSHEET_ID` ada di `wrangler.toml`.
KV namespace `PENDING` dipakai untuk pilihan kategori yang menunggu konfirmasi.

## Perintah

- `npm test` : jalankan semua tes.
- `npm run deploy` : deploy Worker.
- `npm run register` : daftarkan slash command (perlu `.env`).
- `npm run test:sheets` : uji tulis-baca ke spreadsheet asli (perlu `.env`).
- `npx wrangler tail` : lihat log Worker langsung.

## Keamanan

- Semua request Discord diverifikasi (Ed25519) dan ditolak jika lebih dari 5 menit.
- Hanya satu user dan satu server yang diizinkan; tanpa konfigurasi izin, semua command ditolak.
- Service account hanya diberi akses Editor ke satu spreadsheet.
- Log tidak memuat detail transaksi.
- Setelah menambah transaksi sungguhan, periksa bahwa rumus statistik di sheet tetap benar.