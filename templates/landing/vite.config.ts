/**
 * Stackra file contract:
 * Purpose: Vite config of @stackra/stackra-landing: React, Tailwind v4, `shellBuild`, which builds the shared
 *          dependencies as import map entries and writes `dist/shell.json` and `dist/import-map.json` for this line,
 *          and `shellDev`, which runs it from source for an app's local run (`STACKRA_DEV_SURFACE`, with the seed
 *          page document).
 * Boundary: build configuration only. `base: "./"` (set by `shellBuild`) keeps every path relative, so the same `dist/`
 *           serves under an edge prefix, a static host's folder or the dev server.
 * Runtime: node
 * Governing contract: ADR 0436 (decision 4, amendment of 2026-12-08); ADR 0481 (decision 2); ADR 0295 (decision 5).
 */
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import manifest from "./package.json" with { type: "json" };
import { shellBuild } from "./src/build/shell-build.plugin";
import { shellDev } from "./src/build/shell-dev.plugin";
import { SHARED_MODULES } from "./src/constants/shared-modules.constant";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    shellBuild({ surface: "landing", version: manifest.version, shared: SHARED_MODULES }),
    shellDev({ surface: "landing", shared: SHARED_MODULES }),
  ],
  resolve: { dedupe: ["react", "react-dom"] },
  build: { target: "es2022" },
});
