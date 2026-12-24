#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export VITE_FORKTHIS_FLOW_DEMO=true
if [[ ! -x node_modules/.bin/vite ]]; then print "This review needs the existing Admin dependencies."; exit 1; fi
print "ForkThis Admin • local A/B review"
print "Open http://127.0.0.1:5294/content?review=creation and choose Open local workspace."
print "Uses local demo data and sample images; no live image generation or publishing."
exec node_modules/.bin/vite --config vite.creation-review.config.ts
