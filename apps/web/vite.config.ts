import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// The tests and the plain preview only need the site itself, not the worker.
const withWorker = !process.env.VITEST && process.env.NO_WORKER !== "1";

export default defineConfig({
  plugins: [
    react(),
    withWorker &&
      cloudflare({
        configPath: "../../wrangler.json",
        persistState: { path: "../../.wrangler/state" },
      }),
  ],
  build: { sourcemap: true },
});
