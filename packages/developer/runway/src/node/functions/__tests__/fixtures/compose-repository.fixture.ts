/**
 * Stackra file contract:
 * Purpose: test fixtures for the Compose target's node steps (STA-3273): a temporary repository in the Compose proof's
 *          shape (the root runway on the `compose` preset: production with a Postgres override and port 18080,
 *          staging on port 18090, the catalogue
 *          member declaring `STACKRA_AUTH_SIGNING_KEY`, the channels member, and the exported build facts), an image
 *          record, the proof's four secret names with test values, and a fake `docker` runner that records each call
 *          and answers from a table.
 * Boundary: test only; writes only under the operating system's temporary folder. Every value is test data, never a
 *           real secret.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the 2026-12-04 loop 1 plan, step 10.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { COMPOSE_FACTS } from "#core/functions/__tests__/fixtures/compose-facts.fixture";
import type { CommandRunner } from "#node/types/command-runner.type";

/** A Postgres image pinned by digest, as the proof's override. */
export const POSTGRES_OVERRIDE = `postgres:16-alpine@sha256:${"e".repeat(64)}`;

/** The image id the fake build reports: the first member's (`catalogue`). */
export const IMAGE_ID = `sha256:${"f".repeat(64)}`;

/** The second member's (`channels`) image id the recorded build holds. */
export const CHANNELS_IMAGE_ID = `sha256:${"9".repeat(64)}`;

/** The root runway: the compose preset, a Postgres override and port 18080. */
const ROOT = [
  "version: 3",
  "project: compose-proof",
  "hosting: compose",
  "environments:",
  "  production:",
  "    infra:",
  "      postgres:",
  `        image: ${POSTGRES_OVERRIDE}`,
  "      gateway:",
  "        port: 18080",
  "  staging:",
  "    infra:",
  "      gateway:",
  "        port: 18090",
  "",
].join("\n");

/** The proof's four secret names with obvious test values. */
export const TEST_VALUES: Readonly<Record<string, string>> = Object.freeze({
  STACKRA_DB_ADMIN_PASSWORD: "test-admin-password-0001",
  STACKRA_DB_APP_PASSWORD: "test-app-password-00002",
  STACKRA_DB_MIGRATOR_PASSWORD: "test-migrator-password-3",
  STACKRA_AUTH_SIGNING_KEY: "test-signing-key",
});

/**
 * A repository in the proof's shape; `withImage` also writes the image record a build leaves.
 *
 * @param options - whether to write the build facts (default yes) and the image record (default no).
 */
export function composeRepository(options: { facts?: boolean; image?: boolean } = {}): string {
  const root = mkdtempSync(join(tmpdir(), "runway-compose-"));
  const files: Record<string, string> = {
    "pnpm-workspace.yaml": "packages:\n  - services/*\n",
    "runway.yaml": ROOT,
    "services/catalogue/runway.yaml":
      "version: 3\nsecrets:\n  - STACKRA_AUTH_SIGNING_KEY\nenvironments: {}\n",
    "services/channels/runway.yaml": "version: 3\nenvironments: {}\n",
  };
  if (options.facts !== false)
    files[".stackra/build/app/stackra-build.json"] = `${JSON.stringify(COMPOSE_FACTS, null, 2)}\n`;
  if (options.image === true)
    for (const environment of ["production", "staging"])
      files[`.stackra/deploy/compose/${environment}/image.json`] = `${JSON.stringify({
        reference: "stackra-compose-proof:0123456789ab",
        id: IMAGE_ID,
        engine: "1.58.10",
        target: "linux_arm64",
        builtAt: "2026-12-05T04:00:00.000Z",
        // One image per member, by member key, as a build of two members records them (R4-H2).
        services: {
          catalogue: {
            reference: "stackra-compose-proof-production-catalogue:0123456789ab",
            id: IMAGE_ID,
          },
          channels: {
            reference: "stackra-compose-proof-production-channels:0123456789ab",
            id: CHANNELS_IMAGE_ID,
          },
        },
      })}\n`;
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

/** One recorded `docker` call: its arguments. */
export type DockerCall = readonly string[];

/**
 * A fake runner: records every call and answers with the first rule whose test matches the arguments joined by
 * spaces; a rule answering an `Error` makes the call fail, and an unmatched call answers "".
 *
 * @param rules - `[test, answer]` pairs, tried in order.
 */
export function fakeDocker(
  rules: readonly (readonly [RegExp, string | Error | (() => string | Error)])[] = [],
): { readonly run: CommandRunner; readonly calls: DockerCall[] } {
  const calls: DockerCall[] = [];
  const run: CommandRunner = async (command, args) => {
    calls.push([command, ...args]);
    const line = args.join(" ");
    const rule = rules.find(([test]) => test.test(line));
    const answer = typeof rule?.[1] === "function" ? rule[1]() : rule?.[1];
    if (answer instanceof Error) throw answer;
    return answer ?? "";
  };
  return { run, calls };
}
