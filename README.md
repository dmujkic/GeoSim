# GeoSim

A learning-first geopolitics simulator covering 1945–1991. At each major historical event the player makes the decision of whoever really faced it: they can follow real history or choose a historically grounded alternative, and every choice shapes what comes later. Each event explains why it happened.

**Status:** in design. The design spec will live in `docs/superpowers/specs/`.

## Planned stack

- Angular web app with a D3 map of historical borders (CShapes)
- A simulation engine in plain TypeScript, kept separate from the app so a future backend can reuse it
- Event content as versioned YAML files, drafted by AI and checked by a person before release
