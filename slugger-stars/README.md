# Slugger Stars

A baseball batting game for phones and computers. Time your swing, smash home
runs, beat rival teams, win trophies, open reward boxes and level up heroes.

Made only with free tools: plain HTML, CSS and JavaScript, plus the free
[Three.js](https://threejs.org) library for the 3D ballpark (it's copied into
`lib/`). The players are the free **Universal Animation Library** mannequin by
[Quaternius](https://quaternius.com) (CC0, so anyone can use it; see
`models/LICENSE-Quaternius-CC0.txt`). The code paints them as baseball players
and gives them a round cartoon head, cap and face.
Rookie Ray is built from Matt's own character art (`img/ray.png`, also used on
his hero card): white pinstripes with red trim, "R 27" on the chest, big
muscles, spiky hair and eye black. His bat is Matt's bat model (`models/bat.glb.txt`). The stadium, crowd,
fireworks and every sound effect are made by the code itself.

### How the players move
- **Animation clips** (idle, jog, sprint, celebrate) come with the model. When a
  player changes from one to another, the two are blended over a fraction of a
  second, so nobody "snaps" into a new pose.
- **Baseball moves** (the swing, the pitch, the glove reaching for a catch) are
  added on top: the code turns the hips and back and moves the hands with
  "IK", the trick that bends elbows and knees so a hand lands on a target.
- **The ball uses real physics**: gravity, air drag and spin (so curveballs
  really curve), thrown at real speeds, then slowed down a bit so you can hit it.
- **The camera** glides on a spring instead of jumping to new spots.

## How to play

- Tap anywhere (or click, or press **Space**) to swing.
- A ring shrinks around the spot where the ball will cross. Swing when the ring
  touches the little circle. **Perfect** timing = **home run**.
- A **red** ring means the pitch is a ball. Don't swing! 4 balls = a free walk.
- Your turn ends after 3 outs or 10 pitches. Score more runs than the other team
  in 3 innings to win.
- Every hit charges your hero's **Super**. Tap the glowing button (or press **S**).

## The loop (why you keep coming back)

| What | Where in the code |
|------|-------------------|
| A game takes about 2 minutes: 3 innings, you vs a rival team | `js/match.js` |
| Win = trophies, coins and a reward box | `finishMatch()` in `js/state.js` |
| Boxes take time to unlock (1 min to 3 hours), one at a time | `BOXES` in `js/data.js` |
| A free box every 4 hours, a Star Box for 15 home runs each day | `FREE_BOX_HOURS`, `STARS_FOR_STAR_BOX` |
| Cards + coins level up heroes | `LEVELS` in `js/data.js` |
| Trophy Road unlocks new heroes and 6 ballparks with new pitches | `ROAD` and `ARENAS` in `js/data.js` |
| 3 new daily quests every day | `QUESTS` in `js/data.js` |

## What each file does

| File | What it's for |
|------|---------------|
| `index.html` | The page. It loads everything else. |
| `css/style.css` | The look of buttons, panels and the chunky outlined text. |
| `js/data.js` | **All the numbers**: timing windows, pitches, ballparks, heroes, boxes, rewards. Change things here first! |
| `js/match.js` | The baseball rules: balls, strikes, outs, bases and runs. |
| `js/state.js` | Your progress: trophies, coins, heroes, boxes and quests. Saves itself. |
| `js/world.js` | The 3D ballpark, crowd, ball physics, camera and fireworks. |
| `js/players.js` | Loads the 3D player model, dresses it as a baseball player and animates the swing, pitch and catches. |
| `js/rig.js` | Brings Matt's still 3D statues to life: fits our skeleton inside each one (joint spots are listed at the top), glues the skin to the bones and cuts off props stuck to them (Ray's bat, Ace's ball). To add a new statue, measure its joints and add it to `RIGS`. |
| `js/characters.js` | The bat and the soft round shadows under players. |
| `img/ray.png` | Matt's picture of Rookie Ray, shown on his hero card. |
| `models/bat.glb.txt` | Matt's bat model. |
| `models/ace-statue.glb.txt` | Matt's Tripo pitcher. He pitches every game (rigged at load time by `js/rig.js`). |
| `models/ray-statue.glb.txt` | Matt's detailed 3D Ray (made with Tripo from his art, shrunk from 20 MB to under 3 MB). He is the batter when you play as Ray (rigged at load time by `js/rig.js`). |
| `models/player.glb.txt` | The free rigged player model with its animations (a .glb packed as text by `tools/pack-model.py`). |
| `js/portraits.js` | Takes a "photo" of each hero for the cards. |
| `js/ui.js` | Menus, pop-ups, the scoreboard and Coach Buzz's speech bubbles. |
| `js/audio.js` | Every sound, made with code. |
| `js/main.js` | Starts the game and runs the lobby, games and the tutorial. |
| `tools/balance-test.mjs` | A robot plays thousands of games in a second to check the numbers. Run `node tools/balance-test.mjs`. |

## Try changing something

Open `js/data.js` and find `TIMING`. Make `perfect` bigger (like `0.05`) and
home runs get much easier. Or add a new hero to `HEROES` with your own colors!

## Running it on your computer

Browsers won't run this from a double-click because of the 3D modules. In this
folder run `python3 -m http.server` and open http://localhost:8000.
