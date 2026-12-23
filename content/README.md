# GeoSim content

Game content as YAML. The format is defined in `tools/content/src/schema.ts`, and the design in `docs/superpowers/specs/2026-12-20-geosim-design.md` (§5–6).

| Path | Contents |
|---|---|
| `manifest.yaml` | Content version (bump on every release; saves record it) |
| `countries.yaml` | Countries: 3-letter code and name, and `renamed` for names that depend on the player's world (a united Germany) |
| `flags.yaml` | Every allowed flag, with a description (shown in reports) |
| `phases/*.yaml` | A phase: dates and its historical starting world |
| `events/phase<N>/*.yaml` | Events of phase N; one file per slot (an anchor and its variants) |
| `codex/*.yaml` | Encyclopedia entries, one per file |
| `map-units.yaml` | Which game country each map unit belongs to, by date |
| `GUIDELINES.md` | Style, sourcing, sensitive topics and the fact-check procedure |

## Commands

```bash
npm run content:check   # validate everything, including drafts
npm run content:links   # open every cited source and list dead links
npm run content:build   # build production content (ai-verified events only) to dist/content/content.json
```

Only events with `review.status: ai-verified` reach players.
