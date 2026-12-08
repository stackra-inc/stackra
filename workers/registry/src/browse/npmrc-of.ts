/**
 * Stackra file contract:
 * Purpose: `npmrcOf`: the `.npmrc` lines a project needs to install from one scope on the host a page was served on:
 *          the scope's registry line, and for a `licensed` scope the licence token line.
 * Boundary: pure; never renders a token, only the variable that holds it.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 10); STA-2892; STA-3774.
 */

/**
 * The `.npmrc` of one scope.
 *
 * @example
 * npmrcOf("@stackra-pro", "licensed", "npm.figentra.com");
 * // "@stackra-pro:registry=https://npm.figentra.com/\n//npm.figentra.com/:_authToken=${STACKRA_LICENCE_TOKEN}"
 */
export const npmrcOf = (scope: string, access: "open" | "licensed", host: string): string =>
  [
    `${scope}:registry=https://${host}/`,
    ...(access === "open" ? [] : [`//${host}/:_authToken=\${STACKRA_LICENCE_TOKEN}`]),
  ].join("\n");
