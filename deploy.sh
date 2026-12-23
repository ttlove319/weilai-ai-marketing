#!/usr/bin/env bash
set -euo pipefail

if [ -f deploy-production.sh ]; then
  bash deploy-production.sh
else
  npm run build
  npm start
fi

