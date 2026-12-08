/**
 * Stackra file contract:
 * Purpose: `rotateData(declared, ports, options)`, credential rotation of Figentra Data (ADR 0544 decision 9): rotates
 *          the chosen login kinds of every declared database (`runway data rotate`), one group at a time through
 *          `rotateDataLogin`. Retiring the replaced alternates afterwards is `retireData`'s.
 * Boundary: the password is generated inside the provisioner, which writes it blind through the vault. For `hd` only,
 *           the vault handed to the provisioner also keeps the password in memory for the one
 *           `HyperdriveConfigs.ensure` call that follows, and drops it afterwards: it is never returned, printed or
 *           logged. A running connection is never cut: the replaced alternate keeps its login until `retireData`
 *           finds its grace period over (`DATA_DEFAULTS.database.rotationGraceHours`).
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 3, 7, 9; proposed, STA-3616); ADR 0542 (decision 3); ADR 0173.
 */
import type { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { declaredSpecs } from "#core/functions/declared-specs.function";
import { rotateDataLogin } from "#core/functions/rotate-data-login.function";
import type { DataDeclaration } from "#core/types/data-declaration.type";
import type { DataPorts } from "#core/types/data-ports.type";
import type { LoginRotation } from "#core/types/login-rotation.type";

/**
 * Rotates `kinds` of every database `declared` places on its cluster (all login kinds when none are given), or of the
 * one `resource`.
 *
 * @example
 * const rotations = await rotateData(declared, ports, { kinds: ["app"] });
 */
export async function rotateData(
  declared: DataDeclaration,
  ports: Pick<DataPorts, "provisioner" | "vault" | "hyperdrive">,
  options: { readonly kinds?: readonly DataRoleKind[]; readonly resource?: string } = {},
): Promise<LoginRotation[]> {
  const done: LoginRotation[] = [];
  for (const specs of declaredSpecs(declared)) {
    if (options.resource !== undefined && specs.database.resource !== options.resource) continue;
    for (const login of specs.logins)
      if (
        options.kinds === undefined ||
        options.kinds.length === 0 ||
        options.kinds.includes(login.kind)
      )
        done.push(await rotateDataLogin(specs, login, ports));
  }
  return done;
}
