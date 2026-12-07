/**
 * Stackra file contract:
 * Purpose: `designSearch(input, sources)`, the `design_search` tool: finds components by what they do, from their
 *          name words, title, keywords, category, prop names, descriptions and prop descriptions, matching word stems
 *          so approve, approval and approved meet. Evidence is strong (name, title, keyword, category, prop name) or
 *          weak (description, prop description). A component is returned when it has strong evidence for at least one
 *          query word, or when weak evidence alone covers every meaningful query word, so a stray common word in a
 *          description never carries a result by itself. Stopwords are dropped from the query; a word found in many
 *          components weighs less; a prop typed as written (`isLoading`) and the whole query as one name
 *          (`date picker` for DatePicker) rank first.
 * Boundary: pure over the sources; reads the components contract only.
 * Runtime: node
 * Governing contract: STA-3660 (`design:search` of the stackra-design kit).
 */
import { NOT_IN_REGISTRY } from "#node/design/constants/not-in-registry.constant";
import { SEARCH_STOPWORDS } from "#node/design/constants/search-stopwords.constant";
import { asUiComponent } from "#node/design/functions/as-ui-component.function";
import { matchLevel } from "#node/design/functions/match-level.function";
import { oneLine } from "#node/design/functions/one-line.function";
import { squashName } from "#node/design/functions/squash-name.function";
import { wordsOf } from "#node/design/functions/words-of.function";
import type { DesignDocument } from "#node/design/types/design-document.type";
import type { DesignSources } from "#node/design/types/design-sources.type";
import type { UiComponent } from "#node/design/types/ui-component.type";

/** Evidence weights per place a word is found, strong places first. */
const STRONG = {
  name: 50,
  keywordExact: 50,
  keyword: 40,
  title: 25,
  category: 12,
  propExact: 12,
  propWord: 6,
} as const;
const WEAK = { description: 10, propDescription: 3 } as const;

/** One place a query word was found. */
type Hit = { readonly points: number; readonly strong: boolean; readonly why: string };

/** A component's words per place, computed once per call. */
type Indexed = {
  readonly component: UiComponent;
  readonly nameWords: string[];
  readonly titleWords: string[];
  readonly keywords: { phrase: string; words: string[] }[];
  readonly categoryWords: string[];
  readonly propNames: { name: string; squashed: string; words: string[] }[];
  readonly descriptionWords: string[];
  readonly propDescriptionWords: Set<string>;
};

function index(component: UiComponent, categoryTitle: string): Indexed {
  const propNames = [...new Set(component.props.map((prop) => prop.name))].map((name) => ({
    name,
    squashed: squashName(name),
    words: wordsOf(name),
  }));
  return {
    component,
    nameWords: wordsOf(component.name),
    titleWords: wordsOf(component.title),
    keywords: (component.keywords ?? []).map((phrase) => ({ phrase, words: wordsOf(phrase) })),
    categoryWords: [...wordsOf(component.category), ...wordsOf(categoryTitle)],
    propNames,
    descriptionWords: wordsOf(component.description),
    propDescriptionWords: new Set(
      component.props.flatMap((prop) =>
        prop.description === undefined ? [] : wordsOf(prop.description),
      ),
    ),
  };
}

/** The best match level of `word` among `candidates`. */
function best(word: string, candidates: Iterable<string>): number {
  let level = 0;
  for (const candidate of candidates) level = Math.max(level, matchLevel(word, candidate));
  return level;
}

/** The hits of one query word on one component. */
function hitsOf(word: string, item: Indexed): Hit[] {
  const hits: Hit[] = [];
  const add = (weight: number, level: number, strong: boolean, why: string): void => {
    if (level > 0) hits.push({ points: weight * level, strong, why });
  };
  const nameLevel = best(word, item.nameWords);
  add(STRONG.name, nameLevel, true, `name ${word}`);
  if (nameLevel === 0) add(STRONG.title, best(word, item.titleWords), true, `title ${word}`);
  for (const keyword of item.keywords) {
    const level = best(word, keyword.words);
    if (level === 0) continue;
    add(
      keyword.phrase === word ? STRONG.keywordExact : STRONG.keyword,
      level,
      true,
      `keyword ${keyword.phrase}`,
    );
    break;
  }
  add(STRONG.category, best(word, item.categoryWords), true, `category ${word}`);
  const exact = item.propNames.find((prop) => prop.squashed === word);
  if (exact === undefined) {
    const partial = item.propNames.find((prop) => best(word, prop.words) >= 0.9);
    if (partial !== undefined) add(STRONG.propWord, 1, true, `prop ${partial.name}`);
  } else add(STRONG.propExact, 1, true, `prop ${exact.name}`);
  add(WEAK.description, best(word, item.descriptionWords), false, `description ${word}`);
  add(
    WEAK.propDescription,
    best(word, item.propDescriptionWords),
    false,
    `prop description ${word}`,
  );
  return hits;
}

/**
 * The components that match a query, best first.
 *
 * @param input - the query words and the most results (10 by default).
 * @param sources - the design sources.
 * @example
 * designSearch({ query: "approve request" }, sources).results[0]?.name; // "ApprovalCard"
 */
export function designSearch(
  input: { readonly query: string; readonly limit?: number | undefined },
  sources: DesignSources,
): DesignDocument {
  const limit = input.limit ?? 10;
  const { meta, components, unregistered = [] } = sources.components();
  const titleOf = new Map(meta.categories.map(({ id, title }) => [id, title]));
  const marked = new Set<UiComponent>();
  const parts = unregistered.map((part) => {
    const component = asUiComponent(part);
    marked.add(component);
    return component;
  });
  const items = [...components, ...parts].map((component) =>
    index(component, titleOf.get(component.category) ?? ""),
  );

  // Query words: camel-split, de-duplicated, without stopwords (unless nothing else is left).
  const all = [...new Set(wordsOf(input.query))];
  const meaningful = all.filter((word) => !SEARCH_STOPWORDS.has(word));
  const words = meaningful.length > 0 ? meaningful : all;
  // A word found in many components says little: weight each word by how rare it is among names, titles and keywords.
  const frequency = new Map(
    words.map((word) => [
      word,
      items.filter(
        (item) =>
          best(word, [
            ...item.nameWords,
            ...item.titleWords,
            ...item.keywords.flatMap((keyword) => keyword.words),
          ]) >= 0.9,
      ).length,
    ]),
  );
  const rarity = (word: string): number =>
    1 - 0.6 * Math.min(1, (frequency.get(word) ?? 0) / (items.length * 0.1));
  const whole = squashName(input.query);
  // Tokens as typed ("isLoading"): a component that has a prop of exactly that name is a direct answer.
  const typed = new Set(
    input.query
      .split(/[^\p{L}\p{N}_$]+/u)
      .filter((token) => token.length > 1)
      .map((token) => squashName(token)),
  );

  const results = items
    .map((item) => {
      let score = 0;
      let covered = 0;
      let strongWords = 0;
      const why = new Set<string>();
      for (const word of words) {
        const hits = hitsOf(word, item);
        if (hits.length === 0) continue;
        covered += 1;
        if (hits.some((hit) => hit.strong)) strongWords += 1;
        const ordered = hits.toSorted((a, b) => b.points - a.points);
        // The best place counts in full, the others a quarter each.
        const rest = ordered.slice(1).reduce((sum, hit) => sum + hit.points, 0);
        score += ((ordered[0]?.points ?? 0) + 0.25 * rest) * rarity(word);
        for (const hit of ordered.slice(0, 2)) why.add(hit.why);
      }
      const ownProp = item.propNames.find(
        (prop) => typed.has(prop.squashed) && /[A-Z]/.test(prop.name),
      );
      if (ownProp !== undefined) {
        score += 60;
        strongWords = Math.max(strongWords, 1);
        covered = words.length;
        why.add(`prop ${ownProp.name}`);
      }
      // The whole query written as one name ("date picker" for DatePicker) is the best match there is.
      if (whole.length > 0 && squashName(item.component.name) === whole) {
        score += 100;
        strongWords = Math.max(strongWords, 1);
        why.add("name");
      }
      // Weak evidence alone must cover the whole query; strong evidence on any word is enough.
      const qualifies = strongWords > 0 || covered === words.length;
      // Covering more of the query ranks higher.
      const coverage = words.length === 0 ? 0 : covered / words.length;
      return {
        component: item.component,
        score: Math.round(score * (0.5 + 0.5 * coverage)),
        matched: [...why],
        qualifies: qualifies && score > 0,
      };
    })
    .filter((result) => result.qualifies)
    .toSorted((a, b) => b.score - a.score || a.component.name.localeCompare(b.component.name));

  return {
    ok: true,
    query: input.query,
    words,
    total: results.length,
    returned: Math.min(limit, results.length),
    results: results.slice(0, limit).map(({ component, score, matched }) => ({
      name: component.name,
      category: component.category,
      platforms: component.platforms,
      score,
      matched,
      description: marked.has(component) ? null : oneLine(component.description),
      ...(marked.has(component) ? { registered: false, mark: NOT_IN_REGISTRY } : {}),
    })),
  };
}
