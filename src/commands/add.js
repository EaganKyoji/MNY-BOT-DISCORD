import { ephemeralMessage, deferredEphemeral, updateMessage } from '../utils/response.js';
import { validateTransaction } from '../utils/validation.js';
import { buildTransactionRow } from '../utils/mapping.js';
import { todaySheetSerial, formatSerialDate } from '../utils/date.js';
import { formatRupiah, formatNumber } from '../utils/format.js';
import { CATEGORIES, getSemesterConfig } from '../config/settings.js';
import { appendRow } from '../services/googleSheets.js';
import { editOriginalResponse } from '../services/discord.js';
import { savePending, takePending, newToken } from '../services/pending.js';
import { runSafely } from '../utils/background.js';
import { classify } from '../utils/classifier.js';

const FAILURE_CAUSES = {
  CONFIG: 'Konfigurasi bot belum lengkap atau tidak valid.',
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

function successMessage({ tx, category, source, total, semesterConfig, dateSerial, updatedRange }) {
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
    field('Kategori', `${category} (${source})`),
    field('Semester', semesterConfig.semester),
    field('Tanggal', formatSerialDate(dateSerial)),
    field('Baris', rowNumber),
  );

  return ['\u2705 **TRANSAKSI BERHASIL DICATAT**', '', '```', ...lines, '```'].join('\n');
}

function askMessage(tx) {
  return [
    '\u2753 **KATEGORI BELUM PASTI**',
    '',
    '```',
    field('Item', safe(tx.item)),
    field('Harga', formatRupiah(tx.price)),
    field('Kuantitas', `${formatNumber(tx.quantity)}${tx.unit ? ` ${safe(tx.unit)}` : ''}`),
    '```',
    'Pilih kategori di bawah (biru = saran bot).',
    'Pilihan berlaku 15 menit.',
  ].join('\n');
}

function buildButtons(token, suggested){
  const buttons = CATEGORIES.map((name, index)=>({
    type: 2,
    style: suggested.includes(name) ? 1 : 2,
    label: name,
    custom_id: `cat:${token}:${index}`,
  }));
  buttons.push({ type: 2, style: 4, label: 'Batal', custom_id: `cancel:${token}`});

  return[
    {type: 1, components: buttons.slice(0, 5)},
    {type: 1, components: buttons.slice(5)},
  ];
}

async function writeTransaction(interaction, env, { tx, category, source, dateSerial}){
  let semesterConfig;
  let built;

  try{
    semesterConfig = getSemesterConfig();
    built = buildTransactionRow({ ...tx, category }, semesterConfig, dateSerial);
  } catch {
    await editOriginalResponse(interaction, failureMessage({}), []);
    return;
  }

  let result;
  try {
    result = await appendRow(env, semesterConfig.sheetName, built.row);
  } catch (err) {
    await editOriginalResponse(interaction, failureMessage(err), []);
    return;
  }

  await editOriginalResponse(
    interaction,
    successMessage({
      tx,
      category,
      source,
      total: built.total,
      semesterConfig,
      dateSerial,
      updatedRange: result.updatedRange,
    }),
    [],
  );
}

async function processAdd(interaction, env, tx){
  let dateSerial = todaySheetSerial();

  // 1. Kategori dipilih manual lewat parameter
  if(tx.category){
    await writeTransaction(interaction, env, {tx, category: tx.category, source: 'manual', dateSerial});
    return;
  }

  // 2. Kategori ditentukan otomatis jika yakin
  const result = classify(tx);
  if(result.confident) {
    await writeTransaction(interaction, env, { tx, category: result.category, source: 'otomatis', dateSerial});
    return;
  }

  // 3. Ragu-ragu, simpan sementara, tanya lewat tombol
  const token = newToken();
  try{
    await savePending(env, token, {tx, dateSerial});
  } catch (err){
    await editOriginalResponse(interaction, failureMessage(err), []);
    return;
  }

  await editOriginalResponse(interaction, askMessage(tx), buildButtons(token, result.candidates));
}

export function handleAdd(interaction, env, ctx) {
  const validation = validateTransaction(readOptions(interaction));
  if (!validation.ok) {
    return ephemeralMessage(invalidMessage(validation.errors));
  }

  ctx.waitUntil(runSafely(interaction, () => processAdd(interaction, env, validation.value)));
  return deferredEphemeral();
}

async function processButton(interaction, env, action, token, index){
  let pending;
  try {
    pending = await takePending(env, token);
  } catch (err) {
    await editOriginalResponse(interaction, failureMessage(err), []);
    return;
  }

  if(!pending){
    await editOriginalResponse(
      interaction,
      '\u26A0\uFE0F Pilihan ini sudah kedaluwarsa atau sudah diproses. Jalankan /add lagi jika perlu.',
      [],
    );
    return;
  }

  if(action==='cancel'){
    await editOriginalResponse(
      interaction,
      '\u274C Transaksi dibatalkan. Tidak ada yang ditulis ke spreadsheet.',
      [],
    );
    return;
  }

  const category = CATEGORIES[Number(index)];
  if(!category){
    await editOriginalResponse(interaction, failureMessage({}), []);
    return;
  }

  await writeTransaction(interaction, env, {
    tx: pending.tx,
    category, 
    source: 'dipilih',
    dateSerial: pending.dateSerial,
  });
}

export function handleCategoryButton(interaction, env, ctx){
  const [action, token, index] = String(interaction.data.custom_id || '').split(':');
  if((action !== 'cat' && action !=='cancel') || !token){
    return ephemeralMessage('Bang, kaykanya tombolnya eror deh.');
  }

  ctx.waitUntil(runSafely(interaction, ()=>processButton(interaction, env, action, token, index)));
  return updateMessage('Memproses Boskyuhhhhh...');
}