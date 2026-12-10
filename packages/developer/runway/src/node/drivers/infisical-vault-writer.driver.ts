/**
 * Stackra file contract:
 * Purpose: `InfisicalVaultWriterDriver`, the `infisical` driver of the `VaultWriter` port (ADR 0544 decision 7): writes
 *          one secret blind into the self-hosted vault. The path is Runway's `<project>/<environment>:<path>` form (what
 *          `rotateCredentials` passes); the driver logs in with the job's machine identity (Universal Auth), finds the
 *          project by slug or, failing that, by display name (a project created in the vault UI usually gets a slug
 *          with a random suffix), creates the folder chain when missing, and upserts the value (update, else create).
 * Boundary: every credential is read by NAME from the job's environment (`INFISICAL_API_URL`, `INFISICAL_CLIENT_ID`,
 *           `INFISICAL_CLIENT_SECRET`); the value written goes only into the request body. Nothing is logged, and errors
 *           carry the step, the HTTP status and the vault's message, never a value. A project the identity cannot see
 *           is refused naming the projects it can see (names are not secrets), so the owner knows which grant is
 *           missing. The access token is kept in memory for the driver's life only. `INFISICAL_API_URL` must be
 *           `https://`: the machine identity's secret and every value cross it. Plain `http://` is accepted only for a
 *           loopback host (`localhost`, `127.0.0.1`, `::1`), a vault on the developer's own machine; anything else is
 *           refused before the first request, naming the variable, never its value (STA-3977 F9).
 * Runtime: node
 * Governing contract: ADR 0544 (decision 7; Contract `VaultWriter`, driver `infisical`; proposed, STA-3616); ADR 0173;
 *                     the owner's ruling of 2026-12-05 (self-hosted Infisical); STA-3977 (F9: https only).
 */
import { Driver } from "@stackra/container";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { VaultWriter } from "#core/ports/vault-writer.port";
import { requestJson } from "#node/functions/request-json.function";
import { secretOf } from "#node/functions/secret-of.function";
import { vaultApiBase } from "#node/functions/vault-api-base.function";

/** `<project>/<environment>:<path>`. */
const PATH = /^([a-z0-9][a-z0-9-]*)\/([a-z0-9][a-z0-9-]*):(\/[A-Za-z0-9/_-]*)$/;

/** One project as the vault lists it. */
interface VaultProject {
  readonly id?: unknown;
  readonly slug?: unknown;
  readonly name?: unknown;
}

/**
 * The self-hosted vault (Infisical) as a blind writer.
 *
 * @example
 * const vault = new InfisicalVaultWriterDriver();
 * await vault.write("pay-prod/production:/runtime/data/main-db/app", "MAIN_DB_APP_PASSWORD", password);
 */
export class InfisicalVaultWriterDriver extends Driver(VaultWriter) {
  /** The job's environment; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** `fetch`; a test replaces it. */
  fetch: typeof fetch = globalThis.fetch;

  /** The access token, once logged in. */
  private token: string | undefined;

  /** Project ids by the name a path gives. */
  private readonly projects = new Map<string, string>();

  /** Folder paths known to exist, as `<project id>/<environment>:<path>`. */
  private readonly folders = new Set<string>();

  /** Upserts `name` = `value` at `path`; the value is never logged or returned. */
  override async write(path: string, name: string, value: string): Promise<void> {
    const match = PATH.exec(path);
    if (match === null)
      throw new RunwayInvalidError("vault path", [
        { path, message: "Expected <project>/<environment>:/<path>" },
      ]);
    const [, project, environment, folder] = match as unknown as [string, string, string, string];
    const projectId = await this.projectId(project);
    await this.ensureFolders(projectId, environment, folder);
    const body = {
      workspaceId: projectId,
      environment,
      secretPath: folder,
      secretValue: value,
      type: "shared",
    };
    const url = `${this.base()}/api/v3/secrets/raw/${encodeURIComponent(name)}`;
    const headers = await this.headers();
    const { status } = await requestJson(this.fetch, {
      what: `vault: update ${name}`,
      method: "PATCH",
      url,
      headers,
      body,
      accept: [400, 404],
    });
    if (status === 400 || status === 404)
      await requestJson(this.fetch, {
        what: `vault: create ${name}`,
        method: "POST",
        url,
        headers,
        body,
      });
  }

  /** The vault's API root, without a trailing slash; https only (`vaultApiBase`). */
  private base(): string {
    return vaultApiBase(secretOf(this.env, "INFISICAL_API_URL"), "INFISICAL_API_URL");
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
          clientId: secretOf(this.env, "INFISICAL_CLIENT_ID"),
          clientSecret: secretOf(this.env, "INFISICAL_CLIENT_SECRET"),
        },
      });
      if (typeof body["accessToken"] !== "string")
        throw new RunwayUnresolvedError("vault: log in answered no token");
      this.token = body["accessToken"];
    }
    return { authorization: `Bearer ${this.token}` };
  }

  /** The id of `wanted` (slug first, then display name). */
  private async projectId(wanted: string): Promise<string> {
    const known = this.projects.get(wanted);
    if (known !== undefined) return known;
    const { body } = await requestJson(this.fetch, {
      what: "vault: list projects",
      method: "GET",
      url: `${this.base()}/api/v1/projects?type=secret-manager`,
      headers: await this.headers(),
    });
    const projects = (Array.isArray(body["projects"]) ? body["projects"] : []) as VaultProject[];
    const bySlug = projects.filter((project) => project.slug === wanted);
    const hits = bySlug.length > 0 ? bySlug : projects.filter((project) => project.name === wanted);
    const [hit] = hits;
    if (hits.length !== 1 || typeof hit?.id !== "string") {
      const seen =
        projects
          .map((project) => `${String(project.name)} (slug ${String(project.slug)})`)
          // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
          .sort()
          .join(", ") || "none";
      throw new RunwayUnresolvedError(
        hits.length > 1
          ? `vault: ${hits.length} projects are named ${wanted}; name the slug instead. Visible: ${seen}`
          : `vault: project ${wanted} is not visible to this identity; create it or add the identity as a member with write access. Visible: ${seen}`,
      );
    }
    this.projects.set(wanted, hit.id);
    return hit.id;
  }

  /** Creates each folder of `path` that is missing (an existing one answers 400, which is tolerated). */
  private async ensureFolders(projectId: string, environment: string, path: string): Promise<void> {
    let parent = "/";
    for (const part of path.split("/").filter((segment) => segment !== "")) {
      const full = `${parent.replace(/\/$/, "")}/${part}`;
      const key = `${projectId}/${environment}:${full}`;
      if (!this.folders.has(key)) {
        await requestJson(this.fetch, {
          what: `vault: folder ${full}`,
          method: "POST",
          url: `${this.base()}/api/v1/folders`,
          headers: await this.headers(),
          body: { workspaceId: projectId, projectId, environment, name: part, path: parent },
          accept: [400, 409],
        });
        this.folders.add(key);
      }
      parent = full;
    }
  }
}
