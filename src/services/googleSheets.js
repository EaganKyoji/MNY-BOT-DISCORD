import { TRANSACTION_COLUMNS } from '../config/settings.js';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

// Error khusus agar pemanggil bisa membedakan penyebab kegagalan
// tanpa membocorkan detail rahasia.
export class SheetsError extends Error {
  constructor(code, message, status) {
    super(message);
    this.name = 'SheetsError';
    this.code = code;
    this.status = status;
  }
}

// Cache access token selama Worker/isolate yang sama masih hidup.
let cachedToken = null;

function base64UrlEncode(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem) {
  const base64 = pem
    .replace('-----BEGIN PRIVATE KEY-----', '')
    .replace('-----END PRIVATE KEY-----', '')
    .replace(/\s+/g, '');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

function readServiceAccount(env) {
  if (!env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    throw new SheetsError('CONFIG', 'GOOGLE_SERVICE_ACCOUNT_JSON belum diatur.');
  }
  if (!env.SPREADSHEET_ID) {
    throw new SheetsError('CONFIG', 'SPREADSHEET_ID belum diatur.');
  }
  let account;
  try {
    account = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON);
  } catch {
    throw new SheetsError('CONFIG', 'GOOGLE_SERVICE_ACCOUNT_JSON bukan JSON yang valid.');
  }
  if (!account.client_email || !account.private_key) {
    throw new SheetsError('CONFIG', 'Service account tidak memiliki client_email/private_key.');
  }
  return account;
}

// Membuat JWT yang ditandatangani RS256 memakai private key service account.
async function createSignedJwt(account) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claims = {
    iss: account.client_email,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  };
  const unsigned = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(claims))}`;

  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(account.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsigned),
  );
  return `${unsigned}.${base64UrlEncode(signature)}`;
}

async function getAccessToken(env) {
  const nowMs = Date.now();
  if (cachedToken && cachedToken.expiresAt - 60000 > nowMs) {
    return cachedToken.token;
  }

  const account = readServiceAccount(env);
  let assertion;
  try {
    assertion = await createSignedJwt(account);
  } catch {
    throw new SheetsError('CONFIG', 'Private key service account tidak dapat dibaca.');
  }

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!res.ok) {
    throw new SheetsError('AUTH', 'Gagal mendapatkan access token Google.', res.status);
  }

  const data = await res.json();
  cachedToken = { token: data.access_token, expiresAt: nowMs + data.expires_in * 1000 };
  return cachedToken.token;
}

function errorCodeFromStatus(status) {
  if (status === 401 || status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 429) return 'RATE_LIMIT';
  return 'API';
}

// Pembungkus fetch ke Google Sheets API untuk satu spreadsheet.
async function sheetsRequest(env, path, init = {}) {
  const token = await getAccessToken(env);
  let res;
  try {
    res = await fetch(`${SHEETS_API}/${env.SPREADSHEET_ID}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
  } catch {
    throw new SheetsError('NETWORK', 'Tidak dapat menghubungi Google Sheets API.');
  }

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body.error && body.error.message) detail = body.error.message;
    } catch {
      // body bukan JSON, pakai detail default
    }
    throw new SheetsError(errorCodeFromStatus(res.status), detail, res.status);
  }
  return res.json();
}

function encodeRange(a1Range) {
  return encodeURIComponent(a1Range);
}

// Mengambil judul spreadsheet dan daftar nama worksheet (tanpa membaca data).
export async function getSpreadsheetInfo(env) {
  const data = await sheetsRequest(env, '?fields=properties.title,sheets.properties.title');
  return {
    title: data.properties.title,
    sheetTitles: (data.sheets || []).map((s) => s.properties.title),
  };
}

// Menambahkan SATU baris (kolom A:H) ke baris kosong berikutnya pada worksheet.
// Mengembalikan range yang ditulis hanya jika Google mengonfirmasi penulisan.
export async function appendRow(env, sheetName, values) {
  const range = encodeRange(`'${sheetName}'!${TRANSACTION_COLUMNS}`);
  const data = await sheetsRequest(
    env,
    `/values/${range}:append?valueInputOption=RAW&insertDataOption=OVERWRITE`,
    {
      method: 'POST',
      body: JSON.stringify({ majorDimension: 'ROWS', values: [values] }),
    },
  );

  const updates = data.updates;
  if (!updates || updates.updatedRows !== 1 || !updates.updatedRange) {
    throw new SheetsError('UNCONFIRMED', 'Google Sheets tidak mengonfirmasi penulisan.');
  }
  return {
    updatedRange: updates.updatedRange,
    updatedRows: updates.updatedRows,
    updatedCells: updates.updatedCells,
  };
}

// Membaca nilai mentah (tanggal sebagai nomor seri, angka sebagai angka).
export async function readRange(env, a1Range) {
  const data = await sheetsRequest(
    env,
    `/values/${encodeRange(a1Range)}?valueRenderOption=UNFORMATTED_VALUE`,
  );
  return data.values || [];
}

// Menghapus NILAI satu baris transaksi (A:H) hasil append. Format, validasi
// data, dan rumus lain tidak disentuh. Penjagaan ketat agar tidak salah hapus.
export async function clearAppendedRow(env, updatedRange) {
  const match = /^'(.+)'!A(\d+):H(\d+)$/.exec(updatedRange);
  if (!match || match[2] !== match[3] || Number(match[2]) < 2) {
    throw new SheetsError('GUARD', 'Range tidak aman untuk dihapus, dibatalkan.');
  }
  await sheetsRequest(env, `/values/${encodeRange(updatedRange)}:clear`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}