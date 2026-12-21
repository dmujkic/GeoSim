# GeoSim

A learning-first geopolitics simulator covering 1945–1991. At each major crisis you make the decision of whoever really faced it: follow real history or choose a historically grounded alternative. Every event explains why it happened, shows what really happened, and each phase ends with a "your world vs. history" report.

**Play:** https://dmujkic.github.io/GeoSim/ (once the repository is public; see "Hosting").

**Status:** v1 is in development. Phase 1 (1945–1949) is playable with draft content in development builds; the public site shows only events that passed the AI fact-check.

## How the content is made

Events are researched and drafted by AI from cited sources, then checked by a separate AI fact-check that opens each source. Only `ai-verified` events reach the public site. Players can report errors from any event (a GitHub issue form).

## Development

Node 24 (`.nvmrc`). Common commands from the repository root:

```bash
npm ci
npm run app:start          # dev server with draft content at http://localhost:4200
npm test                   # unit tests (engine, content tools, map tools, app)
npm run typecheck
npm run content:check      # validate content, including drafts
npm run app:e2e            # Playwright against the dev server
npm run app:e2e:prod       # build for GitHub Pages and smoke-test that bundle
```

Workspaces: `projects/engine` (deterministic simulation), `projects/app` (Angular), `tools/content` (YAML schema, checks, build), `tools/map` (CShapes → TopoJSON). Design: `docs/superpowers/specs/2026-12-20-geosim-design.md`.

## Hosting

CI builds the site with `--base-href /GeoSim/`, smoke-tests it, and deploys it to GitHub Pages on every push to `main` once the repository is public. One-time setup by the owner: make the repository public, then in Settings → Pages set "Source" to "GitHub Actions".

## Credits and licence

Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0. See `projects/app/public/map/NOTICE.md`; the game is free and non-commercial because of this licence. The code has no open-source licence yet (all rights reserved).
