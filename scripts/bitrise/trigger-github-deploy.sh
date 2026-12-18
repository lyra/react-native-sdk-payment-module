#!/usr/bin/env bash
set -euo pipefail

: "${GITHUB_TOKEN:?GITHUB_TOKEN is required}"

# Configuration
GITHUB_OWNER="${GITHUB_OWNER:-lyra}"
GITHUB_REPO="${GITHUB_REPO:-react-native-sdk-payment-module}"
GITHUB_WORKFLOW="${GITHUB_WORKFLOW:-publish.yml}"

POLL_INTERVAL=${POLL_INTERVAL:-10} # seconds
TIMEOUT=${TIMEOUT:-120} # seconds

API="https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}"

# GitHub API helper
github_api() {
  curl --fail-with-body -sS -L \
    -H "Accept: application/vnd.github+json" \
    -H "Authorization: Bearer ${GITHUB_TOKEN}" \
    -H "X-GitHub-Api-Version: 2022-11-28" \
    "$@"
}

# Trigger workflow
echo "Triggering ${GITHUB_WORKFLOW} in dry-run mode..."

DISPATCH_BODY=$(jq -n \
  --arg ref "$BITRISE_GIT_TAG" \
  '{
    ref: $ref,
    return_run_details: true
  }')

RESPONSE=$(github_api -X POST \
  "${API}/actions/workflows/${GITHUB_WORKFLOW}/dispatches" \
  -d "$DISPATCH_BODY")

RUN_URL=$(echo "$RESPONSE" | jq -r '.run_url // empty')

if [[ -z "$RUN_URL" ]]; then
  echo "Failed to retrieve workflow run URL"
  echo "$RESPONSE"
  exit 1
fi

echo "Workflow triggered: $RUN_URL"

# Wait for completion
echo "Waiting for workflow completion..."

START_TIME=$(date +%s)

while true; do
  RESPONSE=$(github_api "$RUN_URL")

  STATUS=$(echo "$RESPONSE" | jq -r '.status')
  CONCLUSION=$(echo "$RESPONSE" | jq -r '.conclusion')
  HTML_URL=$(echo "$RESPONSE" | jq -r '.html_url')

  echo "Workflow status: $STATUS"

  if [[ "$STATUS" == "completed" ]]; then
    if [[ "$CONCLUSION" == "success" ]]; then
      echo "✅ Workflow completed successfully"
      echo "$HTML_URL"
      exit 0
    else
      echo "❌ Workflow failed: $CONCLUSION"
      echo "$HTML_URL"
      exit 1
    fi
  fi

  ELAPSED=$(( $(date +%s) - START_TIME ))

  if (( ELAPSED >= TIMEOUT )); then
    echo "❌ Timeout waiting for workflow"
    exit 1
  fi

  sleep "$POLL_INTERVAL"
done
