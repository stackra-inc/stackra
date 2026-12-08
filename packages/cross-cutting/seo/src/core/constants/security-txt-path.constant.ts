/**
 * Stackra file contract:
 * Purpose: `SECURITY_TXT_PATH`, the path RFC 9116 section 3 puts a site's security contact file at.
 * Boundary: a constant only; `securityTxtResponse` answers it, and a member's route table may name it.
 * Runtime: isomorphic
 * Governing contract: RFC 9116 (section 3); ADR 0301.
 */

/** Where `security.txt` is served: the well-known path, never the legacy top-level one. */
export const SECURITY_TXT_PATH = "/.well-known/security.txt";
