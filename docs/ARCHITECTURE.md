# Architecture

## Who does what

| Part | Responsible for | Technology |
| --- | --- | --- |
| UI | Menus, hangar, settings, results, loading and error screens | React + CSS |
| Game | Everything that moves: aircraft, bullets, effects, collisions | Phaser 3 |
| Server (Phase 10) | Rooms, match rules, accounts, leaderboards | Express + Socket.IO |
| Database (Phase 12) | Profiles, stats, scores | MongoDB Atlas |

React never draws gameplay and Phaser never draws menus. React re-renders are far
too slow for 60 updates per second, and Phaser has no layout or accessibility
support. The two sides talk only through a small typed event bus
(`GameEventBus`), so either can change without breaking the other. The game also reports its overall status
(loading, ready, error) through `mountGame`.

```mermaid
flowchart LR
  subgraph Browser
    UI[React UI] -- commands --> BUS[GameEventBus]
    BUS -- status, score, health --> UI
    BUS <--> GAME[Phaser scenes]
  end
  GAME <-- Socket.IO, Phase 10 --> SERVER[Node server]
  UI <-- HTTPS, Phase 12 --> SERVER
  SERVER <--> DB[(MongoDB Atlas)]
```

## Folder structure

Folders are created in the phase that first needs them. Empty placeholders are
not committed.

```
client/                      Frontend, deployed to Vercel
  public/assets/             Files loaded by Phaser at runtime
  src/
    main.tsx                 Browser entry point
    App.tsx                  Chooses which screen is shown
    game/                    All Phaser code
      PhaserGame.tsx         The only bridge component between React and Phaser
      createGame.ts          Builds the Phaser game from config
      mountGame.ts           Starts and stops the game, reports its status
      SkyWarriorsGame.ts     Phaser.Game subclass with crash reporting
      fitCanvas.ts           Refits the canvas when its container changes size
      config/                Constants and balance values, no logic
      events/                Typed event bus
      scenes/                Boot, Preload, then gameplay scenes
      entities/              Phase 3+: Player, Enemy, Boss
      systems/               Phase 4+: Weapons, spawning, scoring
      effects/               Phase 4+: Explosions, trails, weather
    ui/
      components/            Reusable UI pieces
      screens/               Full screens
    styles/                  Global CSS and design tokens
server/                      Phase 10: backend, deployed to Render
shared/                      Phase 10: message types used by both sides
docs/                        These documents
```

The repository uses npm workspaces (built into npm). One `npm install` at the root
sets up everything, and `shared/` can later be imported by both sides.

## Scene flow

`Boot` (instant) -> `Preload` (loads assets, reports progress) -> next scene.

In Phase 1 the next scene is `Standby`, which only proves that rendering works.
Phase 3 replaces it with the gameplay scene.

## Key decisions

### Phaser 3.90, not Phaser 4
npm's `latest` tag now points to Phaser 4. The project brief asks for Phaser 3, so
the version is held at `^3.90.0`, the final 3.x release. **Do not run
`npm install phaser@latest`**; it would jump to a major version with a different
renderer.

### Fixed 1280 x 720 game world, scaled to fit
Every player sees the same area, which keeps multiplayer fair and means enemy
patterns only need tuning once. Phaser scales the picture to the window and
centres it. The spare space is filled with a matching dark background.

Trade-off: on a large monitor the canvas is upscaled and slightly softer. Menus
and HUD text are HTML, so they stay sharp. Phase 9 measures performance and can
add a higher render resolution as a quality setting.

### Phaser loads after the page
Phaser is by far the largest file in the project. It is loaded on demand, so the
loading screen appears immediately, and a failed download can show a useful error.

### Object pools for bullets and particles (Phase 4)
Bullets are reused instead of created and destroyed. This avoids memory churn,
which is the usual cause of stutter in browser shooters.

### Arcade Physics
Simple boxes and circles are enough for a shooter and much cheaper than Matter.js.

### The server decides multiplayer results (Phase 10-11)
Clients send inputs, the server simulates and broadcasts the result. The client
predicts its own aircraft so controls feel instant. This is the main protection
against cheating. Render's free instance has 0.1 CPU, so the plan is a 20 Hz tick,
2 to 4 players per room, and a cap on simultaneous rooms set by load testing.

## Phaser 3.90 problems we work around

Found while testing Phase 1. Keep these fixes unless Phaser is replaced.

| Problem | Fix |
| --- | --- |
| Canvas keeps its old size when a window turns from wide to tall | `fitCanvas.ts` measures the container, then refreshes |
| Loading hangs at 100% if a missing SVG is answered with a web page | SVGs are loaded without a size option; see `config/assets.ts` |
| An error in a scene freezes the picture | `SkyWarriorsGame.ts` catches it and shows the error screen |
| The default build shares helper code with our app file, which breaks caching | `vite.config.ts` points to Phaser's ES module build |

Phaser is imported as `import * as Phaser from 'phaser'`, because the ES module build
has no default export.

## Error handling

| Problem | What the player sees |
| --- | --- |
| Phaser fails to download | Error screen with a reload button |
| Browser cannot create a canvas renderer | Error screen explaining it |
| Asset missing, broken or timed out | Failed downloads are retried twice, then error screen |
| Game code throws while running | Game stops, error screen instead of a frozen picture |
| React UI throws | `ErrorBoundary` shows the same error screen |
| Multiplayer server asleep (Phase 10) | "Waking server" state; single player still works |

## Performance budget

Reference machine: Intel Core i3-1115G4, Intel UHD graphics, 8 GB RAM.

- 60 FPS in normal play, never below 45 FPS in a boss fight.
- At most 150 draw calls and 400 live particles.
- Textures no larger than 2048 x 2048, packed into atlases from Phase 4.
- First download under 1 MB compressed, not counting music.

## Dependencies

| Package | Why |
| --- | --- |
| `react`, `react-dom` | UI |
| `phaser` | Game engine |
| `vite`, `@vitejs/plugin-react` | Development server and builds |
| `typescript` | Held at 6.0; `typescript-eslint` does not support 7 yet |
| `eslint` and plugins | Catches mistakes, including React hook errors |
| `vitest`, `happy-dom` | Automated tests |

Not used on purpose: a CSS framework, a state management library, a router and
Docker. Each will be reconsidered only if a phase really needs it.

## Free-tier limits

Checked on 29 December 2026 against the official documentation. Check again in
Phase 10 and Phase 13.

| Service | Limits that matter | What we do about it |
| --- | --- | --- |
| [Vercel Hobby](https://vercel.com/docs/plans/hobby) | Personal, non-commercial use only. 100 GB transfer and 1,000,000 CDN requests per month | Compressed assets, long cache times |
| [Render Free](https://render.com/docs/free) | Sleeps after 15 minutes without traffic, takes about 1 minute to wake. 750 hours per month. 0.1 CPU, 512 MB RAM. May restart at any time | "Waking server" screen, reconnect logic, nothing important kept only in memory |
| [Atlas Free](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) | 0.5 GB storage, 100 operations per second, 500 connections. Pauses after 30 days without connections | Save once per match instead of continuously, small connection pool |

Two warnings:

- **Render:** with a payment method on file, exceeding the included bandwidth is
  billed. Without one, services are suspended instead. Do not add a card.
- **Vercel:** ads, sales or paid features count as commercial use and are not
  allowed on the Hobby plan.

## Security rules

- Only variables starting with `VITE_` reach the browser, and everything there is
  public. Secrets live only on the server.
- `.env` files are ignored by Git. `.env.example` files are added in the phase that
  introduces the first variable. Phase 1 has none.
