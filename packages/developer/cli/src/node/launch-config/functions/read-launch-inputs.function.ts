/**
 * Stackra file contract:
 * Purpose: `readLaunchInputs(root)`, the launch file's inputs from a repository: the root runway's web surfaces in
 *          declaration order and every `apps/` and `workers/` member whose runway declares a dev port
 *          (`environments.dev.port`, else `environments.dev.mobile.metroPort`), with its package name and whether it
 *          is a Worker (`wrangler.jsonc`).
 *          The services are one server, the API: when a `services/` member exists and the root runway's `dev`
 *          environment names `infra.gateway.port`, the app's dev command serves them all there, named
 *          `<project>-api` (plan item A24: a services-only app otherwise had an empty launch file, so Claude found no
 *          server to start).
 * Boundary: reads the runway files (`readRunways`), each member's `package.json` and the folder; never validates a
 *           runway (that is `checkRunwayFiles`). A service's own runway port is never used: the gateway fronts it.
 * Runtime: node
 * Governing contract: ADR 0296 (decision 1); ADR 0441 (decision 3); ADR 0284 (`workers/`); STA-2081; STA-2877
 *                     plan item A24.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { readRunways } from "@stackra/runway/node";

import type { LaunchApi } from "#node/launch-config/types/launch-api.type";
import type { LaunchInputs } from "#node/launch-config/types/launch-inputs.type";
import type { LaunchMember } from "#node/launch-config/types/launch-member.type";

/** The member roots that run a dev server Claude can open. */
const SERVED_ROOTS = new Set(["apps", "workers"]);

/** The CLI member in core; a product runs the installed `stackra` instead. */
const CLI_DIR = "packages/developer/cli";

/** The dev environment of a parsed member runway. */
type DevEnvironment = {
  readonly port?: unknown;
  readonly mobile?: { readonly metroPort?: unknown };
};

/** The root runway facts the API server needs. */
type RootRunway = {
  readonly project?: unknown;
  readonly surfaces?: Record<string, unknown>;
  readonly environments?: {
    readonly dev?: { readonly infra?: { readonly gateway?: { readonly port?: unknown } } };
  };
};

/** The API server of `root`, or undefined without a service member or a dev gateway port. */
function apiOf(root: string, runway: RootRunway | null): LaunchApi | undefined {
  const port = runway?.environments?.dev?.infra?.gateway?.port;
  if (typeof port !== "number") return undefined;
  const services = join(root, "services");
  // A service is a folder of `services/` with a package.json, whether or not it has a runway of its own.
  const hasService =
    existsSync(services) &&
    readdirSync(services, { withFileTypes: true }).some(
      (entry) => entry.isDirectory() && existsSync(join(services, entry.name, "package.json")),
    );
  if (!hasService) return undefined;
  const project =
    typeof runway?.project === "string" && runway.project !== "" ? runway.project : "app";
  return { name: `${project}-api`, port };
}

/**
 * The launch inputs of the repository at `root`.
 *
 * @example
 * readLaunchInputs(root).members.map((member) => member.key); // ["docs", "mobile"]
 */
export function readLaunchInputs(root: string): LaunchInputs {
  const runways = readRunways(root);
  const rootRunway = runways.root as RootRunway | null;
  const surfaces = Object.keys(rootRunway?.surfaces ?? {}).filter((key) => key !== "ops");
  const api = apiOf(root, rootRunway);
  const members: LaunchMember[] = [];
  for (const { member, folder, runway } of runways.members) {
    if (folder === undefined || !SERVED_ROOTS.has(folder)) continue;
    const dev = (runway as { readonly environments?: { readonly dev?: DevEnvironment } } | null)
      ?.environments?.dev;
    const port = dev?.port ?? dev?.mobile?.metroPort;
    if (typeof port !== "number") continue;
    const dir = join(root, folder, member);
    const { name } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
      readonly name: string;
    };
    members.push({ key: member, name, port, worker: existsSync(join(dir, "wrangler.jsonc")) });
  }
  return {
    surfaces,
    ...(api === undefined ? {} : { api }),
    members,
    cli: existsSync(join(root, CLI_DIR, "package.json")) ? "local" : "installed",
  };
}
