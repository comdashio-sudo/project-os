// The one place the store's money arithmetic lives: the server's quote, checkout, invoice and payment amount, and the
// admin price preview all call these. Amounts are whole halalas (integers); the only division is by 100, done on an
// integer, so a half halala (…50) is exactly .5 and Math.round takes it up (33.30 SAR → VAT 5.00).
export const VAT_RATE_PERCENT = 15;

/** The VAT on an amount of halalas, rounded to the nearest halala (half up). */
export const vatOf = (halalas: number) => Math.round((halalas * VAT_RATE_PERCENT) / 100);
/** An offer's discount on an amount, never more than the amount (a price never goes below zero). */
export const discountOf = (kind: "percent" | "fixed", value: number, halalas: number) => Math.min(halalas, kind === "percent" ? Math.round((halalas * value) / 100) : value);
