/**
 * Stackra file contract:
 * Purpose: `readSurface(root, surface)`, one surface of the product's root `runway.yaml` (`surfaces.<surface>`: its
 *          `shell`, `packages`, seed `content` and `delivery`) with the local API gateway port
 *          (`environments.dev.infra.gateway.port`) and the product key.
 * Boundary: reads `<root>/runway.yaml` only. Refuses a surface it cannot serve in a shell (no `shell`: an ops
 *           `contributes` entry; neither `packages` nor `content` on a product's line; a `delivery` other than `edge`
 *           or `static`), naming why; never guesses a shell. A surface on a Stackra line may name no packages: gen
 *           writes its bundle from the services' recorded resources (ADR 0515).
 * Runtime: node
 * Governing contract: ADR 0436 (decision 6); app-shells sections 8.2, 8.3 and 15 point 2; ADR 0441 (root runway
 *                     surfaces; amendment of 2026-12-04); ADR 0515 (decision 2); the root runway schema (stackra-06).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parse } from "yaml";

import { parseShellRef } from "#node/dev-surface/functions/parse-shell-ref.function";
import type { RootSurface } from "#node/dev-surface/types/root-surface.type";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { STACKRA_LINE_OWNER } from "#node/product/constants/stackra-line-owner.constant";

/** The root runway fields the dev command reads. */
type RootRunway = {
  readonly product?: { key?: unknown };
  readonly surfaces?: Record<
    string,
    {
      shell?: unknown;
      packages?: unknown;
      content?: unknown;
      preset?: unknown;
      delivery?: unknown;
    } | null
  >;
  readonly environments?: { dev?: { infra?: { gateway?: { port?: unknown } } } };
};

/**
 * The surface `surface` of the root runway at `root`.
 *
 * @param root - the product repository root.
 * @param surface - the surface key (`console`).
 * @throws CliUsageError when there is no root runway, no such surface, or the surface has no shell or packages.
 * @example
 * readSurface("/repo/mezzora", "console");
 * // { shell: { owner: "os", name: "console", line: 3 }, packages: ["@figentra/mezzora-console-ui"], gatewayPort: 4000 }
 */
export function readSurface(root: string, surface: string): RootSurface {
  const file = join(root, "runway.yaml");
  if (!existsSync(file)) {
    throw new CliUsageError(
      "--surface runs at the product root, beside the root runway.yaml (none here)",
    );
  }
  const runway = (parse(readFileSync(file, "utf8")) ?? {}) as RootRunway;
  const surfaces = runway.surfaces ?? {};
  const entry = surfaces[surface];
  if (entry === undefined || entry === null) {
    const known = Object.keys(surfaces);
    throw new CliUsageError(
      known.length === 0
        ? "runway.yaml declares no surfaces"
        : `unknown surface: ${surface} (runway.yaml has ${known.join(", ")})`,
    );
  }
  if (typeof entry.shell !== "string") {
    throw new CliUsageError(
      `surface ${surface} names no shell: an ops contribution runs in the OS ops release, landing content is imported into experience`,
    );
  }
  const packages = Array.isArray(entry.packages)
    ? entry.packages.filter((name): name is string => typeof name === "string")
    : [];
  const content = typeof entry.content === "string" ? entry.content : undefined;
  const shell = parseShellRef(entry.shell);
  // A landing site may be seed content only: the shell draws the documents with the OS blocks. A Stackra line needs
  // neither: gen writes its bundle from the services' recorded resources (ADR 0515 decision 3).
  if (packages.length === 0 && content === undefined && shell.owner !== STACKRA_LINE_OWNER.owner)
    throw new CliUsageError(`surface ${surface} lists no packages and no content`);
  const delivery = entry.delivery;
  if (delivery !== undefined && delivery !== "edge" && delivery !== "static")
    throw new CliUsageError(
      `surface ${surface} has delivery: ${String(delivery)}; a surface is delivered from the edge or static`,
    );
  const port = runway.environments?.dev?.infra?.gateway?.port;
  return {
    shell,
    packages,
    gatewayPort: typeof port === "number" ? port : undefined,
    product: typeof runway.product?.key === "string" ? runway.product.key : undefined,
    content,
    ...(typeof entry.preset === "string" ? { preset: entry.preset } : {}),
    ...(delivery === undefined ? {} : { delivery }),
  };
}
