/**
 * Stackra file contract:
 * Purpose: unit tests of `bypassImportFindings`: every way a banned module is loaded (a named import, a side-effect
 *          import, a re-export, a dynamic `import()`, `require()`, a subpath and a scope) is one finding at its line
 *          naming what to use instead; a type-only import, a commented-out import, a module that only shares a prefix
 *          (`typeorm` is not `type`, `honox-like` is not `hono`) and a line marked `stackra-allow-bypass: <reason>`
 *          are not; a marker without a reason does not count.
 * Boundary: test only; pure function over strings.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0142; STA-3633 (S10).
 */
import { describe, expect, it } from "vitest";

import { bypassImportFindings } from "#node/functions/bypass-import-findings.function";

/** The phase the findings belong to. */
const PHASE = { name: "bypass", tool: "stackra", adr: "0142" } as const;

/** The `[line, message start]` of each finding in `text`. */
const found = (text: string): [number | null, string][] =>
  bypassImportFindings("services/a/src/app.ts", text, PHASE).map((finding) => [
    finding.line,
    finding.message.split(";")[0] ?? "",
  ]);

describe(bypassImportFindings, () => {
  it("finds every way a banned module is loaded, at its line", () => {
    const text = [
      'import { Hono } from "hono";',
      'import "express";',
      "export { drizzle } from 'drizzle-orm/node-postgres';",
      'const auth = await import("better-auth");',
      'const pg = require("pg");',
      "import {",
      "  Button,",
      '} from "@heroui/react";',
      'import { S3Client } from "@aws-sdk/client-s3";',
    ].join("\n");
    expect(found(text)).toEqual([
      [1, "imports hono directly"],
      [2, "imports express directly"],
      [3, "imports drizzle-orm/node-postgres directly"],
      [4, "imports better-auth directly"],
      [5, "imports pg directly"],
      [8, "imports @heroui/react directly"],
      [9, "imports @aws-sdk/client-s3 directly"],
    ]);
  });

  it("names the Stackra replacement and the ADR, as an error with no fix", () => {
    const [finding] = bypassImportFindings("apps/web/src/a.ts", 'import "stripe";', PHASE);
    expect(finding).toMatchObject({
      phase: "bypass",
      rule: "bypass-import",
      path: "apps/web/src/a.ts",
      severity: "error",
      fixable: false,
      adr: "0142",
    });
    expect(finding?.message).toContain("@stackra/payments");
    expect(finding?.message).toContain("stackra-allow-bypass");
  });

  it("leaves type-only imports, comments and look-alike names alone", () => {
    const text = [
      'import type { Context } from "hono";',
      'export type { Pool } from "pg";',
      '// import { Hono } from "hono";',
      '/* const x = require("express"); */',
      'import typeorm from "typeorm-like";',
      'import { a } from "honox-like";',
      'import { b } from "@stackra/ui";',
      'const url = "https://example.com/from \\"hono\\"";',
    ].join("\n");
    expect(found(text)).toEqual([]);
  });

  it("honours a reviewed exception on the line or the line above, but only with a reason", () => {
    const text = [
      "// stackra-allow-bypass: the webhook signature check needs the raw SDK (STA-1)",
      'import Stripe from "stripe";',
      'import twilio from "twilio"; // stackra-allow-bypass: legacy number porting',
      "// stackra-allow-bypass:",
      'import { Resend } from "resend";',
    ].join("\n");
    expect(found(text)).toEqual([[5, "imports resend directly"]]);
  });
});
