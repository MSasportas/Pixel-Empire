# Aurora Drift (graphics showcase)

A short 3D flying game made to show off real-time graphics in the browser. It has nothing to do with Pixel Empire.

Open `index.html` in a desktop browser (Chrome, Edge, Firefox or Safari). Everything is drawn by code: no images or models.

What is in it:
- Three.js (free, loaded from a CDN) for 3D
- A custom ocean shader with moving waves, sky reflections and a moon glint
- A procedural sky with stars, a cratered moon and animated northern lights
- Glowing crystal spires with neon bands (one draw call for hundreds of them)
- Bloom, chromatic aberration, vignette and film grain post-processing
- Particle engine trails, water spray and explosion sparks
- A tiny synth for engine hum and pickup sounds

Phone version:
- Phones get lighter shaders and fewer objects, then the game raises or lowers its sharpness to keep the frame rate smooth
- Drag anywhere to steer; works in portrait and landscape (the flying lane narrows on a tall screen)
- Full screen button where the phone allows it, a buzz on crashes, and a compact menu for short landscape screens
