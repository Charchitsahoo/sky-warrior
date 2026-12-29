# Game Design

The numbers here are starting values. They get tuned by playing, and once a phase
is built its config files in `client/src/game/config` are the source of truth.

## The game in one paragraph

You fly a fighter from left to right through hostile skies. Enemies arrive in
formations, each with a readable attack pattern. You dodge, shoot, save missiles
for hard targets, collect power-ups, and use special abilities to survive the
moments you would otherwise lose. A mission lasts 3 to 5 minutes and ends in a boss or an
objective. Rewards buy aircraft and upgrades.

## Design rules

1. **Readable first.** Enemy fire is always brighter than the background. Effects
   never hide a bullet that can hurt you.
2. **Every death is explainable.** Attacks are telegraphed before they land.
3. **Movement feels good before anything else is added.** Phase 3 is not finished
   until flying around an empty sky is fun.
4. **Upgrades widen choices.** They never make a mission impossible without them.

## Controls

| Action | Keyboard | Mouse |
| --- | --- | --- |
| Move | WASD or arrow keys | Optional: aircraft follows the pointer |
| Primary gun | Space (hold) | Left button (hold) |
| Missile | Shift or E | Right button |
| Missile strike | Q or 1 | Button on the screen |
| EMP blast | R or 2 | Button on the screen |
| Shield | F or 3 | Button on the screen |
| Pause | Esc or P | Pause button |

`E` launches a missile as well, because Windows offers its Sticky Keys after five presses
of Shift. Mouse controls for flying and shooting are not built yet.

## Flight model

- Arcade flight: acceleration plus drag, so the aircraft has weight but stops fast.
- The aircraft banks and pitches with vertical movement. This is visual only and
  never changes the hitbox.
- The hitbox is smaller than the sprite (about 60 percent), which makes near
  misses feel generous.
- The world scrolls by itself. The player moves inside the visible area.
- Speed is limited in every direction together, so a diagonal is not faster.
- The aircraft slows down before a screen edge instead of hitting it.
- The balance values are in `client/src/game/config/flight.ts`.

## Combat

| Weapon | Role | Limit |
| --- | --- | --- |
| Gun | Constant damage, four levels | Heat: overheats if held too long |
| Missile | Burst damage in an area. Drifts a little towards a target ahead | 8 at most, 0.9 s between launches. 3 come back after every 3 waves |
| Special abilities | Missile strike, EMP blast, shield | Uses and a cooldown |

- **Health** does not regenerate. Only a health pack repairs it.
- While a **shield** is up, nothing can hurt the player, and whatever touches it is damaged.
  It lasts a fixed time. Phase 0 planned a shield that recharges by itself.
- After a hit the player has 1 second of invulnerability. Phase 0 planned 0.6 s, which
  was too short to get away from a bomber.
- Colliding with an enemy damages both.
- Bullets do 1 damage, the middle one of the triple spread 2. A missile does 14, and 6 to everyone within 135 units.
- Every enemy counts and scores once, however many shots hit it at the same moment.
- The balance values are in `client/src/game/config/combat.ts` and `powerups.ts`.

### Weapon levels

| Level | Weapon | Damage per second | Character |
| --- | --- | --- | --- |
| 1 | Cannon | 12 | Single bullets, left and right in turn |
| 2 | Twin cannon | 20 | Two bullets at once |
| 3 | Triple spread | 36 if everything hits | Covers more height, strongest at close range |
| 4 | Laser | 40, to everyone in its line | Goes through enemies, overheats after 4 seconds |

The level stays until the end of the flight. Rapid fire (1.7 times) and double damage work
with every level. Rapid fire does not make the gun hotter.

### Power-ups

- One falls every 12 to 19 seconds. The first is always a weapon upgrade, and so is at least
  every fourth one until the laser is reached.
- The same kind never comes twice in a row. Health packs only appear when the hull is
  damaged, and more often when it is nearly destroyed.
- They appear in the part of the screen that the player can reach, and take about 9 seconds
  to fall.

### Special abilities

| Ability | Effect | Cooldown |
| --- | --- | --- |
| Missile strike | 6 homing missiles, 12 damage each, 4 to everyone within 90 units | 14 s |
| EMP blast | 4 damage within 380 units. Survivors drift without power for 2.8 s | 16 s |
| Shield | 4.5 s of protection, 5 damage to whatever touches it, every 0.35 s | 20 s |

Two uses of each at the start, three at most, and one back after every three waves.

### Balance

Enemies get 7 percent tougher with every wave from wave 4 on, up to four times. This was set
with simulated battles, 40 for each kind of player:

| Player | Without power-ups and abilities | With both |
| --- | --- | --- |
| Slow reactions | 104 s, wave 10 | 165 s, wave 17 |
| Average | 112 s, wave 12 | 222 s, wave 23 |
| Quick | 145 s, wave 15 | 282 s, wave 28 |

So the new tools roughly double a flight, and even a quick player is shot down in the end.
The simulated players are simple. Real play may need other values.

## Aircraft

All names and shapes are original. Only the Kestrel exists so far. Phase 5 gave it the three
abilities above, so the hangar phase has to decide how the specials below fit in.

| Aircraft | Style | Special | Unlock |
| --- | --- | --- | --- |
| Kestrel | Balanced | Afterburner dash (invulnerable) | Start |
| Wasp | Fast, fragile | Decoy flares (clear homing shots) | Campaign mission 3 |
| Bulwark | Slow, heavy | Overshield | Campaign mission 6 |
| Tempest | Missile specialist | Missile swarm | Credits |
| Eclipse | High skill | Time slow (single player only) | Finish the campaign |

Each aircraft has four upgrade tracks (gun, missiles, hull, engine) with 5 levels.

## Enemies

| Class | Behaviour | Health | Points | Built in |
| --- | --- | --- | --- | --- |
| Scout | Flies in formation | 3 | 100 | Phase 4 |
| Interceptor | Turns towards the player, then dashes | 8 | 250 | Phase 4 |
| Bomber | Slow and tough | 32 | 600 | Phase 4 |
| Gunship | Holds position, fires spreads | - | - | Phase 6 |
| Missile carrier | Launches homing missiles that can be shot down | - | - | Phase 6 |
| Ace | Dodges and mirrors the player | - | - | Phase 6 |

In Phase 4 enemies are targets: they fly, hunt and collide, but do not shoot. Their own
weapons (light fire, mines) come with Phase 6.

Formations built so far: sine wave, V, wall with gaps, and two lines that change places.
Line, pincer and escort come later.

Enemies arrive in waves. A wave has points to spend (3 at first, 1.7 more each time) and
buys enemies with them, so later waves are larger, faster and closer together. From wave 4
on, every enemy is also tougher.
Interceptors appear from wave 2 and bombers from wave 4. Everyone enters from outside the
right edge, and never at the height of a player who is close to it.

## Bosses

Each boss has an entrance, a health bar, 2 or 3 phases, and one signature attack.

| Boss | Signature attack |
| --- | --- |
| Ironclad (armoured bomber) | Turrets must be destroyed first |
| Stormcaller (weather platform) | Lightning columns with a warning line |
| Leviathan (flying carrier) | Launches fighters and sweeps with a beam |

## Modes

- **Campaign:** 9 missions, 3 environments with 3 missions each. The third mission
  in each environment is a boss.
- **Endless survival:** difficulty rises by a budget. Each wave spends "threat
  points" on enemies, and the budget grows over time. A boss appears every 10 waves.
- **Multiplayer:** 2 to 4 pilots per room, free for all, first to 10 kills or
  5 minutes. Aircraft upgrades are switched off so matches stay fair.

## Score and rewards

- Phase 4 counts the plain enemy value. The multiplier below is not built yet.
- Score = enemy value x combo multiplier (1x to 5x). The combo drops when you are
  hit or go 3 seconds without a kill.
- Credits come from kills, objectives and finishing without damage.
- Missions award 1 to 3 stars.
- Credits, stars, upgrades and unlocked aircraft last for one session. They are kept
  in memory, so reloading the page starts a new career.

## Game states

```mermaid
stateDiagram-v2
  [*] --> Loading
  Loading --> Menu
  Loading --> Error
  Menu --> Playing: start mission
  Playing --> Paused
  Paused --> Playing
  Paused --> Menu: quit
  Playing --> Victory: objective complete
  Playing --> GameOver: health is 0
  Victory --> Menu
  GameOver --> Playing: retry
  GameOver --> Menu
```
