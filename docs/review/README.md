# Review evidence (review session)

Produced by the independent review agent (Grok Bot, executor session in the QA role) against commit `72ba72a67fe6688c7e11b96a40e4bbd468e4edb0`. See `../REVIEW_FINDINGS.md`.

- `*.png`: screenshots taken by the review agent in headless Chrome (Playwright). `desktop-*` is 1280×720, `phone-*` is 390×844 touch (downscaled to 1×), `phone-land*` are 844×390 and 568×320 landscape, `edge-*` are edge-case captures. Palette-compressed (256 colours) to keep the repository small, so gradients show some banding that the live game does not have.
- `smoke-rerun/`: output of `python3 scripts/smoke.py docs/review/smoke-rerun` (the development agent's smoke test, re-run unmodified). Its JSON is byte-identical in content to `docs/smoke/smoke-report.json`.
- `data/`: raw JSON and text output of the review scripts (frame times, edge-case results, fine-grained solver run).
- `tools/`: the review agent's own throw-away scripts (Playwright and Node). They read the game but never modify it. `lib.py` starts `scripts/serve.mjs` on port 8811. They write their JSON next to themselves in `data/`.
