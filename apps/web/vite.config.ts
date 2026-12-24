import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { INDEX_FILES } from "../../packages/data/src/generated.ts";
import wrangler from "../../wrangler.json" with { type: "json" };

// The tests and the plain preview only need the site itself, not the worker.
const withWorker = !process.env.VITEST && process.env.NO_WORKER !== "1";

/** Fetches the course list, and the engine for the timetable, along with the scripts. */
const early: Plugin = {
  name: "early-data",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler: (_, { bundle = {} }) => {
      const engine = Object.keys(bundle).find((name) => name.endsWith(".wasm"));
      const script = `{
        const school = location.pathname.startsWith("/carleton") ? "carleton" : "uottawa";
        const files = ["/data/" + school + "/" + ${JSON.stringify(INDEX_FILES)}[school]];
        if (/^(\\/carleton)?\\/?$/.test(location.pathname)) files.push("/${engine}");
        for (const href of files) {
          const link = { rel: "preload", as: "fetch", crossOrigin: "anonymous", href };
          document.head.append(Object.assign(document.createElement("link"), link));
        }
      }`;
      return [{ tag: "script", children: script.replace(/\s*\n\s*/g, ""), injectTo: "head" }];
    },
  },
};

export default defineConfig({
  plugins: [
    react(),
    early,
    withWorker &&
      cloudflare({
        configPath: "../../wrangler.json",
        persistState: { path: "../../.wrangler/state" },
      }),
  ],
  build: { sourcemap: true },
  test: { include: ["{src,scripts}/**/*.test.{ts,tsx}"] },
  // The worker signs notifications with the other half of this key.
  define: { VAPID_PUBLIC_KEY: JSON.stringify(wrangler.vars.VAPID_PUBLIC_KEY) },
});
