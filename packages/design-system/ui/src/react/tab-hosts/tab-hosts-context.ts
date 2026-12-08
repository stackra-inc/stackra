/**
 * Stackra file contract:
 * Purpose: `TabHostsContext`, the nearest `TabHosts` as the strips under it read it: null outside one, where a strip
 *          is on its own and its tabs cannot leave it.
 * Boundary: internal to the web entry: `TabHosts` provides it and `EditorTabs` reads it; no entry exports it.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3811.
 */
import { createContext } from "react";

import type { TabHostsApi } from "#react/tab-hosts/tab-hosts-api.type";

/** The nearest tab hosts, or null. */
export const TabHostsContext = createContext<TabHostsApi | null>(null);
