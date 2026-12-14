import { Api, ApiError } from "./api.js";
import { scanBarcode } from "./scanner.js";
import { createStore } from "./store.js";
import { syncProducts } from "./sync.js";

const ACCESS_KEY = "accessKey";
const $ = (id) => document.getElementById(id);
const price = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });

const api = new Api();
const store = createStore();

const setStatus = (text) => ($("status").textContent = text);

async function isOnline() {
  const network = window.Capacitor?.Plugins?.Network;
  return network ? (await network.getStatus()).connected : navigator.onLine;
}

function askForKey() {
  const dialog = $("key-dialog");
  dialog.oncancel = (event) => event.preventDefault();
  dialog.showModal();

  return new Promise((resolve) => {
    $("key-form").onsubmit = async (event) => {
      event.preventDefault();
      $("key-error").textContent = "";
      api.key = $("key-input").value.trim();
      try {
        await api.validateKey();
        localStorage.setItem(ACCESS_KEY, api.key);
        dialog.close();
        resolve();
      } catch (err) {
        $("key-error").textContent =
          err instanceof ApiError ? err.message : "Sunucuya ulaşılamadı.";
      }
    };
  });
}

// The key is checked online. Offline, a key that was accepted earlier is enough.
async function login() {
  api.key = localStorage.getItem(ACCESS_KEY);
  if (!api.key) return askForKey();
  try {
    await api.validateKey();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      localStorage.removeItem(ACCESS_KEY);
      return askForKey();
    }
  }
}

async function sync() {
  if (!(await isOnline())) {
    return setStatus("Çevrimdışı: kayıtlı veriler kullanılıyor.");
  }
  $("sync-button").disabled = true;
  setStatus("Veriler güncelleniyor...");
  try {
    const saved = await syncProducts(api, store, (percent) =>
      setStatus(`Veriler güncelleniyor: %${percent}`)
    );
    setStatus(saved ? `${saved} kayıt güncellendi.` : "Veriler güncel.");
  } catch (err) {
    console.error(err);
    setStatus("Güncelleme başarısız. Kayıtlı veriler kullanılıyor.");
  } finally {
    $("sync-button").disabled = false;
  }
}

async function findProduct(barcode) {
  if (await isOnline()) {
    try {
      const rows = await api.find(barcode);
      await store.save(rows);
      return rows;
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) throw err;
      console.warn("Server lookup failed, using the local cache.", err);
    }
  }
  setStatus("Kayıtlı veriler kullanılıyor.");
  return store.find(barcode);
}

function render(barcode, rows) {
  $("product").hidden = rows.length === 0;
  $("message").hidden = rows.length > 0;
  $("message").textContent = `Ürün bulunamadı: ${barcode}`;
  if (!rows.length) return;

  $("product-name").textContent = rows[0].stok_isim;
  $("product-barcode").textContent = barcode;
  $("branches").replaceChildren(
    ...rows.map((row) => {
      const card = document.createElement("article");
      card.className = "branch";
      const name = document.createElement("h3");
      name.textContent = row.depo_adi;
      const amount = document.createElement("p");
      amount.className = "price";
      amount.textContent = price.format(row.fiyat);
      const stock = document.createElement("p");
      stock.textContent = `Stok: ${row.mevcut_miktar} ${row.birim}`;
      card.append(name, amount, stock);
      return card;
    })
  );
}

async function search(barcode) {
  try {
    render(barcode, await findProduct(barcode));
  } catch (err) {
    $("product").hidden = true;
    $("message").hidden = false;
    $("message").textContent = err.message;
  }
}

$("search-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const barcode = $("barcode-input").value.trim();
  if (barcode) await search(barcode);
  $("barcode-input").value = "";
});

$("scan-button").addEventListener("click", async () => {
  try {
    const barcode = await scanBarcode();
    if (barcode) await search(barcode);
  } catch (err) {
    console.error(err);
    setStatus("Kamera açılamadı. Kamera iznini kontrol edin.");
  }
});

$("sync-button").addEventListener("click", sync);

await store.open();
await login();
await sync();
