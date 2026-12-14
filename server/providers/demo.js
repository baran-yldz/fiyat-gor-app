// Invented sample data. Barcodes use the 200-299 prefix reserved for in-store use.
const BRANCHES = [
  { depo_kodu: 1, depo_adi: "Merkez Depo" },
  { depo_kodu: 2, depo_adi: "Şube A" },
  { depo_kodu: 3, depo_adi: "Şube B" },
];

const PRODUCTS = [
  ["DEMO-001", "USB-C Kablo 1 m", "2000000000015", 149.9, "2026-01-10 09:00:00"],
  ["DEMO-002", "Kablosuz Mouse", "2000000000022", 449.5, "2026-01-12 10:30:00"],
  ["DEMO-003", "Mekanik Klavye", "2000000000039", 1899, "2026-02-01 08:15:00"],
  ["DEMO-004", "HDMI Kablo 2 m", "2000000000046", 219.9, "2026-02-14 14:00:00"],
  ["DEMO-005", "Laptop Standı", "2000000000053", 699, "2026-03-03 11:45:00"],
];

const ROWS = PRODUCTS.flatMap(([stok_kodu, stok_isim, barkod, fiyat, date], index) =>
  BRANCHES.map((branch) => ({
    ...branch,
    stok_kodu,
    stok_isim,
    barkod,
    birim: "Adet",
    fiyat,
    maksimum_fiyat: fiyat,
    mevcut_miktar: (index * 7 + branch.depo_kodu * 5) % 24,
    son_degisim_tarihi: date,
  }))
);

const changedSince = (date) =>
  date ? ROWS.filter((row) => row.son_degisim_tarihi > date) : ROWS;

export function createDemoProvider() {
  return {
    async countProducts(since) {
      return changedSince(since).length;
    },
    async listProducts({ page, pageSize, since }) {
      const offset = (page - 1) * pageSize;
      return changedSince(since).slice(offset, offset + pageSize);
    },
    async findByBarcode(barcode) {
      return ROWS.filter((row) => row.barkod === barcode);
    },
  };
}
