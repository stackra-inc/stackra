/**
 * Stackra file contract:
 * Purpose: `logicalStartOf`: where the web SegmentedControl's thumb goes, as a logical (inline-start) offset and a
 *          width, so the thumb sits under the chosen option in LTR and RTL alike (STA-3708).
 * Boundary: a pure DOM read (layout boxes and the computed direction); no state, no writes.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); ADR 0060 (RTL).
 */

/**
 * The distance from the track's inline-start padding edge to a segment's inline-start border edge, in pixels.
 *
 * `offsetLeft` is physical: in RTL the first option sits at the right, so a thumb placed with `left` from a number
 * measured in one direction lands under the wrong option once the direction flips (the bug in STA-3708: a locale
 * switch sets `dir` after this component's layout effect has run). The logical start does not depend on the
 * direction: the second option is the same distance from the start edge in English and in Arabic. So the thumb is
 * placed with `inset-inline-start`, which the browser resolves against the live direction.
 *
 * @param track - The RadioGroup element (the thumb's containing block: it is `position: relative`).
 * @param segment - The chosen radio's label element.
 * @returns The logical start offset and the width of the segment.
 */
export function logicalStartOf(
  track: HTMLElement,
  segment: HTMLElement,
): { start: number; width: number } {
  const isRtl = getComputedStyle(track).direction === "rtl";
  const width = segment.offsetWidth;
  // `clientWidth` is the padding box, the box `offsetLeft` and `inset-inline-start` are both measured from.
  const start = isRtl ? track.clientWidth - segment.offsetLeft - width : segment.offsetLeft;
  return { start, width };
}
