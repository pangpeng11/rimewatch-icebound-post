# RIMEWATCH — The Ice Is Flying The Plane

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/pangpeng11/rimewatch-icebound-post/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/pangpeng11/rimewatch-icebound-post/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**RIMEWATCH** is an offline 3D winter fjord bush-aviation flight game built for the [make.fun Best Flight Game bounty](https://make.fun/bounty/best-flight-game-20261220-1200).

## Signature Mechanic: Wing Icing in Temperature Layers

Flying through freezing fjord cloud layers visibly crusts your leading edges with jagged crystalline rime ice, drags airspeed down, makes controls heavy, creeps frost across your cockpit windshield, and pushes the red **Vstall** bug steadily up your airspeed dial.

- **Pneumatic De-Ice Boots / Alcohol Anti-Ice (`B` / `Space`)**: Inflate boots to crack and shed rime in visible 3D chunks. Cycles and fluid are limited, boots wear across sorties, and residual ice always remains — boots buy time, not immunity.
- **Live 3-Way Escape Dilemma (`1` / `2` / `3`)**: At moderate icing, live physics compute your real escape options:
  1. **Descend to Warm Air** (real terrain clearance + valley temperature melt check)
  2. **Climb Through the Tops / Warm Inversion** (live climb rate at current ice/weight + stall margin)
  3. **Divert to Nearest Strip** (bearing, NM distance, fuel reserve, surface compatibility, abort job to save airframe)
- **Honest Parametric Campaign (5,760 Sorties · 17,280 Medals)**:
  - **12 Fjord Strips** (paved, gravel, alpine snow skiways, and fjord water lanes)
  - **12 Job Kinds** (Medevac G-limit, Mail Drop wind drift, Survey Photo alt-band, Heavy Cargo stall margin, Passenger soft landing, Night Beacon lights, Clinic Supply short stop, Ferry fuel planning, Search Pattern grid, Ice Patrol 3-layer report, School Run timed gentle, Storm Relief crosswind)
  - **5 Airframes** (Fjord Twin-6 boot twin, Kestrel 185 alcohol single, Polar Ski-4 skiplane, Seabird Float floatplane, Narwhal Amphib all-surface amphibian)
  - **4 Weather Fronts** (Warm-Front Inversion, Freezing Drizzle, Cold Snap Clear with aurora, Storm Relief crosswind gale)
  - **2 Start States** (Clean Hangar / Frosted Dawn)
- **Debrief Grade & Flight Recorder**: Every landing is graded (S/A/B/C, D for a safe diversion, F for damage) from the real touchdown audit — sink, centerline offset, touchdown speed — with an alt/speed/wing-ice recorder trace, pay/purse settlement, boot-wear consequence (repatch cost vs fly patched), and the next named sortie in the campaign.
- **Persistent Hangar & Loadout Meta Loop**: Balance Fuel vs Cargo vs De-Ice Fluid against MTOW, inspect live clean-vs-iced stall speed & climb rate, and choose whether to spend your purse patching worn boots or fly worn.

## Run Locally

Requires Node.js 22.18+ and a desktop browser (offline static files, zero network requests):

```bash
node serve.ts
# Open http://localhost:8080
```

Build the make.fun submission dossier:

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

| Key | Action |
|---|---|
| `W` / `S` or Mouse Wheel | Throttle up / down |
| `Arrow Keys` or `I K A D` | Pitch & Roll (`Down`/`K` pull up, `Up`/`I` push down) |
| `Q` / `E` | Rudder & ground/water steering |
| `V` | Toggle mouse-yoke steering |
| `B` / `Space` | Fire De-Ice Boots / Alcohol anti-ice spray |
| `1` / `2` / `3` | Lock Escape Dilemma guidance (Descend / Climb / Divert) |
| `F` / `G` / `X` | Cycle Flaps (0°/15°/35°) / Toggle Amphibian Gear / Brakes |
| `L` / `J` (`Enter`) | Landing Lights / Drop Mail Parachute |
| `C` | Cycle Camera (Chase / Cockpit / Orbit — drag mouse in Orbit) |
| `M` / `P` (`Esc`) / `R` / `H` | Mute audio / Pause / Restart sortie / Controls help |
