/**
 * Stackra file contract:
 * Purpose: `runUptimeCommand(argv, io)`, the `stackra-uptime` command, the CLI fallback for the uptime monitors when
 *          the Better Stack MCP tools do not load (STA-3706): `plan` prints the monitors the root runway's
 *          `observability.uptime` declares (as `uptimeMonitorSpec` builds them, the same definition the Pulumi program
 *          and the MCP path apply), `list` prints the account's monitors and their status, and `apply [--dry-run]`
 *          creates the missing ones and updates the changed ones (`applyUptimeMonitors`). Exit 0 on success, 1 on a
 *          refused call or a monitor that is down after `list`, 2 on a usage error or a missing token.
 * Boundary: reads the root runway through the caller's `readRoot`, and the token from `BETTERSTACK_UPTIME_API_TOKEN` in
 *           the environment only: run it under the vault (`infisical run --env=<env> --path=/ops -- stackra-uptime
 *           apply`), never with a token in a file or an argument. Prints names, URLs and statuses, never the token.
 * Runtime: node
 * Governing contract: ADR 0185 (decision 1); ADR 0184; ADR 0173 (secrets come from the vault); STA-3706.
 */
import type { RootRunway } from "@stackra/runway";

import { observabilityPlan } from "#core/functions/observability-plan.function";
import { uptimeMonitorSpec } from "#core/functions/uptime-monitor-spec.function";
import { applyUptimeMonitors } from "#node/functions/apply-uptime-monitors.function";
import { listUptimeMonitors } from "#node/functions/list-uptime-monitors.function";

/** The environment variable that holds the Better Stack Uptime API token. */
const TOKEN = "BETTERSTACK_UPTIME_API_TOKEN";

/** How to use the command. */
const USAGE =
  "usage: stackra-uptime plan | list | apply [--dry-run]\n" +
  `  plan   the monitors runway.yaml's observability.uptime declares\n` +
  `  list   the account's monitors and their status (needs ${TOKEN})\n` +
  `  apply  create the missing monitors and update the changed ones (needs ${TOKEN}); --dry-run only reports\n`;

/**
 * Runs one `stackra-uptime` command.
 *
 * @param argv - the arguments after the command name.
 * @param io - the environment, the root runway reader, the output streams and, for a test, a fetch.
 * @returns the exit code.
 * @example
 * process.exitCode = await runUptimeCommand(process.argv.slice(2), { env: process.env, readRoot, out, err });
 */
export async function runUptimeCommand(
  argv: readonly string[],
  io: {
    readonly env: Readonly<Record<string, string | undefined>>;
    readonly readRoot: () => RootRunway;
    readonly out: (line: string) => void;
    readonly err: (line: string) => void;
    readonly fetch?: typeof fetch;
  },
): Promise<number> {
  const [command, ...flags] = argv;
  const unknown = flags.filter((flag) => !(command === "apply" && flag === "--dry-run"));
  if (command === undefined || !["plan", "list", "apply"].includes(command) || unknown.length > 0) {
    io.err(USAGE);
    return 2;
  }
  const specs = () => {
    const root = io.readRoot();
    const plan = observabilityPlan(root, { apps: {}, services: [] });
    return plan.uptime.map((target) => uptimeMonitorSpec(root.project, target));
  };
  if (command === "plan") {
    for (const spec of specs())
      io.out(`${spec.pronounceable_name}  ${spec.monitor_type}  ${spec.url}`);
    return 0;
  }
  const token = io.env[TOKEN] ?? "";
  if (token === "") {
    io.err(
      `${TOKEN} is not set: run under the vault, e.g. infisical run --path=/ops -- stackra-uptime ${command}`,
    );
    return 2;
  }
  try {
    if (command === "list") {
      const monitors = await listUptimeMonitors({
        token,
        ...(io.fetch ? { fetch: io.fetch } : {}),
      });
      for (const monitor of monitors) io.out(`${monitor.status}  ${monitor.name}  ${monitor.url}`);
      return monitors.some((monitor) => monitor.status === "down") ? 1 : 0;
    }
    const dryRun = flags.includes("--dry-run");
    const result = await applyUptimeMonitors({
      token,
      specs: specs(),
      dryRun,
      ...(io.fetch ? { fetch: io.fetch } : {}),
    });
    const verb = dryRun ? "would " : "";
    for (const name of result.created) io.out(`${verb}create  ${name}`);
    for (const name of result.updated) io.out(`${verb}update  ${name}`);
    for (const name of result.unchanged) io.out(`unchanged  ${name}`);
    return 0;
  } catch (error) {
    io.err(error instanceof Error ? error.message : String(error));
    return 1;
  }
}
