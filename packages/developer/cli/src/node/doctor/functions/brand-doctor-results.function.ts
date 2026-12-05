/**
 * Stackra file contract:
 * Purpose: `brandDoctorResults(root)`, the doctor's Brand group: with `assets/brand/brand.yaml`, one row per declared
 *          slot family ("brand: web", "3 of 11 slots still the Stackra placeholder: …"), plus one row for problems with
 *          `brand.yaml` or its sources. Placeholders and missing slots are warnings, never failures: dev, preview and
 *          staging may run with them; only a production release refuses them (decision D6).
 * Boundary: read-only (`assetReport`). No `brand.yaml`: no row (core, an app made before 0.34.0).
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D6 and D7); ADR 0027.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import { ASSET_DEFAULTS, assetReport, releaseBlockers } from "@stackra/brand-kit";
import { SlotState } from "@stackra/brand-kit/contracts";

import type { DoctorResult } from "#node/doctor/types/doctor-result.type";

/** The fix every placeholder row names. */
const FIX =
  "replace the sources in assets/brand/ (stackra assets list names each slot), then run stackra assets sync";

/**
 * The Brand rows of the workspace at `root`.
 *
 * @example
 * const rows = await brandDoctorResults("/repo"); // [{ name: "brand: web", status: "warn", … }]
 */
export async function brandDoctorResults(root: string): Promise<DoctorResult[]> {
  if (!existsSync(join(root, ASSET_DEFAULTS.brandFile))) return [];
  const report = await assetReport(root);
  const out: DoctorResult[] = [];
  if (report.problems.length > 0)
    out.push({
      name: "brand: brand.yaml",
      status: "warn",
      detail: report.problems.join("; "),
      fix: "fix assets/brand/brand.yaml (its schema: @stackra/brand-kit/schema/brand.json)",
    });
  const blockers = releaseBlockers(report);
  for (const family of report.declaration?.targets ?? []) {
    const rows = report.rows.filter((row) => row.family === family);
    const left = blockers.filter((row) => row.family === family);
    const missing = rows.filter((row) => row.state === SlotState.Missing);
    const made = rows.filter((row) => row.make === "derived" || row.make === "copied").length;
    const ok = left.length === 0 && missing.length === 0;
    const parts = [
      ...(left.length === 0
        ? []
        : [
            `${left.length} of ${made} slots still the Stackra placeholder (${left.map((row) => row.label).join(", ")}); a production release refuses them`,
          ]),
      ...(missing.length === 0 ? [] : [`missing: ${missing.map((row) => row.label).join(", ")}`]),
    ];
    out.push({
      name: `brand: ${family}`,
      status: ok ? "ok" : "warn",
      ...(ok
        ? { detail: `${made} slot(s) made from your own sources` }
        : { detail: parts.join("; "), fix: FIX }),
    });
  }
  return out;
}
