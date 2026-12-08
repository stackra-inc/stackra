/**
 * Stackra file contract:
 * Purpose: `fileFaults(groups, tracker)`, the production watch's alerts (STA-3695): one issue per fault, ever. A group
 *          whose signature an open issue already carries gets a comment with the new sighting; any other opens an
 *          issue. Run after `dedupeFaults`, so the same fault across variants is one group already.
 * Boundary: calls the tracker port only, one group at a time, in order.
 * Runtime: node
 * Governing contract: STA-3695.
 */
import type { FaultGroup } from "#e2e/prod-watch/fault-group.type";
import type { FaultTracker } from "#e2e/prod-watch/fault-tracker.type";

/**
 * Files `groups` through `tracker`.
 *
 * @param groups - the run's faults, one group per signature.
 * @param tracker - where alerts go.
 * @returns the issue ids created and the ones commented on.
 * @example
 * await fileFaults(dedupeFaults(faults), linearFaultTracker({ apiKey, teamId }));
 */
export async function fileFaults(
  groups: readonly FaultGroup[],
  tracker: FaultTracker,
): Promise<{ readonly created: string[]; readonly commented: string[] }> {
  const created: string[] = [];
  const commented: string[] = [];
  for (const group of groups) {
    const open = await tracker.findOpen(group.signature);
    if (open === undefined) created.push(await tracker.create(group));
    else {
      await tracker.comment(open, group);
      commented.push(open);
    }
  }
  return { created, commented };
}
