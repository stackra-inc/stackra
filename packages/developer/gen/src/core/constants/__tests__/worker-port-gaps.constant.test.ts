/**
 * Stackra file contract:
 * Purpose: unit tests of `WORKER_PORT_GAPS` (STA-3922): every row names a port that a committed member manifest
 *          declares (a misspelt row would never fire), carries a reason, a fix and its tracking issue, and a row with a
 *          `workers` driver names one of that port's candidates; the four ports with no Workers driver in this release
 *          (`ImageTransformer`, `ContentCredentials`, `FileScanner`, `WebhookObjectSink`) are named gaps.
 * Boundary: test only; reads the committed `stackra.manifest.json` files of the packages in this repository.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 5); STA-3922.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { WORKER_PORT_GAPS } from "#core/constants/worker-port-gaps.constant";

/** This repository's `packages/` folder (gen lives at `packages/developer/gen`). */
const PACKAGES = resolve(import.meta.dirname, "../../../../../..");

/** A port row of a committed manifest. */
interface PortRow {
  readonly port: string;
  readonly candidates?: readonly string[];
}

/** Every port row in `value`, however deep. */
function portRows(value: unknown): PortRow[] {
  if (Array.isArray(value)) return value.flatMap(portRows);
  if (typeof value !== "object" || value === null) return [];
  const own =
    "port" in value && "classes" in value && typeof value.port === "string"
      ? [value as PortRow]
      : [];
  return [...own, ...Object.values(value).flatMap(portRows)];
}

/** Every port the committed manifests declare, with its candidates. */
function declaredPorts(): Map<string, Set<string>> {
  const ports = new Map<string, Set<string>>();
  for (const category of readdirSync(PACKAGES, { withFileTypes: true })) {
    if (!category.isDirectory()) continue;
    for (const member of readdirSync(join(PACKAGES, category.name), { withFileTypes: true })) {
      const file = join(PACKAGES, category.name, member.name, "stackra.manifest.json");
      if (!member.isDirectory() || !existsSync(file)) continue;
      for (const row of portRows(JSON.parse(readFileSync(file, "utf8"))))
        for (const candidate of row.candidates ?? [])
          ports.set(row.port, (ports.get(row.port) ?? new Set()).add(candidate));
    }
  }
  return ports;
}

const PORTS = declaredPorts();

describe("WORKER_PORT_GAPS", () => {
  it.each(Object.entries(WORKER_PORT_GAPS))(
    "%s is a declared port with a reason, a fix and an issue",
    (port, gap) => {
      expect(PORTS.has(port)).toBe(true);
      expect(gap.why).not.toMatch(/\.$/);
      expect(gap.fix).not.toMatch(/\.$/);
      expect(gap.tracked).toMatch(/^STA-\d+$/);
      if (gap.workers !== undefined)
        expect([...(PORTS.get(port) ?? [])]).toContain(gap.workers.driver);
    },
  );

  it("names the ports with no Workers driver in this release (STA-3922)", () => {
    for (const port of [
      "ImageTransformer",
      "ContentCredentials",
      "FileScanner",
      "WebhookObjectSink",
    ]) {
      expect(WORKER_PORT_GAPS[port]).toBeDefined();
      expect(WORKER_PORT_GAPS[port]?.workers).toBeUndefined();
    }
  });
});
