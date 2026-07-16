import { access, readdir } from "fs/promises";
import { join, resolve } from "path";
import { DocEntry, DocSource } from "./types.js";

export interface DocRoot {
  key: DocSource;
  abs: string;
}

export async function existingDocRoots(baseDir: string): Promise<DocRoot[]> {
  const candidates: DocRoot[] = [
    { key: "MQL5_HELP", abs: resolve(baseDir, "MQL5_HELP") },
    { key: "MQL5_Algo_Book", abs: resolve(baseDir, "MQL5_Algo_Book") },
    { key: "Neural_Networks_Book", abs: resolve(baseDir, "Neural_Networks_Book") },
  ];

  const roots: DocRoot[] = [];
  for (const candidate of candidates) {
    try {
      await access(candidate.abs);
      roots.push(candidate);
    } catch {
      // Missing optional doc roots are allowed.
    }
  }
  return roots;
}

export async function walkDocs(root: DocRoot, baseRel = ""): Promise<DocEntry[]> {
  const entries: DocEntry[] = [];
  const dir = join(root.abs, baseRel);
  const dirents = await readdir(dir, { withFileTypes: true });

  for (const dirent of dirents) {
    const relPath = join(baseRel, dirent.name);
    const absPath = join(root.abs, relPath);
    if (dirent.isDirectory()) {
      entries.push(...await walkDocs(root, relPath));
    } else if (/\.(htm|html|md)$/i.test(dirent.name)) {
      entries.push({ absPath, relPath, source: root.key });
    }
  }

  return entries;
}
