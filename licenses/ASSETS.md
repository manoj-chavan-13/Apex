# Apex GT · Velocity Edition asset manifest

| Asset and origin | Format and use | Rights and optimization |
|---|---|---|
| Apex GT Source, based on Apex Summit Edition and supplied through the owner’s Library | Existing HTML, JavaScript, styles, fictional cars, region geometry, race and career data | Original project terms continue. No new license for the owner's earlier work is asserted. The original file is unchanged. |
| Three.js r128 carried over from Summit | src/three.min.js and the embedded renderer | MIT, Copyright 2010–2021 Three.js Authors. See Three-MIT.txt. Project at https://github.com/mrdoob/three.js |
| Barlow Condensed and Inter from the existing stylesheet | Embedded TrueType font data in src/apex.css, reused offline | SIL Open Font License 1.1. See Fonts.txt for both notices. Projects at https://github.com/jpt/barlow and https://github.com/rsms/inter |
| Player and traffic cars, road furniture, structures, landmarks, flora and terrain | Existing and newly authored procedural JavaScript geometry in src/renderer.js, src/geography.js, src/regions.js, src/streets.js and src/coachwork.js | Generated locally for this project. Cross-section lofts, merged trim, repeated structures, instancing, tiered terrain and reduced traffic meshes. No extracted vehicle, track or branded commercial game files. |
| Asphalt, vegetation, concrete, tire tread, carbon weave, panels and PBR maps | Procedural CanvasTexture assets and shader code in src/renderer.js | Original additions and continuations of project materials. Repeating UVs, channel packing, mipmaps, reused clusters and size caps. Largest desktop road maps are 2048². |
| Ten retained region portraits | previews/0.jpg through previews/9.jpg, 1152 × 648 JPEG | Retained from the earlier Apex GT package. These images predate the Monsoon Edition changes and may differ from current roads and scenery. Used for selection and loading. |
| Mechanical, weather, traffic and interface sounds | Web Audio oscillators, noise, filters, stereo panning and generated reverb in src/sound.js and dispatcher.js | Original and inherited procedural patches. Shared buffers and bounded nearby traffic voices. No commercial game samples. |
| Original instrumental score created for this project with OpenAI Sound | audio/0.mp3 for menus and audio/1.mp3 for driving. Two edited sections of a generated instrumental, MP3 at 128 kbps. | Generated output subject to the user's applicable OpenAI terms. No third-party song or extracted soundtrack was supplied. Media players are created on demand. The optional local music picker plays the user's own file only for that session. |
| HUD graphics, navigation charts and emblems | HTML, CSS, Canvas 2D and procedural textures | Created within the project. Geometry and GPS data share the same road graph. |
| Maharashtra route relief | Canvas drawing in src/paddock.js | Drawn locally from the Indian Grand Tour road network. No external map tiles or geographic survey imagery. |
| Mobile instrument and control symbols | Inline SVG paths in src/paddock.js | Original vector artwork, sized by the interface stylesheet. |
| Localized road signage and traffic | Dynamic canvas textures, procedural geometry and vehicle code | Original regional scenery inspired by Maharashtra and the other selected locations. Text in local scripts relies on font coverage on the device. |

The supplied screenshots served as visual references for the circuit scenery, forested climb, suspension bridge, island coast and workshop. They are not distributed as game imagery. All vehicle designs are fictional. No rights in third-party brands are asserted.

## Velocity Edition additions

The supplied Apex GT Monsoon Edition is the source for this release. Updated procedural geometry, articulated panels, instrument drawings, animation curves, shader changes and performance control code are original edits to that project. The existing fonts, audio files, Three.js distribution, regional portraits and their attribution notices are retained. This edition includes no new third-party recordings, manufacturer assets or third-party game content.
