# WHAT IF ENGINE · GENESIS

A static, browser-local simulation lab for NOVYX FORGE. The opening Rome run is paused at 516 CE, four calculated decades after the fictional compact. Use **Scenarios** for a fresh run at 476 CE or the internet outage at day zero. **Conditions** explains the model. Select a metric or event to trace causes. **Branch reality** changes policy or forces an eligible shock on the next step. Use **Multiverse** to reopen a parent or compare runs of the same model.

All indices, events and local roles are speculative. They carry no predictive or scientific validation. The historical starting point is [Britannica's Roman Empire overview](https://www.britannica.com/place/Roman-Empire). The compact and its subsequent outcomes are fictional.

## Development and verification

No build, package installation, backend, keys or paid services are required at runtime. Serve over HTTPS or localhost for browser modules and secure UUID generation. From the repository root run these commands in separate terminals as appropriate.

```sh
python3 -m http.server 5173 --bind 127.0.0.1
node --test --test-isolation=none
python3 tests/browser.py
```

Tests use Node 24 and Python Playwright with Chromium at /usr/bin/chromium. The browser test uses a fresh context per run and the local server above. It covers the desktop WebGL path and touch emulation with reduced motion and forced WebGL failure, plus Classic. Screenshot capture uses /tmp. No physical device coverage is implied.

## Release and rollback

Production is Mijn.host via DirectAdmin at domains/whatif.novyxforge.com/public_html. No DNS or hosting migration is needed. The pre-existing Pages workflow triggers on main. Review its independent publishing effect before merging. It is not the DirectAdmin deploy mechanism.

1. Review the branch and asset rights. After release approval, merge into main. Confirm the intended commit in DirectAdmin Fetch before Deploy.
2. Serve index.html, classic.html, style.css, assets/ and src/ together at the site root. Preserve host-managed files. No server runtime is needed. Ensure .js files have a JavaScript MIME type and purge stale copies of the unversioned assets.
3. Check HTTPS, globe and fallback, Classic access, branch creation, reload and export on the production origin. Local browser archives are specific to their origin and browser profile.
4. To roll back, redeploy baseline/pre-genesis-f2c4b5d at f2c4b5dda8be0ca770fa0579c70c2a7b705b9dd2 or revert the release on main through review. Preserve browser storage. Classic reads whatif-archive-v1. Genesis saves use genesis:v1: and remain separate.

A reproducible static payload can be generated with
`git archive -o /tmp/genesis.tar HEAD index.html classic.html style.css assets src`.

## Contracts and limitations

- **src/models.js** contains the domain rules and readable assumptions. Updates use the previous state simultaneously. Results clamp to 0–100. Rome advances ten years per tick. Treasury limits works, roads and stability limit trade, and taxes replenish reserves. The outage advances one day per tick. Reach and stock cap service capacity, backlog causes congestion, and completed work consumes supplies. Both runs have 40 steps. Coefficients and headline thresholds are illustrative choices.
- The risk setting is the per-eligible-step chance of one scenario-specific shock. A deterministic seed and step hash permits matched experiments. A forced shock replaces the draw. Headlines highlight index band crossings or large changes, with Rome editorial thresholds at stability 65, reserves 60 and trade 60. The inspector varies one input at a time by up to five points each way with the realized shock fixed. Signs are local sensitivities. They cannot establish real-world causality.
- **src/engine.js** stores snapshots and copies the prefix through a branch point. The child policy becomes effective on the subsequent step. The parent owns any earlier states. Compare projects independent copies forward and marks the first unequal state vector. Save is explicit. JSON stores a versioned replay recipe including lineage, cursor and horizon reached. Import reconstructs all frames after validation. Saves use genesis-3. Import preserves genesis-1 and genesis-2 global trajectories by disabling the new stability feedback. Genesis-1 receives open routes. Older clients cannot read genesis-3 exports. Limit 100 worlds per workspace and 200 KB per import. Storage quota and deletion of browser data can remove access to saves. Export regularly.
- **src/planet.js** maps screen pixels to a sphere with geographic texture coordinates. Drag or use arrows, zoom with buttons or wheel, and select markers or use Layers. Rendering is demand-driven with viewport-dependent resolution. Sun and cloud phase follow the tick for illustration, independent of physical astronomy. Modern night lights are scaled by mean stability, trade and infrastructure for Rome or service capacity, offline reach and free queue space for the outage. This is a schematic proxy even for Rome. The Places layer suppresses lights. Marker diameter follows an illustrative index giving twice the weight to the first local driver as the second. The flat map retains markers. City coordinates are approximate. Only Rome models regional inventories. There are no reconstructed boundaries.
- **src/app.js**, **index.html** and **style.css** implement the Observatory. Amber denotes active controls and selected data. Inter handles controls, Plex Mono labels instruments and Georgia displays scenario names. Layout switches to stacked navigation at 950px and a single column at 600px. Motion is limited to direct interaction, playback and short control transitions, which respect reduced motion. **classic.html** preserves the original 40 scenarios, creator and archives with a local favicon.
- Only two scenarios use Genesis. Multiverse shows parent references in a selectable list. Deep branching diagrams, additional domain models, sound, Oracle, accounts and public sharing are outside this release.

## Reading the Observatory

The **Regional atlas** links to all five city histories. On the 3D Activity layer, arcs connect the visible endpoints of a fictional network. Each connection has an indicative capacity equal to the lower endpoint index times the system index divided by 100. The system index is trade for Rome and offline reach for the outage. Width and opacity grow with capacity. No arc is drawn at zero. These schematic links limit grain deliveries in Rome. Outage links remain illustrative. The atlas also works with the fallback map.

The plots in **World state** and **Compare** use snapshots through the selected time. Each plot scales independently with a minimum 20-point range. The signed difference compares rounded values with the first snapshot. Cyan marks a rise and coral a fall, independent of desirability. The event log instead shows the change over one step. Neither is a percentage. The branch browser groups children underneath their parent, showing their fork dates. The animated freight dashes follow the source and destination of each transfer during playback.

## Roman grain experiment

Use **Branch reality** at 516 CE and set **Isolate a trade hub** to Rome. Advance three steps, inspect **Regional atlas**, then compare with the parent. Teal paths indicate shipments, red markers show unmet demand, and the atlas lists the quantities on the current step. The comparison includes projected local stocks even when the four global indices match.

**src/grain.js** defines fictional initial stocks, production and demand in lots. At each step storage loses 8%. Harvest is base production times (0.75 + updated infrastructure / 250) times (1 − 0.3 × previous unmet fraction). The target before consumption is two steps of demand. Each surplus-to-deficit pair can send up to 0.4 lots per updated capacity point unless a hub is isolated. The simultaneous allocator scales each proposal by the tighter of available surplus and receiving headroom relative to total proposals at the two endpoints. Unused capacity is not redistributed. Consumption is limited by availability. Shortfalls reduce the next local harvest. New Roman runs subtract 20 times the previous step's total unmet fraction from stability before clamping. For example, 10.9 fictional lots unmet across the five cities' 109 lots of demand cost two stability points. Lower stability can limit subsequent trade and thereby restrict later deliveries. Disable **Shortages reduce stability** during setup or branching to keep those effects local. All coefficients are speculative.

## City observation and comparison

**Cities** opens a fictional harbor and its ledger. Select any of the five hubs and move by decades. These controls also move the active universe clock. One ship represents up to six lots of freight, capped at five ships. One stack represents up to one fifth of a period's demand held in reserve, capped at fifteen stacks. Up to twelve aqueduct arches reflect the infrastructure index. Lights depend on reserves and unmet demand. The imagery illustrates the model and makes no claim to show historical city plans.

**Compare policies** computes up to six future steps on independent copies with matched random draws and any pending manual shock. It changes no actual clock or saved history. **Branch** creates a child with the proposed change and advances it one step. At most one city can be isolated at a time. **Compare parent** synchronizes copies at the selected date and allows inspection of any city in both runs. The event log marks shortage onset and recovery. The causal inspector links back to the local ledger when previous shortages have put pressure on stability.

## Asset provenance

The two scenario illustrations are fictional context or visual analogies. They never represent reconstructed snapshots.

- Thomas Cole, [The Consummation of Empire (1836)](https://commons.wikimedia.org/wiki/File:Cole_Thomas_The_Consummation_The_Course_of_the_Empire_1836.jpg), public-domain painting, resized for the Rome atlas.
- NASA, [astronaut photograph ISS035-E-8010](https://eol.jsc.nasa.gov/DatabaseImages/ESC/small/ISS035/ISS035-E-8010.JPG), night city illustration for the outage atlas.
- The dust backdrop is an original procedural texture. The solar glow follows the same direction as the planet shader.


The original emblem and procedural stars are local. Inter and IBM Plex Mono are Fontsource Latin subsets. Icons are from Lucide Static. Their license notices are under assets/. The resampled [day and night textures](https://github.com/vasturiano/three-globe/tree/master/example/img) use earth-blue-marble.jpg and earth-night.jpg. The cloud mask is flattened from [Three.js earth_clouds_1024.png](https://github.com/mrdoob/three.js/blob/dev/examples/textures/planets/earth_clouds_1024.png). Upstream example distribution alone does not establish commercial rights to each original image. Confirm image provenance and redistribution terms before public release.

## Future integration boundaries · design only

A private sync service would store experiments (owner, version, title, created time), universes (experiment, parent within experiment, validated recipe, revision), and optional checkpoints (universe, tick, model version, digest, state). Use owner-only row policies on experiments and enforce ownership through parent joins on all dependent reads and writes. Enforce same-experiment parent keys. A separate moderated publication table should contain explicitly released, validated copies with revocable IDs, never a public join to the private archive. Provide account export and cascading deletion. No remote tables or policies have been provisioned.

An optional Oracle endpoint would receive only bounded numeric state, known scenario identifiers and approved rule keys, with no browser secrets. Validate both directions, restrict suggestions to allowed policy ranges or eligible event IDs, require a user-confirmed branch for changes, and enforce timeouts, user quotas and a hard cost ceiling on the server. Current explanations come exclusively from the local rules.
