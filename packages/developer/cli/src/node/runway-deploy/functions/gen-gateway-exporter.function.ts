/**
 * Stackra file contract:
 * Purpose: `genGatewayExporter()`, gen's `GatewayExporter` that the CLI injects into Runway (STA-3827): it writes the
 *          product's API gateway module gen emits (`emitGatewayWorker`) for Runway's plan at
 *          `WORKER_GATEWAY.files.entry` below the repository root, which Runway's deploy config names as `main`.
 * Boundary: writes one file under the root's gitignored `.stackra/gateway/`; reads nothing. Runway never imports gen,
 *           so this is the one place the two meet; gen's `GATEWAY_FILES.entry` and Runway's path are held equal by the
 *           contract test beside it.
 * Runtime: node
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { emitGatewayWorker } from "@stackra/gen";
import { WORKER_GATEWAY } from "@stackra/runway";
import type { GatewayExporter } from "@stackra/runway";

/**
 * gen's gateway writer.
 *
 * @example
 * await genGatewayExporter()(repositoryRoot, plan); // writes .stackra/gateway/worker.js
 */
export function genGatewayExporter(): GatewayExporter {
  return async (root, plan) => {
    const file = emitGatewayWorker(plan);
    const path = join(root, WORKER_GATEWAY.files.entry);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, file.content);
  };
}
