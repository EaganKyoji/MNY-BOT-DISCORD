export const TIMEZONE = 'Asia/Jakarta';

export const ACTIVE_SEMESTER = 5;

export const SEMESTERS = {
    5 : {sheetName: 'Semester 5', priceMode: 'total'},
};

export const TRANSACTION_COLUMNS = 'A:H';

export const CATEGORIES = [
  'Transportasi',
  'Konsumsi',
  'Keperluan Kuliah',
  'Organisasi/Proker',
  'Biaya Admin',
  'Paket Data',
  'Biaya Hidup',
  'Sedekah',
];

export const MAX_PRICE = 100000000;
export const MAX_QUANTITY = 100000;

export function getSemesterConfig(semester = ACTIVE_SEMESTER){
    const config = SEMESTERS[semester];
    if(!config){
        throw new Error(`Semester ${semester} belum dikonfigurasi.`);
    } 
    return { semester, ...config };
}