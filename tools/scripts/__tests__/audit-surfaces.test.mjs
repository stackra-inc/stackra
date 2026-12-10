/**
 * Stackra file contract:
 * Purpose: the guard of ADR 0212 decision 1 as amended 9 Dec 2026 (STA-3958): every security and money surface listed
 *          in `tools/scripts/audit-surfaces.yaml` still records its audit event (its file holds the event constant and
 *          the call that writes the entry, and none of what it must no longer hold); every `AuditEventDefinition`
 *          constant declared under packages/ is listed, so a new audit event cannot ship unreviewed; and ADR 0212 names
 *          every listed event, so the decision and the code stay one list.
 * Boundary: reads committed files only; no build, no network. It checks text markers, not behaviour: each event's
 *           unit tests (named in the ADR amendment) prove the entry is written.
 * Runtime: node
 * Governing contract: ADR 0212 (decision 1, as amended 9 Dec 2026 by STA-3958); ADR 0022 (tests live in tests folders).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SURFACES = parse(
  readFileSync(join(ROOT, "tools/scripts/audit-surfaces.yaml"), "utf8"),
).surfaces;
const ADR = readFileSync(
  join(ROOT, "apps/docs/src/docs/adr/0212-audit-evidence-access-logs-hash-chain-and-retention.mdx"),
  "utf8",
);

/** Every non-test `.ts` file under `dir`, skipping dependencies, builds and tests. */
function sourcesUnder(dir) {
  const found = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist" || name === "__tests__" || name.startsWith("."))
      continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) found.push(...sourcesUnder(path));
    else if (name.endsWith(".ts") && !name.endsWith(".test.ts") && !name.endsWith(".d.ts"))
      found.push(path);
  }
  return found;
}

test("the surface list is well formed", () => {
  assert.ok(Array.isArray(SURFACES) && SURFACES.length > 0);
  for (const surface of SURFACES) {
    assert.match(surface.event, /^[a-z_]+(\.[a-z_]+)+$/, `${surface.event}: <module>.<verb> name`);
    assert.ok(
      Array.isArray(surface.requires) && surface.requires.length > 0,
      `${surface.event}: requires`,
    );
  }
});

test("every listed surface still records its audit event", () => {
  for (const surface of SURFACES) {
    const text = readFileSync(join(ROOT, surface.file), "utf8");
    for (const marker of surface.requires)
      assert.ok(
        text.includes(marker),
        `${surface.file} no longer contains "${marker}" (${surface.event})`,
      );
    for (const marker of surface.forbids ?? [])
      assert.ok(
        !text.includes(marker),
        `${surface.file} contains "${marker}" again (${surface.event})`,
      );
  }
});

test("every AuditEventDefinition in packages/ is a listed surface", () => {
  const listed = new Set(SURFACES.map((surface) => surface.event));
  const declared = /:\s*AuditEventDefinition\s*=\s*Object\.freeze\(\{\s*name:\s*"([^"]+)"/g;
  for (const file of sourcesUnder(join(ROOT, "packages")))
    for (const match of readFileSync(file, "utf8").matchAll(declared))
      assert.ok(
        listed.has(match[1]),
        `${relative(ROOT, file)} declares the audit event "${match[1]}", which tools/scripts/audit-surfaces.yaml does not list`,
      );
});

test("ADR 0212 names every listed event", () => {
  for (const surface of SURFACES)
    assert.ok(ADR.includes(`\`${surface.event}\``), `ADR 0212 does not name \`${surface.event}\``);
});
