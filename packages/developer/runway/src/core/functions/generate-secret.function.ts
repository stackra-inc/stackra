/**
 * Stackra file contract:
 * Purpose: `generateSecret(spec, context)`, one value of a declared secret, made by the generator its `generate` format
 *          names in `SECRET_GENERATORS` (STA-3858).
 * Boundary: the value is answered to the caller only, which writes it to the vault and drops it; nothing here logs or
 *           keeps it. A spec copied from another product (`from`) has no generator, and asking for one is a bug.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendments of 2026-12-09); ADR 0173; STA-3858; STA-4008.
 */
import { SECRET_GENERATORS } from "#core/constants/secret-generators.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { GeneratedSecret } from "#core/types/generated-secret.type";
import type { SecretGeneratorContext } from "#core/types/secret-generator-context.type";
import type { VaultSecretSpec } from "#core/types/vault-secret-spec.type";

/**
 * Makes one value of `spec`, and for a key pair its public half. A generator that answers a plain string is wrapped,
 * so every caller reads one shape.
 *
 * @throws RunwayUnresolvedError when `spec` names no generator (a copied secret) or one the registry lacks.
 * @example
 * const { value } = await generateSecret(spec, context); // written straight to the vault, never printed
 */
export async function generateSecret(
  spec: VaultSecretSpec,
  context: SecretGeneratorContext,
): Promise<GeneratedSecret> {
  const generator = spec.generate === undefined ? undefined : SECRET_GENERATORS[spec.generate];
  if (generator === undefined)
    throw new RunwayUnresolvedError(
      `${spec.name}: no generator for this secret (it is copied, not made)`,
    );
  const made = await generator.generate(spec, context);
  return typeof made === "string" ? { value: made } : made;
}
