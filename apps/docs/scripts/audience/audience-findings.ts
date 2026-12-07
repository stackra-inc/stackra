/**
 * Stackra file contract:
 * Purpose: `audienceFindings`, the check that keeps the docs site for its readers (launch checklist A29): a
 *          maintainers' page in `docs/internal` must not come back under `src/docs`, every one of them keeps a
 *          redirect from its old site path, a published page never links to one of those old paths (a reader would
 *          leave the site through a redirect), and no published page outside the ADRs names a private code name.
 * Boundary: pure: page names and texts in, findings out. The ADRs are left to the content guard and the owner's list
 *           of which ADRs stay public (launch checklist A5, A7, B18).
 * Runtime: node
 * Governing contract: ADR 0002 (2026-10-27 amendment: the docs source layout); ADR 0514; launch checklist item A29.
 */
import { createHash } from "node:crypto";

/**
 * The SHA-256 of each private code name a published page may not carry, lower case, so this public file does not spell
 * them (the public-content guard holds the full list): an internal product, the retired workflow tool, a bot account
 * and an internal project.
 */
const PRIVATE_NAME_HASHES: ReadonlySet<string> = new Set([
  "4fa92007b9d74eae84d5b60fc79abf801c2a202c3dcacd80bb76caa9caf32ae9",
  "4f4138e6fbdd3d4ade6a4f6a698479ee58abcd23dc88fece24468b5b1c6f5d51",
  "7f5b3099e94f142a52d469dcba2b8ade485edfa904cf0f8c3235e2c205501363",
  "82bfd5d79c5d89a7ba1b08f74d810136995bf1df127bb4628a52c4627abd8ca6",
]);

/** True when `text` holds a word, or a dashed word, whose hash is a private code name's. */
function namesPrivateCodeName(text: string): boolean {
  const words = new Set(text.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? []);
  for (const word of words) {
    const parts = word.split("-");
    // The dashed word and each of its parts, so a name inside a dashed word is found too.
    for (const candidate of [word, ...parts])
      if (PRIVATE_NAME_HASHES.has(createHash("sha256").update(candidate).digest("hex")))
        return true;
  }
  return false;
}

/** A site-path link in Markdown or JSX: `](/path)` or `href="/path"`, with an optional `/ar/` prefix and fragment. */
const SITE_LINK = /(?:\]\(|href=")\/(?:ar\/)?([a-z0-9][a-z0-9/_.-]*)(?:#[^)"\s]*)?[)"]/g;

/**
 * The audience findings of the docs site.
 *
 * @param input.published - every page under `src/docs`, by its path there (`customers/create.mdx`), with its text.
 * @param input.internal - every page under `docs/internal`, by its path there (`runbooks/ci.mdx`).
 * @param input.redirects - the `redirects` of the site's DocsConfig.
 * @returns one line per problem, sorted; empty when the site is clean.
 * @example
 * audienceFindings({ published: { "index.mdx": "[CI](/runbooks/ci)" }, internal: ["runbooks/ci.mdx"], redirects: [] });
 * // ["docs/internal/runbooks/ci.mdx has no redirect from /runbooks/ci", "index.mdx links /runbooks/ci, ..."]
 */
export function audienceFindings(input: {
  readonly published: Readonly<Record<string, string>>;
  readonly internal: readonly string[];
  readonly redirects: readonly { readonly from: string; readonly to: string }[];
}): string[] {
  const findings: string[] = [];
  const internalIds = new Set(input.internal.map((path) => path.replace(/\.mdx?$/, "")));
  // A folder's index page was also served at the folder's own path (`/agents`).
  const oldPaths = new Set(
    [...internalIds].flatMap((id) => (id.endsWith("/index") ? [id, id.slice(0, -6)] : [id])),
  );
  const redirected = new Set(input.redirects.map((redirect) => redirect.from.replace(/^\//, "")));

  for (const id of internalIds) {
    if (Object.hasOwn(input.published, `${id}.mdx`) || Object.hasOwn(input.published, `${id}.md`))
      findings.push(
        `src/docs/${id}.mdx is a maintainers' page: it lives in docs/internal/${id}.mdx only`,
      );
    if (!redirected.has(id))
      findings.push(
        `docs/internal/${id}.mdx has no redirect from /${id} in src/config/docs.config.ts`,
      );
  }

  for (const [page, text] of Object.entries(input.published)) {
    for (const match of text.matchAll(SITE_LINK)) {
      const target = match[1] ?? "";
      if (oldPaths.has(target))
        findings.push(
          `${page} links /${target}, a maintainers' page outside the site; link its file on GitHub or drop the link`,
        );
    }
    if (!page.startsWith("adr/") && namesPrivateCodeName(text))
      findings.push(`${page} names a private code name; published pages use public names only`);
  }

  return findings.toSorted();
}
