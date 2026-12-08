/**
 * Stackra file contract:
 * Purpose: `rotateDataLogin`, rotates one login role group of a Figentra Data database: a new password on its inactive
 *          alternate, written to the vault, and for the `hd` role the Hyperdrive configuration updated to the new
 *          alternate (ADR 0544 decisions 3, 7, 9).
 * Boundary: the password stays inside the provisioner and, for `hd` only, in memory for the one Hyperdrive call; it is
 *           never returned, printed or logged.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 3, 7, 9; proposed, STA-3616); ADR 0542 (decision 3); ADR 0173.
 */
import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { dataSecretNames } from "#core/functions/data-secret-names.function";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { DataPorts } from "#core/types/data-ports.type";
import type { DataSpecs } from "#core/types/data-specs.type";
import type { LoginRotation } from "#core/types/login-rotation.type";
import type { DataRoleRef } from "#core/types/data-role-ref.type";

/**
 * Rotates `login` of `specs`.
 *
 * @throws RunwayUnresolvedError when the `hd` role rotates for a database with Hyperdrive and no Hyperdrive driver is
 *         given, or the provisioner wrote no password for it.
 * @example
 * const { rotation } = await rotateDataLogin(specs, specs.logins[0], ports);
 * rotation.names; // ["MAIN_DB_APP_USER", "MAIN_DB_APP_PASSWORD", "MAIN_DB_APP_URL", "DATABASE_URL"]
 */
export async function rotateDataLogin(
  specs: DataSpecs,
  login: DataRoleRef,
  ports: Pick<DataPorts, "provisioner" | "vault" | "hyperdrive">,
): Promise<LoginRotation> {
  const feedsHyperdrive = login.kind === DataRoleKind.Hd && specs.hyperdrive !== undefined;
  if (!feedsHyperdrive) {
    const rotation = await ports.provisioner.rotateCredentials(login, specs.vault, ports.vault);
    return { rotation };
  }
  if (ports.hyperdrive === undefined)
    throw new RunwayUnresolvedError(
      `${login.role}: rotating the Hyperdrive role needs the Hyperdrive driver (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID)`,
    );
  // The `hd` password goes to the vault as for any role, and is kept in memory for Hyperdrive only.
  const wanted = dataSecretNames(specs.database.resource, DataRoleKind.Hd).password;
  let password: string | undefined;
  const vault = {
    write: async (path: string, name: string, value: string): Promise<void> => {
      if (name === wanted) password = value;
      await ports.vault.write(path, name, value);
    },
  } as VaultWriter;
  const rotation = await ports.provisioner.rotateCredentials(login, specs.vault, vault);
  if (password === undefined)
    throw new RunwayUnresolvedError(
      `${login.role}: the provisioner wrote no ${wanted}; Hyperdrive was not updated`,
    );
  const spec = {
    ...(specs.hyperdrive as NonNullable<DataSpecs["hyperdrive"]>),
    user: `${login.role}_${rotation.active}`,
  };
  // The password goes out of scope here; it was never returned, printed or logged.
  const hyperdrive = await ports.hyperdrive.ensure(spec, password);
  return { rotation, hyperdrive };
}
