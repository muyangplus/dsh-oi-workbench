#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "=== Building host (tsc) ==="
npx tsc -p tsconfig.json

echo "=== Building OpenCode panel ==="
npx tsc -p src/opencode/tsconfig.json
mkdir -p lib/opencode
cp src/opencode/tui.tsx lib/opencode/tui.tsx

echo "=== Building client (tsdown) ==="
npx tsdown -c tsdown.config.ts

echo "=== Pruning duplicate browser JS from the host emit ==="
node scripts/clean-lib.mjs

echo "=== Copying KaTeX styles and fonts ==="
node scripts/copy-katex.mjs

echo "=== Collecting third-party licenses ==="
node scripts/third_party_licenses.mjs

echo "=== Build complete ==="
