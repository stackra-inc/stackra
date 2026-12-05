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
 *          the root runway's `environments.dev.infra` (`startDevInfra`: Valkey, SeaweedFS, Mailpit, ClamAV, …; `--infra
 *          <name>[,<name>]` adds `when: opt-in` blocks, `--no-infra` skips it) before the tool starts. While the member
 *          tool runs, the run records itself in the member's `.stackra/dev-session.json` (`writeDevSession`: its pid,
 *          the member folder, the start time and the gateway port, no secret) and removes it when the tool ends, so
 *          `stackra db` can confirm this member's live session (STA-3299). The member mode's `--postgres <url>` (or
 *          `STACKRA_DEV_POSTGRES_URL`) hands the engine an existing Postgres instead of its Docker container
 *          (STA-3294): the doctor checks that server instead of Docker, the run stops when a member still needs a
 *          Docker container or an engine daemon already runs with other database settings (it would be restarted
 *          for every app on the machine), prints the server with its user part redacted, records the mode in the
 *          session record, and the member runs give the engine its four external Postgres settings. A password in
 *          the flag itself draws a warning (it shows in the process list; the variable form does not, review M3). A
 *          member run turbo started (`TURBO_HASH`) reads the root's `--no-infra` from `STACKRA_DEV_NO_INFRA`, which is
 *          ignored outside such a run (review M4, N4). Without
 *          `--postgres`, a service run refuses a daemon a `--postgres` session started (review M1).
 * Boundary: data plus dispatch; a surface flag without `--surface` is a usage error, never ignored, and so is an infra
 *           flag in the surface, mobile or product mode. A member run that turbo started from the root run
 *           (`TURBO_HASH` set) leaves the dev compose to that outer run, so the members never race to start it.
 * Runtime: node
 * Governing contract: ADR 0436 (decision 6); app-shells section 15 point 2; ADR 0282 (decision 3); ADR 0290
 *                     (decisions 4 and 5); STA-1952 spec FR-019; ADR 0199 (decision 3); STA-2664 (item 6); STA-3299;
 *                     STA-3294 (question 10: dev without Docker).
 */
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";

import { writeDevFacts } from "@stackra/runway/node";

import { DEV_INFRA_FILES } from "#node/dev-infra/constants/dev-infra-files.constant";
import { writeDevSession } from "#node/dev-session/functions/write-dev-session.function";
import { startDevInfra } from "#node/dev-infra/functions/start-dev-infra.function";
import { runDevMobile } from "#node/dev-mobile/functions/run-dev-mobile.function";
import { DEV_NO_INFRA_VARIABLE } from "#node/dev-postgres/constants/dev-no-infra-variable.constant";
import { DEV_POSTGRES_VARIABLE } from "#node/dev-postgres/constants/dev-postgres-variable.constant";
import { devPostgresOf } from "#node/dev-postgres/functions/dev-postgres-of.function";
import { devPostgresRefusals } from "#node/dev-postgres/functions/dev-postgres-refusals.function";
import { runDevProduct } from "#node/dev-product/functions/run-dev-product.function";
import { runDevSurface } from "#node/dev-surface/functions/run-dev-surface.function";
import { startTunnel } from "#node/dev-tunnel/functions/start-tunnel.function";
import { devReady } from "#node/doctor/functions/dev-ready.function";
import { DEFAULT_GATEWAY_PORT } from "#node/engine/constants/default-gateway-port.constant";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { devFactsOf } from "#node/functions/dev-facts-of.function";
import { redactDatabaseUrl } from "#node/functions/redact-database-url.function";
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
const INFRA_FLAGS = ["infra", "no-infra", "postgres"] as const;

/**
 * The `when: opt-in` blocks `--infra <name>[,<name>]` asks for.
 *
 * @param context - the run's parsed command line.
 * @returns the block names, trimmed, without empty ones.
 */
function optInOf(context: CliContext): string[] {
  const raw = context.values["infra"];
  return typeof raw === "string"
    ? raw
        .split(",")
        .map((name) => name.trim())
        .filter((name) => name !== "")
    : [];
}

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
  return startDevInfra(root, { lane, optIn: optInOf(context) }, context.io);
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
  // `--postgres <url>` (or the variable a root run hands its member runs): the engine uses that server, not Docker.
  const postgres = devPostgresOf(context.values);
  // A password in argv is readable by every local user for the root run's whole life; the variable is not (M3).
  if (typeof context.values["postgres"] === "string" && postgres?.password !== "")
    context.io.err(
      `stackra dev: the password in --postgres shows in the process list to other users of this machine; set ${DEV_POSTGRES_VARIABLE} instead\n`,
    );
  // STACKRA_LANE picks the lane: the pre-flight probes that lane's ports, and the facts give them to the member tool.
  const lane = Number(process.env["STACKRA_LANE"] ?? 0);
  if (!(await devReady(context.cwd, context.io, lane, postgres))) return 1;
  // The member tool reads the facts (`devServer`, `devPorts`), so they exist before it starts.
  const root = workspaceRoot(context.cwd);
  // Stop before anything starts when a member still needs Docker, or the run would restart a running daemon (in
  // either direction). A member run turbo started gets the root's --no-infra through the variable (M4).
  const refusals = await devPostgresRefusals(root, context.cwd, postgres, {
    lane,
    optIn: optInOf(context),
    // The variable counts only in a member run turbo started from a root `--no-infra` run, where the compose step is
    // the root's too; an exported one elsewhere is ignored, as `devInfra` ignores it (review N4).
    noInfra:
      context.values["no-infra"] === true ||
      (process.env["TURBO_HASH"] !== undefined && process.env[DEV_NO_INFRA_VARIABLE] === "1"),
    turboMember: process.env["TURBO_HASH"] !== undefined,
  });
  for (const line of refusals) context.io.err(`${line}\n`);
  if (refusals.length > 0) return 1;
  if (postgres !== undefined) {
    context.io.out(
      `stackra dev: the engine uses the Postgres at ${redactDatabaseUrl(postgres.url)}, without Docker\n`,
    );
  }
  if (existsSync(join(root, "runway.yaml"))) {
    writeDevFacts(root, lane);
    const code = await devInfra(context, root, lane);
    if (code !== 0) return code;
  }
  // This run records itself for the member, so `stackra db` can tell its live session from a stale one (STA-3299).
  const gateway = devFactsOf(context.cwd)?.infra?.["gateway"]?.port;
  const removeSession = writeDevSession(
    context.cwd,
    typeof gateway === "number" && Number.isInteger(gateway) ? gateway : DEFAULT_GATEWAY_PORT,
    process.pid,
    postgres?.server,
  );
  try {
    return await MEMBER_DEV.run(context);
  } finally {
    removeSession();
  }
}

/** The `stackra dev` command definition. */
export const DEV_COMMAND: CliCommand = {
  ...MEMBER_DEV,
  summary:
    "Generate, then serve the member (--target picks an app target; --surface runs a product surface in its shell)",
  usage: `${MEMBER_DEV.usage} [--infra <name>[,<name>]] [--no-infra] [--postgres <url>]\n       stackra dev --surface <surface> [--os <checkout>] [--shell <version>] [--shell-origin <url>] [--api <url>]\n       stackra dev --mobile <app> --os <checkout> [--device <udid>]\n       stackra dev --product --os <checkout> [--device <udid>]\n       any of these with --tunnel: this machine's Cloudflare Tunnel runs beside it (CLOUDFLARE_TUNNEL_TOKEN in the environment, set for this run only)`,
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
    infra: { type: "string" },
    "no-infra": { type: "boolean" },
    postgres: { type: "string" },
  },
  async run(context) {
    const tunnel =
      context.values["tunnel"] === true ? startTunnel(process.env, context.io) : undefined;
    try {
      return await runMode(context);
    } finally {
      tunnel?.stop();
    }
  },
};
