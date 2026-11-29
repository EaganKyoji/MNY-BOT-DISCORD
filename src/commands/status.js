import { ephemeralMessage } from '../utils/response.js';
import { getSemesterConfig } from '../config/settings.js';
import { getSpreadsheetInfo } from '../services/googleSheets.js';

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

export async function handleStatus(interaction, env, ctx) {
  const lines = ['**MNY Bot - Status**', ''];

  lines.push(`${OK} Worker: aktif`);

  const configReady = Boolean(
    env.DISCORD_PUBLIC_KEY && env.SPREADSHEET_ID && env.GOOGLE_SERVICE_ACCOUNT_JSON,
  );
  lines.push(`${configReady ? OK : FAIL} Konfigurasi: ${configReady ? 'lengkap' : 'belum lengkap'}`);

  if (!configReady) {
    return ephemeralMessage(lines.join('\n'));
  }

  try {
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

  return ephemeralMessage(lines.join('\n'));
}