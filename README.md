# Apex GT · Velocity Edition

A performance and animation edition of the supplied Apex GT Monsoon HTML game. The previous edition remains separate. Indian Grand Tour, the international regions, vehicles, events, garage, inputs and career data model are carried forward.

## Files

**index.html** contains the standalone game, fonts, Three.js, stills and soundtrack. **source.html** loads editable scripts and assets from the adjacent folders in dependency order. The source entry is intended for static hosting with the folder structure intact. Both versions use the same gameplay code. The local Three.js r128 WebGL runtime is included. No online game service or package manager is required.

The game keeps the existing career keys and profile export format. Local storage is scoped by the browser. A newly downloaded file or a different domain may have separate progress. The profile import and export controls are included for transferring saves.

## Runtime changes

- Fixed 120 Hz player integration with a bounded accumulator and interpolation. Driving, background traffic, sound and instruments use separate update intervals.
- Spatial vehicle lists, distance-based traffic updates, cached route calculations, shared road drawings, stable car assignments, collision substeps and individual tire rotation.
- Cooperative map and texture generation, compressed affine instance records, district loading around the vehicle, background terrain refinement, adaptive effects, incremental reflection capture and staggered shadow updates.
- Assisted frame pacing, resolution caps, Battery Saver, Performance, Balanced, High, Ultra, Cinematic, Automatic and individual graphics settings. Automatic mode uses rolling frame times and delays repeated quality changes. Manual display targets are subject to hardware and memory limits.
- Smooth camera tracking, interactive garage panels, heated brake rotors, moving aero on equipped vehicles, dynamic needles, wiper sweeps, pooled effects, weather shaders and reduced-motion preferences.

## Manual diagnostics

The **Performance overlay** switch is in **Settings**, under the rendering options. It defaults to off. During a drive, the overlay includes current and average frame rates, interval, main-thread time including rendering commands, physics time, GPU time where available, scene counts, output resolution and the preset. A dash for GPU time means there is no valid timer sample. JavaScript heap information depends on browser support and does not represent total system or video memory.

The current reading covers a short sampling window. The average covers the current uninterrupted driving interval. Counts describe the active simulation, assigned vehicle models, visible terrain tiles, submitted drawing work and scene effects. Adaptive levels from A0 through A7 indicate increasing workload reduction.

## Limits of this edition

No gameplay, build validation, browser or device testing, screenshots, profiling or benchmarking was performed. No frame-rate or latency target is verified. This is a source delivery. Hardware, browser limits and long-session behavior can affect stability.

World generation still runs on the main thread in cooperative slices. The road graph, collision data, coarse terrain and compact placement records remain available for the selected map. Fine terrain and nearby scenery are streamed. Geometry upload, shader compilation and map changes can still cause stalls. The game uses generated geometry, canvas materials, WebGL and the existing compressed media. It does not include a separate WebGPU backend, KTX2 transcodes, Draco assets or full occlusion queries.

Distant vehicles use reduced simulation cadence. The vehicle and crash model approximates suspension, sliding, impacts and damage. Moving garage panels use sections of the existing body meshes. Exact panel fit and reflection alignment may vary by vehicle. Optional effects can be reduced on less capable devices. The active browser determines whether motion controls, fullscreen, haptics, audio and GPU timings are available.
