# Pixel Empire 3D

The clean-slate version of Pixel Empire: a chunky, toy-like 3D game studio on a
floating island. Start in a garage, make games, launch them, and grow into an
Office, a Studio, a Tower and finally an Empire.

It lives in its own folder, so the older game at the top of this repo keeps working.

## How to play it

- **Online:** once GitHub Pages is on, it is at `https://msasportas.github.io/Pixel-Empire/3d/`
- **On your computer:** it uses JavaScript modules, so open it through a tiny web
  server instead of double-clicking. In this folder's parent run
  `python3 -m http.server` and visit `http://localhost:8000/3d/`.

## The loop

1. **Make a Game:** pick a kind of game (genre) and what it's about (theme).
   Some pairs are great together, some are not. You find out by launching.
2. **Build it:** Code, Art and Sound fill up by themselves. Play the 15-second
   mini-game for each part (Bug Squash, Color Pop, Beat Tap) to make it better.
3. **Launch Day:** drumroll, stars, review, fans and coins.
4. **Old games keep earning** coins every minute, forever, even when the game is
   closed. Coming back after a week gives a big bag of coins and fan letters.
5. **Shop:** hire helpers, faster computers, a snack bar, a billboard.
   Move to a bigger studio when you have enough fans and coins.

Byte the robot runs a step-by-step tutorial the first time (and again from the menu).

## What each file does

| File | What it's for |
|------|---------------|
| `index.html` | The page. It loads everything else. |
| `css/game.css` | Colors, fonts, buttons and pop-ups. |
| `js/data.js` | **All the numbers and lists**: studios, engines, genres, prices. Change things here first! |
| `js/state.js` | The rules: making games, money, fans, goals, saving. |
| `js/world.js` | The 3D world, drawn with Three.js: island, building, workers, effects. |
| `js/minigames.js` | The three mini-games. |
| `js/tutorial.js` | Byte's tutorial steps. |
| `js/art.js` | Draws box art for every game you make. |
| `js/audio.js` | Sound effects and music, made by the code. |
| `js/main.js` | Starts the game and connects all the buttons. |
| `lib/` | Three.js 0.160 (free, MIT license), copied here so the game works offline. |

No art or sound files: everything is made by the code.
