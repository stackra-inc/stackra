# @stackra/ledger

## 0.39.0

### Patch Changes

- @stackra/money@0.39.0
  - @stackra/database@0.39.0
  - @stackra/model@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/locking@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/money@0.38.0
  - @stackra/database@0.38.0
  - @stackra/model@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/locking@0.38.0

## 0.37.1

### Patch Changes

- @stackra/money@0.37.1
  - @stackra/database@0.37.1
  - @stackra/model@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/locking@0.37.1

## 0.37.0

### Patch Changes

- Updated dependencies [4c69ecf]
- Updated dependencies [efa4706]
- Updated dependencies [6aa3de5]
- Updated dependencies [a758c17]
- Updated dependencies [0b28e1c]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [e8c0bf2]
- Updated dependencies [59bd64d]
- Updated dependencies [f30737a]
  - @stackra/contracts@0.37.0
  - @stackra/container@0.37.0
  - @stackra/database@0.37.0
  - @stackra/locking@0.37.0
  - @stackra/money@0.37.0
  - @stackra/model@0.37.0
  - @stackra/errors@0.37.0

## 0.36.1

### Patch Changes

- @stackra/money@0.36.1
  - @stackra/database@0.36.1
  - @stackra/model@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/locking@0.36.1

## 0.36.0

### Patch Changes

- @stackra/database@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/locking@0.36.0
  - @stackra/money@0.36.0
  - @stackra/model@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [9648943]
- Updated dependencies [f697ee7]
- Updated dependencies [18a1acf]
- Updated dependencies [9648943]
- Updated dependencies [31613c2]
- Updated dependencies [b2e95b4]
- Updated dependencies [4f170a1]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [a7de8d2]
  - @stackra/database@0.35.0
  - @stackra/locking@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/model@0.35.0
  - @stackra/container@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/money@0.35.0

## 0.34.0

### Patch Changes

- b4489f5: `Journal` checks a balance floor exactly. `append` and `post` added the balance and the debit, or the account's net, as
  JavaScript numbers, and `reverseWhere` kept its running balance as one, so beside amounts near
  `Number.MAX_SAFE_INTEGER` a debit could cross a floor by a unit and a reversal could be cut short. These sums are now
  BigInt. A floored write now throws a `RangeError` and writes nothing when its floor is not a safe integer, or when the
  balance it is checked against is beyond the safe-integer range, where a `number` may already have rounded it; a write
  with `floor: null` is unaffected.
- 5799252: `Journal.post` sums a posting's lines exactly. It summed them as JavaScript numbers, which round once a partial sum
  passes 2^53, so a posting beside an amount near `Number.MAX_SAFE_INTEGER` could be written while off by a unit, or
  refused while balanced. The lines are now summed in BigInt; `UnbalancedPostingError.total` still reports the sum as a
  number.
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [b30777a]
- Updated dependencies [bea5ceb]
- Updated dependencies [14b5c87]
- Updated dependencies [1b022c7]
- Updated dependencies [77c2cd9]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [72b14d3]
- Updated dependencies [fa7235b]
- Updated dependencies [8a465a8]
- Updated dependencies [9704a3b]
- Updated dependencies [e4c3068]
- Updated dependencies [7b5bc58]
- Updated dependencies [3c789d1]
- Updated dependencies [a47d56a]
- Updated dependencies [3b2742a]
- Updated dependencies [fd33bf4]
  - @stackra/database@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/model@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/container@0.34.0
  - @stackra/locking@0.34.0
  - @stackra/money@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [e885a38]
- Updated dependencies [bf2c6ea]
- Updated dependencies [e885a38]
  - @stackra/database@0.33.1
  - @stackra/contracts@0.33.1
  - @stackra/locking@0.33.1
  - @stackra/money@0.33.1
  - @stackra/model@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [93d63bb]
- Updated dependencies [246594d]
- Updated dependencies [93d63bb]
  - @stackra/contracts@0.33.0
  - @stackra/model@0.33.0
  - @stackra/database@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/locking@0.33.0
  - @stackra/money@0.33.0
  - @stackra/container@0.33.0

## 0.32.0

### Patch Changes

- @stackra/database@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/locking@0.32.0
  - @stackra/money@0.32.0
  - @stackra/model@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [6473cf1]
  - @stackra/database@0.31.0
  - @stackra/locking@0.31.0
  - @stackra/money@0.31.0
  - @stackra/model@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0394e56]
- Updated dependencies [d8d78f0]
- Updated dependencies [7b5a381]
- Updated dependencies [0394e56]
- Updated dependencies [8c17109]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [a3a3190]
- Updated dependencies [15dba8d]
  - @stackra/contracts@0.30.0
  - @stackra/database@0.30.0
  - @stackra/errors@0.30.0
  - @stackra/container@0.30.0
  - @stackra/money@0.30.0
  - @stackra/model@0.30.0
  - @stackra/locking@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
- Updated dependencies [09b2c41]
- Updated dependencies [11a19a7]
  - @stackra/container@0.29.0
  - @stackra/database@0.29.0
  - @stackra/money@0.29.0
  - @stackra/model@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/locking@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/database@0.28.0
  - @stackra/locking@0.28.0
  - @stackra/money@0.28.0
  - @stackra/model@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0

## 0.27.0

### Patch Changes

- Updated dependencies [4a4d817]
  - @stackra/database@0.27.0
  - @stackra/locking@0.27.0
  - @stackra/money@0.27.0
  - @stackra/model@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0

## 0.26.0

### Patch Changes

- Updated dependencies [93e358e]
- Updated dependencies [a9f21b6]
  - @stackra/database@0.26.0
  - @stackra/locking@0.26.0
  - @stackra/money@0.26.0
  - @stackra/model@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0

## 0.25.0

### Patch Changes

- Updated dependencies [1d7bbc1]
- Updated dependencies [dc9da69]
- Updated dependencies [8f8ddcf]
- Updated dependencies [3942ab1]
  - @stackra/database@0.25.0
  - @stackra/locking@0.25.0
  - @stackra/money@0.25.0
  - @stackra/model@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0

## 0.24.0

### Patch Changes

- Updated dependencies [2df7162]
  - @stackra/database@0.24.0
  - @stackra/locking@0.24.0
  - @stackra/money@0.24.0
  - @stackra/model@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [12f4836]
- Updated dependencies [82238da]
- Updated dependencies [6edeee4]
- Updated dependencies [a2c8821]
  - @stackra/database@0.23.0
  - @stackra/locking@0.23.0
  - @stackra/money@0.23.0
  - @stackra/model@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0

## 0.22.0

### Patch Changes

- Updated dependencies [b394912]
  - @stackra/database@0.22.0
  - @stackra/locking@0.22.0
  - @stackra/model@0.22.0
  - @stackra/money@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/errors@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/model@0.21.0
  - @stackra/database@0.21.0
  - @stackra/money@0.21.0
  - @stackra/container@0.21.0
  - @stackra/errors@0.21.0
  - @stackra/locking@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [80d121b]
- Updated dependencies [a7b7e58]
- Updated dependencies [19a9222]
  - @stackra/database@0.20.0
  - @stackra/container@0.20.0
  - @stackra/locking@0.20.0
  - @stackra/money@0.20.0
  - @stackra/model@0.20.0
  - @stackra/errors@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [b59aa22]
- Updated dependencies [bac874e]
- Updated dependencies [12f25aa]
- Updated dependencies [e5f5432]
- Updated dependencies [40fda23]
- Updated dependencies [dd9427a]
- Updated dependencies [4a23af8]
- Updated dependencies [fc845f4]
- Updated dependencies [d2b3d22]
  - @stackra/contracts@0.19.0
  - @stackra/database@0.19.0
  - @stackra/money@0.19.0
  - @stackra/model@0.19.0
  - @stackra/container@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/locking@0.19.0

## 0.18.1

### Patch Changes

- @stackra/money@0.18.1
  - @stackra/database@0.18.1
  - @stackra/model@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/locking@0.18.1

## 0.18.0

### Patch Changes

- @stackra/money@0.18.0
  - @stackra/database@0.18.0
  - @stackra/model@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/locking@0.18.0

## 0.17.2

### Patch Changes

- @stackra/money@0.17.2
  - @stackra/database@0.17.2
  - @stackra/model@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/locking@0.17.2

## 0.17.1

### Patch Changes

- @stackra/money@0.17.1
  - @stackra/database@0.17.1
  - @stackra/model@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/locking@0.17.1

## 0.17.0

### Patch Changes

- @stackra/money@0.17.0
  - @stackra/database@0.17.0
  - @stackra/model@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/locking@0.17.0

## 0.16.0

### Patch Changes

- @stackra/database@0.16.0
  - @stackra/model@0.16.0
  - @stackra/errors@0.16.0
  - @stackra/locking@0.16.0
  - @stackra/money@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/money@0.15.0
  - @stackra/database@0.15.0
  - @stackra/model@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/locking@0.15.0

## 0.14.4

### Patch Changes

- @stackra/money@0.14.4
  - @stackra/database@0.14.4
  - @stackra/model@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/locking@0.14.4

## 0.14.3

### Patch Changes

- @stackra/money@0.14.3
  - @stackra/database@0.14.3
  - @stackra/model@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/locking@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/money@0.14.2
  - @stackra/database@0.14.2
  - @stackra/model@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/locking@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/money@0.14.1
  - @stackra/database@0.14.1
  - @stackra/model@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/locking@0.14.1

## 0.14.0

### Patch Changes

- @stackra/money@0.14.0
  - @stackra/database@0.14.0
  - @stackra/model@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/locking@0.14.0

## 0.13.0

### Patch Changes

- @stackra/money@0.13.0
  - @stackra/database@0.13.0
  - @stackra/model@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/locking@0.13.0

## 0.12.0

### Patch Changes

- @stackra/money@0.12.0
  - @stackra/database@0.12.0
  - @stackra/model@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/locking@0.12.0

## 0.11.1

### Patch Changes

- @stackra/money@0.11.1
  - @stackra/database@0.11.1
  - @stackra/model@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/locking@0.11.1

## 0.11.0

### Patch Changes

- @stackra/money@0.11.0
  - @stackra/database@0.11.0
  - @stackra/model@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/locking@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
- Updated dependencies [aea9b1d]
  - @stackra/contracts@0.10.0
  - @stackra/database@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/locking@0.10.0
  - @stackra/money@0.10.0
  - @stackra/model@0.10.0
  - @stackra/container@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [2e43c48]
- Updated dependencies [b174a17]
- Updated dependencies [f9c825d]
  - @stackra/contracts@0.9.0
  - @stackra/model@0.9.0
  - @stackra/container@0.9.0
  - @stackra/database@0.9.0
  - @stackra/errors@0.9.0
  - @stackra/locking@0.9.0
  - @stackra/money@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [928dcc0]
- Updated dependencies [7dd35b3]
  - @stackra/database@0.8.0
  - @stackra/container@0.8.0
  - @stackra/locking@0.8.0
  - @stackra/money@0.8.0
  - @stackra/model@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/money@0.7.1
  - @stackra/database@0.7.1
  - @stackra/model@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/locking@0.7.1

## 0.7.0

### Patch Changes

- @stackra/money@0.7.0
  - @stackra/database@0.7.0
  - @stackra/model@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/locking@0.7.0

## 0.6.1

### Patch Changes

- @stackra/money@0.6.1
  - @stackra/database@0.6.1
  - @stackra/model@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/locking@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [fb29d41]
  - @stackra/database@0.6.0
  - @stackra/locking@0.6.0
  - @stackra/money@0.6.0
  - @stackra/model@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [4fa949b]
  - @stackra/database@0.5.1
  - @stackra/locking@0.5.1
  - @stackra/money@0.5.1
  - @stackra/model@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1

## 0.5.0

### Patch Changes

- @stackra/money@0.5.0
  - @stackra/database@0.5.0
  - @stackra/model@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/locking@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [9c8d108]
- Updated dependencies [c9cf778]
- Updated dependencies [1856ee0]
- Updated dependencies [ca7d004]
- Updated dependencies [eccdaf0]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [4f3f1ed]
- Updated dependencies [e070131]
- Updated dependencies [d675b4d]
- Updated dependencies [3df2c07]
- Updated dependencies [2d6bb63]
- Updated dependencies [7dc74f6]
- Updated dependencies [d9bf3c2]
- Updated dependencies [90f55b1]
- Updated dependencies [1c22c33]
- Updated dependencies [688cf0c]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
- Updated dependencies [2bbc0e8]
  - @stackra/contracts@0.4.0
  - @stackra/database@0.4.0
  - @stackra/container@0.4.0
  - @stackra/model@0.4.0
  - @stackra/errors@0.4.0
  - @stackra/locking@0.4.0
  - @stackra/money@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [c4443b5]
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [23e556c]
- Updated dependencies [be75ede]
  - @stackra/database@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/errors@0.3.0
  - @stackra/locking@0.3.0
  - @stackra/model@0.3.0
  - @stackra/money@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [cfdcdf8]
- Updated dependencies [2d5a888]
- Updated dependencies [1a9259b]
- Updated dependencies [9085c41]
  - @stackra/database@0.2.0
  - @stackra/errors@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/locking@0.2.0
  - @stackra/money@0.2.0
  - @stackra/model@0.2.0
  - @stackra/container@0.2.0

## 0.1.0

### Minor Changes

- dddbbcd: `Journal` writes extra typed model fields beside its own five: `@Journaled({ extra: ["locationId", "lotId"] })` lists
  them, `JournalEntry.extra` fills them (typed by the model), `find`, `lines` and `reverseWhere` read them back, and a
  reversal keeps its original's. An unlisted extra key is a `TypeError` before any write (STA-918).
- 975a6c1: Add the `./node` entry: the database-bound `Journal` service and the `journalOf` token move there, so `.` keeps only
  `Journaled`, `UnbalancedPostingError` and the types and loads in any runtime. Import `Journal` from
  `@stackra/ledger/node`. Add the `currency` field to the `@Journaled` facet: a posting's lines share one ISO 4217
  currency (else `UnbalancedPostingError`, which now carries `currencies`) and balances are per currency.
- 2787c1e: Add `@stackra/ledger`: `Journal<M>` over an append-only entry model (idempotent appends, balances derived from entries,
  debits refused below a balance floor, set-based reversals cut at the floor, balanced postings), the `@Journaled` facet,
  the `journalOf` token and `UnbalancedPostingError`.
- 8249be0: `MoneyAmount` and `CurrencyCode` in place of bare minor-unit pairs (STA-1383). Breaking:
  
  - `@stackra/loyalty-kit/contracts`: `EarnRequest` and `EarnDraft` take `amount: MoneyAmount` instead of `amountMinor`
    and `currency`; `RedemptionQuote` returns `amount: MoneyAmount` instead of `amountMinor`; `LoyaltyService.quote`
    takes `total: MoneyAmount` instead of `totalMinor`. The stored redeem input and output schemas keep `totalMinor` and
    `amountMinor`; the workflow maps at that boundary with the run's currency.
  - `@stackra/registry`: `computePartnerPayout` takes a `MoneyAmount` gross and returns `{ gross, fee, net }` amounts;
    `PerkListingCharge` carries `amount: MoneyAmount` instead of `currency` and `amountMinor`. The stored `PartnerPayout`
    and `FeeSchedule` records keep their columns.
  - `@stackra/ledger`: `JournalEntry.currency` is a `CurrencyCode`; the amount stays a number so points journals work.
  
  loyalty-kit, registry and ledger now depend on `@stackra/money`.

### Patch Changes

- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [bc4acfc]
- Updated dependencies [e7a388a]
- Updated dependencies [e0f2fc8]
- Updated dependencies [1a7597c]
- Updated dependencies [2787c1e]
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [94ae85f]
- Updated dependencies [dddbbcd]
- Updated dependencies [856995c]
- Updated dependencies [e7ee0a4]
- Updated dependencies [ca85d59]
- Updated dependencies [d72a734]
- Updated dependencies [9841d79]
- Updated dependencies [f6d1a76]
- Updated dependencies [c196bc6]
- Updated dependencies [49ab0e6]
- Updated dependencies [d156aa8]
- Updated dependencies [6d46e5e]
- Updated dependencies [2787c1e]
- Updated dependencies [38a5501]
- Updated dependencies [e0f2fc8]
- Updated dependencies [62c7ae1]
- Updated dependencies [c868bad]
- Updated dependencies [0d36f0d]
- Updated dependencies [a701ccb]
- Updated dependencies [a526605]
- Updated dependencies [da8bdbd]
- Updated dependencies [763e901]
- Updated dependencies [936fcb1]
- Updated dependencies [f11cbe8]
- Updated dependencies [f7a2d36]
- Updated dependencies [6bb8ea8]
- Updated dependencies [e45cd73]
- Updated dependencies [6006b78]
- Updated dependencies [483eb44]
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
- Updated dependencies [6f2c1f7]
- Updated dependencies [3d080e7]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [2787c1e]
- Updated dependencies [484dc58]
- Updated dependencies [396e384]
- Updated dependencies [d5e5ff8]
- Updated dependencies [9841d79]
- Updated dependencies [d156aa8]
- Updated dependencies [2787c1e]
- Updated dependencies [c580aa4]
- Updated dependencies [7e60fa9]
- Updated dependencies [b62c042]
- Updated dependencies [e52a367]
- Updated dependencies [c56d7fe]
- Updated dependencies [2787c1e]
- Updated dependencies [5fe0327]
- Updated dependencies [914465a]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [0a20a9f]
- Updated dependencies [d5f5acf]
- Updated dependencies [3d0354e]
- Updated dependencies [3b19f6d]
- Updated dependencies [b163445]
- Updated dependencies [ae9621e]
- Updated dependencies [6745073]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [f746759]
- Updated dependencies [a31d463]
- Updated dependencies [158f6cf]
- Updated dependencies [47554e7]
- Updated dependencies [e756399]
- Updated dependencies [c3ff8a7]
- Updated dependencies [3e2fc84]
- Updated dependencies [5e8114b]
- Updated dependencies [2c0ea71]
- Updated dependencies [ab9cc36]
- Updated dependencies [8a1be69]
- Updated dependencies [d19a3d5]
  - @stackra/locking@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/database@0.1.0
  - @stackra/model@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/money@0.1.0

Written by Changesets on release; never edited by hand.
