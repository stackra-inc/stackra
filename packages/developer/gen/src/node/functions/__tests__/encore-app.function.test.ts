/**
 * Stackra file contract:
 * Purpose: unit tests of `encoreApp`: a service gets `encore.app` at the member root with an empty id, whatever else
 *          the root runway holds and with no runway at all, and the file never names the removed runway key; a root
 *          runway that still carries the `providers.encore` block, empty or filled, quoted or not, is refused for every
 *          service as `runway_engine_block_removed` (plan item V13, owner ruling of 2026-12-04: removed in 0.34.0);
 *          a package gets no app file; an `encore.app` at the repository root is `service_app_stray` for any member; a
 *          member below an `encore.app` between it and the repository root is that app's service (`host`): no app file,
 *          the app's tsconfig.json instead (STA-2932). Every refusal names the runtime's vendor only in the file and
 *          runway key the person must find (plan item A48).
 * Boundary: test only; writes small repository trees under `<gen>/.cache/encore-app/` (gitignored).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (decision 2); ADR 0029; STA-1322; plan items A48 and V13.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

import { RUNWAY_ENGINE_BLOCK_REMOVED } from "#core/constants/runway-engine-block-removed.constant";
import type { GenError } from "#core/types/gen-error.type";
import { encoreApp } from "#node/functions/encore-app.function";

/**
 * A refusal's printed code, message and fix without the two names the person must find as they are written (the
 * runway key `providers.encore` and the file `encore.app`): what is left must not name the runtime's vendor.
 */
const vendorFree = (error: GenError | undefined): string =>
  `${error?.code} ${error?.message} ${error?.fix}`
    .replaceAll("providers.encore", "")
    .replaceAll("encore.app", "");

/** The gen package root. */
const GEN_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

/** Counts the trees this process wrote, so tests never share a folder. */
let written = 0;

/** A repository with `pnpm-workspace.yaml`, the given root files and a member `services/sales`; returns the member. */
function repository(files: Readonly<Record<string, string>>): string {
  written += 1;
  const repo = join(GEN_ROOT, ".cache", "encore-app", `${process.pid}-${written}`);
  rmSync(repo, { recursive: true, force: true });
  const all: Record<string, string> = {
    "pnpm-workspace.yaml": "packages:\n  - services/*\n",
    "services/sales/package.json": "{}\n",
    ...files,
  };
  for (const [path, content] of Object.entries(all)) {
    mkdirSync(join(repo, path, ".."), { recursive: true });
    writeFileSync(join(repo, path), content);
  }
  return join(repo, "services", "sales");
}

/** A root runway without the removed block; `environments.dev.encore` is another key, which must not count. */
const RUNWAY = [
  "version: 3",
  "providers:",
  "  cloudflare:",
  "    accountId: abc",
  "    zones:",
  "      figentra.com: ref:cloudflare.zones.figentraCom",
  "  npm:",
  "    app: not-this-one",
  "environments:",
  "  dev:",
  "    encore:",
  "      app: nor-this-one",
  "",
].join("\n");

/** `RUNWAY` with the removed block put back under `providers`, as `block` spells it. */
const withBlock = (block: string): string => RUNWAY.replace("  npm:\n", `${block}  npm:\n`);

/** The removed block as runways still carry it: filled (quoted or not, with comments), and empty. */
const BLOCKS = [
  '  encore:\n    # the hosted app id (public, not a secret).\n    app: "figentra-commerce" # the runway id\n',
  "  encore:\n    app: figentra-commerce\n",
  '  "encore":\n    app: figentra-commerce\n',
  "  encore:\n",
  "  encore: # nothing left\n",
];

describe("encoreApp", () => {
  it("writes the service's app file with an empty id, with or without a root runway, naming no runway key", () => {
    for (const root of [repository({ "runway.yaml": RUNWAY }), repository({})]) {
      const { errors, files } = encoreApp(root, true);
      expect(errors).toEqual([]);
      expect(files.map((file) => file.path)).toEqual(["encore.app"]);
      expect(JSON.parse(files[0]?.content ?? "")).toEqual({ id: "", lang: "typescript" });
      expect(files[0]?.content).not.toContain("providers");
    }
  });

  it("refuses a service whose root runway still has the providers.encore block, empty or filled", () => {
    for (const block of BLOCKS) {
      const { errors, files } = encoreApp(repository({ "runway.yaml": withBlock(block) }), true);
      expect(files).toEqual([]);
      expect(errors.map((error) => [error.code, error.file])).toEqual([
        ["runway_engine_block_removed", "../../runway.yaml"],
      ]);
      expect(errors[0]).toMatchObject({
        message: RUNWAY_ENGINE_BLOCK_REMOVED.message,
        fix: RUNWAY_ENGINE_BLOCK_REMOVED.fix,
      });
      expect(errors[0]?.message).toContain("`providers.encore`");
      expect(errors[0]?.message).toContain("0.34.0");
      expect(vendorFree(errors[0])).not.toMatch(/encore/i);
    }
  });

  it("writes nothing for a package or a manifest pass, and leaves the removed block to validate there", () => {
    expect(encoreApp(repository({ "runway.yaml": withBlock(BLOCKS[1] ?? "") }), false)).toEqual({
      errors: [],
      files: [],
    });
  });

  it("refuses an encore.app at the repository root, and leaves the member's own to gen", () => {
    const root = repository({
      "runway.yaml": RUNWAY,
      "encore.app": '{ "id": "commerce-9v52" }\n',
      "services/sales/encore.app": "{}\n",
    });
    for (const service of [true, false]) {
      const { errors } = encoreApp(root, service);
      expect(errors.map((error) => [error.code, error.file])).toEqual([
        ["service_app_stray", "../../encore.app"],
      ]);
      expect(vendorFree(errors[0])).not.toMatch(/encore/i);
    }
  });

  it("makes a member inside an existing Encore app its service: no encore.app, the app's tsconfig", () => {
    // services/encore.app is the existing app; the root runway is not needed.
    const root = repository({
      "services/encore.app": '{ "id": "academorix-xt52", "lang": "typescript" }\n',
      "services/tsconfig.json": '{\n  "compilerOptions": {}\n}\n',
      "services/sales/stackra.config.ts":
        'import { defineService } from "@stackra/contracts";\n\nexport default defineService({});\n',
      "services/sales/package.json": JSON.stringify({
        name: "@acme/sales",
        imports: { "#node/*": "./src/node/*.ts" },
      }),
    });
    const { errors, files, host } = encoreApp(root, true);
    expect(errors).toEqual([]);
    expect(host).toBe(join(root, ".."));
    expect(files.map((file) => file.path)).toEqual(["../tsconfig.json"]);
    expect(files[0]?.content).toContain('"./sales/src/node/*.ts"');
    // A package in the app is inside it too, but writes nothing.
    expect(encoreApp(root, false)).toEqual({ errors: [], files: [], host: join(root, "..") });
  });

  it("refuses the removed block for a service inside an existing app too", () => {
    const root = repository({
      "runway.yaml": withBlock(BLOCKS[3] ?? ""),
      "services/encore.app": "{}\n",
      "services/tsconfig.json": '{\n  "compilerOptions": {}\n}\n',
    });
    const { errors, files, host } = encoreApp(root, true);
    expect([errors.map((error) => error.code), files, host]).toEqual([
      ["runway_engine_block_removed"],
      [],
      join(root, ".."),
    ]);
  });

  it("still refuses an encore.app at the repository root for a member inside an existing app", () => {
    const root = repository({
      "encore.app": "{}\n",
      "services/encore.app": "{}\n",
      "services/tsconfig.json": '{\n  "compilerOptions": {}\n}\n',
    });
    expect(encoreApp(root, false).errors.map((error) => error.code)).toEqual(["service_app_stray"]);
  });
});
