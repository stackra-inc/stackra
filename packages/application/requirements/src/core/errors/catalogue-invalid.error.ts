/**
 * Stackra file contract:
 * Purpose: `CatalogueInvalidError`, the failure when a catalogue pack, a market overlay or the settings applied to them
 *          give an invalid catalogue (a missing Arabic text, an unknown dependency, a dependency cycle).
 * Boundary: an internal error (500): a configuration fault for the platform, never the member's. It carries the
 *           problems as short sentences with their paths.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("requirements are configuration").
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Fails loudly, so a broken pack never shows a member a half catalogue.
 *
 * @example
 * throw CatalogueInvalidError.create({ problems: ["requirements.3.title: A catalogue text needs both `en` and `ar`"] });
 */
export class CatalogueInvalidError extends Refusal({
  kind: ErrorKind.Internal,
  retryable: false,
}) {
  /** What is wrong, one line each. */
  problems!: string[];
}
