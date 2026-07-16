import { mkdir, rm, writeFile } from "fs/promises";
import { join } from "path";
import { DocsDatabase } from "./docs-db.js";
import { fingerprintDocs, PREBUILT_INDEX_FILE, PREBUILT_MANIFEST_FILE, } from "./prebuilt-index.js";
export async function buildPrebuiltIndex(options) {
    const schemaVersion = options.schemaVersion ?? 1;
    await mkdir(options.dataDir, { recursive: true });
    const dbPath = join(options.dataDir, PREBUILT_INDEX_FILE);
    await Promise.all([
        rm(dbPath, { force: true }),
        rm(`${dbPath}-wal`, { force: true }),
        rm(`${dbPath}-shm`, { force: true }),
    ]);
    const db = new DocsDatabase(dbPath);
    try {
        const documentCount = await db.rebuildFromRoot(options.baseDir);
        const manifest = {
            schemaVersion,
            corpusHash: await fingerprintDocs(options.baseDir),
            documentCount,
        };
        await writeFile(join(options.dataDir, PREBUILT_MANIFEST_FILE), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
        return manifest;
    }
    finally {
        db.close();
    }
}
