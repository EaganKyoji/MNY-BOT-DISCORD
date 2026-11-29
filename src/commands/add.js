import { ephemeralMessage, deferredEphemeral } from '../utils/response.js';
import { validateTransaction } from '../utils/validation.js';
import { buildTransactionRow } from '../utils/mapping.js';
import { todaySheetSerial, formatSerialDate } from '../utils/date.js';
import { formatRupiah, formatNumber } from '../utils/format.js';
import { getSemesterConfig } from '../config/settings.js';
import { appendRow } from '../services/googleSheets.js';
import { editOriginalResponse } from '../services/discord.js';

const FAILURE_CAUSES = {
  CONFIG: 'Konfigurasi Google Sheets belum lengkap atau tidak valid.',
  AUTH: 'Autentikasi ke Google gagal.',
  FORBIDDEN: 'Service account tidak punya akses ke spreadsheet.',
  NOT_FOUND: 'Spreadsheet atau worksheet tidak ditemukan.',
  RATE_LIMIT: 'Terlalu banyak request ke Google, coba lagi sebentar lagi.',
  NETWORK: 'Google Sheets API tidak dapat diakses.',
  UNCONFIRMED: 'Google Sheets tidak mengonfirmasi penulisan.',
};

function readOptions(interaction){
    const values = {};
    for(const option of interaction.data.options || []){
        values[option.name] = option.value;
    }
    return values;
}

const safe = (text) => text.replace(/`/g, "'");
const field = (label, value) => `${label.padEnd(10)} : ${value}`;

function invalidMessage(errors) {
  return ['\u274C **INPUT TIDAK VALID**', '', ...errors.map((e) => `- ${e}`)].join('\n');
}

function failureMessage(err) {
  const cause = FAILURE_CAUSES[err.code] || 'Terjadi kesalahan tak terduga.';
  return [
    '\u274C **TRANSAKSI GAGAL**',
    '',
    'Penyebab:',
    cause,
    '',
    'Transaksi belum dikonfirmasi berhasil.',
    'Periksa spreadsheet dulu sebelum mengulang agar tidak tercatat ganda.',
  ].join('\n');
}

function successMessage({ tx, total, semesterConfig, dateSerial, updatedRange }) {
  const rowMatch = /!A(\d+):H\d+$/.exec(updatedRange);
  const rowNumber = rowMatch ? rowMatch[1] : '?';

  const priceText =
    semesterConfig.priceMode === 'unit'
      ? `${formatRupiah(total)} (${formatRupiah(tx.price)} x ${formatNumber(tx.quantity)})`
      : formatRupiah(total);
  const quantityText = `${formatNumber(tx.quantity)}${tx.unit ? ` ${safe(tx.unit)}` : ''}`;

  const lines = [field('Item', safe(tx.item))];
  if (tx.brand) lines.push(field('Merek', safe(tx.brand)));
  if (tx.vendor) lines.push(field('Vendor', safe(tx.vendor)));
  lines.push(
    field('Harga', priceText),
    field('Kuantitas', quantityText),
    field('Kategori', tx.category),
    field('Semester', semesterConfig.semester),
    field('Tanggal', formatSerialDate(dateSerial)),
    field('Baris', rowNumber),
  );

  return ['\u2705 **TRANSAKSI BERHASIL DICATAT**', '', '```', ...lines, '```'].join('\n');
}

async function processAdd(interaction, env, tx){
    let semesterConfig;
    let dateSerial;
    let built;
    try{
        semesterConfig = getSemesterConfig();
        dateSerial = todaySheetSerial();
        built = buildTransactionRow(tx, semesterConfig, dateSerial);
    } catch {
        await editOriginalResponse(interaction, failureMessage({}));
        return;
    }
    const {total, row} = built;

    let result;
    try {
        result = await appendRow(env, semesterConfig.sheetName, row);
    } catch (err) {
        await editOriginalResponse(interaction, failureMessage(err));
        return;
    }

    await editOriginalResponse(
        interaction,
        successMessage({ tx, total, semesterConfig, dateSerial, updatedRange: result.updatedRange }),
    );
}

export function handleAdd(interaction, env, ctx) {
  const validation = validateTransaction(readOptions(interaction));
  if (!validation.ok) {
    return ephemeralMessage(invalidMessage(validation.errors));
  }

  ctx.waitUntil(processAdd(interaction, env, validation.value));
  return deferredEphemeral();
}