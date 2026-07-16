import { formatDocDetailed, formatDocQuick } from "./docs/formatter.js";
import { getErrorDb } from "./error-db.js";
export class SmartQueryEngine {
    searchEngine;
    docsDb;
    constructor(searchEngine, docsDb) {
        this.searchEngine = searchEngine;
        this.docsDb = docsDb;
    }
    searchErrorDatabase(query, errorCode) {
        const errorDb = getErrorDb();
        return errorCode ? errorDb.searchError(errorCode) : errorDb.searchSimilarErrors(query);
    }
    async query(query, mode = "quick") {
        const errorCode = query.match(/\b([A-Z]?\d{3,5})\b/)?.[1] ?? null;
        if (/\b(?:error|undeclared|failed|invalid)\b/i.test(query)) {
            const dbResults = this.searchErrorDatabase(query, errorCode);
            if (dbResults.length > 0) {
                const top = dbResults[0];
                const answer = [
                    `Tìm thấy lỗi đã ghi nhận: ${top.error_code} - ${top.error_message}`,
                    top.solution ? `\nCách xử lý:\n${top.solution}` : "",
                    top.related_docs ? `\nTài liệu liên quan:\n${top.related_docs}` : "",
                ].join("\n");
                return {
                    type: mode,
                    answer,
                    reference: "error-db",
                    estimatedTokens: Math.ceil(answer.length / 4),
                };
            }
        }
        const results = this.searchEngine.search(query, mode === "quick" ? 3 : 5);
        if (!results.length) {
            return {
                type: mode,
                answer: `Không tìm thấy tài liệu phù hợp cho: ${query}`,
                reference: "none",
                estimatedTokens: 80,
            };
        }
        const doc = this.docsDb.getById(results[0].docId);
        if (!doc) {
            return {
                type: mode,
                answer: `Tìm thấy kết quả nhưng không đọc được tài liệu: ${results[0].docId}`,
                reference: results[0].docId,
                estimatedTokens: 100,
            };
        }
        const answer = mode === "detailed" ? formatDocDetailed(doc) : formatDocQuick(doc);
        return {
            type: mode,
            answer,
            reference: doc.docId,
            relatedDocs: results.slice(1).map((result) => result.docId),
            estimatedTokens: Math.ceil(answer.length / 4),
        };
    }
}
