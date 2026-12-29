# Game Design

The numbers here are starting values. They get tuned by playing, and once a phase
is built its config files in `client/src/game/config` are the source of truth.

## The game in one paragraph

You fly a fighter from left to right through hostile skies. Enemies arrive in
formations, each with a readable attack pattern. You dodge, shoot, save missiles
for hard targets, and use your aircraft's special ability to survive the moments
you would otherwise lose. A mission lasts 3 to 5 minutes and ends in a boss or an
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
| Missile | E | Right button |
| Special ability | Shift | - |
| Pause | Esc or P | Pause button |

The original brief did not name a missile key. `E` is reachable from WASD; arrow
key players can also use `Enter`.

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
| Machine gun | Constant damage | Heat: overheats if held too long |
| Missile | Homing burst damage | Limited stock, refilled by pickups |
| Special | One per aircraft | Cooldown |

- **Health** does not regenerate. **Shield** absorbs damage first and recharges
  after 4 seconds without a hit.
- After a hit the player has 0.6 seconds of invulnerability.
- Colliding with an enemy damages both.

## Aircraft

All names and shapes are original.

| Aircraft | Style | Special | Unlock |
| --- | --- | --- | --- |
| Kestrel | Balanced | Afterburner dash (invulnerable) | Start |
| Wasp | Fast, fragile | Decoy flares (clear homing shots) | Campaign mission 3 |
| Bulwark | Slow, heavy | Overshield | Campaign mission 6 |
| Tempest | Missile specialist | Missile swarm | Credits |
| Eclipse | High skill | Time slow (single player only) | Finish the campaign |

Each aircraft has four upgrade tracks (gun, missiles, hull, engine) with 5 levels.

## Enemies

| Class | Behaviour | First seen |
| --- | --- | --- |
| Scout | Flies in formation, light fire | Phase 4 |
| Interceptor | Aims at the player, then dashes | Phase 6 |
| Bomber | Slow, tough, drops mines | Phase 6 |
| Gunship | Holds position, fires spreads | Phase 6 |
| Missile carrier | Launches homing missiles that can be shot down | Phase 6 |
| Ace | Dodges and mirrors the player | Phase 6 |

Formations: line, V, wall, sine wave, pincer, and escort around a bomber.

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
