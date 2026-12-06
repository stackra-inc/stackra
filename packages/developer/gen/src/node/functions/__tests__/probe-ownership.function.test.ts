/**
 * Stackra file contract:
 * Purpose: tests of `probeOwnership`, the file-reading side of the per-app probe routes rule, on a workspace written to
 *          a temporary folder: two standalone services each own their probes; in a host app (`services/encore.app`)
 *          only the first member by path does, and a standalone service declared beside it still owns its own; the
 *          root runway's `probes.service` hands a host app's routes to the member it names; a key that is no host-app
 *          member is refused as `probe_service_unknown` with the root runway's path, relative to the member; a host app
 *          inside a package folder is found by both host detections, so its named member is accepted; a worker,
 *          a package and a v2 service never own them.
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
  write("pnpm-workspace.yaml", 'packages:\n  - "services/**"\n  - "workers/*"\n');
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** Writes `content` at `path` under the workspace, creating its folders. */
function write(path: string, content: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}

/** A member at `folder` whose `stackra.config.ts` calls `call` (`defineService`, `defineWorker`, `definePackage`). */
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

/** A host app at `folder`: its `encore.app` and package.json. */
function host(folder: string): void {
  write(`${folder}/encore.app`, '{ "id": "", "lang": "typescript" }\n');
  write(`${folder}/package.json`, JSON.stringify({ name: "@probe/host", version: "0.0.0" }));
}

/** Whether the member at `folder` owns its app's probe routes, and the refusal codes of its run. */
function ownership(folder: string): { owns: boolean; codes: string[] } {
  const found = probeOwnership(join(root, folder));
  return { owns: found.owns, codes: found.errors.map((error) => error.code) };
}

describe(probeOwnership, () => {
  it("gives each of two standalone services its own probe routes", () => {
    member("services/shop");
    member("services/billing");
    expect(ownership("services/shop")).toEqual({ owns: true, codes: [] });
    expect(ownership("services/billing")).toEqual({ owns: true, codes: [] });
  });

  it("gives a host app's routes to its first member only, and a standalone service beside it its own", () => {
    // `services/aaa` sorts (and is declared) before the host app's members, and is standalone.
    member("services/aaa");
    host("services/academy");
    member("services/academy/sales");
    member("services/academy/stock");
    expect(ownership("services/aaa")).toEqual({ owns: true, codes: [] });
    expect(ownership("services/academy/sales")).toEqual({ owns: true, codes: [] });
    expect(ownership("services/academy/stock")).toEqual({ owns: false, codes: [] });
  });

  it("gives a host app's routes to the member the root runway names in probes.service", () => {
    host("services/academy");
    member("services/academy/sales");
    member("services/academy/stock");
    write("runway.yaml", "version: 3\nprobes:\n  service: stock\n");
    expect(ownership("services/academy/sales")).toEqual({ owns: false, codes: [] });
    expect(ownership("services/academy/stock")).toEqual({ owns: true, codes: [] });
  });

  it("refuses a probes.service that names no host-app member, pointing at the root runway", () => {
    member("services/shop");
    host("services/academy");
    member("services/academy/sales");
    write("runway.yaml", "version: 3\nprobes:\n  service: shop\n");
    const found = probeOwnership(join(root, "services/academy/sales"));
    expect(found.owns).toBe(false);
    expect(found.errors.map((error) => [error.code, error.file, error.subject])).toEqual([
      ["probe_service_unknown", "../../../runway.yaml", "probes.service"],
    ]);
    expect(found.errors[0]?.fix).toContain("a host-app member (sales)");
    expect(ownership("services/shop").codes).toEqual(["probe_service_unknown"]);
  });

  it("accepts probes.service naming a member of a host app inside a package folder", () => {
    // `backend` is a package (it has a package.json) holding the host app: both host detections must find it.
    write("backend/package.json", JSON.stringify({ name: "@probe/backend", version: "0.0.0" }));
    host("backend/services");
    member("backend/services/sales");
    member("backend/services/stock");
    write("runway.yaml", "version: 3\nprobes:\n  service: stock\n");
    expect(ownership("backend/services/sales")).toEqual({ owns: false, codes: [] });
    expect(ownership("backend/services/stock")).toEqual({ owns: true, codes: [] });
  });

  it("never gives the routes to a worker, a package or a v2 service", () => {
    member("workers/edge", "defineWorker");
    member("services/kit", "definePackage");
    member("services/legacy");
    write("services/legacy/src/main.ts", "export {};\n");
    expect(ownership("workers/edge")).toEqual({ owns: false, codes: [] });
    expect(ownership("services/kit")).toEqual({ owns: false, codes: [] });
    expect(ownership("services/legacy")).toEqual({ owns: false, codes: [] });
  });
});
