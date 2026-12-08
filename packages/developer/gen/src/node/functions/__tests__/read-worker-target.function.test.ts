/**
 * Stackra file contract:
 * Purpose: unit tests of `readWorkerTarget`: the environments whose `destinations.services` is `cloudflare-workers`,
 *          the member's own runway over the root's, in name order; the cron mode from the Runway values (`tick` when
 *          none sets one); the Secrets Store refs of the member's `targets.cloudflare-workers` entry, found by key or by
 *          path, each bound under its env name; the version and probe defaults; and no target when no environment
 *          sends the service to Workers or no runway file exists; and the `cloudflare` hosting preset: a deployed
 *          environment with no `destinations` block takes Workers from it, one that writes its own does not, dev never
 *          does, and a root naming no environment gets preview, staging and production; and a `cloudflare-wfp`
 *          environment (the one-Worker app bundle) gets the target too, its settings read from the bundle's block.
 * Boundary: test only; writes throwaway runway files under the gen package's `.cache/` (gitignored).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 2 and 4).
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

import { readWorkerTarget } from "#node/functions/read-worker-target.function";

/** The gen package root. */
const GEN_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

/** Counts the folders this process wrote, so tests never share one. */
let written = 0;

/** A repository with `root` and `own` as the root and member runways (none when undefined); returns the member root. */
function repository(root: string | undefined, own: string | undefined): string {
  written += 1;
  const folder = join(GEN_ROOT, ".cache", "worker-target", `${process.pid}-${written}`);
  rmSync(folder, { recursive: true, force: true });
  const member = join(folder, "services", "notes");
  mkdirSync(member, { recursive: true });
  writeFileSync(join(folder, "pnpm-workspace.yaml"), "packages: [services/*]\n");
  if (root !== undefined) writeFileSync(join(folder, "runway.yaml"), root);
  if (own !== undefined) writeFileSync(join(member, "runway.yaml"), own);
  return member;
}

const ROOT = [
  "environments:",
  "  dev:",
  "    destinations:",
  "      services: compose",
  "  staging:",
  "    destinations:",
  "      services: cloudflare-workers",
  "  production:",
  "    destinations:",
  "      services: cloudflare-workers",
  "targets:",
  "  cloudflare-workers:",
  "    members:",
  "      notes-api:",
  "        path: services/notes",
  "        service:",
  "          secretsStore:",
  "            storeId: STACKRA_SECRETS_STORE_ID",
  "            secrets:",
  "              STACKRA_EDGE_SIGNING_KEYS: edge-signing-keys",
  "",
].join("\n");

/** The root runway with the notes member's settings giving `prefix` as its queue name prefix. */
function withPrefix(prefix: string): string {
  return ROOT.replace(
    "        service:\n",
    `        service:\n          queues:\n            namePrefix: "${prefix}"\n`,
  );
}

describe(readWorkerTarget, () => {
  it("reads the Workers environments, the cron mode and the Secrets Store refs found by path", () => {
    const member = repository(ROOT, undefined);
    expect(
      readWorkerTarget(member, "notes", {
        production: { scheduler: { workers: { mode: "triggers" } } },
      }),
    ).toEqual({
      environments: ["production", "staging"],
      cronMode: "triggers",
      secretsStore: { STACKRA_EDGE_SIGNING_KEYS: "STACKRA_EDGE_SIGNING_KEYS" },
      version: { binding: "CF_VERSION_METADATA", header: "x-stackra-version", route: "/-/version" },
      probes: { health: "/healthz", ready: "/readyz" },
    });
  });

  it("lets the member's own runway override the root's destination, and defaults the mode to tick", () => {
    const member = repository(
      ROOT,
      ["environments:", "  staging:", "    destinations:", "      services: compose", ""].join(
        "\n",
      ),
    );
    const target = readWorkerTarget(member, "notes", undefined);
    expect(target?.environments).toEqual(["production"]);
    expect(target?.cronMode).toBe("tick");
  });

  it("reads the queue name prefix of the member's settings, and ignores one Runway would refuse", () => {
    expect(
      readWorkerTarget(repository(withPrefix("acme-"), undefined), "notes", undefined)?.queuePrefix,
    ).toBe("acme-");
    expect(
      readWorkerTarget(repository(withPrefix("Not Valid"), undefined), "notes", undefined),
    ).not.toHaveProperty("queuePrefix");
  });

  it("writes the Workers target for a cloudflare-wfp environment, reading the bundle's service block", () => {
    const bundled = [
      "environments:",
      "  staging:",
      "    destinations:",
      "      services: compose",
      "  production:",
      "    destinations:",
      "      services: cloudflare-wfp",
      "targets:",
      "  cloudflare-wfp:",
      "    namespace: agentic-apps",
      "    service:",
      "      queues:",
      '        namePrefix: "shop-"',
      "      secretsStore:",
      "        storeId: STACKRA_SECRETS_STORE_ID",
      "        secrets:",
      "          STACKRA_EDGE_SIGNING_KEYS: edge-signing-keys",
      "",
    ].join("\n");
    const target = readWorkerTarget(repository(bundled, undefined), "notes", undefined);
    expect(target?.environments).toEqual(["production"]);
    expect(target?.queuePrefix).toBe("shop-");
    expect(target?.secretsStore).toEqual({
      STACKRA_EDGE_SIGNING_KEYS: "STACKRA_EDGE_SIGNING_KEYS",
    });
  });

  it("answers no target when no environment sends the service to Workers", () => {
    expect(readWorkerTarget(repository(undefined, undefined), "notes", undefined)).toBeUndefined();
    expect(
      readWorkerTarget(
        repository(
          [
            "environments:",
            "  production:",
            "    destinations:",
            "      services: compose",
            "",
          ].join("\n"),
          undefined,
        ),
        "notes",
        undefined,
      ),
    ).toBeUndefined();
  });

  it("takes Workers from the cloudflare hosting preset for a deployed environment without destinations", () => {
    const preset = [
      "hosting: cloudflare",
      "environments:",
      "  dev: {}",
      "  preview: {}",
      "  staging:",
      "    region: me",
      "  production:",
      "    destinations:",
      "      services: compose",
      "",
    ].join("\n");
    expect(
      readWorkerTarget(repository(preset, undefined), "notes", undefined)?.environments,
    ).toEqual(["preview", "staging"]);
    // Runway's four environments when the root names none: the three deployed ones take the preset.
    const none = "hosting: cloudflare\nenvironments: {}\n";
    expect(readWorkerTarget(repository(none, undefined), "notes", undefined)?.environments).toEqual(
      ["preview", "production", "staging"],
    );
    // The default preset (compose) sends nothing to Workers.
    expect(
      readWorkerTarget(repository("environments:\n  staging: {}\n", undefined), "notes", undefined),
    ).toBeUndefined();
  });
});
