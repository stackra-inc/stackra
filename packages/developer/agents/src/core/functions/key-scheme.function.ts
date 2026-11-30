/**
 * Stackra file contract:
 * Purpose: `keyScheme(block)`, the issue-key scheme of a tracker block: keys are `<prefix>-<n>`, lower-cased (`sta-12`,
 *          `gh-7`); a branch is `<branchPrefix>/<key>-<slug>` (or one of the other prefixes) and a spec folder
 *          `<key>-<slug>`. With no block, any `<letters>-<n>` is a key.
 * Boundary: pure; builds functions over text, calls no tracker.
 * Runtime: isomorphic
 * Governing contract: ADR 0065 (decision 5); ADR 0120 (decision 1); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import type { KeyScheme } from "#core/types/key-scheme.type";
import type { TrackerBlock } from "#core/types/tracker-block.type";

/** A configuration value as a literal inside a regular expression. */
const escape = (s: string): string => s.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

/** The prefix a tracker block's keys carry. */
const prefixOf = (block: TrackerBlock | undefined): string | undefined => {
  if (block?.kind === "linear") return String(block.team).toLowerCase();
  if (block?.kind === "github-issues") return "gh";
  if (block?.kind === "jira") return String(block.project).toLowerCase();
  return undefined;
};

/**
 * The key scheme of one tracker block.
 *
 * @param block - the `tracker:` block, or undefined for any prefix.
 * @example
 * keyScheme({ kind: "linear", team: "STA", branchPrefix: "figentra" }).folderKey("sta-12-billing"); // "sta-12"
 */
export function keyScheme(block: TrackerBlock | undefined): KeyScheme {
  const prefix = prefixOf(block);
  const any = "[a-z][a-z0-9]*";
  const re = new RegExp(`(?:^|[^a-z0-9])(${prefix ?? any})-(\\d+)(?![0-9])`, "i");
  const pattern = `${prefix ? escape(prefix) : any}-\\d+`;
  const slug = "[a-z0-9]+(?:-[a-z0-9]+)*";
  const folderRe = new RegExp(`^(${pattern})-${slug}$`, "i");
  const prefixes = [block?.branchPrefix, ...(block?.otherBranchPrefixes ?? [])].filter(
    (p): p is string => Boolean(p),
  );
  const branchRe = new RegExp(
    `^${prefixes.length ? `(?:${prefixes.map(escape).join("|")})/` : ""}${pattern}-${slug}$`,
  );
  return {
    prefix,
    pattern,
    branchShape: `${prefixes.length ? `${prefixes.join("|")}/` : ""}${prefix ?? "<prefix>"}-<n>-<slug>`,
    parse(text) {
      const m = re.exec(text);
      if (m) return `${m[1]}-${m[2]}`.toLowerCase();
      // A bare number or `#n` names an issue of the configured prefix.
      const n = prefix === undefined ? undefined : /^#?(\d+)$/.exec(text)?.[1];
      return n ? `${prefix}-${n}` : undefined;
    },
    display: (key) => key.toUpperCase(),
    keys: (text) =>
      [...text.matchAll(new RegExp(`(?<![a-z0-9])(${pattern})(?![0-9])`, "gi"))].map((m) =>
        (m[1] ?? "").toLowerCase(),
      ),
    folderKey: (folder) => folderRe.exec(folder)?.[1]?.toLowerCase(),
    folder: (key, name) => `${key}-${name}`,
    isBranch: (branch) => branchRe.test(branch),
  };
}
