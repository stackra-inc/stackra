/**
 * Stackra file contract:
 * Purpose: `generateSecret(spec, context)`, one value of a declared secret, made by the generator its `generate` format
 *          names in `SECRET_GENERATORS` (STA-3858).
 * Boundary: the value is answered to the caller only, which writes it to the vault and drops it; nothing here logs or
 *           keeps it. A spec copied from another product (`from`) has no generator, and asking for one is a bug.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); ADR 0173; STA-3858.
 */
import { SECRET_GENERATORS } from "#core/constants/secret-generators.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { SecretGeneratorContext } from "#core/types/secret-generator-context.type";
import type { VaultSecretSpec } from "#core/types/vault-secret-spec.type";

/**
 * Makes one value of `spec`.
 *
 * @throws RunwayUnresolvedError when `spec` names no generator (a copied secret) or one the registry lacks.
 * @example
 * const value = generateSecret(spec, context); // written straight to the vault, never printed
 */
export function generateSecret(spec: VaultSecretSpec, context: SecretGeneratorContext): string {
  const generator = spec.generate === undefined ? undefined : SECRET_GENERATORS[spec.generate];
  if (generator === undefined)
    throw new RunwayUnresolvedError(
      `${spec.name}: no generator for this secret (it is copied, not made)`,
    );
  return generator.generate(spec, context);
}
