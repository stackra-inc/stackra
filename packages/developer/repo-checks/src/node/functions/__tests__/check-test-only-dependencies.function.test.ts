/**
 * Stackra file contract:
 * Purpose: unit tests of `checkTestOnlyDependencies` (STA-3936): a `@stackra/*` dependency only tests (and gen's test
 *          setup) import is a finding; one a source, a type-only import, `stackra.config.ts` or gen's output imports is not; a dependency
 *          nothing imports is knip's, not this rule's; services and outside packages are not held to it.
 * Boundary: test only; pure function, no disk.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0003 (amendment of 2026-12-09); STA-3936.
 */
import assert from "node:assert/strict";

import { test } from "@stackra/testing";

import { checkTestOnlyDependencies } from "#node/functions/check-test-only-dependencies.function";

const DIR = "packages/data/search";
const DEPENDENCIES = {
  "@stackra/tenancy": "workspace:*",
  "@stackra/database": "workspace:*",
  "@stackra/contracts": "workspace:*",
  "@stackra/events": "workspace:*",
  zod: "catalog:",
};

test("checkTestOnlyDependencies: flags a @stackra dependency only tests import", () => {
  const findings = checkTestOnlyDependencies({ dir: DIR, dependencies: DEPENDENCIES }, [
    {
      path: `${DIR}/src/node/services/search.service.ts`,
      text: 'import { Database } from "@stackra/database/node";',
    },
    {
      path: `${DIR}/src/node/database/migrations/__tests__/0008.migration.test.ts`,
      text: 'import { TenantDirectory } from "@stackra/tenancy";\nimport { z } from "zod";',
    },
    { path: `${DIR}/src/core/x.int.test.ts`, text: 'vi.mock("@stackra/events/node", () => ({}));' },
    { path: `${DIR}/.stackra/vitest.setup.ts`, text: 'import "@stackra/tenancy/testing";' },
  ]);
  assert.equal(findings.length, 2);
  assert.match(
    findings[0] ?? "",
    /^packages\/data\/search: @stackra\/tenancy is in dependencies but only tests import it/,
  );
  assert.match(findings[1] ?? "", /@stackra\/events .*devDependencies/);
});

test("checkTestOnlyDependencies: a type-only import, the member definition or gen's output counts as use", () => {
  const sources = [
    {
      path: `${DIR}/src/core/types/x.type.ts`,
      text: 'import type { Tenant } from "@stackra/tenancy";',
    },
    {
      path: `${DIR}/stackra.config.ts`,
      text: 'import { definePackage } from "@stackra/contracts";',
    },
    { path: `${DIR}/.stackra/gen/wiring.ts`, text: 'export { Bus } from "@stackra/events";' },
    {
      path: `${DIR}/src/__tests__/all.test.ts`,
      text: 'import "@stackra/tenancy";\nimport "@stackra/contracts";\nimport "@stackra/events";',
    },
  ];
  assert.deepEqual(
    checkTestOnlyDependencies({ dir: DIR, dependencies: DEPENDENCIES }, sources),
    [],
  );
});

test("checkTestOnlyDependencies: a dependency nothing imports is knip's, and services are not held to the rule", () => {
  assert.deepEqual(checkTestOnlyDependencies({ dir: DIR, dependencies: DEPENDENCIES }, []), []);
  assert.deepEqual(
    checkTestOnlyDependencies(
      { dir: "services/health", dependencies: { "@stackra/app": "workspace:*" } },
      [
        {
          path: "services/health/src/modules/x/__tests__/readiness.int.test.ts",
          text: 'import "@stackra/app";',
        },
      ],
    ),
    [],
  );
});
