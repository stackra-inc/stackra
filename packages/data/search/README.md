# @stackra/search

<!--
Stackra file contract:
Purpose: the reader-facing guide of @stackra/search: entries, searching, indexing, the columns, vector retrieval (the fixed-dimension HNSW index), semantic indexing, visibility, Arabizi and global search, the driver conformance suite, and what is not here.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0221; ADR 0160; ADR 0492 (reranker, Arabic quality, synonyms, recommender, evaluation set); ADR 0294; ADR 0404; STA-1251 (word helpers, Arabizi switch, across filters, HNSW); ADR 0380 and STA-1326 (semantic indexing); stackra-301 (vector lane, `similar`, content hash, chunker); stackra-303 (versioned rebuild and swap); ADR 0089 d5 and ADR 0461 (conformance suite, Pro drivers).
-->

Stackra search: Postgres hybrid search over a model's `@Searchable` index (ADR 0221). A query injects `Search` and asks
`search.in(Product)` for ranked rows; the index lives in the model's own table, in the columns the `t.searchable(...)`
migration macro writes, so a search runs in the caller's transaction under the same row-level security as the data.
A `VectorIndex` stores embedded passages for semantic retrieval (pgvector in Postgres, ADR 0160). It is the platform's
one vector store (ADR 0465): `@stackra/ai` reads and writes through it and keeps no vector table of its own.

**Tier:** `tier:lib` (`packages/data/search`). Entries `.`, `./contracts`, `./node` and `./testing`. Depends on `@stackra/config`,
`@stackra/container`, `@stackra/contracts`, `@stackra/database`, `@stackra/errors`, `@stackra/i18n`, `@stackra/model`,
`@stackra/outbox`, `@stackra/settings` and `@stackra/validation`.

## What is here

| Entry         | Symbol                                                                         | Use                                                                                   |
| ------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `.`           | `Search`                                                                       | the injected reader: `search.in(Model)`                                               |
| `.`           | `SearchIndex`, `SearchFindOptions`, `SearchPageOptions`                        | one model's index: `find`, `page`, `index`, `remove`, `reindex`                       |
| `.`           | `SearchSimilarOptions`                                                         | `similar(phrase, { embedder })`: the semantic read                                    |
| `.`           | `MemorySearchDriver`                                                           | the in-process engine (tests, the dev lane)                                           |
| `.`           | `MemoryVectorIndexDriver`                                                      | the in-process `VectorIndex` (tests, the dev lane)                                    |
| `.`           | `SearchConfig`, `SearchConfig$`, `SearchOptions`                               | `search.driver`: `postgres` (default) or `memory`                                     |
| `.`           | `SearchSettings`                                                               | `search.synonyms`: synonym sets per index and language (settings)                     |
| `.`           | `SearchCursorInvalidError`                                                     | refusal of a cursor no page gave (`search_cursor_invalid`, 400)                       |
| `.`           | `searchWordsOf`, `arabiziOf`                                                   | the index's one normalisation, and an Arabizi word's Arabic form                      |
| `.`           | `SearchAcrossOptions`                                                          | `across`'s limit, per-model filters, locale and Arabizi switch                        |
| `./contracts` | `SearchDriver`                                                                 | the port                                                                              |
| `./contracts` | `SearchDocument`, `SearchRequest`, `SearchTable`, `SearchFilterValue`          | what a driver stores and is asked                                                     |
| `./contracts` | `SearchVector`                                                                 | a request's query embedding, for a driver that fuses vectors                          |
| `./contracts` | `VectorIndex`, `Embedder`                                                      | the vector ports @stackra/ai retrieves through                                        |
| `./contracts` | `VectorItem`, `VectorHit`, `VectorQueryOptions`                                | what a vector index stores, returns and is asked                                      |
| `./node`      | `PostgresSearchDriver`                                                         | the hybrid engine: full-text, trigram and pgvector, fused by RRF                      |
| `./node`      | `PgvectorVectorIndexDriver`                                                    | the pgvector `VectorIndex`: cosine distance, scope-filtered                           |
| `./node`      | `SearchableMacro`, `SearchableColumns`                                         | `t.searchable({ text, filters, locales })` in a migration                             |
| `./node`      | `registerSearchableModels`, `SearchableChangeService`                          | automatic indexing from the outbox's row changes (gen's wiring)                       |
| `./node`      | `RelatedChangeService`                                                         | re-indexes the parents of a changed related row                                       |
| `./node`      | `SemanticChangeService`                                                        | embeds a `semantic: true` model's text into the `VectorIndex`                         |
| `./node`      | `SearchForgetService`                                                          | `forget(Model, ids)`: drops rows from the search and vector index                     |
| `./node`      | `SearchQuery`, `SearchQueryOptions`, `SearchQueryClass`                        | the base of the `<model>.search` query gen writes per model                           |
| `./node`      | `SearchQueryInput`, `SearchQueryOutput`, `SearchQueryHit`                      | its input (`q`, `limit`, `arabizi`) and its hits (key, title)                         |
| `./testing`   | `runSearchConformance`, `SEARCH_CONFORMANCE_CASES`                             | the `SearchDriver` conformance suite every driver passes                              |
| `./testing`   | `SEARCH_CONFORMANCE_DOCUMENTS`, `searchConformanceTable`                       | the seed documents and the per-case table a fixture keys on                           |
| `.`           | `MemoryRerankerDriver`, `MemoryRecommenderDriver`, `MemorySynonymSourceDriver` | the in-process drivers (tests, the dev lane)                                          |
| `./contracts` | `Reranker`, `Recommender`, `SynonymSource`                                     | rerank fused candidates; similar and bought-together items; the tenant's synonym sets |
| `./node`      | `HttpRerankerDriver`, `HttpRecommenderDriver`, `PostgresRecommenderDriver`     | the in-region rerank and recommend endpoints, and the Postgres recommender            |
| `./testing`   | `runRerankerConformance`                                                       | the `Reranker` conformance suite                                                      |
| `./testing`   | `ndcgAt`, `recallAt`, `SEARCH_EVALUATION_*`                                    | the evaluation set and its metrics (ADR 0492)                                         |

## Searching

```ts
export class SearchProductsQuery extends Query({ key: "product.search" }) {
  constructor(search: Search) {
    super();
    this.search = search;
  }

  async handle(input: SearchProductsInput): Promise<ProductPage> {
    const page = await this.search.in(Product).page(input.q, {
      filters: { status: ProductStatus.Active },
      cursor: input.cursor,
      limit: input.limit,
      populate: ["variants"],
    });
    return ProductPage.create(page);
  }
}
```

- `find(phrase, options)` returns up to `limit` loaded rows, best first; `page(phrase, options)` adds `hasMore` and
  `nextCursor`. `limit` is 1 to 100 (default 20). A filter key must be one of the facet's `filters`; a filter value is
  compared exactly.
- Every word of the phrase must match. The phrase and the documents share one normalisation: lower case, accents and
  Arabic diacritics removed, hamza forms, alef wasla, alef maqsura and teh marbuta unified.
- The rows are loaded through the ORM after ranking, so a row the session cannot see is never returned.

### Field kinds: any-of, ranges, sort, weights and `when`

```ts
@Searchable({
  text: ["title", "variants.sku"],
  filters: ["status", "color"],
  sortable: ["price", "publishedAt"],
  ranges: ["price", "publishedAt"],
  boost: { "variants.sku": "A" },
  when: { status: ["active"] },
})
export class Product extends Model.with(HasPublicId("prd")) {}

await search.in(Product).page(input.q, {
  filters: { color: ["red", "blue"] }, // any of them
  ranges: { price: { gte: 100, lt: 500 } },
  sort: [{ path: "price", direction: "desc" }],
});
```

- A filter value given as a list holds when the row has any of them (an OR within the facet); a one-item list is an
  exact filter. At most 50 values.
- `ranges` bounds a field the facet lists under `ranges` with `gte`, `gt`, `lte` and `lt`: numbers for a number field,
  ISO 8601 strings for a date. A row passes when one of its values lies within every bound.
- `sort` orders by up to three fields the facet lists under `sortable` (a row's first value of the path, a missing
  one last), then by relevance. On Postgres a sort orders the 1,000 best matches per lane.
- `boost` gives a text field its weight letter (`A` heaviest to `D`) instead of its position.
- `when` lists the values a field must hold for the row to have a document: indexing a row that fails it removes its
  document instead. Its fields count as read, so the change consumers never skip a change of them.
- Sortable and range values are stored under `search_filters`, so `t.searchable` needs no new column. A driver
  applies them only when its `fieldKinds` is true (memory, Postgres); `SearchIndex` refuses them for any other.
  Declaring a field kind changes the facet hash, so the index registry marks the index `invalid` until a rebuild.

## Ranking rules, query log and suggestions

Ranking rules are settings data (`search.rankingRules`, per scope), one per line, for an index named as
synonyms name it:

```text
# merchandising
products pin linen shirt: prd_9, prd_4
products hide linen shirt: prd_7
products boost featured=true: 2
products boost stock=0: 0.5
products recency publishedAt: 30
```

- `pin` ranks those rows first, in order, for that phrase (when they pass the read's filters, visibility and scope,
  matching or not); `hide` keeps them out of that phrase's results. At most 10 pins and 100 hides per phrase.
- `boost <path>=<value>: <factor>` multiplies the relevance of matches holding the value (factor above 0, at most
  10; `true`/`false` are booleans, numbers numbers). `recency <path>: <days>` halves relevance every that many days
  of a date field's age. Boosts and recency never admit a row.
- Rules reach a driver whose `appliesRules` is true (memory, Postgres); any other ranks by relevance alone.

The query log (`SearchQueryLog` port, `search.queries`) records a sample of reads (`search.querySample`, 0 to 1,
off by default): the model, the normalised phrase, the hit count and the latency; `search.in(Model).clicked(phrase,
id)` records a click. The phrase is withheld (`null`) when the model's text holds a classified field or the phrase
looks like an e-mail address or a long number. `SearchIndex` never awaits the log. `PostgresSearchQueryLogDriver`
(`./node`) is abstract: it writes (`store`), completes and reports, and leaves `record` to a subclass. The bound one is
`QueuedSearchQueryLogDriver` of `@stackra/data-maintenance`, which queues each entry as `RecordSearchQueryAction`
(`data_maintenance.query.record`, system-held, ADR 0462 decision 1); the job writes it in the read's scope under
row-level security, and a platform read with no scope is not logged. `PostgresSearchQueryLogDriver.top`,
`zeroResults` and `clickThrough` are the reports.

`search.in(Product).suggest(prefix)` returns `completions` (the log's phrases of that scope that start with the prefix
and found rows, most frequent first) and, when the prefix finds no row, `didYouMean`: each word swapped for its
closest indexed word (`SearchDriver.neighbours`, trigram similarity at least 0.3 over the rows the caller may see).

## Keeping the index current

```ts
await this.search.in(Product).index([product]); // after a write, in the same transaction
await this.search.in(Product).remove([product.id]); // erasure
await forget.forget(Customer, ["cus_1"]); // SearchForgetService: documents and, for a semantic model, passages
await database.withScope(scope, () => search.in(Product).reindex()); // the backfill, per scope
```

A document holds each text field's words (a translated field per locale; relation paths such as `variants.sku` read
the populated relation) and each filter field's values. `index` populates the relations the facet's paths walk.

Gen's wiring calls `registerSearchableModels([Product, Article])` for a service's `@Searchable` models: from then on
every committed row change reaches `SearchableChangeService` through `@stackra/outbox`, which loads the row in its scope
and indexes it, or removes its document when the row is deleted or no longer visible. Delivery is at least once and
idempotent. The relay hands it each run of one model's changes at once (`consumeMany`): one `$in` load and one
`index` call, and an update that writes none of the facet's fields (nor `deletedAt`, `archivedAt`, `scopeId`,
`scopePath`) is skipped.

A dotted path (`variants.sku`) reaches a related model: `registerSearchableModels` reads each relation hop from the
facet and the relation decorators (`searchRelationsOf`) and watches the related model with `RelatedChangeService`. A
committed `Variant` change then finds its `Product`s through the relation path (`{ variants: { $in: ids } }`, under
row-level security) and re-indexes them in one call. An update of a field the parent does not read, other than a
relation field, is skipped. A deleted one-to-many child no longer joins to its parent, so that parent is refreshed by
its own next change or a reindex; the parent's semantic passages are not re-embedded from a child change.

## The columns

```ts
// a migration, after the model gained @Searchable
schema.table("products", (t: Blueprint) => {
  t.searchable({ text: ["title", "variants.sku"], filters: ["status"], locales: ["en", "ar"] });
});
// its index migration, after Migrations.search.createTextFunctions
schema.table("products", (t: Blueprint) => {
  t.index(["search_vector_en"]).using("gin").concurrently();
  t.index(["search_vector_ar"]).using("gin").concurrently();
});
schema.sql(
  "CREATE INDEX CONCURRENTLY idx_products_search_text_trgm ON catalogue.products " +
    "USING gin (search.fold(search_text) gin_trgm_ops)",
  { inverse: "DROP INDEX CONCURRENTLY IF EXISTS catalogue.idx_products_search_text_trgm" },
);
```

`t.searchable` writes `search_vector` (or one `search_vector_<locale>` per locale, stemmed with that language's Postgres
configuration, `arabic` and `english` included), `search_text` and `search_filters`, all nullable and commented. It
writes no index: the migration declares its own. This package's migration `search.0001_create_text_functions` creates
the trigram extension and `search.unaccent_immutable(text)`; `search.0003_create_fold_function` creates `search.fold(text)`,
the SQL mirror of `searchWordsOf` (Arabic folded as `@stackra/i18n`'s `normalizeArabic` folds it, article included), which
the driver's trigram lane calls. A model built on `unaccent_immutable` adds the `search.fold` index beside the old one,
drops the old one, then runs `search.in(Model).reindex()` (ADR 0404).

## Vector retrieval

```ts
const vectors = await embedder.embed(chunks.map((chunk) => chunk.text));
await index.upsert(
  chunks.map((chunk, at) => ({
    id: chunk.id,
    scope,
    vector: vectors[at] ?? [],
    text: chunk.text,
    metadata: { source: doc.id },
  })),
);
const [query] = await embedder.embed([question]);
// best first, each with its cosine score
const hits = await index.query(query ?? [], { topK: 5, scope, filter: { source: doc.id } });
```

`VectorIndex` (`upsert`, `query`, `remove`) and `Embedder` (`embed`, `dimensions`) are the ports in `./contracts`.
`PgvectorVectorIndexDriver` keeps passages in `search.vector_items` (migration `search.0002_create_vector_items`: the
`vector` and `ltree` extensions, the table under the forced scope policy). It runs in the caller's transaction and scope
session (`Database.withScope`), so row-level security limits every read and write to the granted scopes; a query also
narrows to the rows at or below its `scope`. The driver works at one fixed dimension, `search.embedder.dimensions`: it
refuses a vector of any other size, stores `vector(n)` and queries `"embedding"::vector(n)` among the rows of that
dimension, which is the expression and predicate of a partial HNSW index by cosine distance. Migration
`search.0004_create_vector_hnsw_index` ships that index for the default 1024; a deployment whose embedder returns
another size adds the same statement at its `n` in its own migration (pgvector indexes up to 2000 dimensions):

```ts
schema.sql(
  `create index if not exists "vector_items_embedding_hnsw_768" on "search"."vector_items" using hnsw (("embedding"::vector(768)) vector_cosine_ops) where vector_dims("embedding") = 768`,
  { inverse: `drop index if exists "search"."vector_items_embedding_hnsw_768"` },
);
```

HNSW filters after the scan, so a narrow scope or metadata filter can return fewer than `topK`; pgvector's
`hnsw.iterative_scan` is the fix when a deployment sees it. Every passage of one deployment comes from one embedder. `MemoryVectorIndexDriver`
does the same in memory. `HttpEmbedderDriver` (`./node`) calls an OpenAI-compatible `/embeddings` endpoint in the
tenant's region (`search.embedder: { url, model, dimensions, tokenSecret }`; the bearer token is read through the runtime's
`SecretStore` under the `tokenSecret` name, never from the environment), so the text never leaves it; it checks
every vector's size against `dimensions`. Provider-specific drivers live with the AI integrations.

## Semantic indexing

`@Searchable({ text: ["subject", "body"], semantic: true })` also embeds the text fields. `registerSearchableModels`
then watches the model's rows with `SemanticChangeService` too: each committed change loads the row, joins its text
fields (the same normalised words as the lexical document, every locale of a translated field), cuts a long text into
overlapping passages on word boundaries (`search.embedder.passageCharacters`, default 2000, and `passageOverlap`, 200;
at most 16 per row), embeds them through the `Embedder` and stores them in the `VectorIndex` as `<Model>:<primary key>`,
`<Model>:<primary key>#1` and on, with metadata `{ source: "search", model, row, hash }`, in the row's own scope
(`scopeId`, `scopePath`). `hash` is a SHA-256 of the text, the scope path and the embedder's model and dimension: a
change whose passage hashes the same as the stored one embeds nothing (`VectorIndex.metadataOf`), so a reindex or an
unrelated field's change costs no embedding. A row that shrinks loses its trailing chunks; a deleted row, one the
session no longer sees and one with no text lose every passage. A backfill calls `index(Model, rows)` on the service
per batch.

### Hybrid and semantic reads

A query that holds the `Embedder` passes it to a read of a semantic model:

```ts
const page = await this.search
  .in(CaseNote)
  .page(input.q, { embedder: this.embedder, cursor: input.cursor });
const like = await this.search
  .in(CaseNote)
  .similar("customer disputes the invoice", { embedder: this.embedder });
```

With an embedder, `find` and `page` embed the folded phrase and the Postgres driver ranks a third lane, the rows whose
passages are nearest (pgvector cosine over `search.vector_items`, joined to the row by metadata `row`), fused with the
full-text and trigram lanes by reciprocal rank under the same filters, visibility and row-level security. `similar` is
the vector lane alone. A driver says whether it can (`SearchDriver.fusesVectors`): on one that cannot, the embedder is
ignored and `similar` refuses. Facet counts stay lexical.

The `ai: never` floor (ADR 0380) holds twice: gen refuses `searchable_semantic_ai_never` when a text path ends at a field
whose data class says `ai: never`, and the service refuses the same at index time, on the loaded row and through its
relations, before any text reaches the embedder. The service is `Lifetime.Transient`, so a deployment with no
semantic model never builds it, nor the `HttpEmbedderDriver` that needs `search.embedder.url`.

A field that rests encrypted (`HasEncryptedFields`, ADR 0465) is never indexed: gen refuses
`searchable_field_encrypted` when a text, filter, sortable or range path ends at one, and `refuseEncryptedSearchPath`
refuses the same when a document, a semantic passage or a snippet is built, on the loaded row and through its
relations, before any opened value is read. Find a row by an encrypted value with a `lookup` field and
`whereEncrypted` instead.

## Visibility, Arabizi, snippets and global search

- `search.in(Product).facets(phrase, { paths: ["status"], filters })` counts each filter value over the rows the same
  search matches, under the same record visibility subquery, so a count never includes a row the viewer cannot see.

- Record visibility (ADR 0333) bounds a search before it ranks: `SearchIndex` hands the driver the subquery of the
  visible keys (`visibleKeysQuery` of `@stackra/database`), which the Postgres driver ANDs into both lanes. The memory
  driver refuses a request that carries one.
- An Arabizi word (`7abibi`) also matches its Arabic spelling (`حبيبي`), as a prefix alternative. `find`, `page`,
  `facets` and `across` take `arabizi: false` to turn that off for one read (a code field, an English-only list).
- `searchWordsOf(text)` and `arabiziOf(word)` are exported, so a caller that stores or compares search text folds it
  exactly as the index does, never with its own copy.
- Synonyms are settings data, edited per scope with no deploy: `search.synonyms` (`SearchSettings`) holds one set per
  line, `<index> <language>: term, term[, term...]`, where the index is the model's table, bare or schema-qualified,
  and `#` starts a comment line:

  ```text
  # living room
  products en: sofa, couch, settee
  catalogue.products ar: كنبة, أريكة
  ```

  A set is an equivalence: each word finds the rows of the others. `find`, `page` and `facets` take `locale` (`ar-SA`),
  and only that language's sets apply; with none, every language's sets apply (`across` passes its `locale`). The sets join
  each phrase word as alternatives in both lanes: ORed prefixes in full-text, and in trigram one more phrase per
  alternative (that word swapped), at most eight phrases. A term that normalises to several words is left out, and a
  word carries at most eight synonyms. The setting's schema refuses a line that is not a set, a comment or blank.

- `index.snippets(rows, phrase, { isTeamMember })` excerpts each row's own text fields; a field whose data class says
  `no_snippet` (`PrivilegedDataClass`) is excerpted only for the record's team, which IAM answers.
- `search.across([Customer, Matter], phrase, { limit, filters, locale, arabizi })` fuses several models' results by
  reciprocal rank (the palette's global search). `filters` is a `Map` from a model class to its own filters
  (`new Map([[Product, { status: ProductStatus.Active }]])`), since each model lists its own filter paths; a model with
  no entry is read unfiltered.

## The search query (the search API)

Gen writes one query per `@Searchable` model (ADR 0221 d4 and d6, settled 2026-10-29):

```ts
export class SearchProductQuery extends SearchQuery(Product) {} // key product.search, GET endpoint, MCP tool
```

It answers `{ q, limit?, arabizi? }` (limit 1 to 50, 10 by default) with `{ hits }`, each hit the row's key, a title
(the facet's first plain text field in the call's locale, the key when empty) and the snippet when one matched; never
the row. It reads `search.in(Product).find` in the call's locale, so row-level security, record visibility and the
synonyms apply. The default callers are a user, an agent and a service; a public storefront search is the same query
written by hand, which takes the generated one's place:

```ts
export class SearchProductQuery extends SearchQuery(Product, {
  actors: [ActorKind.Anonymous, ActorKind.User],
  area: ApiArea.Public,
}) {}
```

A search that needs filters is a hand-written query over `Search`. The web Cmd+K palette over these queries is
`SearchPalette` in `@stackra/panel/react`.

## Index registry and reindex jobs

`search.indexes` (migration `search.0005_create_search_indexes`) keeps one row per model and scope: its state
(`SearchIndexState`: `valid`, `invalid`, `rebuilding`), the SHA-256 of the `@Searchable` facet its last rebuild used
(`searchFacetHashOf`), its document count, the cursor a stopped rebuild resumes after, and when it was last rebuilt.
`SearchIndexRegistry` (`./node`) reads and writes it: `list()`, `invalidateChanged(models)` (call it at boot: an index
whose facet changed turns `invalid`), and `begin`/`progress`/`finish` for a run.

Rebuilds run as jobs (ADR 0404 d3). The work is here (`./node`); the jobs that run it, and the `searchReindex` runner
`stackra search:reindex` loads, live in the add-on `@stackra/data-maintenance` with their system-held permissions
(ADR 0462 decision 1):

- `reindexSearch(search, registry, scope, { model, since, version })` rebuilds one model (every registered model when none is
  named) in the scope, in batches of 500 through `SearchIndex.reindex({ after, onBatch })`, recording each batch's
  cursor; a stopped run resumes after it when the facet is unchanged. `since` indexes only rows updated since then and
  leaves the registry alone. Its job is `data_maintenance.index.reindex`.
- `reindexSemantic(search, semantic, { model, since })` backfills the vector passages of the semantic models through
  `SemanticChangeService.index`. Its own job, `data_maintenance.index.reindex_semantic`, keeps a service without an
  embedder from building one for a plain reindex.

`stackra search:status` (the `searchStatus` runner) prints the registry.

### Versioned rebuild and swap

A rebuild that must not show a half-built index (a changed facet, a new locale) builds a new index version beside the
live one and swaps it in (ADR 0221 d7). `reindexSearch` with `version` (from 2; `ReindexSearchInput.version` of the
`data_maintenance.index.reindex` job) runs it: it readies the version
(`SearchIndex.prepare`), writes every row into it alone (`reindex({ version })`) while reads stay on the live index,
then swaps it live (`SearchIndex.swap`) and records the version in `search.indexes.version` (migration
`search.0006_add_search_index_version`; a resumed run keeps going only with the same facet and version). From
`prepare` to the swap, every ordinary write and removal reaches both the live index and the version, so no change made
during the rebuild is lost. A driver keeps versions by overriding `SearchDriver.prepare`/`swap` (the default refuses);
`MemorySearchDriver` keeps one shadow per table and swaps it in at once, as an engine's alias swap would.

Postgres keeps the version as shadow columns and swaps by migration, not at run time:

1. Expand: a migration calls `t.searchable({ text, filters, locales, version: 2 })`, which adds `search_vector__v2`
   (or `search_vector_<locale>__v2`), `search_text__v2` and `search_filters__v2` beside the live columns, and declares
   their GIN and trigram indexes. From then on the driver writes them beside the live ones.
2. Rebuild: `stackra search:reindex Product` with version 2 fills them; `search:status` shows the index `valid` at
   version 2. Reads stay on the live columns throughout.
3. Contract: a later migration renames the shadow over the live columns in one transaction:

```ts
schema.sql(
  `alter table "catalogue"."products" drop column "search_vector", drop column "search_text", drop column "search_filters"`,
);
for (const column of ["search_vector", "search_text", "search_filters"])
  schema.sql(`alter table "catalogue"."products" rename column "${column}__v2" to "${column}"`);
```

gen is to emit the expand migration when a facet hash changes and the contract migration once the registry shows the
version valid; until then both are written by hand, with literal names, as every migration is.

## Scopes on engines outside the database

Postgres keeps the index in the model's own table, so row-level security isolates scopes and `PostgresSearchDriver`
declares `isolatesScopes: true`. An engine that keeps its own copy (memory, the Pro Meilisearch and OpenSearch drivers)
cannot rely on that: every `SearchDocument` carries its row's `scope` (`scopeId` and `scopePath`, never input), and
`SearchIndex` adds the session's granted paths (`current_setting('app.scope_paths')`) to every ranked read and facet
count as `SearchRequest.scopePaths`. The driver answers only documents whose scope path is one of them or below one
(and unscoped documents), so pages, `hasMore`, facet counts and the existence of a match never cross scopes (ADR 0089
d6). Outside a scope session no paths are passed (a platform read); an empty grant passes `[]`, which admits no scoped
document.

## Outbound calls and their timeouts

The three HTTP drivers (`HttpEmbedderDriver`, `HttpRerankerDriver`, `HttpRecommenderDriver`) call their endpoint through
`outboundFetch` of `@stackra/transport` (ADR 0260, amendment 2026-12-09). Each endpoint has a `timeout` in
`config.search`, a `Duration` above zero and at most five minutes: `embedder.timeout` (30 s by default: a batch of 96
passages through a self-hosted model is slow), `reranker.timeout` and `recommender.timeout` (10 s). A hung endpoint
ends as `request_timed_out`; an unreachable one as `upstream_unreachable`; an error status as `upstream_failed` (a 5xx
or 429, retryable) or `upstream_refused` (another 4xx). A call is a `POST` without an `Idempotency-Key`, so it is sent
once. A reranker or recommender that fails leaves the fused or Postgres order standing.

```yaml
config:
  search:
    embedder: { url: https://embed.sa.internal/v1, model: multilingual-e5-large, dimensions: 1024, timeout: PT45S }
    reranker: { url: https://retrieval.sa.internal, timeout: PT5S }
```

## Reranker, Arabic quality, synonyms and the evaluation set (ADR 0492)

### Reranker

`Reranker` (`./contracts`) takes a query and the top N fused candidates (`{ id, text }`) and returns them reordered with
scores. A read asks for it with `rerank: true`, or the model does with `@Searchable({ text, rerank: true })` (products
do); `rerank: false` turns the model's setting off for one read. `SearchIndex` loads the first `reranker.topN` rows (50
by default), sends each row's own text as written plus the raw phrase, and pages from the reranked order. With no
reranker bound, or when it fails, the fused order stands.

```ts
const hits = await search.in(Product).find(input.q, { rerank: true });
```

`HttpRerankerDriver` (`./node`) speaks the text-embeddings-inference `POST <url>/rerank` contract (`{ query, texts }` to
`[{ index, score }]`), for the `tools-retrieval` image (`bge-reranker-v2-m3`) or any in-region endpoint with that shape.
The token is read at call time from the runtime `SecretStore` under `search.reranker.tokenSecret` and never logged.
`MemoryRerankerDriver` (`.`) is the test double. `runRerankerConformance` (`./testing`) is the shared contract test:

```ts
expect(await runRerankerConformance(() => new MemoryRerankerDriver())).toEqual([]);
```

```yaml
# runway.yaml
config.search.reranker:
  { url: https://retrieval.sa.internal, tokenSecret: SEARCH_RERANKER_TOKEN, topN: 50 }
```

### The Arabic stemmer lane

The Postgres driver ranks every `search_vector_<locale>` column it finds with that language's Snowball configuration, and
`ar` is `arabic`. To add the stemmer lane to a table that has only the plain `search_vector`, add the shadow column as an
expand step, rebuild into it, and swap:

```ts
t.searchable({ text: ["title", "description"], locales: ["ar"], version: 2 }); // adds search_vector_ar__v2
// reindexSearch({ version: 2 }), then the contract migration renames the shadow over the live columns
```

After the swap the plain lane (exact words) and the stemmed lane both answer, and the best of them ranks. The table's
migration is the host's: this package ships none for a host table.

### Arabizi

Latin letters and digits typed for Arabic (`7` for ح, `3` for ع, `5` for خ, `6` for ط, `8` for ق, `9` for ص, `2` for ء,
and the digraphs `sh kh gh th dh`) map to Arabic in the query only. A word counts when it mixes letters with an Arabizi
digit, or, in an Arabic locale (`locale: "ar-SA"`), when it is any Latin word. The Arabic spelling is an extra alternative,
so a wrong guess widens a search a little and hides nothing. `arabizi: false` turns it off.

### Synonyms as data

A tenant's synonyms are data. `@stackra/data-maintenance` owns the `Synonym` rows (`data_maintenance.synonyms`, tenant-owned, forced
row-level security), the `data_maintenance.synonym.create`, `.update`, `.delete` actions and the `.list` query, and
`DatabaseSynonymSourceDriver`, which implements this package's `SynonymSource` port (search stays below iam and tenancy).
A set is an index, a language and two to sixteen terms; a term holds no comma, `#` or line break.

`Search` takes a `SynonymSource` (`MemorySynonymSourceDriver` here for tests), and each read adds the sets of its index and
language to the `search.synonyms` setting's lines.

### The evaluation set

`./testing` holds a small bilingual catalogue (`SEARCH_EVALUATION_CATALOGUE`), judged English, Arabic and mixed queries with
graded labels (`SEARCH_EVALUATION_QUERIES`), the metrics `ndcgAt(ranked, grades, 10)` and `recallAt(ranked, grades, 50)`, and
`SEARCH_EVALUATION_THRESHOLDS`. `pnpm --filter @stackra/search test:int` indexes the set on Postgres and fails when the mean
NDCG@10 or recall@50 falls under them: a ranking change that lowers either fails its test.

### Recommender

`Recommender` (`./contracts`) answers `similar(itemId)` and `boughtTogether(itemId)` with `{ id, score }` items, no domain
names. `PostgresRecommenderDriver` answers `similar` from the nearest passages in `search.vector_items` (the item must be
`@Searchable({ semantic: true })`) and `boughtTogether` from a table the host keeps, named by
`search.recommender.cooccurrence` (`schema.table` with `item_id`, `other_id` and `score`). `HttpRecommenderDriver` calls the
`tools-recommend` image with `POST <url>/recommend { tenant, item, kind, limit }` and reads `[{ id, score }]`, so it needs `options.scope` (the session's scope node, sent as `tenant`); `MemoryRecommenderDriver` is the test double.

```ts
const together = await recommender.boughtTogether(product.id, { limit: 6 });
```

## Driver conformance

Every `SearchDriver` passes one suite (ADR 0089 d5), published from `./testing` so a driver outside this package,
the Pro Meilisearch and OpenSearch drivers included (ADR 0461), runs the same rules:

```ts
import { runSearchConformance } from "@stackra/search/testing";

const results = await runSearchConformance(() => new MemorySearchDriver());
expect(results.flatMap((result) => result.mismatches)).toEqual([]);
```

Each case gets a fresh driver and its own table (`conformance_<case>`), seeded with `SEARCH_CONFORMANCE_DOCUMENTS`,
and checks one rule: every word required, word prefixes, alternatives, exact filters, offset and limit, facet counts
(with and without words), re-indexing replaces, removal (an unknown id included), refusing `visible` unless the
driver says `appliesVisibility: true`, and scope isolation (`scope.isolated`, `facets.scoped`): a request's
`scopePaths` admits only documents of those scopes or below them, plus unscoped ones. A driver whose `fieldKinds` is true also
passes `filters.any-of`, `filters.range` and `sort.by-field` (the only case that compares order, which its keys fix). A driver whose
`isolatesScopes` is true (Postgres, under row-level security) passes the scope cases by declaration; its isolation is
the RLS suite's. Ranking between matches is the engine's, so cases compare id sets. The suite
uses no test framework and never throws for a miss: a thrown error becomes that case's mismatch.

## Health check

`SearchHealthIndicatorDriver` (`.`) is this package's `HealthIndicator` driver, named `search`: it searches `health.table` for one id with no words. Bind it and
`@stackra/app`'s `/readyz` runs it with the other bound indicators. `health` in this package's config tunes it:

| Field        | Default | Meaning                                                                              |
| ------------ | ------- | ------------------------------------------------------------------------------------ |
| `timeout`    | `PT2S`  | How long the probe may take before it counts as failed.                              |
| `critical`   | `true`  | A failed probe is `down` and fails `/readyz`; `false` reports `degraded`.            |
| `table`      | `""`    | The table the probe searches, `schema.table` or `table`; empty is `down` on every probe. |
| `primaryKey` | `id`    | That table's primary key column.                                                     |

A failed probe never throws; its detail names the error type only.

## Not here

- Phrase synonyms (`t shirt` for `tee`) and one-way synonyms (`tv => television`): sets are single words and
  equivalences.
- Re-indexing a parent after a related one-to-many row is deleted, and re-embedding a semantic parent after a related
  row changes: the parent's own next change or `reindex` does it.
- The palette UI and the public search API of ADR 0221 are later work. gen does not yet emit the expand and contract
  migrations of a versioned rebuild, and the Pro engines' alias and index swaps live with those drivers.
- Meilisearch and OpenSearch drivers: Pro (`@stackra-pro/search-meilisearch`, `@stackra-pro/search-opensearch`,
  ADR 0461); this package never imports them, and `search.driver` names only `postgres` and `memory`.
- The vector lane in the memory driver and in facet counts. `SearchIndex.reindex` does not embed; a backfill calls
  `SemanticChangeService.index`.
- `ai: tenant_opt_in` fields are embedded like any other text: the guard refuses `never` only, and the scope's opt-in
  is not read here.
- A semantic model's rows need the `scopeId` and `scopePath` columns; one without them is refused at index time.
