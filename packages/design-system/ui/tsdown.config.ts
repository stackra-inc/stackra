/**
 * Stackra file contract:
 * Purpose: build config of @stackra/ui: one tsdown entry per package.json export (core `.` is `index`). `.`,
 *          `./contracts`, `./form`, `./react` and `./native` name stand-in barrels until gen writes the entry barrels
 *          (ADR 0294 decision 15, STA-339). The peer dependencies (React, HeroUI, HeroUI Native, Uniwind, React Native,
 *          react-hook-form) stay external.
 * Boundary: build configuration only; spreads gen's `./.stackra/tsdown.config` and lays this package's own entries
 *           (the barrels package.json `exports` names) and options over it, so gen keeps this file (ADR 0295
 *           decision 5; STA-1306, STA-1299). Before gen has run the package's own config builds alone.
 * Runtime: node
 * Governing contract: ADR 0025 (build output); ADR 0005 (legacy decorators); STA-1722 and STA-3590 (lazy optional
 *          peers kept as literal requires).
 */
import { existsSync } from "node:fs";

import { library } from "@stackra/tsdown-config";

// `.stackra/` exists only after `stackra gen`, and `build` does not wait for gen (the CLI that runs gen builds first).
// A runtime URL, so a config bundler never tries to resolve the file before gen has written it.
const url = new URL("./.stackra/tsdown.config.ts", import.meta.url);
const generated = existsSync(url) ? (await import(url.href)).default : {};

export default {
  ...generated,
  ...library(
    {
      index: "src/core/index.ts",
      contracts: "src/contracts/index.ts",
      form: "src/form/index.ts",
      node: "src/node/ui.module.ts",
      react: "src/react/index.ts",
      "rich-text": "src/react/rich-text-editor/index.ts",
      native: "src/native/index.ts",
      testing: "src/testing/fakes/fake-confirmation-provider.tsx",
    },
    // The native entry's lazy optional peers, kept as literal requires for Metro (STA-1722).
    {
      decorators: true,
      // An optional peer (package.json), so external like every peer; named here too because rolldown must leave the
      // probe's literal require alone even if the peer list changes (STA-3590).
      external: ["@gorhom/bottom-sheet"],
      optionalRequires: [
        // heroui-native's optional peer, probed by isBottomSheetInstalled (STA-3590).
        "@gorhom/bottom-sheet",
        "@shopify/react-native-skia",
        "expo-clipboard",
        "expo-document-picker",
        "expo-haptics",
        "expo-image-picker",
        "expo-video",
        "victory-native",
      ],
    },
  ),
};
