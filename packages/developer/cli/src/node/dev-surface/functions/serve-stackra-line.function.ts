/**
 * Stackra file contract:
 * Purpose: `serveStackraLine(context, surface, descriptor)`, the console of a Stackra line in `stackra dev`: builds the
 *          surface (the installed line and gen's bundle, `buildProduct` for that surface only), serves it on the
 *          loopback address and the line's port the plan names (`previewServe`, the API prefixes proxied to the local API) with
 *          the one-time sign-in route in front, prints the console line, and runs until interrupted.
 * Boundary: writes what `buildProduct` writes (`.stackra/lines/`, `dist/`). A code is issued only in `dev` and never
 *           under `--tunnel` (`devSignInCodes`), is printed only to a terminal (`consoleAnnouncement`) and is never
 *           logged. The token minted is the seeded dev user's, as `stackra dev token` mints it.
 * Runtime: node
 * Governing contract: ADR 0515 (decisions 4 and 5); ADR 0206 (amendment of 2026-11-26: the dev issuer); ADR 0437.
 */
import { mintDevToken } from "#node/dev-issuer/functions/mint-dev-token.function";
import { Realm } from "@stackra/contracts";
import { RunwayEnvironment, STACKRA_LINE_OWNER } from "@stackra/runway";
import { buildProduct, previewServe } from "@stackra/runway/node";

import { ensureDevIssuer } from "#node/dev-issuer/functions/ensure-dev-issuer.function";
import { readsAsDev } from "#node/dev-issuer/functions/reads-as-dev.function";
import { STACKRA_LINE_DEV } from "#node/dev-surface/constants/stackra-line-dev.constant";
import { consoleAnnouncement } from "#node/dev-surface/functions/console-announcement.function";
import { devSignInCodes } from "#node/dev-surface/functions/dev-sign-in-codes.function";
import { devSignInRoute } from "#node/dev-surface/functions/dev-sign-in-route.function";
import type { DevSurface } from "#node/dev-surface/types/dev-surface.type";
import { cliVersion } from "#node/functions/cli-version.function";
import { viteBundler } from "#node/product/functions/vite-bundler.function";
import type { CliContext } from "#node/types/cli-context.type";

/** How long a minted console token lives, in seconds: one working session. */
const TOKEN_SECONDS = 8 * 3600;

/**
 * Serves the console and resolves with the exit code once interrupted.
 *
 * @example
 * return serveStackraLine(context, "console", descriptor);
 */
export async function serveStackraLine(
  context: CliContext,
  surface: string,
  descriptor: DevSurface,
): Promise<number> {
  const { cwd, io, values } = context;
  await buildProduct({
    repository: cwd,
    scope: STACKRA_LINE_OWNER.scope,
    environment: RunwayEnvironment.Dev,
    // No commit is built: the bundle folder is named "dev", and the line is the installed one.
    sha: "dev",
    surfaces: [surface],
    surfacesOnly: true,
    bundle: viteBundler,
    stackraVersion: cliVersion(),
  });
  const codes = devSignInCodes({
    tunnel: values["tunnel"] === true,
    dev: readsAsDev(process.env),
    mint: async () => {
      const { key, user } = await ensureDevIssuer(cwd);
      return mintDevToken(key.privateKey, {
        userId: user.id,
        realm: Realm.Staff,
        name: user.name,
        email: user.email,
        ttlSeconds: TOKEN_SECONDS,
        now: new Date(),
      });
    },
  });
  const server = await previewServe({
    repository: cwd,
    surface,
    host: STACKRA_LINE_DEV.host,
    // The port the plan chose for this line (`STACKRA_LINE_DEV.ports`), written into the descriptor's shell URL.
    port: Number(new URL(descriptor.shell.url).port) || STACKRA_LINE_DEV.port,
    api: descriptor.api,
    intercept: devSignInRoute(codes),
  });
  io.out(consoleAnnouncement(`${server.url}/`, codes.issue(), process.stdout.isTTY === true));
  // Runs until Ctrl-C (or a stop signal), then closes the server and its connections.
  await new Promise<void>((settle) => {
    process.once("SIGINT", () => settle());
    process.once("SIGTERM", () => settle());
  });
  await server.close();
  return 0;
}
