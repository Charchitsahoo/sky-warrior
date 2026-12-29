# Roadmap

One phase at a time. The next phase starts only after approval. No phase may add a
database, accounts or cloud storage; see [Architecture](ARCHITECTURE.md#no-database-ever).

| Phase | Content | Status |
| --- | --- | --- |
| 0 | Planning and architecture | Done |
| 1 | Project setup | Done |
| 2 | Landing page and main menu | Done |
| 3 | Core aircraft gameplay | Done |
| 4 | Weapons and combat | Done |
| 5 | Power-ups, weapon upgrades and special abilities | Done, waiting for approval |
| 6 | Enemies, bosses and difficulty, and the environments that were planned for Phase 5 | Not started |
| 7 | Missions and progression | Not started |
| 8 | Hangar and customization | Not started |
| 9 | Audio and polish | Not started |
| 10 | Multiplayer foundation | Not started |
| 11 | Multiplayer battles | Not started |
| 12 | Session records and room scoreboards, in memory | Not started |
| 13 | Testing and deployment | Not started |

## A phase is done when

- `npm run check` passes (types, lint, tests, production build).
- The game was run in a browser with no console errors.
- Earlier phases still work.
- Docs match the code.
- Git commands and manual test steps were provided.

## Risks

| Risk | Phase | Plan |
| --- | --- | --- |
| Artwork looks flat | 2, 5, 8 | Pre-rendered 3D aircraft, lighting and particles; judge on screen early |
| Too many effects for an ordinary laptop | 5 | Performance budget, plus a quality setting |
| Multiplayer lag on a free server | 10, 11 | Small rooms, 20 Hz tick, client prediction, test early with fake lag |
| Players leave while the server wakes up | 10 | Contact the server when the multiplayer screen opens and show progress |
| Data disappears on reload or server restart | 7 to 12 | Accepted: the project has no database. Tell the player instead of hiding it |
| Free-tier rules change | 10, 13 | Check the limits again before using each service |
