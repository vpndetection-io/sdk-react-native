#!/bin/bash
# Makes a bare React Native app that has this package installed from its packed tarball, as a
# stranger installs it, and that imports it, so that Metro has to resolve it.
#
#   scripts/ci-app.sh <new folder> <react native version>

set -euo pipefail

app="${1:?usage: ci-app.sh <new folder> <react native version>}"
version="${2:?usage: ci-app.sh <new folder> <react native version>}"
root="$(cd "$(dirname "$0")/.." && pwd)"
scratch="$(mktemp -d)"

cd "$root"
pnpm pack --pack-destination "$scratch"

cd "$scratch"
npx --yes @react-native-community/cli@21.1.2 init CiApp --version "$version" --directory "$app" \
    --skip-install --skip-git-init --install-pods false --pm npm
cp "${root}/scripts/ci-app.tsx" "${app}/App.tsx"

cd "$app"
npm install --no-audit --no-fund
npm install --no-audit --no-fund "$scratch"/*.tgz
