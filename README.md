# Aldencarte — a forge of medieval worlds

A randomly generated world map that will one day be the cradle of a medieval
town builder. Every press of **⚒ Forge a New World** draws a fresh realm as an
aged, hand-inked atlas plate — parchment, watercolor washes, antique coastline
water-rings, mountain and forest glyphs, a compass rose, and a cartouche naming
the realm.

![screenshot](docs/screenshot.png)

## Running it

Zero dependencies, zero build. Serve the folder and open it:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

(or `npx serve`, or any static file server — opening `index.html` directly
from disk also works in most browsers.)

## What the world contains

- **Terrain** — seeded simplex-noise elevation with domain warping and ridged
  mountains, moisture and temperature fields, and a dozen biomes: ocean
  shelves, strands, marshes, meadows, broadleaf forest, pinewood, hills,
  heath, tundra, peaks and snowcaps.
- **Rivers & lakes** — traced downhill from mountain springs, merging as they
  go, pooling into lakes when trapped. The longest river earns a name.
- **Names everywhere** — the realm, isles, seas, mountain ranges, forests,
  rivers, and every hamlet get medieval-flavoured generated names.
- **Folk & relics** — hamlets sited where water, timber and good soil meet,
  joined by winding roads (A* over terrain cost); old ruins, wayside shrines,
  standing stones and watchtowers scattered between.
- **Sea flourishes** — serpents, whales and galleons drawn in the deeps,
  rhumb lines, a scale bar in leagues.

## A living world

With **Living world** enabled the map breathes: surf breaks along the coasts,
lakes glint, cloud shadows drift with the wind, gull flocks cross the sky,
hearth smoke rises from every hamlet, and ships sail the deeps — steering
around headlands on their own, wakes trailing behind.

## Interacting

- **Drag** to pan, **scroll** to zoom.
- **Hover** for the local lore — region, terrain, nearby places.
- **Click land** to send out the surveyor: a founding banner is planted and
  the *Surveyor's Report* rates fresh water, sea access, timber, stone,
  arable land and level ground — the seed of the town to come.
- **Tweak the sliders** (landmass shape, sea level, mountains, warmth,
  rainfall, woodland, rivers, hamlets) — the world regenerates in place with
  the same seed. The seed box makes any world reproducible: share the seed,
  share the world.

## Code layout

| File | Purpose |
| --- | --- |
| `js/rng.js` | seeded RNG (xmur3 + mulberry32) and hash jitter |
| `js/noise.js` | seeded simplex noise, fBm, ridged multifractal |
| `js/names.js` | name generators (realms, towns, seas, rivers…) |
| `js/worldgen.js` | fields → biomes → rivers → regions → settlements → roads |
| `js/glyphs.js` | hand-inked canvas glyphs (mountains, trees, ships…) |
| `js/render.js` | the atlas plate: parchment, washes, coasts, labels, frame |
| `js/anim.js` | the living overlay: waves, ships, birds, smoke, clouds |
| `js/main.js` | UI wiring, pan/zoom, tooltip, surveyor |

No frameworks, no bundler, no network calls — plain ES2020 and Canvas 2D.
