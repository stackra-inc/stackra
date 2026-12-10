/**
 * Stackra file contract:
 * Purpose: `MemoryIdentityProviderAdminDriver`, the in-memory driver of the `IdentityProviderAdmin` port (STA-3856):
 *          organisations, projects, apps, machine users, instance members, token expiries, targets (with their kind)
 *          and their event and function executions in maps, stand-in ids and secrets from a counter, and every change
 *          recorded in order (names and ids only), so a test can tell what a run made and that a second run made
 *          nothing.
 * Boundary: calls nothing outside the process; serves tests and dry rehearsals only. A stand-in secret is
 *           `memory-<kind>-<n>`, never a real credential, and is not recorded in `calls`. Seed the maps for what the
 *           identity provider already has.
 * Runtime: node
 * Governing contract: ADR 0206 (amendment of 2026-12-09); ADR 0173; STA-3856; STA-4010.
 */
import { Driver } from "@stackra/container";

import { IdentityProviderAdmin } from "#core/ports/identity-provider-admin.port";
import type { IdentityAppLive } from "#core/types/identity-app-live.type";
import type { IdentityAppSpec } from "#core/types/identity-app-spec.type";
import type { IdentityTargetKind } from "#core/enums/identity-target-kind.enum";
import type { IdentityTargetSpec } from "#core/types/identity-target-spec.type";

/**
 * An identity provider in memory.
 *
 * @example
 * const idp = new MemoryIdentityProviderAdminDriver();
 * await applyIdentity(plan, { idp, vault, apply: true, ci: true });
 * idp.calls; // ["createOrganization Acme", "createProject org-1 acme-platform", …]
 */
export class MemoryIdentityProviderAdminDriver extends Driver(IdentityProviderAdmin) {
  /** Organisation ids by name. */
  readonly organizations = new Map<string, string>();

  /** Project ids by `<organization>/<name>`. */
  readonly projects = new Map<string, string>();

  /** Apps by `<project>/<name>`. */
  readonly apps = new Map<string, IdentityAppLive & { readonly devMode: boolean }>();

  /** Machine user ids by `<organization>/<userName>`. */
  readonly users = new Map<string, string>();

  /** Instance member roles by user id. */
  readonly members = new Map<string, readonly string[]>();

  /** Each user's token expiries; a test seeds an existing token here. */
  readonly tokens = new Map<string, Date[]>();

  /** Targets by name; a test seeds an existing one without a kind, a made or updated one records its kind. */
  readonly targets = new Map<
    string,
    { readonly id: string; readonly endpoint: string; readonly kind?: IdentityTargetKind }
  >();

  /** Event types by target id. */
  readonly executions = new Map<string, Set<string>>();

  /** Function executions (`preuserinfo`, `preaccesstoken`) by target id. */
  readonly functions = new Map<string, Set<string>>();

  /** Every change, in order, names and ids only. */
  readonly calls: string[] = [];

  /** The counter stand-in ids and secrets come from. */
  private next = 0;

  /** The organisation id, or `null`. */
  override async findOrganization(name: string): Promise<string | null> {
    return this.organizations.get(name) ?? null;
  }

  /** Creates the organisation. */
  override async createOrganization(name: string): Promise<string> {
    const id = this.id("org");
    this.organizations.set(name, id);
    this.calls.push(`createOrganization ${name}`);
    return id;
  }

  /** The project id, or `null`. */
  override async findProject(organization: string, name: string): Promise<string | null> {
    return this.projects.get(`${organization}/${name}`) ?? null;
  }

  /** Creates the project. */
  override async createProject(organization: string, name: string): Promise<string> {
    const id = this.id("project");
    this.projects.set(`${organization}/${name}`, id);
    this.calls.push(`createProject ${organization} ${name}`);
    return id;
  }

  /** The app, or `null`. */
  override async findApp(
    _organization: string,
    project: string,
    name: string,
  ): Promise<IdentityAppLive | null> {
    return this.apps.get(`${project}/${name}`) ?? null;
  }

  /** Creates the app; a BFF gets a stand-in secret. */
  override async createApp(
    _organization: string,
    project: string,
    spec: IdentityAppSpec,
  ): Promise<{ readonly app: IdentityAppLive; readonly secret: string | undefined }> {
    const app = {
      id: this.id("app"),
      clientId: this.id("client"),
      redirectUris: [...spec.redirectUris],
      postLogoutRedirectUris: [...spec.postLogoutRedirectUris],
      devMode: spec.devMode,
    };
    this.apps.set(`${project}/${spec.key}`, app);
    this.calls.push(`createApp ${project} ${spec.key}`);
    return { app, secret: spec.kind === "bff" ? this.id("memory-secret") : undefined };
  }

  /** Replaces the app's URIs. */
  override async updateApp(
    _organization: string,
    project: string,
    appId: string,
    spec: IdentityAppSpec,
  ): Promise<void> {
    const key = `${project}/${spec.key}`;
    const app = this.apps.get(key);
    if (app?.id !== appId) throw new Error(`no app ${appId}`);
    this.apps.set(key, {
      ...app,
      redirectUris: [...spec.redirectUris],
      postLogoutRedirectUris: [...spec.postLogoutRedirectUris],
      devMode: spec.devMode,
    });
    this.calls.push(`updateApp ${project} ${spec.key}`);
  }

  /** Issues a stand-in secret. */
  override async rotateAppSecret(
    _organization: string,
    project: string,
    appId: string,
  ): Promise<string> {
    this.calls.push(`rotateAppSecret ${project} ${appId}`);
    return this.id("memory-secret");
  }

  /** The machine user id, or `null`. */
  override async findMachineUser(organization: string, userName: string): Promise<string | null> {
    return this.users.get(`${organization}/${userName}`) ?? null;
  }

  /** Creates the machine user. */
  override async createMachineUser(organization: string, userName: string): Promise<string> {
    const id = this.id("user");
    this.users.set(`${organization}/${userName}`, id);
    this.calls.push(`createMachineUser ${organization} ${userName}`);
    return id;
  }

  /** Sets the member's roles; records a change only when they differ. */
  override async grantInstanceRoles(userId: string, roles: readonly string[]): Promise<void> {
    const held = this.members.get(userId);
    if (held !== undefined && held.join(",") === roles.join(",")) return;
    this.members.set(userId, [...roles]);
    this.calls.push(`grantInstanceRoles ${userId} ${roles.join(",")}`);
  }

  /** The latest token expiry, or `null`. */
  override async tokenExpiry(_organization: string, userId: string): Promise<Date | null> {
    const dates = this.tokens.get(userId) ?? [];
    return dates.length === 0 ? null : new Date(Math.max(...dates.map((date) => date.getTime())));
  }

  /** Issues a stand-in token and records its expiry. */
  override async issueToken(
    _organization: string,
    userId: string,
    expiresAt: Date,
  ): Promise<{ readonly id: string; readonly token: string }> {
    this.tokens.set(userId, [...(this.tokens.get(userId) ?? []), expiresAt]);
    const id = this.id("token");
    this.calls.push(`issueToken ${userId} ${expiresAt.toISOString()}`);
    return { id, token: this.id("memory-token") };
  }

  /** The target, or `null`. */
  override async findTarget(
    name: string,
  ): Promise<{ readonly id: string; readonly endpoint: string } | null> {
    const target = this.targets.get(name);
    return target === undefined ? null : { id: target.id, endpoint: target.endpoint };
  }

  /** Creates the target, of its kind, with a stand-in signing key. */
  override async createTarget(
    spec: IdentityTargetSpec,
  ): Promise<{ readonly id: string; readonly signingKey: string }> {
    const id = this.id("target");
    this.targets.set(spec.target, { id, endpoint: spec.endpoint, kind: spec.kind });
    this.calls.push(`createTarget ${spec.target} ${spec.kind}`);
    return { id, signingKey: this.id("memory-signing-key") };
  }

  /** Updates the endpoint and kind; answers a stand-in key when rotating. */
  override async updateTarget(
    id: string,
    spec: IdentityTargetSpec,
    rotateKey: boolean,
  ): Promise<string | undefined> {
    this.targets.set(spec.target, { id, endpoint: spec.endpoint, kind: spec.kind });
    this.calls.push(`updateTarget ${spec.target}${rotateKey ? " rotate" : ""}`);
    return rotateKey ? this.id("memory-signing-key") : undefined;
  }

  /** Records the event types; a change only for a type not sent yet. */
  override async setEventExecutions(targetId: string, types: readonly string[]): Promise<void> {
    const held = this.executions.get(targetId) ?? new Set<string>();
    const added = types.filter((type) => !held.has(type));
    for (const type of added) held.add(type);
    this.executions.set(targetId, held);
    if (added.length > 0) this.calls.push(`setEventExecutions ${targetId} ${added.length}`);
  }

  /** Records the functions that call the target; a change only for a function not set yet. */
  override async setFunctionExecutions(
    targetId: string,
    functions: readonly string[],
  ): Promise<void> {
    const held = this.functions.get(targetId) ?? new Set<string>();
    const added = functions.filter((name) => !held.has(name));
    for (const name of added) held.add(name);
    this.functions.set(targetId, held);
    if (added.length > 0) this.calls.push(`setFunctionExecutions ${targetId} ${added.join(",")}`);
  }

  /** The next stand-in id: `<kind>-<n>`. */
  private id(kind: string): string {
    this.next += 1;
    return `${kind}-${this.next}`;
  }
}
