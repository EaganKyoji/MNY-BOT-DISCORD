import { deferredEphemeral } from '../utils/response.js';
import { getSemesterConfig } from '../config/settings.js';
import { getSpreadsheetInfo } from '../services/googleSheets.js';
import { editOriginalResponse } from '../services/discord.js';
import { runSafely } from '../utils/background.js';

const OK = '\u2705';
const FAIL = '\u274C';

// Penjelasan singkat per kode error. Tidak pernah memuat credential.
const ERROR_HINTS = {
  CONFIG: 'konfigurasi Google belum lengkap atau tidak valid',
  AUTH: 'autentikasi service account gagal',
  FORBIDDEN: 'service account belum punya akses ke spreadsheet',
  NOT_FOUND: 'spreadsheet tidak ditemukan (cek SPREADSHEET_ID)',
  RATE_LIMIT: 'terlalu banyak request ke Google, coba lagi nanti',
  NETWORK: 'Google Sheets API tidak dapat dihubungi',
};

const FAILED_MESSAGES = {
  failure:`${FAIL} **MNY Bot - Status**\n\nPemeriksaan status gagal karena kesalahan tak terduga.`,
  timeout: `${FAIL} **MNY Bot - Status**\n\nPemeriksaan status terlalu lama. Coba lagi sebentar lagi.`,
}

async function checkStatus(interaction, env){
  const lines = ['**MNY Bot - Status**', ''];

  lines.push(`${OK} Worker: aktif`);

  const configReady = Boolean(
    env.DISCORD_PUBLIC_KEY && env.SPREADSHEET_ID && env.GOOGLE_SERVICE_ACCOUNT_JSON && env.ALLOWED_USER_ID && env.ALLOWED_GUILD_ID,
  );

  lines.push(`${configReady ? OK : FAIL} Konfigurasi: ${configReady ? 'lengkap' : 'belum lengkap'}`);
  lines.push(`${env.PENDING ? OK : FAIL} Penyimpanan pilihan kategori (KV): ${env.PENDING ? 'terpasang' : 'belum terpasang'}`);

  if(!configReady){
    await editOriginalResponse(interaction, lines.join('\n'), []);
    return;
  }

  try{
    const { sheetTitles } = await getSpreadsheetInfo(env);
    lines.push(`${OK} Google Sheets API: dapat diakses`);
    lines.push(`${OK} Spreadsheet: ditemukan`);

    const { semester, sheetName } = getSemesterConfig();
    const sheetFound = sheetTitles.includes(sheetName);
    lines.push(`${sheetFound ? OK : FAIL} Worksheet Semester ${semester}: ${sheetFound ? 'ditemukan' : 'TIDAK ditemukan'}`);
  } catch (err) {
    const hint = ERROR_HINTS[err.code] || 'terjadi kesalahan tak terduga';
    lines.push(`${FAIL} Google Sheets: gagal (${hint})`);
  }

  await editOriginalResponse(interaction, lines.join('\n'), []);
}

export async function handleStatus(interaction, env, ctx) {
  ctx.waitUntil(runSafely(interaction, ()=> checkStatus(interaction, env), {messages: FAILED_MESSAGES}));
  return deferredEphemeral();
}