/**
 * Stackra file contract:
 * Purpose: who a request is once its bearer token matched: the token's name, role and namespace. The handler keys
 *          every R2 read and write by this namespace, never by the request's `teamId` or `slug` (STA-3969).
 * Boundary: a type only; resolve-identity.ts builds it.
 * Runtime: worker
 * Governing contract: ADR 0026 (amendment 2026-12-09: scoped tokens).
 */
import type { TurboCacheRole } from "./turbo-cache-role.interface";

/** The resolved caller. */
export interface TurboCacheIdentity {
  /** The token's label (`legacy` for the migration token). */
  readonly name: string;
  /** What it may do now. */
  readonly role: TurboCacheRole;
  /** The namespace its keys live in. */
  readonly namespace: string;
}
