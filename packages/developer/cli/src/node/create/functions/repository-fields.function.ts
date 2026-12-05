/**
 * Stackra file contract:
 * Purpose: `repositoryFields(value, name)`, the `repository`, `homepage` and `bugs` fields of a new app's root
 *          `package.json` from the answer to `stackra create`'s repository question: a GitHub handle (the repository
 *          is `<handle>/<name>`), `owner/repo`, `github:owner/repo`, a GitHub URL (https or ssh, with or without
 *          `.git`) or any other git URL. A GitHub repository gives all three fields; another host gives `repository`
 *          only, because its page and issue addresses cannot be derived. A trailing `.git` is never doubled, and a
 *          repository name GitHub refuses (`.`, `..`) is refused here too.
 * Boundary: pure; throws on an answer that is none of those forms.
 * Runtime: node
 * Governing contract: STA-2877 plan item A22 and loop-1 step 9 (the questions of `create`); the member-runway and
 *                     package.json report of 2026-12-04, section B3.
 */

/** A GitHub user or organisation name, as GitHub allows it. */
const HANDLE = "[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})";

/** A GitHub repository name. */
const REPO = "[A-Za-z0-9._-]+?";

/** A trailing `.git`, which every form may carry and the repository's name never includes (review L3). */
const DOT_GIT = "(?:\\.git)?";

/**
 * The GitHub forms, each capturing the owner and the repository. A web URL may use http, `www.` and a deeper page
 * (`/tree/main`, `/issues`), so a link copied from the browser still gives `homepage` and `bugs` (review L4).
 */
const GITHUB = [
  new RegExp(`^(${HANDLE})/(${REPO})${DOT_GIT}$`),
  new RegExp(`^github:(${HANDLE})/(${REPO})${DOT_GIT}$`),
  new RegExp(
    `^(?:git\\+)?https?://(?:www\\.)?github\\.com/(${HANDLE})/(${REPO})${DOT_GIT}(?:[/#?].*)?$`,
  ),
  new RegExp(`^(?:git\\+)?ssh://git@github\\.com/(${HANDLE})/(${REPO})${DOT_GIT}$`),
  new RegExp(`^git@github\\.com:(${HANDLE})/(${REPO})${DOT_GIT}$`),
];

/** The repository names GitHub refuses outright, `.` and `..` (a leading dot is fine: `.github` is a repository). */
const REFUSED_REPO = /^\.{1,2}$/;

/** Any other git URL: a scheme npm understands, or scp-like `user@host:path`. */
const OTHER = /^(?:(?:git\+)?(?:https?|ssh|git):\/\/\S+|[\w.-]+@[\w.-]+:\S+)$/;

/** The fields an answer fills. */
type RepositoryFields = {
  readonly repository: { readonly type: "git"; readonly url: string };
  readonly homepage?: string;
  readonly bugs?: { readonly url: string };
};

/**
 * The package.json fields of a repository answer.
 *
 * @param value - the answer: a GitHub handle (`@` allowed), `owner/repo`, `github:owner/repo` or a git URL.
 * @param name - the app's package name, the repository name a bare handle implies.
 * @throws Error when the answer is none of the accepted forms.
 * @example
 * repositoryFields("acme", "shop");
 * // { repository: { type: "git", url: "git+https://github.com/acme/shop.git" },
 * //   homepage: "https://github.com/acme/shop#readme", bugs: { url: "https://github.com/acme/shop/issues" } }
 */
export function repositoryFields(value: string, name: string): RepositoryFields {
  const answer = value.trim().replace(/^@/, "");
  // A bare handle names the owner; the repository takes the app's name, as `gh repo create` would.
  const bare = new RegExp(`^${HANDLE}$`).test(answer);
  const match = bare ? undefined : GITHUB.map((form) => form.exec(answer)).find(Boolean);
  const owner = bare ? answer : match?.[1];
  // The app's name may hold `~`, which npm allows and GitHub does not; GitHub turns such a character into `-` (L5).
  const repo = bare ? name.replaceAll(/[^A-Za-z0-9._-]/g, "-") : match?.[2];
  if (repo !== undefined && REFUSED_REPO.test(repo))
    throw new Error(`the repository name ${JSON.stringify(repo)} is not one GitHub accepts`);
  if (owner !== undefined && repo !== undefined) {
    const page = `https://github.com/${owner}/${repo}`;
    return {
      repository: { type: "git", url: `git+${page}.git` },
      homepage: `${page}#readme`,
      bugs: { url: `${page}/issues` },
    };
  }
  if (OTHER.test(answer)) return { repository: { type: "git", url: answer } };
  throw new Error(
    `the repository must be a GitHub handle (acme), owner/repo, or a git URL (https://github.com/acme/shop); got ${JSON.stringify(value)}`,
  );
}
