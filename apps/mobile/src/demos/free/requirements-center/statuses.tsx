/**
 * Stackra file contract:
 * Purpose: the "statuses" demo of the native RequirementStatusChip: the four requirement states, each an icon and a
 *          word.
 * Boundary: a demo with no props, @stackra/ui only; the same file is the preview and the code shown.
 * Runtime: react-native
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0310 (decision 6); STA-3735;
 *          WCAG 2.2 SC 1.4.1.
 */
import { Cluster, RequirementStatusChip } from "@stackra/ui/native";

/** RequirementStatusChip: Requirement states. */
export default function Statuses() {
  return (
    <Cluster gap="sm">
      <RequirementStatusChip status="not_started" />
      <RequirementStatusChip status="in_progress" />
      <RequirementStatusChip status="waiting_on_store" />
      <RequirementStatusChip status="done" />
    </Cluster>
  );
}
