# Sky Warriors

A 2D side-scrolling air combat game for the browser, built with React, TypeScript
and Phaser 3.

**Status:** Phase 5 of 13 (power-ups, weapon upgrades and special abilities). Press
**Play now** to fight waves of enemy aircraft. See the [roadmap](docs/ROADMAP.md).

## Run it

You need [Node.js](https://nodejs.org) 22.13 or newer.

```
npm install
npm run dev
```

Then open http://localhost:5173.

## Commands

Run these in the project's main folder.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm run check` | Runs type check, lint, tests and production build |
| `npm run build` | Creates the production build in `client/dist` |
| `npm run preview` | Serves the production build at http://localhost:4173 |
| `npm run test` | Runs the automated tests |

## Controls

| Key | While flying | In the menus |
| --- | --- | --- |
| W or arrow up | Climb | Previous entry |
| S or arrow down | Dive | Next entry |
| A or arrow left | Fall back | - |
| D or arrow right | Move ahead | - |
| Space (hold) | Machine gun | - |
| Shift | Launch a missile (also E) | - |
| Q | Missile strike (also 1) | - |
| R | EMP blast (also 2) | - |
| F | Shield (also 3) | - |
| Esc | Pause and resume (also P) | Go back |
| Enter | - | Open or choose |

The three abilities also have buttons on the screen that you can click or tap. The gun
overheats if you hold it for too long. Flying into an enemy damages you both.

Windows may ask about Sticky Keys when you press Shift five times in a row. Answer no, or
use E instead.

The game also pauses by itself when you switch to another window. You need a keyboard
to fly; touch and mouse controls come later.

## Power-ups

They fall from the top of the screen every 12 to 19 seconds. Fly into one to collect it.

| Power-up | Looks like | Effect |
| --- | --- | --- |
| Health pack | Green square with a cross | Repairs 30 percent of the hull |
| Shield | Blue shield | Nothing can hurt you for 6 seconds |
| Rapid fire | Orange circle with arrows | The gun fires 1.7 times as fast for 8 seconds |
| Double damage | Red octagon with x2 | The gun does twice the damage for 8 seconds |
| Weapon upgrade | Purple hexagon with arrows | The next weapon level |
| Score bonus | Golden star | 500 points |

A repair or an upgrade that you do not need gives 150 points instead.

## Weapon levels

| Level | Weapon | Shots |
| --- | --- | --- |
| 1 | Cannon | Single bullets, left and right in turn |
| 2 | Twin cannon | Two bullets side by side |
| 3 | Triple spread | Three bullets that spread out, the middle one is stronger |
| 4 | Laser | A beam that burns through everything in its line. Overheats sooner |

## Special abilities

| Ability | Effect | Recharges in |
| --- | --- | --- |
| Missile strike | Six missiles that each find an enemy of their own | 14 seconds |
| EMP blast | A shock wave that damages everyone near you and disables them for 2.8 seconds | 16 seconds |
| Shield | 4.5 seconds of protection. It damages whatever touches it | 20 seconds |

You start with two uses of each. After every three waves you get one use of each back (three
at most) and up to three missiles. The game does not let you waste an ability: a strike or an
EMP blast needs an enemy on the screen. An enemy outside the blast is not affected, though.

Nothing is saved: settings return to their defaults when you reload the page. This
project has [no database](docs/ARCHITECTURE.md#no-database-ever) by design.

## Changing the artwork

The aircraft, clouds and mountains are rendered by a small tool that is not part of
the game. You only need it to change the pictures. See [Assets](docs/ASSETS.md).

## Documentation

- [Game design](docs/GAME_DESIGN.md): mechanics, aircraft, enemies, modes
- [Architecture](docs/ARCHITECTURE.md): structure, technical decisions, free-tier limits
- [Assets](docs/ASSETS.md): artwork plan, licences, credits
- [Roadmap](docs/ROADMAP.md): phases, status, risks
