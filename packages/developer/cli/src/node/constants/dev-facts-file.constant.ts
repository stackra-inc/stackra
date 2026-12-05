/**
 * Stackra file contract:
 * Purpose: `DEV_FACTS_FILE`, where `stackra dev` writes the resolved dev facts, relative to the workspace root:
 *          `.stackra/dev/ports.json`. The CLI's readers (the service runtime's gateway port in `resolveTool`, the dev
 *          database address in `factsDatabaseUrl`) find it there.
 * Boundary: a path only. `@stackra/runway` keeps the same path as its internal `DEV_FACTS_PATH`, which its entries do
 *           not export; the file itself is the contract (ADR 0296), so the two spellings must stay equal.
 * Runtime: node
 * Governing contract: ADR 0296 (decision 1: the dev facts); STA-3299.
 */
import { join } from "node:path";

/** The dev facts file, relative to the workspace root. */
export const DEV_FACTS_FILE = join(".stackra", "dev", "ports.json");
