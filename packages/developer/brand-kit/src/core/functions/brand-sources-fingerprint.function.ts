/**
 * Stackra file contract:
 * Purpose: `brandSourcesFingerprint(root)`, one hash of an app's brand sources as they are now (`brand.yaml` and every
 *          file it names), so a build can record which sources it was made from and a store submission can refuse a
 *          build made from other sources (a stale `dist/product/build.json` from before the placeholders were
 *          replaced, or after they came back).
 * Boundary: reads only. No `brand.yaml`: the fixed value `none`.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D6).
 */
import { parseBrandYaml } from "#core/functions/parse-brand-yaml.function";
import { readBrandSources } from "#core/functions/read-brand-sources.function";
import { sha256Hex } from "#core/functions/sha256-hex.function";

/**
 * The fingerprint of the brand sources at `root`.
 *
 * @example
 * const brand = await brandSourcesFingerprint("."); // "9f2c…" or "none"
 */
export async function brandSourcesFingerprint(root: string): Promise<string> {
  const first = await readBrandSources(root);
  if (first.bytes === undefined) return "none";
  const read = parseBrandYaml(new TextDecoder().decode(first.bytes));
  const { files } = "declaration" in read ? await readBrandSources(root, read.declaration) : first;
  const paths = [...files.keys()];
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  paths.sort();
  const lines = [
    `brand.yaml\0${sha256Hex(first.bytes)}`,
    ...paths.map((path) => `${path}\0${sha256Hex(files.get(path) ?? new Uint8Array())}`),
  ];
  return sha256Hex(lines.join("\n"));
}
