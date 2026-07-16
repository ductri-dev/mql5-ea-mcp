#!/usr/bin/env node
/**
 * MQL5 EA MCP Server
 * Entry point: Khởi tạo server và đăng ký tools
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema, } from "@modelcontextprotocol/sdk/types.js";
import { listTools, callTool, closeDocsDb } from "./mcp-tools.js";
import { closeErrorDb } from "./error-db.js";
const server = new Server({
    name: "mql5-ea-mcp",
    version: "1.4.0",
}, {
    capabilities: {
        tools: {},
    },
});
// Đăng ký danh sách công cụ
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return listTools();
});
// Xử lý cuộc gọi công cụ
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    return callTool(name, args);
});
// Chạy server
async function main() {
    console.error("🚀 MQL5 EA MCP Server đang khởi động...");
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("✅ Server đã sẵn sàng, đang đợi kết nối stdio...");
    const cleanup = () => {
        console.error("🛑 Đang đóng server và dọn dẹp tài nguyên...");
        closeDocsDb();
        closeErrorDb();
        process.exit(0);
    };
    process.on("SIGINT", cleanup);
    process.on("SIGTERM", cleanup);
}
main().catch((error) => {
    console.error("❌ Khởi động thất bại:", error);
    closeDocsDb();
    closeErrorDb();
    process.exit(1);
});
