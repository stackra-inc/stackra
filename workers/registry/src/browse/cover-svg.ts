/**
 * Stackra file contract:
 * Purpose: `coverSvg`: the generated cover of an item or a namespace that declares no image of its own: an inline SVG
 *          pattern (dots, stripes, rings or blocks) drawn from a seed of the name, so the same name always gets the
 *          same cover, on every page, every deploy and every data centre (STA-3826).
 * Boundary: pure; no request, no randomness but the name's seed, no external reference (no `href`, no `url()`, no
 *           `<image>`, `<use>`, `<script>` or `<foreignObject>`), no colour: every shape carries a class
 *           (`cv-bg`, `cv-a`, `cv-b`, `cv-d`) that the page CSS colours with the namespace's accent, so the cover
 *           follows light and dark and the namespace's configured colours. Decorative: `aria-hidden`.
 * Runtime: worker
 * Governing contract: ADR 0453; the stackra theme (@stackra/tokens, copied into BROWSE_STYLE); STA-3826.
 */

/** The cover's drawing box; the page scales it to the card with `slice`, so any card width is filled. */
const WIDTH = 320;
const HEIGHT = 120;

/**
 * The name's seed: FNV-1a over its UTF-16 code units, as an unsigned 32-bit number. Stable across runtimes (only
 * `Math.imul` and shifts), unlike any platform hash.
 */
const seedOf = (name: string): number => {
  let hash = 0x81_1c_9d_c5;
  for (let index = 0; index < name.length; index += 1) {
    hash ^= name.codePointAt(index) ?? 0;
    hash = Math.imul(hash, 0x01_00_01_93);
  }
  return hash >>> 0;
};

/**
 * A small deterministic generator (mulberry32) seeded by the name: each call answers the next number in [0, 1).
 * The same seed always yields the same sequence, so the cover never changes for a name.
 */
const generatorOf = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
};

/** A whole number in [min, max], from the generator. */
const between = (next: () => number, min: number, max: number): number =>
  min + Math.floor(next() * (max - min + 1));

/**
 * Dots on a grid: about half the cells hold a dot, large or small, drawn as zero-length round-capped strokes
 * (`M x yh0`), so a whole field is two short paths.
 */
const dots = (next: () => number): string => {
  const step = between(next, 16, 24);
  const big: string[] = [];
  const small: string[] = [];
  for (let y = step / 2; y < HEIGHT; y += step)
    for (let x = step / 2; x < WIDTH; x += step) {
      const roll = next();
      if (roll < 0.22) big.push(`M${Math.round(x)} ${Math.round(y)}h0`);
      else if (roll < 0.6) small.push(`M${Math.round(x)} ${Math.round(y)}h0`);
    }
  return `<path class="cv-d" stroke-width="${Math.round(step * 0.45)}" stroke-linecap="round" d="${big.join("")}"/><path class="cv-d cv-soft" stroke-width="${Math.round(step * 0.22)}" stroke-linecap="round" d="${small.join("")}"/>`;
};

/** Diagonal bands of varying width, leaning one way or the other, as one filled path. */
const stripes = (next: () => number): string => {
  const lean = next() < 0.5 ? -HEIGHT : HEIGHT;
  const strong: string[] = [];
  const soft: string[] = [];
  for (let x = -HEIGHT; x < WIDTH + HEIGHT;) {
    const width = between(next, 6, 22);
    const band = `M${x} 0h${width}l${lean} ${HEIGHT}h${-width}z`;
    (next() < 0.5 ? strong : soft).push(band);
    x += width + between(next, 8, 28);
  }
  return `<path class="cv-a" d="${strong.join("")}"/><path class="cv-b" d="${soft.join("")}"/>`;
};

/** Concentric rings around a point near one end of the cover, as one stroked path of circles. */
const rings = (next: () => number): string => {
  const cx = next() < 0.5 ? between(next, 0, 80) : between(next, 240, 320);
  const cy = between(next, 10, 110);
  const gap = between(next, 10, 16);
  const circles: string[] = [];
  for (let r = gap; r < 340; r += gap)
    circles.push(`M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`);
  return `<path class="cv-r" fill="none" stroke-width="${between(next, 2, 4)}" d="${circles.join("")}"/>`;
};

/** A symmetric field of squares (an identicon-like block pattern), mirrored around the cover's middle. */
const blocks = (next: () => number): string => {
  const size = 20;
  const columns = WIDTH / size;
  const strong: string[] = [];
  const soft: string[] = [];
  for (let row = 0; row < HEIGHT / size; row += 1)
    for (let column = 0; column < columns / 2; column += 1) {
      const roll = next();
      if (roll > 0.55) continue;
      const target = roll < 0.25 ? strong : soft;
      for (const at of [column, columns - 1 - column])
        target.push(`M${at * size + 1} ${row * size + 1}h${size - 2}v${size - 2}h${2 - size}z`);
    }
  return `<path class="cv-a" d="${strong.join("")}"/><path class="cv-b" d="${soft.join("")}"/>`;
};

/** The pattern families, picked by the seed. */
const PATTERNS: readonly ((next: () => number) => string)[] = [dots, stripes, rings, blocks];

/**
 * The generated cover of a name: the same SVG for the same name, always.
 *
 * @param name - the item's full name (`@scope/name`) or a namespace's scope (`@scope`).
 * @example
 * coverSvg("@stackra/core"); // '<svg class="cover-art" viewBox="0 0 320 120" … data-pattern="2">…</svg>'
 */
export function coverSvg(name: string): string {
  const seed = seedOf(name);
  const pattern = seed % PATTERNS.length;
  const draw = PATTERNS[pattern] ?? dots;
  return `<svg class="cover-art" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" data-pattern="${pattern}"><rect class="cv-bg" width="${WIDTH}" height="${HEIGHT}"/>${draw(generatorOf(seed))}</svg>`;
}
