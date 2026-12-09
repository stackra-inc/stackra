/**
 * Stackra file contract:
 * Purpose: `authDataAssurance(authData)`, the verified assurance a typed Encore call's auth data carries: the
 *          `assurance` field `CallAuthenticator` answers (`CallAuthData`), read back after Encore handed the auth
 *          data to the endpoint, so a typed endpoint's step-up check measures the same person a raw one does
 *          (STA-3978).
 * Boundary: pure. Reads only the host's verified auth data (`getAuthData()`), never a header or input. Encore may hand
 *           the time back as a `Date`, an ISO string or epoch milliseconds, so each is accepted; anything that is not
 *           a list of method strings, a valid time and a known `AssuranceLevel` is dropped, field by field, and auth
 *           data with no `assurance` object answers `undefined`, which every step-up refuses (fail closed).
 * Runtime: node
 * Governing contract: ADR 0406 (decision 1 and its amendment of 2026-12-09); ADR 0207 (decision 1).
 */
import type { CallAssurance } from "@stackra/actions/contracts";
import { AssuranceLevel, Enum } from "@stackra/contracts";

/**
 * The assurance in `authData`, or `undefined` when it carries none.
 *
 * @param authData - the host's verified auth data, as Encore handed it to the endpoint.
 * @example
 * const assurance = authDataAssurance(getAuthData()); // { amr: ["pwd", "otp"], authTime: Date, level: "aal2" }
 */
export function authDataAssurance(authData: unknown): CallAssurance | undefined {
  if (typeof authData !== "object" || authData === null) return undefined;
  const raw = (authData as { readonly assurance?: unknown }).assurance;
  if (typeof raw !== "object" || raw === null) return undefined;
  const fields = raw as Readonly<Record<string, unknown>>;
  const amr = Array.isArray(fields.amr)
    ? fields.amr.filter((method): method is string => typeof method === "string")
    : [];
  const level = Enum.values(AssuranceLevel).includes(fields.level as AssuranceLevel)
    ? (fields.level as AssuranceLevel)
    : undefined;
  return { amr, authTime: timeOf(fields.authTime), level };
}

/** A valid time from a `Date`, an ISO string or epoch milliseconds; `undefined` for anything else. */
function timeOf(value: unknown): Date | undefined {
  const time =
    value instanceof Date
      ? value
      : typeof value === "string" || typeof value === "number"
        ? new Date(value)
        : undefined;
  return time !== undefined && Number.isFinite(time.getTime()) ? time : undefined;
}
