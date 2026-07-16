# Prebuilt Documentation Index Distribution Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a prebuilt, versioned SQLite documentation index so students can start the MCP without rebuilding the HTML corpus.

**Architecture:** A release script indexes the source corpus into `data/docs_index.sqlite` and writes a manifest containing the index schema and corpus hash. At runtime, a focused cache module validates those two assets and atomically copies the matching index into the user cache before `DocsDatabase` opens it. The normal MCP path never scans documentation roots.

**Tech Stack:** Node.js 18+, TypeScript, better-sqlite3, SQLite FTS5, Vitest, npm.

## Global Constraints

- Keep all MCP tool names and response contracts unchanged.
- Keep learner runtime fully local and offline after npm installation.
- Raw HTML remains a build input; the published package ships `build/`, `data/`, README, and LICENSE.
- The user cache must be keyed by manifest schema version and corpus fingerprint.
- A missing/corrupt release asset must return an actionable error; it must not silently scan the corpus.

---

## File structure

- `src/docs/prebuilt-index.ts`: manifest validation, cache-key derivation, atomic first-run copy.
- `src/scripts/build-doc-index.ts`: release-time index and manifest generator.
- `src/mcp-tools.ts`: single-flight initialization that opens the cached prebuilt database.
- `package.json`: package contents and release scripts.
- `README.md`: student npm configuration and developer release workflow.
- `tests/prebuilt-index.test.ts`: cache and corruption regression tests.
- `tests/mcp-stdio.test.ts`: protocol-level response test.

### Task 1: Add prebuilt-index cache module

**Files:**
- Create: `src/docs/prebuilt-index.ts`
- Test: `tests/prebuilt-index.test.ts`

**Interfaces:**
- Produces `IndexManifest`, `writeIndexManifest()`, `readIndexManifest()`, and `installPrebuiltIndex()`.
- `installPrebuiltIndex({ dataDir, cacheDir })` resolves to `{ dbPath, manifest, installed }`.

- [ ] **Step 1: Write the failing cache-copy tests**

```ts
it("copies a matching bundled index once and reuses it", async () => {
  const first = await installPrebuiltIndex({ dataDir, cacheDir });
  const second = await installPrebuiltIndex({ dataDir, cacheDir });
  expect(first.installed).toBe(true);
  expect(second.installed).toBe(false);
  expect(second.dbPath).toBe(first.dbPath);
});

it("rejects a malformed manifest", async () => {
  await expect(installPrebuiltIndex({ dataDir, cacheDir })).rejects.toThrow("Invalid prebuilt index manifest");
});
```

- [ ] **Step 2: Run the focused test to verify it fails**

Run: `npx vitest run tests/prebuilt-index.test.ts`

Expected: FAIL because `prebuilt-index.ts` does not exist.

- [ ] **Step 3: Implement manifest parsing and atomic copy**

```ts
export interface IndexManifest {
  schemaVersion: number;
  corpusHash: string;
  documentCount: number;
}

export async function installPrebuiltIndex(options: PrebuiltIndexOptions): Promise<InstalledIndex> {
  const manifest = await readIndexManifest(options.dataDir);
  const dbPath = join(options.cacheDir, `docs-v${manifest.schemaVersion}-${manifest.corpusHash}.sqlite`);
  if (existsSync(dbPath)) return { dbPath, manifest, installed: false };
  await mkdir(options.cacheDir, { recursive: true });
  const tempPath = `${dbPath}.${process.pid}.tmp`;
  await copyFile(join(options.dataDir, "docs_index.sqlite"), tempPath);
  await rename(tempPath, dbPath);
  return { dbPath, manifest, installed: true };
}
```

- [ ] **Step 4: Run the focused test to verify it passes**

Run: `npx vitest run tests/prebuilt-index.test.ts`

Expected: PASS with both cache behaviour and invalid-manifest coverage.

### Task 2: Generate release assets from the corpus

**Files:**
- Create: `src/scripts/build-doc-index.ts`
- Modify: `src/docs/roots.ts`
- Modify: `package.json`
- Test: `tests/prebuilt-index.test.ts`

**Interfaces:**
- Consumes `DocsDatabase.rebuildFromRoot()`, `walkDocs()`, and `writeIndexManifest()`.
- Produces `data/docs_index.sqlite` and `data/docs_index.manifest.json`.

- [ ] **Step 1: Add a failing manifest fingerprint test**

```ts
it("uses a stable SHA-256 corpus fingerprint", async () => {
  await expect(fingerprintDocs(fixtureRoot)).resolves.toMatch(/^[a-f0-9]{64}$/);
  await expect(fingerprintDocs(fixtureRoot)).resolves.toBe(await fingerprintDocs(fixtureRoot));
});
```

- [ ] **Step 2: Run the focused test to verify it fails**

Run: `npx vitest run tests/prebuilt-index.test.ts`

Expected: FAIL because `fingerprintDocs` is not exported.

- [ ] **Step 3: Implement deterministic corpus hashing and the build script**

```ts
export async function fingerprintDocs(baseDir: string): Promise<string> {
  const hash = createHash("sha256");
  for (const root of await existingDocRoots(baseDir)) {
    for (const entry of (await walkDocs(root)).sort((a, b) => a.relPath.localeCompare(b.relPath))) {
      hash.update(`${entry.source}:${entry.relPath}\0`);
      hash.update(await readFile(entry.absPath));
    }
  }
  return hash.digest("hex");
}
```

The script deletes only its known output file, rebuilds the database, fingerprints the corpus, writes schema version `1`, and closes the database in `finally`.

- [ ] **Step 4: Add release scripts and package files**

```json
{
  "files": ["build/", "data/", "README.md", "LICENSE"],
  "scripts": {
    "build:index": "node build/scripts/build-doc-index.js",
    "prepack": "npm run build && npm run build:index"
  }
}
```

- [ ] **Step 5: Build assets and run focused tests**

Run: `npm run build && npm run build:index && npx vitest run tests/prebuilt-index.test.ts`

Expected: PASS and both `data/docs_index.sqlite` and `data/docs_index.manifest.json` exist.

### Task 3: Use the prebuilt index at MCP runtime

**Files:**
- Modify: `src/mcp-tools.ts`
- Test: `tests/mcp-stdio.test.ts`

**Interfaces:**
- Consumes `installPrebuiltIndex({ dataDir, cacheDir })`.
- Produces a single shared `initDocs()` promise and unchanged `callTool()` results.

- [ ] **Step 1: Write a failing protocol test**

```ts
it("lists tools and answers CTrade::Buy through stdio", async () => {
  const session = await startMcpServer({ cacheDir });
  await session.initialize();
  expect((await session.request("tools/list", {})).tools).toHaveLength(8);
  const result = await session.request("tools/call", { name: "smart_query", arguments: { query: "CTrade::Buy" } });
  expect(result.content[0].text).toContain("# Buy");
});
```

- [ ] **Step 2: Run the protocol test to verify it fails**

Run: `npx vitest run tests/mcp-stdio.test.ts`

Expected: FAIL before the test helper/runtime integration exists.

- [ ] **Step 3: Implement single-flight prebuilt initialization**

```ts
let docsInitPromise: Promise<DocsServices> | null = null;

async function initDocs(): Promise<DocsServices> {
  if (docsDb && searchEngine && smartQueryEngine) return { db: docsDb, engine: searchEngine, smart: smartQueryEngine };
  docsInitPromise ??= initDocsOnce().catch((error) => { docsInitPromise = null; throw error; });
  return docsInitPromise;
}
```

`initDocsOnce()` installs `data/docs_index.sqlite` into `~/.mql5-ea-mcp/indexes/`, opens it, verifies its document count equals the manifest, then creates the engines. `closeDocsDb()` resets `docsInitPromise`.

- [ ] **Step 4: Run the protocol and regression tests**

Run: `npm test`

Expected: PASS, with no tool contract changes.

### Task 4: Document and package the learner path

**Files:**
- Modify: `README.md`
- Modify: `QUICK_START_SMART_QUERY.md`
- Test: package inspection command

**Interfaces:**
- Consumes npm package version and `prepack` output.
- Produces copy-pasteable learner configuration for VS Code/Codex-compatible MCP clients.

- [ ] **Step 1: Replace Git URL setup with pinned npm setup**

```json
{
  "mcpServers": {
    "mql5-ea": {
      "command": "npx",
      "args": ["-y", "mql5-ea-mcp@1.3.0"]
    }
  }
}
```

Explain that raw docs are indexed during release, the first local run only copies a ready database, and an upgrade creates a new versioned cache automatically.

- [ ] **Step 2: Inspect the publish tarball**

Run: `npm pack --dry-run`

Expected: includes `build/`, `data/docs_index.sqlite`, `data/docs_index.manifest.json`, README, and LICENSE; excludes all three raw documentation directories.

- [ ] **Step 3: Run final verification**

Run: `npm run build && npm run build:index && npm test && npm pack --dry-run`

Expected: build succeeds, all tests pass, and package contents match the learner distribution contract.
