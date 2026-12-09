# AI authorship provenance

Every file in this repository is written or modified by an AI agent. The human entrant chose the concept, approved the plan and directs the work. The entrant does not write or edit code, tests, configuration or documents in this repository.

Every commit carries two trailers:
```
AI-Agent: <agent>
Role: development | review
```
Git author/committer is the entrant's GitHub identity (repository management is the entrant's role under the rules). The trailer records which agent actually wrote the change.

## Agents
| Role | Agent |
| --- | --- |
| Development | Grok Bot (executor subagent) |
| Independent review | Not yet run. A separate review-only agent session is planned (milestone M6). |

## Session log
| # | Date (CT) | Agent | Role | Brief (summary) | Output |
| --- | --- | --- | --- | --- | --- |
| 1 | 2026-12-09 | Grok Bot (executor subagent) | development | "Build concept A, Starloom, locally up to a playable, tested vertical slice: PRD and plan, core physics and link logic with unit tests, Canvas renderer, mouse and touch input, procedural sound, at least 4 polished levels, win/lose/restart, a Vitest coverage report, README; no human edits." | See commits from this session (all tagged `Role: development`). |
