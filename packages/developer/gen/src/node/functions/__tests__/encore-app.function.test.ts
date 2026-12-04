/**
 * Stackra file contract:
 * Purpose: unit tests of `encoreApp`: a service gets `.stackra/encore/encore.app` with the root runway's
 *          `providers.encore.app` (quoted or not, past sibling providers and comments); a root runway without the key
 *          is `service_app_missing`; a package gets no app file; an `encore.app` at the member or repository root is
 *          `service_app_stray` for any member; a member below an `encore.app` between it and the repository root is
 *          that app's service (`host`): no app file, no runway id, the app's tsconfig.json instead (STA-2932). Both
 *          refusals name the runtime's vendor only in the file and runway key the person must find (plan item A48;
 *          the codes were `encore_app_missing` and `encore_app_stray` before 0.34.0).
 * Boundary: test only; writes small repository trees under `<gen>/.cache/encore-app/` (gitignored).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (decision 2); ADR 0029; STA-1322; plan item A48.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

import type { GenError } from "#core/types/gen-error.type";
import { encoreApp } from "#node/functions/encore-app.function";

/**
 * A refusal's printed code, message and fix without the two names the person must find as they are written (the
 * runway key `providers.encore.app` and the file `encore.app`): what is left must not name the runtime's vendor.
 */
const vendorFree = (error: GenError | undefined): string =>
  `${error?.code} ${error?.message} ${error?.fix}`
    .replaceAll("providers.encore.app", "")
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

const RUNWAY = [
  "version: 3",
  "providers:",
  "  cloudflare:",
  "    accountId: abc",
  "    zones:",
  "      figentra.com: ref:cloudflare.zones.figentraCom",
  "  encore:",
  "    # Encore Cloud app id (public, not a secret).",
  '    app: "figentra-commerce" # the runway id',
  "  npm:",
  "    app: not-this-one",
  "environments:",
  "  dev:",
  "    encore:",
  "      app: nor-this-one",
  "",
].join("\n");

describe("encoreApp", () => {
  it("writes the service's app file from providers.encore.app", () => {
    const { errors, files } = encoreApp(repository({ "runway.yaml": RUNWAY }), true);
    expect(errors).toEqual([]);
    expect(files.map((file) => file.path)).toEqual(["encore.app"]);
    expect(JSON.parse(files[0]?.content ?? "")).toEqual({
      id: "figentra-commerce",
      lang: "typescript",
    });
  });

  it("refuses a service when the root runway names no app id", () => {
    const withoutKey = RUNWAY.replace(/ {2}encore:\n.*\n.*\n/, "");
    for (const root of [repository({ "runway.yaml": withoutKey }), repository({})]) {
      const { errors, files } = encoreApp(root, true);
      expect(files).toEqual([]);
      expect(errors.map((error) => [error.code, error.file])).toEqual([
        ["service_app_missing", "../../runway.yaml"],
      ]);
      expect(errors[0]?.message).toContain("providers.encore.app");
      expect(vendorFree(errors[0])).not.toMatch(/encore/i);
    }
  });

  it("writes nothing for a package or a manifest pass", () => {
    expect(encoreApp(repository({ "runway.yaml": RUNWAY }), false)).toEqual({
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

  it("makes a member inside an existing Encore app its service: no encore.app, no runway id, the app's tsconfig", () => {
    // services/encore.app is the existing app; the root runway names no app id, and none is needed.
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

  it("still refuses an encore.app at the repository root for a member inside an existing app", () => {
    const root = repository({
      "encore.app": "{}\n",
      "services/encore.app": "{}\n",
      "services/tsconfig.json": '{\n  "compilerOptions": {}\n}\n',
    });
    expect(encoreApp(root, false).errors.map((error) => error.code)).toEqual(["service_app_stray"]);
  });
});
