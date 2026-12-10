/**
 * Stackra file contract:
 * Purpose: `RunwayUpContext`, what every stage of `runway up` (STA-3856) is given: the repository, the product and
 *          environment, the parsed root runway, whether the environment is production (and so confirmed by the owner),
 *          whether the owner has said the DNS records are applied, each stage's record from the last run, and where
 *          its lines go.
 * Boundary: type only. The context holds names and flags, never a credential: a stage's drivers read credentials by
 *           name from the job's environment, as each command they come from does.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { RootRunway } from "#core/types/root-runway.type";
import type { RunwayUpStageName } from "#core/types/runway-up-stage-name.type";
import type { RunwayUpStageRecord } from "#core/types/runway-up-stage-record.type";

/** What a stage is given. */
export interface RunwayUpContext {
  /** The repository root: the folder of the root `runway.yaml`. */
  readonly repository: string;

  /** The product key, the root runway's `project` (`os`). */
  readonly product: string;

  /** The environment the product goes live in (`staging`). */
  readonly environment: string;

  /** The parsed root runway. */
  readonly runway: RootRunway;

  /** True for `production`; the run has already checked the owner's `--confirm <product>-production`. */
  readonly production: boolean;

  /** The owner's `--confirm` word, when given (`os-production`); the deploy stage hands it on to the deploy. */
  readonly confirmation?: string;

  /** True when the owner passed `--dns-applied`: the records the DNS stage listed are in place. */
  readonly dnsApplied: boolean;

  /** A stage's record from the last run, or `undefined` when it never ran. */
  readonly previous: (stage: RunwayUpStageName) => RunwayUpStageRecord | undefined;

  /** Receives each line a stage prints; names only. */
  readonly log: (line: string) => void;
}
