/**
 * Stackra file contract:
 * Purpose: the `VaultProvisioner` port (STA-3858): what Runway needs from the self-hosted vault to provision a product
 *          end to end: find or create the project, its environment and folders, grant a machine identity a built-in
 *          role, list a folder's secret NAMES, create a secret only when it is absent, and pipe one stored value
 *          straight into another writer (a consumer's folder, the Cloudflare Secrets Store).
 * Boundary: an abstract class that is its own token. Additive only: no method deletes, renames or lowers a role, and
 *           `createSecret` answers `exists` and changes nothing when the name is there. The one overwrite is
 *           `replaceSecret`, only for a name the operator names on `secrets ensure --rotate` (STA-4008). No method
 *           returns a value: `secretNames` answers names, and `pipeSecret` hands the value only to the `into` callback,
 *           which must write it and drop it (ADR 0173: nobody reads a value). Drivers: `infisical` and `memory` in
 *           `@stackra/runway/node`.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09: Runway provisions the vault); ADR 0173; ADR 0263 (ports
 *                     resolve by type); STA-3858; STA-4008.
 */
import { Port } from "@stackra/contracts";

import type { VaultProject } from "#core/types/vault-project.type";

/** The vault, as Runway provisions it. */
export abstract class VaultProvisioner extends Port {
  /** The driver's name (`infisical`, `memory`). */
  abstract readonly driver: string;

  /** The project whose slug, else whose display name, is `name`; undefined when the identity sees none. */
  abstract findProject(name: string): Promise<VaultProject | undefined>;

  /**
   * Creates the project `name`, trying each of `slugs` in order (the vault refuses a slug under five characters, or
   * one still held by a project pending deletion), and answers it.
   */
  abstract createProject(name: string, slugs: readonly string[]): Promise<VaultProject>;

  /** The slugs of the project's environments. */
  abstract environments(project: VaultProject): Promise<readonly string[]>;

  /** Creates the environment `slug`. */
  abstract createEnvironment(project: VaultProject, slug: string): Promise<void>;

  /** The names of the folders directly under `parent` (`/` for the top). */
  abstract folders(
    project: VaultProject,
    environment: string,
    parent: string,
  ): Promise<readonly string[]>;

  /** Creates the folder `name` under `parent`; an existing one is not an error. */
  abstract createFolder(
    project: VaultProject,
    environment: string,
    parent: string,
    name: string,
  ): Promise<void>;

  /** The roles the machine identity `identity` holds on the project; undefined when it is not a member. */
  abstract identityRoles(
    project: VaultProject,
    identity: string,
  ): Promise<readonly string[] | undefined>;

  /**
   * Adds the machine identity as a member with `role`, or adds `role` to the roles it holds (never removing one).
   *
   * @throws RunwayUnresolvedError when the organisation has no identity of that name.
   */
  abstract grantIdentity(project: VaultProject, identity: string, role: string): Promise<void>;

  /** The secret NAMES in the folder `path` (not its subfolders); never a value. */
  abstract secretNames(
    project: VaultProject,
    environment: string,
    path: string,
  ): Promise<readonly string[]>;

  /**
   * Creates the secret `name` = `value` in `path` when it is absent; answers `exists`, changing nothing, when it is
   * there (a create racing another run answers `exists` too). The value is never logged or returned.
   */
  abstract createSecret(
    project: VaultProject,
    environment: string,
    path: string,
    secret: {
      readonly name: string;
      readonly value: string;
      readonly comment?: string | undefined;
    },
  ): Promise<"created" | "exists">;

  /**
   * Replaces the stored value of `name` in `path` with `value` (a new version; the vault keeps the old one in its
   * history). Called only on an explicit rotation; answers `missing`, writing nothing, when the name is absent.
   */
  abstract replaceSecret(
    project: VaultProject,
    environment: string,
    path: string,
    secret: {
      readonly name: string;
      readonly value: string;
      readonly comment?: string | undefined;
    },
  ): Promise<"replaced" | "missing">;

  /**
   * Hands the stored value of `name` to `into` and answers true; answers false, calling nothing, when it is absent or
   * empty. The value goes only to `into`.
   */
  abstract pipeSecret(
    project: VaultProject,
    environment: string,
    path: string,
    name: string,
    into: (value: string) => Promise<void>,
  ): Promise<boolean>;
}
