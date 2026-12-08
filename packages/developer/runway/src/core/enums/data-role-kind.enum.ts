/**
 * Stackra file contract:
 * Purpose: `DataRoleKind`, the six roles Runway creates in every Figentra Data database (ADR 0544 decision 6): the
 *          no-login owner of the schemas, the migrator that may `SET ROLE` to it, the runtime `app` role, the `hd`
 *          role Hyperdrive logs in as, the read-only `ro` role and the off-by-default `analytics` role.
 * Boundary: an `Enum.of` value plus the type of the same name. The live role name is `<db>_<kind>` (`dataRoleName`);
 *           what each kind may do is decided once, in `dataGrantStatements`, never per driver.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 6 and 9; proposed, STA-3616), ADR 0231 (Enum.of).
 */
import { Enum } from "@stackra/contracts";

/** One case per role kind. */
export const DataRoleKind = Enum.of({
  /** No login: owns the schemas and every object in them. */
  Owner: "owner",
  /** Login: runs migrations and seeds over the direct endpoint, `SET ROLE`s to the owner. */
  Migrator: "migrator",
  /** Login: the service at run time; reads and writes rows through default privileges. */
  App: "app",
  /** Login: Hyperdrive's origin user, with the app role's grants and its own connection limit. */
  Hd: "hd",
  /** Login: select only. */
  Ro: "ro",
  /** Login, off by default: select for reporting, with a longer statement timeout. */
  Analytics: "analytics",
});

/** One of the codes above. */
export type DataRoleKind = Enum.Value<typeof DataRoleKind>;
