/**
 * Stackra file contract:
 * Purpose: `SCOPE_ALLOWED_PATH`, the files a pull request may change without a task naming them: tests, changesets
 *          and lockfiles.
 * Boundary: a regular expression over a repository-relative path. Any test file passes, not only one beside a named
 *           subject.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-30, AC-32); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** Tested against a repository-relative path. */
export const SCOPE_ALLOWED_PATH =
  /(?:^|\/)__tests__\/|\.(?:test|spec)\.[cm]?[jt]sx?$|^\.changeset\/[^/]+\.md$|(?:^|\/)(?:pnpm-lock\.yaml|package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|bun\.lockb?|Cargo\.lock|go\.sum|uv\.lock|poetry\.lock)$/;
