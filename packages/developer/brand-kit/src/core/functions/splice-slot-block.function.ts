/**
 * Stackra file contract:
 * Purpose: `spliceSlotBlock(readme, block)`, the README text with its generated slot block replaced by `block` (the
 *          text between and including the two markers); a README without the markers gets the block appended after
 *          one blank line, and no README (`undefined`) becomes a heading plus the block.
 * Boundary: pure; every line outside the markers is kept byte for byte.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D7).
 */
import { ASSET_DEFAULTS } from "#core/constants/asset-defaults.constant";

/**
 * The README with `block` in place.
 *
 * @example
 * writeFileSync(readmePath, spliceSlotBlock(readFileSync(readmePath, "utf8"), renderSlotBlock(report)));
 */
export function spliceSlotBlock(readme: string | undefined, block: string): string {
  if (readme === undefined) return `# Brand sources\n\n${block}\n`;
  const begin = readme.indexOf(ASSET_DEFAULTS.blockBegin);
  const end = readme.indexOf(ASSET_DEFAULTS.blockEnd, begin);
  if (begin === -1 || end === -1) return `${readme.replace(/\n*$/, "")}\n\n${block}\n`;
  return `${readme.slice(0, begin)}${block}${readme.slice(end + ASSET_DEFAULTS.blockEnd.length)}`;
}
