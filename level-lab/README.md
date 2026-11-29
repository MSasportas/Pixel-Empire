# Level Lab

Build levels by placing blocks, spikes, springs, enemies and more. Press **Play** and six robot testers with their own personalities try your level live. Levels that are *tough but fair* (some robots win, some lose) earn the most fans. Fans unlock new blocks, worlds, testers and the Boss.

- Plain HTML + JavaScript, 3D with Three.js 0.160 (in `lib/`, MIT license). No image or sound files: everything is made with code.
- `js/data.js` holds all the numbers (unlock costs, robot personalities, physics).
- `js/sim.js` is the robot simulation (runs without graphics, handy for testing).
- `js/world.js` is the 3D scene, `js/main.js` the game and menus, `js/tutorial.js` the step-by-step tutorial with Cog.
- Saves automatically in the browser (localStorage).

Run it locally with any static server, for example `python3 -m http.server` in this folder.
