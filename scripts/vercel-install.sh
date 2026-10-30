#!/usr/bin/env bash
# Installation sur Vercel : loyalty-kit est un dépôt GitHub privé, lu avec GH_TOKEN (jeton en lecture seule).
set -euo pipefail
if [ -n "${GH_TOKEN:-}" ]; then
  url="https://x-access-token:${GH_TOKEN}@github.com/"
  git config --global url."$url".insteadOf "ssh://git@github.com/"
  git config --global --add url."$url".insteadOf "git@github.com:"
  git config --global --add url."$url".insteadOf "https://github.com/"
fi
npm install
