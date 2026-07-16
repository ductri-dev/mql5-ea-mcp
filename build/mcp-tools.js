import { fileURLToPath } from "url";
import { dirname, resolve, join } from "path";
import { homedir } from "os";
import { DocsDatabase } from "./docs/docs-db.js";
import { SearchEngine } from "./docs/search-engine.js";
import { SmartQueryEngine } from "./smart-query.js";
import { getErrorDb } from "./error-db.js";
import { formatSearchResults } from "./docs/formatter.js";
import { truncate } from "./utils/text.js";
import { parseCompileErrors, migrationHintsFor } from "./error-diagnosis.js";
import { installPrebuiltIndex } from "./docs/prebuilt-index.js";
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = resolve(__dirname, "..");
let docsDb = null;
let searchEngine = null;
let smartQueryEngine = null;
let docsInitPromise = null;
async function initDocs() {
    if (docsDb && searchEngine && smartQueryEngine) {
        return { db: docsDb, engine: searchEngine, smart: smartQueryEngine };
    }
    docsInitPromise ??= initDocsOnce().catch((error) => {
        docsInitPromise = null;
        throw error;
    });
    return docsInitPromise;
}
async function initDocsOnce() {
    const dataDir = process.env.MQL5_EA_DATA_DIR ?? join(projectRoot, "data");
    const cacheRoot = process.env.MQL5_EA_CACHE_DIR ?? join(homedir(), ".mql5-ea-mcp");
    const installedIndex = await installPrebuiltIndex({
        dataDir,
        cacheDir: join(cacheRoot, "indexes"),
    });
    const database = new DocsDatabase(installedIndex.dbPath);
    if (database.countDocuments() !== installedIndex.manifest.documentCount) {
        database.close();
        throw new Error(`Prebuilt index document count does not match its manifest at ${installedIndex.dbPath}. Reinstall mql5-ea-mcp.`);
    }
    docsDb = database;
    searchEngine = new SearchEngine(database);
    smartQueryEngine = new SmartQueryEngine(searchEngine, database);
    const action = installedIndex.installed ? "installed" : "loaded";
    console.error(`📚 Prebuilt docs index ${action}: ${installedIndex.manifest.documentCount} documents at ${installedIndex.dbPath}`);
    return { db: database, engine: searchEngine, smart: smartQueryEngine };
}
export function closeDocsDb() {
    if (docsDb) {
        docsDb.close();
        docsDb = null;
        searchEngine = null;
        smartQueryEngine = null;
    }
    docsInitPromise = null;
}
function formatDocFull(doc) {
    const parts = [`📄 ${doc.relPath} (${doc.source})`, "=".repeat(60), "", `# ${doc.title}`, "", doc.summary];
    if (doc.syntax)
        parts.push("", "## Cú pháp", doc.syntax);
    if (doc.parameters)
        parts.push("", "## Tham số", truncate(doc.parameters, 1200));
    if (doc.returns)
        parts.push("", "## Giá trị trả về", truncate(doc.returns, 800));
    if (doc.example)
        parts.push("", "## Ví dụ", "```mql5", truncate(doc.example, 1500), "```");
    if (doc.notes.length)
        parts.push("", "## Lưu ý", ...doc.notes.map((note) => `- ${truncate(note, 800)}`));
    parts.push("", "## Nội dung chi tiết", truncate(doc.contentText, 15000));
    parts.push("", "=".repeat(60));
    return parts.join("\n");
}
async function getDoc(filename) {
    const { db: docsDb, engine: searchEngine } = await initDocs();
    const doc = docsDb.findByReference(filename);
    if (!doc) {
        const results = searchEngine.search(filename, 5);
        const searchResultText = formatSearchResults(filename, results);
        return `❌ Không tìm thấy tài liệu cho: ${filename}\n\n${searchResultText}`;
    }
    return formatDocFull(doc);
}
async function browseCategories(category, limit = 50) {
    const { db: docsDb } = await initDocs();
    if (!category) {
        const categories = docsDb.listCategories();
        if (categories.length === 0) {
            return "📚 Không tìm thấy danh mục tài liệu nào trong database. Vui lòng kiểm tra lại quá trình index.";
        }
        let result = "📚 Danh mục tài liệu MQL5\n" + "=".repeat(60) + "\n\n";
        for (const item of categories) {
            result += `📁 [${item.source}] ${item.category}: ${item.count} tài liệu\n`;
        }
        result += "\n💡 Sử dụng tham số category để xem chi tiết danh mục.";
        return result;
    }
    const results = docsDb.listByCategory(category, limit);
    if (results.length === 0) {
        const categories = docsDb.listCategories();
        const available = Array.from(new Set(categories.map((c) => c.category))).join(", ");
        return `❌ Không tìm thấy tài liệu nào trong danh mục: ${category}\n\nCác danh mục hiện có: ${available}`;
    }
    let result = `📁 Danh mục: ${category.toUpperCase()}\n${"=".repeat(60)}\n\n`;
    results.forEach((doc) => {
        result += `  • ${doc.title} (${doc.source}/${doc.relPath})\n`;
    });
    return result;
}
export function listTools() {
    return {
        tools: [
            {
                name: "smart_query",
                description: "🎯 Công cụ truy vấn thông minh (Khuyến nghị): Nhập thông tin lỗi, tên hàm hoặc câu hỏi để tự động tìm kiếm và trả về câu trả lời rút gọn. Hoàn toàn chạy cục bộ, không tốn chi phí API, tiết kiệm hơn 80% token. Thích hợp cho: Chẩn đoán lỗi, tra cứu hàm, học nhanh.",
                inputSchema: {
                    type: "object",
                    properties: {
                        query: {
                            type: "string",
                            description: "Nội dung truy vấn: 1) Thông báo lỗi như 'error 256: undeclared identifier ResultCode' 2) Tên hàm như 'OrderSend' 3) Tên lớp như 'CTrade' 4) Câu hỏi như 'how to send order'",
                        },
                        mode: {
                            type: "string",
                            enum: ["quick", "detailed"],
                            description: "Chế độ trả về: quick=Trả lời rút gọn (~500 tokens, khuyến nghị), detailed=Giải thích chi tiết (~1500 tokens)",
                            default: "quick",
                        },
                    },
                    required: ["query"],
                },
            },
            {
                name: "search",
                description: "Tìm kiếm tài liệu MQL5 (tên hàm, tên lớp, từ khóa). Trả về danh sách tài liệu, cần gọi tiếp công cụ get để lấy nội dung. Để có câu trả lời trực tiếp, hãy dùng smart_query.",
                inputSchema: {
                    type: "object",
                    properties: {
                        query: {
                            type: "string",
                            description: "Từ khóa tìm kiếm hoặc văn bản lỗi",
                        },
                        limit: {
                            type: "number",
                            description: "Số lượng kết quả tối đa trả về",
                            default: 10,
                        },
                    },
                    required: ["query"],
                },
            },
            {
                name: "get",
                description: "Lấy nội dung chi tiết của tài liệu được chỉ định (đầy đủ HTML, ~3000 tokens). Để có câu trả lời rút gọn, hãy dùng smart_query.",
                inputSchema: {
                    type: "object",
                    properties: {
                        filename: {
                            type: "string",
                            description: "Tên tài liệu (có thể không kèm phần mở rộng)",
                        },
                    },
                    required: ["filename"],
                },
            },
            {
                name: "browse",
                description: "Duyệt danh mục tài liệu MQL5 từ index thực tế.",
                inputSchema: {
                    type: "object",
                    properties: {
                        category: {
                            type: "string",
                            description: "Tên danh mục (tùy chọn)",
                        },
                        limit: {
                            type: "number",
                            description: "Số lượng tài liệu tối đa trả về",
                            default: 50,
                        },
                    },
                },
            },
            {
                name: "log_error",
                description: "📝 Ghi nhận lỗi biên dịch MQL5 vào cơ sở dữ liệu cục bộ. Dùng để thu thập các lỗi thường gặp và giải pháp, giúp tra cứu nhanh khi gặp lại lỗi đó.",
                inputSchema: {
                    type: "object",
                    properties: {
                        error_code: {
                            type: "string",
                            description: "Mã lỗi (ví dụ: E512, E308)",
                        },
                        error_message: {
                            type: "string",
                            description: "Thông báo lỗi đầy đủ",
                        },
                        file_path: {
                            type: "string",
                            description: "Đường dẫn tệp xảy ra lỗi (tùy chọn, vì lý do bảo mật)",
                        },
                        solution: {
                            type: "string",
                            description: "Mô tả giải pháp xử lý (tùy chọn)",
                        },
                        related_docs: {
                            type: "string",
                            description: "Danh sách tài liệu liên quan dưới dạng mảng JSON (tùy chọn)",
                        },
                    },
                    required: ["error_code", "error_message"],
                },
            },
            {
                name: "list_common_errors",
                description: "📊 Liệt kê các lỗi biên dịch MQL5 thường gặp nhất (sắp xếp theo tần suất xuất hiện). Giúp nhanh chóng nắm bắt các vấn đề thường gặp.",
                inputSchema: {
                    type: "object",
                    properties: {
                        limit: {
                            type: "number",
                            description: "Số lượng lỗi tối đa trả về (mặc định 10)",
                            default: 10,
                        },
                    },
                },
            },
            {
                name: "manage_error_db",
                description: "🔧 Quản lý cơ sở dữ liệu lỗi: Xuất/nhập bản ghi lỗi, xem thông tin thống kê. Hỗ trợ chia sẻ cơ sở dữ liệu lỗi trong nhóm.",
                inputSchema: {
                    type: "object",
                    properties: {
                        action: {
                            type: "string",
                            enum: ["export", "import", "stats"],
                            description: "Loại thao tác: export=xuất ra JSON, import=nhập từ JSON, stats=xem thống kê",
                        },
                        data: {
                            type: "string",
                            description: "Dữ liệu JSON khi nhập (bắt buộc khi action=import)",
                        },
                        anonymize: {
                            type: "boolean",
                            description: "Có loại bỏ đường dẫn tệp khi xuất để bảo vệ quyền riêng tư hay không (mặc định false)",
                            default: false,
                        },
                    },
                    required: ["action"],
                },
            },
            {
                name: "diagnose_error",
                description: "Phân tích log lỗi biên dịch MQL5, gợi ý nguyên nhân và tài liệu liên quan.",
                inputSchema: {
                    type: "object",
                    properties: {
                        log: {
                            type: "string",
                            description: "Nội dung lỗi compile từ MetaEditor hoặc terminal",
                        },
                        limit: {
                            type: "number",
                            description: "Số lỗi tối đa cần phân tích",
                            default: 5,
                        },
                    },
                    required: ["log"],
                },
            },
        ],
    };
}
export async function callTool(name, args) {
    try {
        switch (name) {
            case "smart_query": {
                const { query, mode = "quick" } = args;
                const { smart } = await initDocs();
                const result = await smart.query(query, mode);
                let output = `🔍 Kết quả truy vấn thông minh\n${"=".repeat(60)}\n\n`;
                output += `📝 Truy vấn: ${query}\n`;
                output += `⚙️ Chế độ: ${result.type === "quick" ? "Rút gọn" : "Chi tiết"}\n`;
                output += `📊 Ước lượng token: ~${result.estimatedTokens}\n\n`;
                output += `${"─".repeat(60)}\n\n`;
                output += `💡 Trả lời:\n${result.answer}\n\n`;
                output += `📚 Tài liệu tham khảo: ${result.reference}\n`;
                if (result.relatedDocs && result.relatedDocs.length > 0) {
                    output += `\n🔗 Tài liệu liên quan:\n`;
                    result.relatedDocs.forEach((doc) => {
                        output += `  • ${doc}\n`;
                    });
                }
                return { content: [{ type: "text", text: output }] };
            }
            case "search": {
                const { query, limit = 10 } = args;
                const { engine } = await initDocs();
                const results = engine.search(query, limit);
                const text = formatSearchResults(query, results);
                return { content: [{ type: "text", text }] };
            }
            case "get": {
                const { filename } = args;
                const result = await getDoc(filename);
                return { content: [{ type: "text", text: result }] };
            }
            case "browse": {
                const { category, limit = 50 } = args;
                const result = await browseCategories(category, limit);
                return { content: [{ type: "text", text: result }] };
            }
            case "log_error": {
                const { error_code, error_message, file_path, solution, related_docs } = args;
                const errorDb = getErrorDb();
                const record = errorDb.addError({
                    error_code,
                    error_message,
                    file_path,
                    solution,
                    related_docs,
                });
                let output = `✅ Lỗi đã được ghi nhận vào cơ sở dữ liệu\n${"=".repeat(60)}\n\n`;
                output += `📋 Mã lỗi: ${record.error_code}\n`;
                output += `📝 Thông báo lỗi: ${record.error_message}\n`;
                output += `🔢 Số lần xuất hiện: ${record.occurrence_count}\n`;
                output += `📅 Lần đầu gặp: ${record.first_seen}\n`;
                output += `📅 Lần cuối gặp: ${record.last_seen}\n`;
                if (record.solution) {
                    output += `\n💡 Giải pháp:\n${record.solution}\n`;
                }
                if (record.related_docs) {
                    output += `\n📚 Tài liệu liên quan:\n${record.related_docs}\n`;
                }
                output += `\n💾 Đường dẫn cơ sở dữ liệu: ${errorDb.getStats().dbPath}`;
                return { content: [{ type: "text", text: output }] };
            }
            case "list_common_errors": {
                const { limit = 10 } = args;
                const errorDb = getErrorDb();
                const commonErrors = errorDb.listCommonErrors(limit);
                if (commonErrors.length === 0) {
                    return {
                        content: [{
                                type: "text",
                                text: "📊 Cơ sở dữ liệu lỗi trống\n\n💡 Gợi ý: Sử dụng công cụ log_error để ghi nhận lỗi biên dịch."
                            }]
                    };
                }
                let output = `📊 Các lỗi biên dịch MQL5 thường gặp nhất (TOP ${commonErrors.length})\n${"=".repeat(60)}\n\n`;
                commonErrors.forEach((error, index) => {
                    output += `${index + 1}. ${error.error_code} - ${error.error_message}\n`;
                    output += `   🔢 Số lần xuất hiện: ${error.occurrence_count}\n`;
                    output += `   📅 Lần cuối gặp: ${error.last_seen}\n`;
                    if (error.solution) {
                        const shortSolution = error.solution.length > 100
                            ? error.solution.substring(0, 100) + "..."
                            : error.solution;
                        output += `   💡 Giải pháp: ${shortSolution}\n`;
                    }
                    output += `\n`;
                });
                const stats = errorDb.getStats();
                output += `${"─".repeat(60)}\n`;
                output += `📈 Thống kê:\n`;
                output += `  • Tổng số loại lỗi: ${stats.totalErrors}\n`;
                output += `  • Tổng số lần xuất hiện: ${stats.totalOccurrences}\n`;
                output += `  • Đường dẫn cơ sở dữ liệu: ${stats.dbPath}\n`;
                return { content: [{ type: "text", text: output }] };
            }
            case "manage_error_db": {
                const { action, data, anonymize = false } = args;
                const errorDb = getErrorDb();
                if (action === "export") {
                    const jsonData = errorDb.exportErrors(anonymize);
                    let output = `📤 Xuất cơ sở dữ liệu lỗi thành công\n${"=".repeat(60)}\n\n`;
                    if (anonymize) {
                        output += `🔒 Chế độ riêng tư: Đã loại bỏ thông tin đường dẫn tệp\n\n`;
                    }
                    output += `📊 Dữ liệu xuất:\n`;
                    output += `\`\`\`json\n${jsonData}\n\`\`\`\n\n`;
                    output += `💡 Gợi ý: Sao chép dữ liệu JSON ở trên, sử dụng manage_error_db(action="import") để nhập vào hệ thống khác.`;
                    return { content: [{ type: "text", text: output }] };
                }
                if (action === "import") {
                    if (!data) {
                        return {
                            content: [{ type: "text", text: "❌ Lỗi: Thao tác nhập yêu cầu tham số data (định dạng JSON)" }],
                            isError: true,
                        };
                    }
                    try {
                        const result = errorDb.importErrors(data);
                        let output = `📥 Nhập cơ sở dữ liệu lỗi hoàn tất\n${"=".repeat(60)}\n\n`;
                        output += `✅ Nhập mới: ${result.imported} bản ghi\n`;
                        output += `🔄 Đã cập nhật: ${result.updated} bản ghi\n`;
                        if (result.errors > 0) {
                            output += `⚠️ Thất bại: ${result.errors} bản ghi\n`;
                        }
                        const stats = errorDb.getStats();
                        output += `\n📈 Thống kê cơ sở dữ liệu hiện tại:\n`;
                        output += `  • Tổng số loại lỗi: ${stats.totalErrors}\n`;
                        output += `  • Tổng số lần xuất hiện: ${stats.totalOccurrences}\n`;
                        return { content: [{ type: "text", text: output }] };
                    }
                    catch (error) {
                        const message = error instanceof Error ? error.message : String(error);
                        return {
                            content: [{ type: "text", text: `❌ Nhập thất bại: ${message}` }],
                            isError: true,
                        };
                    }
                }
                if (action === "stats") {
                    const stats = errorDb.getStats();
                    let output = `📈 Thông tin thống kê cơ sở dữ liệu lỗi\n${"=".repeat(60)}\n\n`;
                    output += `📊 Thống kê dữ liệu:\n`;
                    output += `  • Tổng số loại lỗi: ${stats.totalErrors}\n`;
                    output += `  • Tổng số lần xuất hiện: ${stats.totalOccurrences}\n`;
                    output += `  • Trung bình mỗi lỗi: ${stats.totalErrors > 0 ? (stats.totalOccurrences / stats.totalErrors).toFixed(1) : 0} lần\n\n`;
                    output += `💾 Thông tin cơ sở dữ liệu:\n`;
                    output += `  • Đường dẫn: ${stats.dbPath}\n\n`;
                    output += `💡 Gợi ý:\n`;
                    output += `  • Sử dụng list_common_errors để xem các lỗi tần suất cao.\n`;
                    output += `  • Sử dụng manage_error_db(action="export") để xuất thư viện lỗi.\n`;
                    output += `  • Khi dùng smart_query truy vấn lỗi, hệ thống sẽ tự động tìm kiếm trong cơ sở dữ liệu.`;
                    return { content: [{ type: "text", text: output }] };
                }
                throw new Error(`Thao tác không xác định: ${action}`);
            }
            case "diagnose_error": {
                const { log, limit = 5 } = args;
                const errors = parseCompileErrors(log);
                if (errors.length === 0) {
                    return { content: [{ type: "text", text: "✅ Không phát hiện lỗi biên dịch MQL5 nào từ log được cung cấp." }] };
                }
                const { engine } = await initDocs();
                let output = `🩺 Chẩn đoán lỗi biên dịch MQL5 (Tối đa ${limit} lỗi)\n${"=".repeat(60)}\n\n`;
                for (const [index, err] of errors.slice(0, limit).entries()) {
                    output += `${index + 1}. Lỗi trong file [${err.file}] tại dòng ${err.line}, cột ${err.column}:\n`;
                    output += `   ❌ Mã lỗi ${err.code}: ${err.message}\n`;
                    const hints = migrationHintsFor(err);
                    if (hints.length > 0) {
                        output += `   💡 Gợi ý sửa:\n`;
                        for (const hint of hints) {
                            output += `     • ${hint.message}\n`;
                        }
                    }
                    const searchQuery = hints.length > 0 ? hints[0].query : err.message;
                    const searchResults = engine.search(searchQuery, 3);
                    if (searchResults.length > 0) {
                        output += `   🔗 Tài liệu liên quan:\n`;
                        for (const res of searchResults) {
                            output += `     • [${res.title}] (${res.source}/${res.relPath})\n`;
                        }
                    }
                    output += `\n`;
                }
                return { content: [{ type: "text", text: output }] };
            }
            default:
                throw new Error(`Công cụ không xác định: ${name}`);
        }
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
            content: [{ type: "text", text: `❌ Lỗi: ${message}` }],
            isError: true,
        };
    }
}
