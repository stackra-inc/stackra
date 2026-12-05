/**
 * Stackra file contract:
 * Purpose: build config of @stackra/blocks: one tsdown entry per package.json export (`./answer` is `answer`, the web
 *          `./assistant` is `assistant`, the phone `./native/assistant` is `native-assistant`), naming the stand-in
 *          barrels until gen writes the entry barrels (ADR 0294 decision 15, STA-339).
 * Boundary: build configuration only; spreads gen's `./.stackra/tsdown.config` and lays this package's own entries
 *           and options over it, so gen keeps this file (ADR 0295 decision 5; STA-1306, STA-1299). Before gen has run
 *           the package's own config builds alone.
 * Runtime: node
 * Governing contract: ADR 0025 (build output); ADR 0538 (decision 32 and its amendment: the `./answer` entry).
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
      answer: "src/answer/index.ts",
      assistant: "src/react/index.ts",
      "native-assistant": "src/native/index.ts",
    },
    { decorators: true },
  ),
};
