import { normalizeKey, splitKeywords } from "../utils/text.js";
const MIGRATION_ALIASES = {
    resultcode: ["ResultRetcode", "CTrade"],
    "symbol()": ["_Symbol", "SymbolInfoString"],
    "period()": ["_Period"],
    marketinfo: ["SymbolInfoInteger", "SYMBOL_SPREAD"],
    ima: ["iMA", "IndicatorCreate", "CopyBuffer"],
};
export class SearchEngine {
    docsDb;
    constructor(docsDb) {
        this.docsDb = docsDb;
    }
    normalizeQuery(query) {
        const key = normalizeKey(query);
        const expansion = Object.entries(MIGRATION_ALIASES)
            .filter(([from]) => key.includes(from))
            .flatMap(([, targets]) => targets);
        return [...splitKeywords(query), ...expansion].join(" ");
    }
    search(query, limit = 10) {
        const normalized = this.normalizeQuery(query);
        if (!normalized)
            return [];
        const candidateLimit = Math.max(limit * 5, 25);
        return this.docsDb.search(normalized, candidateLimit).map((result) => {
            const title = normalizeKey(result.title);
            const raw = normalizeKey(query);
            const exactBoost = title === raw ? 1000 : title.includes(raw) ? 200 : 0;
            return { ...result, score: result.score + exactBoost + rankBoost(result, query) };
        }).sort((a, b) => b.score - a.score).slice(0, limit);
    }
}
function termVariants(term) {
    const variants = new Set([term]);
    if (term.endsWith("s") && term.length > 4)
        variants.add(term.slice(0, -1));
    return Array.from(variants);
}
function containsTerm(value, term) {
    const key = normalizeKey(value);
    return termVariants(term).some((variant) => key.includes(variant));
}
function rankBoost(result, rawQuery) {
    const terms = splitKeywords(rawQuery);
    if (terms.length === 0)
        return 0;
    let boost = 0;
    let coveredTerms = 0;
    const source = normalizeKey(result.source);
    const isConceptQuery = terms.length >= 3 && !/[A-Z_][A-Za-z0-9_]*\(\)?/.test(rawQuery);
    for (const term of terms) {
        let covered = false;
        if (containsTerm(result.title, term)) {
            boost += 180;
            covered = true;
        }
        if (containsTerm(result.category, term)) {
            boost += 140;
            covered = true;
        }
        if (containsTerm(result.relPath, term)) {
            boost += 110;
            covered = true;
        }
        if (containsTerm(result.summary, term)) {
            boost += 35;
            covered = true;
        }
        if (covered) {
            coveredTerms++;
        }
        else {
            boost -= 120;
        }
    }
    if (coveredTerms === terms.length) {
        boost += 180;
    }
    else {
        boost += coveredTerms * 25;
    }
    if (isConceptQuery && (source.includes("algo_book") || source.includes("neural_networks_book"))) {
        boost += 120;
    }
    return boost;
}
