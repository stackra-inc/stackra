/**
 * Stackra file contract:
 * Purpose: unit tests of `runtimePackagesOf` (STA-3273, R4-M4): the package names a build folder's code imports by bare
 *          name, from static imports, re-exports and dynamic imports, each without its subpath; relative paths, `#`
 *          aliases, `node:` built-ins, the engine's modules and files that are not code are left out.
 * Boundary: test only; pure input.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3273.
 */
import { describe, expect, it } from "@stackra/testing";

import { runtimePackagesOf } from "#core/functions/runtime-packages-of.function";

describe("runtimePackagesOf", () => {
  it("names each imported package once, without its subpath", () => {
    expect(
      runtimePackagesOf([
        {
          path: "services/shop/.stackra/gen/wiring.ts",
          content: [
            'import { PostgresQueueDriver } from "@stackra/queue/node";',
            'export { x } from "pg";',
            'const lazy = await import("iovalkey");',
            'import "@stackra/app/server";',
            'import { local } from "./local";',
            'import { alias } from "#stackra/boot";',
            'import { readFileSync } from "node:fs";',
            'import { api } from "encore.dev/api";',
          ].join("\n"),
        },
        { path: "services/shop/README.md", content: 'import "markdown-only";' },
        { path: "services/shop/src/__tests__/a.test.ts", content: 'import "vitest";' },
      ]),
    ).toEqual(["@stackra/app", "@stackra/queue", "iovalkey", "pg"]);
  });
});
