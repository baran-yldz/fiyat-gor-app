import "dotenv/config";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createDemoProvider } from "./providers/demo.js";
import { createMikroProvider } from "./providers/mikro.js";

const config = loadConfig();
const provider =
  config.provider === "mikro"
    ? createMikroProvider(config.mikro)
    : createDemoProvider();

createApp({ ...config, provider }).listen(config.port, () => {
  console.log(`Fiyat Gör (${config.provider}): http://localhost:${config.port}`);
});
