<div align="center">

# PELAGIC: Natural Light

**A continuous 1.3 km 3D ocean in vanilla JavaScript and Babylon.js.**  
Swim from sunlit coral heads to black hydrothermal spires, catalog 53 marine species, and follow glowing shoals out to nine leviathans patrolling the survey rim.

[![Play Live](https://img.shields.io/badge/Play_Live-Cloudflare_Workers-F38020?style=for-the-badge&logo=cloudflareworkers&logoColor=white)](https://pelagic-natural-light.harisharraz02.workers.dev)
[![Engine](https://img.shields.io/badge/Babylon.js-9.40.0-BB464B?style=for-the-badge&logo=babylondotjs&logoColor=white)](https://www.babylonjs.com/)
[![Build](https://img.shields.io/badge/Build_Step-Zero-0E7C7B?style=for-the-badge)](#quick-start)
[![Species](https://img.shields.io/badge/Field_Journal-53_Species-1B4965?style=for-the-badge)](#the-12-dive-sites)

<br />

<img src="docs/screenshots/hero-sunlit-reef.png" alt="PELAGIC: Natural Light title screen over Sunlit Reef with a hawksbill turtle and limestone coral arch" width="100%" />

*Sunlit Reef at 8.4 m: real-time refracted caustics, volumetric sun shafts, limestone coral arch, and a hawksbill turtle swimming across the sand channel.*

</div>

---

## Inside the Ocean

PELAGIC: Natural Light (v16) is an offline-first, metre-scale 3D underwater exploration and wildlife photography game built with 48 vanilla ES module, HTML, and CSS files (22,019 lines of code), zero npm dependencies, and zero bundler. Every seabed contour, caustic web, hull bulkhead, animal shader, and hydrophone soundscape runs directly in the browser.

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/wreck-manta.png" alt="The Wreck at 23 meters with an oceanic manta gliding above the mast and schooling fish" width="100%" />
      <p align="center"><strong>The Wreck (23 m)</strong><br />Oceanic manta banking above the sunken steel hull and fusilier schools.</p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/dive-map.png" alt="Circular 1.3 km bathymetric dive map showing 12 dive sites, 5 meter contours, and wildlife trails" width="100%" />
      <p align="center"><strong>1.3 km Bathymetric Atlas</strong><br />5 m seafloor contours, 12 dive sites, 9 wildlife trails, and 9 boundary echoes.</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/kraken-boundary.png" alt="Survey Boundary at 71 meters face to face with a giant Kraken" width="100%" />
      <p align="center"><strong>Survey Boundary (71 m)</strong><br />Face to face with the North Echo beyond the 650 m survey rim.</p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/field-journal.png" alt="Field journal showing 53 cataloged marine species with custom silhouettes and seafloor filter" width="100%" />
      <p align="center"><strong>53-Species Field Journal</strong><br />Line-of-sight wildlife scanning, macro close-up lens, and scientific field notes.</p>
    </td>
  </tr>
</table>

---

## What Makes It Tick

- **Continuous 1.3 km circular world (`650 m` radius)**: No loading screens or teleport arenas. You can swim from the 7 m coral heads of Sunlit Reef all the way inside The Wreck's flooded Cargo Hold, down past the 88 m sulphide chimneys of Smoker Fields, and out to the dark shelf-break rim.
- **53 cataloged marine species**: Three articulated GLB hero animals (`hawksbill.glb`, `manta.glb`, `whale-shark.glb`) swim alongside 50 procedurally sculpted, skin-charted, and animated species, from 17 cm Pacific viperfish and cleaner shrimp to schooling yellowfin tuna and giant oarfish.
- **Three live dive conditions (Forecast)**: Switch between **Clear Water**, **Drift Current**, and **Blackwater** on the fly without leaving your spot. Changing water mass alters fog attenuation, sunlight, bioluminescence, current vectors, glowing trail routes, leviathan entry lanes, and benthic animal behavior.
- **Geometry-scored photography and 2K PNG export**: Press `P` to capture a clean 2048 px PNG without HUD overlays. Six photo assignments score your shot at shutter time against real posed mesh vertices, eye/pupil visibility, framing, camera steadiness, and Wide Lens (`X`) coverage.
- **Dual-path 3D renderer**: Hardware WebGL drives custom water refraction, branching caustics, and a 4-channel orthographic sun-space shadow rasterizer (`realism-light.js`). On devices without GPU acceleration, `software.js` drops cleanly into a full CPU software z-buffer rasterizer running the exact same Babylon scene nodes and animated vertices.
- **100% synthesized underwater hydrophone**: `realism-sound.js` synthesizes eight spatially panned habitat soundscapes locally using the Web Audio API, muffled dynamically by depth and overhead steel enclosure, with zero audio sample files.

---

## The 12 Dive Sites

Each dive site sits in shared world coordinates (`-Z` is north, `y = 0` is the waterline). You can swim between them freely or glide from the Dive Map (`M`).

| # | Dive Site | Arrival Depth | Logged Species | Habitat Highlights |
| :-: | :--- | :-: | :-: | :--- |
| 01 | **Sunlit Reef** | `7 m` | 10 | Coral heads, limestone arch, hawksbill turtle, butterflyfish, reef crabs, giant clam |
| 02 | **The Wreck** | `23 m` | 8 | Sunken steel hull, oceanic manta, red lionfish, giant trevally, banded sea krait |
| 03 | **Cargo Hold** | `33 m` | 4 | Flooded ship interior (accessible via key `5`), steel deck shadow occlusion, cleaner shrimp station |
| 04 | **Open Blue** | `20 m` | 7 | Whale shark, spinner dolphins, sailfish, scalloped hammerheads, ocean sunfish, yellowfin tuna |
| 05 | **The Trench** | `64 m` | 5 | Deep canyon drop-off, lanternfish, moon jellies, giant oarfish, bigfin reef squid |
| 06 | **Kelp Cathedral** | `21 m` | 5 | Swaying multi-blade kelp forest, giant kelpfish, weedy seadragon, commercial scallop |
| 07 | **Glass Caverns** | `51 m` | 6 | Vaulted reef overhangs, day octopus, basket star, chambered nautilus, whitetip reef shark |
| 08 | **Smoker Fields** | `88 m` | 4 | Hydrothermal black sulphide spires, vent squat lobsters, giant spider crabs |
| 09 | **Shimmergrass Banks** | `17 m` | 1 | Western eelgrass meadows, limestone outcrops, longhorn cowfish |
| 10 | **Outer Atoll** | `14 m` | 1 | Eastern coral rim, emperor angelfish |
| 11 | **Sandwave Flats** | `29 m` | 1 | Southern sand dunes, zebra shark |
| 12 | **Midnight Ridge** | `89 m` | 1 | Deep northern ridge, Pacific viperfish, direct jump-off to the North Echo (`E`) |

---

## Forecast, Photo Assignments, and the Outer Rim

### Dive Conditions (`N`)

Switching the forecast updates the water shader, wildlife trails, and animal routines across the ocean. Observing the same subject in two different conditions unlocks comparative notes in your **Field Notebook**.

| Condition | Visibility & Flow | Ecological Shift |
| :--- | :--- | :--- |
| **Clear Water** | Calm flow, long sightlines | Shoals follow a straight bearing to the rim; the silver visiting fish lingers longer at the Cargo Hold cleaner shrimp. |
| **Drift Current** | 2.25x current flow, slight haze | Feeding shoals bend into side channels on the right; the commercial scallop lifts highest off the kelp-bed sand. |
| **Blackwater** | 0.45x sunlight, 1.45x bioluminescent glow | Shoals drift left of normal bearings; firefly squid flash in sync; the shame-faced crab steps farthest out of its hollow. |

### Expedition Photo Assignments (`G`)

| Category | Subject | Assignment | Best Condition / Tip |
| :--- | :--- | :--- | :--- |
| **Giant** | Crown Hydra | *Five gazes* | Fit all 5 heads (10 eyes) fanned apart in one portrait; try Wide Lens (`X`). |
| **Giant** | Riftback | *A living ridge* | Catch snout, eye, and raised crest in side profile along the ESE ridge. |
| **Giant** | Vault Ray | *Beneath the wings* | Lamp off; drift quietly sideways for 2 s without boosting until the ray banks to reveal its gills. |
| **Seafloor** | Commercial scallop | *Off the sand* | Best in **Drift Current**. Hold the close-up and shoot as the valves clap clear of the sand. |
| **Seafloor** | Banded cleaner shrimp | *A patient visitor* | Best in **Clear Water**. Light the Cargo Hold crate and capture the shrimp cleaning the visiting fish. |
| **Seafloor** | Shame-faced crab | *Breaking cover* | Best in **Blackwater**. Shoot as the claws open and the crab steps out of its sandy hollow. |

<details>
<summary><strong>Spoiler Guide: 9 Rim Leviathans, Bioluminescent Trails, and Station 07</strong></summary>

<br />

Nine outer channels ring the 650 m survey boundary across three sectors (`North`, `East`, `South & West`). Each channel pairs a glowing wildlife trail with a giant patrolling past the optical sill. Rushing a giant with your flashlight on startles it into retreat; calm approaches without the lamp keep encounters open.

| Sector | Trail Name | Bearing & Depth | Leading Shoal | Boundary Giant |
| :--- | :--- | :-: | :--- | :--- |
| North | Violet Drift | `315°` at `80 m` | Comb jellies | **False Reef** |
| North | Lantern Run | `000°` at `71 m` | Lanternfish | **Kraken** |
| North | Amber Current | `045°` at `49 m` | Firefly squid | **Glassjaw** |
| East | Starwake | `075°` at `52 m` | Lanternfish | **Mirrorcoil** |
| East | Pearl Veil | `110°` at `25 m` | Comb jellies | **Riftback** |
| East | Cinder Pass | `150°` at `27 m` | Firefly squid | **Bellwraith** |
| South & West | Lilac Rise | `190°` at `31 m` | Comb jellies | **Crown Hydra** |
| South & West | Silver Shoal | `230°` at `38 m` | Lanternfish | **Bone Lantern** |
| South & West | Firefly Cut | `270°` at `40 m` | Firefly squid | **Vault Ray** (222 m wingspan) |

**Hidden Lore: Station 07**  
At the third shoal of **Amber Current**, blue lanternfish split east (`090°`, `51 m` deep) toward a flooded, tension-leg listening station. Swim through the open west naval hatch and approach the green sonar scope (`E`) to recover *Station 07: Last transmission*.

</details>

---

## Architecture

A single right-handed metre-scale world drives both hardware WebGL rendering and the CPU software fallback. Camera transforms, terrain height queries (`heightAt`), collision boxes, optical clarity (`echoClarity`), and live posed vertex buffers are shared end-to-end.

```mermaid
flowchart TD
    UI["HUD, Dive Map, Journal & Album (index.html, ui.js, style.css)"]
    APP["Core Loop, Scanner & Camera Director (app.js, navigation.js)"]
    COND["Dive Forecast & Field Notebook (dive-conditions.js, dive-notebook.js)"]
    EXP["Shutter Scoring & 2K Photo Export (expedition.js, dive-wildlife.js)"]

    TERRAIN["Bathymetry, Wreck, Outer Ring & Station 07 (terrain.js, expansion-terrain.js, round-terrain.js, round-landmarks.js, survey-station.js)"]
    FAUNA["53 Species: 3 GLBs + 50 Procedural Rigs (wildlife.js, expansion-wildlife.js, life-*.js)"]
    RIM["9 Wildlife Trails & 9 Rim Leviathans (deep-trails.js, kraken-encounter.js, leviathan-routes.js, encounter-behavior.js)"]

    OPTICS["Sun-Space Shadow Charts & Flashlight Occlusion (realism-light.js, outer-echo.js)"]
    WATER["WebGL Water Shaders & Caustics (water.js + Babylon.js 9.40)"]
    SOFT["CPU Software 3D Z-Buffer Fallback (software.js)"]
    AUDIO["8-Station Synthesized Web Audio Hydrophone (realism-sound.js)"]

    UI <--> APP
    COND --> APP
    COND --> RIM
    COND --> WATER
    APP --> EXP
    APP --> TERRAIN
    APP --> FAUNA
    APP --> RIM
    TERRAIN --> OPTICS
    FAUNA --> OPTICS
    OPTICS --> WATER
    OPTICS --> SOFT
    TERRAIN --> WATER
    FAUNA --> WATER
    RIM --> WATER
    TERRAIN --> SOFT
    FAUNA --> SOFT
    RIM --> SOFT
    APP --> AUDIO
```

---

## Controls

### Desktop

| Action | Keys |
| :--- | :--- |
| Swim | `W` `A` `S` `D` or Arrow keys |
| Look around | Click and drag canvas, or `U` `O` `I` `K` (`L` to lock cursor, `Esc` to release) |
| Rise / Descend | `Space` / `C` or `Ctrl` |
| Boost / Slow stealth swim | Hold `Shift` / Hold `Z` |
| Scan wildlife / Open Field Journal | `F` / `J` |
| Toggle dive flashlight | `B` |
| Take 2K PNG photo / Hide HUD | `P` / `H` |
| Expeditions album / Wide lens | `G` / `X` |
| Dive Forecast & Field Notebook | `N` |
| Dive Map / Jump to sites 1-9 | `M` / `1`-`9` (`5` enters Cargo Hold) |
| Watch hawksbill turtle / Guided tour | `V` / `T` |
| Follow echo or read Station 07 log | `E` (when prompted) |
| Reset view / Controls help | `R` / `?` |

### Mobile & Touch

Drag open water to look around, drag the left virtual swim pad to move (push lightly to avoid startling fish or stirring silt), hold the right buttons to rise or descend, hold the double chevron to boost, and tap creatures directly to scan them.

---

## Quick Start

### Play Online

Open the live Cloudflare deployment in any modern browser: **[pelagic-natural-light.harisharraz02.workers.dev](https://pelagic-natural-light.harisharraz02.workers.dev)**. Progress (journal, field notebook, expedition album, and graphics tier) saves automatically in browser `localStorage`.

### Run Locally (Offline, Zero npm Install)

Because Pelagic loads native ES modules (`<script type="module">`), serve the `game/` directory over local HTTP rather than opening `game/index.html` via `file://`. Python 3.9+ is the only requirement.

**Windows**
```bat
:: Double-click "Start Pelagic.bat", or run from terminal:
py -3 "Start Pelagic.py"
```

**macOS / Linux**
```bash
python3 "Start Pelagic.py"
```

The launcher serves `game/` locally on `http://127.0.0.1:8000/` and opens your browser automatically. Pass `--port 8080` or `--no-browser` if needed.

### Deploy Your Own Copy on Cloudflare

Pelagic ships with `wrangler.jsonc` configured to serve `game/` directly as static assets on Cloudflare Workers with zero build step.

**Via Wrangler CLI**
```bash
npx wrangler deploy
```

**Via Cloudflare Git Integration**
1. Fork or push this repository to GitHub.
2. In the Cloudflare Dashboard, open **Workers & Pages > Create > Import a repository**.
3. Select this repository. Cloudflare reads `wrangler.jsonc` automatically (assets directory: `game`, deploy command: `npx wrangler deploy`).
4. Click **Deploy**. Every push to `main` redeploys globally on Cloudflare's edge network.

---

## Project Layout

```text
pelagic-natural-light/
├── wrangler.jsonc               # Cloudflare Workers static assets config (serves game/)
├── Start Pelagic.bat            # Windows launcher (checks Python 3.9+)
├── Start Pelagic.py             # Local ThreadingHTTPServer for game/
├── README.txt                   # Original offline release notes (v16)
├── docs/
│   └── screenshots/             # Verified live WebGL gameplay captures
└── game/
    ├── index.html               # Semantic HUD, dialogs, SVG symbol bank
    ├── style.css                # Adaptive ocean UI & mobile touch layout
    ├── app.js                   # Main loop, raycast scanner, camera director, 2K photos
    ├── navigation.js            # Free-swim physics, collision bounds, guided glides
    ├── water.js                 # Refracted wave field, caustics & underwater GLSL
    ├── software.js              # Full CPU z-buffer fallback renderer
    ├── realism-light.js         # 4-channel orthographic sun-space shadows & lamp occlusion
    ├── realism-sound.js         # Procedural 8-station Web Audio hydrophone
    ├── realism-habitats.js      # Habitat blending & current field bending
    ├── realism-wildlife.js      # Ambient fish schooling & silt disturbance
    ├── terrain.js               # Core bathymetry, Sunlit Reef & The Wreck
    ├── expansion-terrain.js     # Kelp Cathedral, Glass Caverns & Smoker Fields
    ├── expansion-landmarks.js   # Outer habitat formations & rock gates
    ├── round-terrain.js         # Outer 650 m circular basin bathymetry
    ├── round-landmarks.js       # Shimmergrass Banks, Outer Atoll, Sandwave Flats, Midnight Ridge
    ├── survey-station.js        # Flooded Station 07 structure & sonar log
    ├── wildlife.js              # Hero GLB fauna & core reef/trench schools
    ├── expansion-wildlife.js    # Procedural tissue shaders & articulated outer fauna
    ├── life-*.js                # 9 specialized species modules (shallow, open, deep, crabs, macro, shellfish, echinoderms, shelter, ring)
    ├── deep-trails.js           # 9 bioluminescent trail routes & bearings
    ├── trail-swimmers.js        # Trail comb jellies, lanternfish & flashing firefly squid
    ├── trail-seafloor.js        # Seabed trail marker colonies
    ├── kraken-encounter.js      # Boundary encounter orchestrator & field marks
    ├── encounter-behavior.js    # Diver trust, lamp startle & Vault Ray banking logic
    ├── leviathan-routes.js      # Shelf-break locomotion & tide-shifted lanes
    ├── kraken.js / false-reef.js / glassjaw.js / giant-*.js / leviathans-*.js
    ├── dive-bounds.js           # Shared 650 m circular boundary math
    ├── dive-conditions.js       # Clear Water, Drift Current & Blackwater definitions
    ├── dive-notebook.js         # Comparative field notebook persistence
    ├── dive-wildlife.js         # Seafloor behavioral photo missions
    ├── expedition.js            # Vertex-level photo scoring & JPEG album storage
    ├── outer-echo.js            # Rim channel definitions & optical clarity window
    ├── ui.js                    # Interactive HUD, bathymetric chart & modals
    ├── assets/
    │   ├── terrain/substrate.js # Procedural metre-scale PBR seabed maps
    │   └── wildlife/            # hawksbill.glb, manta.glb, whale-shark.glb
    └── vendor/
        ├── babylon.js           # Vendored Babylon.js 9.40.0 runtime
        ├── license.md           # Apache License 2.0 (Babylon.js)
        └── NOTICE.md            # Babylon.js attribution notice
```

---

## Attribution & Third-Party Notices

- **PELAGIC: Natural Light v16**: Released browser edition (source revision `d62d9deecf20adf66e8d30878b7640210e4e9b97`, online edition originally at [pelagic-natural-light.bakedfort4.chatgpt.site](https://pelagic-natural-light.bakedfort4.chatgpt.site)).
- **Babylon.js 9.40.0**: Bundled in `game/vendor/babylon.js` under the [Apache License 2.0](game/vendor/license.md) (`Copyright 2023 The Babylon.js team`, see [NOTICE.md](game/vendor/NOTICE.md)).
