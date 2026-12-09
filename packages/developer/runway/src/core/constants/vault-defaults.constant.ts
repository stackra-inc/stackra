/**
 * Stackra file contract:
 * Purpose: `VAULT_DEFAULTS`, the defaults of the root runway's `vault` block (STA-3858), in one table: the vault
 *          environment each runway environment maps to, the folders every product gets, where a secret lives when its
 *          entry names no path, the role a listed machine identity gets, the generators' sizes, and the vault's
 *          shortest slug.
 * Boundary: a constant only; names and numbers, never a value. The layout (`vaultLayoutOf`) and the schema's prose read
 *           it, so the documentation and the run cannot drift apart.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); the vault layout the owner built on 2026-12-08 (`billing`:
 *                     `/runtime`, `/runtime/data`, `/runtime/deploy`); STA-3858.
 */

/** The defaults of the `vault` block. */
export const VAULT_DEFAULTS = Object.freeze({
  /**
   * The vault environment of each runway environment. The vault creates `dev`, `staging` and `prod` with every
   * project; `preview` shares staging's folder, as its Workers share staging's identity provider.
   */
  environments: Object.freeze({
    dev: "dev",
    preview: "staging",
    staging: "staging",
    production: "prod",
  }) as Readonly<Record<string, string>>,
  /** The folders every product gets: runtime secrets, the data logins' root and the deploy's non-secret ids. */
  folders: Object.freeze(["/runtime", "/runtime/data", "/runtime/deploy"]) as readonly string[],
  /** Where a secret lives when its entry names no `path` (a Worker's runtime secrets, read at deploy). */
  secretPath: "/runtime",
  /** The role a listed machine identity gets: `runway data apply` writes logins, and the free plan has no folder rights. */
  identityRole: "member",
  /** Random bytes per key. */
  bytes: 32,
  /** Characters of a password. */
  passwordLength: 32,
  /** Keys in a key set. */
  keyCount: 1,
  /** The vault refuses a project slug shorter than this. */
  minimumSlugLength: 5,
  /** What a short project name gets after it to make a slug long enough (`os` → `os-vault`). */
  slugSuffix: "-vault",
});
