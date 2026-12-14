import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import {
  parseBarcode,
  parsePaging,
  parseSyncDate,
  ValidationError,
} from "./validation.js";

const WEB_ROOT = fileURLToPath(new URL("../www", import.meta.url));

const sha256 = (value) => crypto.createHash("sha256").update(value).digest();

function requireKey(expectedKey) {
  const expected = sha256(expectedKey);
  return (req, res, next) => {
    const actual = sha256(req.get("X-Secret-Key") ?? "");
    if (crypto.timingSafeEqual(actual, expected)) return next();
    res.status(401).json({ error: "Hatalı anahtar." });
  };
}

export function createApp({ provider, syncKey, corsOrigins = [] }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.static(WEB_ROOT));

  const api = express.Router();
  if (corsOrigins.length) api.use(cors({ origin: corsOrigins }));
  api.use(express.json({ limit: "10kb" }));
  api.use(requireKey(syncKey));

  api.post("/validate-key", (req, res) => {
    res.json({ success: true });
  });

  // Number of products changed since the last sync. The server time is taken
  // before counting, so changes made during a sync are included in the next one.
  api.get("/products/count", async (req, res) => {
    const since = parseSyncDate(req.query.since);
    const serverTime = new Date().toISOString().slice(0, 19).replace("T", " ");
    res.json({ count: await provider.countProducts(since), serverTime });
  });

  api.post("/products", async (req, res) => {
    const paging = parsePaging(req.body);
    const since = parseSyncDate(req.body.since);
    res.json({ records: await provider.listProducts({ ...paging, since }) });
  });

  api.get("/products/:barcode", async (req, res) => {
    const barcode = parseBarcode(req.params.barcode);
    res.json({ records: await provider.findByBarcode(barcode) });
  });

  app.use("/api", api);

  app.use((err, req, res, next) => {
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.message });
    }
    if (err.status >= 400 && err.status < 500) {
      return res.status(err.status).json({ error: "Geçersiz istek." });
    }
    console.error(err);
    res.status(500).json({ error: "Sunucu hatası." });
  });

  return app;
}
