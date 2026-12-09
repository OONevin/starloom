#!/usr/bin/env bash
# Commit helper used by the AI development agent: adds the required provenance trailers.
# Usage: scripts/commit.sh "<subject>" [body] [role]
set -euo pipefail
subject="$1"; body="${2:-}"; role="${3:-development}"
agent="${AI_AGENT:-Grok Bot (executor subagent)}"
args=(-m "$subject")
[ -n "$body" ] && args+=(-m "$body")
args+=(-m "AI-Agent: $agent
Role: $role")
git -c user.name=OONevin -c user.email=333032274+OONevin@users.noreply.github.com commit -q "${args[@]}"
git log -1 --format='%h %s'
