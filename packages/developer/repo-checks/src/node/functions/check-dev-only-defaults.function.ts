/**
 * Stackra file contract:
 * Purpose: `checkDevOnlyDefaults(path, text, allowed)`, the `dev-only-defaults` rule (ADR 0541, amendment of
 *          2026-12-09; STA-3944): a config schema field whose zod default is `memory` or `ephemeral` is named in a
 *          `refuseDevOnly(...)` call of the same file (so a deployed environment refuses that value at boot), or it is
 *          an entry of `allowed` (`<path>#<field>`, or `<path>#*` for a whole file), the reviewed list of fields where the value is fine in a
 *          deployment, each with its reason.
 * Boundary: pure, text only. A default is `.default("memory")` or `.default("ephemeral")` (either quote) outside a
 *           comment line; its field is the nearest `<name>:` that starts a line at or above it. A field counts as
 *           refused when `<name>:` appears inside the parentheses of a `refuseDevOnly(` call in the file. Only the
 *           zod schemas are read: a shape class's initializer equals its schema's default (each package tests that).
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 1 and 5; amendment of 2026-12-09); ADR 0266 (decision 2); STA-3944.
 */

/** A dev-only zod default. */
const DEFAULT = /\.default\(\s*["'](memory|ephemeral)["']\s*\)/g;

/** A line that starts a field: `  name: …`. */
const FIELD = /^\s*([A-Za-z_$][\w$]*)\s*:/;

/** True when the line is a comment line. */
const isComment = (line: string): boolean => /^\s*(?:\/\/|\/\*|\*)/.test(line);

/** The text inside the parentheses of each `refuseDevOnly(` call. */
function refusals(text: string): string[] {
  const out: string[] = [];
  for (const match of text.matchAll(/\brefuseDevOnly\(/g)) {
    let depth = 1;
    let at = (match.index ?? 0) + match[0].length;
    const start = at;
    for (; at < text.length && depth > 0; at += 1) {
      if (text[at] === "(") depth += 1;
      else if (text[at] === ")") depth -= 1;
    }
    out.push(text.slice(start, at));
  }
  return out;
}

/**
 * The dev-only-default findings of one TS source file.
 *
 * @param path - repository-relative, used in the findings and the allow-list keys.
 * @param text - the file's contents.
 * @param allowed - the `<path>#<field>` keys that may keep their dev-only default (`<path>#*` for every field of a file).
 * @example
 * checkDevOnlyDefaults("packages/runtime/cache/src/core/constants/cache-config-schema.constant.ts", source, new Set());
 */
export function checkDevOnlyDefaults(
  path: string,
  text: string,
  allowed: ReadonlySet<string> = new Set(),
): string[] {
  const lines = text.split("\n");
  const calls = refusals(text);
  const out: string[] = [];
  for (const match of text.matchAll(DEFAULT)) {
    const at = text.slice(0, match.index).split("\n").length - 1;
    if (isComment(lines[at] ?? "")) continue;
    let field: string | undefined;
    for (let line = at; line >= 0 && field === undefined; line -= 1)
      field = FIELD.exec(lines[line] ?? "")?.[1];
    if (field === undefined) continue;
    if (allowed.has(`${path}#${field}`) || allowed.has(`${path}#*`)) continue;
    const named = new RegExp(`(?:^|[\\s{,])${field.replaceAll("$", "\\$")}\\s*:`);
    if (calls.some((call) => named.test(call))) continue;
    out.push(
      `${path}:${at + 1}: \`${field}\` defaults to ${match[1]}, which a deployed environment must refuse: name it in ` +
        "`refuseDevOnly` of @stackra/config, or add it to DEV_ONLY_DEFAULTS_ALLOWED with the reason (ADR 0541)",
    );
  }
  return out;
}
