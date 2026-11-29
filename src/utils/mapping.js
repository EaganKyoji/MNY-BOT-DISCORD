export function computeTotal(priceMode, price, quantity){
    if(priceMode==='total') return price;
    if(priceMode==='unit') return Math.round(price*quantity);
    throw new Error('Price mode tidak dikenal: ${priceMode}');
}

export function buildTransactionRow(tx, semesterConfig, dateSerial){
    const total = computeTotal(semesterConfig.priceMode, tx.price, tx.quantity);
    const row = [
        dateSerial,
        tx.item,
        tx.brand,
        tx.vendor,
        total,
        tx.quantity,
        tx.unit,
        tx.category,
    ];
    return {total, row};
} 

