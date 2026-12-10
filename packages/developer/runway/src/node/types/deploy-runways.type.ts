/**
 * Stackra file contract:
 * Purpose: `DeployRunways`, the root runway and every member runway as the `runway` binary reads them: plain YAML,
 *          only the keys a deploy plan, a deploy or a promote reads.
 * Boundary: type only; whether a runway file is valid is `pnpm validate`'s check (checkRunwayFiles), not this shape's.
 * Runtime: node
 * Governing contract: ADR 0170 (what deploys where and how a release is promoted); STA-268; ADR 0542 (decision 2:
 *                     a service member's own destination).
 */
import type { RootRunway } from "#core/types/root-runway.type";

/** A caller workflow file of a target, by its name. */
type Workflows = Readonly<Record<string, string>>;

/** The root runway and the member runways, parsed. */
export interface DeployRunways {
  /** The root `runway.yaml`. */
  readonly root: {
    /** The repository's project key (`pay`); its runtime secrets are the sops scopes `products/<project>/<env>`. */
    readonly project?: string;
    readonly environments?: Readonly<
      Record<
        string,
        | {
            readonly destinations?: Readonly<Record<string, string>>;
            /** The Encore Cloud environment block; `environment` names it when it differs from the runway's. */
            readonly encore?: { readonly environment?: string };
          }
        | undefined
      >
    >;
    /**
     * The providers block; optional, since the starter's minimal root runway ships none. `githubRepositoryOf`
     * refuses a missing `github` block with one line instead of a TypeError (STA-3462, R8).
     */
    readonly providers?: {
      /**
       * The repository block, typed as the root runway schema reads it (org, repo and the GitHub environments with
       * their reviewers), so it passes straight to `proveGithubJob` without a cast.
       */
      readonly github?: NonNullable<RootRunway["providers"]>["github"];
      /** The Cloudflare block, for the tunnel hostnames whose records `runway plan` lists (STA-3856). */
      readonly cloudflare?: NonNullable<RootRunway["providers"]>["cloudflare"];
    };
    /** The mobile apps, by app member folder name. */
    readonly mobile?: Readonly<Record<string, unknown>>;
    readonly targets?: Readonly<Record<string, { readonly workflows?: Workflows } | undefined>>;
    readonly secrets?: {
      readonly ci?: readonly string[];
      /** The generated API gateway's runtime secret names (ADR 0237). */
      readonly gateway?: readonly string[];
    };
    readonly release?: { readonly buildOrder?: readonly string[] };
  };
  /** Each member runway, by member folder name. */
  readonly members: readonly {
    readonly member: string;
    /** The member root it sits under (`services`, `workers`, `apps`); its runtime follows from it. */
    readonly folder?: string;
    /**
     * The names the member's committed manifest declares (gen's `env` rows), with their kind (`secret`, `config`,
     * `public`) and the environments that need them.
     */
    readonly env?: readonly {
      readonly name: string;
      readonly kind?: string;
      readonly environments?: readonly string[];
      /** Whether the code needs a value (no default): a required `config` name a deploy passes nowhere is named. */
      readonly required?: boolean;
    }[];
    readonly runway: {
      readonly secrets?: readonly string[];
      readonly environments?: Readonly<
        Record<
          string,
          | {
              readonly secrets?: readonly string[];
              readonly vars?: Readonly<Record<string, unknown>>;
              /**
               * A service's own destination in this environment, over the root's (ADR 0542 decision 2): the secret
               * sync hands its names to that destination's writer.
               */
              readonly destinations?: { readonly services?: string };
            }
          | undefined
        >
      >;
    };
  }[];
}
