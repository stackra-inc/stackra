/**
 * Stackra file contract:
 * Purpose: `InfisicalVaultProvisionerDriver`, the `infisical` driver of the `VaultProvisioner` port (STA-3858): the
 *          self-hosted vault's API calls that the one-off script `ensure-product-projects.mjs` and the Billing secrets
 *          script made by hand, now made by Runway: list and create projects (each slug tried in turn, since the vault
 *          refuses one under five characters or one held by a project pending deletion), environments and folders, add
 *          a machine identity with a built-in role (the free plan has no custom roles), list a folder's secret names,
 *          create a secret only when absent (POST), replace one only on an explicit rotation (PATCH, a new version; STA-4008),
 *          and pipe one stored value into a callback.
 * Boundary: credentials are read by NAME from the job's environment: the provisioning identity
 *           (`INFISICAL_PROVISION_CLIENT_ID`, `INFISICAL_PROVISION_CLIENT_SECRET`, an organisation admin, since a
 *           project member cannot create projects or memberships) and its API root (`INFISICAL_PROVISION_API_URL`: on
 *           the self-hosted vault the project and membership routes answer only on the container's own port, behind
 *           Cloudflare Access), each falling back to the job's `INFISICAL_CLIENT_ID`, `INFISICAL_CLIENT_SECRET` and
 *           `INFISICAL_API_URL`. Nothing is logged. Listings ask for names without values
 *           (`viewSecretValue=false`), and a value that comes back anyway is dropped at once. A create the vault
 *           refuses with 400 or 409 is checked against the folder's names: present means `exists`, else the refusal
 *           is thrown with the step and status only. The token lives in memory for the driver's life only.
 * Runtime: node
 * Governing contract: ADR 0525 (amendment of 2026-12-09); ADR 0173; the owner's ruling of 2026-12-05 (self-hosted
 *                     Infisical) and of 2026-12-09 (Runway provisions the vault end to end); STA-3858; STA-4008.
 */
import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { VaultProvisioner } from "#core/ports/vault-provisioner.port";
import type { VaultProject } from "#core/types/vault-project.type";
import { requestJson } from "#node/functions/request-json.function";
import { secretOf } from "#node/functions/secret-of.function";

/** A record field as a string, or "". */
function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** A record or an empty one. */
function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

/** An array or an empty one. */
function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** A project as the API answers it. */
function projectOf(value: unknown): VaultProject {
  const project = record(value);
  return { id: text(project["id"]), name: text(project["name"]), slug: text(project["slug"]) };
}

/** One identity membership as the API answers it. */
interface Membership {
  readonly identityId: string;
  readonly name: string;
  readonly roles: string[];
}

/**
 * The self-hosted vault (Infisical) as Runway's provisioner.
 *
 * @example
 * const vault = new InfisicalVaultProvisionerDriver();
 * const project = (await vault.findProject("billing")) ?? (await vault.createProject("billing", ["billing"]));
 */
export class InfisicalVaultProvisionerDriver extends Driver(VaultProvisioner) {
  /** The driver's name. */
  readonly driver: string = "infisical";

  /** The job's environment; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** `fetch`; a test replaces it. */
  fetch: typeof fetch = globalThis.fetch;

  /** The access token, once logged in. */
  private token: string | undefined;

  /** Slug first, then display name; undefined when the identity sees no such project. */
  override async findProject(name: string): Promise<VaultProject | undefined> {
    const { body } = await this.call(
      "list projects",
      "GET",
      "/api/v1/projects?type=secret-manager",
    );
    const projects = list(body["projects"]).map(projectOf);
    return (
      projects.find((project) => project.slug === name) ??
      projects.find((project) => project.name === name)
    );
  }

  /** Creates the project with the first slug the vault accepts. */
  override async createProject(name: string, slugs: readonly string[]): Promise<VaultProject> {
    for (const slug of slugs) {
      const { status, body } = await this.call(
        `create project ${name} (slug ${slug})`,
        "POST",
        "/api/v1/projects",
        { projectName: name, slug, type: "secret-manager" },
        [400, 409, 422],
      );
      if (status < 300) return projectOf(body["project"]);
    }
    throw new RunwayUnresolvedError(
      `vault: every slug of project ${name} was refused (${slugs.join(", ")}); set vault.slug in runway.yaml`,
    );
  }

  /** The environment slugs. */
  override async environments(project: VaultProject): Promise<readonly string[]> {
    const { body } = await this.call(
      `read project ${project.name}`,
      "GET",
      `/api/v1/projects/${project.id}`,
    );
    return list(record(body["project"])["environments"]).map((environment) =>
      text(record(environment)["slug"]),
    );
  }

  /** Creates the environment, named after its slug (`prod` as Production). */
  override async createEnvironment(project: VaultProject, slug: string): Promise<void> {
    const name = slug === "prod" ? "Production" : `${slug.charAt(0).toUpperCase()}${slug.slice(1)}`;
    await this.call(
      `create environment ${project.name}/${slug}`,
      "POST",
      `/api/v1/projects/${project.id}/environments`,
      {
        name,
        slug,
      },
    );
  }

  /** The folder names under `parent`; none when the parent does not exist. */
  override async folders(
    project: VaultProject,
    environment: string,
    parent: string,
  ): Promise<readonly string[]> {
    const query = new URLSearchParams({ workspaceId: project.id, environment, path: parent });
    const { status, body } = await this.call(
      `list folders ${project.name}/${environment}:${parent}`,
      "GET",
      `/api/v1/folders?${query.toString()}`,
      undefined,
      [400, 404],
    );
    return status >= 300 ? [] : list(body["folders"]).map((folder) => text(record(folder)["name"]));
  }

  /** Creates the folder; an existing one (400 or 409) is not an error. */
  override async createFolder(
    project: VaultProject,
    environment: string,
    parent: string,
    name: string,
  ): Promise<void> {
    await this.call(
      `create folder ${project.name}/${environment}:${parent === "/" ? "" : parent}/${name}`,
      "POST",
      "/api/v1/folders",
      { workspaceId: project.id, projectId: project.id, environment, name, path: parent },
      [400, 409],
    );
  }

  /** The roles of the identity named `identity`, or undefined when it is not a member. */
  override async identityRoles(
    project: VaultProject,
    identity: string,
  ): Promise<readonly string[] | undefined> {
    return (await this.memberships(project)).find((membership) => membership.name === identity)
      ?.roles;
  }

  /** Adds the identity with `role`, or adds `role` to the roles it holds. */
  override async grantIdentity(
    project: VaultProject,
    identity: string,
    role: string,
  ): Promise<void> {
    const current = (await this.memberships(project)).find(
      (membership) => membership.name === identity,
    );
    const identityId = current?.identityId ?? (await this.identityId(identity));
    const roles = [...new Set([...(current?.roles ?? []), role])].map((each) => ({
      role: each,
      isTemporary: false,
    }));
    await this.call(
      `${current === undefined ? "add" : "update"} ${identity} on ${project.name}`,
      current === undefined ? "POST" : "PATCH",
      `/api/v1/projects/${project.id}/memberships/identities/${identityId}`,
      { roles },
    );
  }

  /** The names in `path`; values, if the vault sends them anyway, are dropped here. */
  override async secretNames(
    project: VaultProject,
    environment: string,
    path: string,
  ): Promise<readonly string[]> {
    const query = new URLSearchParams({
      workspaceId: project.id,
      environment,
      secretPath: path,
      viewSecretValue: "false",
      expandSecretReferences: "false",
      include_imports: "false",
    });
    const { status, body } = await this.call(
      `list secret names ${project.name}/${environment}:${path}`,
      "GET",
      `/api/v3/secrets/raw?${query.toString()}`,
      undefined,
      [400, 404],
    );
    if (status >= 300) return [];
    return list(body["secrets"])
      .map(record)
      .filter((secret) => (text(secret["secretPath"]) || path) === path)
      .map((secret) => text(secret["secretKey"]))
      .filter((name) => name !== "");
  }

  /** POST only; a refusal is `exists` when the name is there, else thrown. */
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
    const what = `create secret ${project.name}/${environment}:${path === "/" ? "" : path}/${secret.name}`;
    const { status } = await this.call(
      what,
      "POST",
      `/api/v3/secrets/raw/${encodeURIComponent(secret.name)}`,
      {
        workspaceId: project.id,
        projectId: project.id,
        environment,
        secretPath: path,
        secretValue: secret.value,
        ...(secret.comment === undefined ? {} : { secretComment: secret.comment }),
        type: "shared",
      },
      [400, 409],
    );
    if (status < 300) return "created";
    // The vault answers 400 for an existing name and for other faults alike: the folder's names decide.
    if ((await this.secretNames(project, environment, path)).includes(secret.name)) return "exists";
    throw new RunwayUnresolvedError(`vault: ${what}: HTTP ${status}`);
  }

  /** Replaces the value as a new version (`PATCH`); `missing` when the folder has no such name. */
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
    if (!(await this.secretNames(project, environment, path)).includes(secret.name))
      return "missing";
    await this.call(
      `replace secret ${project.name}/${environment}:${path === "/" ? "" : path}/${secret.name}`,
      "PATCH",
      `/api/v3/secrets/raw/${encodeURIComponent(secret.name)}`,
      {
        workspaceId: project.id,
        projectId: project.id,
        environment,
        secretPath: path,
        secretValue: secret.value,
        ...(secret.comment === undefined ? {} : { secretComment: secret.comment }),
        type: "shared",
      },
    );
    return "replaced";
  }

  /** Hands the stored value to `into`; false when absent or empty. */
  override async pipeSecret(
    project: VaultProject,
    environment: string,
    path: string,
    name: string,
    into: (value: string) => Promise<void>,
  ): Promise<boolean> {
    const query = new URLSearchParams({
      workspaceId: project.id,
      environment,
      secretPath: path,
      type: "shared",
      expandSecretReferences: "false",
    });
    const { status, body } = await this.call(
      `read ${project.name}/${environment}:${path === "/" ? "" : path}/${name}`,
      "GET",
      `/api/v3/secrets/raw/${encodeURIComponent(name)}?${query.toString()}`,
      undefined,
      [400, 404],
    );
    const value = status >= 300 ? "" : text(record(body["secret"])["secretValue"]);
    if (value === "") return false;
    await into(value);
    return true;
  }

  /** The project's identity memberships. */
  private async memberships(project: VaultProject): Promise<Membership[]> {
    const { body } = await this.call(
      `list identities on ${project.name}`,
      "GET",
      `/api/v1/projects/${project.id}/memberships/identities`,
    );
    return list(body["identityMemberships"]).map((value) => {
      const membership = record(value);
      const identity = record(membership["identity"]);
      return {
        identityId: text(identity["id"]) || text(membership["identityId"]),
        name: text(identity["name"]),
        roles: list(membership["roles"]).map((role) => text(record(role)["role"])),
      };
    });
  }

  /** The id of the organisation's identity named `name`. */
  private async identityId(name: string): Promise<string> {
    const { body } = await this.call(`find identity ${name}`, "POST", "/api/v1/identities/search", {
      search: { name: { $eq: name } },
      limit: 5,
    });
    const found = list(body["identities"])
      .map((value) => record(record(value)["identity"] ?? value))
      .find((identity) => identity["name"] === name);
    const id = text(found?.["id"]);
    if (id === "")
      throw new RunwayUnresolvedError(
        `vault: no machine identity named ${name} in the organisation; create it, then run again`,
      );
    return id;
  }

  /** One call with the bearer token (logging in on first use). */
  private async call(
    what: string,
    method: string,
    path: string,
    body?: unknown,
    accept?: readonly number[],
  ): Promise<{ status: number; body: Record<string, unknown> }> {
    return requestJson(this.fetch, {
      what: `vault: ${what}`,
      method,
      url: `${this.base()}${path}`,
      headers: await this.headers(),
      ...(body === undefined ? {} : { body }),
      ...(accept === undefined ? {} : { accept }),
    });
  }

  /** A variable by its provisioning name, else by the job's name. */
  private variable(provision: string, fallback: string): string {
    return (this.env[provision] ?? "") === ""
      ? secretOf(this.env, fallback)
      : secretOf(this.env, provision);
  }

  /** The API root without a trailing slash. */
  private base(): string {
    return this.variable("INFISICAL_PROVISION_API_URL", "INFISICAL_API_URL").replace(/\/$/, "");
  }

  /** The bearer header, logging in on first use. */
  private async headers(): Promise<Record<string, string>> {
    if (this.token === undefined) {
      const { body } = await requestJson(this.fetch, {
        what: "vault: log in",
        method: "POST",
        url: `${this.base()}/api/v1/auth/universal-auth/login`,
        headers: {},
        body: {
          clientId: this.variable("INFISICAL_PROVISION_CLIENT_ID", "INFISICAL_CLIENT_ID"),
          clientSecret: this.variable(
            "INFISICAL_PROVISION_CLIENT_SECRET",
            "INFISICAL_CLIENT_SECRET",
          ),
        },
      });
      if (typeof body["accessToken"] !== "string")
        throw new RunwayUnresolvedError("vault: log in answered no token");
      this.token = body["accessToken"];
    }
    return { authorization: `Bearer ${this.token}` };
  }
}
