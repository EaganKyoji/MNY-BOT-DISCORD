import { TIMEZONE } from "../config/settings.js";

const SHEETS_EPOCH_UTC = Date.UTC(1899, 11, 30);
const MS_PER_DAY = 86400000;

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function todaySheetSerial(now = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone : TIMEZONE,
        year : 'numeric',
        month : '2-digit',
        day : '2-digit',
    }).formatToParts(now);

    const get = (type) => Number(parts.find((p) => p.type === type).value);
    const utcMidnight = Date.UTC(get('year'), get('month') - 1, get('day'));

    return Math.round((utcMidnight - SHEETS_EPOCH_UTC) / MS_PER_DAY);
}

export function formatSerialDate(serial){
    const d = new Date(SHEETS_EPOCH_UTC + serial * MS_PER_DAY);
    return `${d.getUTCDate()} ${MONTHS_ID[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}