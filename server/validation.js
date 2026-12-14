export const MAX_PAGE_SIZE = 30000;

export class ValidationError extends Error {}

// The Mikro SQL API only accepts complete SQL text, without bound parameters.
// Every value that reaches a query therefore has to pass one of these checks.

export function parseBarcode(value) {
  const barcode = typeof value === "string" ? value.trim() : "";
  if (!/^[A-Za-z0-9.-]{1,50}$/.test(barcode)) {
    throw new ValidationError("Geçerli bir barkod giriniz.");
  }
  return barcode;
}

export function parseSyncDate(value) {
  if (value === undefined || value === null || value === "") return null;
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(`${value.replace(" ", "T")}Z`))
  ) {
    throw new ValidationError("Tarih biçimi YYYY-MM-DD HH:MM:SS olmalıdır.");
  }
  return value;
}

export function parsePaging({ page, pageSize } = {}) {
  if (!Number.isSafeInteger(page) || page < 1 || page > 1_000_000) {
    throw new ValidationError("page pozitif bir tam sayı olmalıdır.");
  }
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > MAX_PAGE_SIZE) {
    throw new ValidationError(`pageSize 1 ile ${MAX_PAGE_SIZE} arasında olmalıdır.`);
  }
  return { page, pageSize };
}
