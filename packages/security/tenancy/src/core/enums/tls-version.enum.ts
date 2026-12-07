/**
 * Stackra file contract:
 * Purpose: `TlsVersion`, the lowest TLS version a scope's custom hostname serves: `1.2` (the default) or `1.3`
 *          (STA-3549).
 * Boundary: an `Enum.of` value plus the type of the same name; the value of `CustomHostnamesConfig.minTlsVersion`,
 *           sent to Cloudflare as `ssl.settings.min_tls_version`. Configuration, never chosen in code.
 * Runtime: isomorphic
 * Governing contract: ADR 0276 (decision 4); ADR 0231 (codes); STA-3549.
 */
import { Enum } from "@stackra/contracts";

/** The TLS floors a custom hostname may have. */
export const TlsVersion = Enum.of({
  /** TLS 1.2 and above. */
  V1_2: "1.2",
  /** TLS 1.3 only. */
  V1_3: "1.3",
});

/** One of the codes above. */
export type TlsVersion = Enum.Value<typeof TlsVersion>;
