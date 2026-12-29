# Apex GT · Monsoon Edition

This edition expands the supplied Apex GT browser game. The original project and its earlier downloads are separate from this release.

## Included files

- **index.html** is the single-file game, with the Three.js runtime, styles, fonts, game scripts, music and preview images embedded.
- **source.html** is the editable entry point for the adjacent source and asset folders. It uses relative paths. Keep the folder structure intact for static hosting.
- **src/** contains the application code. The local Three.js r128 runtime is the rendering dependency. No package installation is required.
- **audio/** and **previews/** contain the inherited tracks and map portraits. **licenses/** contains the asset manifest and third-party notices.

## Edition notes

Indian Grand Tour connects a coastal city, a sea crossing, the expressway, ghat roads and farming country in a compressed fictional region. India and Japan use left-hand traffic. The new route graph, district scenery, vehicles and navigation share the existing simulation. The India preview is a route relief. The other ten map portraits come from the previous release.

The driving model uses fixed steps, tire forces, different drivetrains, heat and mechanical wear. Impacts can affect individual sections of the vehicle and its handling. Controls include keyboard, compatible gamepads and a touch layout with simultaneous steering and pedals. The settings and control screens contain the bindings and device options.

Career data stays in browser storage. The storage origin matters. A browser can assign different storage to different local files, private sessions or domains. Preserve any earlier save export when changing game locations. Profile export and import provide a way to move progress. There is no cloud account or online multiplayer service.

## Technical limits

- The terrain and road networks are artist-designed procedural interpretations. They do not reproduce real road coordinates, every actual intersection or real journey lengths. The simulation uses simplified road rules and computer drivers.
- Vehicle bodies, structures and vegetation use generated geometry. There are no scanned cities, licensed manufacturer models, commercial game assets or external photogrammetry packs. Paint, surface wear, lighting and wet reflections use browser-rendered approximations.
- Damage uses local deformation and component condition. The simulation does not model a full soft-body chassis, every vehicle part detaching or full three-dimensional rollover dynamics.
- Rendering uses Three.js and WebGL. Some depth and reflection effects require WebGL 2. There is no separate WebGPU renderer. A 2160p target depends on display shape, GPU limits, scaling and available memory. Quality and frame rate have not been measured.
- Browser and operating system support determine fullscreen, orientation lock, motion input, audio activation, controller vibration and file downloads. Motion input may require a secure origin and permission. A browser with WebGL enabled is required.
- This release was authored and packaged without launching, testing, validating or benchmarking it. No compatibility, visual fidelity or performance result is claimed.
