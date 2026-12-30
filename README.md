# Sky Warriors

A 2D side-scrolling air combat game for the browser, built with React, TypeScript
and Phaser 3.

**Status:** Phase 9 of 13 (advanced graphics, sound and cinematic bosses). Phases 7 and 8 are
skipped for now. Press **Play now** to fight waves of enemy aircraft, with a boss after every
fifth wave. See the [roadmap](docs/ROADMAP.md).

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
| M | Sound on or off | Sound on or off |
| Left and right | - | Move a volume slider in the pause menu |

The three abilities also have buttons on the screen that you can click or tap. The gun
overheats if you hold it for too long. Flying into an enemy damages you both.

Windows may ask about Sticky Keys when you press Shift five times in a row. Answer no, or
use E instead.

The game also pauses by itself when you switch to another window. You need a keyboard
to fly; touch and mouse controls come later.

## Enemies

Everything enemies fire is pink. A pink glow at the muzzle shows who is about to shoot.

| Enemy | Appears from | Behaviour | Points |
| --- | --- | --- | --- |
| Scout | Wave 1 | Flies straight or in a snake, single shots | 100 |
| Interceptor | Wave 2 | Fast, changes direction, three shots at a time | 250 |
| Kamikaze | Wave 3 | Aims at you and dives. Dodge late | 150 |
| Bomber | Wave 4 | Slow and tough, fires fans of heavy shells | 600 |
| Elite (black and gold) | Wave 6 | Keeps its distance, dodges, fires aimed bursts | 1,000 |

They fly in 14 formations. With every wave they get tougher, shoot more often and combine
into harder groups. Nobody appears right in front of you or shoots at close range.

## Bosses

A warning announces every boss. The marks on its health bar show where it changes tactics.

| Boss | First seen | Attacks | Points |
| --- | --- | --- | --- |
| Ironclad, a flying fortress | Wave 5 | Broadsides, shell barrages, a sweeping gun, homing rockets you can shoot down, kamikaze drones | 5,000 |
| Obsidian, a prototype hunter | Wave 10 | Needles, spirals, rings, a beam, a dash across the screen, walls of shells with a gap | 10,000 |

They return in turn every five waves, stronger each time. A pink line shows where a beam or a
dash will hit. A victory brings power-ups, missiles and ability uses.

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

## Sound

The game has a soundtrack for the menu, the battle and the bosses, and sounds for every weapon,
hit, explosion, power-up and warning. All of it is original and calculated in the browser, so
there are no audio files to download or license.

- Browsers allow sound only after your first click or key press. Until then the game is silent.
- The settings and the pause menu have sliders for the master volume, music and effects.
- `M` or the speaker button turns everything off and on.
- The sound stops while the window is hidden, and the music gets quiet while you pause.

## Sky and weather

One day in the game takes about four minutes: day, golden light, sunset, a night with moon and
stars, and dawn. Clouds build up into rain and thunderstorms and clear again. Ironclad brings a
storm with it, Obsidian a violet night with dry lightning. None of this changes the rules.

**Reduced motion** (in the settings, or taken from your device) turns off lightning flashes,
screen shake, the brightest explosion flashes and most interface animations. **Graphics:
Performance** draws fewer particles and pixels. If your computer cannot keep up, the game
reduces them by itself.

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
