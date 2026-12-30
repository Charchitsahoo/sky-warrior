# Architecture

## Who does what

| Part | Responsible for | Technology |
| --- | --- | --- |
| UI | Menus, hangar, settings, results, loading and error screens | React + CSS |
| Game | Everything that moves: aircraft, bullets, effects, collisions | Phaser 3 |
| Server (Phase 10) | Multiplayer rooms and match rules, held in memory | Node.js + Socket.IO |

React never draws gameplay and Phaser never draws menus. React re-renders are far
too slow for 60 updates per second, and Phaser has no layout or accessibility
support. The two sides never call each other directly:

- `GameEventBus` carries the overall status (loading, ready, error) to React.
- `BackdropControls` tells the menu background what to show.
- `FlightLink` belongs to one flight. React asks it for a pause or restart, and the
  scene reports its instruments, the weapons and the final result through it.

```mermaid
flowchart LR
  subgraph Browser
    UI[React UI] -- pause, restart --> LINK[FlightLink]
    LINK -- instruments, weapons, score, result --> UI
    LINK <--> GAME[Phaser scenes]
    GAME -- loading, ready, error --> BUS[GameEventBus]
    BUS --> UI
  end
  GAME <-- Socket.IO, Phase 10 --> SERVER[Node server, rooms in memory]
```

## No database, ever

This is a fixed rule for every phase. The project uses no SQL or NoSQL database, no
external database service and no cloud storage, and no package that needs one.

| Data | Where it lives | Lost when |
| --- | --- | --- |
| Settings, scores, credits, upgrades, unlocked aircraft | React state and game state in the browser tab | The page is reloaded or closed |
| Multiplayer rooms, players, match scores | Plain objects and `Map`s in the Node.js process | The match ends or the server restarts |

Losing this data is accepted. It also means:

- No accounts, logins or passwords, and no feature that depends on them. A player
  in a room is only a call sign and a socket connection.
- No `localStorage`, cookies or IndexedDB either. Data stays in memory.
- Leaderboards show the current session or the current room, never a global list.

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
      gameProfile.ts         Which game to start: menu background, flight or test
      FlightLink.ts          Connects one flight with its HUD, pause menu and result
      viewport.ts            How much of the world a screen of any shape shows
      SkyWarriorsGame.ts     Phaser.Game subclass with crash reporting
      fitCanvas.ts           Fixed 16:9 canvas for the engine test
      fillCanvas.ts          Full-window canvas for the menus and the game
      backdrop/              Sky, clouds, aircraft drawing and engine effects
      config/                Constants and balance values, no logic
      events/                Typed event bus
      scenes/                Boot, Preload, Sky (menus), Flight, Standby (engine test)
      input/                 Keyboard and HUD buttons, other devices later
      entities/              Player, its physics and health, enemies, power-ups
      systems/               Combat rules, weapons, abilities, waves, collisions, camera
      effects/               Draws the battle: weapons, damage, explosions, weather
    navigation/              Addresses such as #/menu/settings
    settings/                Settings in React state, shared through a context
    audio/                   Sound engine, effects and music, all made in code
    ui/
      components/            Reusable UI pieces
      icons/                 Original line icons
      flight/                HUD: instruments, weapons, abilities, power-ups, menus
      landing/               Landing page sections
      menu/                  Main menu, panels, settings
      screens/               Full screens
    styles/                  Global CSS and design tokens
server/                      Phase 10: backend, deployed to Render
shared/                      Phase 10: message types used by both sides
tools/art-studio/            Renders the aircraft and sky pictures, not shipped
docs/                        These documents
```

The repository uses npm workspaces (built into npm). One `npm install` at the root
sets up everything, and `shared/` can later be imported by both sides.

## Scene flow

`Boot` (instant) -> `Preload` (loads assets, reports progress) -> next scene.

There are three profiles, chosen in `gameProfile.ts`:

- **Backdrop:** `Preload` -> `Sky`. A full-window picture behind the landing page and
  menus. It has no input and no gameplay.
- **Flight:** `Preload` -> `Flight`. The game itself, at `#/play`. A restart runs the
  scene again without loading anything.
- **Engine test:** `Preload` -> `Standby`. The Phase 1 test picture in a fixed 16:9
  frame, reachable from the settings.

## Key decisions

### Phaser 3.90, not Phaser 4
npm's `latest` tag now points to Phaser 4. The project brief asks for Phaser 3, so
the version is held at `^3.90.0`, the final 3.x release. **Do not run
`npm install phaser@latest`**; it would jump to a major version with a different
renderer.

### The world is 720 units high and fills the window
Phase 1 planned a fixed 1280 x 720 picture with empty bars around it. Phase 3 asks for
a full-screen game, so only the height is fixed now. Dodging therefore feels the same
on every ordinary screen, and a wide screen sees further ahead. Tall screens show at
least 960 units of width and more sky instead. See `viewport.ts`.

Trade-off: a wide screen has a small advantage. Multiplayer (Phase 10) needs one
agreed area for all players, for example by limiting the width. On large monitors the
picture is drawn smaller and scaled up, within the pixel budget below.

### Flight physics without Phaser
`FlightModel` is plain TypeScript. It always advances in steps of 1/120 second and
blends between the last two, so the aircraft flies the same path at 30, 60 or 240
frames per second. It can be tested without a browser, and the multiplayer server can
run the same code later.

### Input from any device
The scene asks `FlightControls` for one direction per frame. The keyboard is one
`ControlSource`, the ability buttons of the HUD are another (`ButtonSource`). Mouse, touch or gamepad support means writing another one; the
aircraft does not change. Keys are read by position, so WASD also works on a French
keyboard.

### Instruments do not re-render React
The HUD values change on every frame. The components write them straight into the page.
React only renders when the game is paused, resumed or restarted.

### One background for landing page and menu
Both screens share a single Phaser game, so the aircraft can fly from one to the
other without a loading screen. React tells it what to show through
`BackdropControls`, a small object that the scene reads every frame. Scrolling and
pointer movement therefore never re-render React.

The headline is drawn by Phaser between the sky and the aircraft, which lets the
aircraft fly in front of the letters. The page holds the same words for screen readers.

### Pre-rendered aircraft
The aircraft is an original 3D model, rendered at different bank angles: 11 pictures
for each menu view and 21 for the game. The game blends between them. It looks solid and lit, and costs no more
to draw than a flat sprite.

### Addresses without a router
Screens use the part of the address after `#`. The back button, reload and direct
links work with about 40 lines of code and no server rules.

### Phaser loads after the page
Phaser is by far the largest file in the project. It is loaded on demand, so the
loading screen appears immediately, and a failed download can show a useful error.

### Combat rules without Phaser
`Combat` owns one battle: weapons, enemies, hits, health and score. It does not import
Phaser. It reports what happens through `CombatEvents`, and `CombatDisplay` turns that into
pictures. Tests can therefore play two minutes of battle in a fraction of a second, and
the multiplayer server can use the same rules later.

`Combat` puts the pieces together, and each piece has a file of its own: `MachineGun`,
`Magazine` (missiles and abilities), `MissileStrike`, `EmpPulse`, `Buffs` (effects that run
out), `PowerUpDirector` (which power-up falls when) and `WaveDirector`. Weapon levels are
only data in `config/powerups.ts`: volleys of shots with an angle and a damage, or a beam.

A restart creates a new `Combat`. Nothing has to be reset by hand, so nothing can be
forgotten.

### Enemies and bosses
`Foe` is everything that can be shot down: position, hitbox, health, being disabled.
`EnemyModel` adds the flight patterns and `BossModel` the phases and attacks. Weapons, abilities
and collisions only know `Foe`, so a boss needed no special case in any of them.
`WaveDirector` decides who comes when, `formations.ts` how they are placed, and `EnemyFire` moves
all shells. `bossAttacks.ts` holds one small function per shell pattern. Numbers are in
`config/enemies.ts` and `config/bosses.ts`.

### One event, several listeners
`Combat` still reports to one `CombatEvents`. `broadcast` passes every event on to the picture
(`CombatDisplay`) and to the sound (`CombatSounds`). Neither knows the other, and the rules did
not change for Phase 9. Explosions are the exception: `Explosions` itself tells the sound that
it has started one, because a wreck explodes later than the enemy is shot down.

### Sound without files
Every sound effect and instrument is a small function in `audio/effects.ts` and
`audio/instruments.ts` that calculates samples. `soundWorker.ts` runs them once, in a thread of its
own, so the game never waits: 44 sounds, 7.5 MB in memory, less than one second on the reference
machine, 9 KB to download. The music is a list of notes in `songs.ts`. `Sequencer` reads it step
by step, and `MusicPlayer` plans the notes 0.2 seconds ahead on the clock of the sound card, so a
slow frame never disturbs the rhythm.

`SoundEngine` creates its audio context with the first click or key press, never earlier, because
browsers block it otherwise. The path is: source -> music, effects or loops -> master volume ->
limiter. At most 26 effects play at once, and each has a shortest pause before it repeats. Leaving
a flight ends its loops. The context stops while the page is hidden or the sound is off.

### Weather and light
`Weather` and `dayCycle.ts` are plain TypeScript and tested. `Atmosphere` mixes time of day, clouds
and the sky of a boss into one `Mood`, about eight times per second. `SkyLayers` and all aircraft
are tinted with it. `WeatherDisplay` needs only a few large pictures: two repeating rain textures, one
layer of dark clouds and one lightning bolt. Strikes are at least 3.6 seconds apart, because fast
flashes can cause seizures, and reduced motion leaves the flash out.

### Explosions as data
`config/explosions.ts` lists the layers of every explosion: fireballs, sparks, embers, debris,
burning wreckage, smoke, shockwave and shake. `Explosions` builds all of them with the same code.

### Slow computers
`FrameGuard` watches the frame time. If it stays above 23 ms for 2.5 seconds, the flight continues
with fewer particles and pixels. Browsers also limit pages on purpose, for example to 30 frames per
second when saving battery. If frames are not shorter after 4 seconds, the full picture returns.

### Object pools for bullets and particles
All bullets, missiles, enemy pictures and particles are created when a flight starts and
then reused: 72 bullets, 10 missiles, 220 enemy shells, 4 power-ups, and about 400 visible particles in the largest explosion. When a particle pool
is busy, its oldest particle is taken. This avoids memory churn, which is the usual cause
of stutter in browser shooters.

### Simple collisions
Boxes are enough for a shooter and much cheaper than Matter.js. A bullet can fly further
in one frame than an aircraft is long, so `collision.ts` checks its whole path and not
only its position. One method applies all damage and counts all points, which is why an
enemy can only be destroyed once.

### Everything uses the time of the scene
No effect uses a Phaser timer or tween. Movement, firing, smoke and explosions all advance
by the seconds passed to `update`, so pausing freezes the whole battle.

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
| `TileSprite.texture` reports the size of an internal canvas, not of the picture | `SkyLayers.ts` keeps the picture height itself |
| Every game leaves a listener for tab changes behind | `SkyWarriorsGame.ts` removes it with the game |
| Old canvases keep their graphics memory until the browser cleans up | `SkyWarriorsGame.ts` releases it at once |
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
- Textures no larger than 2048 x 2048. Each enemy type is one picture with all its frames.
- First download under 2.5 MB, not counting music. The landing page uses about 2.1 MB,
  of which 1.6 MB is artwork. The menu aircraft (0.3 MB) loads after the landing page
  appears, and the in-flight aircraft (0.25 MB) and combat pictures (0.95 MB) when a flight starts.
- Menus and game draw at most 2.3 million pixels per frame. Measured in flight on the
  reference machine: about 8 ms per frame at 1800 x 1013 and 10 ms at 2335 x 985, with
  16.7 ms available.
- A heavy battle (nine enemies, constant fire, a missile every second) adds less than 1 ms:
  10 ms per frame at 2022 x 1137, 11 draw calls, at most 243 particles.
- Everything of Phase 5 at once (two strikes, two EMP blasts, shield, triple spread with rapid
  fire and double damage, twelve enemies): 11 to 16 ms per frame in two runs, where the empty
  sky took 10 to 11 ms. The game's own code needs about 1.5 ms of that. 10 draw calls, at most
  312 particles.
- Phase 9 at 1800 x 1013, measured with the same script before and after (median, then the slowest
  5 percent). The new effects cost no more than the old ones, because they reuse the same pools.

| Scene | Phase 6 | Phase 9 |
| --- | --- | --- |
| Empty sky | 9.0 / 10.8 ms | 8.5 / 10.4 ms |
| Thunderstorm | - | 10.6 / 16.6 ms |
| Obsidian against triple spread | 11.2 / 14.0 ms | 9.9 / 13.2 ms |
| Final explosion of a boss | 16.1 / 19.3 ms | 11.8 to 14.3 / 15.0 to 16.8 ms |

## Dependencies

| Package | Why |
| --- | --- |
| `react`, `react-dom` | UI |
| `phaser` | Game engine |
| `motion` | Interface animation (the current name of Framer Motion) |
| `@fontsource/b612`, `@fontsource/saira-extra-condensed` | Fonts, served from our own site |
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
| [Render Free](https://render.com/docs/free) | Sleeps after 15 minutes without traffic, takes about 1 minute to wake. 750 hours per month. 0.1 CPU, 512 MB RAM. May restart at any time | "Waking server" screen, reconnect logic, rooms live in memory, so a restart ends running matches and players see a clear message |

Two warnings:

- **Render:** with a payment method on file, exceeding the included bandwidth is
  billed. Without one, services are suspended instead. Do not add a card.
- **Vercel:** ads, sales or paid features count as commercial use and are not
  allowed on the Hobby plan.

## Security rules

- Only variables starting with `VITE_` reach the browser, and everything there is
  public. Secrets live only on the server.
- `.env` files are ignored by Git. `.env.example` files are added in the phase that
  introduces the first variable. There are none yet.
