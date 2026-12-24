import { defineConfig } from "oxfmt";

export default defineConfig({
  ignorePatterns: [
    "apps/scraper/data/**",
    "apps/web/public/data/**",
    "**/__fixtures__/**",
    "CHANGELOG.md",
  ],
});
