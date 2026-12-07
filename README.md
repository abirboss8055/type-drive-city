# TypeDrive City

**TypeDrive City** is a browser-based 3D typing and driving game built with **Three.js**.  
You do not hold a key to drive. You type the word shown on the rear-view mirror or neon billboards, and the car obeys.

Play it live: **https://heyabir.bro.bd/type-drive-city/**

![Version](https://img.shields.io/badge/version-v1.0-blue)
![Three.js](https://img.shields.io/badge/engine-Three.js-black)
![Platform](https://img.shields.io/badge/platform-browser-green)
![Hosting](https://img.shields.io/badge/hosting-GitHub%20Pages-purple)
![Audio](https://img.shields.io/badge/audio-procedural-orange)

---

## Table of Contents

1. [Overview](#overview)
2. [Core Idea](#core-idea)
3. [Game Modes](#game-modes)
4. [How to Play](#how-to-play)
5. [HUD Layout](#hud-layout)
6. [Features](#features)
7. [Scoring System](#scoring-system)
8. [Progression](#progression)
9. [Career and Achievements](#career-and-achievements)
10. [Controls](#controls)
11. [Technical Details](#technical-details)
12. [File Structure](#file-structure)
13. [Deployment](#deployment)
14. [Local Development](#local-development)
15. [Saved Data](#saved-data)
16. [Troubleshooting](#troubleshooting)
17. [Roadmap Ideas](#roadmap-ideas)
18. [Credits](#credits)

---

## Overview

**TypeDrive City** turns typing practice into a city driving game.

Instead of using traditional driving controls, the player reacts to words. Four driving actions are always available:

- **Accelerate**
- **Brake**
- **Left**
- **Right**

Each action has a word attached to it. Type the correct word and the car performs that action. As the run continues, the words become harder, the city becomes busier, and later levels move the words from the HUD onto glowing roadside billboards.

The game is designed to feel like a complete arcade typing game:

- 3D city environment
- Smooth driving physics
- Word-based vehicle control
- Day-night cycle
- Headlights at night
- Traffic and red lights
- Objectives
- Five-race championship mode
- Procedural sound effects
- Career stats and achievements
- Mobile-friendly HUD
- GitHub Pages hosting with no build step

---

## Core Idea

Most typing games separate typing from action.  
**TypeDrive City connects typing directly to movement.**

If the player wants to speed up, they type the accelerate word.  
If they need to stop at a red light, they type the brake word.  
If a traffic car blocks the road, they type left or right to change lanes.

The result is a game where typing accuracy, road awareness, and reaction speed all matter at the same time.

---

## Game Modes

### Easy Mode: Open Roaming

Easy mode is the relaxed free-drive mode.

It is designed for learning the controls, building typing confidence, and enjoying the city without traffic pressure.

**Easy mode includes:**

- No traffic
- No red lights
- No mission pressure
- Smooth open driving
- Word difficulty progression
- Neon billboard words after long-distance driving
- First-run tutorial

Best for:

- New players
- Typing warm-up
- Casual free driving
- Testing performance on a device

---

### Normal Mode: City Rules and Missions

Normal mode adds real city pressure.

The player must type while managing traffic, red lights, and rolling objectives.

**Normal mode includes:**

- Traffic cars
- Working red lights
- Clean-stop rewards
- Red-light penalties
- Checkpoints
- Delivery stops
- Parking bays
- Word difficulty progression
- Neon billboard words after extended driving

Best for:

- Main gameplay
- Score chasing
- Accuracy practice
- Full city-driving challenge

---

### Hard Mode: Five-Race Championship

Hard mode turns the game into a racing series.

The player races against three AI opponents across five races. Each race introduces a new twist.

| Race | Challenge |
|---|---|
| Race 1 | Basic race with word control |
| Race 2 | Harder words |
| Race 3 | Traffic added |
| Race 4 | Words move to billboards |
| Race 5 | Traffic and billboard words together |

Best for:

- Competitive play
- Fast typing under pressure
- Replay value
- Winning the full city championship

---

## How to Play

At the top centre of the screen is the **rear-view mirror HUD**. It shows four cards:

- Accelerate
- Brake
- Left
- Right

Each card has a word.

Type the full word to perform that action.

Example:

If the mirror shows:

| Action | Word |
|---|---|
| Accelerate | rocket |
| Brake | garden |
| Left | window |
| Right | cactus |

Typing `rocket` makes the car accelerate.  
Typing `garden` makes it brake.  
Typing `window` moves left.  
Typing `cactus` moves right.

Typed letters turn amber as you enter them correctly. A wrong letter breaks the current typing buffer, resets the combo, and costs points.

Later in the game, the same action words appear on roadside neon billboards, so the player must read the road ahead instead of only watching the mirror.

---

## HUD Layout

The v1.0 HUD is arranged like a cockpit.

| Area | HUD Element |
|---|---|
| Top left | Time of day and current level/objective panel |
| Top centre | Rear-view mirror word box |
| Top right | Score, combo, accuracy, WPM, position, violations |
| Bottom left | Speedometer |
| Bottom right | Distance and minimap |
| Bottom centre | Pause button and FPS counter |

The layout is designed so the important driving information feels natural:

- Speed stays near the lower-left dashboard area.
- Map and distance stay on the lower-right side.
- Words sit near the top like a front/rear mirror.
- Time stays in the top-left corner.
- Score and accuracy stay in the top-right corner.

On mobile screens, the HUD shrinks and rearranges to avoid overlapping the road view.

---

## Features

### Typing-Based Driving

Every driving action is triggered by typing.

The system supports:

- Single-letter beginner prompts
- Short words
- Medium words
- Long words
- Tricky spellings
- Rare advanced words

The more distance the player drives, the harder the words become.

---

### Smooth Driving Feel

The car uses a smooth target-speed driving model rather than sharp impulses.

This means:

- Acceleration ramps naturally
- Braking feels controlled
- Lane changes glide smoothly
- Typing several words quickly builds momentum
- Race boost feels fast without becoming uncontrollable

---

### 3D City World

The game world includes:

- Asphalt road
- Pavements
- Grass areas
- Buildings with procedural window textures
- Shop signs
- Street lamps
- Trees
- Parked cars
- Intersections
- Traffic lights
- Road markings
- Neon billboards

The city scrolls around the player using a pooled world system, so the game can keep running without generating infinite new meshes.

---

### Day-Night Cycle

The city has a full time-of-day system.

Supported time modes:

- Auto cycle
- Always day
- Always dusk
- Always night

The environment changes across the cycle:

- Sky colour
- Fog colour and distance
- Sunlight strength
- Ambient light
- Street light glow
- Building window glow
- Star visibility
- Headlight intensity

---

### Headlights

At dusk and night, the player car automatically turns on headlights.

The headlights include:

- Two forward spotlights
- Soft glow around the lamps
- A subtle ground beam
- Dynamic fade-in and fade-out
- No heavy shadow casting for performance

Traffic cars use glowing lamp materials instead of full lights, keeping the scene efficient.

---

### Procedural Sound

The game uses the Web Audio API to generate sound without audio files.

Sounds include:

- Engine hum
- Key clicks
- Word-complete chime
- Wrong-key buzz
- Crash thud
- Brake sound
- Boost whoosh
- Checkpoint chime
- Level-up sound
- Red-light warning beep
- Race countdown
- Win and lose jingles
- Achievement unlock sound

Audio unlocks after the first player interaction, which follows browser autoplay rules.

The menu includes:

- Sound on/off toggle
- Volume slider
- Saved sound preference

---

### Pause Menu

Press **Esc** or **P** during gameplay to pause.

The pause menu includes:

- Resume
- Restart this run
- Settings
- Quit to menu

On mobile, a visible **PAUSE** button appears near the bottom centre of the HUD.

---

### First-Run Tutorial

The first time a player starts Easy mode, a guided tutorial appears.

The tutorial teaches:

1. Type to accelerate
2. Type left or right to change lanes
3. Type brake to slow down
4. Read the HUD
5. Continue into a normal free drive

The tutorial can also be replayed from the How To Play screen.

---

### Minimap

The bottom-right minimap shows:

- Player car
- Road
- Intersections
- Traffic
- Race opponents
- Finish line
- Mission objective markers
- Traffic light zones

This helps the player make decisions without losing track of the road.

---

### Speedometer

The bottom-left speedometer shows the car speed in **km/h**.

It uses a circular gauge with:

- Coloured speed arc
- Tick marks
- Numeric speed readout
- Responsive sizing on mobile

---

### Settings

The settings screen can be opened from the main menu or pause menu.

Settings include:

| Setting | Options |
|---|---|
| Time of day | Auto cycle, Day, Dusk, Night |
| Graphics | Auto, High, Medium, Low |
| Sound | On/off |
| Volume | Slider |
| Tutorial | Replay tutorial next time |
| Data | Erase all progress |

Settings are saved in the browser using `localStorage`.

---

### Responsive Design

The game runs in the browser and adapts to different screens.

Desktop:

- Full cockpit HUD
- Larger mirror cards
- Larger speedometer and minimap
- Wider field of view

Mobile:

- Compact HUD
- Smaller map and speedometer
- Tap-friendly mirror cards
- Reduced quality preset by default
- Lower pixel ratio for smoother performance

---

## Scoring System

The scoring system rewards accuracy, consistency, and clean driving.

| Action | Score |
|---|---|
| Complete a word | `10 × combo + 2 × word length` |
| Wrong key | `−5` |
| Crash | `−25` |
| Run a red light | `−60` |
| Clean stop at red light | `+50` |
| Checkpoint objective | `+120` |
| Delivery objective | `+250` |
| Parking objective | `+350` |
| Race win bonus | `+700` |

Combo increases after correct words and resets after mistakes, crashes, or traffic violations.

Maximum combo: **x15**

---

## Progression

Word difficulty increases with distance.

### Easy Mode Progression

Easy mode steps up every **800 m**.

| Distance Range | Word Tier |
|---|---|
| 0 m+ | Single letters |
| 800 m+ | Short words |
| 1,600 m+ | Medium words |
| 2,400 m+ | Long words |
| 3,200 m+ | Tricky spelling |
| 4,000 m+ | Rare words |
| 5,300 m+ | Neon billboard words |

---

### Normal Mode Progression

Normal mode steps up every **450 m**.

| Distance Range | Word Tier |
|---|---|
| 0 m+ | Single letters |
| 450 m+ | Short words |
| 900 m+ | Medium words |
| 1,350 m+ | Long words |
| 1,800 m+ | Tricky spelling |
| 2,250 m+ | Rare words |
| 3,200 m+ | Neon billboard words |

---

### Race Progression

Race mode uses fixed race rules.

| Race | Word / Road Rule |
|---|---|
| Race 1 | Word racing |
| Race 2 | Harder words |
| Race 3 | Traffic added |
| Race 4 | Billboard words |
| Race 5 | Traffic and billboard words |

Each race is **1,500 m**.

---

## Career and Achievements

The game saves long-term player progress in the browser.

Career stats include:

- Total distance driven
- Total words typed
- Total runs
- Total race wins
- Best WPM
- Total time driven

Achievements include:

| Achievement | Requirement |
|---|---|
| First Drive | Finish any run |
| Commuter | Reach 1,000 m in one run |
| Long Hauler | Reach 5,000 m in one run |
| In The Zone | Reach combo x15 |
| Fast Fingers | Finish a run at 40 WPM or more |
| Precision Driver | Finish with 95% accuracy and 20+ words |
| Model Citizen | Finish a 1,000 m+ Normal run with no violations |
| Neon Reader | Type a word from a billboard |
| Podium | Win a race |
| City Champion | Win all 5 races |

---

## Controls

### Keyboard

| Key | Action |
|---|---|
| Letter keys | Type words |
| Arrow Up | Small speed nudge |
| Arrow Down | Small brake nudge |
| Arrow Left | Small left nudge |
| Arrow Right | Small right nudge |
| Esc | Pause |
| P | Pause |

### Mouse / Touch

| Action | Result |
|---|---|
| Click/tap a mirror card | Trigger that action directly |
| Click/tap Pause | Open pause menu |
| Click/tap menu buttons | Navigate game screens |

The game is still primarily designed as a typing game, so keyboard play gives the full experience.

---

## Technical Details

TypeDrive City is built with:

- **HTML**
- **CSS**
- **JavaScript modules**
- **Three.js**
- **Web Audio API**
- **Canvas 2D textures**
- **GitHub Pages**

There is no build system, bundler, package manager, server, or backend.

The game loads Three.js from a CDN inside `js/game.js`.

```javascript
THREE = await import('https://unpkg.com/three@0.169.0/build/three.module.js');
```

If that fails, it tries a second CDN fallback.

```javascript
THREE = await import('https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js');
```

---

## File Structure

```text
type-drive-city/
├── index.html
├── css/
│   └── game.css
└── js/
    ├── config.js
    ├── audio.js
    └── game.js
```

### `index.html`

Contains:

- Page metadata
- Game screens
- HUD structure
- Menu
- Settings screen
- Pause screen
- Result screen
- Error overlay
- Module script loading

### `css/game.css`

Contains:

- Full HUD styling
- Responsive layout
- Menu styling
- Pause screen styling
- Career screen styling
- Speedometer and minimap layout
- Rear-view mirror word box styling
- Mobile-specific adjustments

### `js/config.js`

Contains:

- Game constants
- Road and lane settings
- Driving model values
- Race distance
- Day-night settings
- Word tiers
- Achievement definitions
- Local storage helper

### `js/audio.js`

Contains:

- Procedural audio engine
- Engine hum
- Sound effects
- Volume control
- Audio unlock handling
- Sound preference persistence

### `js/game.js`

Contains:

- Three.js scene setup
- World generation
- Car model generation
- Typing logic
- HUD updates
- Game loop
- Traffic logic
- Race logic
- Objective logic
- Day-night rendering
- Career stats
- Achievement unlocks
- Menu and pause flow

---

## Deployment

This project is designed for GitHub Pages.

### Recommended file update order

When replacing the files through the GitHub web editor, use this order:

1. `js/config.js`
2. `js/audio.js`
3. `css/game.css`
4. `index.html`
5. `js/game.js`

`js/game.js` should be committed last because it depends on the other files.

### GitHub Pages setup

1. Open the GitHub repository.
2. Go to **Settings**.
3. Open **Pages**.
4. Under **Build and deployment**, choose:
   - Source: **Deploy from a branch**
   - Branch: **main**
   - Folder: **/root**
5. Save.
6. Wait for GitHub Pages to deploy.

Live URL:

```text
https://heyabir.bro.bd/type-drive-city/
```

After committing updates, wait about 60 seconds and hard refresh the page:

- Windows/Linux: `Ctrl + Shift + R`
- Mac: `Cmd + Shift + R`

---

## Local Development

Because the game uses JavaScript modules, it should be run through a local server instead of opening `index.html` directly.

If Python is installed, run this from the project folder:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

If using VS Code, the Live Server extension also works.

---

## Saved Data

The game saves progress in the browser using `localStorage`.

Saved keys include:

| Key | Purpose |
|---|---|
| `tdcSound` | Sound on/off |
| `tdcVolume` | Volume level |
| `tdcTime` | Time-of-day setting |
| `tdcQuality` | Graphics setting |
| `tdcDriver` | Race driver name |
| `tdcWins` | Race series progress |
| `tdcBestEasy` | Best Easy score |
| `tdcBestNormal` | Best Normal score |
| `tdcBestRace` | Best Race score |
| `tdcTutorialDone` | Tutorial completion |
| `tdcAch` | Unlocked achievements |
| `tdcTotalDist` | Total career distance |
| `tdcTotalWords` | Total words typed |
| `tdcRuns` | Total runs |
| `tdcRaceWinsTotal` | Total race wins |
| `tdcBestWpm` | Best WPM |
| `tdcTotalTime` | Total time driven |

Progress is stored per browser and per device. Clearing browser data will reset it.

---

## Troubleshooting

### The page is blank

Hard refresh the page:

```text
Ctrl + Shift + R
```

If that does not work, open the browser console and check for errors.

---

### The red error bar appears

The game has a built-in error overlay. If something breaks, it shows a red bar at the top of the page.

Copy the full error text and use it to debug the file that was changed most recently.

---

### The game works on desktop but feels slow on phone

Use the settings menu and choose:

```text
Graphics → Low
```

The game also automatically lowers quality on smaller mobile screens.

---

### Sound does not play immediately

Browsers block audio until the player interacts with the page.

Click or tap once inside the game, then sound should unlock.

---

### New commits do not show on the live site

GitHub Pages can take a short time to update.

Try:

1. Wait 60 seconds.
2. Hard refresh the page.
3. Open the page in a private/incognito window.
4. Check that the file was committed to the correct branch.

---

### The game fails after editing files

Replace files in this order:

```text
js/config.js
js/audio.js
css/game.css
index.html
js/game.js
```

Then hard refresh the live page.

---

## Performance Notes

v1.0 includes several performance improvements:

- World objects are pooled instead of endlessly created.
- Headlights avoid shadow casting.
- Traffic lights and city blocks reuse existing meshes.
- Billboard textures repaint only when their word or typed prefix changes.
- HUD text only updates when values change.
- Mobile devices use lower pixel ratio and lighter quality by default.
- Night shadows fade instead of switching on/off suddenly.

These choices help the game stay smooth while still looking detailed.

---

## Roadmap Ideas

The current v1.0 version is a complete playable release. Future versions could add:

| Idea | Description |
|---|---|
| Screenshot preview | Add a social sharing image to the repo and README |
| Leaderboard | Save best scores online instead of only in the browser |
| More cities | Add different districts with different building styles |
| Weather | Rain, wet roads, thunder, fog, and windshield effects |
| More race events | Time trials, delivery races, police chase mode |
| More vehicle types | Taxi, bus, sports car, truck |
| Difficulty selector | Separate word difficulty from traffic difficulty |
| Custom word packs | Let players practise school words, coding terms, or spelling lists |
| Accessibility mode | Larger text, higher contrast, reduced motion |
| PWA support | Installable mobile web app with offline caching |

---

## Design Goals

TypeDrive City is designed around five principles:

1. **Typing should feel physical.**  
   Words are not just answers; they are the controls.

2. **The HUD should feel like a car cockpit.**  
   Speed, map, time, score, and word prompts are placed where they naturally belong.

3. **The city should feel alive without heavy assets.**  
   Most visuals are procedural, lightweight, and generated in code.

4. **The game should work from GitHub Pages.**  
   No build step, no backend, no asset pipeline.

5. **The player should always have a next goal.**  
   Distance levels, objectives, races, career stats, and achievements give the game replay value.

---

## Credits

**TypeDrive City** was created as a browser game project by **Abir**.

Built with:

- Three.js
- JavaScript
- HTML
- CSS
- Web Audio API
- GitHub Pages

Version: **v1.0**

Live game: **https://heyabir.bro.bd/type-drive-city/**