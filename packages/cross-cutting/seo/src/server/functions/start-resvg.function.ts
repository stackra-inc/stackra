/**
 * Stackra file contract:
 * Purpose: `startResvg`, resvg's WebAssembly started once per Node process from the file its package ships, for the
 *          two server renderers that rasterise SVG: `renderOgImage` (share cards) and `renderIconPng` (site icons).
 * Boundary: internal to `./server`; Node only (it reads the file through `node:fs`). A failed start is forgotten, so
 *           the next call tries again instead of keeping the failure.
 * Runtime: node
 * Governing contract: ADR 0301 (decision 7); STA-3788.
 */
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

import { initWasm } from "@resvg/resvg-wasm";

/** resvg's start, once per process. */
let started: Promise<void> | undefined;

/**
 * Starts resvg from its packaged WebAssembly; later calls share the first start.
 *
 * @throws Error when the WebAssembly file cannot be read or compiled.
 */
export function startResvg(): Promise<void> {
  started ??= readFile(createRequire(import.meta.url).resolve("@resvg/resvg-wasm/index_bg.wasm"))
    .then((wasm) => initWasm(wasm))
    .catch((error: unknown) => {
      started = undefined;
      throw error;
    });
  return started;
}
