// Klasifikasi kategori berbasis aturan otomatis

import { normalizeText } from "./validation.js";

export const MIN_SCORE = 2;
export const MIN_MARGIN = 2;

export const RULES = {
  Transportasi: {
    strong: ['bensin', 'pertalite', 'pertamax', 'pertamina', 'spbu', 'solar', 'bbm', 'parkir', 'tol', 'ojek', 'ojol', 'gojek', 'grab', 'maxim', 'krl', 'kereta', 'bus', 'angkot', 'travel'],
    weak: ['tiket', 'servis', 'oli'],
    context: ['motor', 'shell'],
  },
  Konsumsi: {
    strong: ['makan', 'makanan', 'minum', 'minuman', 'nasi', 'mie', 'mi', 'bakso', 'soto', 'ayam', 'geprek', 'sate', 'roti', 'bubur', 'seblak', 'siomay', 'dimsum', 'gorengan', 'kebab', 'sosis', 'pentol', 'sempol', 'risol', 'wonton', 'martabak', 'burger', 'pizza', 'kopi', 'teh', 'tea', 'latte', 'americano', 'susu', 'jus', 'es', 'air putih', 'pecel', 'padang', 'lodeh', 'bakaran', 'camilan', 'cemilan'],
    weak: ['air mineral', 'aqua', 'galon', 'snack', 'kue', 'telur', 'tahu', 'tempe'],
    context: ['porsi', 'piring', 'mangkok', 'gelas', 'tusuk', 'warung', 'kantin', 'resto', 'restoran', 'cafe', 'kafe'],
  },
  'Keperluan Kuliah': {
    strong: ['buku', 'alat tulis', 'atk', 'pulpen', 'pensil', 'print', 'printing', 'fotokopi', 'fotocopy', 'jilid', 'kabel lan', 'perpus', 'perpustakaan', 'denda perpus', 'skripsi', 'tugas akhir', 'praktikum', 'lomba', 'kompetisi'],
    weak: ['materai', 'kertas', 'map', 'tinta', 'pendaftaran', 'kabel', 'lan'],
    context: ['lembar', 'gramedia', 'kampus', 'fotokopi', 'printing', 'perpus'],
  },
  'Organisasi/Proker': {
    strong: ['proker', 'panitia', 'kegiatan', 'acara', 'event', 'organisasi', 'himpunan', 'seminar', 'workshop', 'rapat', 'iuran'],
    weak: ['kas', 'dekorasi', 'banner', 'spanduk', 'sertifikat'],
    context: ['himpunan', 'bem'],
  },
  'Biaya Admin': {
    strong: ['admin', 'administrasi', 'biaya transfer', 'biaya layanan'],
    weak: ['biaya', 'transfer', 'qris'],
    context: ['qris'],
  },
  'Paket Data': {
    strong: ['paket data', 'paket internet', 'kuota', 'pulsa', 'internet', 'wifi', 'data seluler'],
    weak: ['voucher', 'paket'],
    context: ['telkomsel', 'indosat', 'xl', 'axis', 'smartfren', 'gb', 'mb'],
  },
  'Biaya Hidup': {
    strong: ['laundry', 'sabun', 'shampo', 'sampo', 'odol', 'pasta gigi', 'deterjen', 'pewangi', 'tisu', 'beras', 'obat nyamuk', 'anti nyamuk', 'potong rambut', 'cukur', 'listrik', 'token listrik', 'kos', 'sewa', 'kresek', 'kantong', 'sandal', 'sikat gigi'],
    weak: ['obat', 'galon', 'mat'],
    context: ['laundry', 'barbershop', 'salon'],
  },
  Sedekah: {
    strong: ['sedekah', 'infaq', 'infak', 'donasi', 'zakat', 'amal', 'kotak amal'],
    weak: ['masjid', 'mushola', 'panti'],
    context: ['masjid', 'mushola', 'panti'],
  },
};

const WEIGHT = {strong: 3, weak: 1, context: 2};

function normalize(text) {
  const clean = String(text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return ` ${clean} `;
}

const hasWord = (haystack, word) => {
    return haystack.includes(` ${word} `);
};

// tx: { item, brand, vendor, unit }
export function scoreCategories(tx){
    const itemText = normalize(tx.item);
    const contextText = normalize(`${tx.brand ?? ''} ${tx.vendor ?? ''} ${tx.unit ?? ''}`);
    const bothText = ` ${itemText.trim()} ${contextText.trim()} `;

    const scores = {};
    for(const [category, lists] of Object.entries(RULES)){
        let score = 0;
        for(const word of lists.strong) if (hasWord(bothText, word)) score += WEIGHT.strong;
        for(const word of lists.weak) if(hasWord(bothText, word))
        score += WEIGHT.weak;
        for(const word of lists.context) if(hasWord(bothText, word)) score += WEIGHT.context;
        scores[category] = score;
    }

    return scores;
}

export function classify(tx) {
    const scores = scoreCategories(tx);
    const ranked = Object.entries(scores).filter(([, score])=>score>0).sort((a, b) => b[1] - a[1]);

    const candidates = ranked.slice(0, 3).map(([category]) => category);
    if(ranked.length === 0){
        return { category: null, confident: false, candidates, scores };
    }

    const [topCategory, topScore] = ranked[0];
    const secondScore = ranked.length > 1 ? ranked[1][1] : 0
    const confident = topScore >= MIN_SCORE && topScore - secondScore >= MIN_MARGIN;

    return { category: confident ? topCategory : null, confident, candidates, scores };
}

