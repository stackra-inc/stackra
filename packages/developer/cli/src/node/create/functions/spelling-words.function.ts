/**
 * Stackra file contract:
 * Purpose: `spellingWords(files, names)`, a new app's files with its spelling list knowing the app's own words: the
 *          package name, the product key and the npm scope without its `@`. A starter's rename only turns its own
 *          placeholder entries into the name and the key, so a custom scope that is no dictionary word
 *          (`@zylo-k9`) failed the app's own spelling check on day one (plan item A16, lesson L22). A word already
 *          listed, in any case, is not added twice; the new ones go right after the app's name in the list (the
 *          starter's "this app's name" group), else at its end.
 * Boundary: pure; returns a new map and changes only the cspell config (`cspell.config.yaml` and the other YAML names
 *           cspell reads). A starter with no YAML cspell config, or one with no `words` list, is returned as it is.
 * Runtime: node
 * Governing contract: Stackra ADR 0300 decision 5 (enforced spell checking); STA-2877 plan item A16.
 */
import { isScalar, isSeq, parseDocument } from "yaml";

/** The YAML config names cspell reads at a project root, most common first. */
const CONFIGS = [
  "cspell.config.yaml",
  "cspell.config.yml",
  "cspell.yaml",
  "cspell.yml",
  ".cspell.yaml",
  ".cspell.yml",
];

const decoder = new TextDecoder();
const encoder = new TextEncoder();

/** A list item's word in lower case, or undefined for anything but a string. */
const listed = (item: unknown): string | undefined =>
  isScalar(item) && typeof item.value === "string" ? item.value.toLowerCase() : undefined;

/**
 * The files with the app's words in its spelling list.
 *
 * @param files - the app's files by POSIX path, as `starterFiles` returns them.
 * @param names - the app's package name, product key and npm scope (`@kebab`).
 * @example
 * spellingWords(files, { name: "northwind-field-ops", key: "northwindfieldops", scope: "@zylo-k9" });
 * // cspell.config.yaml's `words` now also lists "zylo-k9"
 */
export function spellingWords(
  files: ReadonlyMap<string, Uint8Array>,
  names: { readonly name: string; readonly key: string; readonly scope: string },
): Map<string, Uint8Array> {
  const out = new Map(files);
  const path = CONFIGS.find((candidate) => files.has(candidate));
  const bytes = path === undefined ? undefined : files.get(path);
  if (path === undefined || bytes === undefined) return out;
  const document = parseDocument(decoder.decode(bytes));
  const words = document.get("words");
  if (!isSeq(words)) return out;

  const known = new Set(words.items.map(listed));
  // A hyphenated entry is enough: cspell checks a hyphenated word as listed, and the starter's own
  // `acme-platform` entry already covers a hyphenated app name this way (L22's gate run).
  const wanted = [names.name, names.key, names.scope.replace(/^@/, "")].filter(
    (word, index, all) => word !== "" && all.indexOf(word) === index,
  );
  const missing = wanted.filter((word) => !known.has(word.toLowerCase()));
  if (missing.length === 0) return out;

  // After the last of the app's own names the list holds (the starter's "this app's name" group), else at the end.
  const anchors = new Set([names.name.toLowerCase(), names.key.toLowerCase()]);
  let at = words.items.length;
  words.items.forEach((item, index) => {
    if (anchors.has(listed(item) ?? "")) at = index + 1;
  });
  words.items.splice(at, 0, ...missing.map((word) => document.createNode(word)));
  out.set(path, encoder.encode(document.toString()));
  return out;
}
