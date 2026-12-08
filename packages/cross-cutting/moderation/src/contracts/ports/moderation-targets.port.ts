/**
 * Stackra file contract:
 * Purpose: the `ModerationTargets` port: the host's side of moderation: whether an item exists (and who wrote it), and
 *          setting its visibility when staff decide or the auto-hide threshold is reached.
 * Boundary: an abstract class that is its own token, implemented by the host for each kind it lets members report.
 *           `setVisibility` is idempotent. The package never reads or changes the item any other way.
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */
import { Port } from "@stackra/contracts";

import type { ContentVisibility } from "#contracts/enums/content-visibility.enum";
import type { ContentRef } from "#contracts/types/content-ref.type";

/**
 * The host's reportable items.
 *
 * @example
 * export class GalleryModerationTargetsDriver extends Driver(ModerationTargets) { ... }
 */
export abstract class ModerationTargets extends Port {
  /**
   * The author of `target`.
   *
   * @returns the author's user id, or null when the item does not exist (or the kind is not reportable).
   */
  abstract authorOf(target: ContentRef): Promise<string | null>;

  /** Gives `target` `visibility`. */
  abstract setVisibility(target: ContentRef, visibility: ContentVisibility): Promise<void>;
}
