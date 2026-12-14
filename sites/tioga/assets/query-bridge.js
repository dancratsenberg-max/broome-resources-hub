/* GENERATED from pipeline/query_bridge.js (PR #18) by r5/tools/make_c9.py. Do not edit by hand.
   Listings carry no semantic_situations tags yet, so search uses the whole-word slang terms only. */
(function () {
/**
 * query_bridge.js — Zero-dependency client-side query expansion & semantic boost
 * Works with local listing arrays containing `semantic_situations: [{ id, label, score }]`.
 */

const SLANG_TO_SITUATION_ID = {
  "drinking": ["S0001"],
  "drunk": ["S0001"],
  "booze": ["S0001"],
  "aa": ["S0001"],
  "sobriety": ["S0001"],
  "hungry": ["S0002"],
  "starving": ["S0002"],
  "food": ["S0002"],
  "evicted": ["S0003"],
  "eviction": ["S0003"],
  "homeless": ["S0003"],
  "shelter": ["S0003"]
};

// F-12: words, not substrings. Punctuation is not part of a word ("hungry?" is "hungry"), and filler words never match anything.
const STOPWORDS = new Set(["i", "a", "an", "the", "and", "or", "of", "to", "in", "on", "at", "for", "my", "me", "is", "am", "are", "be", "do", "need", "needs", "want", "help", "with", "can", "get", "find"]);
const wordsOf = text => String(text).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

function expandQueryTerms(rawQuery = "") {
  const cleaned = String(rawQuery).toLowerCase().trim();
  if (!cleaned) return { terms: [], situationIds: [] };

  const tokens = wordsOf(cleaned);
  const terms = new Set(tokens);
  const situationIds = new Set();

  for (const token of tokens) {
    const mappedIds = SLANG_TO_SITUATION_ID[token];
    if (Array.isArray(mappedIds)) {
      for (const id of mappedIds) {
        situationIds.add(id);
        terms.add(id.toLowerCase());
      }
    }
  }

  return {
    terms: Array.from(terms),
    situationIds: Array.from(situationIds)
  };
}

/**
 * Ranks/filters listings using text matches + precomputed `semantic_situations`.
 * Preserves all original listing fields, IDs, source links, and county metadata.
 */
function searchListingsWithSemantics(listings = [], rawQuery = "", options = {}) {
  const minSemanticScore = Number(options.minSemanticScore ?? 0.45);
  const { terms, situationIds } = expandQueryTerms(rawQuery);

  if (!terms.length && !situationIds.length) {
    return listings.map(item => ({ item, rankScore: 0 }));
  }

  const results = [];

  for (const item of listings) {
    const haystack = [
      item.name || item.title || "",
      item.category || "",
      item.subcategory || "",
      item.description || "",
      Array.isArray(item.tags) ? item.tags.join(" ") : ""
    ]
      .join(" ")
      .toLowerCase();

    // a term hits a whole word of the listing; a term of 3+ letters also hits the start of a word ("pantr" finds "pantry")
    const words = wordsOf(haystack);
    let textHits = 0;
    for (const term of terms) {
      if (STOPWORDS.has(term)) continue;
      if (words.some(w => w === term || (term.length >= 3 && w.startsWith(term)))) textHits += 1;
    }

    let bestSemanticScore = 0;
    if (Array.isArray(item.semantic_situations) && situationIds.length) {
      for (const sem of item.semantic_situations) {
        if (
          sem &&
          situationIds.includes(sem.id) &&
          Number(sem.score) >= minSemanticScore &&
          Number(sem.score) > bestSemanticScore
        ) {
          bestSemanticScore = Number(sem.score);
        }
      }
    }

    if (textHits > 0 || bestSemanticScore > 0) {
      // Combine direct text hits with boosted semantic similarity score
      const rankScore = textHits * 1.0 + bestSemanticScore * 2.0;
      results.push({ item, rankScore, bestSemanticScore });
    }
  }

  results.sort((a, b) => {
    if (b.rankScore !== a.rankScore) return b.rankScore - a.rankScore;
    return b.bestSemanticScore - a.bestSemanticScore;
  });

  return results;
}

  window.BRHQueryBridge = { expandQueryTerms, searchListingsWithSemantics };
})();
