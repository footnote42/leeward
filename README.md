# Leeward

A browser game of sailing, trade, smuggling and piracy in the Caribbean. Plain HTML, CSS and JavaScript: no build step and nothing to install.

- **Play it locally:** `python3 -m http.server -d game`, then open http://localhost:8000
- **Test it:** `node --test tests/`

## How it is laid out

| File | Holds |
|---|---|
| `game/js/ships.js` | The 27 ship classes and their sailing data |
| `game/js/map.js` | Coastlines, the sea grid and route finding |
| `game/js/economy.js` | Goods, ports, prices, town growth, news. `PORT_COUNT` sets how many ports are in play |
| `game/js/world.js` | Time, wind, sailing, autopilot, rivals, mail ships, pirates, crew, paid jobs, saves. `START_YEAR` and `DAY` are here |
| `game/js/battle.js` | The sea battle, with its own drawing and controls |
| `game/js/view.js`, `screens.js`, `game.js` | Drawing, the port screens, and controls |

The first four files never touch the screen, so the tests can run years of game time without a browser. Every ship, the player's included, follows the same sailing and trading rules. Saves carry a version number: when their shape changes, raise `SAVE_VERSION` and convert old ones in `bringForward`.
