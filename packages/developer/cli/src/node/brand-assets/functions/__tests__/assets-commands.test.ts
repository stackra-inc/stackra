/**
 * Stackra file contract:
 * Purpose: tests of the app asset kit's CLI surface on a temporary app holding the shipped placeholders:
 *          `stackra assets list` (rows with size, file, placeholder and what if missing; `--json` for agents; exit 1
 *          without `brand.yaml`), `assets sync` (writes the slots, then nothing), `assets check` (placeholders warn,
 *          `--production` fails the required mobile and web slots; drift fails), the `assets` check phase (skipped
 *          without `brand.yaml`), gen's asset step (writes, then `--check` passes and catches a stale README block),
 *          the doctor's Brand rows and group (warnings only), and that Runway's production gate decides from the sources, not the local manifest.
 * Boundary: test only; writes under the OS temporary folder and removes it. Real resvg renders.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit, decisions D6 and D7).
 */
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, describe, expect, it } from "@stackra/testing";

import { ASSET_DEFAULTS } from "@stackra/brand-kit";
import { brandReleaseIssues } from "@stackra/runway/node";

import { genBrandAssets } from "#node/brand-assets/functions/gen-brand-assets.function";
import { appWithBrand } from "#node/brand-assets/functions/__tests__/app-with-brand.fixture";
import { AssetsCheckCommand } from "#node/commands/assets-check.command";
import { AssetsListCommand } from "#node/commands/assets-list.command";
import { AssetsSyncCommand } from "#node/commands/assets-sync.command";
import { ASSETS_PHASE } from "#node/constants/assets-phase.constant";
import { CHECK_PHASES } from "#node/constants/check-phases.constant";
import { DOCTOR_GROUPS } from "#node/doctor/constants/doctor-groups.constant";
import { brandDoctorResults } from "#node/doctor/functions/brand-doctor-results.function";
import { doctorGroup } from "#node/doctor/functions/doctor-group.function";

const COMMANDS = [AssetsListCommand, AssetsSyncCommand, AssetsCheckCommand];
const roots: string[] = [];
const app = (targets: readonly string[]) => {
  const root = appWithBrand(targets);
  roots.push(root);
  return root;
};

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("stackra assets", () => {
  it("lists each declared slot with size, file, placeholder and what if missing", async () => {
    const cwd = app(["repository", "email"]);
    const text = await runCommandForTest(COMMANDS, ["assets", "list"], { cwd });
    expect(text.exitCode).toBe(0);
    expect(text.stdout).toContain("README banner (light and dark)");
    expect(text.stdout).toContain("2560 x 640 PNG, light and dark");
    expect(text.stdout).toContain("file: .stackra/brand/app/email/logo-400.png (+1)");
    expect(text.stdout).toContain("placeholder: yes");
    expect(`${text.stdout}${text.stderr}`).toContain(
      "3 slot(s) still show the Stackra placeholder",
    );
    const json = await runCommandForTest(COMMANDS, ["assets", "list", "--all", "--json"], { cwd });
    const data = (json.json as { data: { rows: { slot: string; state: string }[] } }).data;
    expect(data.rows).toHaveLength(36);
    expect(data.rows.find((row) => row.slot === "android.feature_graphic")?.state).toBe("missing");
    expect(data.rows.find((row) => row.slot === "email.logo")?.state).toBe("placeholder");
  });

  it("exits 1 without brand.yaml", async () => {
    const cwd = app(["email"]);
    rmSync(join(cwd, ASSET_DEFAULTS.brandFile));
    expect((await runCommandForTest(COMMANDS, ["assets", "list"], { cwd })).exitCode).toBe(1);
  });

  it("syncs, then finds nothing to write; check warns on placeholders and --production fails", async () => {
    const cwd = app(["email"]);
    const sync = await runCommandForTest(COMMANDS, ["assets", "sync"], { cwd });
    expect(sync.exitCode).toBe(0);
    expect(existsSync(join(cwd, ASSET_DEFAULTS.outDir, "email/logo-400.png"))).toBe(true);
    expect((await runCommandForTest(COMMANDS, ["assets", "sync"], { cwd })).stdout).toContain(
      "slot file(s) up to date",
    );
    const check = await runCommandForTest(COMMANDS, ["assets", "check"], { cwd });
    expect([check.exitCode, check.stdout.includes("still the Stackra placeholder")]).toEqual([
      0,
      true,
    ]);
    // The required mobile and web slots are checked whatever targets says, so the email-only app is refused.
    const production = await runCommandForTest(COMMANDS, ["assets", "check", "--production"], {
      cwd,
    });
    expect([
      production.exitCode,
      production.stdout.includes("App icon (iOS) is still the Stackra placeholder"),
    ]).toEqual([1, true]);
    writeFileSync(join(cwd, ASSET_DEFAULTS.readme), "# edited\n");
    expect((await runCommandForTest(COMMANDS, ["assets", "check"], { cwd })).exitCode).toBe(1);
  });
});

describe("gen, check and doctor", () => {
  it("runs as the assets check phase, skipped without brand.yaml", async () => {
    expect(CHECK_PHASES.map((phase) => phase.name)).toContain("assets");
    const cwd = app(["email"]);
    const run = { root: cwd } as Parameters<typeof ASSETS_PHASE.run>[0];
    expect((await ASSETS_PHASE.run(run)).findings.map((finding) => finding.rule)).toEqual([
      "stale_readme_block",
    ]);
    await runCommandForTest(COMMANDS, ["assets", "sync"], { cwd });
    expect((await ASSETS_PHASE.run(run)).findings).toEqual([]);
    rmSync(join(cwd, ASSET_DEFAULTS.brandFile));
    expect((await ASSETS_PHASE.run(run)).skipped).toBe("no assets/brand/brand.yaml");
  });

  it("writes in gen, passes gen --check, and fails it on a stale README block", async () => {
    const cwd = app(["repository"]);
    const lines: string[] = [];
    const io = { out: (text: string) => lines.push(text), err: (text: string) => lines.push(text) };
    expect(await genBrandAssets(cwd, false, io)).toBe(true);
    expect(lines).toContain("gen: wrote .github/assets/app/social-preview.png\n");
    expect(await genBrandAssets(cwd, true, io)).toBe(true);
    writeFileSync(join(cwd, ASSET_DEFAULTS.readme), "# edited\n");
    expect(await genBrandAssets(cwd, true, io)).toBe(false);
    expect(await genBrandAssets(join(cwd, "no-brand-here"), true, io)).toBe(true);
  });

  it("warns per family in the Brand group while placeholders remain", async () => {
    const cwd = app(["repository", "email"]);
    const rows = await brandDoctorResults(cwd);
    expect(rows.map((row) => [row.name, row.status])).toEqual([
      ["brand: repository", "warn"],
      ["brand: email", "warn"],
    ]);
    expect(rows[1]?.detail).toContain("1 of 1 slots still the Stackra placeholder (Email logo)");
    expect(doctorGroup("brand: email")).toBe("Brand");
    expect(DOCTOR_GROUPS).toContain("Brand");
    rmSync(join(cwd, ASSET_DEFAULTS.brandFile));
    expect(await brandDoctorResults(cwd)).toEqual([]);
  });

  it("gives Runway's production gate the sources, not the local manifest", async () => {
    const cwd = app(["email"]);
    await runCommandForTest(COMMANDS, ["assets", "sync"], { cwd });
    // A hand-emptied manifest changes nothing: the gate hashes the sources in assets/brand/.
    writeFileSync(join(cwd, ASSET_DEFAULTS.outDir, "asset-manifest.json"), '{"files":[]}');
    const mobile = await brandReleaseIssues(cwd, ["mobile"]);
    expect(mobile.map((issue) => issue.message)).toContain(
      "App icon (iOS) is still the Stackra placeholder (assets/brand/mark.svg + colors); replace the source in assets/brand/ before a production release",
    );
    expect((await brandReleaseIssues(cwd, ["web"])).length).toBeGreaterThan(0);
    // Deleting brand.yaml does not turn the gate off: Runway asks only for a family the product ships.
    rmSync(join(cwd, ASSET_DEFAULTS.brandFile));
    expect((await brandReleaseIssues(cwd, ["mobile"]))[0]?.message).toContain(
      "run stackra assets list",
    );
  });
});
