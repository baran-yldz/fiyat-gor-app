const MIKRO_VARS = [
  "MIKRO_SQL_API_URL",
  "MIKRO_API_KEY",
  "MIKRO_FIRMA_KODU",
  "MIKRO_CALISMA_YILI",
  "MIKRO_KULLANICI_KODU",
  "MIKRO_SIFRE",
  "MIKRO_FIRMA_NO",
  "MIKRO_SUBE_NO",
];

export function loadConfig(env = process.env) {
  const provider = env.DATA_PROVIDER || "demo";
  if (!["demo", "mikro"].includes(provider)) {
    throw new Error(`Unknown DATA_PROVIDER: ${provider}`);
  }

  if (provider === "mikro") {
    const missing = [...MIKRO_VARS, "APP_SYNC_KEY"].filter((name) => !env[name]);
    if (missing.length) {
      throw new Error(`Missing environment variables: ${missing.join(", ")}`);
    }
  }

  return {
    provider,
    port: Number(env.PORT) || 3000,
    syncKey: env.APP_SYNC_KEY || "demo",
    corsOrigins: (env.CORS_ORIGINS || "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    mikro: {
      url: env.MIKRO_SQL_API_URL,
      apiKey: env.MIKRO_API_KEY,
      firmaKodu: env.MIKRO_FIRMA_KODU,
      calismaYili: env.MIKRO_CALISMA_YILI,
      kullaniciKodu: env.MIKRO_KULLANICI_KODU,
      sifre: env.MIKRO_SIFRE,
      firmaNo: env.MIKRO_FIRMA_NO,
      subeNo: env.MIKRO_SUBE_NO,
    },
  };
}
