# Prebuilt documentation index distribution

## Goal

Give students a predictable, fast MCP startup without requiring their machine to parse the bundled MQL5 HTML corpus on first use. The published package must be installable through a pinned npm version and continue to work offline after installation.

## Scope

- Generate a SQLite documentation index as a release/build artifact.
- Bundle that index and a manifest in the npm package.
- Copy the bundled index into a versioned user cache on first run, then open it read-only for queries.
- Keep rebuilding from source documents available only for development or an explicit maintenance command.
- Update the package scripts and README for npm-based learner installation.

## Non-goals

- Do not change MCP tool names or their input/output contracts.
- Do not introduce an HTTP service or a permanently running daemon.
- Do not distribute learner-specific error databases.

## Architecture

Release build runs a dedicated index-generation script against the three documentation roots. It writes `data/docs_index.sqlite` and `data/docs_index.manifest.json`. The manifest contains the package version, an index schema version, and a corpus fingerprint.

At runtime, `initDocs()` resolves a cache path scoped by the manifest fingerprint. If the matching cached database does not exist, it atomically copies the bundled database to the cache. It opens that database and creates the search and smart-query engines. Normal tool calls do not walk or stat the source document roots.

The existing source-document rebuild path remains available only when a development override requests it. This keeps local documentation editing practical without making all students pay the rebuild cost.

## Data flow

`source HTML -> build-index script -> bundled SQLite + manifest -> versioned user cache -> DocsDatabase -> FTS search -> MCP tool response`

The error database stays in its existing user-local location and remains independent from the documentation index.

## Error handling

- Validate that the bundled index and manifest are present and compatible before opening the database.
- Copy to a temporary file in the cache directory, then rename it, so a cancelled startup never leaves a partial database as valid.
- Return a clear error explaining how to reinstall the package if the bundled release assets are missing or corrupt.
- Serialize concurrent initialization so multiple tool calls do not copy/open/build the index more than once.

## Packaging and learner setup

The npm package includes `build/`, `data/`, README, and license. It no longer needs to ship the raw documentation corpus for normal runtime use. Students configure a pinned version with `npx -y mql5-ea-mcp@<version>`.

## Verification

- Unit-test manifest/cache resolution and first-run copy.
- Unit-test reuse of the same cached index without source scanning.
- Keep search and smart-query regression tests.
- Add an end-to-end stdio test for `initialize`, `tools/list`, and `smart_query`.
- Build the package, inspect `npm pack` contents, and run a cold-cache `CTrade::Buy` benchmark.
