// Local product cache: SQLite in the mobile app, IndexedDB in the browser.
// Both stores offer open(), save(rows) and find(barcode).

const COLUMNS = [
  "depo_kodu", "depo_adi", "stok_kodu", "stok_isim", "barkod",
  "birim", "fiyat", "maksimum_fiyat", "mevcut_miktar",
];

class BrowserStore {
  async open() {
    this.db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("fiyat-gor", 1);
      request.onupgradeneeded = () => {
        request.result
          .createObjectStore("products", { keyPath: ["depo_kodu", "stok_kodu", "barkod"] })
          .createIndex("barkod", "barkod");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  save(rows) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction("products", "readwrite");
      const products = transaction.objectStore("products");
      rows.forEach((row) => products.put(row));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  find(barcode) {
    return new Promise((resolve, reject) => {
      const request = this.db
        .transaction("products")
        .objectStore("products")
        .index("barkod")
        .getAll(barcode);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
}

class SqliteStore {
  database = "fiyat_gor";

  constructor(plugin) {
    this.plugin = plugin;
  }

  async open() {
    const { database, plugin } = this;
    await plugin.createConnection({
      database, version: 1, encrypted: false, mode: "no-encryption", readonly: false,
    });
    await plugin.open({ database, readonly: false });
    await plugin.execute({
      database,
      readonly: false,
      transaction: true,
      statements: `
        CREATE TABLE IF NOT EXISTS products (
          depo_kodu INTEGER NOT NULL, depo_adi TEXT,
          stok_kodu TEXT NOT NULL, stok_isim TEXT, barkod TEXT NOT NULL,
          birim TEXT, fiyat REAL, maksimum_fiyat REAL, mevcut_miktar REAL,
          PRIMARY KEY (depo_kodu, stok_kodu, barkod)
        );
        CREATE INDEX IF NOT EXISTS products_barkod ON products (barkod);`,
    });
  }

  async save(rows) {
    if (!rows.length) return;
    const statement = `INSERT OR REPLACE INTO products (${COLUMNS.join(", ")})
      VALUES (${COLUMNS.map(() => "?").join(", ")})`;
    await this.plugin.executeSet({
      database: this.database,
      readonly: false,
      transaction: true,
      set: rows.map((row) => ({
        statement,
        values: COLUMNS.map((column) => row[column] ?? null),
      })),
    });
  }

  async find(barcode) {
    const result = await this.plugin.query({
      database: this.database,
      readonly: false,
      statement: "SELECT * FROM products WHERE barkod = ? ORDER BY depo_kodu",
      values: [barcode],
    });
    return result.values ?? [];
  }
}

export function createStore() {
  const capacitor = window.Capacitor;
  return capacitor?.isNativePlatform?.()
    ? new SqliteStore(capacitor.Plugins.CapacitorSQLite)
    : new BrowserStore();
}
