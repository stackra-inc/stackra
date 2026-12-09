/**
 * Stackra file contract:
 * Purpose: `planDns(hosts, live, owner)`, the DNS plan of one environment (STA-3856, owner ruling 2026-12-09 "yes
 *          runway owns dns"): for each declared tunnel hostname, its DNS record and its tunnel ingress rule diffed with
 *          what Cloudflare holds, then the removals of what Runway made for a hostname the runway no longer declares.
 *          Each line is `create`, `adopt`, `update`, `delete`, `refuse` or `keep` (`DnsChangeKind`):
 *          - record: the declared record is a proxied CNAME `<hostname>` -> `<tunnel id>.cfargotunnel.com` carrying
 *            Runway's mark (`managed-by: runway <project>/<environment>`) in its comment. No record: create. One
 *            unmarked record identical in type, content and proxying (made by hand, like the owner's
 *            `id.staging.figentra.com` of 9 Dec): adopt, writing only the mark into its comment after any note it
 *            already has. Runway's own record that differs: update. Any record that is not Runway's and not identical,
 *            or one marked for another project or environment: refuse, naming the record, and that hostname's rule is
 *            refused with it.
 *          - ingress: the declared rule (`hostname`, `service`, `originRequest`) replaces the tunnel's rule of the same
 *            hostname (one with no `path`), or goes in just before the catch-all; a configuration with no rule yet gets
 *            the rule and the `http_status:404` catch-all. Every other rule, and every other key of the configuration,
 *            is kept exactly as read. A locally managed tunnel, or one whose last rule is no catch-all, is refused.
 *          - removal: a record marked for this project and environment, pointing at a tunnel, whose hostname is no
 *            longer declared, is deleted, and the tunnel's rule for that hostname with it.
 * Boundary: pure; it reads the live state it is given and decides nothing about credentials. A record is changed or
 *           deleted only when it carries this project's and environment's mark, or adopted when it is identical: the
 *           ownership rule of the ruling. Records of any other kind (a Worker's Custom Domain, MX, CAA) are never
 *           planned, since only a declared hostname or a marked tunnel CNAME is looked at.
 * Runtime: isomorphic
 * Governing contract: STA-3856; ADR 0352 (decision 6: plan before apply).
 */
import { RUNWAY_DNS } from "#core/constants/runway-dns.constant";
import { DnsChangeKind } from "#core/enums/dns-change-kind.enum";
import { dnsMarkOf } from "#core/functions/dns-mark-of.function";
import { dnsOwnerOf } from "#core/functions/dns-owner-of.function";
import type { DnsChange } from "#core/types/dns-change.type";
import type { DnsLive } from "#core/types/dns-live.type";
import type { DnsPlan } from "#core/types/dns-plan.type";
import type { DnsRecord } from "#core/types/dns-record.type";
import type { TunnelConfig } from "#core/types/tunnel-config.type";
import type { TunnelHost } from "#core/types/tunnel-host.type";
import type { TunnelIngressRule } from "#core/types/tunnel-ingress-rule.type";

/** A declared hostname whose zone id the run has resolved. */
type ResolvedHost = TunnelHost & { readonly zoneId: string };

/** The working copy of one tunnel's configuration while the plan edits its rules. */
interface Working {
  readonly tunnel: string;
  readonly read: TunnelConfig;
  rules: TunnelIngressRule[];
  changed: boolean;
}

/** A record as one line: `CNAME id.staging.figentra.com → 61de….cfargotunnel.com (proxied)`. */
function recordText(record: DnsRecord): string {
  return `${record.type} ${record.name} → ${record.content}${record.proxied ? " (proxied)" : ""}`;
}

/** An object's entries sorted by key, so two settings objects compare by value. */
function sorted(value: Readonly<Record<string, unknown>> | undefined): string {
  return JSON.stringify(
    Object.entries(value ?? {})
      .filter(([, setting]) => setting !== undefined)
      .toSorted(([a], [b]) => a.localeCompare(b)),
  );
}

/** A rule as one line: `id.staging.figentra.com → http://zitadel:8080 (http2Origin)`. */
function ruleText(rule: TunnelIngressRule): string {
  const settings = Object.entries(rule.originRequest ?? {})
    .filter(([, value]) => value !== undefined)
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => (value === true ? key : `${key}=${JSON.stringify(value)}`));
  return `${rule.hostname ?? "(catch-all)"}${rule.path === undefined ? "" : ` path ${rule.path}`} → ${rule.service}${settings.length === 0 ? "" : ` (${settings.join(", ")})`}`;
}

/** Whether two rules route the same way. */
function sameRule(a: TunnelIngressRule, b: TunnelIngressRule): boolean {
  return (
    a.hostname === b.hostname &&
    a.path === b.path &&
    a.service === b.service &&
    sorted(a.originRequest) === sorted(b.originRequest)
  );
}

/** Whether `rule` is a catch-all (no hostname, no path). */
const isCatchAll = (rule: TunnelIngressRule | undefined): boolean =>
  rule !== undefined && rule.hostname === undefined && rule.path === undefined;

/** Whether `live` is the declared record in type, content and proxying (the comment aside). */
const identical = (live: DnsRecord, declared: DnsRecord): boolean =>
  live.type === declared.type &&
  live.content.toLowerCase() === declared.content.toLowerCase() &&
  live.proxied === declared.proxied;

/**
 * The plan of one environment.
 *
 * @param hosts - the environment's tunnel hostnames (`tunnelHostsOf`), each zone id resolved.
 * @param live - what Cloudflare holds (`DnsLive`).
 * @param owner - the root runway's project and the environment: they make the mark.
 * @example
 * planDns(hosts, live, { project: "figentra", environment: "staging" }).changes.map((change) => change.kind);
 * // ["adopt", "create"]: the hand-made CNAME is adopted, the ingress rule is added before the catch-all
 */
export function planDns(
  hosts: readonly ResolvedHost[],
  live: DnsLive,
  owner: { readonly project: string; readonly environment: string },
): DnsPlan {
  const mark = dnsMarkOf(owner.project, owner.environment);
  const self = `${owner.project}/${owner.environment}`;
  const changes: DnsChange[] = [];
  const working = new Map<string, Working>();

  // Each tunnel's rules are copied once and edited in place, so several hostnames on one tunnel make one write.
  const workingOf = (tunnelId: string, tunnel: string): Working | undefined => {
    const known = working.get(tunnelId);
    if (known !== undefined) return known;
    const read = live.tunnels.get(tunnelId);
    if (read === undefined) return undefined;
    const created: Working = {
      tunnel,
      read,
      rules: [...(read.config.ingress ?? [])],
      changed: false,
    };
    working.set(tunnelId, created);
    return created;
  };

  for (const host of hosts) {
    const target = `${host.tunnelId}${RUNWAY_DNS.tunnelSuffix}`;
    const declared: DnsRecord = {
      zoneId: host.zoneId,
      name: host.hostname,
      type: "CNAME",
      content: target,
      proxied: true,
      comment: mark,
    };
    const base = { hostname: host.hostname, tunnel: host.tunnel };
    const existing = live.records.get(host.hostname) ?? [];
    const foreign = existing.filter((record) => {
      const by = dnsOwnerOf(record.comment);
      return by !== undefined && by !== self;
    });
    const ours = existing.filter((record) => dnsOwnerOf(record.comment) === self);
    const unmarked = existing.filter((record) => dnsOwnerOf(record.comment) === undefined);
    let refused = false;

    if (foreign.length > 0) {
      refused = true;
      changes.push({
        ...base,
        kind: DnsChangeKind.Refuse,
        subject: "record",
        detail: `${foreign.map(recordText).join(", ")} is marked by runway ${dnsOwnerOf(foreign[0]?.comment)}, not ${self}: it stays theirs`,
      });
    } else if (existing.length === 0) {
      changes.push({
        ...base,
        kind: DnsChangeKind.Create,
        subject: "record",
        detail: `${recordText(declared)} [tunnel ${host.tunnel}, zone ${host.zone}]`,
        record: declared,
      });
    } else if (
      ours.length === 0 &&
      unmarked.length === 1 &&
      unmarked[0] !== undefined &&
      identical(unmarked[0], declared)
    ) {
      // Adopting writes the mark and nothing else: a note already in the comment is kept before it.
      const found = unmarked[0];
      const note = (found.comment ?? "").trim();
      const comment = note === "" ? mark : `${note} | ${mark}`;
      if (comment.length > RUNWAY_DNS.commentMax) {
        refused = true;
        changes.push({
          ...base,
          kind: DnsChangeKind.Refuse,
          subject: "record",
          detail: `${recordText(found)} is identical but its comment leaves no room for the mark "${mark}" (${RUNWAY_DNS.commentMax} characters at most): the owner shortens the comment, then Runway adopts it`,
        });
      } else
        changes.push({
          ...base,
          kind: DnsChangeKind.Adopt,
          subject: "record",
          detail: `${recordText(found)}: identical record made outside Runway; Runway marks it "${mark}" and changes nothing else`,
          record: { ...found, comment },
          ...(found.id === undefined ? {} : { recordId: found.id }),
        });
    } else if (unmarked.length > 0) {
      refused = true;
      changes.push({
        ...base,
        kind: DnsChangeKind.Refuse,
        subject: "record",
        detail: `${unmarked.map(recordText).join(", ")} was not created by Runway and is not ${recordText(declared)}: the owner removes it, or makes it identical for Runway to adopt`,
      });
    } else {
      const [first, ...duplicates] = ours;
      if (first !== undefined && identical(first, declared))
        changes.push({
          ...base,
          kind: DnsChangeKind.Keep,
          subject: "record",
          detail: recordText(first),
        });
      else if (first !== undefined)
        changes.push({
          ...base,
          kind: DnsChangeKind.Update,
          subject: "record",
          detail: `${recordText(first)} → ${recordText(declared)}`,
          // Runway's own comment (the mark, and any note before it) stays as it is.
          record: { ...declared, comment: first.comment ?? mark },
          ...(first.id === undefined ? {} : { recordId: first.id }),
        });
      for (const duplicate of duplicates)
        changes.push({
          ...base,
          kind: DnsChangeKind.Delete,
          subject: "record",
          detail: `${recordText(duplicate)}: a second record Runway made for this hostname`,
          record: duplicate,
          ...(duplicate.id === undefined ? {} : { recordId: duplicate.id }),
        });
    }

    // The ingress rule.
    const rule: TunnelIngressRule = {
      hostname: host.hostname,
      service: host.service,
      ...(host.originRequest === undefined ? {} : { originRequest: host.originRequest }),
    };
    const tunnel = workingOf(host.tunnelId, host.tunnel);
    const where = `on tunnel ${host.tunnel}`;
    if (refused) {
      changes.push({
        ...base,
        kind: DnsChangeKind.Refuse,
        subject: "ingress",
        detail: `${ruleText(rule)} ${where}: left as it is while the hostname's record is not Runway's`,
      });
      continue;
    }
    if (tunnel === undefined || tunnel.read.source !== "cloudflare") {
      changes.push({
        ...base,
        kind: DnsChangeKind.Refuse,
        subject: "ingress",
        detail: `${ruleText(rule)} ${where}: the tunnel is ${tunnel === undefined ? "not readable" : `managed locally (${tunnel.read.source})`}; Runway edits only a remotely managed tunnel's rules, so the owner adds this rule on the tunnel's host`,
      });
      continue;
    }
    const index = tunnel.rules.findIndex(
      (current) => current.hostname === host.hostname && current.path === undefined,
    );
    const current = index === -1 ? undefined : tunnel.rules[index];
    if (current !== undefined) {
      if (sameRule(current, rule))
        changes.push({
          ...base,
          kind: DnsChangeKind.Keep,
          subject: "ingress",
          detail: `${ruleText(rule)} ${where}`,
        });
      else {
        tunnel.rules[index] = rule;
        tunnel.changed = true;
        changes.push({
          ...base,
          kind: DnsChangeKind.Update,
          subject: "ingress",
          detail: `${ruleText(current)} → ${ruleText(rule)} ${where}`,
        });
      }
    } else if (tunnel.rules.length === 0) {
      tunnel.rules.push(rule, { service: RUNWAY_DNS.catchAll });
      tunnel.changed = true;
      changes.push({
        ...base,
        kind: DnsChangeKind.Create,
        subject: "ingress",
        detail: `${ruleText(rule)} ${where}, then the catch-all ${RUNWAY_DNS.catchAll} (the tunnel had no rule)`,
      });
    } else if (isCatchAll(tunnel.rules.at(-1))) {
      const catchAll = tunnel.rules.at(-1);
      tunnel.rules.splice(tunnel.rules.length - 1, 0, rule);
      tunnel.changed = true;
      changes.push({
        ...base,
        kind: DnsChangeKind.Create,
        subject: "ingress",
        detail:
          `${ruleText(rule)} ${where}, before the catch-all ${catchAll?.service ?? ""}`.trimEnd(),
      });
    } else
      changes.push({
        ...base,
        kind: DnsChangeKind.Refuse,
        subject: "ingress",
        detail: `${ruleText(rule)} ${where}: the tunnel's last rule is no catch-all, so Runway cannot tell where its rule goes; the owner fixes the configuration`,
      });
  }

  // What Runway made for a hostname this environment no longer declares: the record, then the tunnel's rule.
  const declaredNames = new Set(hosts.map((host) => host.hostname));
  const tunnelNames = new Map(hosts.map((host) => [host.tunnelId, host.tunnel]));
  for (const record of live.marked) {
    if (dnsOwnerOf(record.comment) !== self || declaredNames.has(record.name)) continue;
    if (record.type !== "CNAME" || !record.content.endsWith(RUNWAY_DNS.tunnelSuffix)) continue;
    const tunnelId = record.content.slice(0, -RUNWAY_DNS.tunnelSuffix.length);
    const tunnelName = tunnelNames.get(tunnelId) ?? tunnelId;
    changes.push({
      hostname: record.name,
      tunnel: tunnelName,
      kind: DnsChangeKind.Delete,
      subject: "record",
      detail: `${recordText(record)}: no longer declared`,
      record,
      ...(record.id === undefined ? {} : { recordId: record.id }),
    });
    const tunnel = workingOf(tunnelId, tunnelName);
    if (tunnel === undefined || tunnel.read.source !== "cloudflare") continue;
    const index = tunnel.rules.findIndex(
      (rule) => rule.hostname === record.name && rule.path === undefined,
    );
    const removed = index === -1 ? undefined : tunnel.rules[index];
    if (removed === undefined) continue;
    tunnel.rules.splice(index, 1);
    tunnel.changed = true;
    changes.push({
      hostname: record.name,
      tunnel: tunnelName,
      kind: DnsChangeKind.Delete,
      subject: "ingress",
      detail: `${ruleText(removed)} on tunnel ${tunnelName}: no longer declared`,
    });
  }

  return {
    environment: owner.environment,
    mark,
    changes,
    tunnels: [...working.entries()]
      .filter(([, tunnel]) => tunnel.changed)
      .map(([tunnelId, tunnel]) => ({
        tunnel: tunnel.tunnel,
        tunnelId,
        accountId: live.accountId,
        config: { ...tunnel.read.config, ingress: tunnel.rules },
      })),
  };
}
