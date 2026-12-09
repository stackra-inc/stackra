/**
 * Stackra file contract:
 * Purpose: `runDns(options)`, the body of `runway dns <action>` and the function the DNS stage of `runway up` calls
 *          (STA-3856, owner ruling 2026-12-09 "yes runway owns dns"). It reads the environment's tunnel hostnames
 *          from the root runway (`tunnelHostsOf`), reads from Cloudflare the records at each hostname, the records of
 *          the same zones that carry this project's and environment's mark, and each tunnel's configuration, and
 *          plans (`planDns`). Then:
 *          - `plan`: prints every line (create, adopt, update, delete, refuse, keep) and writes nothing;
 *          - `apply`: prints the same lines, refuses the whole run before any write when one is `refuse`, else writes
 *            in an order that never routes a hostname to nothing: removed records first, then each changed tunnel
 *            configuration (one write per tunnel), then the records it creates, adopts or updates. A second apply
 *            finds everything `keep` and writes nothing;
 *          - `drift`: prints what differs and exits 1 when anything does;
 *          - `status`: one row per declared hostname with its record's and its rule's state.
 * Boundary: a runway with no `providers.cloudflare.tunnels` block makes no API call and plans nothing. Credentials
 *           are read by NAME from `env` by the drivers (`CLOUDFLARE_API_TOKEN_READ` for reads when set,
 *           `CLOUDFLARE_API_TOKEN` for writes); the account is `providers.cloudflare.accountId` when it is a plain id,
 *           else `CLOUDFLARE_ACCOUNT_ID`. Every printed line names hosts, targets and ids, never a credential. A
 *           production apply needs the owner's `--confirm <project>-production`. Agents and tests never apply against
 *           a real account (ADR 0352 decision 6): tests pass memory ports.
 * Runtime: node
 * Governing contract: STA-3856; ADR 0352 (decision 6: plan before apply); ADR 0173 (secrets by name).
 */
import { join } from "node:path";

import { RUNWAY_DNS } from "#core/constants/runway-dns.constant";
import { DnsChangeKind } from "#core/enums/dns-change-kind.enum";
import { RunwayKind } from "#core/enums/runway-kind.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { deployConfirmation } from "#core/functions/deploy-confirmation.function";
import { dnsMarkOf } from "#core/functions/dns-mark-of.function";
import { dnsPlanLines } from "#core/functions/dns-plan-lines.function";
import { planDns } from "#core/functions/plan-dns.function";
import { tunnelHostsOf } from "#core/functions/tunnel-hosts-of.function";
import type { DnsPlan } from "#core/types/dns-plan.type";
import type { DnsRecord } from "#core/types/dns-record.type";
import type { TunnelConfig } from "#core/types/tunnel-config.type";
import { CloudflareApiDnsRecordsDriver } from "#node/drivers/cloudflare-api-dns-records.driver";
import { CloudflareApiTunnelConfigsDriver } from "#node/drivers/cloudflare-api-tunnel-configs.driver";
import { readRunway } from "#node/functions/read-runway.function";
import type { DnsRunOptions } from "#node/types/dns-run-options.type";
import type { DnsRunReport } from "#node/types/dns-run-report.type";

/** A Cloudflare zone or account id. */
const CLOUDFLARE_ID = /^[0-9a-f]{32}$/;

/** The plain id a zone entry states, if any. */
function idOf(value: unknown): string | undefined {
  const raw = typeof value === "object" && value !== null ? (value as { id?: unknown }).id : value;
  return typeof raw === "string" && CLOUDFLARE_ID.test(raw) ? raw : undefined;
}

/** One row per declared hostname: `id.staging.figentra.com: record adopt, ingress create`. */
function statusLines(plan: DnsPlan): string[] {
  const rows = new Map<string, string[]>();
  for (const change of plan.changes) {
    const row = rows.get(change.hostname) ?? [];
    row.push(`${change.subject} ${change.kind}`);
    rows.set(change.hostname, row);
  }
  return [...rows.entries()].map(([hostname, states]) => `${hostname}: ${states.join(", ")}`);
}

/**
 * Runs one `runway dns` action.
 *
 * @throws RunwayInvalidError when the runway is invalid, a production apply lacks its confirmation, or an apply's plan
 *         holds a `refuse` line (nothing is written then).
 * @throws RunwayUnresolvedError when no account id is known, or Cloudflare refuses a request.
 * @example
 * const report = await runDns({ action: "plan", root, environment: "staging", log: console.log });
 * report.plan.changes.map((change) => change.kind); // ["adopt", "create"]
 */
export async function runDns(options: DnsRunOptions): Promise<DnsRunReport> {
  const { action, environment, log } = options;
  const runway = options.runway ?? readRunway(join(options.root, "runway.yaml"), RunwayKind.Root);
  const env = options.env ?? process.env;
  const owner = { project: runway.project, environment };
  const cloudflare = runway.providers?.cloudflare;
  const declared = Object.values(cloudflare?.tunnels ?? {});

  if (declared.length === 0) {
    const plan: DnsPlan = {
      environment,
      mark: dnsMarkOf(owner.project, environment),
      changes: [],
      tunnels: [],
    };
    const lines = [
      `dns ${environment}: no tunnel hostname declared (providers.cloudflare.tunnels)`,
    ];
    for (const line of lines) log(line);
    return { plan, lines, applied: 0, exitCode: 0 };
  }

  if (
    action === "apply" &&
    environment === "production" &&
    options.confirm !== deployConfirmation(runway, environment)
  )
    throw new RunwayInvalidError("runway dns apply", [
      {
        path: "--confirm",
        message: `a production apply needs --confirm ${deployConfirmation(runway, environment)}`,
      },
    ]);

  const hosts = tunnelHostsOf(runway, environment);
  const records =
    options.ports?.records ?? Object.assign(new CloudflareApiDnsRecordsDriver(), { env });
  const tunnels =
    options.ports?.tunnels ?? Object.assign(new CloudflareApiTunnelConfigsDriver(), { env });
  const accountId = idOf(cloudflare?.accountId) ?? idOf(env["CLOUDFLARE_ACCOUNT_ID"]);
  if (accountId === undefined)
    throw new RunwayUnresolvedError(
      "runway dns: no Cloudflare account id: state providers.cloudflare.accountId, or set CLOUDFLARE_ACCOUNT_ID",
    );

  // The zones any tunnel hostname sits under, in any environment: a hostname removed from this environment is found
  // by its mark there.
  const zoneEntries = Object.entries(cloudflare?.zones ?? {});
  const used = zoneEntries.filter(([zone]) =>
    declared.some((tunnel) =>
      tunnel.hostnames.some((entry) => entry.hostname.endsWith(`.${zone}`)),
    ),
  );
  const zoneIds = new Map<string, string>();
  for (const [zone, value] of used)
    // oxlint-disable-next-line no-await-in-loop -- reason: a handful of zones, each looked up once
    zoneIds.set(zone, idOf(value) ?? (await records.zoneIdOf(zone)));

  const resolved = hosts.map((host) => ({ ...host, zoneId: zoneIds.get(host.zone) ?? "" }));
  const atHost = new Map<string, readonly DnsRecord[]>();
  for (const host of resolved)
    // oxlint-disable-next-line no-await-in-loop -- reason: one small read per declared hostname
    atHost.set(host.hostname, await records.list(host.zoneId, host.hostname));
  const mark = dnsMarkOf(owner.project, environment);
  const marked: DnsRecord[] = [];
  for (const zoneId of new Set(zoneIds.values()))
    // oxlint-disable-next-line no-await-in-loop -- reason: one read per zone
    marked.push(...(await records.listCommented(zoneId, mark)));

  // Every tunnel a declared hostname uses, and every tunnel a marked record still points at.
  const tunnelIds = new Set(hosts.map((host) => host.tunnelId));
  for (const record of marked)
    if (record.type === "CNAME" && record.content.endsWith(RUNWAY_DNS.tunnelSuffix))
      tunnelIds.add(record.content.slice(0, -RUNWAY_DNS.tunnelSuffix.length));
  const configs = new Map<string, TunnelConfig>();
  for (const tunnelId of tunnelIds)
    // oxlint-disable-next-line no-await-in-loop -- reason: one read per tunnel
    configs.set(tunnelId, await tunnels.read(accountId, tunnelId));

  const plan = planDns(resolved, { records: atHost, marked, tunnels: configs, accountId }, owner);
  const lines = dnsPlanLines(plan);
  const changed = plan.changes.filter((change) => change.kind !== DnsChangeKind.Keep);

  if (action === "status") {
    for (const line of statusLines(plan)) log(line);
    return { plan, lines, applied: 0, exitCode: 0 };
  }
  if (action === "drift") {
    const drifted = dnsPlanLines({ ...plan, changes: changed });
    if (changed.length === 0) log(`dns ${environment}: no drift`);
    else for (const line of drifted) log(line);
    return { plan, lines, applied: 0, exitCode: changed.length > 0 ? 1 : 0 };
  }
  for (const line of lines) log(line);
  if (action === "plan") return { plan, lines, applied: 0, exitCode: 0 };

  // apply: a refusal stops the whole run before anything is written.
  const refused = plan.changes.filter((change) => change.kind === DnsChangeKind.Refuse);
  if (refused.length > 0)
    throw new RunwayInvalidError(
      "runway dns apply",
      refused.map((change) => ({
        path: `${change.hostname} ${change.subject}`,
        message: change.detail,
      })),
    );
  let applied = 0;
  const say = (kind: string, subject: string, hostname: string): void => {
    applied += 1;
    log(`applied: ${kind} ${subject} ${hostname}`);
  };
  // 1. Records no longer declared go first, so no hostname resolves to a rule that is about to go.
  for (const change of plan.changes)
    if (
      change.subject === "record" &&
      change.kind === DnsChangeKind.Delete &&
      change.record !== undefined &&
      change.recordId !== undefined
    ) {
      // oxlint-disable-next-line no-await-in-loop -- reason: writes run in the plan's order
      await records.remove(change.record.zoneId, change.recordId);
      say(change.kind, change.subject, change.hostname);
    }
  // 2. Each changed tunnel configuration, once: its rules are in place before any new record points at it.
  for (const tunnel of plan.tunnels) {
    // oxlint-disable-next-line no-await-in-loop -- reason: writes run in the plan's order
    await tunnels.write(tunnel.accountId, tunnel.tunnelId, tunnel.config);
    for (const change of plan.changes)
      if (
        change.subject === "ingress" &&
        change.tunnel === tunnel.tunnel &&
        change.kind !== DnsChangeKind.Keep
      )
        say(change.kind, change.subject, change.hostname);
  }
  // 3. The records Runway creates, adopts or updates.
  for (const change of plan.changes) {
    if (change.subject !== "record" || change.record === undefined) continue;
    if (change.kind === DnsChangeKind.Create) {
      // oxlint-disable-next-line no-await-in-loop -- reason: writes run in the plan's order
      await records.create(change.record);
      say(change.kind, change.subject, change.hostname);
    } else if (
      (change.kind === DnsChangeKind.Adopt || change.kind === DnsChangeKind.Update) &&
      change.recordId !== undefined
    ) {
      // oxlint-disable-next-line no-await-in-loop -- reason: writes run in the plan's order
      await records.update(change.recordId, change.record);
      say(change.kind, change.subject, change.hostname);
    }
  }
  log(`dns ${environment}: ${applied} change(s) applied`);
  return { plan, lines, applied, exitCode: 0 };
}
