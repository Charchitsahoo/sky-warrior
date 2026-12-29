# Sky Warriors

A 2D side-scrolling air combat game for the browser, built with React, TypeScript
and Phaser 3.

**Status:** Phase 4 of 13 (weapons and combat). Press **Play now** to fight waves of
enemy aircraft with a machine gun and missiles. See the [roadmap](docs/ROADMAP.md).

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
| Esc | Pause and resume (also P) | Go back |
| Enter | - | Open or choose |

The machine gun overheats if you hold it for more than about six seconds. You start with
eight missiles, and there is no way to refill them yet. Flying into an enemy damages you
both.

Windows may ask about Sticky Keys when you press Shift five times in a row. Answer no, or
use E instead.

The game also pauses by itself when you switch to another window. You need a keyboard
to fly; touch and mouse controls come later.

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
