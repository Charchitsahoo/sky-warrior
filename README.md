# Sky Warriors

A 2D side-scrolling air combat game for the browser, built with React, TypeScript
and Phaser 3.

**Status:** Phase 2 of 13 (landing page and main menu). You can explore the landing
page, the animated menu and the settings. There is no gameplay yet. See the [roadmap](docs/ROADMAP.md).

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

| Key | In the main menu |
| --- | --- |
| Arrow up / down, or W / S | Choose an entry |
| Enter | Open it |
| Esc | Go back |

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
