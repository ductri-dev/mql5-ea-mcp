import Database from "better-sqlite3";
import { readFile, stat } from "fs/promises";
import { extractHtmlDoc } from "./html-extractor.js";
import { existingDocRoots, walkDocs } from "./roots.js";
function escapeFtsToken(token) {
    return token.replace(/"/g, "\"\"");
}
function buildFtsMatchQuery(query) {
    const terms = query
        .replace(/[^\p{L}\p{N}_]+/gu, " ")
        .split(/\s+/)
        .map((term) => term.trim())
        .filter((term) => term.length > 1)
        .slice(0, 12);
    return terms.map((term) => `"${escapeFtsToken(term)}"`).join(" OR ");
}
export class DocsDatabase {
    db;
    constructor(dbPath) {
        this.db = new Database(dbPath);
        this.db.pragma("journal_mode = WAL");
        this.ensureSchema();
    }
    ensureSchema() {
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY,
        doc_id TEXT UNIQUE NOT NULL,
        source TEXT NOT NULL,
        rel_path TEXT NOT NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        headings TEXT NOT NULL,
        aliases TEXT NOT NULL,
        summary TEXT NOT NULL,
        syntax TEXT,
        parameters TEXT,
        returns TEXT,
        example TEXT,
        notes TEXT NOT NULL,
        content_text TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS document_files (
        doc_id TEXT PRIMARY KEY,
        source TEXT NOT NULL,
        rel_path TEXT NOT NULL,
        mtime_ms REAL NOT NULL,
        size INTEGER NOT NULL
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS documents_fts USING fts5(
        title,
        category,
        headings,
        aliases,
        summary,
        content_text,
        content='documents',
        content_rowid='id',
        tokenize='unicode61'
      );
    `);
    }
    clear() {
        this.db.exec("DELETE FROM documents_fts; DELETE FROM document_files; DELETE FROM documents;");
    }
    insert(doc) {
        const stmt = this.db.prepare(`
      INSERT INTO documents (
        doc_id, source, rel_path, title, category, headings, aliases, summary,
        syntax, parameters, returns, example, notes, content_text
      ) VALUES (
        @docId, @source, @relPath, @title, @category, @headings, @aliases, @summary,
        @syntax, @parameters, @returns, @example, @notes, @contentText
      )
    `);
        const result = stmt.run({
            ...doc,
            headings: JSON.stringify(doc.headings),
            aliases: JSON.stringify(doc.aliases),
            notes: JSON.stringify(doc.notes),
        });
        this.db.prepare(`
      INSERT INTO documents_fts(rowid, title, category, headings, aliases, summary, content_text)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(result.lastInsertRowid, doc.title, doc.category, doc.headings.join(" "), doc.aliases.join(" "), doc.summary, doc.contentText);
    }
    upsertMeta(meta) {
        this.db.prepare(`
      INSERT INTO document_files (doc_id, source, rel_path, mtime_ms, size)
      VALUES (@docId, @source, @relPath, @mtimeMs, @size)
      ON CONFLICT(doc_id) DO UPDATE SET
        source = excluded.source,
        rel_path = excluded.rel_path,
        mtime_ms = excluded.mtime_ms,
        size = excluded.size
    `).run(meta);
    }
    async readDoc(entry) {
        const [html, fileStat] = await Promise.all([
            readFile(entry.absPath, "utf8"),
            stat(entry.absPath),
        ]);
        const doc = extractHtmlDoc({ ...entry, html });
        return {
            doc,
            meta: {
                docId: doc.docId,
                source: entry.source,
                relPath: entry.relPath.replace(/\\/g, "/"),
                mtimeMs: fileStat.mtimeMs,
                size: fileStat.size,
            },
        };
    }
    async rebuildFromRoot(baseDir) {
        const docs = [];
        for (const root of await existingDocRoots(baseDir)) {
            for (const entry of await walkDocs(root)) {
                docs.push(await this.readDoc(entry));
            }
        }
        const rebuild = this.db.transaction((items) => {
            this.clear();
            for (const item of items) {
                this.insert(item.doc);
                this.upsertMeta(item.meta);
            }
        });
        rebuild(docs);
        return docs.length;
    }
    async needsRebuild(baseDir) {
        let expectedCount = 0;
        for (const root of await existingDocRoots(baseDir)) {
            for (const entry of await walkDocs(root)) {
                expectedCount++;
                const docId = `${entry.source}:${entry.relPath.replace(/\\/g, "/")}`;
                const existing = this.db.prepare(`
          SELECT mtime_ms as mtimeMs, size
          FROM document_files
          WHERE doc_id = ?
        `).get(docId);
                if (!existing)
                    return true;
                const fileStat = await stat(entry.absPath);
                if (existing.size !== fileStat.size || Math.abs(existing.mtimeMs - fileStat.mtimeMs) > 1) {
                    return true;
                }
            }
        }
        const indexedCount = this.db.prepare("SELECT COUNT(*) as count FROM document_files").get();
        return indexedCount.count !== expectedCount;
    }
    async rebuildIfNeeded(baseDir) {
        if (!(await this.needsRebuild(baseDir))) {
            const row = this.db.prepare("SELECT COUNT(*) as count FROM documents").get();
            return { rebuilt: false, count: row.count };
        }
        const count = await this.rebuildFromRoot(baseDir);
        return { rebuilt: true, count };
    }
    search(query, limit = 10) {
        const ftsQuery = buildFtsMatchQuery(query);
        if (!ftsQuery)
            return [];
        const stmt = this.db.prepare(`
      SELECT
        d.doc_id as docId,
        d.source,
        d.rel_path as relPath,
        d.title,
        d.category,
        d.summary,
        bm25(documents_fts, 8.0, 2.0, 2.0, 6.0, 4.0, 1.0) * -1 as score
      FROM documents_fts
      JOIN documents d ON d.id = documents_fts.rowid
      WHERE documents_fts MATCH ?
      ORDER BY score DESC
      LIMIT ?
    `);
        const results = stmt.all(ftsQuery, limit);
        if (results.length > 0)
            return results;
        return this.db.prepare(`
      SELECT
        doc_id as docId,
        source,
        rel_path as relPath,
        title,
        category,
        summary,
        0 as score
      FROM documents
      WHERE lower(title || ' ' || aliases || ' ' || summary || ' ' || content_text) LIKE lower(?)
      ORDER BY title ASC
      LIMIT ?
    `).all(`%${query}%`, limit);
    }
    countDocuments() {
        const row = this.db.prepare("SELECT COUNT(*) as count FROM documents").get();
        return row.count;
    }
    getById(docId) {
        const row = this.db.prepare("SELECT * FROM documents WHERE doc_id = ?").get(docId);
        if (!row)
            return undefined;
        return {
            docId: row.doc_id,
            source: row.source,
            relPath: row.rel_path,
            title: row.title,
            category: row.category,
            headings: JSON.parse(row.headings),
            syntax: row.syntax || undefined,
            parameters: row.parameters || undefined,
            returns: row.returns || undefined,
            example: row.example || undefined,
            notes: JSON.parse(row.notes),
            summary: row.summary,
            contentText: row.content_text,
            aliases: JSON.parse(row.aliases),
        };
    }
    findByReference(reference) {
        const raw = reference.trim();
        if (!raw)
            return undefined;
        const clean = raw.replace(/\.(htm|html|md)$/i, "");
        const lowerRaw = raw.toLowerCase();
        const lowerClean = clean.toLowerCase();
        const exact = this.getById(raw) || this.getById(clean);
        if (exact)
            return exact;
        const row = this.db.prepare(`
      SELECT doc_id FROM documents
      WHERE lower(doc_id) = ?
         OR lower(rel_path) = ?
         OR lower(rel_path) = ?
         OR lower(rel_path) LIKE ?
         OR lower(rel_path) LIKE ?
         OR lower(title) = ?
      LIMIT 1
    `).get(lowerRaw, lowerRaw, lowerClean, `%/${lowerRaw}`, `%/${lowerClean}`, lowerClean);
        if (row)
            return this.getById(row.doc_id);
        const aliasRow = this.db.prepare(`
      SELECT doc_id FROM documents, json_each(documents.aliases)
      WHERE lower(json_each.value) = ?
      LIMIT 1
    `).get(lowerClean);
        return aliasRow ? this.getById(aliasRow.doc_id) : undefined;
    }
    listCategories() {
        return this.db.prepare(`
      SELECT source, category, COUNT(*) as count
      FROM documents
      GROUP BY source, category
      ORDER BY source ASC, count DESC, category ASC
    `).all();
    }
    listByCategory(category, limit = 50) {
        return this.db.prepare(`
      SELECT
        doc_id as docId,
        source,
        rel_path as relPath,
        title,
        category,
        summary,
        0 as score
      FROM documents
      WHERE lower(category) = lower(?)
      ORDER BY title ASC
      LIMIT ?
    `).all(category, limit);
    }
    close() {
        this.db.close();
    }
}
