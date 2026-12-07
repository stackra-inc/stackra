/**
 * Stackra file contract:
 * Purpose: `DEV_COMMAND`, `stackra dev`: the member tool command (`toolCommand("dev")`, unchanged) plus the surface
 *          mode `stackra dev --surface <surface> [--os <checkout>] [--shell <version>] [--shell-origin <url>]
 *          [--api <url>]`, which runs a product surface in its real shell (`runDevSurface`), the mobile mode
 *          `stackra dev --mobile <app> --os <checkout> [--device <udid>]` (`runDevMobile`), and `stackra dev --product
 *          --os <checkout>`, every surface and mobile app of the root runway at once (`runDevProduct`). Any mode takes
 *          `--tunnel`: the developer machine's Cloudflare Tunnel runs beside it and stops with it (`startTunnel`).
 *          The member mode runs the quick doctor first (`devReady`) and stops early when the machine is not ready, then
 *          writes `.stackra/dev/ports.json` (`writeDevFacts`, lane from `STACKRA_LANE`) and starts the dev compose of
 *          the root runway's `environments.dev.infra` (`startDevInfra`: Valkey, SeaweedFS, Mailpit, ClamAV, …;
 *          `--opt-in <name>[,<name>]` adds `when: opt-in` blocks, `--no-infra` skips it) before the tool starts. The
 *          opt-in list is `--opt-in`, not `--infra`, because `--infra` beside `--no-infra` would be its negation
 *          (STA-2883, the console refuses declaring both).
 *          The member mode reads where the services run from runway.yaml (`devServiceRuntime`): when the dev
 *          environment sends services to Cloudflare Workers (`environments.dev.destinations.services:
 *          cloudflare-workers`, which `stackra create --target workers` writes), no Docker is needed or started: the
 *          quick doctor skips the Docker engine, the dev compose is not started, and a service member runs on local
 *          workerd (`runDevWorker`: `wrangler dev` with hot reload, PGlite or `DATABASE_URL`, local queues and the Cron
 *          Triggers fired every minute). Any other dev environment keeps the self-hosted runtime and its compose.
 * Boundary: data plus dispatch; a surface flag without `--surface` is a usage error, never ignored, and so is an infra
 *           flag in the surface, mobile or product mode. A member run that turbo started from the root run
 *           (`TURBO_HASH` set) leaves the dev compose to that outer run, so the members never race to start it. On the
 *           Workers dev runtime `--opt-in` is a usage error (there is no compose to add blocks to). Every mode runs
 *           with `STACKRA_ENVIRONMENT=dev` set explicitly when it is unset or empty (nothing reads an unset value as
 *           local); a value that is set is kept.
 * Runtime: node
 * Governing contract: ADR 0436 (decision 6); app-shells section 15 point 2; ADR 0282 (decision 3); ADR 0290
 *                     (decisions 4 and 5); STA-1952 spec FR-019; ADR 0199 (decision 3); STA-2664 (item 6); ADR 0542
 *                     (decision 1); STA-3294 (Q10: `stackra dev` on Workers with no Docker).
 */
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";

import { DevServiceRuntime } from "@stackra/runway";
import { writeDevFacts } from "@stackra/runway/node";

import { DEV_INFRA_FILES } from "#node/dev-infra/constants/dev-infra-files.constant";
import { startDevInfra } from "#node/dev-infra/functions/start-dev-infra.function";
import { runDevMobile } from "#node/dev-mobile/functions/run-dev-mobile.function";
import { runDevProduct } from "#node/dev-product/functions/run-dev-product.function";
import { runDevSurface } from "#node/dev-surface/functions/run-dev-surface.function";
import { devServiceRuntime } from "#node/dev-worker/functions/dev-service-runtime.function";
import { runDevWorker } from "#node/dev-worker/functions/run-dev-worker.function";
import { startTunnel } from "#node/dev-tunnel/functions/start-tunnel.function";
import { devReady } from "#node/doctor/functions/dev-ready.function";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { readMember } from "#node/functions/read-member.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import { toolCommand } from "#node/functions/tool-command.function";
import type { CliCommand } from "#node/types/cli-command.type";
import type { CliContext } from "#node/types/cli-context.type";

/** The member tool command `dev` the surface mode extends. */
const MEMBER_DEV = toolCommand(
  "dev",
  "Generate, then serve the member (--target picks an app target)",
);

/** The flags only the surface mode takes. */
const SURFACE_FLAGS = ["os", "shell", "shell-origin", "api", "device"] as const;

/** The flags only the member mode takes. */
const INFRA_FLAGS = ["opt-in", "no-infra"] as const;

/**
 * Starts the dev compose for a member or root run, unless `--no-infra` or a turbo-started member run.
 *
 * @returns the exit code; 0 when there is nothing to start.
 */
async function devInfra(context: CliContext, root: string, lane: number): Promise<number> {
  if (context.values["no-infra"] === true) {
    // The members' runs then get no container variables either.
    rmSync(join(root, DEV_INFRA_FILES.state), { force: true });
    return 0;
  }
  // A member run turbo started from the root run: that outer run started the containers already.
  if (process.env["TURBO_HASH"] !== undefined) return 0;
  const raw = context.values["opt-in"];
  const optIn =
    typeof raw === "string"
      ? raw
          .split(",")
          .map((name) => name.trim())
          .filter((name) => name !== "")
      : [];
  return startDevInfra(root, { lane, optIn }, context.io);
}

/** Runs the mode the flags pick. */
async function runMode(context: CliContext): Promise<number> {
  const mode = ["product", "mobile", "surface"].find((flag) => context.values[flag] !== undefined);
  const infraFlag = INFRA_FLAGS.find((flag) => context.values[flag] !== undefined);
  if (mode !== undefined && infraFlag !== undefined)
    throw new CliUsageError(`--${infraFlag} runs in the member mode only, not with --${mode}`);
  if (context.values["product"] === true) return runDevProduct(context);
  if (context.values["mobile"] !== undefined) return runDevMobile(context);
  if (context.values["surface"] !== undefined) return runDevSurface(context);
  const stray = SURFACE_FLAGS.find((flag) => context.values[flag] !== undefined);
  if (stray !== undefined)
    throw new CliUsageError(`--${stray} needs --surface <surface>, --mobile <app> or --product`);
  // Where the services run comes from runway.yaml: on the Workers dev runtime nothing needs or starts Docker.
  const worker = devServiceRuntime(context.cwd) === DevServiceRuntime.Worker;
  if (worker && context.values["opt-in"] !== undefined)
    throw new CliUsageError(
      "--opt-in adds dev compose blocks, but the dev environment runs services on Workers, which starts no compose",
    );
  // STACKRA_LANE picks the lane: the pre-flight probes that lane's ports, and the facts give them to the member tool.
  const lane = Number(process.env["STACKRA_LANE"] ?? 0);
  if (!(await devReady(context.cwd, context.io, lane, worker ? { docker: false } : {}))) return 1;
  // The member tool reads the facts (`devServer`, `devPorts`), so they exist before it starts.
  const root = workspaceRoot(context.cwd);
  if (existsSync(join(root, "runway.yaml"))) {
    writeDevFacts(root, lane);
    if (worker) {
      // No containers: the members' runs get no container variables either.
      rmSync(join(root, DEV_INFRA_FILES.state), { force: true });
    } else {
      const code = await devInfra(context, root, lane);
      if (code !== 0) return code;
    }
  }
  // A service member on the Workers dev runtime runs on local workerd; the root fans out through turbo as before.
  const atRoot = existsSync(join(context.cwd, "pnpm-workspace.yaml"));
  if (worker && !atRoot && readMember(context.cwd).layout === "service")
    return runDevWorker(context);
  return MEMBER_DEV.run(context);
}

/** The `stackra dev` command definition. */
export const DEV_COMMAND: CliCommand = {
  ...MEMBER_DEV,
  summary:
    "Generate, then serve the member (--target picks an app target; --surface runs a product surface in its shell)",
  usage: `${MEMBER_DEV.usage} [--opt-in <name>[,<name>]] [--no-infra]\n       stackra dev --surface <surface> [--os <checkout>] [--shell <version>] [--shell-origin <url>] [--api <url>]\n       stackra dev --mobile <app> --os <checkout> [--device <udid>]\n       stackra dev --product --os <checkout> [--device <udid>]\n       any of these with --tunnel: this machine's Cloudflare Tunnel runs beside it (CLOUDFLARE_TUNNEL_TOKEN in the environment, set for this run only)\n       when runway.yaml sends dev services to cloudflare-workers, a service runs on local workerd with no Docker (DATABASE_URL, else PGlite)`,
  options: {
    ...MEMBER_DEV.options,
    surface: { type: "string" },
    os: { type: "string" },
    shell: { type: "string" },
    "shell-origin": { type: "string" },
    api: { type: "string" },
    mobile: { type: "string" },
    product: { type: "boolean" },
    device: { type: "string" },
    tunnel: { type: "boolean" },
    "opt-in": { type: "string" },
    "no-infra": { type: "boolean" },
  },
  async run(context) {
    // A dev run says it is local; what it starts inherits the name instead of guessing it.
    process.env["STACKRA_ENVIRONMENT"] ||= "dev";
    const tunnel =
      context.values["tunnel"] === true ? startTunnel(process.env, context.io) : undefined;
    try {
      return await runMode(context);
    } finally {
      tunnel?.stop();
    }
  },
};
