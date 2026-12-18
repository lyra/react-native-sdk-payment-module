#!/usr/bin/env bash
set -euo pipefail

: "${GITHUB_TOKEN:?GITHUB_TOKEN is required}"

GITHUB_OWNER="${GITHUB_OWNER:-lyra}"
GITHUB_REPO="${GITHUB_REPO:-react-native-sdk-payment-module}"
GITHUB_WORKFLOW="${GITHUB_WORKFLOW:-publish.yml}"

echo "Checking GitHub token..."

HTTP_CODE=$(curl -sS -o /dev/null -w "%{http_code}" \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer ${GITHUB_TOKEN}" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  "https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/actions/workflows/${GITHUB_WORKFLOW}")

case "$HTTP_CODE" in
  200)
    echo "✅ GitHub token is valid and workflow is accessible"
    ;;
  401)
    echo "❌ GitHub token is invalid or expired"
    exit 1
    ;;
  403)
    echo "❌ GitHub token access forbidden"
    exit 1
    ;;
  404)
    echo "❌ Workflow not found or token lacks access"
    exit 1
    ;;
  *)
    echo "❌ GitHub API returned HTTP $HTTP_CODE"
    exit 1
    ;;
esac
