/**
 * Stackra file contract:
 * Purpose: `DevTokenCommand`, `stackra dev token [--user <usr_…>] [--realm <realm>] [--scope <path> --scope-id <scp_…>
 *          | --platform] [--role <code>]… [--permission <name>]… [--ttl <seconds>]`: prints a dev access token
 *          (STA-2795) for the workspace's seeded dev user, or the user given, signed with the workspace's dev issuer
 *          key (`.stackra/dev-issuer.json`, made on first use). A service run by `stackra dev` accepts it as a bearer
 *          token, so a developer calls a protected route with `authorization: Bearer $(stackra dev token)`. By default
 *          the token acts in the workspace's dev scope (`platform.dev`, the dev tenant the service's `stackra dev` boot
 *          adds under its scope root, where the seeded dev user holds owner; STA-2829), so a tenant-owned write has a
 *          tenant; `--scope` with `--scope-id` names another scope, and `--platform` mints the platform caller (no
 *          scope), which holds owner at the root but writes no tenant-owned row (`tenant_required`, 412).
 * Boundary: dev only. Prints the token alone on stdout (and, under `--json`, the token with its user, realm, scope and
 *           expiry), never the private key. Only a service with `STACKRA_ENVIRONMENT=dev` and the dev issuer's public
 *           key accepts it; every deployed environment refuses it and never boots with the key (`devIssuerKeys`).
 *           `--scope` needs `--scope-id`: the token's scope is one of its memberships, as a real token's is;
 *           `--platform` with `--scope` is a usage error. A service matches the dev scope by its id, which the token
 *           and the service's dev set share (`devScopeIdOf`); the path is the one under the default root (`platform`),
 *           so an `X-Scope-Path` header copied from it is refused where the service's root or the node's path differs.
 * Runtime: node
 * Governing contract: ADR 0206 (decisions 2 and 3; amendment of 2026-11-26: the dev issuer); STA-2795; STA-2829.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import { DEV_ISSUER } from "#node/dev-issuer/constants/dev-issuer.constant";
import { mintDevToken } from "#node/dev-issuer/functions/mint-dev-token.function";
import { Command, Option, type CommandIo } from "@stackra/console";
import { Realm } from "@stackra/contracts";
import { Int, List, Str } from "@stackra/validation";

import { devScopeIdOf } from "#node/dev-issuer/functions/dev-scope-id-of.function";
import { ensureDevIssuer } from "#node/dev-issuer/functions/ensure-dev-issuer.function";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { workspaceRoot } from "#node/functions/workspace-root.function";

/** A `usr_` public id. */
const USER_ID = /^usr_[0-9a-hjkmnp-tv-z]{26}$/i;

/** A `scp_` public id. */
const SCOPE_ID = /^scp_[0-9a-hjkmnp-tv-z]{26}$/i;

/** An `ltree` path (`platform.acme.shop_eu`). */
const SCOPE_PATH = /^[a-z0-9_]+(?:\.[a-z0-9_]+)*$/;

/** Mints a dev access token. */
export class DevTokenCommand extends Command({
  name: "dev:token",
  description:
    "Print a dev access token that services run by stackra dev accept (never deployed ones)",
  bin: true,
}) {
  /** The user the token names. */
  @Option({ description: "The user's usr_ id (default: the workspace's seeded dev user)" })
  @Str({ pattern: USER_ID })
  user?: string;

  /** The user's realm. */
  @Option({ description: "The realm: tenant (staff), customer or platform" })
  @Str({ pattern: /^(tenant|customer|platform)$/ })
  realm: string = Realm.Staff;

  /** The scope the token is issued for. */
  @Option({ description: "The ltree path of the scope the token is issued for (needs --scope-id)" })
  @Str({ pattern: SCOPE_PATH })
  scope?: string;

  /** That scope's id. */
  @Option({ description: "The scp_ id of --scope" })
  @Str({ pattern: SCOPE_ID })
  scopeId?: string;

  /** Mint the platform caller (no scope) instead of acting in the dev scope. */
  @Option({
    description: "Act as the platform (no scope): owner at the root, but no tenant-owned writes",
  })
  platform = false;

  /** The roles held in the scope. */
  @Option({ description: "A role code held in the token's scope (default: owner)" })
  @List
  role: string[] = [];

  /** The permissions held in the scope. */
  @Option({ description: "A permission name held in the token's scope (note.create)" })
  @List
  permission: string[] = [];

  /** How long the token lives. */
  @Option({ description: "Seconds the token lives, 1 to 86400" })
  @Int({
    min: 1,
    max: 86_400,
  })
  ttl = 3600;

  /** Prints the token. */
  async handle(io: CommandIo): Promise<Readonly<Record<string, unknown>>> {
    const root = workspaceRoot(io.cwd);
    if (!existsSync(join(root, "pnpm-workspace.yaml")))
      throw new CliUsageError("run stackra dev token inside a pnpm workspace");
    if ((this.scope === undefined) !== (this.scopeId === undefined))
      throw new CliUsageError("--scope and --scope-id go together");
    if (this.platform && this.scope !== undefined)
      throw new CliUsageError("--platform takes no --scope: the platform caller acts in no scope");
    const { key, user } = await ensureDevIssuer(root);
    const userId = this.user ?? user.id;
    const seeded = userId === user.id;
    const roles = this.role.length > 0 ? this.role : ["owner"];
    // The token's scope: the one named, none for --platform, else the workspace's dev scope (the dev tenant).
    const scope = this.platform
      ? undefined
      : this.scope !== undefined && this.scopeId !== undefined
        ? { path: this.scope, id: this.scopeId }
        : { path: DEV_ISSUER.scopePath, id: devScopeIdOf(user.id) };
    const now = new Date();
    const token = await mintDevToken(key.privateKey, {
      userId,
      realm: this.realm as Realm,
      ...(scope === undefined
        ? {}
        : {
            scopePath: scope.path,
            memberships: [{ scopeId: scope.id, path: scope.path, name: scope.path, roles }],
          }),
      ...(this.permission.length > 0 ? { permissions: this.permission } : {}),
      ...(seeded ? { name: user.name, email: user.email } : {}),
      ttlSeconds: this.ttl,
      now,
    });
    io.output.line(token);
    return {
      token,
      issuer: DEV_ISSUER.issuer,
      user: userId,
      realm: this.realm,
      ...(scope === undefined ? {} : { scope: scope.path, scopeId: scope.id, roles }),
      expiresAt: new Date(now.getTime() + this.ttl * 1000).toISOString(),
    };
  }
}
