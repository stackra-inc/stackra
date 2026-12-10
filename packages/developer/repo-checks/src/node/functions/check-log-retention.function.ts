/**
 * Stackra file contract:
 * Purpose: `checkLogRetention(path, text, allowed)`, the `log-retention` rule (ADR 0184 decision 5; amendment of 9 Dec
 *          2026, STA-3956): a runway file's `observability.logs` keeps logs searchable for at least `LOG_RETENTION.hotDays`
 *          days and archived for at least `LOG_RETENTION.coldMonths` months, or the file is a reviewed entry of
 *          `allowed` with its reason. A block left out takes infra-observability's defaults (30 and 13), which pass.
 * Boundary: pure: parses the YAML text it is given and returns findings, never throws. A file that does not parse, or
 *           has no `observability` block, has no finding here (the runway schema check reports a malformed file). An
 *           allowed file that meets the floor is reported too, so the allow-list only shrinks (a ratchet).
 * Runtime: node
 * Governing contract: ADR 0184 (decision 5; amendment of 9 Dec 2026, STA-3956).
 */
import { parse } from "yaml";

import { LOG_RETENTION } from "#node/constants/log-retention.constant";

/** A whole number read from `value`, or `fallback` when it is not one. */
const whole = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isInteger(value) ? value : fallback;

/**
 * The log-retention findings of one runway file.
 *
 * @param path - repository-relative, used in the findings and as the allow-list key.
 * @param text - the file's contents.
 * @param allowed - the reviewed paths that may keep less, to their reason.
 * @example
 * checkLogRetention("runway.yaml", "observability:\n  logs:\n    coldMonths: 0\n", {}); // one finding
 */
export function checkLogRetention(
  path: string,
  text: string,
  allowed: Readonly<Record<string, string>> = {},
): string[] {
  let document: unknown;
  try {
    document = parse(text);
  } catch {
    return [];
  }
  const observability = (document as { observability?: unknown } | null)?.observability;
  if (typeof observability !== "object" || observability === null) return [];
  const logs = (observability as { logs?: { hotDays?: unknown; coldMonths?: unknown } }).logs;
  const hotDays = whole(logs?.hotDays, LOG_RETENTION.hotDays);
  const coldMonths = whole(logs?.coldMonths, LOG_RETENTION.coldMonths);
  const short = [
    ...(hotDays < LOG_RETENTION.hotDays
      ? [`observability.logs.hotDays is ${hotDays}, below ${LOG_RETENTION.hotDays} days`]
      : []),
    ...(coldMonths < LOG_RETENTION.coldMonths
      ? [`observability.logs.coldMonths is ${coldMonths}, below ${LOG_RETENTION.coldMonths} months`]
      : []),
  ];
  if (allowed[path] !== undefined)
    return short.length === 0
      ? [`${path}: meets ADR 0184's log retention now; drop it from LOG_RETENTION_ALLOWED`]
      : [];
  return short.map(
    (gap) =>
      `${path}: ${gap} (ADR 0184 decision 5: 30 days searchable, 13 months archived); raise it, or add the file to ` +
      "LOG_RETENTION_ALLOWED with the reason and its follow-up",
  );
}
