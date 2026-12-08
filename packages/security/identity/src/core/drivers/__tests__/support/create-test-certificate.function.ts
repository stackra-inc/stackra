/**
 * Stackra file contract:
 * Purpose: `createTestCertificate`, a made-up X.509 certificate (DER) for the App Attest tests: a named subject and
 *          issuer, a validity window, the subject's EC public key, optionally a CA flag and Apple's nonce extension,
 *          signed with ECDSA by the issuer's key. Keys are made per test run with Web Crypto; nothing is Apple's.
 * Boundary: test support only; never shipped. Its tiny DER writer covers what these certificates use.
 * Runtime: node
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

/** One DER element with `tag` around `parts`. */
function der(tag: number, ...parts: Uint8Array[]): Uint8Array {
  const length = parts.reduce((total, part) => total + part.length, 0);
  const header =
    length < 0x80
      ? [tag, length]
      : length < 256
        ? [tag, 0x81, length]
        : [tag, 0x82, length >> 8, length & 0xff];
  const out = new Uint8Array(header.length + length);
  out.set(header);
  let offset = header.length;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** An OBJECT IDENTIFIER from its dotted form. */
function oid(dotted: string): Uint8Array {
  const [first = 0, second = 0, ...rest] = dotted.split(".").map(Number);
  const bytes: number[] = [first * 40 + second];
  for (const arc of rest) {
    const chunk: number[] = [arc & 0x7f];
    let value = Math.floor(arc / 128);
    while (value > 0) {
      chunk.unshift((value & 0x7f) | 0x80);
      value = Math.floor(value / 128);
    }
    bytes.push(...chunk);
  }
  return der(0x06, Uint8Array.from(bytes));
}

/** An unsigned INTEGER from big-endian bytes. */
function integer(bytes: Uint8Array): Uint8Array {
  let digits = bytes;
  while (digits.length > 1 && digits[0] === 0 && ((digits[1] ?? 0) & 0x80) === 0) {
    digits = digits.subarray(1);
  }
  return der(0x02, ((digits[0] ?? 0) & 0x80) !== 0 ? Uint8Array.of(0, ...digits) : digits);
}

/** A name with one common name. */
function name(commonName: string): Uint8Array {
  return der(
    0x30,
    der(0x31, der(0x30, oid("2.5.4.3"), der(0x0c, new TextEncoder().encode(commonName)))),
  );
}

/** A UTCTime. */
function utcTime(moment: Date): Uint8Array {
  const text = moment
    .toISOString()
    .replaceAll(/[-:T]/g, "")
    .replace(/\.\d{3}Z$/, "Z")
    .slice(2);
  return der(0x17, new TextEncoder().encode(text));
}

/** A raw `r || s` ECDSA signature as DER. */
function signatureToDer(raw: Uint8Array): Uint8Array {
  const half = raw.length / 2;
  return der(0x30, integer(raw.subarray(0, half)), integer(raw.subarray(half)));
}

/** A made-up certificate signed by `issuerKey`. */
export async function createTestCertificate(options: {
  readonly subject: string;
  readonly issuer: string;
  readonly publicKey: CryptoKey;
  readonly issuerKey: CryptoKey;
  readonly issuerCurve: "P-256" | "P-384";
  readonly isCa: boolean;
  readonly notBefore: Date;
  readonly notAfter: Date;
  readonly nonce?: Uint8Array;
}): Promise<Uint8Array> {
  const hash = options.issuerCurve === "P-384" ? "SHA-384" : "SHA-256";
  const algorithm = der(
    0x30,
    oid(hash === "SHA-384" ? "1.2.840.10045.4.3.3" : "1.2.840.10045.4.3.2"),
  );
  const extensions: Uint8Array[] = [];
  if (options.isCa) {
    extensions.push(
      der(
        0x30,
        oid("2.5.29.19"),
        der(0x01, Uint8Array.of(0xff)),
        der(0x04, der(0x30, der(0x01, Uint8Array.of(0xff)))),
      ),
    );
  }
  if (options.nonce !== undefined) {
    extensions.push(
      der(
        0x30,
        oid("1.2.840.113635.100.8.2"),
        der(0x04, der(0x30, der(0xa1, der(0x04, options.nonce)))),
      ),
    );
  }
  const spki = new Uint8Array(
    (await crypto.subtle.exportKey("spki", options.publicKey)) as ArrayBuffer,
  );
  const tbs = der(
    0x30,
    der(0xa0, integer(Uint8Array.of(2))),
    integer(crypto.getRandomValues(new Uint8Array(8))),
    algorithm,
    name(options.issuer),
    der(0x30, utcTime(options.notBefore), utcTime(options.notAfter)),
    name(options.subject),
    spki,
    ...(extensions.length === 0 ? [] : [der(0xa3, der(0x30, ...extensions))]),
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign({ name: "ECDSA", hash }, options.issuerKey, new Uint8Array(tbs)),
  );
  return der(0x30, tbs, algorithm, der(0x03, Uint8Array.of(0), signatureToDer(signature)));
}
