import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { buildPrebuiltIndex } from "../docs/build-prebuilt-index.js";
const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..", "..");
const manifest = await buildPrebuiltIndex({
    baseDir: projectRoot,
    dataDir: resolve(projectRoot, "data"),
});
console.error(`📚 Built prebuilt documentation index: ${manifest.documentCount} documents (${manifest.corpusHash})`);
