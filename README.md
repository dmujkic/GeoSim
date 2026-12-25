# GeoSim

A learning-first geopolitics simulator covering 1945–2011. At each major crisis you make the decision of whoever really faced it: follow real history or choose a historically grounded alternative. Every event explains why it happened, shows what really happened, and each phase ends with a "your world vs. history" report.

**Play:** https://dmujkic.github.io/GeoSim/

**Status:** in development. Phase 1 (1945–1949) has 43 researched events, phase 2 (1950–1955) 36, phase 3 (1956–1962) 55, phase 4 (1963–1972) 48, phase 5 (1973–1979) 50, phase 6 (1980–1991) 73, phase 7 (1992–2001) 74 and phase 8 (2002–2011) 69. Since content 0.21.0 the world also lives by itself: eleven kinds of events can happen to any country that the player's choices have changed, and each says which decision led to it; whoever follows history meets none of them. Since 0.22.0 big turning points of history need their causes: without them they do not happen, and eighteen events tell what does instead. Since 0.23.0 a neutral Germany and a surviving Soviet Union have storylines of their own up to 2011, and since 0.24.0 an undivided India and a united Korea do too. Since 0.25.0 the report draws a family tree of the player's world: which decision led to which events, and which events of history did not come because of it. Since 0.26.0 the map shows what a decision changes, where there is war and which countries are close to falling apart. Since 0.28.0 every event with a real choice offers at least three ways. Since 0.29.0 a world without NATO and a Korea united by the South have storylines of their own, and since 0.30.0 a Palestine in which no state was proclaimed in 1948. Since 0.31.0 the atom can come under international control, and then nobody has nuclear weapons up to 2011. Since 0.32.0 a player can decide for the United States alone, while the other countries decide for themselves; since 0.38.0 also for the Soviet Union. Since 0.33.0 the family tree tells what happened in history instead. Since 0.34.0 every event says how it came to it, in history and in the player's own world, and what came of it later. Since 0.35.0 eleven topics that were missing between 1946 and 1978 have events of their own, among them the human rights of 1948, the Treaties of Rome, Sharpeville, the dollar and gold, and the Khmer Rouge. Since 0.36.0 twelve more follow between 1982 and 2008, among them the debt crisis, Bhopal, the ozone layer, the euro, Algeria, the Congo war, AIDS in South Africa and Mumbai. Since 0.37.0 Moscow decides on its own moves between 1946 and 1971, such as the blockade of Berlin and the attack on South Korea; without them the answers do not come either. The game ends in December 2011. It closes with a report that tells what became of your world and looks back over all the phases played; events marked `ai-verified` reach the public site.

## How the content is made

Events are researched and drafted by AI from cited sources, then checked in a separate fact-check pass that re-opens each source and checks each claim. Only `ai-verified` events reach the public site. The check is done by separate agents that see only the drafts and their sources (`docs/research/phase<N>-fact-check.md`); phase 1 was first checked by the session that drafted it and then re-checked the same way (`docs/research/phase1-fact-check.md`). The rules are in `content/GUIDELINES.md`. Players can report errors from any event (a GitHub issue form).

## Development

Node 24 (`.nvmrc`). Common commands from the repository root:

```bash
npm ci
npm run app:start          # dev server with draft content at http://localhost:4200
npm test                   # unit tests (engine, content tools, map tools, app)
npm run typecheck
npm run content:check      # validate content, including drafts
npm run content:simulate   # play random games: events per phase, skipped events and why
npm run content:links      # open every cited source and list dead links (CI runs it nightly)
npm run app:e2e            # Playwright against the dev server
npm run app:e2e:prod       # build for GitHub Pages and smoke-test that bundle
```

Workspaces: `projects/engine` (deterministic simulation), `projects/app` (Angular), `tools/content` (YAML schema, checks, build), `tools/map` (CShapes → TopoJSON). Design: `docs/superpowers/specs/2026-12-20-geosim-design.md`.

## Hosting

CI builds the site with `--base-href /GeoSim/`, smoke-tests it, and deploys it to GitHub Pages on every push to `main`. In the repository's Settings → Pages, "Source" is "GitHub Actions".

## Credits and licence

Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0. See `projects/app/public/map/NOTICE.md`; the game is free and non-commercial because of this licence. The code has no open-source licence yet (all rights reserved).
