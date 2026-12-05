/**
 * Stackra file contract:
 * Purpose: `DEPS_PHASE`, `stackra check`'s dependency scan: OSV-Scanner over the root `pnpm-lock.yaml`
 *          (`osv-scanner scan source --lockfile=pnpm-lock.yaml --format json`), one finding per known vulnerability
 *          group of a locked package, with its ids, aliases and severity. OSV-Scanner reads `osv-scanner.toml` beside
 *          the lockfile itself, so an ignore the repository recorded (with its reason) holds here too. It replaces
 *          the "Dependency scan (OSV-Scanner)" job an app's hand-written CI ran.
 * Boundary: starts osv-scanner through `runCaptured` and reads its JSON report; needs the network (the OSV database),
 *           so it runs in CI only (`run.ci`: a CI variable, `STACKRA_CI` or `--ci`) and a plain `stackra check` on a
 *           developer machine skips it with that reason, as a fresh app may have neither the scanner nor a network.
 *           Skipped without a lockfile, or when the scanner finds no package in it (its exit 128); skipped when
 *           osv-scanner is not installed (fails closed in CI: mise.toml pins it).
 * Runtime: node
 * Governing contract: ADR 0174 (OSV-Scanner on the lockfile); ADR 0019 (supply-chain hardening); the CI/CD ownership
 *                     design of 2026-12-04 (STA-3278); its review (M4: no network on a plain local run).
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import type { Finding } from "@stackra/repo-checks/node";

import { NOT_INSTALLED_OUTCOME } from "#node/constants/not-installed-outcome.constant";
import { exitFinding } from "#node/functions/exit-finding.function";
import { runCaptured } from "#node/functions/run-captured.function";
import { toolFinding } from "#node/functions/tool-finding.function";
import type { CheckPhase } from "#node/types/check-phase.type";

/** The lockfile the phase scans, at the workspace root. */
const LOCKFILE = "pnpm-lock.yaml";

/** OSV-Scanner's exit code when the lockfile holds no package it can scan. */
const NO_PACKAGES = 128;

/** The fields of OSV-Scanner's JSON report the phase reads. */
type Report = {
  readonly results?: readonly {
    readonly packages?: readonly {
      readonly package?: { readonly name?: string; readonly version?: string };
      readonly groups?: readonly {
        readonly ids?: readonly string[];
        readonly aliases?: readonly string[];
        readonly max_severity?: string;
      }[];
      readonly vulnerabilities?: readonly { readonly id?: string; readonly summary?: string }[];
    }[];
  }[];
};

/** The `deps` phase. */
export const DEPS_PHASE: CheckPhase = {
  name: "deps",
  tool: "osv-scanner",
  adr: "0174",
  async run({ root, ci }) {
    if (!existsSync(join(root, LOCKFILE))) return { findings: [], skipped: `no ${LOCKFILE}` };
    // The scan asks the OSV database over the network: CI's job, or a terminal that asks for it with --ci.
    if (!ci) return { findings: [], skipped: "runs in CI (needs the network; --ci runs it here)" };
    const output = await runCaptured(
      "osv-scanner",
      ["scan", "source", `--lockfile=${LOCKFILE}`, "--format", "json"],
      root,
    );
    if (output === undefined) return NOT_INSTALLED_OUTCOME;
    if (output.code === NO_PACKAGES)
      return { findings: [], skipped: `no package in ${LOCKFILE} to scan` };
    let report: Report;
    try {
      report = JSON.parse(output.stdout || "{}") as Report;
    } catch {
      // Not JSON: the scanner failed before it could report (a network error, a bad flag).
      return { findings: [exitFinding(DEPS_PHASE, output)] };
    }
    const findings: Finding[] = [];
    for (const result of report.results ?? [])
      for (const locked of result.packages ?? []) {
        const name = `${locked.package?.name ?? "?"}@${locked.package?.version ?? "?"}`;
        for (const group of locked.groups ?? []) {
          const ids = group.ids ?? [];
          const summary = locked.vulnerabilities?.find((v) => ids.includes(v.id ?? ""))?.summary;
          const aliases = (group.aliases ?? []).filter((alias) => !ids.includes(alias));
          findings.push(
            toolFinding(DEPS_PHASE, {
              rule: ids[0] ?? "vulnerability",
              path: LOCKFILE,
              message: [
                `${name}: ${ids.join(", ")}`,
                aliases.length > 0 ? ` (${aliases.join(", ")})` : "",
                group.max_severity === undefined ? "" : `, severity ${group.max_severity}`,
                summary === undefined ? "" : `: ${summary}`,
                "; upgrade it, or record an ignore with its reason in osv-scanner.toml",
              ].join(""),
            }),
          );
        }
      }
    // A failed scan that reported nothing to fix still fails the phase.
    if (output.code !== 0 && findings.length === 0)
      return { findings: [exitFinding(DEPS_PHASE, output)] };
    return { findings };
  },
};
