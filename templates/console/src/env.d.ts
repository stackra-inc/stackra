/**
 * Stackra file contract:
 * Purpose: Vite's client types for the shell's sources: `import.meta.env` and the CSS and asset imports.
 * Boundary: types only; the tsconfig preset is `decorators-react`, which does not name them.
 * Runtime: browser
 * Governing contract: ADR 0295 (decision 5).
 */
/// <reference types="vite/client" />
