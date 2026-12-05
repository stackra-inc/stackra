/**
 * Stackra file contract:
 * Purpose: `appMetadata(files, answers)`, a new app's files with `stackra create`'s package answers written in: the
 *          root `package.json` gets `description`, `license`, `author`, and `repository`, `homepage` and `bugs`
 *          (`repositoryFields`), each placed where the formatter's package order puts it, and the app's npm scope
 *          as `stackra.scope` (read by `stackra new`, plan item A15), except `@figentra`: a Figentra product keeps ADR
 *          0349's `@figentra/<key>-<kind>-<name>` member names, which `stackra new` derives from the runway's product
 *          key only when no `stackra.scope` is set (create review L9); a licence other than the
 *          starter's replaces the root licence file (the SPDX text for MIT or ISC, with the year and the author or
 *          "the <name> authors" as holder; none for `UNLICENSED`) and makes the root `NOTICE` name the new licence
 *          instead of MIT. The starter's own licence answer keeps its file, unless an author was given for an open
 *          licence: then the file is written again with that author and this year, so a created app never states
 *          that the template's holder owns it (review finding M1).
 * Boundary: pure; returns a new map. Changes only the root `package.json`, the root licence file and the root
 *           `NOTICE`; members keep their own `license`, and `.github/assets/NOTICE` (the brand images' notice) is the
 *           template's text. A starter without a root `package.json` is returned as it is; one that does not parse is
 *           refused with the file named.
 * Runtime: node
 * Governing contract: STA-2877 plan items A22 (lesson L30), loop-1 step 9 and A15; the member-runway and package.json
 *                     report of 2026-12-04, sections B3, B4 and B6.
 */
import { LICENCE_TEXTS } from "#node/create/constants/licence-texts.constant";
import { repositoryFields } from "#node/create/functions/repository-fields.function";
import type { AppMetadata } from "#node/create/types/app-metadata.type";

/** Figentra's own npm scope: its products name members by product key (ADR 0349), so it is never `stackra.scope`. */
const FIGENTRA_SCOPE = "@figentra";

/** The root licence file names a starter may ship; a new licence replaces whichever it has. */
const LICENCE_FILES = [
  "LICENSE",
  "LICENSE.md",
  "LICENSE.txt",
  "LICENCE",
  "LICENCE.md",
  "LICENCE.txt",
];

/**
 * The leading keys of a package.json in the order the formatter (oxfmt's package sort) keeps them; a new key goes
 * right after the nearest earlier one the file has, so the file is already in order without the install's format step.
 */
const ORDER = [
  "name",
  "version",
  "private",
  "description",
  "keywords",
  "homepage",
  "bugs",
  "license",
  "author",
  "contributors",
  "repository",
  "funding",
  "type",
];

const decoder = new TextDecoder();
const encoder = new TextEncoder();

/** `manifest` with `fields` set: an existing key keeps its place, a new one goes where `ORDER` puts it. */
function withFields(
  manifest: Readonly<Record<string, unknown>>,
  fields: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const entries = Object.entries(manifest);
  // In ORDER, so a chain of new keys (homepage, then bugs) finds the one before it already placed.
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a fresh array of keys nothing else holds; toSorted is ES2023 and the base lib is ES2022
  const keys = Object.keys(fields).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  for (const key of keys) {
    const value = fields[key];
    const at = entries.findIndex(([existing]) => existing === key);
    if (at >= 0) {
      entries[at] = [key, value];
      continue;
    }
    // A key the order does not know (the `stackra` block of a starter that has none yet) goes last.
    const rank = ORDER.indexOf(key);
    const after =
      rank < 0
        ? entries.length - 1
        : ORDER.slice(0, rank)
            .map((earlier) => entries.findIndex(([existing]) => existing === earlier))
            .reduce((last, index) => Math.max(last, index), -1);
    entries.splice(after + 1, 0, [key, value]);
  }
  return Object.fromEntries(entries);
}

/** The copyright holder in an author string: `Jane Doe <jane@example.com> (https://jane.dev)` gives `Jane Doe`. */
const holderOf = (author: string): string =>
  author
    .replaceAll(/<[^>]*>|\([^)]*\)/g, "")
    .replaceAll(/\s+/g, " ")
    .trim();

/**
 * The root `NOTICE` for a licence other than the starter's: its "MIT-licensed (LICENSE)" opening names the new licence
 * (or says the project is not licensed to others, for `UNLICENSED`, which ships no licence file), and "the MIT
 * licence" in its exclusions becomes "the project's licence", so the notice never names a licence the app does not
 * have (review finding M2). Any other text stays as the starter wrote it.
 */
function noticeFor(text: string, license: string): string {
  const opening =
    license === "UNLICENSED"
      ? "This project is not licensed to others (UNLICENSED: all rights reserved)"
      : `This project is ${license}-licensed (LICENSE)`;
  return text
    .replace(/This project is MIT-licensed \(LICENSE\)/, opening)
    .replaceAll(/\bthe MIT(\s+)licen[cs]e\b/g, "the project's$1licence");
}

/**
 * The files with the package answers written in.
 *
 * @param files - the app's files by POSIX path, as `starterFiles` returns them.
 * @param answers - the name, the answers and the copyright year.
 * @throws Error when the repository answer is not one `repositoryFields` accepts.
 * @example
 * appMetadata(files, { name: "shop", license: "MIT", author: "Jane Doe <jane@example.com>", repository: "acme", year: 2026 });
 * // package.json: license MIT, author, repository/homepage/bugs on github.com/acme/shop; LICENSE: MIT, 2026 Jane Doe
 */
export function appMetadata(
  files: ReadonlyMap<string, Uint8Array>,
  answers: AppMetadata,
): Map<string, Uint8Array> {
  const out = new Map(files);
  const bytes = files.get("package.json");
  if (bytes === undefined) return out;
  let manifest: Record<string, unknown>;
  try {
    manifest = JSON.parse(decoder.decode(bytes)) as Record<string, unknown>;
  } catch (error) {
    throw new Error(
      `the starter's package.json does not parse: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
  const starterLicence = typeof manifest["license"] === "string" ? manifest["license"] : undefined;
  const description = answers.description?.trim() ?? "";
  const author = answers.author?.trim() ?? "";
  const repository = answers.repository?.trim() ?? "";
  // Only a licence other than the starter's changes anything: the starter's own answer keeps its file as shipped.
  const license =
    answers.license !== undefined && answers.license !== starterLicence
      ? answers.license
      : undefined;

  const fields: Record<string, unknown> = {
    ...(description === "" ? {} : { description }),
    ...(license === undefined ? {} : { license }),
    ...(author === "" ? {} : { author }),
    ...(repository === "" ? {} : repositoryFields(repository, answers.name)),
  };
  // The scope joins the `stackra` block the starter ships (its other keys, such as the engine pin, stay first). Not
  // `@figentra`: with it set, `stackra new` would name `@figentra/service-x` instead of ADR 0349's
  // `@figentra/<key>-service-x`, which it takes from the runway's product key when no scope is set (review L9).
  if (answers.scope !== undefined && answers.scope !== FIGENTRA_SCOPE) {
    const stackra = manifest["stackra"];
    fields["stackra"] = {
      ...(typeof stackra === "object" && stackra !== null ? stackra : {}),
      scope: answers.scope,
    };
  }
  if (Object.keys(fields).length > 0)
    out.set(
      "package.json",
      encoder.encode(`${JSON.stringify(withFields(manifest, fields), null, 2)}\n`),
    );

  // The licence the app ends with, and its SPDX text when it is an open licence `create` writes.
  const final = license ?? starterLicence;
  const text =
    final !== undefined && Object.hasOwn(LICENCE_TEXTS, final)
      ? LICENCE_TEXTS[final as keyof typeof LICENCE_TEXTS]
      : undefined;
  // A new licence always replaces the file; the starter's open licence is written again only to name the author the
  // developer gave, because the starter's own file names the template's holder (M1).
  if (license !== undefined || (text !== undefined && author !== "")) {
    for (const file of LICENCE_FILES) out.delete(file);
    // With no author the holder is still a true statement, and the developer can name themselves later.
    const holder = holderOf(author) || `the ${answers.name} authors`;
    if (text !== undefined) out.set("LICENSE", encoder.encode(text(answers.year, holder)));
  }
  if (license !== undefined) {
    const notice = out.get("NOTICE");
    if (notice !== undefined)
      out.set("NOTICE", encoder.encode(noticeFor(decoder.decode(notice), license)));
  }
  return out;
}
