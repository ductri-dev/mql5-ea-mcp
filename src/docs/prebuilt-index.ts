import { createHash } from "crypto";
import { copyFile, mkdir, readFile, rename, rm, stat } from "fs/promises";
import { join } from "path";
import { existingDocRoots, walkDocs } from "./roots.js";

export const PREBUILT_INDEX_FILE = "docs_index.sqlite";
export const PREBUILT_MANIFEST_FILE = "docs_index.manifest.json";

export interface IndexManifest {
  schemaVersion: number;
  corpusHash: string;
  documentCount: number;
}

export interface PrebuiltIndexOptions {
  dataDir: string;
  cacheDir: string;
}

export interface InstalledIndex {
  dbPath: string;
  manifest: IndexManifest;
  installed: boolean;
}

export async function fingerprintDocs(baseDir: string): Promise<string> {
  const hash = createHash("sha256");
  for (const root of await existingDocRoots(baseDir)) {
    const docs = await walkDocs(root);
    docs.sort((left, right) => left.relPath.localeCompare(right.relPath));
    for (const doc of docs) {
      hash.update(`${doc.source}:${doc.relPath.replace(/\\/g, "/")}\0`);
      hash.update(await readFile(doc.absPath));
    }
  }
  return hash.digest("hex");
}

function isManifest(value: unknown): value is IndexManifest {
  if (!value || typeof value !== "object") return false;
  const manifest = value as Record<string, unknown>;
  return Number.isInteger(manifest.schemaVersion)
    && (manifest.schemaVersion as number) > 0
    && typeof manifest.corpusHash === "string"
    && /^[a-f0-9]{64}$/i.test(manifest.corpusHash)
    && Number.isInteger(manifest.documentCount)
    && (manifest.documentCount as number) >= 0;
}

export async function readIndexManifest(dataDir: string): Promise<IndexManifest> {
  const manifestPath = join(dataDir, PREBUILT_MANIFEST_FILE);
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Cannot read prebuilt index manifest at ${manifestPath}: ${message}`);
  }

  if (!isManifest(parsed)) {
    throw new Error(`Invalid prebuilt index manifest at ${manifestPath}`);
  }
  return parsed;
}

function cacheFilename(manifest: IndexManifest): string {
  return `docs-v${manifest.schemaVersion}-${manifest.corpusHash}.sqlite`;
}

async function fileExists(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

export async function installPrebuiltIndex(options: PrebuiltIndexOptions): Promise<InstalledIndex> {
  const manifest = await readIndexManifest(options.dataDir);
  const sourcePath = join(options.dataDir, PREBUILT_INDEX_FILE);
  if (!(await fileExists(sourcePath))) {
    throw new Error(`Bundled documentation index is missing at ${sourcePath}. Reinstall mql5-ea-mcp.`);
  }

  await mkdir(options.cacheDir, { recursive: true });
  const dbPath = join(options.cacheDir, cacheFilename(manifest));
  if (await fileExists(dbPath)) {
    return { dbPath, manifest, installed: false };
  }

  const tempPath = `${dbPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    await copyFile(sourcePath, tempPath);
    if (await fileExists(dbPath)) {
      return { dbPath, manifest, installed: false };
    }
    await rename(tempPath, dbPath);
    return { dbPath, manifest, installed: true };
  } finally {
    await rm(tempPath, { force: true });
  }
}
