/**
 * Stackra file contract:
 * Purpose: `EngineFetchCommand`, `stackra engine fetch`: downloads the pinned engine into the per-user cache, checks
 *          it against the pinned SHA-256 and its version, and prints where it is, so a machine can work offline
 *          afterwards (`stackra dev` does the same on first use). Inside a workspace it also checks the app's engine
 *          pin in the root package.json (refused when it names another version; a warning for the deprecated key).
 *          The `--json` data is the binary, its version and where it came from.
 * Boundary: writes only the engine cache (`deliverEngine`). Exits 1 with the reason and the next step when the engine
 *           cannot be delivered (no network and an empty cache, a bad checksum naming both hashes, another version).
 *           User-facing text says "the engine".
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, ruling 6, step 5 (V6, R16) and step 8.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import { Command, type CommandIo } from "@stackra/console";

import { checkAppEnginePin } from "#node/engine/functions/check-app-engine-pin.function";
import { deliverEngine } from "#node/engine/functions/deliver-engine.function";
import type { EngineDelivery } from "#node/engine/types/engine-delivery.type";
import { workspaceRoot } from "#node/functions/workspace-root.function";

/** Delivers the pinned engine. */
export class EngineFetchCommand extends Command({
  name: "engine:fetch",
  description: "Download and verify the pinned engine into the user cache, for offline work",
  bin: true,
}) {
  /** Delivers the engine and says where it is. */
  async handle(io: CommandIo): Promise<EngineDelivery> {
    const root = workspaceRoot(io.cwd);
    // Only a workspace has an app pin to compare; outside one the CLI's pin alone decides.
    if (existsSync(join(root, "pnpm-workspace.yaml"))) {
      const deprecation = checkAppEnginePin(root);
      if (deprecation !== undefined) io.output.warn(deprecation.replace(/^stackra: /, ""));
    }
    const delivery = await deliverEngine({ log: (line) => io.output.info(line) });
    io.output.success(
      delivery.source === "download"
        ? `the engine ${delivery.version} is delivered: ${delivery.binary}`
        : `the engine ${delivery.version} is ready (${delivery.source === "cache" ? "already in the cache" : "from STACKRA_ENGINE_BINARY"}): ${delivery.binary}`,
    );
    return delivery;
  }
}
