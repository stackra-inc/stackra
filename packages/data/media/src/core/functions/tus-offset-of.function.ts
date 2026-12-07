/**
 * Stackra file contract:
 * Purpose: `tusOffsetOf`, the `Upload-Offset` a tus server answered (to a `PATCH` or a `HEAD`): how many bytes of the
 *          upload it holds, which is where the `tus` uploader sends or resumes from.
 * Boundary: internal to this package (the `tus` uploader driver uses it). Reads the one header and nothing else; a
 *           missing value, or one that is not a whole number of at most 15 digits (so it stays an exact JS number), is
 *           `null`, which the driver treats as a refusal, never as offset 0.
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decision 2: tus uploads); tus 1.0.0 (`Upload-Offset`).
 */

/** The digits an offset may have: 15 keep every value below 2^53, so `Number` reads it exactly. */
const OFFSET = /^\d{1,15}$/;

/**
 * The `Upload-Offset` of `response` as a whole number of bytes.
 *
 * @returns null when the header is missing or malformed (signs, spaces, a fraction, or more than 15 digits).
 * @example
 * tusOffsetOf(new Response(null, { status: 204, headers: { "upload-offset": "8388608" } })); // 8388608
 */
export function tusOffsetOf(response: Response): number | null {
  const text = response.headers.get("upload-offset");
  return text !== null && OFFSET.test(text) ? Number(text) : null;
}
