/**
 * Stackra file contract:
 * Purpose: `ComposeDeployDocument`, the deploy Compose file: the project name, the services
 *          (`ComposeDeployService`) and the named volumes.
 * Boundary: type only; the keys are Compose's own spelling.
 * Runtime: isomorphic
 * Governing contract: the Compose specification (compose-spec.io); the 2026-12-04 loop 1 plan, step 10.
 */
import type { ComposeDeployService } from "#core/types/compose-deploy-service.type";

/** One deploy Compose file. */
export type ComposeDeployDocument = {
  /** The Compose project name (`<project>-<environment>`), so `docker compose -f <file>` needs no `-p`. */
  readonly name: string;
  /** The services, by name. */
  readonly services: Readonly<Record<string, ComposeDeployService>>;
  /** The named volumes (the database's data). */
  readonly volumes: Readonly<Record<string, Readonly<Record<string, never>>>>;
};
