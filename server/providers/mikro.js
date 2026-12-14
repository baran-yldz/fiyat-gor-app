import crypto from "node:crypto";

// Latest price per product and branch
const LATEST_PRICE = `
  SELECT
    FD.fid_stok_kod AS stok_kodu,
    FD.fid_depo_no AS depo_kodu,
    ISNULL(FD.fid_yenifiy_tutar, 0) AS fiyat,
    FD.fid_lastup_date AS son_degisim_tarihi,
    FD.fid_tarih AS olusturma_tarihi,
    ROW_NUMBER() OVER (
      PARTITION BY FD.fid_stok_kod, FD.fid_depo_no
      ORDER BY FD.fid_tarih DESC, FD.fid_lastup_date DESC
    ) AS rn
  FROM STOK_FIYAT_DEGISIKLIKLERI FD`;

const MAX_PRICE = `
  SELECT
    fid_stok_kod AS stok_kodu,
    fid_depo_no AS depo_kodu,
    MAX(ISNULL(fid_yenifiy_tutar, 0)) AS maksimum_fiyat
  FROM STOK_FIYAT_DEGISIKLIKLERI
  GROUP BY fid_stok_kod, fid_depo_no`;

// sth_tip: 0 = in, 1 = out, 2 = transfer between branches.
// A transfer counts as "out" for the source and "in" for the target branch.
const STOCK = `
  SELECT stok_kodu, depo_kodu, SUM(miktar) AS mevcut_miktar
  FROM (
    SELECT sth_stok_kod AS stok_kodu, sth_giris_depo_no AS depo_kodu, sth_miktar AS miktar
    FROM STOK_HAREKETLERI WITH (NOLOCK) WHERE sth_tip IN (0, 2)
    UNION ALL
    SELECT sth_stok_kod, sth_cikis_depo_no, -sth_miktar
    FROM STOK_HAREKETLERI WITH (NOLOCK) WHERE sth_tip IN (1, 2)
  ) H
  GROUP BY stok_kodu, depo_kodu`;

const FROM = `
  FROM STOKLAR S
  LEFT JOIN BARKOD_TANIMLARI BT ON BT.bar_stokkodu = S.sto_kod
  CROSS JOIN DEPOLAR D
  LEFT JOIN (${LATEST_PRICE}) P
    ON P.stok_kodu = S.sto_kod AND P.depo_kodu = D.dep_no AND P.rn = 1`;

const SELECT_PRODUCTS = `
  SELECT
    D.dep_no AS depo_kodu,
    D.dep_adi AS depo_adi,
    S.sto_kod AS stok_kodu,
    S.sto_isim AS stok_isim,
    ISNULL(BT.bar_kodu, '') AS barkod,
    S.sto_birim1_ad AS birim,
    ISNULL(P.fiyat, 0) AS fiyat,
    ISNULL(MP.maksimum_fiyat, 0) AS maksimum_fiyat,
    ISNULL(M.mevcut_miktar, 0) AS mevcut_miktar,
    P.son_degisim_tarihi
  ${FROM}
  LEFT JOIN (${MAX_PRICE}) MP
    ON MP.stok_kodu = S.sto_kod AND MP.depo_kodu = D.dep_no
  LEFT JOIN (${STOCK}) M
    ON M.stok_kodu = S.sto_kod AND M.depo_kodu = D.dep_no`;

const changedSince = (date) =>
  date
    ? `WHERE S.sto_lastup_date > '${date}'
         OR P.son_degisim_tarihi > '${date}'
         OR P.olusturma_tarihi > '${date}'
         OR BT.bar_lastup_date > '${date}'`
    : "";

// The API expects an MD5 hash of the current date (Istanbul) and the password.
export function dailyHash(password, now = new Date()) {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
  }).format(now);
  return crypto.createHash("md5").update(`${date} ${password}`).digest("hex");
}

export function createMikroProvider(config, fetchFn = fetch) {
  async function query(sql) {
    const response = await fetchFn(config.url, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      signal: AbortSignal.timeout(60_000),
      body: JSON.stringify({
        Mikro: {
          FirmaKodu: config.firmaKodu,
          CalismaYili: config.calismaYili,
          ApiKey: config.apiKey,
          KullaniciKodu: config.kullaniciKodu,
          Sifre: dailyHash(config.sifre),
          FirmaNo: config.firmaNo,
          SubeNo: config.subeNo,
        },
        SQLSorgu: sql,
      }),
    });
    if (!response.ok) throw new Error(`Mikro API returned ${response.status}`);

    const result = (await response.json())?.result?.[0];
    if (!result || result.IsError) {
      throw new Error(result?.ErrorMessage || "Mikro API query failed");
    }
    return result.Data?.[0]?.SQLResult1 ?? [];
  }

  return {
    async countProducts(since) {
      const rows = await query(`SELECT COUNT(*) AS total ${FROM} ${changedSince(since)}`);
      return rows[0]?.total ?? 0;
    },
    async listProducts({ page, pageSize, since }) {
      return query(`${SELECT_PRODUCTS}
        ${changedSince(since)}
        ORDER BY D.dep_no, S.sto_kod, BT.bar_kodu
        OFFSET ${(page - 1) * pageSize} ROWS FETCH NEXT ${pageSize} ROWS ONLY`);
    },
    async findByBarcode(barcode) {
      return query(`${SELECT_PRODUCTS}
        WHERE BT.bar_kodu = '${barcode}'
        ORDER BY D.dep_no`);
    },
  };
}
