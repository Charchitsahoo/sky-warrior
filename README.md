# Sky Warriors

Arcade air combat in the browser. Fly a twin-engine fighter against waves of enemy aircraft
and giant bosses, on a computer with the keyboard or on a phone with both thumbs.

**[Play now at sky-warrior.vercel.app](https://sky-warrior.vercel.app)**

![A battle at sunset: the player fires at a formation of red fighters and a bomber](docs/images/battle.jpg)

Built with React, TypeScript and Phaser 3. All artwork, sounds and music are original and made
for this project. There is nothing to install, no account and no database.

| | |
| --- | --- |
| ![Ironclad, a flying fortress, in a thunderstorm](docs/images/ironclad.jpg) | ![Obsidian against the laser on a violet night](docs/images/obsidian.jpg) |
| ![The main menu above the clouds](docs/images/menu.jpg) | ![Touch controls on a phone: a stick on the left, trigger and abilities on the right](docs/images/phone.jpg) |

## Features

- **Five enemy types and two bosses**, each with its own way of flying and shooting, in 14 formations
- **Four weapon levels** from a cannon to a laser, homing missiles and three special abilities
- **Six power-ups** that fall from the sky
- **Day, night and weather:** sunsets, moonlit nights, rain and thunderstorms while you fight
- **Sound and music calculated in the browser**, so there are no audio files to download
- **Keyboard and touch:** the controls change by themselves with whatever you use
- **60 frames per second** on an ordinary laptop with integrated graphics
- Settings for sound, graphics and reduced motion

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Fly | W A S D or arrow keys | Drag anywhere on the left |
| Machine gun | Space (hold) | Trigger (hold) |
| Launch a missile | Shift or E | Missile button |
| Missile strike | Q or 1 | First small button |
| EMP blast | R or 2 | Second small button |
| Shield | F or 3 | Third small button |
| Pause | Esc or P | Pause button |
| Sound on or off | M | In the pause menu |

In the menus, use the arrow keys, Enter and Esc, or click and tap.

- The gun overheats if you hold it for too long. On a phone, the ring around the trigger shows
  its temperature.
- On a phone, turn the screen sideways for a larger view, and tap the full screen button if your
  browser shows one.
- Windows may ask about Sticky Keys when you press Shift five times in a row. Answer no, or
  use E instead.
- The game pauses by itself when you switch to another window.

## Run it on your computer

You need [Node.js](https://nodejs.org) 24, or 22 from version 22.13.

```
git clone https://github.com/Charchitsahoo/sky-warrior.git
cd sky-warrior
npm install
npm run dev
```

Then open http://localhost:5173.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm run check` | Runs type check, lint, tests and production build |
| `npm run build` | Creates the production build in `client/dist` |
| `npm run preview` | Serves the production build at http://localhost:4173 |
| `npm run test` | Runs the automated tests |

## The battle

### Enemies

Everything enemies fire is pink. A pink glow at the muzzle shows who is about to shoot.

| Enemy | Appears from | Behaviour | Points |
| --- | --- | --- | --- |
| Scout | Wave 1 | Flies straight or in a snake, single shots | 100 |
| Interceptor | Wave 2 | Fast, changes direction, three shots at a time | 250 |
| Kamikaze | Wave 3 | Aims at you and dives. Dodge late | 150 |
| Bomber | Wave 4 | Slow and tough, fires fans of heavy shells | 600 |
| Elite (black and gold) | Wave 6 | Keeps its distance, dodges, fires aimed bursts | 1,000 |

With every wave they get tougher, shoot more often and combine into harder groups. Nobody
appears right in front of you or shoots at close range.

### Bosses

A warning announces every boss. The marks on its health bar show where it changes tactics.

| Boss | First seen | Attacks | Points |
| --- | --- | --- | --- |
| Ironclad, a flying fortress | Wave 5 | Broadsides, shell barrages, a sweeping gun, homing rockets you can shoot down, kamikaze drones | 5,000 |
| Obsidian, a prototype hunter | Wave 10 | Needles, spirals, rings, a beam, a dash across the screen, walls of shells with a gap | 10,000 |

They return in turn every five waves, stronger each time. A pink line shows where a beam or a
dash will hit. A victory brings power-ups, missiles and ability uses.

### Power-ups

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

### Weapon levels

| Level | Weapon | Shots |
| --- | --- | --- |
| 1 | Cannon | Single bullets, left and right in turn |
| 2 | Twin cannon | Two bullets side by side |
| 3 | Triple spread | Three bullets that spread out, the middle one is stronger |
| 4 | Laser | A beam that burns through everything in its line. Overheats sooner |

### Special abilities

| Ability | Effect | Recharges in |
| --- | --- | --- |
| Missile strike | Six missiles that each find an enemy of their own | 14 seconds |
| EMP blast | A shock wave that damages everyone near you and disables them for 2.8 seconds | 16 seconds |
| Shield | 4.5 seconds of protection. It damages whatever touches it | 20 seconds |

You start with two uses of each. After every three waves you get one use of each back (three
at most) and up to three missiles.

## Good to know

- **Sound** starts after your first click, tap or key press, because browsers do not allow it earlier.
- **Reduced motion** (in the settings, or taken from your device) turns off lightning flashes,
  screen shake, the brightest explosion flashes and most interface animations.
- **Graphics: Performance** draws fewer particles and pixels. If a computer cannot keep up, the
  game does that by itself.
- **Nothing is saved.** Settings and the best score last until you close or reload the page. This
  project has [no database](docs/ARCHITECTURE.md#no-database-ever) by design.

## Deployment

The live version at [sky-warrior.vercel.app](https://sky-warrior.vercel.app) runs on the free plan of
Vercel. The game is a static website without a server. [vercel.json](vercel.json) holds everything
Vercel needs: the build command, long cache times for files that never change, and security headers.

To publish your own copy:

1. Import the repository at [vercel.com/new](https://vercel.com/new).
2. Leave all settings as they are and press **Deploy**.

Every push to `main` then publishes a new version. No environment variable is required.
[client/.env.example](client/.env.example) explains the only optional one.

## Documentation

- [Game design](docs/GAME_DESIGN.md): mechanics, balance, enemies and bosses
- [Architecture](docs/ARCHITECTURE.md): structure, technical decisions, performance, limits
- [Assets](docs/ASSETS.md): how pictures, sounds and music are made, licences and credits
- [Roadmap](docs/ROADMAP.md): what was built when
