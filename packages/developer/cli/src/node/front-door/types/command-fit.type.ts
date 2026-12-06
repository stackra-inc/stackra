/**
 * Stackra file contract:
 * Purpose: `CommandFit`, what a workspace must have for the root help page to list a command: a mobile app, web
 *          surfaces, a product (either), seed packs, or a Stackra package (a member is that package or depends on it).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (the front door); STA-2872 (the command list fits the workspace).
 */

/** What a workspace needs for the root help page to show a command. */
export type CommandFit = "mobile" | "surfaces" | "product" | "seed-packs" | `@stackra/${string}`;
