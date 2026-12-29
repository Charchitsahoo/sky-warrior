# Asset Plan

## Rules

- Allowed: artwork made for this project, CC0, CC-BY (with credit), and fonts under
  the SIL Open Font License.
- Not allowed: assets from other games, "free for personal use" files, real air
  force insignia, or anything without a clear licence.
- No emoji in place of artwork.
- Every third-party file is added to the credits table **in the same commit** that
  adds the file.

## How artwork is made

| Asset | Method | Phase |
| --- | --- | --- |
| Aircraft, enemies, bosses | Original SVG, rasterised by Phaser at load time | 2 to 8 |
| Skies, mountains, clouds | Original SVG and generated canvas gradients | 2, 5 |
| Bullets, sparks, smoke, glow | Small textures generated in code | 4, 5 |
| Icons | Original inline SVG | 2 |

SVG suits this project: files are tiny, recolouring for hangar skins is simple, and
the artwork is original. Its weak point is fine surface detail, so aircraft are
built from separate layers (body, wing, canopy, engine glow, shading) to look rich
and to allow banking animation.

## Sources to look at for audio (Phase 9)

- [Kenney](https://kenney.nl/assets) for interface and effect sounds
- [Freesound](https://freesound.org), filtered to CC0
- [OpenGameArt](https://opengameart.org), checking the licence of each file

## Size limits

| Type | Limit |
| --- | --- |
| One aircraft SVG | 30 KB |
| One background layer | 150 KB |
| One sound effect | 60 KB |
| One music track | 1.5 MB, loaded only when needed |

## Credits

| File | Author | Licence | Source |
| --- | --- | --- | --- |
| `client/public/assets/images/emblem.svg` | Made for Sky Warriors | Project | Original |
| `client/public/favicon.svg` | Made for Sky Warriors | Project | Original |
