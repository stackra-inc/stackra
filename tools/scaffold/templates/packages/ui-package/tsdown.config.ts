/**
 * Stackra file contract:
 * Purpose: build config of {{PACKAGE}}: one tsdown entry per package.json export, each the entry's one hand-written
 *          file (`src/console.tsx`, `src/landing.tsx`, `src/native.tsx`, the ones this package was made with).
 * Boundary: build configuration only. Authored because the shell entries are files of their own, not the folder
 *           barrels gen writes (STA-339); spreads gen's `./.stackra/tsdown.config` when gen has written it, and lays
 *           these entries over it, so gen keeps this file (ADR 0295 decision 5).
 * Runtime: node
 * Governing contract: ADR 0025 (build output); ADR 0436 (decision 4: a surface's packages are built into its bundle).
 */
import { existsSync } from "node:fs";

import { library } from "@stackra/tsdown-config";

// `.stackra/` exists only after `stackra gen`; a runtime URL, so the config bundler never resolves it before then.
const url = new URL("./.stackra/tsdown.config.ts", import.meta.url);
const generated = existsSync(url) ? (await import(url.href)).default : {};

// One entry per export: `./console` builds `dist/console.mjs`, and so on. Add an entry here with its export.
export default { ...generated, ...library({ {{ENTRIES}} }) };
