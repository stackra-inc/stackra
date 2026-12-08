/**
 * Stackra file contract:
 * Purpose: `devOwnerBootLines(options)`, the lines of a generated boot that give the seeded dev user owner under
 *          `stackra dev` (STA-2810), shared by the engine boot (`emitBoot`) and the Workers boot (`emitWorkerBoot`,
 *          STA-3793) so both seed the same dev owner the same way: `devSignInUser` names the user; with
 *          `@stackra/scope` the root node `seedScopeRoot` adds when missing (STA-3274) and the dev scope
 *          `devSignInScope` names, added under that root as the dev tenant (`seedDevTenant`, with `@stackra/tenancy`)
 *          or as a plain scope node (`seedScopeNode`), with a warning naming `stackra dev token --platform` when it
 *          could not be added (STA-2829); then `seedDevOwner` writes the owner snapshot there, or at the root of a
 *          service without `@stackra/scope`.
 * Boundary: pure; lines only, each prefixed with `indent`, and no import (each caller imports the names it uses).
 *           Whether the lines run is the caller's: the engine boot runs them wherever `devSignInUser` answers (dev only,
 *           by the one environment reader), the Workers boot only inside its `workerDevRun` gate.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (amendment of 2026-11-26: the dev issuer, accepted only in `dev`); ADR 0208
 *                     (snapshots); STA-2810; STA-3274; STA-2829; STA-3793.
 */

/**
 * The dev owner lines of a generated boot.
 *
 * @param options.devRoot - the service runs `@stackra/scope`: the owner sits at the dev scope under the root.
 * @param options.devHome - it runs `@stackra/tenancy` too: the dev scope is the dev tenant.
 * @param options.indent - the indent of each line (two spaces at the top of `boot`).
 * @example
 * devOwnerBootLines({ devRoot: false, devHome: false, indent: "  " });
 * // [..., "  const devUser = devSignInUser(container);", "  if (devUser !== undefined) await seedDevOwner(container, devUser);"]
 */
export function devOwnerBootLines(options: {
  readonly devRoot: boolean;
  readonly devHome: boolean;
  readonly indent: string;
}): string[] {
  const { devRoot, devHome, indent } = options;
  const lines = [
    "// stackra dev only: the seeded dev user holds owner at the root (STA-2810); devSignInUser answers no one in",
    "// any other environment, and a deployment carrying the dev issuer's keys never boots.",
    "const devUser = devSignInUser(container);",
    ...(devRoot
      ? [
          devHome
            ? "// With tenancy the dev token acts in the dev tenant by default (STA-2829): the tenant node under the root, its"
            : "// The dev token acts in the dev scope by default (STA-2829): its node under the root, at the first level the",
          devHome
            ? "// id the workspace's dev scope, and the dev user's owner snapshot in that tenant's partition."
            : "// tree allows there, and the dev user's owner snapshot in that scope's partition.",
          "if (devUser !== undefined) {",
          "  const devRoot = await seedScopeRoot(container);",
          "  const devId = devSignInScope(container);",
          devHome
            ? "  const devScope = await seedDevTenant(container, devRoot, devId);"
            : '  const devScope = await seedScopeNode(container, devRoot, { id: devId, label: "dev", name: "Dev scope" });',
          "  // a dev set naming a scope the boot could not add: every call of the default dev token would be refused",
          "  if (devId !== undefined && devScope === undefined)",
          '    console.warn("stackra dev: the dev scope was not added to the scope tree, so the default dev token is refused; restart stackra dev after stackra gen, or use stackra dev token --platform");',
          "  await seedDevOwner(container, devUser, devRoot, devScope);",
          "}",
        ]
      : ["if (devUser !== undefined) await seedDevOwner(container, devUser);"]),
  ];
  return lines.map((line) => `${indent}${line}`);
}
