import { CATEGORIES, MAX_PRICE, MAX_QUANTITY } from "../config/settings.js";
import { formatRupiah } from "./format.js";

export function normalizeText(value){
    if(typeof value !== 'string') return '';
    return value.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();  
}

export function validateTransaction(raw){
    const errors = [];

    const item = normalizeText(raw.item);
    const brand = normalizeText(raw.brand);
    const vendor = normalizeText(raw.vendor);
    const unit = normalizeText(raw.unit);
    const {price, quantity, category} = raw;

    if (!item) {
        errors.push('Nama item wajib diisi.');
    } else if (item.length > 100) {
        errors.push('Nama item maksimal 100 karakter.');
    }
    if (brand.length > 50) errors.push('Merek maksimal 50 karakter.');
    if (vendor.length > 50) errors.push('Vendor maksimal 50 karakter.');
    if (unit.length > 20) errors.push('Satuan maksimal 20 karakter.');

    if (!Number.isInteger(price) || price <= 0) {
        errors.push('Harga harus berupa bilangan bulat lebih besar dari 0.');
    } else if (price > MAX_PRICE) {
        errors.push(`Harga terlalu besar (maksimal ${formatRupiah(MAX_PRICE)}).`);
    }

    if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity <= 0) {
        errors.push('Kuantitas harus berupa angka lebih besar dari 0.');
    } else if (quantity > MAX_QUANTITY) {
        errors.push(`Kuantitas terlalu besar (maksimal ${MAX_QUANTITY}).`);
    }

    if (category !== undefined && !CATEGORIES.includes(category)) {
        errors.push('Kategori tidak valid.');
    }

    if (errors.length > 0) {
        return { ok: false, errors };
    }
    return { ok: true, value: { item, brand, vendor, unit, category: category ?? null, price, quantity } };
}