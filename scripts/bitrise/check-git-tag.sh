#!/usr/bin/env bash
set -euo pipefail

if [ -z "${BITRISE_GIT_TAG:-}" ]; then
  printf '%s\n' 'A Git tag is required for this workflow.' >&2
  exit 1
fi
