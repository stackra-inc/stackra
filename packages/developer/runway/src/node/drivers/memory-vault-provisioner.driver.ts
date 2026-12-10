/**
 * Stackra file contract:
 * Purpose: `MemoryVaultProvisionerDriver`, the `memory` driver of the `VaultProvisioner` port (STA-3858): projects,
 *          environments, folders, identity memberships and secrets in maps, for unit tests and for wiring a run with no
 *          vault. It behaves as the self-hosted vault does where Runway depends on it: a project gets `dev`, `staging`
 *          and `prod`, a slug under five characters is refused (the next one is tried), a secret is created only into an
 *          existing folder, a second create of a name answers `exists`, and an unknown identity is refused.
 * Boundary: no network. Values are kept in a private map only so `pipeSecret` can hand one on, as the vault does; the
 *           driver exposes names (`secretKeys`, `calls`), never a value. A test checks a copy by piping both ends into
 *           its own comparison.
 * Runtime: node
 * Governing contract: ADR 0525 (amendments of 2026-12-09); ADR 0173; ADR 0263; STA-3858; STA-4008.
 */
import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { VaultProvisioner } from "#core/ports/vault-provisioner.port";
import type { VaultProject } from "#core/types/vault-project.type";

/** One project as the memory vault holds it. */
interface Held extends VaultProject {
  readonly environments: Set<string>;
  /** Folder paths per environment (`/` always exists). */
  readonly folders: Map<string, Set<string>>;
  /** Roles per identity name. */
  readonly identities: Map<string, string[]>;
}

/**
 * The vault in memory.
 *
 * @example
 * const vault = new MemoryVaultProvisionerDriver();
 * vault.identities.add("tanel-build-runway");
 * await provisionVault(layout, vault, { dryRun: false, log });
 * vault.secretKeys("billing"); // ["staging:/runtime/STACKRA_VISITOR_SIGNING_KEY"]
 */
export class MemoryVaultProvisionerDriver extends Driver(VaultProvisioner) {
  /** The driver's name. */
  readonly driver: string = "memory";

  /** The machine identities of the organisation, by name. */
  readonly identities = new Set<string>();

  /** Every mutating call, in order, names only (`create folder billing/staging:/runtime`). */
  readonly calls: string[] = [];

  /** The projects, by id. */
  private readonly projects = new Map<string, Held>();

  /** Values by `<project id>/<environment>:<path>/<name>`; private, handed on only through `pipeSecret`. */
  private readonly values = new Map<string, string>();

  /** Adds a project as if made in the vault's interface (`dev`, `staging`, `prod`, no folder); answers it. */
  addProject(name: string, slug: string = name): VaultProject {
    const id = `project-${this.projects.size + 1}`;
    const held: Held = {
      id,
      name,
      slug,
      environments: new Set(["dev", "staging", "prod"]),
      folders: new Map(),
      identities: new Map(),
    };
    this.projects.set(id, held);
    return { id, name, slug };
  }

  /** Puts a value as if the owner set it by hand (folders are created as the interface does). */
  seedSecret(
    project: VaultProject,
    environment: string,
    path: string,
    name: string,
    value: string,
  ): void {
    const held = this.held(project);
    const folders = this.foldersOf(held, environment);
    const parts = path.split("/").filter((part) => part !== "");
    for (let index = 1; index <= parts.length; index++)
      folders.add(`/${parts.slice(0, index).join("/")}`);
    this.values.set(this.key(project, environment, path, name), value);
  }

  /** The secret names of a project, as `<environment>:<path>/<name>`, sorted; never a value. */
  secretKeys(projectName: string): string[] {
    const held = [...this.projects.values()].find((project) => project.name === projectName);
    if (held === undefined) return [];
    return [...this.values.keys()]
      .filter((key) => key.startsWith(`${held.id}/`))
      .map((key) => key.slice(held.id.length + 1))
      .toSorted();
  }

  /** The folder paths of a project's environment, sorted. */
  folderPaths(projectName: string, environment: string): string[] {
    const held = [...this.projects.values()].find((project) => project.name === projectName);
    return held === undefined ? [] : [...this.foldersOf(held, environment)].toSorted();
  }

  /** The roles an identity holds on a project. */
  rolesOf(projectName: string, identity: string): readonly string[] | undefined {
    return [...this.projects.values()]
      .find((project) => project.name === projectName)
      ?.identities.get(identity);
  }

  /** Slug first, then display name, as the infisical driver finds one. */
  override async findProject(name: string): Promise<VaultProject | undefined> {
    const all = [...this.projects.values()];
    const hit =
      all.find((project) => project.slug === name) ?? all.find((project) => project.name === name);
    return hit === undefined ? undefined : { id: hit.id, name: hit.name, slug: hit.slug };
  }

  /** Creates with the first slug that is five characters or more and not taken. */
  override async createProject(name: string, slugs: readonly string[]): Promise<VaultProject> {
    const taken = new Set([...this.projects.values()].map((project) => project.slug));
    const slug = slugs.find((candidate) => candidate.length >= 5 && !taken.has(candidate));
    if (slug === undefined)
      throw new RunwayUnresolvedError(
        `vault: every slug of ${name} was refused (${slugs.join(", ")})`,
      );
    this.calls.push(`create project ${name} (slug ${slug})`);
    return this.addProject(name, slug);
  }

  /** The environment slugs. */
  override async environments(project: VaultProject): Promise<readonly string[]> {
    return [...this.held(project).environments];
  }

  /** Adds an environment. */
  override async createEnvironment(project: VaultProject, slug: string): Promise<void> {
    this.calls.push(`create environment ${project.name}/${slug}`);
    this.held(project).environments.add(slug);
  }

  /** The folder names directly under `parent`. */
  override async folders(
    project: VaultProject,
    environment: string,
    parent: string,
  ): Promise<readonly string[]> {
    const prefix = parent === "/" ? "/" : `${parent}/`;
    return [...this.foldersOf(this.held(project), environment)]
      .filter((path) => path.startsWith(prefix) && !path.slice(prefix.length).includes("/"))
      .map((path) => path.slice(prefix.length));
  }

  /** Creates a folder; its parent must exist, as in the vault. */
  override async createFolder(
    project: VaultProject,
    environment: string,
    parent: string,
    name: string,
  ): Promise<void> {
    const folders = this.foldersOf(this.held(project), environment);
    if (parent !== "/" && !folders.has(parent))
      throw new RunwayUnresolvedError(
        `vault: folder ${parent} does not exist in ${project.name}/${environment}`,
      );
    const path = parent === "/" ? `/${name}` : `${parent}/${name}`;
    this.calls.push(`create folder ${project.name}/${environment}:${path}`);
    folders.add(path);
  }

  /** The roles of `identity`, or undefined. */
  override async identityRoles(
    project: VaultProject,
    identity: string,
  ): Promise<readonly string[] | undefined> {
    return this.held(project).identities.get(identity);
  }

  /** Adds the identity or the role; refuses an identity the organisation lacks. */
  override async grantIdentity(
    project: VaultProject,
    identity: string,
    role: string,
  ): Promise<void> {
    if (!this.identities.has(identity))
      throw new RunwayUnresolvedError(
        `vault: no machine identity named ${identity} in the organisation`,
      );
    const held = this.held(project);
    this.calls.push(`grant ${identity} ${role} on ${project.name}`);
    held.identities.set(identity, [...new Set([...(held.identities.get(identity) ?? []), role])]);
  }

  /** The names in `path` (not its subfolders). */
  override async secretNames(
    project: VaultProject,
    environment: string,
    path: string,
  ): Promise<readonly string[]> {
    const prefix = `${project.id}/${environment}:${path === "/" ? "" : path}/`;
    return [...this.values.keys()]
      .filter((key) => key.startsWith(prefix) && !key.slice(prefix.length).includes("/"))
      .map((key) => key.slice(prefix.length));
  }

  /** Creates when absent; answers `exists` and keeps the old value otherwise. */
  override async createSecret(
    project: VaultProject,
    environment: string,
    path: string,
    secret: {
      readonly name: string;
      readonly value: string;
      readonly comment?: string | undefined;
    },
  ): Promise<"created" | "exists"> {
    if (path !== "/" && !this.foldersOf(this.held(project), environment).has(path))
      throw new RunwayUnresolvedError(
        `vault: folder ${path} does not exist in ${project.name}/${environment}`,
      );
    const key = this.key(project, environment, path, secret.name);
    if (this.values.has(key)) return "exists";
    this.calls.push(`create secret ${project.name}/${environment}:${path}/${secret.name}`);
    this.values.set(key, secret.value);
    return "created";
  }

  /** Replaces a held value; `missing` when the name is absent. */
  override async replaceSecret(
    project: VaultProject,
    environment: string,
    path: string,
    secret: {
      readonly name: string;
      readonly value: string;
      readonly comment?: string | undefined;
    },
  ): Promise<"replaced" | "missing"> {
    const key = this.key(project, environment, path, secret.name);
    if (!this.values.has(key)) return "missing";
    this.calls.push(`replace secret ${project.name}/${environment}:${path}/${secret.name}`);
    this.values.set(key, secret.value);
    return "replaced";
  }

  /** Hands the value to `into`; false when absent or empty. */
  override async pipeSecret(
    project: VaultProject,
    environment: string,
    path: string,
    name: string,
    into: (value: string) => Promise<void>,
  ): Promise<boolean> {
    const value = this.values.get(this.key(project, environment, path, name)) ?? "";
    if (value === "") return false;
    await into(value);
    return true;
  }

  /** The held project, or a refusal for an id this vault never answered. */
  private held(project: VaultProject): Held {
    const held = this.projects.get(project.id);
    if (held === undefined)
      throw new RunwayUnresolvedError(`vault: no project ${project.name} (${project.id})`);
    return held;
  }

  /** The folder set of an environment. */
  private foldersOf(held: Held, environment: string): Set<string> {
    let folders = held.folders.get(environment);
    if (folders === undefined) {
      folders = new Set();
      held.folders.set(environment, folders);
    }
    return folders;
  }

  /** The value key. */
  private key(project: VaultProject, environment: string, path: string, name: string): string {
    return `${project.id}/${environment}:${path === "/" ? "" : path}/${name}`;
  }
}
