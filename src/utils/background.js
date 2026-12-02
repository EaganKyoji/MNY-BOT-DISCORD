import { editOriginalResponse } from "../services/discord.js";

export const WATCHDOG_MS = 20000;

const DEFAULT_MESSAGES = {
  failure: [
    '\u274C **TRANSAKSI GAGAL**',
    '',
    'Penyebab:',
    'Terjadi kesalahan tak terduga di bot.',
    '',
    'Transaksi belum dikonfirmasi berhasil.',
    'Periksa spreadsheet dulu sebelum mengulang agar tidak tercatat ganda.',
  ].join('\n'),
  timeout: [
    '\u23F1\uFE0F **PROSES TERLALU LAMA**',
    '',
    'Bot belum menerima konfirmasi dari Google Sheets.',
    'Transaksi belum dikonfirmasi berhasil.',
    'Periksa spreadsheet dulu sebelum mengulang agar tidak tercatat ganda.',
  ].join('\n'),
};

function logFailure(err){
    const name = (err && err.name) || 'Error';
    const code = err && err.code ? `[${err.code}]` : '';
    const message = String((err && err.message) || '').slice(0, 200);
    console.error(`Tugas latar belakang gagal: ${name} ${code}: ${message} `); 
}

export async function runSafely(interaction, task, options ={}){
    const timeoutMS = options.timeoutMs ?? WATCHDOG_MS;
    const messages = { ...DEFAULT_MESSAGES, ...(options.messages || {})};

    let timer;
    const timeout = new Promise((resolve) => {
        timer = setTimeout(() => resolve('timeout'), timeoutMS)
    });

    try {
        const work = Promise.resolve().then(task);
        const outcome = await Promise.race([work.then(()=>'done'), timeout]);
        if(outcome === 'timeout'){
            work.catch(logFailure);
            await editOriginalResponse(interaction, messages.timeout, []);
        }
    } catch (err) {
        logFailure(err);
        await editOriginalResponse(interaction, messages.failure, []);
    } finally {
        clearTimeout(timer);
    }

}