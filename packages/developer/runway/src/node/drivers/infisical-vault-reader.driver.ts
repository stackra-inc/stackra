/**
 * Stackra file contract:
 * Purpose: `InfisicalVaultReaderDriver`, the `infisical` driver of the `VaultReader` port (STA-3856 gap G1): reads named
 *          secrets from one folder of the self-hosted vault for a deploy step that hands them on (a Compose stack's
 *          `up`). The path is Runway's `<project>/<environment>:<path>` form, the one `InfisicalVaultWriterDriver`
 *          writes; the driver logs in with the job's machine identity (Universal Auth), finds the project by slug or,
 *          failing that, by display name, and reads each name (`GET /api/v3/secrets/raw/<name>`); a name the folder
 *          does not hold answers 404 and is left out, so the caller refuses it by name.
 * Boundary: every credential is read by NAME from the job's environment (`INFISICAL_API_URL`, `INFISICAL_CLIENT_ID`,
 *           `INFISICAL_CLIENT_SECRET`). A value read goes into the answer only: nothing is logged, and errors carry the
 *           step, the HTTP status and the vault's message, never a value. The access token is kept in memory for the
 *           driver's life only. Read access is the machine identity's grant: the vault decides what it may read.
 * Runtime: node
 * Governing contract: ADR 0544 (decision 7: the self-hosted vault); ADR 0173; the owner's ruling of 2026-12-05
 *                     (self-hosted Infisical); STA-3856; ADR 0260 (amendment 2026-12-09, STA-3923: the call is timed by `providerFetch`).
 */
import { Driver } from "@stackra/container";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { VaultReader } from "#core/ports/vault-reader.port";
import { requestJson } from "#node/functions/request-json.function";
import { secretOf } from "#node/functions/secret-of.function";
import { providerFetch } from "#node/functions/provider-fetch.function";

/** `<project>/<environment>:<path>`. */
const PATH = /^([a-z0-9][a-z0-9-]*)\/([a-z0-9][a-z0-9-]*):(\/[A-Za-z0-9/_-]*)$/;

/** One project as the vault lists it. */
interface VaultProject {
  readonly id?: unknown;
  readonly slug?: unknown;
  readonly name?: unknown;
}

/**
 * The self-hosted vault (Infisical) as a reader of named secrets.
 *
 * @example
 * const vault = new InfisicalVaultReaderDriver();
 * const values = await vault.read("figentra-os/staging:/runtime/zitadel", ["ZITADEL_MASTERKEY"]);
 */
export class InfisicalVaultReaderDriver extends Driver(VaultReader) {
  /** The job's environment; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** `fetch` with the configured provider timeout (`RunwayConfig.providerTimeout`, 30 s); a test replaces it. */
  fetch: typeof fetch = providerFetch("runway.infisical_vault_reader");

  /** The access token, once logged in. */
  private token: string | undefined;

  /** Project ids by the name a path gives. */
  private readonly projects = new Map<string, string>();

  /**
   * Reads each of `names` at `path`; a name the folder does not hold is left out.
   *
   * @throws RunwayInvalidError when `path` is not `<project>/<environment>:/<path>`; RunwayUnresolvedError when the
   *         vault refuses a step.
   */
  override async read(
    path: string,
    names: readonly string[],
  ): Promise<ReadonlyMap<string, string>> {
    const match = PATH.exec(path);
    if (match === null)
      throw new RunwayInvalidError("vault path", [
        { path, message: "Expected <project>/<environment>:/<path>" },
      ]);
    const [, project, environment, folder] = match as unknown as [string, string, string, string];
    const projectId = await this.projectId(project);
    const headers = await this.headers();
    const found = new Map<string, string>();
    for (const name of names) {
      const query = new URLSearchParams({
        workspaceId: projectId,
        environment,
        secretPath: folder,
      });
      const { status, body } = await requestJson(this.fetch, {
        what: `vault: read ${name}`,
        method: "GET",
        url: `${this.base()}/api/v3/secrets/raw/${encodeURIComponent(name)}?${query.toString()}`,
        headers,
        accept: [404],
      });
      if (status === 404) continue;
      const value = (body["secret"] as { secretValue?: unknown } | undefined)?.secretValue;
      if (typeof value === "string") found.set(name, value);
    }
    return found;
  }

  /** The vault's API root, without a trailing slash. */
  private base(): string {
    return secretOf(this.env, "INFISICAL_API_URL").replace(/\/$/, "");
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
    if (hits.length !== 1 || typeof hit?.id !== "string")
      throw new RunwayUnresolvedError(
        hits.length > 1
          ? `vault: ${hits.length} projects are named ${wanted}; name the slug instead`
          : `vault: project ${wanted} is not visible to this identity; add the identity as a member with read access`,
      );
    this.projects.set(wanted, hit.id);
    return hit.id;
  }
}
