/**
 * Stackra file contract:
 * Purpose: the type declaration of `global.css`, so the entry's side-effect import (`import "./styles/global.css"` in
 *          src/main.ts) resolves for TypeScript. The package's root export is src/main.ts (Expo reads `main`; publint
 *          wants `exports["."]` to match it), and the release gate's arethetypeswrong check follows every import of
 *          an exported entry under Node 16 ESM and bundler resolution; without this file it reports the stylesheet as
 *          an internal resolution error and the release stops (STA-4057).
 * Boundary: types only, and deliberately empty: the stylesheet has no bindings (Metro and Uniwind load it for its
 *           side effect), so a side-effect import needs only a file to resolve to, not a declaration.
 * Runtime: react-native
 * Governing contract: ADR 0177 (PK4 release checks: publint, attw); ADR 0439 (decision 1).
 */
