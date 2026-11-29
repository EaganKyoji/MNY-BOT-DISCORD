export function formatRupiah(amount){
    const rounded = Math.round(amount);
    return 'Rp' + String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatNumber(value){
    return String(value).replace('.', ',');
}