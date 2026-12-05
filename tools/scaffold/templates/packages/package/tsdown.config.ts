/**
 * Stackra file contract:
 * Purpose: build config of @stackra/{{NAME}}: one tsdown entry per package.json export (core `.` is `index`), each
 *          naming its entry's public file. A new package has no entry yet: the first file of a folder adds its
 *          `exports` key and its entry here together, and `build` has nothing to build before then.
 * Boundary: build configuration only; spreads gen's `./.stackra/tsdown.config` and lays this package's own entries and
 *           the legacy-decorator transform over it, so gen keeps this file and writes no root shim (ADR 0295
 *           decision 5; STA-1306, STA-1299). Before gen has run the package's own config builds alone.
 * Runtime: node
 * Governing contract: ADR 0025 (build output); ADR 0005 (legacy decorators); lesson L156.
 */
import { existsSync } from "node:fs";

import { library } from "@stackra/tsdown-config";

// `.stackra/` exists only after `stackra gen`, and `build` does not wait for gen (the CLI that runs gen builds first).
// A runtime URL, so a config bundler never tries to resolve the file before gen has written it.
const url = new URL("./.stackra/tsdown.config.ts", import.meta.url);
const generated = existsSync(url) ? (await import(url.href)).default : {};

// Each entry names its public file, such as `index: "src/core/index.ts"`, added with its package.json export.
export default { ...generated, ...library({}, { decorators: true }) };
