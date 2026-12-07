/**
 * Stackra file contract:
 * Purpose: `titleOf(title, locale)`, a registered screen's title in the active locale: the string itself, else the
 *          locale's entry, else English, else the first entry the package gave.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 2).
 */
import type { MobileScreen } from "#src/shell/types/mobile-screen.type";

/**
 * A screen title for `locale`.
 *
 * @example
 * titleOf({ en: "Orders", ar: "الطلبات" }, "ar"); // "الطلبات"
 */
export function titleOf(title: MobileScreen["title"], locale: string): string {
  if (typeof title === "string") return title;
  return title[locale] ?? title["en"] ?? Object.values(title)[0] ?? "";
}
