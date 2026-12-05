/**
 * Stackra file contract:
 * Purpose: `runAssetKit(options)`, one app asset kit run (`stackra assets sync` / `check`, folded into `stackra gen`
 *          and `gen --check`). It reads `assets/brand/brand.yaml` and its sources, composes the virtual kit
 *          (`brandKitInput`), renders every output of the declared families (`FAMILY_OUTPUTS`) plus the copied slots,
 *          and records each file in the asset manifest with `placeholder` set when it was made from a Stackra mark.
 *          Write mode writes `.stackra/brand/app/` (removing files its earlier manifest listed and this run no longer
 *          makes), the committed repository images (decision D3: `.github/assets/app/`, only when the `repository`
 *          family is declared) and the generated slot block of `assets/brand/README.md`, each only when it changed.
 *          Check mode writes nothing: it builds twice (determinism) and compares the output folder's manifest, the
 *          committed images and the README block with a fresh build (drift).
 * Boundary: the only writer of the app asset kit; it writes under `.stackra/brand/app/`, the committed image paths of
 *           `ASSET_SLOTS` and the README block, nothing else, and never through a committed symlink (`unsafe_path`).
 *           A missing or invalid `brand.yaml`, a source resvg cannot render and a corrupt local manifest are issues
 *           or ignored, never a throw.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D3, D6, D7 and D9; generated files never
 *                     committed, except the repository images).
 */
import { existsSync, readFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";

import { SlotMake } from "#contracts/enums/slot-make.enum";
import { SlotState } from "#contracts/enums/slot-state.enum";
import type { AssetKitResult } from "#contracts/types/asset-kit-result.type";
import type { AssetKitRunOptions } from "#contracts/types/asset-kit-run-options.type";
import type { AssetManifest } from "#contracts/types/asset-manifest.type";
import type { BrandCheckIssue } from "#contracts/types/brand-check-issue.type";
import type { BrandOutput } from "#contracts/enums/brand-output.enum";
import type { GeneratedFile } from "#contracts/types/generated-file.type";
import type { KitInput } from "#contracts/types/kit-input.type";
import type { SourceRole } from "#contracts/types/source-role.type";
import type { SvgRenderer } from "#contracts/types/svg-renderer.type";
import { ASSET_DEFAULTS } from "#core/constants/asset-defaults.constant";
import { ASSET_SLOTS } from "#core/constants/asset-slots.constant";
import { BRAND_DEFAULTS } from "#core/constants/brand-defaults.constant";
import { FAMILY_OUTPUTS } from "#core/constants/family-outputs.constant";
import { KIT_SOURCES } from "#core/constants/kit-sources.constant";
import { assetManifestOf } from "#core/functions/asset-manifest-of.function";
import { assetReport } from "#core/functions/asset-report.function";
import { brandKitInput } from "#core/functions/brand-kit-input.function";
import { createResvgRenderer } from "#core/functions/create-resvg-renderer.function";
import { declaredFile } from "#core/functions/declared-file.function";
import { generateBrand } from "#core/functions/generate-brand.function";
import { missingSources } from "#core/functions/missing-sources.function";
import { readBrandSources } from "#core/functions/read-brand-sources.function";
import { renderSlotBlock } from "#core/functions/render-slot-block.function";
import { spliceSlotBlock } from "#core/functions/splice-slot-block.function";
import { unsafeWritePath } from "#core/functions/unsafe-write-path.function";

/** Same bytes? */
const same = (one: Uint8Array | undefined, two: Uint8Array) =>
  one !== undefined &&
  one.byteLength === two.byteLength &&
  one.every((byte, at) => byte === two[at]);

/** Path to hash of every file of a manifest. */
const hashes = (value: AssetManifest) =>
  new Map(value.files.map((file) => [file.path, file.sha256]));

/** The file at `path`, or `undefined`. */
const readOptional = (path: string) =>
  existsSync(path) ? new Uint8Array(readFileSync(path)) : undefined;

/** The asset manifest an earlier run left, or `undefined` when there is none or it is not JSON (a fresh run rewrites
 *  it; a corrupt local file must not stop `stackra gen`). */
function readManifest(path: string): AssetManifest | undefined {
  const bytes = readOptional(path);
  if (bytes === undefined) return undefined;
  try {
    const value = JSON.parse(new TextDecoder().decode(bytes)) as AssetManifest;
    return Array.isArray(value.files) ? value : undefined;
  } catch {
    return undefined;
  }
}

/** Every made file of the declared families: the rendered outputs plus the copied slots. */
async function build(
  input: KitInput,
  outputs: readonly BrandOutput[],
  copies: readonly GeneratedFile[],
  render: SvgRenderer,
): Promise<GeneratedFile[]> {
  return [...(await generateBrand(input, outputs, render)), ...copies];
}

/**
 * Builds (or checks) the app asset slots of the repository at `options.root`.
 *
 * @example
 * const result = await runAssetKit({ root: ".", check: true });
 * if (!result.ok) process.exitCode = 1;
 */
export async function runAssetKit(options: AssetKitRunOptions = {}): Promise<AssetKitResult> {
  const root = resolve(options.root ?? ".");
  const report = await assetReport(root);
  const { declaration } = report;
  const issues: BrandCheckIssue[] = report.problems.map((message) => ({
    code: declaration === undefined ? "invalid_brand_yaml" : "invalid_source",
    path: ASSET_DEFAULTS.brandFile,
    message,
  }));
  if (declaration === undefined || issues.length > 0)
    return { ok: false, issues, changed: [], report };

  const { bytes = new Uint8Array(), files } = await readBrandSources(root, declaration);
  const input = brandKitInput(declaration, files, bytes);
  const families = new Set(declaration.targets);
  const wanted = [...new Set(declaration.targets.flatMap((family) => FAMILY_OUTPUTS[family]))];
  // An output whose source is not declared (a `repository` family without a logo) is reported, not rendered.
  const outputs = wanted.filter((output) => {
    const missing = missingSources(input, output);
    for (const path of missing)
      issues.push({
        code: "missing_source",
        path: ASSET_DEFAULTS.brandFile,
        message: `the ${output} output needs ${path === KIT_SOURCES.logoLight ? "logo.light" : path}; declare it in brand.yaml`,
      });
    return missing.length === 0;
  });

  // Copied slots: the Icon Composer folder file by file, and the docs logos as their SVG sources.
  const copies: GeneratedFile[] = [];
  for (const slot of ASSET_SLOTS)
    if (slot.make === SlotMake.Copied && families.has(slot.family) && slot.output !== undefined) {
      if (slot.id === "ios.icon_composer") {
        const folder = declaredFile(declaration, "iconComposer");
        const target = slot.files[0]?.path ?? "";
        for (const [path, content] of files)
          if (folder !== undefined && path.startsWith(`${folder}/`))
            copies.push({
              path: `${target}${path.slice(folder.length)}`,
              output: slot.output,
              bytes: content,
            });
      } else
        for (const [index, made] of slot.files.entries()) {
          const source = input.sources.get(
            index === 0 ? KIT_SOURCES.logoLight : KIT_SOURCES.logoDark,
          );
          if (source !== undefined)
            copies.push({ path: made.path, output: slot.output, bytes: source });
        }
    }

  const render = options.render ?? (await createResvgRenderer([]));
  let made: GeneratedFile[];
  try {
    made = await build(input, outputs, copies, render);
  } catch (error) {
    // A malformed SVG makes resvg throw: one issue naming the cause, never a stack trace out of `stackra gen`.
    issues.push({
      code: "render_failed",
      path: ASSET_DEFAULTS.brandDir,
      message: `a source could not be rendered (${error instanceof Error ? error.message : String(error)}); check that each SVG opens in a browser`,
    });
    return { ok: false, issues, changed: [], report };
  }
  // A made file is a placeholder when any source of a slot listing it is one (whatever families are declared, since
  // the app icon output also writes the desktop PNGs); a file no slot lists follows the mark.
  const roleState = new Map(report.sources.map((source) => [source.role, source.state]));
  const fromPlaceholder = (inputs: readonly SourceRole[]) =>
    inputs.some((role) => roleState.get(role) === SlotState.Placeholder);
  const placeholderOf = (path: string) => {
    const slots = ASSET_SLOTS.filter((slot) =>
      slot.files.some((file) => path === file.path || path.startsWith(`${file.path}/`)),
    );
    return slots.length === 0
      ? fromPlaceholder(["mark"])
      : slots.some((slot) => fromPlaceholder(slot.inputs));
  };
  const plain = assetManifestOf(input, made);
  const manifest: AssetManifest = {
    ...plain,
    files: plain.files.map((entry) => ({ ...entry, placeholder: placeholderOf(entry.path) })),
  };

  // The committed repository images (decision D3) and the README block.
  const byPath = new Map(made.map((file) => [file.path, file.bytes]));
  const committed: { readonly path: string; readonly bytes: Uint8Array }[] = [];
  for (const slot of ASSET_SLOTS)
    if (families.has(slot.family))
      for (const [index, target] of (slot.committed ?? []).entries()) {
        const content = byPath.get(slot.files[index]?.path ?? "");
        if (content !== undefined) committed.push({ path: target, bytes: content });
      }
  const readmePath = join(root, ASSET_DEFAULTS.readme);
  const readmeNow = readOptional(readmePath);
  const readme = new TextEncoder().encode(
    spliceSlotBlock(
      readmeNow === undefined ? undefined : new TextDecoder().decode(readmeNow),
      renderSlotBlock(report),
    ),
  );
  const outDir = join(root, ASSET_DEFAULTS.outDir);
  const manifestPath = join(outDir, BRAND_DEFAULTS.manifestFile);
  const changed: string[] = [];
  // Every place the kit writes must be a real path inside the app: a committed symlink is refused, not followed.
  const unsafe = new Map<string, string>();
  for (const path of [
    ASSET_DEFAULTS.outDir,
    ASSET_DEFAULTS.readme,
    ...committed.map((file) => file.path),
  ]) {
    const reason = unsafeWritePath(root, path);
    if (reason !== undefined) {
      unsafe.set(path, reason);
      issues.push({ code: "unsafe_path", path, message: reason });
    }
  }
  const outSafe = !unsafe.has(ASSET_DEFAULTS.outDir);

  if (options.check !== true) {
    const before = outSafe ? readManifest(manifestPath) : undefined;
    const kept = new Set(made.map((file) => file.path));
    // Only paths that resolve inside the output folder are removed (a tampered manifest may hold `..\\x` on Windows).
    for (const old of before?.files ?? []) {
      const target = resolve(outDir, String(old.path));
      if (!kept.has(old.path) && target.startsWith(`${outDir}${sep}`))
        await rm(target, { force: true });
    }
    for (const file of outSafe ? made : []) {
      const target = join(outDir, file.path);
      if (same(readOptional(target), file.bytes)) continue;
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, file.bytes);
      changed.push(`${ASSET_DEFAULTS.outDir}/${file.path}`);
    }
    if (outSafe) {
      await mkdir(outDir, { recursive: true });
      await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    }
    for (const file of committed.filter((entry) => !unsafe.has(entry.path))) {
      if (same(readOptional(join(root, file.path)), file.bytes)) continue;
      await mkdir(dirname(join(root, file.path)), { recursive: true });
      await writeFile(join(root, file.path), file.bytes);
      changed.push(file.path);
    }
    if (!unsafe.has(ASSET_DEFAULTS.readme) && !same(readmeNow, readme)) {
      await writeFile(readmePath, readme);
      changed.push(ASSET_DEFAULTS.readme);
    }
    return { ok: issues.length === 0, issues, changed, manifest, report };
  }

  let again: AssetManifest;
  try {
    again = assetManifestOf(input, await build(input, outputs, copies, render));
  } catch {
    again = { ...manifest, files: [] };
  }
  const second = hashes(again);
  for (const file of manifest.files)
    if (second.get(file.path) !== file.sha256)
      issues.push({
        code: "not_deterministic",
        path: file.path,
        message: "two builds from the same sources gave different bytes",
      });
  const previous = outSafe ? readManifest(manifestPath) : undefined;
  if (previous !== undefined) {
    const old = hashes(previous);
    const fresh = hashes(manifest);
    for (const path of new Set([...old.keys(), ...fresh.keys()]))
      if (old.get(path) !== fresh.get(path)) {
        changed.push(`${ASSET_DEFAULTS.outDir}/${path}`);
        issues.push({
          code: "stale_output",
          path: `${ASSET_DEFAULTS.outDir}/${path}`,
          message: "differs from a fresh build; run stackra assets sync",
        });
      }
  }
  for (const file of committed)
    if (!same(readOptional(join(root, file.path)), file.bytes)) {
      changed.push(file.path);
      issues.push({
        code: "stale_committed",
        path: file.path,
        message: "the committed image differs from a fresh render; run stackra gen",
      });
    }
  if (!same(readmeNow, readme)) {
    changed.push(ASSET_DEFAULTS.readme);
    issues.push({
      code: "stale_readme_block",
      path: ASSET_DEFAULTS.readme,
      message: "the generated slot block is stale; run stackra gen",
    });
  }
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  issues.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return { ok: issues.length === 0, issues, changed, manifest, report };
}
