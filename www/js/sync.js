import { PAGE_SIZE } from "./config.js";

const LAST_SYNC = "lastSyncDate";

// Downloads everything on the first run and only changed products afterwards.
// The sync date is stored after the last page, so an interrupted sync is repeated.
export async function syncProducts(api, store, onProgress) {
  const since = localStorage.getItem(LAST_SYNC);
  const { count, serverTime } = await api.count(since);

  let saved = 0;
  for (let page = 1; page <= Math.ceil(count / PAGE_SIZE); page++) {
    const rows = await api.page(page, PAGE_SIZE, since);
    await store.save(rows);
    saved += rows.length;
    onProgress(Math.min(100, Math.round((saved / count) * 100)));
  }

  localStorage.setItem(LAST_SYNC, serverTime);
  return saved;
}
