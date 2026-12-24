#!/bin/sh
# Builds the zip to upload to the Chrome Web Store: npm run package
set -e
cd "$(dirname "$0")/../extension"
version=$(node -p "require('./manifest.json').version")
mkdir -p ../dist
rm -f "../dist/freefall-$version.zip"
zip -qrX "../dist/freefall-$version.zip" . -x '.*'
echo "dist/freefall-$version.zip"
