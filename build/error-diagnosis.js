const MIGRATION_HINTS = [
    {
        pattern: /undeclared identifier ['"]?ResultCode['"]?/i,
        message: "Trong CTrade MQL5 thường dùng ResultRetcode() thay cho ResultCode().",
        query: "CTrade ResultRetcode",
    },
    {
        pattern: /undeclared identifier ['"]?MarketInfo['"]?/i,
        message: "MarketInfo là kiểu MQL4; trong MQL5 dùng SymbolInfoInteger/SymbolInfoDouble.",
        query: "SymbolInfoInteger SYMBOL_SPREAD",
    },
    {
        pattern: /undeclared identifier ['"]?OrderSend['"]?/i,
        message: "Kiểm tra include, scope, hoặc chữ ký OrderSend với MqlTradeRequest/MqlTradeResult.",
        query: "OrderSend MqlTradeRequest MqlTradeResult",
    },
    {
        pattern: /undeclared identifier ['"]?OrderClose['"]?/i,
        message: "OrderClose là MQL4; trong MQL5 dùng CTrade::PositionClose() hoặc OrderSend với TRADE_ACTION_DEAL.",
        query: "CTrade PositionClose",
    },
    {
        pattern: /undeclared identifier ['"]?OrderModify['"]?/i,
        message: "OrderModify là MQL4; trong MQL5 dùng CTrade::PositionModify() hoặc CTrade::OrderModify().",
        query: "CTrade PositionModify OrderModify",
    },
    {
        pattern: /undeclared identifier ['"]?OrderSelect['"]?/i,
        message: "OrderSelect MQL4 khác MQL5. Trong MQL5 dùng PositionSelect(), PositionGetTicket() hoặc OrderGetTicket().",
        query: "PositionSelect PositionGetTicket",
    },
    {
        pattern: /undeclared identifier ['"]?OrderProfit['"]?/i,
        message: "OrderProfit là MQL4; trong MQL5 dùng PositionGetDouble(POSITION_PROFIT).",
        query: "PositionGetDouble POSITION_PROFIT",
    },
    {
        pattern: /undeclared identifier ['"]?OrderLots['"]?/i,
        message: "OrderLots là MQL4; trong MQL5 dùng PositionGetDouble(POSITION_VOLUME).",
        query: "PositionGetDouble POSITION_VOLUME",
    },
    {
        pattern: /undeclared identifier ['"]?OrderMagicNumber['"]?/i,
        message: "OrderMagicNumber là MQL4; trong MQL5 dùng PositionGetInteger(POSITION_MAGIC).",
        query: "PositionGetInteger POSITION_MAGIC",
    },
    {
        pattern: /undeclared identifier ['"]?OrderOpenPrice['"]?/i,
        message: "OrderOpenPrice là MQL4; trong MQL5 dùng PositionGetDouble(POSITION_PRICE_OPEN).",
        query: "PositionGetDouble POSITION_PRICE_OPEN",
    },
    {
        pattern: /undeclared identifier ['"]?OrderStopLoss['"]?/i,
        message: "OrderStopLoss là MQL4; trong MQL5 dùng PositionGetDouble(POSITION_SL).",
        query: "PositionGetDouble POSITION_SL",
    },
    {
        pattern: /undeclared identifier ['"]?OrderTakeProfit['"]?/i,
        message: "OrderTakeProfit là MQL4; trong MQL5 dùng PositionGetDouble(POSITION_TP).",
        query: "PositionGetDouble POSITION_TP",
    },
    {
        pattern: /undeclared identifier ['"]?OrderTicket['"]?/i,
        message: "OrderTicket là MQL4; trong MQL5 dùng PositionGetTicket() hoặc OrderGetTicket().",
        query: "PositionGetTicket OrderGetTicket",
    },
    {
        pattern: /undeclared identifier ['"]?OrderSymbol['"]?/i,
        message: "OrderSymbol là MQL4; trong MQL5 dùng PositionGetString(POSITION_SYMBOL).",
        query: "PositionGetString POSITION_SYMBOL",
    },
    {
        pattern: /undeclared identifier ['"]?AccountFreeMargin['"]?/i,
        message: "AccountFreeMargin là MQL4; trong MQL5 dùng AccountInfoDouble(ACCOUNT_MARGIN_FREE).",
        query: "AccountInfoDouble ACCOUNT_MARGIN_FREE",
    },
    {
        pattern: /undeclared identifier ['"]?AccountBalance['"]?/i,
        message: "AccountBalance là MQL4; trong MQL5 dùng AccountInfoDouble(ACCOUNT_BALANCE).",
        query: "AccountInfoDouble ACCOUNT_BALANCE",
    },
    {
        pattern: /undeclared identifier ['"]?Ask['"]?/i,
        message: "Ask là biến toàn cục MQL4; trong MQL5 dùng SymbolInfoDouble(_Symbol, SYMBOL_ASK).",
        query: "SymbolInfoDouble SYMBOL_ASK",
    },
    {
        pattern: /undeclared identifier ['"]?Bid['"]?/i,
        message: "Bid là biến toàn cục MQL4; trong MQL5 dùng SymbolInfoDouble(_Symbol, SYMBOL_BID).",
        query: "SymbolInfoDouble SYMBOL_BID",
    },
    {
        pattern: /undeclared identifier ['"]?WindowExpertName['"]?/i,
        message: "WindowExpertName là MQL4; trong MQL5 dùng MQLInfoString(MQL_PROGRAM_NAME).",
        query: "MQLInfoString MQL_PROGRAM_NAME",
    },
];
export function parseCompileErrors(text) {
    const pattern = /^(.+?)\((\d+),(\d+)\)\s*:\s*error\s+([A-Z]?\d+)\s*:\s*(.+)$/gim;
    const errors = [];
    let match;
    while ((match = pattern.exec(text)) !== null) {
        errors.push({
            file: match[1],
            line: Number(match[2]),
            column: Number(match[3]),
            code: match[4],
            message: match[5].trim(),
        });
    }
    return errors;
}
export function migrationHintsFor(error) {
    return MIGRATION_HINTS
        .filter((hint) => hint.pattern.test(error.message))
        .map(({ message, query }) => ({ message, query }));
}
