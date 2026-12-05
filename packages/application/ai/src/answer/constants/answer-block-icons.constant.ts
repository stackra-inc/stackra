/**
 * Stackra file contract:
 * Purpose: `ANSWER_BLOCK_ICONS`, the icon of each catalogue v1 block, by block (Lucide names).
 * Boundary: data only: the names the blocks' `Block({ icon })` read, held here until gen emits the `Icons` constants
 *           (ADR 0322), because an icon position takes a constant, never a literal (owner decision R-56). Typed as
 *           strings so the `./answer` entry needs no `@stackra/icons` dependency; each name is checked against the
 *           Lucide list when the renderers draw it (phase 2).
 * Runtime: isomorphic
 * Governing contract: owner decision R-56; ADR 0322 (decision 3); ADR 0538 (decision 21).
 */

/** Each catalogue block's icon. */
export const ANSWER_BLOCK_ICONS = Object.freeze({
  kpi: "gauge",
  kpiGroup: "layout-grid",
  chart: "chart-column",
  table: "table",
  recordList: "list",
  properties: "list-tree",
  timeline: "clock",
  steps: "list-checks",
  alert: "triangle-alert",
  form: "file-pen",
  actions: "mouse-pointer-click",
  suggestions: "sparkles",
  draft: "pencil-line",
  code: "code",
  diff: "git-compare",
  artifact: "paperclip",
  widgetRef: "layout-dashboard",
  guide: "compass",
  noSource: "info",
} as const);
