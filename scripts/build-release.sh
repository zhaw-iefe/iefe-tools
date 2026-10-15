
#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
FRONTEND_DIR="$ROOT_DIR/cool-frontend"
STATIC_DIR="$ROOT_DIR/cool-backend/static"
BUILD_DIR="$FRONTEND_DIR/dist/cool-frontend/browser"

echo "==> Installing frontend dependencies"
cd "$FRONTEND_DIR"
npm ci

echo "==> Building Angular for production"
npm run build -- --configuration production

if [ ! -f "$BUILD_DIR/index.csr.html" ]; then
    echo "ERROR: Angular entry file not found:"
    echo "$BUILD_DIR/index.csr.html"
    exit 1
fi

echo "==> Preparing FastAPI static directory"
mkdir -p "$STATIC_DIR"

find "$STATIC_DIR" -mindepth 1 -maxdepth 1 \
    -exec rm -rf {} +

cp -a "$BUILD_DIR/." "$STATIC_DIR/"

# FastAPI expects index.html.
cp "$STATIC_DIR/index.csr.html" "$STATIC_DIR/index.html"

echo "==> Verifying build"
test -f "$STATIC_DIR/index.html"

echo "Build completed successfully."