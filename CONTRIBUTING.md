# Contributing to deck-ir-vlm

Thanks for your interest in improving `deck-ir-vlm`. Contributions of all kinds are welcome — bug reports, classification/clustering fixes, tests, and docs.

## The most useful bug report

`deck-ir-vlm` turns a deck into editable layout templates, so the most useful report is **a `.pptx` plus the template it produced** and a note on what's wrong (a layout that should have been one group but split, text that should have been an editable slot but wasn't, etc.). Because the VLM step is non-deterministic, please also include the model you used. If the problem is in the underlying **rendering**, file it against [`deck-ir`](https://github.com/darksun113/deck-ir) instead.

## Development setup

`deck-ir-vlm` uses [pnpm](https://pnpm.io) and [Vitest](https://vitest.dev), and depends on a local build of [`deck-ir`](https://github.com/darksun113/deck-ir) (wired as `link:../deck-ir`).

```bash
# sibling checkouts: ../deck-ir and ./deck-ir-vlm
cd ../deck-ir && pnpm install && pnpm build
cd ../deck-ir-vlm
corepack enable        # makes the pinned pnpm available
pnpm install
pnpm typecheck         # tsc --noEmit
pnpm test              # vitest run (stub providers — no browser or API key needed)
pnpm build             # tsup
```

## Pull request flow

1. **Fork** the repository and create a branch off `main`.
2. Make your change. If you fix a reconcile/cluster/emit bug, **add a test** (the existing tests use stub providers, so they're deterministic) so it doesn't regress.
3. Run `pnpm typecheck && pnpm test` and make sure everything is green.
4. Open a **pull request** with a clear description of what changed and why.

## Code style

- TypeScript, ES modules.
- Keep the dependency footprint minimal. The core depends only on `deck-ir`; `puppeteer` is an **optional** peer dep and the OpenAI provider uses global `fetch`. Please don't add runtime dependencies to the core without discussion.

## Contributor License Agreement

`deck-ir-vlm` is dual-licensed (AGPL-3.0 + commercial). To preserve that, all contributors must agree to the [CLA](./CLA.md). By opening a pull request, you confirm that your contribution is offered under the terms described there.

---

Copyright (C) 2026 Kelvin Gao &lt;mtion@msn.com&gt;.
