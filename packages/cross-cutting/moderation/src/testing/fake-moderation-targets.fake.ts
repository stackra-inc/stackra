/**
 * Stackra file contract:
 * Purpose: `FakeModerationTargets`, a `ModerationTargets` for consumers' tests: items with their authors, and the
 *          visibility each was given, in order.
 * Boundary: test support only; never bound in production.
 * Runtime: isomorphic
 * Governing contract: ADR 0269 (tests import @stackra/testing); STA-3547.
 */
import { Driver } from "@stackra/container";

import type { ContentVisibility } from "#contracts/enums/content-visibility.enum";
import { ModerationTargets } from "#contracts/ports/moderation-targets.port";
import type { ContentRef } from "#contracts/types/content-ref.type";

/**
 * Items in a Map.
 *
 * @example
 * const targets = new FakeModerationTargets({ "photo:pho_1": "usr_author" });
 * expect(targets.changes).toEqual([{ key: "photo:pho_1", visibility: "hidden" }]);
 */
export class FakeModerationTargets extends Driver(ModerationTargets) {
  /** Each visibility change, in order. */
  readonly changes: { readonly key: string; readonly visibility: ContentVisibility }[] = [];

  /** Authors by `<kind>:<id>`. */
  private readonly authors: Map<string, string>;

  /**
   * @param authors - the items the host knows, as `<kind>:<id>` to the author's user id.
   */
  constructor(authors: Readonly<Record<string, string>> = {}) {
    super();
    this.authors = new Map(Object.entries(authors));
  }

  /** The author, or null for an unknown item. */
  async authorOf(target: ContentRef): Promise<string | null> {
    return this.authors.get(`${target.kind}:${target.id}`) ?? null;
  }

  /** Records the change. */
  async setVisibility(target: ContentRef, visibility: ContentVisibility): Promise<void> {
    this.changes.push({ key: `${target.kind}:${target.id}`, visibility });
  }
}
