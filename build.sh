#!/bin/sh
# Joins the shared rules with the Google code, and copies the rules to the web app.
set -e
cd "$(dirname "$0")"
{ cat src/google.js; echo; cat src/core.js; } > google-backend/Code.gs
cp src/core.js web/core.js
v=$(cat web/*.js web/*.css web/index.html 2>/dev/null | grep -v '^var CACHE' | cksum | cut -d' ' -f1)
[ -f web/sw.js ] && sed -i "s/^var CACHE.*/var CACHE = '5s-$v';/" web/sw.js
echo "Built google-backend/Code.gs and web/core.js"
