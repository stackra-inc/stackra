/**
 * Stackra file contract:
 * Purpose: `isRuntimeSource(filename)`, whether a file is runtime source that the error rules (`no-raw-throw`,
 *          `no-silent-catch`) hold to ADR 0232: shipped code, not a test, a fixture, a story, a repository tool, a
 *          build script, a tool config or generated output.
 * Boundary: pure; reads the path only. Exempt: tests (`__tests__/`, `*.test.*`, `*.spec.*`, `*.test-d.ts`, `e2e/`),
 *           fixtures (`fixtures/`, `__fixtures__/`, `__golden__/`), stories (`*.stories.*`), tooling (`tools/`,
 *           `scripts/`, `.agents/`, `.claude/`, `.github/`, `.opencode/`), tool configs (`*.config.*`) and generated
 *           code (`.stackra/`, `generated/`, `*.generated.*`, `*.gen.*`). Gen's emitted code is checked by gen's own
 *           test over its golden output instead (STA-3950).
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (decision 3 and its 2026-12-09 enforcement amendment); STA-3950.
 */

/** The path shapes that are not runtime source. */
const EXEMPT: readonly RegExp[] = [
  /(?:^|[\\/])(?:__tests__|e2e|fixtures|__fixtures__|__golden__)[\\/]/,
  /\.(?:test|spec|stories)\.[cm]?[jt]sx?$/,
  /\.test-d\.ts$/,
  /(?:^|[\\/])(?:tools|scripts|\.agents|\.claude|\.github|\.opencode)[\\/]/,
  /\.config\.[cm]?[jt]sx?$/,
  /(?:^|[\\/])(?:\.stackra|generated)[\\/]/,
  /\.(?:generated|gen)\.[cm]?[jt]sx?$/,
];

/**
 * Whether `filename` is runtime source.
 *
 * @param filename - the linted file's path, as oxlint passes it.
 * @returns false for tests, fixtures, stories, tooling, tool configs and generated code.
 * @example
 * ```ts
 * isRuntimeSource("packages/runtime/queue/src/core/services/queue.service.ts"); // true
 * isRuntimeSource("packages/runtime/queue/src/core/services/__tests__/queue.service.test.ts"); // false
 * ```
 */
export function isRuntimeSource(filename: string): boolean {
  return !EXEMPT.some((pattern) => pattern.test(filename));
}
