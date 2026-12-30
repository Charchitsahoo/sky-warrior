# Roadmap

The project was built one phase at a time. No phase may add a database, accounts or cloud
storage; see [Architecture](ARCHITECTURE.md#no-database-ever).

| Phase | Content | Status |
| --- | --- | --- |
| 0 | Planning and architecture | Done |
| 1 | Project setup | Done |
| 2 | Landing page and main menu | Done |
| 3 | Core aircraft gameplay | Done |
| 4 | Weapons and combat | Done |
| 5 | Power-ups, weapon upgrades and special abilities | Done |
| 6 | Enemy aircraft, formations, bosses and difficulty | Done |
| 7 | Missions and progression | Not part of 1.0 |
| 8 | Hangar and customization | Not part of 1.0 |
| 9 | Advanced graphics, audio, weather, cinematic bosses and polish | Done |
| 10 | Multiplayer foundation | Not part of 1.0 |
| 11 | Multiplayer battles | Not part of 1.0 |
| 12 | Session records and room scoreboards, in memory | The best score of the session is part of 1.0 |
| 13 | Touch controls, testing, performance and deployment | Done, [online](https://sky-warrior.vercel.app) |

Version 1.0 shows only what works. The menu has no entries for features that do not exist.

## A phase is done when

- `npm run check` passes (types, lint, tests, production build).
- The game was run in a browser with no console errors.
- Earlier phases still work.
- Docs match the code.
- Git commands and manual test steps were provided.
