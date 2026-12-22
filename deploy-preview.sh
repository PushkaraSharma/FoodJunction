#!/bin/sh
# Publishes the draft site to the gh-pages branch: https://pushkarasharma.github.io/FoodJunction/
set -e
cd "$(dirname "$0")"
node build.mjs --base=/FoodJunction
touch dist/.nojekyll
export GIT_INDEX_FILE="$PWD/.git/preview-index"
rm -f "$GIT_INDEX_FILE"
git --work-tree=dist add -A -f .
tree=$(git write-tree)
parent=$(git rev-parse -q --verify refs/heads/gh-pages || true)
commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} -m "Publish preview")
git update-ref refs/heads/gh-pages "$commit"
rm -f "$GIT_INDEX_FILE"
git push origin gh-pages
node build.mjs > /dev/null # back to the local version
