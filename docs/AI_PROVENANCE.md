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
| 2 | 2026-12-09 | Grok Bot (executor subagent) | development | "Finish the loose ends (README, commit smoke and coverage evidence, plan status, stop the dev server); level-design pass so power matters, the play area fills a portrait phone and difficulty rises with par 2–3 levels; levels 5–12 with solver tests; seeded Daily Loom with tests; rerun smoke and refresh previews. No independent review, CI or deploy yet." | Commits from this session (tagged `Role: development`). Note: the commit "M3: twelve levels…" has a garbled par count in its message; the correct split is 7 levels at par 1, 3 at par 2, 2 at par 3. |
