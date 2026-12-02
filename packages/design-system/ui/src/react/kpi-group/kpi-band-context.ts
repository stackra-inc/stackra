/**
 * Stackra file contract:
 * Purpose: the React context a `KpiGroup` fills, so a `Stat` or `Kpi` in a band knows it is one tile of a row.
 * Boundary: the context object only; true inside a band, false anywhere else.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0307 (decision 18: the Band place); STA-3065.
 */
import { createContext } from "react";

/** True inside a `KpiGroup`. */
export const KpiBandContext = createContext(false);
