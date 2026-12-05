/**
 * Stackra file contract:
 * Purpose: `brandYaml(targets, extra?)`, a test fixture: the text of a `brand.yaml` that names the four shipped
 *          placeholders and the Stackra tile colours, for the families given, with optional extra lines.
 * Boundary: test support only; never imported by package code.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit, decision D1).
 */

/**
 * A `brand.yaml` declaring `targets`.
 *
 * @example
 * const text = brandYaml(["repository", "email"]);
 */
export function brandYaml(targets: readonly string[], extra = ""): string {
  return [
    "# A test declaration: the template's shipped file, shortened.",
    "version: 1",
    "name:",
    "  en: Acme",
    "mark: mark.svg",
    "markMono: mark.mono.png",
    "logo:",
    "  light: logo.svg",
    "  dark: logo.dark.svg",
    "colors:",
    '  brand: "#1C1E21"',
    '  onBrand: "#E2E9F0"',
    `targets: [${targets.join(", ")}]`,
    extra,
  ].join("\n");
}
