/**
 * Stackra file contract:
 * Purpose: `StoreMockFixtures`, the fixture data the store mock API serves while the store screenshots are captured
 *          (`assets/store/<app>/mock-api.json`, STA-3702): one answer per `METHOD /path` (`GET /v1/me`), with its
 *          status (200 by default) and its JSON body.
 * Boundary: type only; demo data, never a real account or a secret.
 * Runtime: node
 * Governing contract: STA-3702.
 */

/** The answers of the mock API, by `METHOD /path`. */
export type StoreMockFixtures = Readonly<
  Record<
    string,
    {
      /** The HTTP status; 200 by default. */
      readonly status?: number;
      /** The JSON body. */
      readonly body: unknown;
    }
  >
>;
