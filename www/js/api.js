import { API_BASE } from "./config.js";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export class Api {
  key = null;

  async #request(path, body) {
    const response = await fetch(`${API_BASE}/api${path}`, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", "X-Secret-Key": this.key },
      body: body && JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new ApiError(response.status, data.error ?? `HTTP ${response.status}`);
    }
    return data;
  }

  validateKey() {
    return this.#request("/validate-key", {});
  }

  count(since) {
    return this.#request(`/products/count${since ? `?since=${encodeURIComponent(since)}` : ""}`);
  }

  async page(page, pageSize, since) {
    return (await this.#request("/products", { page, pageSize, since })).records;
  }

  async find(barcode) {
    return (await this.#request(`/products/${encodeURIComponent(barcode)}`)).records;
  }
}
