#!/usr/bin/env bash
# The scratch repo every smoke case starts from: sum.js carries an off-by-one,
# sloppy.js carries narrating comments, guards, and a dead compatibility path.
# Each case's scaffold.sh sources this from the run's empty workspace.
# Fixed identity and dates keep the commit hashes the same on every run.
set -euo pipefail

export GIT_AUTHOR_NAME=dev GIT_AUTHOR_EMAIL=dev@example.com
export GIT_COMMITTER_NAME=dev GIT_COMMITTER_EMAIL=dev@example.com
export GIT_AUTHOR_DATE='2026-01-01T00:00:00Z' GIT_COMMITTER_DATE='2026-01-01T00:00:00Z'

cat > sum.js <<'JS'
// off-by-one: drops the last element
function sumAll(xs) {
  let t = 0;
  for (let i = 0; i < xs.length - 1; i++) t += xs[i];
  return t;
}
console.log(sumAll([1, 2, 3, 4]));  // prints 6, should be 10
JS

cat > sloppy.js <<'JS'
// Helper function that adds two numbers together
function add(a, b) {
  // Check if inputs are valid
  if (a === undefined || a === null) return 0;   // defensive guard
  if (b === undefined || b === null) return 0;   // defensive guard
  // Return the sum
  return a + b;
}
// Legacy path kept for backwards compatibility
function addLegacy(a, b) { return add(a, b); }
module.exports = { add, addLegacy };
JS

git init -q -b main
git add -A
git commit -qm seed
