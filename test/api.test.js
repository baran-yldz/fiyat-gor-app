import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createApp } from "../server/app.js";
import { loadConfig } from "../server/config.js";
import { createDemoProvider } from "../server/providers/demo.js";
import { createMikroProvider, dailyHash } from "../server/providers/mikro.js";

let server;
let base;

before(async () => {
  const app = createApp({ provider: createDemoProvider(), syncKey: "test-key" });
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://localhost:${server.address().port}/api`;
});
after(() => server.close());

const call = (path, { key = "test-key", ...options } = {}) =>
  fetch(base + path, {
    ...options,
    headers: { "X-Secret-Key": key, "Content-Type": "application/json" },
  });

const post = (path, body) => call(path, { method: "POST", body: JSON.stringify(body) });

test("rejects a wrong key on every route", async () => {
  for (const path of ["/products/count", "/products/2000000000015"]) {
    assert.equal((await call(path, { key: "wrong" })).status, 401);
  }
  assert.equal((await call("/validate-key", { key: "", method: "POST" })).status, 401);
});

test("accepts the right key", async () => {
  assert.equal((await post("/validate-key", {})).status, 200);
});

test("finds a product in every branch", async () => {
  const { records } = await (await call("/products/2000000000015")).json();
  assert.equal(records.length, 3);
  assert.equal(records[0].stok_kodu, "DEMO-001");
});

test("returns an empty list for an unknown barcode", async () => {
  const { records } = await (await call("/products/999")).json();
  assert.deepEqual(records, []);
});

test("rejects SQL in barcode and date", async () => {
  assert.equal((await call(`/products/${encodeURIComponent("1' OR '1'='1")}`)).status, 400);
  const date = encodeURIComponent("2026-01-01' OR 1=1 --");
  assert.equal((await call(`/products/count?since=${date}`)).status, 400);
  assert.equal((await post("/products", { page: 1, pageSize: "5; DROP TABLE X" })).status, 400);
});

test("pages return every record exactly once", async () => {
  const { count } = await (await call("/products/count")).json();
  const seen = new Set();
  for (let page = 1; page <= Math.ceil(count / 4); page++) {
    const { records } = await (await post("/products", { page, pageSize: 4 })).json();
    records.forEach((row) => seen.add(`${row.depo_kodu}|${row.stok_kodu}`));
  }
  assert.equal(seen.size, count);
});

test("delta sync returns only changed products", async () => {
  const since = encodeURIComponent("2026-02-20 00:00:00");
  const { count } = await (await call(`/products/count?since=${since}`)).json();
  assert.equal(count, 3);
});

test("mikro mode refuses to start without its settings", () => {
  assert.throws(() => loadConfig({ DATA_PROVIDER: "mikro" }), /APP_SYNC_KEY/);
});

test("daily hash uses the Istanbul date", () => {
  const lateUtc = new Date("2026-01-01T22:00:00Z"); // already 2 January in Istanbul
  assert.equal(dailyHash("x", lateUtc), dailyHash("x", new Date("2026-01-02T09:00:00Z")));
});

test("mikro provider sends the query and unwraps the result", async () => {
  let sent;
  const fakeFetch = async (url, options) => {
    sent = JSON.parse(options.body);
    return Response.json({ result: [{ IsError: false, Data: [{ SQLResult1: [{ fiyat: 5 }] }] }] });
  };
  const provider = createMikroProvider({ url: "http://mikro.test", sifre: "x" }, fakeFetch);
  assert.deepEqual(await provider.findByBarcode("123"), [{ fiyat: 5 }]);
  assert.match(sent.SQLSorgu, /BT\.bar_kodu = '123'/);
});
