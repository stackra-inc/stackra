/**
 * Stackra file contract:
 * Purpose: `isSystemActorSource(path)`, the files the `system-actor-fallback` check reads: shipped TypeScript source of
 *          the runtime packages (`packages/runtime/<name>/src`), outside tests, fixtures and the `testing` entry.
 * Boundary: pure. The `testing` entry is test support (a fake caller), not a runtime path, so it is not read.
 * Runtime: node
 * Governing contract: ADR 0495 (decision 2, amendment of 2026-12-09); STA-3981.
 */

/**
 * True for source the `system-actor-fallback` check reads.
 *
 * @param path - repository-relative.
 * @example
 * isSystemActorSource("packages/runtime/outbox/src/node/services/inbox.service.ts"); // true
 * isSystemActorSource("packages/runtime/outbox/src/node/services/__tests__/inbox.service.test.ts"); // false
 */
export function isSystemActorSource(path: string): boolean {
  return (
    /^packages\/runtime\/[^/]+\/src\/.+\.(?:ts|tsx|mts)$/.test(path) &&
    !/\/src\/testing\/|\/(?:__tests__|__fixtures__)\/|\.test\.tsx?$/.test(path)
  );
}
