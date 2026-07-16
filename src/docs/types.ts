export type DocSource = "MQL5_HELP" | "MQL5_Algo_Book" | "Neural_Networks_Book";

export interface DocEntry {
  absPath: string;
  relPath: string;
  source: DocSource;
}

export interface ExtractedDoc {
  docId: string;
  source: DocSource;
  relPath: string;
  title: string;
  category: string;
  headings: string[];
  syntax?: string;
  parameters?: string;
  returns?: string;
  example?: string;
  notes: string[];
  summary: string;
  contentText: string;
  aliases: string[];
}
