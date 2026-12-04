/**
 * Stackra file contract:
 * Purpose: tests of `probeOwnership`, the file-reading side of the probe routes rule, on a workspace written to a
 *          temporary folder: a one-service app's service owns `/healthz` and `/readyz`; in a several-service app the
 *          first service in `pnpm-workspace.yaml`'s declared order owns them (declared order, not name order, and
 *          never a package, an app or a service with an authored `src/main.ts`); the root runway's `probes.service`
 *          hands them to the service it names; a `probes.service` that names no service is refused as
 *          `probe_service_unknown` with the root runway's path, relative to the member.
 * Boundary: test only; writes a throwaway workspace under the system temp folder, removed after each case.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-12-05: the probe routes); ADR 0296 (the
 *                     root runway); STA-3274.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { probeOwnership } from "#node/functions/probe-ownership.function";

/** The throwaway workspace of the running case. */
let root = "";

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-probe-ownership-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** Writes `content` at `path` under the workspace, creating its folders. */
function write(path: string, content: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}

/** The workspace file, declaring `globs` in that order. */
function workspace(...globs: string[]): void {
  write("pnpm-workspace.yaml", `packages:\n${globs.map((glob) => `  - "${glob}"`).join("\n")}\n`);
}

/** A member at `folder` whose `stackra.config.ts` calls `call` (`defineService`, `definePackage`, `defineApp`). */
function member(folder: string, call = "defineService"): void {
  write(
    `${folder}/package.json`,
    JSON.stringify({ name: `@probe/${folder.replaceAll("/", "-")}`, version: "0.0.0" }),
  );
  write(
    `${folder}/stackra.config.ts`,
    `import { ${call} } from "@stackra/contracts";\n\nexport default ${call}({});\n`,
  );
}

/** Whether the member at `folder` owns the probe routes, and the refusal codes of its run. */
function ownership(folder: string): { owns: boolean; codes: string[] } {
  const found = probeOwnership(join(root, folder));
  return { owns: found.owns, codes: found.errors.map((error) => error.code) };
}

describe(probeOwnership, () => {
  it("gives the probe routes to the only service of a one-service app", () => {
    workspace("services/*");
    member("services/shop");
    expect(ownership("services/shop")).toEqual({ owns: true, codes: [] });
  });

  it("gives them to the first service in the declared order, never to a package, an app or a v2 service", () => {
    // `zeta` is declared before the glob, so it comes first although `alpha` sorts first by name. The package and the
    // app are declared before both, and the v2 service (authored src/main.ts) is no runtime service yet.
    workspace("packages/*", "apps/*", "services/legacy", "services/zeta", "services/*");
    member("packages/kit", "definePackage");
    member("apps/web", "defineApp");
    member("services/legacy");
    write("services/legacy/src/main.ts", "export {};\n");
    member("services/zeta");
    member("services/alpha");
    expect(ownership("services/zeta")).toEqual({ owns: true, codes: [] });
    expect(ownership("services/alpha")).toEqual({ owns: false, codes: [] });
  });

  it("gives them to the service the root runway names in probes.service", () => {
    workspace("services/*");
    member("services/alpha");
    member("services/beta");
    write("runway.yaml", "version: 3\nprobes:\n  service: beta\n");
    expect(ownership("services/alpha")).toEqual({ owns: false, codes: [] });
    expect(ownership("services/beta")).toEqual({ owns: true, codes: [] });
  });

  it("refuses a probes.service that names no service of the app, pointing at the root runway", () => {
    workspace("services/*");
    member("services/alpha");
    member("services/beta");
    write("runway.yaml", "version: 3\nprobes:\n  service: gateway\n");
    const found = probeOwnership(join(root, "services/alpha"));
    expect(found.owns).toBe(false);
    expect(found.errors.map((error) => [error.code, error.file, error.subject])).toEqual([
      ["probe_service_unknown", "../../runway.yaml", "probes.service"],
    ]);
    expect(found.errors[0]?.message).toContain("names `gateway`");
    expect(found.errors[0]?.fix).toContain("one of alpha, beta");
  });
});
