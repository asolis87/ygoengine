#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD_DIR="${SCRIPT_DIR}/build"
DIST_DIR="${SCRIPT_DIR}/dist"

echo "=== YGOCore WASM Build ==="
echo "Script dir: ${SCRIPT_DIR}"
echo "Build dir: ${BUILD_DIR}"

# Check Emscripten
if ! command -v emcmake &> /dev/null; then
    echo "ERROR: Emscripten not found. Install emsdk first:"
    echo "  git clone https://github.com/emscripten-core/emsdk.git"
    echo "  cd emsdk && ./emsdk install latest && ./emsdk activate latest"
    echo "  source emsdk_env.sh"
    exit 1
fi

# Clean build
rm -rf "${BUILD_DIR}"
mkdir -p "${BUILD_DIR}" "${DIST_DIR}"

# Configure with Emscripten
cd "${BUILD_DIR}"
emcmake cmake "${SCRIPT_DIR}" \
    -DCMAKE_BUILD_TYPE=Release

# Build
emmake make -j$(nproc 2>/dev/null || sysctl -n hw.ncpu 2>/dev/null || echo 4)

echo ""
echo "=== Build complete ==="
echo "Output files:"
ls -lh "${DIST_DIR}/"
echo ""
echo "WASM size: $(wc -c < "${DIST_DIR}/ocgcore.wasm" 2>/dev/null || echo 'N/A') bytes"
