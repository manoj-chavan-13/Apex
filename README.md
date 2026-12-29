# Apex GT Velocity v5 · Summit Tour

This is a separate three-region edition of the supplied Apex GT Velocity v4 game. The original v4 file stays available for its earlier locations.

## Files

- `index.html` is the self-contained game with inline code, fonts, artwork, Three.js and the existing two music files. It is also distributed separately as `Apex_GT_Velocity_v5.html`. No package installation or compilation is required.
- `source.html` references the editable source and assets using relative paths. For static hosting, keep the directory structure intact. Changes to these source files affect this entry point. The single-file edition is a separate snapshot.
- `licenses/ASSETS.md` records the asset sources, handling of the supplied references and licensing information. The other files in that directory contain the software and font notices.

A browser with hardware-accelerated WebGL is required. Fullscreen, orientation locking, tilt, haptics, gamepad features and local storage depend on device, browser and origin permissions. On mobile, a file preview application may display the source or suppress scripts. A normal browser on an HTTPS origin can expose more device features.

## Driving

Keyboard controls include WASD or arrows, Space for the handbrake, Shift for nitrous, C for camera, B for rear view, M for the route map, R for recovery and Escape for pause. The controls screen includes device and binding options. With touch input, steering and pedals accept separate pointers. The additional tools tray includes headlights, indicators, horn, recovery and fullscreen.

The garage starts with the pearl Raven S1 Rosso and Apex R12 Carbon available alongside the existing collection. The map screen has two scenic route choices per region plus independent start, waypoint, event, light and weather controls. The local challenges make up the three-stage Summit Tour.

## Geography

- Modern City connects the Palm Esplanade waterfront and its residential towers to a cross-town grid, inlet crossings, Festival Causeway, Wheel Plaza, elevated roads and the western ridge.
- Forest Off-Road connects a winding meadow approach to mountain tracks, woods, lake, waterfall, bridges, a tunnel and a shallow ford. The river crossing is on the track between Shallow Crossing and River Camp.
- Indian Village connects the Sonwadi market, temple, dairy, irrigated cane fields, hillside villas, sports club, rural roads and hill tracks. Traffic keeps left. Local storefronts and passenger vehicles use region-specific artwork.

All three regions use fictional road layouts. Their portraits show supplied reference photography. The 3D world is generated from road curves, terrain functions, architecture, vegetation and lighting. The portraits are never projected into the driving scene.

## Persistence

The browser save keys are `apexRidge5` and `apexRidge5_last`. Compatible accounts can be read from previous save data on the same origin. The profile's JSON backup and import controls are available when changing origin. Browser storage for a standalone file may differ from an earlier file. Old coordinates, map discoveries, route records, stage progress and world settings do not carry onto incompatible roads. Ownership, credits, XP, parts and compatible preferences can carry forward. The two featured body styles start in their reference finishes. Earlier project save keys are left in place.

## Implementation scope

The source includes height-field terrain, additional road mesh subdivisions, a shared wheel and road relief function, generated material channels, procedural forked tree skeletons, cutout foliage, soft shadow filtering, depth-based ambient occlusion, reflected camera views, flow fields, shader particles, depth-limited fog integration with direct shadow sampling, emissive lamps, HDR-capable environment capture, camera motion vectors, post-processing, and the existing four-contact chassis with new tire response and terrain interactions.

The renderer uses the existing Three.js WebGL architecture. Higher quality paths use a floating-point framebuffer and depth textures where supported. Lighting comes from a procedural sky and local environment probes. There is no external photographic HDRI. Reflections refresh at intervals. Road reflections use a local plane that is approximate on inclined roads. Distance, quality settings and runtime load affect shadow resolution, reflections, particles, screen effects, scenery and draw range. The motion pass reprojects camera motion. It does not track every deforming object independently.

The cars are original procedural interpretations of the supplied images, without manufacturer logos or branded CAD geometry. The four-corner vehicle model, damage zones and body deformation are approximations. This is not a finite-element crash simulation. Traffic and racers use simplified route-following models. Roadside people and animals use bounded movement, with no full pedestrian traffic simulation. Interiors, vegetation and architecture use shared modular assets. The game is single-player with local progression. The browser's 2160p option is subject to device limits and render scaling.

## Release status

Source-only delivery. No gameplay execution, build, syntax validation, browser or compatibility tests, screenshots or performance benchmarks were performed. The previously reported illegal-return error has not been reproduced or confirmed resolved. The standalone entry uses a named application scope, with an early error handler to expose source locations if initialization fails. No claim of exact photographic match, tested performance, or feature parity with a commercial racing game is made.

## v11 changes
Road sampling guard for the `reading 's'` error (cause not reproduced), pedestrian knockdown, kerbs, sponsor boards, grandstands, underbody sparks, and small colour, paint, tyre and dust changes. Only a short Modern City drive was tested; new visuals were not checked on screen. `index.html` is the single-file game; `source.html` uses `src/`.
