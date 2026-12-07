/**
 * Stackra file contract:
 * Purpose: `pathKey(path)`, the one spelling of a site path the landing shell keys page documents by: a leading `/`,
 *          no trailing `/` (except the home page, `/`), no query or fragment, lower case.
 * Boundary: pure.
 * Runtime: browser
 * Governing contract: ADR 0440 (decision 3: one document per host and path).
 */

/**
 * The normalised path.
 *
 * @example
 * pathKey("About/"); // "/about"
 * pathKey(""); // "/"
 */
export function pathKey(path: string): string {
  const bare = (path.split(/[?#]/)[0] ?? "").trim().toLowerCase();
  const trimmed = bare.replace(/^\/+/, "").replace(/\/+$/, "");
  return `/${trimmed}`;
}
